import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// Dev server proxies the API so the UI and backend stay on DFC's own ports (8760 / 5760).
export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", proxy: { "/api": `http://127.0.0.1:${process.env.DFC_PORT ?? 8760}` } },
});
