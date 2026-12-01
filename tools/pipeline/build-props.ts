/** Writes public/data/props.json and its report. Offline: reads only committed inputs. */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { PROP_TYPES, TREE_KINDS } from "../../src/render/props/schema.ts";
import { buildProps } from "./props/build.ts";
import { PROPS_PATHS } from "./props/paths.ts";
import { reportMarkdown } from "./props/report.ts";

const built = buildProps();
mkdirSync(dirname(PROPS_PATHS.output), { recursive: true });
writeFileSync(PROPS_PATHS.output, built.json);
writeFileSync(PROPS_PATHS.report, reportMarkdown(built));
for (const type of PROP_TYPES) {
  const { osm, hand } = built.report.kept[type];
  console.log(`${type}: ${osm} from OSM, ${hand} hand-placed`);
}
console.log(`signs: ${built.file.signs.length} hand-placed; tree kinds: ${TREE_KINDS.join(", ")}`);
console.log(built.report.dropped);
console.log(`Wrote ${PROPS_PATHS.output} (${built.json.length} bytes)`);
