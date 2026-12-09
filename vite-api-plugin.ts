import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { getCatalog } from "./server/catalog";
import { MIT_READER_COURSES, buildMitRag, fetchMitCourseIndex, fetchMitReading, validateMitUrl } from "./server/mit-content";

type MiddlewareHost = {
  middlewares: {
    use: (
      route: string,
      handler: (request: IncomingMessage, response: ServerResponse) => Promise<void>
    ) => void;
  };
};

function sendJson(response: ServerResponse, status: number, value: unknown, cacheControl = "no-cache"): void {
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", cacheControl);
  response.end(JSON.stringify(value));
}

function attachMitRagApi(server: MiddlewareHost): void {
  server.middlewares.use("/api/mit-rag", async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      sendJson(response, 405, { error: "Method not allowed" });
      return;
    }
    try {
      const url = new URL(request.url ?? "/", "http://openstart.local");
      const courseUrl = url.searchParams.get("course") ?? MIT_READER_COURSES[0].url;
      const mode = url.searchParams.get("mode") ?? "rag";
      validateMitUrl(courseUrl);
      if (mode === "courses") {
        sendJson(response, 200, { courses: MIT_READER_COURSES });
      } else if (mode === "index") {
        sendJson(response, 200, await fetchMitCourseIndex(courseUrl));
      } else if (mode === "read") {
        const pageUrl = url.searchParams.get("page");
        if (!pageUrl) {
          sendJson(response, 400, { error: "A MIT page URL is required." });
          return;
        }
        const safePage = validateMitUrl(pageUrl, true).toString();
        const courseTitle = (url.searchParams.get("courseTitle") || "MIT OpenCourseWare").slice(0, 200);
        const pageTitle = (url.searchParams.get("pageTitle") || "").slice(0, 200);
        const page = await fetchMitReading({ title: courseTitle, url: courseUrl }, safePage);
        if (pageTitle && page.kind === "pdf") page.title = pageTitle;
        sendJson(response, 200, page);
      } else {
        const limit = Number(url.searchParams.get("limit") ?? 6);
        sendJson(response, 200, await buildMitRag(courseUrl, Number.isFinite(limit) ? limit : 6));
      }
    } catch (error) {
      sendJson(response, 502, { error: error instanceof Error ? error.message : "MIT content is unavailable" });
    }
  });
}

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
    configureServer(server) {
      attachCatalogApi(server);
      attachMitRagApi(server);
    },
    configurePreviewServer(server) {
      attachCatalogApi(server);
      attachMitRagApi(server);
    },
  };
}
