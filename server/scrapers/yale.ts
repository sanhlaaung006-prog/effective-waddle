import * as cheerio from "cheerio";
import { cleanDescription, normaliseSubject, READINESS, readinessFor, stableCourseId, type OpenCourse } from "../../src/lib/open-course";
import { absoluteUrl, fetchText } from "../http";

const COURSES = "https://oyc.yale.edu/courses";

export function parseYaleCourses(html: string, now: string): OpenCourse[] {
  const $ = cheerio.load(html);
  const courses: OpenCourse[] = [];
  const seen = new Set<string>();

  $("table tr").each((_, row) => {
    const cells = $(row).find("td");
    if (cells.length < 3) return;
    const department = cleanDescription(cells.eq(0).text(), 100);
    const courseNumber = cleanDescription(cells.eq(1).text(), 30);
    const titleAnchor = cells.eq(2).find('a[href*="oyc.yale.edu"], a[href^="/"]').first();
    const title = cleanDescription(titleAnchor.text(), 180);
    const url = absoluteUrl(titleAnchor.attr("href"), COURSES);
    if (!url || !title || seen.has(url)) return;
    seen.add(url);

    const instructor = cleanDescription(cells.eq(3).text(), 120);
    const term = cleanDescription(cells.eq(4).text(), 60);
    const subject = normaliseSubject(department, title);
    const schoolSpecific = /introduction|fundamental|principles/i.test(title) && /\b(?:1\d\d)\b/.test(courseNumber);
    const readiness = /\bmiddle school\b/i.test(`${title} ${department}`)
      ? "middle"
      : readinessFor(`${title} ${department}`, { explicitSchool: schoolSpecific });
    courses.push({
      id: stableCourseId("yale", url),
      title,
      provider: "Open Yale Courses",
      providerId: "yale",
      providerShort: "Yale",
      subject,
      topics: [department, courseNumber].filter(Boolean),
      description: "",
      url,
      instructor: instructor || undefined,
      duration: term || undefined,
      readiness,
      readinessLabel: READINESS[readiness].label,
      readinessReason: schoolSpecific
        ? "An introductory Yale lecture course; try a foundation lesson first if the reading feels dense."
        : "A full university lecture course. Treat it as a destination after the relevant bridge skills.",
      sourceName: "Open Yale Courses",
      sourceUrl: COURSES,
      sourceKind: "scrape",
      free: true,
      lastSeenAt: now,
    });
  });
  return courses;
}

export function parseYaleCourseDetail(html: string): { description: string; imageUrl?: string } {
  const $ = cheerio.load(html);
  const about = $("h2, h3").filter((_, heading) => /about( the course)?/i.test($(heading).text())).first();
  const description = cleanDescription(
    about.nextAll("p").first().text()
    || about.parent().find("p").first().text()
    || $('meta[name="description"]').attr("content")
    || ""
  );
  const imageUrl = absoluteUrl(
    $('meta[property="og:image"]').attr("content") || $("main img").first().attr("src"),
    COURSES
  );
  return { description, imageUrl };
}

export async function scrapeYale(now: string): Promise<OpenCourse[]> {
  const listed = parseYaleCourses(await fetchText(COURSES), now);
  if (!listed.length) throw new Error("No Yale courses found");

  // The table has no descriptions. Read the public course pages for the first
  // batch so every displayed summary remains university-published text.
  const settled = await Promise.allSettled(listed.slice(0, 12).map(async (course) => {
    const detail = parseYaleCourseDetail(await fetchText(course.url));
    if (!detail.description) throw new Error(`No description published for ${course.title}`);
    return { ...course, description: detail.description, imageUrl: detail.imageUrl };
  }));
  const courses = settled.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  if (!courses.length) {
    const firstError = settled.find((result) => result.status === "rejected");
    throw firstError?.reason ?? new Error("No Yale course details available");
  }
  return courses;
}