/**
 * Forbes Field: the large artificial-turf pitch north-west of Percival Molson Stadium.
 *
 * Verified from OSM: the surface is way/30176607 ("Terrain Forbes", `sport=soccer`), a 101 m by
 * 55 m rectangle on level ground (the terrain varies by 0.2 m). Its north-west end lies beyond
 * the pack's terrain (z below -838), where the sky backdrop's slopes begin, so that end and the
 * goal there are hidden until the playable bounds are raised. Approximated from the aerial
 * photograph (docs/provenance/landmark-references.json), which shows a dark teal-green surface
 * with faint white and yellow lines and no visible goals, fence or floodlights: the soccer
 * markings, the gridiron cross lines and the two goals are our reading of those faint lines.
 */
import { KIND } from "../facades/geometry.ts";
import type { Kit, P2, Paint } from "./kit.ts";
import { gridironLines, levelOver, mowingBands, pitchFrame, soccerMarkings } from "./rutherford.ts";
import { goal, TURF_DARK } from "./sportsfield.ts";

export const FORBES_FIELD_ID = "way/30176607";

const SKIRT: Paint = { surface: "concrete", color: "#b9bcc4", kind: KIND.bare };
/** The slightly lighter mowing band of Forbes Field's darker turf. */
const TURF_DARK_LIGHT: Paint = { surface: "smooth", color: "#4a7d55", kind: KIND.bare };

/** Turf, markings and goals; walkable. Built inside the athletics landmark's range (athletics.ts). */
export function buildForbesField(kit: Kit): void {
  const area = kit.world.areas.find((a) => a.id === FORBES_FIELD_ID);
  if (!area) return;
  const frame = pitchFrame(kit, "forbes-field", area.rings[0]!);
  kit.datum = levelOver(kit, frame);
  const turf = 0.08;
  kit.cap(frame.outline, turf, TURF_DARK);
  kit.floor(frame.outline, turf);
  // The far end stands over coarser ground that can be lower: a skirt closes the gap.
  kit.walls(frame.outline, -3.5, turf, SKIRT);
  const length = Math.min(96, frame.s[1] - frame.s[0] - 5);
  const width = Math.min(54, frame.d[1] - frame.d[0] - 4);
  const centre: P2 = [(frame.s[0] + frame.s[1]) / 2, (frame.d[0] + frame.d[1]) / 2];
  mowingBands(kit, length, width, turf + 0.012, TURF_DARK_LIGHT, centre);
  gridironLines(kit, length, width, turf + 0.025, centre);
  soccerMarkings(kit, length, width, turf + 0.04, centre);
  for (const end of [-1, 1] as const) goal(kit, centre[0] + end * (length / 2), centre[1], (-end) as 1 | -1, turf + 0.04);
}
