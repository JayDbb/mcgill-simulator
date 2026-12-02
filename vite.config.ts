import { statSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  // The size of the props file, so that the title screen can count its bytes: the manifest does not
  // list it, and Content-Length counts compressed bytes when a server compresses the file.
  define: { __PROPS_BYTES__: JSON.stringify(statSync(resolve(import.meta.dirname, "public/data/props.json")).size) },
  // Agent worktrees live under .claude/ and have their own copies of the tests.
  test: {
    exclude: ["**/node_modules/**", "**/.claude/**", "dist/**"],
    // Many tests build the real campus (landmarks, collision, fuzz): on a busy machine or the CI runner they take
    // longer than vitest's default 5 s, and they have been timing out in full runs while passing alone.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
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
