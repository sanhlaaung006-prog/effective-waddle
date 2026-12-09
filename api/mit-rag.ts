import {
  MIT_READER_COURSES,
  buildMitRag,
  fetchMitCourseIndex,
  fetchMitReading,
  retrieveMitRag,
  validateMitUrl,
} from "../server/mit-content";

function json(value: unknown, init: ResponseInit = {}): Response {
  return Response.json(value, {
    ...init,
    headers: {
      "cache-control": "public, s-maxage=43200, stale-while-revalidate=86400",
      ...(init.headers ?? {}),
    },
  });
}

async function handleMitRag(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { allow: "GET, HEAD, OPTIONS", "cache-control": "no-store" } });
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json({ error: "Method not allowed" }, { status: 405, headers: { allow: "GET, HEAD", "cache-control": "no-store" } });
  }

  const url = new URL(request.url);
  const courseUrl = url.searchParams.get("course") ?? MIT_READER_COURSES[0].url;
  const mode = url.searchParams.get("mode") ?? "rag";

  try {
    validateMitUrl(courseUrl);
    if (mode === "courses") {
      return json({ courses: MIT_READER_COURSES });
    }
    if (mode === "index") {
      return json(await fetchMitCourseIndex(courseUrl));
    }
    if (mode === "read") {
      const pageUrl = url.searchParams.get("page");
      if (!pageUrl) return json({ error: "A MIT page URL is required." }, { status: 400, headers: { "cache-control": "no-store" } });
      const safePage = validateMitUrl(pageUrl, true).toString();
      const courseTitle = (url.searchParams.get("courseTitle") || "MIT OpenCourseWare").slice(0, 200);
      const pageTitle = (url.searchParams.get("pageTitle") || "").slice(0, 200);
      // The reader already fetched the course index to choose this page.
      // Fetching up to 34 index pages again for every chapter would be slow and
      // wasteful; pass the two display titles along with the page request.
      const page = await fetchMitReading({ title: courseTitle, url: courseUrl }, safePage);
      if (pageTitle && page.kind === "pdf") page.title = pageTitle;
      return json(page);
    }
    if (mode === "retrieve") {
      const query = url.searchParams.get("q") ?? "";
      const k = Number(url.searchParams.get("k") ?? 4);
      return json(await retrieveMitRag(courseUrl, query, Number.isFinite(k) ? k : 4));
    }
    const limit = Number(url.searchParams.get("limit") ?? 6);
    return json(await buildMitRag(courseUrl, Number.isFinite(limit) ? limit : 6));
  } catch (error) {
    const detail = error instanceof Error ? error.message : "MIT content is unavailable";
    return json({ error: detail }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}

export default { fetch: handleMitRag };