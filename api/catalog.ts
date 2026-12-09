async function handleCatalog(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { allow: "GET, HEAD, OPTIONS" } });
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: { allow: "GET, HEAD" } });
  }
  try {
    const url = new URL(request.url);
    const force = url.searchParams.get("refresh") === "1";
    // Keep module-load failures inside this JSON boundary. A missing runtime
    // dependency or a bundler problem should be diagnosable, not an opaque
    // platform HTML 500 page.
    const { getCatalog } = await import("../server/catalog");
    const payload = await getCatalog(force);
    return Response.json(payload, {
      headers: {
        "cache-control": force
          ? "no-store"
          : "public, s-maxage=43200, stale-while-revalidate=86400",
        "x-openstart-live": payload.live ? "1" : "0",
      },
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown server error";
    return Response.json({ error: "Catalogue function failed", detail }, {
      status: 500,
      headers: { "cache-control": "no-store" },
    });
  }
}

// Vercel's Web Standard function export. The same handler is exercised by the
// API contract tests and by the Vite development/preview adapter.
export default { fetch: handleCatalog };
