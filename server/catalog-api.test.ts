import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "../api/catalog";

const handle = handler.fetch;
import { clearCatalogCache } from "./catalog";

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

describe("deployed catalogue function", () => {
  afterEach(() => {
    clearCatalogCache();
    vi.unstubAllGlobals();
  });

  it("returns JSON with cache headers and source attribution", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ results: [MIT_RESOURCE] }), { status: 200 })));
    const response = await handle(new Request("https://openstart.example/api/catalog"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=43200");
    const payload = await response.json();
    expect(payload.courses[0].sourceUrl).toContain("api.learn.mit.edu");
    expect(response.headers.get("x-openstart-live")).toBe(payload.live ? "1" : "0");
  });

  it("supports an explicit refresh without sharing that response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ results: [MIT_RESOURCE] }), { status: 200 })));
    const response = await handle(new Request("https://openstart.example/api/catalog?refresh=1"));
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects unsupported methods", async () => {
    const response = await handle(new Request("https://openstart.example/api/catalog", { method: "POST" }));
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, HEAD");
  });
});