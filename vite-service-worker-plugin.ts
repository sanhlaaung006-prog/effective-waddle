import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite";

const ASSET_PLACEHOLDER = "const PRECACHE_ASSETS = [];";
const BUILD_PLACEHOLDER = "__BUILD_ID__";

async function listFiles(directory: string, root = directory): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return listFiles(absolute, root);
    if (!entry.isFile()) return [];
    const relative = path.relative(root, absolute).split(path.sep).join("/");
    return relative === "sw.js" || relative.endsWith(".map") ? [] : [`/${relative}`];
  }));
  return files.flat().sort();
}

/**
 * Replaces the service-worker placeholders after Vite has emitted hashed assets.
 * This makes lazy routes and self-hosted fonts available on a first offline reload.
 */
export function serviceWorkerPrecache(): Plugin {
  return {
    name: "openstart-service-worker-precache",
    apply: "build",
    async closeBundle() {
      const dist = path.resolve(process.cwd(), "dist");
      const swPath = path.join(dist, "sw.js");
      const template = await readFile(swPath, "utf8");
      if (!template.includes(ASSET_PLACEHOLDER) || !template.includes(BUILD_PLACEHOLDER)) {
        throw new Error("The service worker is missing its precache placeholders");
      }
      const assets = await listFiles(dist);
      const buildId = createHash("sha256")
        .update(template)
        .update(assets.join("\n"))
        .digest("hex")
        .slice(0, 12);
      const output = template
        .replace(ASSET_PLACEHOLDER, `const PRECACHE_ASSETS = ${JSON.stringify(assets)};`)
        .split(BUILD_PLACEHOLDER)
        .join(buildId);
      await writeFile(swPath, output);
    },
  };
}
