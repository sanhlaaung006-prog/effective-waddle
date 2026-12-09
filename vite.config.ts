import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { openStartApi } from "./vite-api-plugin";
import { serviceWorkerPrecache } from "./vite-service-worker-plugin";

// Host 0.0.0.0 so the dev server is reachable from the Arena live preview
// (and from a phone on the same network during development).
export default defineConfig({
  plugins: [react(), openStartApi(), serviceWorkerPrecache()],
  server: { host: "0.0.0.0", port: 5173, allowedHosts: true },
  preview: { host: "0.0.0.0", port: 5173, allowedHosts: true },
});