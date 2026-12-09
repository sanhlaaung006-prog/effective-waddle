export type ProviderId = "mit" | "harvard" | "yale" | "stanford";
export type Readiness = "middle" | "high" | "bridge";
export type LearnerStage = "middle" | "high" | "returning";
export type SourceStatus = "live" | "snapshot" | "error";

export interface OpenCourse {
  id: string;
  title: string;
  provider: string;
  providerId: ProviderId;
  providerShort: string;
  subject: string;
  topics: string[];
  description: string;
  url: string;
  imageUrl?: string;
  instructor?: string;
  duration?: string;
  readiness: Readiness;
  readinessLabel: string;
  readinessReason: string;
  sourceName: string;
  sourceUrl: string;
  sourceKind: "api" | "scrape";
  free: boolean;
  lastSeenAt: string;
}

export interface CatalogSource {
  id: ProviderId;
  name: string;
  url: string;
  kind: "api" | "scrape";
  status: SourceStatus;
  courseCount: number;
  fetchedAt: string;
  message?: string;
}

export interface CatalogPayload {
  courses: OpenCourse[];
  sources: CatalogSource[];
  fetchedAt: string;
  live: boolean;
  cached: boolean;
  notice?: string;
}

export const LEARNER_STAGES: Array<{
  id: LearnerStage;
  label: string;
  shortLabel: string;
  detail: string;
}> = [
  {
    id: "middle",
    label: "Middle school",
    shortLabel: "Middle grade",
    detail: "Build core ideas first, then try a university taster with support.",
  },
  {
    id: "high",
    label: "High school",
    shortLabel: "High school",
    detail: "Start with accessible introductions and grow into advanced material.",
  },
  {
    id: "returning",
    label: "Returning to learning",
    shortLabel: "Returning",
    detail: "Restart without judgement. Short foundations come before university study.",
  },
];

export const READINESS: Record<Readiness, { label: string; detail: string }> = {
  middle: {
    label: "Middle-grade start",
    detail: "A gentle starting point with limited assumed background.",
  },
  high: {
    label: "High-school stretch",
    detail: "Best after the related foundation path, or with a little support.",
  },
  bridge: {
    label: "University bridge",
    detail: "Rigorously university-level. Save it for after the bridge skills are secure.",
  },
};

export const SUBJECTS = [
  "Mathematics",
  "Computer Science",
  "Science",
  "Humanities",
  "Social Science",
  "Arts & Design",
  "Health",
  "Business",
] as const;

const SUBJECT_RULES: Array<[string, RegExp]> = [
  ["Computer Science", /computer|programming|python|software|algorithm|artificial intelligence|\bcs50\b|data science|cyber|machine learning|coding|information technology/i],
  ["Mathematics", /math|algebra|calculus|geometry|statistics|probability|linear algebra|number theory/i],
  ["Science", /physics|chemistry|biology|astronomy|neuroscience|ecology|thermodynamics|quantum|climate|science/i],
  ["Arts & Design", /\bart\b|arts|design|architecture|music|film|creative|drawing|photography/i],
  ["Humanities", /history|literature|philosophy|religion|language|writing|rhetoric|shakespeare|poetry|humanities|classics/i],
  ["Social Science", /economics|economic|psychology|sociology|political|anthropology|social|leadership|policy|finance/i],
  ["Health", /health|medicine|medical|nutrition|wellness|disease|public health/i],
  ["Business", /business|entrepreneur|management|marketing|accounting|innovation/i],
];

export function normaliseSubject(...values: Array<string | undefined>): string {
  const text = values.filter(Boolean).join(" ");
  for (const [subject, pattern] of SUBJECT_RULES) {
    if (pattern.test(text)) return subject;
  }
  return "Humanities";
}

export function cleanDescription(value: string, maxLength = 320): string {
  const plain = value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLength) return plain;
  const sliced = plain.slice(0, maxLength);
  return `${sliced.slice(0, Math.max(sliced.lastIndexOf(" "), maxLength - 40)).trim()}…`;
}

export function stableCourseId(providerId: ProviderId, url: string): string {
  let hash = 2166136261;
  for (let index = 0; index < url.length; index += 1) {
    hash ^= url.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${providerId}-${(hash >>> 0).toString(36)}`;
}

export function readinessFor(text: string, options: { explicitSchool?: boolean; graduate?: boolean } = {}): Readiness {
  if (options.explicitSchool) return "high";
  if (options.graduate || /\b(advanced|graduate|doctoral|phd|quantum|stochastic|nonlinear|electrodynamics|genomics|microbiome)\b/i.test(text)) {
    return "bridge";
  }
  if (/\b(middle school|middle-school|high school|high-school|secondary school|k-12|k12|beginner|no prior|little or no|no programming experience|no experience|from scratch|first course|introductory|introduction|foundations?)\b/i.test(text)) {
    return "high";
  }
  return "bridge";
}

export function courseMatchesStage(course: OpenCourse, stage: LearnerStage): boolean {
  if (stage === "returning") return true;
  if (stage === "middle") return course.readiness === "middle" || course.readiness === "high";
  return course.readiness === "high" || course.readiness === "bridge";
}

export function parseCatalogPayload(value: unknown): CatalogPayload | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<CatalogPayload>;
  if (!Array.isArray(candidate.courses) || !Array.isArray(candidate.sources)) return null;
  const providers: ProviderId[] = ["mit", "harvard", "yale", "stanford"];
  const readinessValues: Readiness[] = ["middle", "high", "bridge"];

  const courses = candidate.courses.flatMap((item): OpenCourse[] => {
    if (!item || typeof item !== "object") return [];
    const course = item as Partial<OpenCourse>;
    if (
      typeof course.id !== "string"
      || typeof course.title !== "string"
      || typeof course.url !== "string"
      || !course.url.startsWith("https://")
      || !providers.includes(course.providerId as ProviderId)
      || !readinessValues.includes(course.readiness as Readiness)
    ) return [];
    return [{
      id: course.id,
      title: cleanDescription(course.title, 180),
      provider: typeof course.provider === "string" ? course.provider : "University",
      providerId: course.providerId as ProviderId,
      providerShort: typeof course.providerShort === "string" ? course.providerShort : "University",
      subject: typeof course.subject === "string" ? course.subject : "Humanities",
      topics: Array.isArray(course.topics) ? course.topics.filter((topic): topic is string => typeof topic === "string").slice(0, 8) : [],
      description: typeof course.description === "string" ? cleanDescription(course.description) : "",
      url: course.url,
      imageUrl: typeof course.imageUrl === "string" && course.imageUrl.startsWith("https://") ? course.imageUrl : undefined,
      instructor: typeof course.instructor === "string" ? cleanDescription(course.instructor, 160) : undefined,
      duration: typeof course.duration === "string" ? cleanDescription(course.duration, 80) : undefined,
      readiness: course.readiness as Readiness,
      readinessLabel: typeof course.readinessLabel === "string" ? course.readinessLabel : READINESS[course.readiness as Readiness].label,
      readinessReason: typeof course.readinessReason === "string" ? cleanDescription(course.readinessReason, 240) : READINESS[course.readiness as Readiness].detail,
      sourceName: typeof course.sourceName === "string" ? course.sourceName : "University source",
      sourceUrl: typeof course.sourceUrl === "string" && course.sourceUrl.startsWith("https://") ? course.sourceUrl : course.url,
      sourceKind: course.sourceKind === "api" ? "api" : "scrape",
      free: course.free !== false,
      lastSeenAt: typeof course.lastSeenAt === "string" ? course.lastSeenAt : new Date(0).toISOString(),
    }];
  });

  const sources = candidate.sources.flatMap((item): CatalogSource[] => {
    if (!item || typeof item !== "object") return [];
    const source = item as Partial<CatalogSource>;
    if (typeof source.id !== "string" || !providers.includes(source.id as ProviderId)) return [];
    return [{
      id: source.id as ProviderId,
      name: typeof source.name === "string" ? source.name : source.id,
      url: typeof source.url === "string" ? source.url : "",
      kind: source.kind === "api" ? "api" : "scrape",
      status: source.status === "live" || source.status === "snapshot" ? source.status : "error",
      courseCount: typeof source.courseCount === "number" ? Math.max(0, source.courseCount) : 0,
      fetchedAt: typeof source.fetchedAt === "string" ? source.fetchedAt : new Date(0).toISOString(),
      message: typeof source.message === "string" ? cleanDescription(source.message, 220) : undefined,
    }];
  });

  return {
    courses,
    sources,
    fetchedAt: typeof candidate.fetchedAt === "string" ? candidate.fetchedAt : new Date(0).toISOString(),
    live: candidate.live === true,
    cached: candidate.cached === true,
    notice: typeof candidate.notice === "string" ? cleanDescription(candidate.notice, 500) : undefined,
  };
}

export function uniqueCourses(courses: OpenCourse[]): OpenCourse[] {
  const seen = new Set<string>();
  return courses.filter((course) => {
    const key = `${course.providerId}:${course.url.replace(/\/$/, "").toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return Boolean(course.title && course.url.startsWith("https://"));
  });
}