import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The build is served by FastAPI from job_goblin/web (and committed, so the GUI runs without Node).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { outDir: "../job_goblin/web", emptyOutDir: true },
  server: { proxy: { "/api": "http://127.0.0.1:8765" } },
});
