import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "node_modules/", ".claude/", "confirm-ci.mjs", "pack-identity.mjs"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["public/admin/**/*.js"],
    languageOptions: {
      globals: {
        document: "readonly",
        window: "readonly",
        fetch: "readonly",
        sessionStorage: "readonly",
        Blob: "readonly",
        URL: "readonly",
      },
    },
  },
  {
    // Node scripts that also run code inside the browser page (page.evaluate).
    files: ["trailer/tools/**/*.mjs"],
    languageOptions: {
      globals: {
        process: "readonly",
        console: "readonly",
        window: "readonly",
        document: "readonly",
        Event: "readonly",
        MouseEvent: "readonly",
        WheelEvent: "readonly",
      },
    },
  },
);
