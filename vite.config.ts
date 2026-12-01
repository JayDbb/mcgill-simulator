import { statSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  // The size of the props file, so that the title screen can count its bytes: the manifest does not
  // list it, and Content-Length counts compressed bytes when a server compresses the file.
  define: { __PROPS_BYTES__: JSON.stringify(statSync(resolve(import.meta.dirname, "public/data/props.json")).size) },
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
