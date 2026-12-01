import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  worker: { format: "es" },
  build: {
    // Three.js alone is close to the 500 kB default warning.
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        viewer: resolve(import.meta.dirname, "viewer.html"),
      },
    },
  },
});
