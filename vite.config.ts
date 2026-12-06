import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Host 0.0.0.0 so the dev server is reachable from the Arena live preview
// (and from a phone on the same network during development).
export default defineConfig({
  plugins: [react()],
  server: { host: "0.0.0.0", port: 5173, allowedHosts: true },
  preview: { host: "0.0.0.0", port: 5173, allowedHosts: true },
});
