import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { getCatalog } from "./server/catalog";

type MiddlewareHost = {
  middlewares: {
    use: (
      route: string,
      handler: (request: IncomingMessage, response: ServerResponse) => Promise<void>
    ) => void;
  };
};

/** Runs the same catalog aggregator locally and in the deployed function. */
function attachCatalogApi(server: MiddlewareHost): void {
  server.middlewares.use("/api/catalog", async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.statusCode = 405;
      response.setHeader("allow", "GET, HEAD");
      response.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }
    try {
      const url = new URL(request.url ?? "/", "http://openstart.local");
      const force = url.searchParams.get("refresh") === "1";
      const payload = await getCatalog(force);
      response.statusCode = 200;
      response.setHeader("content-type", "application/json; charset=utf-8");
      response.setHeader("cache-control", force ? "no-store" : "no-cache");
      response.setHeader("x-openstart-live", payload.live ? "1" : "0");
      response.end(request.method === "HEAD" ? undefined : JSON.stringify(payload));
    } catch {
      response.statusCode = 503;
      response.setHeader("content-type", "application/json; charset=utf-8");
      response.end(JSON.stringify({ error: "Course catalogue is temporarily unavailable" }));
    }
  });
}

export function openStartApi(): Plugin {
  return {
    name: "openstart-catalog-api",
    configureServer: attachCatalogApi,
    configurePreviewServer: attachCatalogApi,
  };
}
