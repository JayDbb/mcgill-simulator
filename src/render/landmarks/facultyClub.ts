/**
 * Faculty Club (the Baumgarten House, 3450 McTavish Street, 1886-87, neo-Gothic), modelled by
 * hand: rough grey stone with pointed windows, two gabled wings round a recessed entrance court
 * that faces McTavish, a stair tower with a stone spire at the back of the court, steep slate
 * hip roofs and chimneys.
 *
 * Plan: the OSM outline of way/21342091 (verified): a main block with two wings and a court
 * cut into its McTavish side (-s in the frame below). The neo-Gothic style and the date are
 * public record; no photograph was available, so every height, the roof pitch, the tower and
 * the door position are APPROXIMATE.
 */
import type { Kit, Paint } from "./kit.ts";
import { rect, sideWall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, pointedArch, spire } from "./stonework.ts";
import { dentils } from "./ornament.ts";

export const FACULTY_CLUB_AXIS = [0.8192, 0.5736] as const;
export const FACULTY_CLUB_HEIGHT = { eave: 10.6, ridge: 17.2, tower: 15.5, spire: 25 } as const;

const WALL: Paint = stone("greystone", "#e0d6c3");
const TRIM: Paint = stone("smooth", "#e6dcc6");
const ROOF: Paint = { surface: "slate", color: "#c5bfc4" };
const DECK: Paint = { surface: "flat" };
const FRAME = "#4a443b";

export const facultyClub: Landmark = {
  name: "faculty-club",
  replaces: ["way/21342091"],
  build(kit: Kit) {
    kit.frame("faculty-club", FACULTY_CLUB_AXIS);
    const building = kit.world.buildings.find((b) => b.id === "way/21342091");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-92, 133]);
    const { eave, ridge, tower, spire: apex } = FACULTY_CLUB_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      kit.slab(wall, 0, wall.length, -1.5, 0.8, 0.2, TRIM);
      kit.slab(wall, 0, wall.length, 4.3, 4.6, 0.2, TRIM);
      kit.slab(wall, 0, wall.length, eave - 0.45, eave + 0.2, 0.45, TRIM);
      if (wall.length > 5) dentils(kit, wall, 0.3, wall.length - 0.3, eave - 0.85, TRIM, 0.5, 0.28, 0.25);
      const count = Math.max(1, Math.floor(wall.length / 3.6));
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        const w = Math.min(1.5, wall.length / count - 1.2);
        pointedArch(kit, wall, u, 0.9, 3.3, w, TRIM, { lit: 0.5, frame: FRAME });
        pointedArch(kit, wall, u, 5.2, 8.0, w, TRIM, { lit: 0.55, frame: FRAME });
        if (i > 0) kit.slab(wall, (i * wall.length) / count - 0.2, (i * wall.length) / count + 0.2, 0.8, eave - 0.45, 0.28, WALL);
      }
    });
    // The two wings on McTavish and the main block each get a steep hip roof; the wings also
    // carry a stone gable on the street face.
    kit.hipRoof(-92.9, -83.8, 121.5, 130.1, eave + 0.2, ridge - eave - 1.5, ROOF);
    kit.hipRoof(-92.9, -83.8, 137.3, 144.4, eave + 0.2, ridge - eave - 1.5, ROOF);
    kit.hipRoof(-84.2, -60.3, 120.0, 144.0, eave + 0.2, ridge - eave, ROOF);
    for (const [d0, d1] of [[121.7, 129.9], [137.5, 144.2]] as const) {
      kit.pediment(sideWall(-92.7, -1), d0 + 0.6, d1 - 0.6, eave + 0.2, 3.0, 0.15, WALL, TRIM, 0.28);
    }
    // The stair tower at the back of the court, with the front door, under a stone spire.
    const square = rect(-87.6, -84, 130.6, 136.4);
    kit.mass(square, tower, WALL, DECK);
    kit.slab(sideWall(-87.6, -1), 130.6, 136.4, tower - 0.5, tower + 0.2, 0.4, TRIM);
    const face = sideWall(-87.6, -1);
    pointedArch(kit, face, 133.5, 0.3, 3.6, 2.4, TRIM, { lit: 0.85, opening: "portal", frame: FRAME });
    pointedArch(kit, face, 133.5, 6.0, 9.0, 1.1, TRIM, { lit: 0.5, frame: FRAME });
    pointedArch(kit, face, 133.5, 11.0, 13.4, 1.1, TRIM, { lit: 0.5, frame: FRAME });
    spire(kit, rect(-87.4, -84.2, 130.8, 136.2), tower + 0.2, apex, ROOF);
    for (const [s, d] of [[-75, 129], [-68, 135]] as const) kit.box(s - 0.6, s + 0.6, d - 0.6, d + 0.6, ridge - 2.5, ridge + 1.8, WALL);
  },
};
