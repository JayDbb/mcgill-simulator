/** The one build command: validated packs and review reports from the committed inputs. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildOutputs, MANIFEST } from "./outputs.ts";
import { PATHS } from "./paths.ts";

// Nothing is written unless the whole build is valid.
const { manifest, packs, reports } = buildOutputs();
mkdirSync(PATHS.packDir, { recursive: true });
for (const [file, bytes] of Object.entries(packs)) writeFileSync(join(PATHS.packDir, file), bytes);
writeFileSync(join(PATHS.packDir, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`);
for (const [file, text] of Object.entries(reports)) writeFileSync(join(PATHS.reportDir, file), text);
console.log(reports["geometry-review.md"]);
for (const [file, bytes] of Object.entries(packs)) console.log(`${file}: ${bytes.length} bytes`);
