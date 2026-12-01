/** CI gate: the committed props file and report must match a fresh offline build. */
import { readFileSync } from "node:fs";
import { buildProps } from "./props/build.ts";
import { PROPS_PATHS } from "./props/paths.ts";
import { reportMarkdown } from "./props/report.ts";

try {
  const built = buildProps();
  if (readFileSync(PROPS_PATHS.output, "utf8") !== built.json || readFileSync(PROPS_PATHS.report, "utf8") !== reportMarkdown(built)) {
    throw new Error("Props are stale: inputs or pipeline changed. Run npm run props:build");
  }
  const total = Object.values(built.file.props).reduce((sum, rows) => sum + rows.length, 0);
  console.log(`Props OK: ${total} props and ${built.file.signs.length} signs, reproducible.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
