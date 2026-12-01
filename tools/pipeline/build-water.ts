/** Writes data/water.json. Offline: reads only committed inputs. */
import { writeFileSync } from "node:fs";
import { buildWater } from "./water/build.ts";
import { WATER_PATHS } from "./water/paths.ts";

const { file, json } = buildWater();
writeFileSync(WATER_PATHS.output, json);
for (const feature of file.features) console.log(`${feature.kind} ${feature.id} ${feature.name ?? ""} (${feature.points.length / 2} points)`);
console.log("dropped:", file.dropped);
