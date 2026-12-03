/**
 * University Centre (the Shatner Building, 3480 McTavish Street; ARCOP, 1965), modelled by hand as
 * a mid-century concrete block: a visible frame of piers and floor bands with wide glazed bays
 * between them, a flat roof with a heavy parapet, and a deep concrete entrance canopy on the
 * McTavish (+s) face.
 *
 * Plan: the OSM outline of way/30176564 (verified), about 38 by 37 m. Massing and storey rhythm follow
 * an owner-supplied street photograph (private, not in the repo); no lettering, logos or crests.
 */
import { rect, type Kit, type Paint, type Wall } from "./kit.ts";
import { onWall } from "./kit.ts";
import { KIND } from "../facades/geometry.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const CENTRE_AXIS = [0.8192, 0.5736] as const;
// Reference (owner photo "SSMU building", private): a precast-concrete block. Ground storey of heavy blind concrete with
// slot windows, one glazed storey with ribbed mullions, then two storeys of deep precast panels that overhang the
// glass, ribbed vertically and slotted at the head, with a full-height glass stair bay between blocks.
export const CENTRE_HEIGHT = { ground: 5.8, glass: 10.6, roof: 21.6 } as const;

const CONCRETE: Paint = stone("concrete", "#bab2a1");
const RIB: Paint = stone("concrete", "#aca494");
const BAND: Paint = stone("concrete", "#a39b8b");
const DECK: Paint = { surface: "flat", color: "#8e8b84" };
const SLOT: Paint = { surface: "flat", color: "#34322d" };
const GLASS: Paint = { surface: "smooth", color: "#86a2b4", kind: KIND.bare };
const BANNER: Paint = { surface: "flat", color: "#8c2a33" };
const FRAME = "#2f3a40";

/** The McTavish face's centre line (frame coordinates) and the glazed entrance bay's half-span. */
const ENTRANCE = { s: -137, d: 141, half: 6 } as const;
const zone = (wall: Wall, u: number): "stair" | "entrance" | "plain" => {
  const [s, d] = onWall(wall, u);
  if (s < ENTRANCE.s - 2 || s > ENTRANCE.s + 2) return "plain";
  if ((d > 130.5 && d < 133.5) || (d > 145.5 && d < 149)) return "stair";
  return Math.abs(d - ENTRANCE.d) < ENTRANCE.half ? "entrance" : "plain";
};

export const universityCentre: Landmark = {
  name: "university-centre",
  replaces: ["way/30176564"],
  build(kit: Kit) {
    kit.frame("university-centre", CENTRE_AXIS);
    const building = kit.world.buildings.find((b) => b.id === "way/30176564");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-137, 141]);
    const { ground, glass, roof } = CENTRE_HEIGHT;
    kit.mass(outline, roof, CONCRETE, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 4) return;
      const bays = Math.max(1, Math.floor(wall.length / (wall.length < 9 ? 3.2 : 4.7)));
      const bay = wall.length / bays;
      // The heavy parapet and the cantilevered precast block over the glazed storey.
      kit.slab(wall, 0, wall.length, roof - 1.2, roof + 0.6, 0.5, BAND);
      for (let i = 0; i < bays; i++) {
        if (zone(wall, (i + 0.5) * bay) === "stair") continue;
        const a = i * bay, b = (i + 1) * bay;
        kit.slab(wall, a, b, glass, roof - 1.2, 2.0, CONCRETE);
        kit.slab(wall, a, b, ground - 0.5, ground + 0.2, 0.55, BAND);
        kit.slab(wall, a, b, glass - 0.9, glass, 0.7, BAND);
      }
      for (let i = 0; i < bays; i++) {
        const u0 = i * bay;
        const u = u0 + bay / 2;
        const z = zone(wall, u);
        if (z === "stair") {
          // The full-height glass stair bay: panes between transoms.
          // A curtain wall: one tall pane of dark glass with thin horizontal transoms and a dark reveal either side.
          kit.panel(wall, u0 + 0.5, u0 + bay - 0.5, 0.6, roof - 1.3, 0.12, GLASS);
          for (let y = 2.6; y < roof - 1.5; y += 2.0) kit.slab(wall, u0 + 0.4, u0 + bay - 0.4, y, y + 0.16, 0.3, BAND);
          kit.slab(wall, u0, u0 + 0.5, 0.6, roof - 1.3, 0.35, SLOT);
          kit.slab(wall, u0 + bay - 0.5, u0 + bay, 0.6, roof - 1.3, 0.35, SLOT);
          continue;
        }
        // Panel faces under the roof: a dark slot at the head and a shadow line at the foot of each deep panel.
        kit.panel(wall, u0 + 0.5, u0 + bay - 0.5, roof - 3.0, roof - 1.5, 2.05, SLOT);
        kit.panel(wall, u0 + 0.5, u0 + bay - 0.5, glass + 0.2, glass + 1.0, 2.05, SLOT);
        // The glazed storey: tall panes between ribbed mullions.
        kit.panel(wall, u0 + 0.5, u0 + bay - 0.5, glass - 0.75, glass - 0.2, 0.72, SLOT);
        kit.panel(wall, u0 + 0.5, u0 + bay - 0.5, ground + 0.3, ground + 0.8, 0.57, SLOT);
        for (const f of [0.27, 0.73]) opening(kit, wall, u0 + bay * f, ground + 0.95, glass - 1.0, bay * 0.36, { lit: z === "entrance" ? 0.85 : 0.5, frame: FRAME, surround: null });
        // Ground storey: blind concrete with slot windows, except at the entrance where it is glazed.
        if (z === "entrance") opening(kit, wall, u, 0.9, ground - 0.7, bay - 1.0, { lit: 0.85, frame: FRAME, surround: null });
        else opening(kit, wall, u, 1.7, ground - 1.5, Math.min(1.2, bay - 2), { lit: 0.25, frame: FRAME, surround: null });
      }
      // Vertical ribs of the precast block, and mullion piers through the glazed storey.
      for (let i = 0; i <= bays; i++) {
        const u = Math.min(wall.length - 0.35, Math.max(0.35, i * bay));
        kit.slab(wall, u - 0.35, u + 0.35, glass, roof - 1.2, 2.9, RIB);
        if (zone(wall, Math.min(wall.length, u + 0.1)) === "stair" && zone(wall, Math.max(0, u - 0.1)) === "stair") continue;
        kit.slab(wall, u - 0.4, u + 0.4, ground + 0.2, glass - 0.9, 0.95, RIB);
      }
    });
    // Entrance recess on the McTavish (+s) face, centred on d = 141: the glass storey and blocks overhang a shallow canopy.
    const face: Wall = { origin: [-137, 129], along: [0, 1], out: [1, 0] };
    // The forecourt under and in front of the canopy is paved (ground layer), not lawn.
    kit.paved([onWall(face, -8, 0), onWall(face, 31, 0), onWall(face, 31, 22), onWall(face, -8, 22)]);
    // Three low concrete steps up to the glazed doors, each a walkable floor (a 0.2 m rise, under the 1.1 m climb height),
    // 0.9 m deep, the highest against the wall.
    for (let i = 0; i < 3; i++) {
      const top = 0.6 - i * 0.2;
      const step = rect(ENTRANCE.s + i * 0.9, ENTRANCE.s + 0.9 + i * 0.9, ENTRANCE.d - 8, ENTRANCE.d + 8);
      kit.prism(step, "ground", top, BAND, BAND);
      kit.floor(step, top);
    }
    kit.slab(face, 6, 18, ground - 0.5, ground + 0.2, 3.0, SLOT);
    // A plain red entrance band (no lettering) on the soffit face.
    kit.panel(face, 7, 17, ground - 1.7, ground - 0.7, 3.02, BANNER);
    // The long concrete retaining wall along the street, right of the entrance (a barrier, not a step: 3 m).
    kit.box(ENTRANCE.s + 0.2, ENTRANCE.s + 2.6, ENTRANCE.d + ENTRANCE.half + 1.0, ENTRANCE.d + 21, "ground", 3.1, CONCRETE);
    kit.box(ENTRANCE.s + 0.2, ENTRANCE.s + 2.6, ENTRANCE.d - 33, ENTRANCE.d - ENTRANCE.half - 1.0, "ground", 3.1, CONCRETE);
  },
};
