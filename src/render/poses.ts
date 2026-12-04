/** Fixed review poses (ART-101.3). `?pose=<name>` holds the camera there for screenshots. */
import { toLocal } from "../core/coords.ts";

export interface Pose {
  /** Eye and target in local metres; heights are above the terrain at that spot. */
  eye: { x: number; z: number; height: number };
  target: { x: number; z: number; height: number };
}

const at = (lat: number, lon: number, height: number): Pose["eye"] => ({ ...toLocal({ lat, lon }), height });

export const POSES: Record<string, Pose> = {
  /** The signature vista: Lower Field toward the Arts Building. */
  vista: { eye: at(45.50392, -73.57602, 2.4), target: at(45.505233, -73.577635, 9) },
  /** Roddick Gates entrance from Sherbrooke, looking up the avenue. */
  gates: { eye: at(45.50362, -73.57443, 2.4), target: at(45.50405, -73.57530, 3) },
  /** A path between buildings below Leacock. */
  path: { eye: at(45.50412, -73.57702, 2.2), target: at(45.50462, -73.57762, 4) },
  /** Toward Mount Royal. */
  mountain: { eye: at(45.50405, -73.57605, 6), target: at(45.5070, -73.5835, 45) },
  /** Toward downtown. */
  downtown: { eye: at(45.50500, -73.57720, 12), target: at(45.50150, -73.57250, 14) },
};

/**
 * Extra camera positions for reviewing hand-built landmarks. They are not part of the fixed
 * before-and-after set above. Names are letters so that screenshot file names give nothing away.
 */
export const REVIEW_POSES: Record<string, Pose> = {
  /** The Arts Building flag, close: from the air in front of the cupola, level with the cloth, the cupola below it. */
  flag: { eye: { x: -159.2, z: -162.7, height: 29.2 }, target: { x: -164.6, z: -167.1, height: 30.6 } },
  /** The Arts Building flag from the lawn: the front approach, as a player standing on the grass sees it. */
  flag2: { eye: { x: -134.6, z: -143.7, height: 1.7 }, target: { x: -164.5, z: -166, height: 17 } },
  /** Arts: front, from the drive. */
  a: { eye: { x: -123, z: -135, height: 3 }, target: { x: -163, z: -164.5, height: 11 } },
  /** Arts: oblique from the south. */
  b: { eye: { x: -119, z: -106, height: 7 }, target: { x: -163, z: -164, height: 10 } },
  /** Gates: from the street side. */
  c: { eye: { x: 67, z: -2, height: 1.8 }, target: { x: 40, z: -19, height: 3 } },
  /** Gates: the clock tower and the south-west colonnade, obliquely. */
  d: { eye: { x: 62, z: 6, height: 2.4 }, target: { x: 45, z: -4, height: 3.2 } },
  /** Redpath Museum: front. */
  e: { eye: { x: -99, z: -40, height: 3 }, target: { x: -147, z: -75, height: 11 } },
  /** Leacock: from the east. */
  f: { eye: { x: -146, z: -46, height: 17 }, target: { x: -199, z: -82, height: 15 } },
  /** McLennan Library: from the north-east. */
  g: { eye: { x: 26, z: -8, height: 9 }, target: { x: -33, z: 50, height: 13 } },
  /** Redpath Library from the Lower Field path: low pale wing on its dark stone terrace wall, the stone Hall beyond. */
  h: { eye: { x: -52, z: -10, height: 2.2 }, target: { x: -95, z: 10, height: 5 } },
  /** Burnside Hall: from the north-east. */
  i: { eye: { x: 45, z: -55, height: 3 }, target: { x: 35, z: -105, height: 22 } },
  /** Schulich Library: the porch front from the east lawn (world metres). */
  j: { eye: { x: 48, z: -136, height: 4 }, target: { x: 22, z: -139, height: 9 } },
  /** Macdonald Engineering: along the front. */
  k: { eye: { x: -75, z: -140, height: 4 }, target: { x: -95, z: -190, height: 10 } },
  /** James Administration: the front. */
  l: { eye: { x: -128, z: -227, height: 8 }, target: { x: -146, z: -255, height: 11 } },
  /** Morrice Hall: the tower and wing. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  m: { eye: { x: -142, z: -24, height: 5 }, target: { x: -165, z: -30, height: 11 } },
  /** Strathcona Anatomy and Dentistry: the doorway. */
  n: { eye: { x: -280, z: -370, height: 16 }, target: { x: -335, z: -400, height: 10 } },
  /** McIntyre Medical: curved tower from above the south-east, reading piers and canopy. (Eye moved up and out: it stood inside a brick tower's prism, so that tower's cornice hung in the sky; at street level the tower still fills the frame.) */
  o: { eye: { x: -440, z: 190, height: 70 }, target: { x: -535, z: 85, height: 30 } },
  /** McIntyre Medical: the whole curved tower from the south, over Pine Avenue. */
  s: { eye: { x: -535, z: 185, height: 28 }, target: { x: -535, z: 80, height: 30 } },
  /** The Y-intersection, looking toward the Arts Building. */
  p: { eye: { x: -55, z: -70, height: 14 }, target: { x: -95, z: -115, height: 0 } },
  /** The long mapped retaining wall below the Lower Field. (Eye moved 6 m: it was inside a McLennan Library solid.) */
  r: { eye: { x: -50, z: 16, height: 3 }, target: { x: -46, z: 12, height: 2 } },
  /** The mapped fence that runs across the Lower Field toward the gates. */
  t: { eye: { x: 46, z: 40, height: 2.2 }, target: { x: 30, z: 26, height: 1.5 } },
  /** The stairs on the Lower Field side of the Arts Building. */
  q: { eye: { x: -148, z: -108, height: 5 }, target: { x: -170, z: -118, height: 5 } },
  /** Percival Molson Stadium: high over the south-west stands, track and field. */
  u: { eye: { x: -470, z: -740, height: 28 }, target: { x: -410, z: -700, height: 2 } },
  /** Percival Molson Stadium: from the east stands toward the mountain-side bleachers. */
  v: { eye: { x: -350, z: -700, height: 22 }, target: { x: -430, z: -710, height: 6 } },
  /** Strathcona Music: the crenellated four-arch arcade, from the court between it and Royal Victoria College. (The old eye and target were on the RVC wing and the eye was inside a landmark solid.) */
  w: { eye: { x: 140, z: -203, height: 4 }, target: { x: 134, z: -218, height: 9 } },
  /** M. H. Wong Building: standing in the L notch under the plaza canopy. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  x: { eye: { x: -225, z: -335, height: 6 }, target: { x: -245, z: -335, height: 7 } },
  /** McConnell Engineering: from James square. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  y: { eye: { x: -24, z: -214, height: 5 }, target: { x: -55, z: -250, height: 18 } },
  /** Queen Victoria statue — close elevated; plaza railings omitted in barrierPieces. */
  z: { eye: { x: 184, z: -222, height: 5 }, target: { x: 179, z: -216, height: 3.3 } },
  /** Duff Medical: SE pullback — greystone, copper hip, crow-steps and turret in one frame. */
  aa: { eye: { x: -335, z: -485, height: 16 }, target: { x: -390, z: -555, height: 24 } },
  /** Lorne M. Trottier: canopy and glass base from the street side (the old eye sat inside Rutherford Physics, whose cornice read as a floating slab). */
  ab: { eye: { x: -224, z: -410, height: 8 }, target: { x: -258, z: -400, height: 9 } },
  /** Otto Maass Chemistry Building from Sherbrooke. */
  ac: { eye: { x: 95, z: -40, height: 6 }, target: { x: 95, z: -100, height: 12 } },
  /** Macdonald-Harrington Building from Sherbrooke. */
  ad: { eye: { x: -15, z: -120, height: 5 }, target: { x: -30, z: -160, height: 10 } },
  /** Birks Building: head-on to the projecting porch and steep hip. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  ae: { eye: { x: -90, z: -300, height: 7 }, target: { x: -133, z: -302, height: 9 } },
  /** Brown Student Services: SE outside the footprint toward the clinic canopy face. */
  af: { eye: { x: -205, z: -45, height: 14 }, target: { x: -257, z: 15, height: 8 } },
  /** Elizabeth Wirth: east of the tower (avoids Strathcona) toward canopy + blue glass wing. */
  ag: { eye: { x: 245, z: -255, height: 10 }, target: { x: 195, z: -280, height: 16 } },
  /** The Falcon: near profile close-up — body, raised arm, and back-wing fill the frame. */
  ah: { eye: { x: -45.5, z: 4.5, height: 2.0 }, target: { x: -40, z: 8, height: 4.8 } },
  /** Three Graces / Friendship Fountain: close marble basin and three figures. */
  ai: { eye: { x: -112.5, z: -104.2, height: 2.1 }, target: { x: -117.2, z: -108.9, height: 2.4 } },
  /** Frank Dawson Adams: University Street panel grid — elevated to clear street trees. */
  aj: { eye: { x: 42, z: -255, height: 14 }, target: { x: 12, z: -221, height: 11 } },
  /** James McGill statue: side view — stride, coat, cane and hat fill the frame. */
  ak: { eye: { x: 29.5, z: -46.6, height: 3.5 }, target: { x: 21.1, z: -46.6, height: 4.0 } },
  /** Bronfman / Desautels: Sherbrooke front — stone piers, glass bands, canopy (no branded gateway). */
  al: { eye: { x: -64, z: 82, height: 9 }, target: { x: -62, z: 112, height: 12 } },
  /** Purvis Hall: street front — five bays, arched ground openings, cornice balustrade. */
  am: { eye: { x: -430, z: -105, height: 6 }, target: { x: -453, z: -90, height: 8 } },
  /** Wilson Hall: elevated head-on — twin gables clear of street trees. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  an: { eye: { x: -86, z: -320, height: 15 }, target: { x: -100.4, z: -298.3, height: 13 } },
  /** Chancellor Day Hall: pullback stair front — twin turrets, arches, steps. */
  ao: { eye: { x: -372, z: 120, height: 12 }, target: { x: -401.5, z: 97.9, height: 12 } },
  /** Hosmer House: street front — porch columns and mansard dormers. */
  ap: { eye: { x: -492, z: 222, height: 8 }, target: { x: -512.2, z: 206.5, height: 9 } },
  /** Thomson House: close McTavish front — central stoop and door fill the frame. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  aq: { eye: { x: -333, z: -72, height: 5 }, target: { x: -332.3, z: -60.6, height: 4.5 } },
  /** Faculty Club / Baumgarten: elevated McTavish — portico, mansard dormers and brick corner. */
  ar: { eye: { x: -165, z: 100, height: 12 }, target: { x: -140, z: 68, height: 8 } },
  /** Pulp & Paper: University front — fat arched ground openings must read. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  as: { eye: { x: 80, z: -197, height: 5 }, target: { x: 68, z: -182, height: 3.5 } },
  /** Charles Meredith House: elevated courtyard — brick, quoins, arched stone entry. */
  at: { eye: { x: -488.9, z: 1.28, height: 12 }, target: { x: -509.15, z: -11.58, height: 5 } },
  /** Davis House: elevated street — bay, columned porch and brick/stone massing. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  au: { eye: { x: -616.85, z: 152.35, height: 9 }, target: { x: -577.85, z: 157.66, height: 7 } },
  /** Duggan House: hillside — greystone mass and dark corner turret. */
  av: { eye: { x: -410, z: -160, height: 14 }, target: { x: -431.5, z: -141.5, height: 12 } },
  /** Rabinovitch House: oblique from FRONT.out — deep bowed bay and stone fins. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  aw: { eye: { x: -571.92, z: 245.15, height: 7 }, target: { x: -572.63, z: 267.53, height: 7 } },
  /** Alice Graham House: courtyard face — bay, copper/red roof and chimneys. */
  ax: { eye: { x: -540.5, z: 225.0, height: 11 }, target: { x: -518.6, z: 242.9, height: 9 } },
  /** Lady Meredith House: courtyard face — red brick, slate roof, bay and chimneys. */
  ay: { eye: { x: -519.6, z: -63.2, height: 12 }, target: { x: -498.1, z: -48.5, height: 10 } },
  /** J.K.L. Ross House: open courtyard face — buff limestone, arched portal and balcony. */
  az: { eye: { x: -364.0, z: 12.6, height: 11 }, target: { x: -351.6, z: -5.5, height: 8 } },
  /** McConnell Arena: SE flank — brick mass, copper vault and glass atrium. */
  ba: { eye: { x: -501.5, z: -998.3, height: 40 }, target: { x: -545.5, z: -931.5, height: 34 } },
  /** Angus–McIntyre Houses: Peel front — brownstone, bay, porch and conical turret. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  bb: { eye: { x: -406.5, z: -28, height: 11 }, target: { x: -377.5, z: -36.5, height: 10 } },
  /** Sherbrooke 680: street corner looking up the glass curtain prow. */
  bc: { eye: { x: 150.0, z: -140.0, height: 8 }, target: { x: 175.0, z: -110.0, height: 35 } },
  /** Maison James-Reid-Wilson: Sherbrooke front — pink mansard and arched porch. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  bd: { eye: { x: -212, z: 384, height: 6 }, target: { x: -205.0, z: 340.0, height: 12 } },
  /** Maison Louis-Joseph-Forget: Sherbrooke front — slate mansard, bay and portal. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  be: { eye: { x: -221, z: 354, height: 9 }, target: { x: -202.0, z: 328.0, height: 11 } },
  /** Beatty Hall: Avenue des Pins front — central porch bay and attic colonnade. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  bf: { eye: { x: -677.4, z: 211.7, height: 6 }, target: { x: -655.3, z: 203.5, height: 9 } },
  /** Meredith Stables: courtyard south front — mansard dormers left, fat gable arch right. */
  bg: { eye: { x: -487.6, z: -18.1, height: 9 }, target: { x: -484.0, z: -5.8, height: 7 } },
  /** FACE / Montreal High School: University Street courtyard — colonnade and pediment. (Eye moved clear of the neighbouring prisms, with the line of sight to the target open.) */
  bh: { eye: { x: -12.2, z: -306.6, height: 6 }, target: { x: 25.5, z: -290.9, height: 10 } },
  /** 1140 Pine: street front — oriel bay, arched window, gable and chimney. */
  bi: { eye: { x: -592.1, z: -261.0, height: 6.5 }, target: { x: -568.8, z: -255.2, height: 8 } },
  /** Trottier Space / Maison Adams: University Street — greystone mansard and bay. */
  bj: { eye: { x: -185.4, z: -336.0, height: 5.5 }, target: { x: -188.5, z: -347.6, height: 6.5 } },
  /** La Citadelle: street tower — white pier grid and glazed podium. */
  bk: { eye: { x: 336.1, z: -385.5, height: 18 }, target: { x: 318.7, z: -390.2, height: 40 } },
  /**
   * FEAT-215.11: mid Rue McTavish looking south toward Sherbrooke and downtown beyond.
   * Stone paving underfoot, Morrice / Redpath massing along the street; no logos on distant towers.
   */
  bl: { eye: at(45.50485, -73.57765, 1.75), target: at(45.50255, -73.57540, 18) },
  /** FEAT-215.10: the terrace end beside the Hall: granite terrace, benches and planters along the pale wing, McLennan beyond. */
  bm: { eye: { x: -85.8, z: 3.5, height: 1.7 }, target: { x: -56.5, z: 25.5, height: 3.5 } },
  /** Bronfman / Desautels: Rue McTavish front — concrete frame, deep-set windows, dark ground storey, three-door entrance, glass shop bay (no signs). */
  bx: { eye: { x: -25, z: 140, height: 2.5 }, target: { x: -58, z: 132, height: 5 } },
  /** FEAT-215.14: down the McTavish passage from its north end: the bridge link, the Service Point podium on the right, the wing on the left. */
  bn: { eye: { x: -68, z: 50, height: 1.7 }, target: { x: -52, z: 32, height: 3.5 } },
  /** FEAT-215.14: Service Point glass bay seen across the passage: recessed glass, bold piers, heavy overhang. */
  bo: { eye: { x: -62.5, z: 38.5, height: 1.7 }, target: { x: -53, z: 43.5, height: 3.2 } },
  /** FEAT-215.10: the modern Redpath Library wing from the upper terrace, in front of the doors: deep dark canopy, tall glazed ground floor, ribbon storey, glazed stair box. */
  bp: { eye: { x: -61.3, z: 15.6, height: 2.1 }, target: { x: -78, z: 11, height: 3.2 } },
  /** FEAT-215.15: Armstrong Building: street front across the paved McTavish plaza: four-door entrance and canopy, tall window, glass bay. */
  /** FEAT-215.10: the terrace beyond the library doors looking back toward McLennan: stair box, benches, planters, McLennan concrete behind. */
  bs: { eye: { x: -80, z: 5.5, height: 1.8 }, target: { x: -55, z: 24, height: 4 } },
  br: { eye: { x: -80, z: 66, height: 1.8 }, target: { x: -102, z: 82, height: 5.5 } },
  /** FEAT-215.18: the stacked coloured cut-out figures inside Roddick Gates, from Sherbrooke side. */
  ne1: { eye: { x: 70, z: -45, height: 1.7 }, target: { x: 56, z: -37, height: 3.5 } },
  /** FEAT-215.18: the hot-dog stand at the Y, tables, coolers and red umbrellas. */
  ne2: { eye: { x: -62, z: -90, height: 1.6 }, target: { x: -72, z: -99, height: 1.2 } },
  /** FEAT-215.16: University Centre (SSMU) — McTavish face: precast block over a glazed storey, glass stair bay, retaining wall. */
  bu: { eye: { x: -166, z: 9, height: 4 }, target: { x: -194, z: 38, height: 10 } },
};
