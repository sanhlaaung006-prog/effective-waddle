import { cleanDescription, normaliseSubject, READINESS, readinessFor, stableCourseId, type OpenCourse } from "../../src/lib/open-course";
import { absoluteUrl, fetchJson } from "../http";

const TOPICS = [
  "Mathematics",
  "Computer Science",
  "Physics",
  "Biology",
  "Chemistry",
  "Economics",
] as const;

interface MitResource {
  id: number;
  title?: string;
  description?: string;
  url?: string;
  image?: { url?: string; alt?: string } | null;
  topics?: Array<{ name?: string }>;
  ocw_topics?: string[];
  departments?: Array<{ name?: string }>;
  course_feature?: string[];
  runs?: Array<{
    title?: string;
    description?: string;
    url?: string;
    semester?: string;
    year?: number;
    level?: Array<{ code?: string; name?: string }>;
    instructors?: Array<{ full_name?: string }>;
  }>;
  course?: { course_numbers?: Array<{ value?: string }> };
  free?: boolean;
  published?: boolean;
  last_modified?: string | null;
}

interface MitResponse {
  count?: number;
  results?: MitResource[];
}

export function mitUrl(topic: string, limit = 6): string {
  const params = new URLSearchParams({
    platform: "ocw",
    resource_type: "course",
    topic,
    limit: String(limit),
    format: "json",
  });
  return `https://api.learn.mit.edu/api/v1/learning_resources/?${params}`;
}

export function parseMitResponse(payload: MitResponse, topic: string, now: string): OpenCourse[] {
  return (payload.results ?? []).flatMap((resource) => {
    const run = resource.runs?.[0];
    const url = absoluteUrl(resource.url ?? run?.url, "https://ocw.mit.edu");
    const title = cleanDescription(resource.title ?? run?.title ?? "", 180);
    const description = cleanDescription(resource.description ?? run?.description ?? "");
    if (!url || !title || !description || resource.published === false) return [];

    const topics = Array.from(new Set([
      topic,
      ...(resource.topics ?? []).map((item) => item.name ?? ""),
      ...(resource.ocw_topics ?? []),
    ].filter(Boolean))).slice(0, 6);
    const subject = normaliseSubject(topic, ...(resource.departments ?? []).map((item) => item.name), ...(resource.ocw_topics ?? []));
    const levelText = (run?.level ?? []).map((level) => `${level.code ?? ""} ${level.name ?? ""}`).join(" ");
    const graduate = /graduate/i.test(levelText) && !/undergraduate/i.test(levelText);
    const schoolSpecific = /\b(middle school|high school|secondary school|k-12|k12)\b/i.test(`${title} ${description}`);
    const readiness = /\bmiddle school\b/i.test(`${title} ${description}`)
      ? "middle"
      : readinessFor(`${title} ${description} ${topics.join(" ")}`, { explicitSchool: schoolSpecific, graduate });
    const courseNumber = resource.course?.course_numbers?.[0]?.value;
    const term = [run?.semester, run?.year].filter(Boolean).join(" ");

    return [{
      id: stableCourseId("mit", url),
      title,
      provider: "MIT OpenCourseWare",
      providerId: "mit" as const,
      providerShort: "MIT",
      subject,
      topics,
      description,
      url,
      imageUrl: absoluteUrl(resource.image?.url, "https://ocw.mit.edu"),
      instructor: run?.instructors?.map((instructor) => instructor.full_name).filter(Boolean).join(", ") || undefined,
      duration: term || courseNumber,
      readiness,
      readinessLabel: READINESS[readiness].label,
      readinessReason: schoolSpecific
        ? "The source material explicitly includes school-level learning."
        : graduate
          ? "MIT labels this run as graduate-level, so finish the bridge skills before starting."
          : readiness === "bridge"
            ? `An undergraduate MIT course${courseNumber ? ` (${courseNumber})` : ""} with university-level pace and problem sets.`
            : "An introductory university course that can work as a supported high-school stretch.",
      sourceName: "MIT Learn API",
      sourceUrl: mitUrl(topic, 6),
      sourceKind: "api" as const,
      free: resource.free !== false,
      lastSeenAt: resource.last_modified ?? now,
    }];
  });
}

export async function scrapeMit(now: string): Promise<OpenCourse[]> {
  const settled = await Promise.allSettled(
    TOPICS.map(async (topic) => parseMitResponse(await fetchJson<MitResponse>(mitUrl(topic)), topic, now))
  );
  const courses = settled.flatMap((result) => result.status === "fulfilled" ? result.value : []);
  if (!courses.length) {
    const firstError = settled.find((result) => result.status === "rejected");
    throw firstError?.reason ?? new Error("No MIT courses found");
  }
  return courses;
}