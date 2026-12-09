import { getCatalog } from "../server/catalog";

async function handleCatalog(request: Request): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: { allow: "GET, HEAD" } });
  }
  const url = new URL(request.url);
  const force = url.searchParams.get("refresh") === "1";
  const payload = await getCatalog(force);
  return Response.json(payload, {
    headers: {
      "cache-control": force
        ? "no-store"
        : "public, s-maxage=43200, stale-while-revalidate=86400",
      "x-openstart-live": payload.live ? "1" : "0",
    },
  });
}

// Vercel's Web Standard function export. The same handler is exercised by the
// API contract tests and by the Vite development/preview adapter.
export default { fetch: handleCatalog };
