import * as cheerio from "cheerio";
import { cleanDescription, normaliseSubject, READINESS, readinessFor, stableCourseId, type OpenCourse } from "../../src/lib/open-course";
import { absoluteUrl, fetchText } from "../http";

const CATALOG = "https://pll.harvard.edu/catalog/free";

function cardRegion($: cheerio.CheerioAPI, heading: Parameters<cheerio.CheerioAPI>[0]) {
  const element = $(heading);
  const semantic = element.closest("article, .views-row, .card, li");
  if (semantic.length) return semantic.first();
  let region = element.parent();
  for (let depth = 0; depth < 4 && region.length; depth += 1) {
    if (/free/i.test(region.text()) && region.find('a[href*="/subject/"]').length) return region;
    region = region.parent();
  }
  return element.parent();
}

export function parseHarvardCatalog(html: string, pageUrl: string, now: string): OpenCourse[] {
  const $ = cheerio.load(html);
  const courses: OpenCourse[] = [];
  const seen = new Set<string>();

  $("h3").each((_, heading) => {
    const anchor = $(heading).find('a[href*="/course/"]').first();
    const url = absoluteUrl(anchor.attr("href"), pageUrl);
    const title = cleanDescription(anchor.text(), 180);
    if (!url || !title || seen.has(url)) return;
    seen.add(url);

    const region = cardRegion($, heading);
    const subjectText = region.find('a[href*="/subject/"]').first().text().trim();
    const description = cleanDescription(
      region.find("p").first().text()
      || $(heading).nextAll("p").first().text()
      || `A free Harvard University course in ${subjectText || "a new subject"}.`
    );
    const cardText = region.text().replace(/\s+/g, " ");
    const duration = cardText.match(/\d+\s*(?:-|–|to)?\s*\d*\s*weeks?\s+long/i)?.[0]
      ?? cardText.match(/\d+\s+weeks?/i)?.[0];
    const subject = normaliseSubject(subjectText, title, description);
    const explicitSchool = /\b(high school|secondary school|cs50 ap)\b/i.test(`${title} ${description}`);
    const readiness = /\bmiddle school\b/i.test(`${title} ${description}`)
      ? "middle"
      : readinessFor(`${title} ${description}`, { explicitSchool });

    courses.push({
      id: stableCourseId("harvard", url),
      title,
      provider: "Harvard University",
      providerId: "harvard",
      providerShort: "Harvard",
      subject,
      topics: [subjectText, ...region.find('a[href*="/subject/"]').slice(1, 4).map((_, link) => $(link).text().trim()).get()].filter(Boolean),
      description,
      url,
      imageUrl: absoluteUrl(region.find("img").first().attr("src"), pageUrl),
      duration,
      readiness,
      readinessLabel: READINESS[readiness].label,
      readinessReason: explicitSchool
        ? "Harvard labels this as introductory or school-relevant material; check the source for prerequisites."
        : readiness === "bridge"
          ? "This is a university-level Harvard course. Use the foundation recommendations before diving in."
          : "A beginner-facing Harvard course that can be a supported stretch for a high-school learner.",
      sourceName: "Harvard Online",
      sourceUrl: CATALOG,
      sourceKind: "scrape",
      free: true,
      lastSeenAt: now,
    });
  });
  return courses;
}

function parseCs50Ap(html: string, now: string): OpenCourse | null {
  const $ = cheerio.load(html);
  const title = cleanDescription($("h1").first().text() || "CS50 AP", 180);
  const pageText = $("body").text();
  if (!/CS50 AP/i.test(pageText) || !/high school/i.test(pageText)) return null;
  const aboutHeading = $("h2").filter((_, heading) => /about this course/i.test($(heading).text())).first();
  const description = cleanDescription(
    aboutHeading.nextAll("p").first().text()
    || $('meta[name="description"]').attr("content")
    || ""
  );
  if (!description) return null;
  const url = "https://cs50.harvard.edu/ap/";
  return {
    id: stableCourseId("harvard", url),
    title: title.includes("CS50 AP") ? title : "CS50 AP: Computer Science for High School",
    provider: "Harvard University",
    providerId: "harvard",
    providerShort: "Harvard",
    subject: "Computer Science",
    topics: ["Computer Science", "AP CSP", "Programming"],
    description,
    url,
    readiness: "high",
    readinessLabel: READINESS.high.label,
    readinessReason: "CS50 states that this version is designed specifically for students in high school.",
    sourceName: "Harvard CS50",
    sourceUrl: url,
    sourceKind: "scrape",
    free: true,
    lastSeenAt: now,
  };
}

export async function scrapeHarvard(now: string): Promise<OpenCourse[]> {
  const results = await Promise.allSettled([
    fetchText(`${CATALOG}?page=0`),
    fetchText(`${CATALOG}?page=1`),
    fetchText("https://cs50.harvard.edu/ap/"),
  ]);
  const courses = results.slice(0, 2).flatMap((result, index) =>
    result.status === "fulfilled" ? parseHarvardCatalog(result.value, `${CATALOG}?page=${index}`, now) : []
  );
  if (results[2]?.status === "fulfilled") {
    const cs50 = parseCs50Ap(results[2].value, now);
    if (cs50) courses.unshift(cs50);
  }
  if (!courses.length) {
    const firstError = results.find((result) => result.status === "rejected");
    throw firstError?.reason ?? new Error("No Harvard courses found");
  }
  return courses;
}