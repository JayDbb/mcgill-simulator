import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  // Agent worktrees live under .claude/ and have their own copies of the tests.
  test: { exclude: ["**/node_modules/**", "**/.claude/**", "dist/**"] },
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
