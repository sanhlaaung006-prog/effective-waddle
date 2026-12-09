async function handleCatalog(request: Request): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: { allow: "GET, HEAD" } });
  }
  try {
    const url = new URL(request.url);
    const force = url.searchParams.get("refresh") === "1";
    // Lazy loading keeps a module/startup failure inside this JSON boundary
    // instead of turning the endpoint into an opaque platform HTML error.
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
