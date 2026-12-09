import * as cheerio from "cheerio";
import { cleanDescription, normaliseSubject, READINESS, readinessFor, stableCourseId, type OpenCourse } from "../../src/lib/open-course";
import { absoluteUrl, fetchText } from "../http";

export async function scrapeStanford(now: string): Promise<OpenCourse[]> {
  const listed = parseStanfordCatalog(await fetchText(CATALOG), now);
  if (!listed.length) throw new Error("No Stanford courses found");

  // Explore cards expose titles and logistics but not descriptions. Enrich a
  // bounded first batch from the public detail pages rather than inventing copy.
  const settled = await Promise.allSettled(listed.slice(0, 12).map(async (course) => {
    const detail = parseStanfordDetail(await fetchText(course.url));
    if (!detail.description) throw new Error(`No description published for ${course.title}`);
    return { ...course, description: detail.description, imageUrl: detail.imageUrl ?? course.imageUrl };
  }));
  const courses = settled.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  if (!courses.length) {
    const firstError = settled.find((result) => result.status === "rejected");
    throw firstError?.reason ?? new Error("No Stanford course details available");
  }
  return courses;
}

export function parseStanfordDetail(html: string): { description: string; imageUrl?: string } {
  const $ = cheerio.load(html);
  const description = cleanDescription(
    $('meta[name="description"]').attr("content")
    || $('meta[property="og:description"]').attr("content")
    || $("main p").first().text()
    || ""
  );
  const imageUrl = absoluteUrl(
    $('meta[property="og:image"]').attr("content") || $("main img").first().attr("src"),
    "https://online.stanford.edu"
  );
  return { description, imageUrl };
}

const CATALOG = "https://online.stanford.edu/explore?filter%5B0%5D=free_or_paid%3Afree&filter%5B1%5D=type%3Acourse";

export function parseStanfordCatalog(html: string, now: string): OpenCourse[] {
  const $ = cheerio.load(html);
  const courses: OpenCourse[] = [];
  const seen = new Set<string>();

  $("h2, h3").each((_, heading) => {
    const anchor = $(heading).find('a[href*="online.stanford.edu"], a[href^="/"]').first();
    const url = absoluteUrl(anchor.attr("href"), "https://online.stanford.edu");
    const title = cleanDescription(anchor.text(), 180);
    if (!url || !title || title.length < 6 || seen.has(url) || url.includes("/explore")) return;
    seen.add(url);

    const container = $(heading).closest("article, .views-row, .card, li").first();
    const region = container.length ? container : $(heading).parent();
    const regionText = region.text().replace(/\s+/g, " ");
    const subject = normaliseSubject(title, regionText);
    const description = cleanDescription(region.find("p").first().text());
    const duration = regionText.match(/\d+\s*(?:-|–|to)?\s*\d*\s*weeks?/i)?.[0];
    const explicitSchool = /\b(high school|middle school|secondary school|k-12|k12)\b/i.test(`${title} ${description}`);
    const readiness = /\bmiddle school\b/i.test(`${title} ${description}`)
      ? "middle"
      : readinessFor(`${title} ${description}`, { explicitSchool });

    courses.push({
      id: stableCourseId("stanford", url),
      title,
      provider: "Stanford Online",
      providerId: "stanford",
      providerShort: "Stanford",
      subject,
      topics: [subject],
      description,
      url,
      imageUrl: absoluteUrl(region.find("img").first().attr("src"), "https://online.stanford.edu"),
      duration,
      readiness,
      readinessLabel: READINESS[readiness].label,
      readinessReason: explicitSchool
        ? "The source description includes school-level learners."
        : "A university-level online course; save it until the related foundations feel comfortable.",
      sourceName: "Stanford Online",
      sourceUrl: CATALOG,
      sourceKind: "scrape",
      free: true,
      lastSeenAt: now,
    });
  });
  return courses;
}