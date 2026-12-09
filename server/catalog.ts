import { cleanDescription, uniqueCourses, type CatalogPayload, type CatalogSource, type OpenCourse, type ProviderId } from "../src/lib/open-course";
import { fallbackCatalog } from "./fallback";
import { scrapeHarvard } from "./scrapers/harvard";
import { scrapeMit } from "./scrapers/mit";
import { scrapeStanford } from "./scrapers/stanford";
import { scrapeYale } from "./scrapers/yale";

interface Adapter {
  id: ProviderId;
  name: string;
  url: string;
  kind: "api" | "scrape";
  run: (now: string) => Promise<OpenCourse[]>;
}

const ADAPTERS: Adapter[] = [
  { id: "mit", name: "MIT OpenCourseWare", url: "https://ocw.mit.edu/", kind: "api", run: scrapeMit },
  { id: "harvard", name: "Harvard University", url: "https://pll.harvard.edu/catalog/free", kind: "scrape", run: scrapeHarvard },
  { id: "yale", name: "Open Yale Courses", url: "https://oyc.yale.edu/courses", kind: "scrape", run: scrapeYale },
  { id: "stanford", name: "Stanford Online", url: "https://online.stanford.edu/explore", kind: "scrape", run: scrapeStanford },
];

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
let cache: { expiresAt: number; payload: CatalogPayload } | null = null;
let inFlight: Promise<CatalogPayload> | null = null;

function errorMessage(reason: unknown): string {
  const raw = reason instanceof Error ? reason.message : "Source unavailable";
  return cleanDescription(raw, 180);
}

function interleave(courses: OpenCourse[]): OpenCourse[] {
  const groups = new Map<ProviderId, OpenCourse[]>();
  for (const course of courses) {
    const group = groups.get(course.providerId) ?? [];
    group.push(course);
    groups.set(course.providerId, group);
  }
  const result: OpenCourse[] = [];
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const group of groups.values()) {
      const next = group.shift();
      if (next) {
        result.push(next);
        remaining = true;
      }
    }
  }
  return result;
}

async function fetchLive(): Promise<CatalogPayload> {
  const fetchedAt = new Date().toISOString();
  const settled = await Promise.allSettled(ADAPTERS.map((adapter) => adapter.run(fetchedAt)));
  const sources: CatalogSource[] = [];
  const courses: OpenCourse[] = [];

  settled.forEach((result, index) => {
    const adapter = ADAPTERS[index];
    if (result.status === "fulfilled") {
      const sourceCourses = uniqueCourses(result.value).slice(0, 36);
      courses.push(...sourceCourses);
      sources.push({
        id: adapter.id,
        name: adapter.name,
        url: adapter.url,
        kind: adapter.kind,
        status: "live",
        courseCount: sourceCourses.length,
        fetchedAt,
      });
    } else {
      sources.push({
        id: adapter.id,
        name: adapter.name,
        url: adapter.url,
        kind: adapter.kind,
        status: "error",
        courseCount: 0,
        fetchedAt,
        message: errorMessage(result.reason),
      });
    }
  });

  if (!courses.length) throw new Error(sources.map((source) => `${source.name}: ${source.message}`).join(" · "));

  const failed = sources.filter((source) => source.status === "error");
  return {
    courses: interleave(uniqueCourses(courses)).slice(0, 120),
    sources,
    fetchedAt,
    live: true,
    cached: false,
    notice: failed.length
      ? `${failed.map((source) => source.name).join(" and ")} could not be reached. Showing the sources that responded.`
      : undefined,
  };
}

export async function getCatalog(force = false): Promise<CatalogPayload> {
  const now = Date.now();
  if (!force && cache && cache.expiresAt > now) {
    return { ...cache.payload, cached: true };
  }
  if (inFlight) return inFlight;

  inFlight = (async () => {
    try {
      const payload = await fetchLive();
      cache = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
      return payload;
    } catch (error) {
      if (cache) {
        return {
          ...cache.payload,
          cached: true,
          notice: `Live refresh failed. Showing the last successful university sync from ${new Date(cache.payload.fetchedAt).toLocaleString("en")}.`,
        };
      }
      const fallback = fallbackCatalog();
      return {
        ...fallback,
        notice: `${fallback.notice} (${errorMessage(error)})`,
      };
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

export function clearCatalogCache(): void {
  cache = null;
  inFlight = null;
}