/** One line per hand-built landmark. */
import { adams } from "./adams.ts";
import { aliceGraham } from "./aliceGraham.ts";
import { angusMcIntyre } from "./angusMcIntyre.ts";
import { arts } from "./arts.ts";
import { beatty } from "./beatty.ts";
import { forget } from "./forget.ts";
import { meredithStables } from "./meredithStables.ts";
import { faceSchool } from "./faceSchool.ts";
import { pine1140 } from "./pine1140.ts";
import { trottierSpace } from "./trottierSpace.ts";
import { citadelle } from "./citadelle.ts";
import { reidWilson } from "./reidWilson.ts";
import { sherbrooke680 } from "./sherbrooke680.ts";
import { placeMercantile } from "./placeMercantile.ts";
import { university2001 } from "./university2001.ts";
import { university2020 } from "./university2020.ts";
import { birks } from "./birks.ts";
import { bishopMountain } from "./bishopMountain.ts";
import { bronfman } from "./bronfman.ts";
import { brown } from "./brown.ts";
import { artsGarden } from "./artsGarden.ts";
import { hotDogCart } from "./hotDogCart.ts";
import { humanFigures } from "./humanFigures.ts";
import { chancellorDay } from "./chancellorDay.ts";
import { burnside } from "./burnside.ts";
import { davis } from "./davis.ts";
import { education } from "./education.ts";
import { stewart } from "./stewart.ts";
import { duggan } from "./duggan.ts";
import { duff } from "./duff.ts";
import { facultyClub } from "./facultyClub.ts";
import { falcon } from "./falcon.ts";
import { currie } from "./currie.ts";
import { douglas } from "./douglas.ts";
import { ferrier } from "./ferrier.ts";
import { gates } from "./gates.ts";
import { harrington } from "./harrington.ts";
import { hall } from "./hall.ts";
import { hosmer } from "./hosmer.ts";
import { james } from "./james.ts";
import { jamesMcGill } from "./jamesMcGill.ts";
import { jklRoss } from "./jklRoss.ts";
import { ladyMeredith } from "./ladyMeredith.ts";
import { leacock } from "./leacock.ts";
import { libraries } from "./libraries.ts";
import { lowerField } from "./lowerField.ts";
import { mccall } from "./mccall.ts";
import { mccord } from "./mccord.ts";
import { armstrong } from "./armstrong.ts";
import { macdonald } from "./macdonald.ts";
import { meredith } from "./meredith.ts";
import { mcconnell } from "./mcconnell.ts";
import { mcconnellArena } from "./mcconnellArena.ts";
import { mcintyre } from "./mcintyre.ts";
import { molson } from "./molson.ts";
import { molsonHall } from "./molsonHall.ts";
import { mcconnellHall } from "./mcconnellHall.ts";
import { morrice } from "./morrice.ts";
import { ottoMaass } from "./ottoMaass.ts";
import { pulpPaper } from "./pulpPaper.ts";
import { purvis } from "./purvis.ts";
import { rabinovitch } from "./rabinovitch.ts";
import { royalVictoriaCollege } from "./royalVictoriaCollege.ts";
import { genome } from "./genome.ts";
import { coursMontRoyal } from "./coursMontRoyal.ts";
import { newResidenceHall } from "./newResidenceHall.ts";
import { pavillonS } from "./pavillonS.ts";
import { administrativePavilion } from "./administrativePavilion.ts";
import { neurologicalInstitute } from "./neurologicalInstitute.ts";
import { rutherfordPhysics } from "./rutherfordPhysics.ts";
import { schulich } from "./schulich.ts";
import { strathcona } from "./strathcona.ts";
import { strathconaMusic } from "./strathconaMusic.ts";
import { thomson } from "./thomson.ts";
import { threeGraces } from "./threeGraces.ts";
import { trottier } from "./trottier.ts";
import { universityCentre } from "./universityCentre.ts";
import { victoria } from "./victoria.ts";
import { wilson } from "./wilson.ts";
import { wirth } from "./wirth.ts";
import { wong } from "./wong.ts";
import type { Landmark } from "./landmark.ts";
import { museum } from "./museum.ts";
import { stairWalls } from "./stairs.ts";
import { athletics } from "./athletics.ts";
import { mctavish } from "./mctavish.ts";
import { tennisCourts } from "./tennisCourts.ts";

export const LANDMARKS: readonly Landmark[] = [
  arts,
  artsGarden,
  hotDogCart,
  humanFigures,
  gates,
  museum,
  libraries,
  hall,
  leacock,
  burnside,
  schulich,
  macdonald,
  harrington,
  james,
  morrice,
  strathcona,
  mcintyre,
  molson,
  lowerField,
  strathconaMusic,
  wong,
  mcconnell,
  victoria,
  falcon,
  threeGraces,
  duff,
  trottier,
  ottoMaass,
  birks,
  tennisCourts,
  brown,
  wirth,
  mctavish,
  athletics,
  mccall,
  adams,
  jamesMcGill,
  currie,
  douglas,
  mccord,
  armstrong,
  bronfman,
  purvis,
  wilson,
  chancellorDay,
  hosmer,
  thomson,
  molsonHall,
  mcconnellHall,
  bishopMountain,
  facultyClub,
  universityCentre,
  pulpPaper,
  meredith,
  davis,
  duggan,
  rabinovitch,
  royalVictoriaCollege,
  ferrier,
  rutherfordPhysics,
  education,
  stewart,
  aliceGraham,
  ladyMeredith,
  jklRoss,
  mcconnellArena,
  angusMcIntyre,
  sherbrooke680,
  university2020,
  university2001,
  placeMercantile,
  reidWilson,
  forget,
  beatty,
  meredithStables,
  faceSchool,
  pine1140,
  trottierSpace,
  citadelle,
  genome,
  coursMontRoyal,
  newResidenceHall,
  pavillonS,
  administrativePavilion,
  neurologicalInstitute,
  // Last: its walls give way to anything already standing.
  ...stairWalls,
];
