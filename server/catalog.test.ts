import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCatalogCache, getCatalog } from "./catalog";

function jsonResponse(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

const MIT_RESOURCE = {
  id: 1,
  title: "Introduction to Computer Science and Programming in Python",
  description: "An introduction for students with little or no programming experience.",
  url: "https://ocw.mit.edu/courses/6-0001/",
  topics: [{ name: "Computer Science" }],
  departments: [{ name: "Electrical Engineering and Computer Science" }],
  runs: [{ semester: "Fall", year: 2016, level: [{ name: "Undergraduate" }] }],
  published: true,
};

const HARVARD_HTML = `<article><h3><a href="/course/justice">Justice</a></h3><a href="/subject/government">Government</a><p>An exploration of moral and political philosophy.</p></article>`;
const YALE_HTML = `<table><tr><td>Economics</td><td>252</td><td><a href="/economics/econ-252-11">Financial Markets</a></td><td>Robert J. Shiller</td><td>2011</td></tr></table>`;
const YALE_DETAIL_HTML = `<main><h2>About the Course</h2><p>An overview of financial markets, risk management and behavioral finance.</p></main>`;
const STANFORD_HTML = `<article><h3><a href="/courses/cs106a">Programming Methodologies</a></h3><p>An introduction to computer science for beginners.</p></article>`;
const STANFORD_DETAIL_HTML = `<html><head><meta name="description" content="A Stanford introduction to programming and computer science for beginners."></head></html>`;

function stubFetch(overrides: Record<string, () => Response | Promise<Response>> = {}) {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    for (const [needle, respond] of Object.entries(overrides)) {
      if (url.includes(needle)) return respond();
    }
    if (url.includes("api.learn.mit.edu")) return jsonResponse({ results: [MIT_RESOURCE] });
    if (url.includes("pll.harvard.edu")) return new Response(HARVARD_HTML, { status: 200 });
    if (url.includes("cs50.harvard.edu")) return new Response("<html><head><title>CS50 AP</title></head><body><h1>CS50 AP</h1></body></html>", { status: 200 });
    if (url === "https://oyc.yale.edu/courses") return new Response(YALE_HTML, { status: 200 });
    if (url.includes("oyc.yale.edu/")) return new Response(YALE_DETAIL_HTML, { status: 200 });
    if (url.includes("online.stanford.edu/courses/")) return new Response(STANFORD_DETAIL_HTML, { status: 200 });
    if (url.includes("online.stanford.edu")) return new Response(STANFORD_HTML, { status: 200 });
    return new Response("not found", { status: 404 });
  }));
}

describe("live university catalogue aggregation", () => {
  beforeEach(() => clearCatalogCache());
  afterEach(() => vi.unstubAllGlobals());

  it("combines every live source with attribution and interleaves universities", async () => {
    stubFetch();
    const payload = await getCatalog();
    expect(payload.live).toBe(true);
    expect(payload.cached).toBe(false);
    expect(payload.sources.map((source) => [source.id, source.status])).toEqual([
      ["mit", "live"],
      ["harvard", "live"],
      ["yale", "live"],
      ["stanford", "live"],
    ]);
    expect(payload.courses.length).toBeGreaterThanOrEqual(4);
    expect(payload.courses.every((course) => course.url.startsWith("https://") && course.sourceUrl.startsWith("https://"))).toBe(true);
    expect(new Set(payload.courses.slice(0, 4).map((course) => course.providerId)).size).toBeGreaterThan(1);
  });

  it("serves a transparent snapshot when every university is unreachable", async () => {
    stubFetch({
      "api.learn.mit.edu": () => Promise.reject(new Error("offline")),
      "harvard.edu": () => Promise.reject(new Error("offline")),
      "oyc.yale.edu": () => Promise.reject(new Error("offline")),
      "online.stanford.edu": () => Promise.reject(new Error("offline")),
    });
    const payload = await getCatalog(true);
    expect(payload.live).toBe(false);
    expect(payload.cached).toBe(true);
    expect(payload.notice).toContain("starter snapshot");
    expect(payload.sources.every((source) => source.status === "snapshot")).toBe(true);
    expect(payload.courses.length).toBeGreaterThan(0);
  });

  it("keeps successful sources when one catalogue fails", async () => {
    stubFetch({ "online.stanford.edu": () => new Response("blocked", { status: 403 }) });
    const payload = await getCatalog(true);
    expect(payload.live).toBe(true);
    expect(payload.sources.find((source) => source.id === "stanford")?.status).toBe("error");
    expect(payload.sources.find((source) => source.id === "mit")?.status).toBe("live");
    expect(payload.notice).toContain("Stanford");
    expect(payload.courses.some((course) => course.providerId === "stanford")).toBe(false);
  });

  it("uses the twelve-hour cache and can force a fresh sync", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ results: [MIT_RESOURCE] }));
    vi.stubGlobal("fetch", fetchMock);
    await getCatalog(true);
    const calls = fetchMock.mock.calls.length;
    const cached = await getCatalog();
    expect(cached.cached).toBe(true);
    expect(fetchMock.mock.calls.length).toBe(calls);
    await getCatalog(true);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(calls);
  });
});