import * as THREE from "three";
import { analytics, CampusSampler } from "./analytics/index.ts";
import { Activities } from "./activities/activities.ts";
import { makeSnowFeature, skiFeature, sledFeature, snowballFeature } from "./activities/features.ts";
import { FeatureRegistry, type Bilingual } from "./features/registry.ts";
import { mountFeatureMenu } from "./features/menu.ts";
import { mountActionBar } from "./features/actionBar.ts";
import { bikeFeature } from "./player/bikeFeature.ts";
import { flightFeature, type FlightFeature } from "./player/flightFeature.ts";
import { whereIsFeature } from "./ui/whereis/feature.ts";
import { wayfindingFeature } from "./ui/wayfinding/feature.ts";
import { passportFeature } from "./ui/passport/feature.ts";
import { shareFeature } from "./ui/share/feature.ts";
import { photoFeature } from "./photo/feature.ts";
import type { SledState } from "./activities/sled.ts";
import type { SkiState } from "./activities/ski.ts";
import type { Body, SnowballState } from "./activities/snowball.ts";
import { createActivityView } from "./activities/view.ts";
import { tennisFeatures } from "./activities/tennis/feature.ts";
import { createTennisHud } from "./activities/tennis/hud.ts";
import { Tennis, type TennisSnapshot } from "./activities/tennis/tennis.ts";
import { createTennisView } from "./activities/tennis/view.ts";
import { snowmanFeatures, tourFeatures } from "./winterfun/feature.ts";
import { SnowFight } from "./snowfight/fight.ts";
import { snowFightFeatures } from "./snowfight/feature.ts";
import { createSnowFightHud } from "./snowfight/hud.ts";
import { arenaById } from "./snowfight/arenas.ts";
import { createArenaView } from "./snowfight/arenaView.ts";
import { createOnlinePanel, loadFightMute, nearestInvitee, noteText, saveFightMute } from "./snowfight/online.ts";
import { onlineStrings } from "./snowfight/strings.ts";
import { createFightView } from "./snowfight/view.ts";
import { rollTrailOf } from "./winterfun/rollTrail.ts";
import { Snowmen } from "./winterfun/snowman.ts";
import { createSnowmanView } from "./winterfun/snowmanView.ts";
import { Tour } from "./winterfun/tour.ts";
import { keyIcon, keyLabel } from "./features/menuModel.ts";
import { Emotes } from "./emotes/emotes.ts";
import { imprintStoreOf } from "./emotes/imprints.ts";
import { addEmoteButtons } from "./emotes/touch.ts";
import { createPhotoMode } from "./photo/photoMode.ts";
import { EXPLORE, OrbitCamera } from "./camera/orbit.ts";
import { createRideCamera, rideFovScale, stepRideCamera } from "./camera/rideCamera.ts";
import {
  effectiveSensitivity,
  loadSensitivityMultiplier,
  saveSensitivityMultiplier,
} from "./camera/sensitivity.ts";
import { FIXED_DT, FixedStepper } from "./core/fixedStep.ts";
import { span, stageDurations, startStage } from "./core/perf.ts";
import { loadWorld } from "./pack/load.ts";
import { cellFromQuery, chunkSteps, cullByDistance, type Chunk, type ChunkedMesh } from "./render/chunks.ts";
import { drawFrame } from "./render/frame.ts";
import { applyEnvironment } from "./render/weatherLight.ts";
import { configureShadows } from "./render/lighting.ts";
import { createLook } from "./render/look.ts";
import { setViewmodelOutfit, viewmodelInput } from "./render/viewmodel/viewmodel.ts";
import { fromPoles, fromRacket, fromSnowball, holdsBall } from "./render/viewmodel/state.ts";
import { paceByFrame, paceByTurn, pacing, sliced, yieldToEventLoop } from "./core/slice.ts";
import { featureAllowed, RING_COUNT, WorldBuild } from "./core/progressive.ts";
import { createRingLoader, type RingLoader } from "./render/progressive/loader.ts";
import { SHARE_PARAM } from "./ui/share/link.ts";
import { adoptLandmarks, forgetLandmarks, landmarkSteps, rememberLandmarks } from "./render/landmarks/build.ts";
import { fetchCullCache, useCullCache } from "./render/landmarks/cullCache.ts";
import { stairTreads } from "./render/layers/ground/build.ts";
import { POSES, REVIEW_POSES, type Pose } from "./render/poses.ts";
import { FIRST_LAYERS, LAYERS } from "./render/registry.ts";
import { facades as facadesLayer } from "./render/layers/facades.ts";
import { ground as groundLayer } from "./render/layers/ground.ts";
import { roofSnow as roofSnowLayer } from "./render/layers/roofSnow.ts";
import { snowbanks as snowbanksLayer } from "./render/layers/snowbanks.ts";
import { releaseAfterUpload, type Released } from "./render/release.ts";
import { COMPILE_TIMEOUT_MS, showEverything, warmUp } from "./render/warmup.ts";
import { createCharacter, type AvatarSnapshot } from "./render/character/character.ts";
import { drawnSurface } from "./render/character/feet.ts";
import type { OutfitName } from "./render/character/colorways.ts";
import { LOOK_KEYS, readLook, type LookOptions } from "./render/character/look.ts";
import { createCharacterPreview } from "./ui/characterPreview.ts";
import { mountCharacterQuick } from "./ui/characterQuick.ts";
import { createUndo } from "./ui/characterUndo.ts";
import { BIKE_SEAT } from "./render/character/bikeFit.ts";
import type { RideMotion } from "./render/character/pose.ts";
import {
  decodeLookCode,
  encodeLookCode,
  loadCharacterSettings,
  resetCharacterSettings,
  saveCharacterSettings,
  type CharacterSettings,
} from "./ui/characterSettings.ts";
import { nearestRackBike, rackPosts } from "./player/bikeRacks.ts";
import { createBike, bikeMotion, stepBike, type BikeState } from "./player/bike.ts";
import { grassTreadUniform } from "./player/tread.ts";
import { createPlayer, PLAYER, stepPlayer, teleportPlayer, type PlayerState } from "./player/controller.ts";
import {
  createDashState,
  DASH_ABANDON_HOLD,
  dashPointsFromCheckpoints,
  loadDashHistory,
  nearestOpenCheckpoint,
  recordDashResult,
  startDash,
  stepDash,
  type DashState,
} from "./player/dash.ts";
import { CONTEXT_SPLIT_OVERLAPS, Input, type Action } from "./player/input.ts";
import { buildStepArgs } from "./player/stepArgs.ts";
import { currentFunAbilities, funFeatureId, currentFunSettings, funWinnerApplies, onFunSettingsChange, refreshFunSettings, setFunSettings, watchFunStorage, type FunAbilityId } from "./ui/funSettings.ts";
import { RemoteSnowballs, shouldDrawThrow } from "./activities/remoteSnowballs.ts";
import { CAPS } from "./net/protocol.ts";
import { callBike, parkBike, withRideAvailability } from "./player/ride.ts";
import { blendBike, createBikeMesh, syncBikeMesh } from "./life/bikeMesh.ts";
import { createBikeRackView } from "./life/bikeRackView.ts";
import { createDashView } from "./life/dashView.ts";
import {
  collectAmbientPaths,
  createAmbientState,
  resolveAmbientDensity,
  stepAmbient,
  type AmbientState,
} from "./life/ambientWalkers.ts";
import { createAmbientView } from "./life/ambientView.ts";
import { collectSteamSites, createSteamState, stepSteam, type SteamState } from "./life/steamVents.ts";
import { createSteamView } from "./life/steamView.ts";
import { createAmbientAudio, footSurface } from "./audio/ambient.ts";
import { environmentOf } from "./render/environment.ts";
import { Locale, type Message } from "./ui/locale.ts";
import { Minimap } from "./ui/minimap.ts";
import { OnlinePill, onlineLabel } from "./ui/onlineCount.ts";
import { DebugOverlay } from "./ui/overlay.ts";
import { CampusDirectory } from "./ui/campusDirectory.ts";
import { AreaBanner, areasAt } from "./ui/areas.ts";
import {
  consumeContextLossFallback,
  frameInterval,
  loadDisplaySettings,
  markContextLoss,
  pixelRatioForQuality,
  resolveQuality,
  saveDisplaySettings,
  qualityProfile,
  type FrameCap,
  type LifeDensityPreset,
  type QualityPreset,
} from "./ui/displaySettings.ts";
import { createPostProcess } from "./render/postprocess.ts";
import { effectiveFrameCap, isPageThrottled } from "./ui/focusThrottle.ts";
import { FullMap } from "./ui/fullMap.ts";
import { Wayfinding } from "./ui/wayfinding/wayfinding.ts";
import { Passport } from "./ui/passport/passport.ts"; // passport: import
import { captureClue } from "./ui/whereis/clueShot.ts";
import { WhereIs } from "./ui/whereis/whereis.ts";
import { GameHud } from "./ui/hud.ts";
import { BikeHud } from "./ui/bikeHud.ts";
import { CreditsPanel } from "./ui/credits.ts";
import { SettingsSheet } from "./ui/settings.ts";
import { MpClient } from "./net/mpClient.ts";
import { fetchNotes, postNote } from "./net/notesClient.ts";
import { RemotePoseBuffer } from "./net/remotePoses.ts";
import { ACTIVITY, EMOTE_ACTIVITY } from "./player/poseActivity.ts";
import { mountChatPanel } from "./ui/social/chatPanel.ts";
import { formatHopBoard, fetchHopBoard, submitHopRun } from "./ui/social/hopBoard.ts";
import { mountSocial } from "./ui/social/panel.ts";
import { PeerAvatarPool } from "./ui/social/peerAvatars.ts";
import { NotesView } from "./ui/social/notesView.ts";
import { nearestTagTarget } from "./ui/social/tagClient.ts";
import { loadOnlineSettings, saveOnlineSettings } from "./ui/onlineSettings.ts";
import { DeviceIdentity } from "./net/deviceIdentity.ts";
import { mountDeviceSettings } from "./ui/deviceSettings.ts";
import { fetchTitleOnline, formatOnlineCount } from "./ui/titleOnline.ts";
import { TouchControls } from "./ui/touchControls.ts";
import { Share, readSharedStart } from "./ui/share/share.ts";
import { TITLE_TRANSITION_SECONDS, easeInOutCubic } from "./ui/spawn.ts";
import { chooseStart } from "./ui/spawnPoints.ts";
import { FUN_BINDING_ROWS, KEY_BINDING_ROWS } from "./ui/bindingRows.ts";
import { TitleScreen, collisionPlayReady } from "./ui/title.ts";
import { decorateIconButton } from "./ui/icons.ts";
import { setBindingsSource } from "./ui/keyLabel.ts";
import { hintKey, touchUi } from "./ui/touchHints.ts";
import "./ui/fonts.css";
import "./ui/style.css";
import { FootprintCollision } from "./world/collision.ts";
import { PropCollision } from "./world/propCollision.ts";
import { buildSceneSteps } from "./world/scene.ts";
import { CAMERA_FAR } from "./render/cameraFar.ts";

/** Size of data/props.json in bytes, set by vite.config.ts. */
declare const __PROPS_BYTES__: number;

/** Work between two frames while the rest of the world is built, and while the player nears the edge of what is built. */
const BACKGROUND_MS = 8;
const HURRY_MS = 16;

/** The share of the progress bar taken by each stage; the first is filled by downloaded bytes. */
const PROGRESS = { download: 0.5, decode: 0.55, core: 0.65, layers: 0.9, shaders: 0.92 } as const;

/** Lets the browser paint. A hidden tab gets no animation frames, so a timer also ends the wait. */
const nextFrame = (): Promise<void> => new Promise((resolve) => {
  const fallback = setTimeout(resolve, 250);
  requestAnimationFrame(() => {
    clearTimeout(fallback);
    setTimeout(resolve, 0);
  });
});

/** The last time a frame was waited for. */
let lastPaint = 0;

/**
 * Between two layers: waits for a frame only if the screen has not had one for a while (PERF-505: a
 * wait for every one of twenty layers was 17 ms or more each at 60 Hz, and most layers take under 10 ms).
 */
async function paintIfDue(): Promise<void> {
  if (performance.now() - lastPaint < 150) {
    await yieldToEventLoop();
    return;
  }
  await nextFrame();
  lastPaint = performance.now();
}

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}

const locale = new Locale(
  element<HTMLSelectElement>("language"),
  element<HTMLSelectElement>("title-language"),
);

/** Read-only state for browser tests and debugging. */
export interface SimSnapshot {
  position: { x: number; y: number; z: number };
  cameraEye: { x: number; y: number; z: number };
  cameraInsideBuilding: boolean;
  mode: string;
  mounted: boolean;
  rideAvailable: boolean;
  bike: { x: number; y: number; z: number };
  dash: { phase: string; elapsed: number; captured: number; total: number };
  cameraPreset: string;
  firstPerson: boolean;
  drawCalls: number;
  /** Animation frames the game has run, drawn or not: a test tells a stalled page from a player held by a wall. */
  frames: number;
  triangles: number;
  rendererMemory: { geometries: number; textures: number };
  stages: Record<string, number>;
  /** Shader programs compiled so far. */
  programs: number;
  /** Cells of the large static meshes, and how many distance culling leaves in. */
  chunks: { total: number; near: number };
  /** Bytes of CPU vertex data dropped after upload. */
  releasedBytes: number;
  /** PERF-506: whether the whole campus is built, the highest ring built (-1 before ring 0) and the radius the player may reach. */
  world: { built: boolean; ring: number; safeRadius: number | null };
  time: string;
  weather: string;
  season: string;
  avatar: AvatarSnapshot;
  /** The first-person hand (FEAT-227): shown, what it holds and its state. */
  viewmodel: { visible: boolean; item: string; hand: string; pack: number; swing: number };
  activity: { sled: SledState | null; snow: SnowballState; ski: SkiState | null };
  /** The tennis game, or null when none is on (FEAT-221). */
  tennis: TennisSnapshot | null;
  /** Snowmen kept here, how much of them is showing (1 in winter, 0 melted), and the ball being rolled (FEAT-225). */
  winterFun: { snowmen: number; melt: number; rolling: number | null; tourVisited: number; tourOpen: boolean };
  /** The emote being played (wave, cheer, sit, angel), and whether photo mode is on. */
  emote: string | null;
  photo: boolean;
  /** Snow angels left in the snow. */
  imprints: number;
  /** The Snow fight (FEAT-226): mode, health, score and the opponents' positions. */
  fight: {
    on: boolean;
    aimPitch: number;
    hp: number;
    snowedUnder: boolean;
    grace: number;
    hits: number;
    snowedCount: number;
    bestStreak: number;
    events: string[];
    opponents: Array<{ x: number; z: number; mode: string; hp: number; snow: number }>;
  };
}

/** What browser tests may change. Both change only what a player could see or do. */
export interface SimTestControls {
  /** Keeps the avatar out of the picture, so a test can tell whether it was in it. */
  hideAvatar(hidden: boolean): void;
  /** Keeps the first-person hand out of the picture, so a test can tell whether it was in it. */
  hideHand(hidden: boolean): void;
  /** Teleports as the map would, then turns the camera; false where teleport refuses. */
  place(x: number, z: number, cameraYaw: number): boolean;
  /** Moves the fixed camera of a `?pose=` view, so a tool can film a repeatable camera move. */
  lookFrom(pose: Pose): void;
  /** FEAT-308: flush the analytics batcher (tests / verify). */
  flushAnalytics(): Promise<void>;
  /** FEAT-308: set analytics consent without opening Settings. */
  setAnalyticsConsent(allowed: boolean): void;
}

declare global {
  interface Window {
    __sim?: SimTestControls & { snapshot(): SimSnapshot };
  }
}

async function start(): Promise<void> {
  const status = element("status");
  const canvas = element<HTMLCanvasElement>("view");
  const credits = element("credits");
  new ResizeObserver(() => {
    document.documentElement.style.setProperty("--credits-height", `${credits.offsetHeight}px`);
  }).observe(credits);
  new CreditsPanel(element("credits-details"), element<HTMLButtonElement>("credits-toggle"), locale);
  const query = new URLSearchParams(location.search);
  /** Where this visit starts, chosen before any loading so the first built ring is centred on it. */
  const START = chooseStart({
    query,
    webdriver: navigator.webdriver,
    storage: (() => { try { return localStorage; } catch { return null; } })(),
  });
  if (query.get("view") === "directory") {
    canvas.hidden = true;
    document.documentElement.classList.remove("is-booting");
    document.documentElement.classList.add("directory-view");
    const { world } = await loadWorld();
    new CampusDirectory(element("directory"), world, locale);
    status.hidden = true;
    return;
  }
  const endFirstFrame = startStage("first-frame");
  const loadStartedAt = performance.now();
  analytics.track("load_started", {});
  const title = new TitleScreen(element("title"), (key) => {
    locale.setText(element("title-caption"), key);
  });
  title.show();
  analytics.track("main_menu", {});
  analytics.setInMenu(true);
  analytics.start();
  status.hidden = true;
  const detail = element("title-detail");
  const progressBar = element("title-progress");
  const setLoading = (fraction: number, message: Message, extra = ""): void => {
    title.setProgress(fraction, true);
    locale.setText(detail, message, extra);
    progressBar.setAttribute("aria-valuetext", detail.textContent ?? "");
  };
  setLoading(0, "loadingDownload");
  const campusSampler = new CampusSampler();

  const gray = query.get("look") === "gray";
  // PERF-506: the world is built in rings, the first before Play and the rest after it. `?load=full` builds it all
  // first, as before; a review pose, the gray-box view and a shared link (which can start anywhere) need all of it
  // (a pose waits for it, and `?pose=x&load=progressive` shows the same view from a progressive load).
  // Automation (the browser tests, which teleport anywhere at once) gets the whole world unless it asks for `?load=progressive`.
  const asked = query.get("load");
  const progressive = !gray && !query.has(SHARE_PARAM) &&
    (asked === "progressive" || (asked !== "full" && !query.has("pose") && !navigator.webdriver));
  let shown = 0;
  // PERF-505: the face culling of the landmarks, done at build time; fetched while the pack downloads.
  const cullCache = gray ? null : fetchCullCache("data/cull-cache.json");
  const { world, manifest, props, propsError, landmarks: builtAside } = await loadWorld({
    props: gray ? null : { url: "data/props.json", bytes: __PROPS_BYTES__ },
    // PERF-506: the decode worker builds the landmarks too, beside this thread.
    ...(cullCache ? { landmarks: { cullCache } } : {}),
    onProgress: ({ loaded, total }) => {
      if (!total) return;
      shown = Math.max(shown, loaded / total);
      const kb = (bytes: number): number => Math.round(bytes / 1000);
      setLoading(shown * PROGRESS.download, "loadingDownload", `${kb(loaded)} / ${kb(total)} kB`);
    },
    onDownloaded: () => setLoading(PROGRESS.download, "loadingDecode"),
  });
  if (propsError) console.error(propsError);
  setLoading(PROGRESS.decode, "building");
  // Let the progress bar paint before the main thread is busy.
  await nextFrame();

  // The context (a wait on the GPU process), the renderer's queries of what it can do and the scene
  // are each a task of 60-300 ms; in one they were over 400 ms. Three takes the context as made here.
  const context = canvas.getContext("webgl2", {
    antialias: true, alpha: false, depth: true, stencil: false, premultipliedAlpha: true,
    preserveDrawingBuffer: false, powerPreference: "default",
  });
  await yieldToEventLoop();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, ...(context ? { context } : {}) });
  await yieldToEventLoop();
  const scene = await sliced(buildSceneSteps(world, renderer.capabilities.getMaxAnisotropy(), { buildings: !progressive }));
  configureShadows(renderer, scene);
  renderer.shadowMap.autoUpdate = false;
  const camera = new THREE.PerspectiveCamera(EXPLORE.fov, 1, EXPLORE.near, CAMERA_FAR);
  // The one frame of the title scene shown while the rest loads.
  let stillDrawn = false;
  /** The pixel pass sizes the canvas itself (to its art lines, or to the window with the look off); `?look=gray` has none. */
  const canvasOwned = (): boolean => !gray;
  const resize = (): void => {
    // A new size clears the canvas, so the still frame is drawn again. A restored context also comes through here.
    stillDrawn = false;
    // Sizing the canvas to the window first would allocate a full-size multisampled buffer that the
    // pixel pass then replaces (50-250 ms at 1080p). Until the layers exist the pass is expected to
    // take it over (the canvas shows nothing before that); without layers (`?look=gray`) the window sizes it.
    if (!canvasOwned()) renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", resize);
  resize();

  const bikeMesh = createBikeMesh();
  bikeMesh.visible = false;
  scene.add(bikeMesh);
  const dashPoints = dashPointsFromCheckpoints();
  const dashView = createDashView(dashPoints);
  scene.add(dashView.root);
  const ambientPaths = collectAmbientPaths(world);
  const ambientView = createAmbientView();
  scene.add(ambientView.root);
  const steamView = createSteamView();
  scene.add(steamView.root);

  // What the ring loader splits into cells: kept until the culling and release lists below exist, then passed on.
  const splitsSeen: ChunkedMesh[] = [];
  let takeSplits: ((splits: ChunkedMesh[]) => void) | null = null;
  const world_build = new WorldBuild(START);
  // Where the player may go while the rest of the world is built: the world's own bounds, read live by everything that moves.
  const playBounds = { ...world.bounds };
  world_build.onChange(() => world_build.applyTo(playBounds, world.bounds));
  // Collision follows what is drawn: landmark shapes, except in the gray-box comparison view.
  // The ground and facade layers need the same build; they share this one until the layers are made.
  rememberLandmarks(world);
  useCullCache(await cullCache);
  const endLandmarks = span("step:landmarks");
  const aside = await builtAside;
  if (aside) adoptLandmarks(world, aside);
  const landmarks = gray ? undefined : await sliced(landmarkSteps(world));
  endLandmarks();
  landmarks?.geometry.dispose();
  // The collision index is built in one go; it should not share a task with the end of the landmark build.
  await yieldToEventLoop();
  // The treads the ground layer draws: the collision walks on them and the avatar's boots stand on them.
  const treads = landmarks ? stairTreads(world, landmarks.solids) : [];
  // Between the pieces of what follows each gets a turn: together they were one task of 150 ms.
  await yieldToEventLoop();
  const endCollision = span("step:collision");
  const collision = new PropCollision(new FootprintCollision(world,
    landmarks && { ...landmarks, treads },
    // Mapped walls, fences and water are drawn by layers that the gray-box view does not run.
    { barriers: !gray, water: !gray }));
  endCollision();
  await yieldToEventLoop();
  // The gray-box comparison view has no street furniture.
  const racks = gray ? null : createBikeRackView(collision);
  if (racks) {
    collision.addFixedPosts(rackPosts(collision));
    scene.add(racks.root);
  }
  title.setCollision(collision);
  title.setCollisionReady(collisionPlayReady(collision, START.x, START.z));
  const poseName = query.get("pose") ?? "";
  let pose = POSES[poseName] ?? REVIEW_POSES[poseName];
  let characterSettings: CharacterSettings = loadCharacterSettings(query.get("coat"));
  await yieldToEventLoop();
  const groundSurface = drawnSurface(world, treads);
  let character = createCharacter(collision, characterSettings.outfit, readLook(characterSettings), groundSurface);
  let avatar = character.object;
  avatar.visible = false;
  scene.add(avatar);
  setViewmodelOutfit(characterSettings.outfit, readLook(characterSettings));
  const rebuildAvatar = (outfit: OutfitName, look: LookOptions, visible: boolean): void => {
    scene.remove(avatar);
    character = createCharacter(collision, outfit, look, groundSurface);
    // The first-person hand wears the same sleeve and mitten.
    setViewmodelOutfit(outfit, look);
    // Settings pause the game, so take the current pose now, not at the next step.
    character.reset(current, activities.rideMotion());
    avatar = character.object;
    avatar.visible = visible;
    scene.add(avatar);
  };
  const layers = gray ? [] : LAYERS;
  // The rest follow once the title scene is drawing.
  const look = createLook({ renderer, scene, camera, world, collision, props }, []);
  const first = layers.filter((layer) => FIRST_LAYERS.has(layer));
  let rings: RingLoader | null = null;
  for (const [i, layer] of first.entries()) {
    if (progressive && layer === groundLayer) continue;
    if (progressive && layer === facadesLayer) {
      // The facades and the ground of ring 0, with the snow and banks that go with them (render/progressive).
      rings = createRingLoader({
        context: { renderer, scene, camera, world, collision, props }, world, built: landmarks!, build: world_build,
        cell: cellFromQuery(query.get("cell")),
        onSplit: (splits) => {
          splitsSeen.push(...splits);
          takeSplits?.(splits);
        },
      });
      await rings.prepare();
      await rings.buildRing(0);
      for (const ringLayer of rings.layers) await look.add(() => ringLayer);
      setLoading(PROGRESS.decode + ((i + 1) / first.length) * (PROGRESS.core - PROGRESS.decode), "building");
      await paintIfDue();
      continue;
    }
    await look.add(layer);
    setLoading(PROGRESS.decode + ((i + 1) / first.length) * (PROGRESS.core - PROGRESS.decode), "building");
    await paintIfDue();
  }
  let ambientAudio = createAmbientAudio();
  // The first gesture of any kind (a key, a tap, a click) makes the audio context while the title is
  // still showing, so that the Play click does not carry its 60-100 ms. Autoplay rules are met: it is
  // made inside a gesture, and stays silent until Play unlocks it.
  const prepareAudio = (): void => {
    for (const type of ["pointerdown", "keydown"]) window.removeEventListener(type, prepareAudio, true);
    ambientAudio.prepare();
  };
  for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, prepareAudio, true);
  /** The Snow fight (src/snowfight/), built later; its recruited students are drawn by the fight, not as strollers. */
  let snowFight: SnowFight | null = null;
  const syncAmbient = (): void => {
    const hidden = snowFight?.isOn() ? snowFight.recruited() : null;
    ambientView.sync(hidden && hidden.size > 0 ? { ...ambient, walkers: ambient.walkers.filter((_, i) => !hidden.has(i)) } : ambient);
  };
  let ambient: AmbientState = createAmbientState(
    ambientPaths,
    "off",
    (x, z) => collision.terrainHeight(x, z),
  );
  const steamSites = collectSteamSites(world, (x, z) => collision.terrainHeight(x, z));
  let steam: SteamState = createSteamState(steamSites, "off");
  const input = new Input(window);
  // Strings carry {k:action} tokens: they read the live bindings, so a remap changes the text.
  setBindingsSource(() => input.getBindings());
  const orbit = new OrbitCamera(START.facing);
  let rideCamera = createRideCamera();
  const minimap = new Minimap(element<HTMLCanvasElement>("minimap"), world);
  const hud = element("hud");
  const gameHud = new GameHud(hud);
  gameHud.setSeasonNamer((season) => locale.t(
    season === "winter" ? "seasonWinter" : season === "autumn" ? "seasonAutumn" : "seasonSummer",
  ));
  const refreshIconLabels = (): void => {
    for (const [id, key] of [
      ["settings-open", "settingsOpen"],
      ["chat-entry", "chatEntry"],
    ] as const) {
      const button = element<HTMLButtonElement>(id);
      const label = locale.t(key);
      button.setAttribute("aria-label", label);
      button.title = label;
    }
  };
  for (const id of ["language", "title-language"] as const) {
    element<HTMLSelectElement>(id).addEventListener("change", () => {
      gameHud.refreshReadout();
      refreshIconLabels();
      analytics.track("settings_language_changed", { language: locale.lang() });
    });
  }
  const bikeHud = new BikeHud(element("hud-bike"), locale);
  // The HUD presets, snowy winter dusk by default, win over the look layers (FEAT-106.1, FEAT-204).
  applyEnvironment(scene, renderer, gameHud.preferences());
  let lastHudPrefs = gameHud.preferences();
  gameHud.onPreferencesChange((prefs) => {
    applyEnvironment(scene, renderer, prefs);
    renderer.shadowMap.needsUpdate = true;
    if (prefs.season !== lastHudPrefs.season) analytics.track("settings_season_changed", { season: prefs.season });
    if (prefs.weather !== lastHudPrefs.weather) analytics.track("settings_weather_changed", { weather: prefs.weather });
    if (prefs.time !== lastHudPrefs.time) analytics.track("settings_time_changed", { time: prefs.time });
    lastHudPrefs = prefs;
  });
  const areaBanner = new AreaBanner(element("area-banner"), world, element("hud-place"));
  let lastAreaId: string | null = null;
  const fullMap = new FullMap(element("full-map"), world, locale);
  const settings = new SettingsSheet(element("settings"));
  const overlay = new DebugOverlay(element("debug"));
  const touchControls = new TouchControls(input, locale);
  const social = mountSocial({ trigger: element<HTMLButtonElement>("social-open"), locale, beforeOpen: () => settings.hide() });

  // FEAT-301: presence client, remote pose buffer, pooled capsules (off until social + presence).
  let online = loadOnlineSettings();
  const hidePlayersBox = element<HTMLInputElement>("hide-players");
  const onlineConnection = element("online-connection");
  hidePlayersBox.checked = online.hidePlayers;
  hidePlayersBox.addEventListener("change", () => {
    online = saveOnlineSettings({ hidePlayers: hidePlayersBox.checked });
  });
  const mp = new MpClient();
  const remotes = new RemotePoseBuffer();
  const peerAvatars = new PeerAvatarPool(camera);
  scene.add(peerAvatars.root);
  const speechPoint = new THREE.Vector3();
  let poseUploadAccum = 0;
  const chat = mountChatPanel(locale, (scope, text) => {
    analytics.track("chat_message_sent", { scope });
    mp.sendChat(scope, text);
  }, touchControls.dock);
  {
    const openChat = chat.open.bind(chat);
    chat.open = (scope) => {
      analytics.track("chat_opened", { scope });
      openChat(scope);
    };
  }
  // The feature registry (src/features/): features register once; main.ts updates it once per frame.
  const frameFeet = { x: 0, z: 0 };
  const registry = new FeatureRegistry({
    language: () => locale.lang(),
    worldBuilt: () => world_build.isDone(),
    context: () => {
      const inGame = title.isPlaying();
      return {
        inGame,
        playing: inGame && transitionT === null && !panelOpen(),
        onFoot: !current.mounted && !activities.riding && !flight.active(),
        season: environmentOf(scene).season,
        x: frameFeet.x,
        z: frameFeet.z,
        now: performance.now(),
      };
    },
  });
  /** A feature's own key works when the game is on and no other panel is open (its own panel may be). */
  const canAct = (self: string): boolean =>
    title.isPlaying() && transitionT === null && featureAllowed(self, world_build.isDone()) &&
    !(fullMap.isOpen() || settings.isOpen() || social.isOpen() || chat.isOpen() || registry.blocking(self));
  const wayfindDirection = new THREE.Vector3();
  const wayfinding = new Wayfinding({
    hud,
    world,
    locale,
    input,
    canAct: () => canAct("wayfinding"),
    beforeOpen: () => {
      if (fullMap.isOpen()) fullMap.hide();
      if (settings.isOpen()) settings.hide();
      if (document.pointerLockElement) document.exitPointerLock();
    },
  });
  wayfinding.onWaypointChange((place) => {
    const pin = place ? { x: place.x, z: place.z, name: place.name } : null;
    minimap.setWaypoint(pin);
    fullMap.setWaypoint(pin);
  });
  // passport: begin (src/ui/passport/)
  const passport = new Passport({
    hud,
    world,
    locale,
    input,
    canAct: () => canAct("passport"),
    beforeOpen: () => {
      if (fullMap.isOpen()) fullMap.hide();
      if (settings.isOpen()) settings.hide();
      if (wayfinding.isOpen()) wayfinding.close();
    },
    setWaypoint: (place) => wayfinding.set(place),
  });
  // passport: end
  const panelOpen = (): boolean => fullMap.isOpen() || settings.isOpen() || social.isOpen() || chat.isOpen() || registry.blocking();
  // Where on campus is this? (src/ui/whereis/): a clue picture from the game's own camera, then a guess.
  const whereIs = new WhereIs({
    hud,
    world,
    locale,
    input,
    canAct: () => canAct("whereis"),
    beforeOpen: () => {
      if (fullMap.isOpen()) fullMap.hide();
      if (settings.isOpen()) settings.hide();
      if (wayfinding.isOpen()) wayfinding.close();
      if (document.pointerLockElement) document.exitPointerLock();
    },
    setWaypoint: (place) => (place ? wayfinding.set(place) : wayfinding.clear()),
    waypointName: () => wayfinding.waypoint()?.name ?? null,
    capture: (pose, into) =>
      captureClue(
        {
          camera,
          canvas,
          render: () => renderFrame(),
          terrainHeight: (x, z) => collision.terrainHeight(x, z),
          hidePlayer: () => {
            const shown = [avatar.visible, bikeMesh.visible];
            avatar.visible = false;
            bikeMesh.visible = false;
            return () => {
              avatar.visible = shown[0]!;
              bikeMesh.visible = shown[1]!;
            };
          },
        },
        pose,
        into,
      ),
  });
  let joining = false;
  let deviceIdentity: DeviceIdentity | null = null;
  let deviceOrigin = "";
  /** The device identity for the configured server (FEAT-309), or null when none is configured. */
  const deviceFor = (origin: string): DeviceIdentity | null => {
    if (!origin) return null;
    if (!deviceIdentity || deviceOrigin !== origin) {
      deviceIdentity = new DeviceIdentity(origin);
      deviceOrigin = origin;
    }
    return deviceIdentity;
  };
  mp.onTicket = (ticket) => deviceIdentity?.saveTicket(ticket);
  mp.onTicketRejected = () => {
    const id = deviceIdentity;
    if (!id) return;
    id.forgetTicket();
    if (!id.enabled()) return;
    void id.restore().then((t) => {
      if (!t) return;
      mp.setDeviceTicket(t);
      mp.reconnect();
    });
  };
  const deviceSettings = mountDeviceSettings({
    root: element("device-identity"),
    locale,
    mp,
    identity: () => (social.sessionToken() ? null : deviceFor(social.serverUrl())),
  });
  const syncPresence = (): void => {
    const token = social.sessionToken();
    const origin = social.serverUrl();
    // Guests join with an empty token when online features are on (FEAT-306.2).
    // Signed-in accounts still need hide-me off. Offline play leaves the socket closed.
    const want = title.isPlaying() && Boolean(origin) && (token ? social.presenceOptIn() : true);
    if (want) {
      if (mp.status === "closed" && !mp.replaced && !joining) {
        joining = true;
        // A guest who turned on the device identity joins with a ticket; everyone else joins as before.
        const id = token ? null : deviceFor(origin);
        const ticket = id && (id.enabled() || id.storedTicket()) ? id.restore() : Promise.resolve(null);
        void ticket.then((t) => {
          joining = false;
          if (mp.status !== "closed" || mp.replaced) return;
          if (t) mp.setDeviceTicket(t);
          mp.connect(origin, token ?? "");
        });
      }
    } else if (mp.status !== "closed" || mp.replaced) {
      mp.disconnect();
      remotes.clear();
      peerAvatars.sync([], false);
    }
    refreshOnlineStatus();
  };
  let lastMpStatus = mp.status;
  const refreshOnlineStatus = (): void => {
    if (mp.status === "joined") {
      const n = String(mp.peers.size);
      onlineConnection.textContent = locale.t("onlineStatusJoined").replace("{room}", mp.room).replace("{n}", n);
      onlineConnection.dataset.text = "onlineStatusJoined";
      if (lastMpStatus !== "joined") analytics.track("multiplayer_connected", { peers: mp.peers.size });
    } else if (mp.replaced) {
      locale.setText(onlineConnection, "onlineStatusReplaced");
    } else if (mp.status === "connecting") {
      locale.setText(onlineConnection, "onlineStatusConnecting");
    } else {
      locale.setText(onlineConnection, "onlineStatusOff");
      if (lastMpStatus === "joined") analytics.track("multiplayer_disconnected", {});
      else if (lastMpStatus === "connecting") analytics.track("multiplayer_connect_failed", {});
    }
    lastMpStatus = mp.status;
  };
  mp.onChange(refreshOnlineStatus);
  social.onSessionChange(() => {
    syncPresence();
    deviceSettings.refresh();
  });

  const notesView = new NotesView(camera);
  let noteMarkers: Awaited<ReturnType<typeof fetchNotes>> = [];
  let notesRefreshAt = 0;
  let tagHold = 0;

  const titleOnline = element("title-online");
  void fetchTitleOnline().then((snapshot) => {
    const text = formatOnlineCount(snapshot, (key) => locale.t(key));
    if (!text) {
      titleOnline.hidden = true;
      titleOnline.textContent = "";
      return;
    }
    titleOnline.hidden = false;
    titleOnline.textContent = text;
  });
  input.onPress("toggleDebug", () => {
    if (title.isPlaying() && !panelOpen()) overlay.toggle();
  });
  element<HTMLButtonElement>("reset-keys").addEventListener("click", () => {
    input.resetBindings();
    locale.refresh();
    refreshFunBindings();
  });

  let listeningAction: Action | null = null;
  const KEY_PAGE_SIZE = 8;
  let keyPage = 0;
  const keyBindingList = element("key-binding-list");
  const keyBindingStatus = element("key-binding-status");
  const keyPageStatus = element("key-page-status");
  const keyPagePrev = element<HTMLButtonElement>("key-page-prev");
  const keyPageNext = element<HTMLButtonElement>("key-page-next");
  const showKeyPage = (reveal?: Action): void => {
    const buttons = [...keyBindingList.querySelectorAll<HTMLButtonElement>("button")];
    const pages = Math.max(1, Math.ceil(buttons.length / KEY_PAGE_SIZE));
    if (reveal) {
      const index = buttons.findIndex((button) => button.dataset.action === reveal);
      if (index >= 0) keyPage = Math.floor(index / KEY_PAGE_SIZE);
    }
    keyPage = Math.max(0, Math.min(pages - 1, keyPage));
    buttons.forEach((button, index) => {
      button.hidden = Math.floor(index / KEY_PAGE_SIZE) !== keyPage;
    });
    keyPagePrev.disabled = keyPage === 0;
    keyPageNext.disabled = keyPage >= pages - 1;
    keyPageStatus.textContent = `${keyPage + 1} / ${pages}`;
  };
  const refreshFunBindings = (): void => {
    keyBindingList.replaceChildren();
    const map = input.getBindings();
    for (const row of [...KEY_BINDING_ROWS, ...(currentFunSettings().enabled ? FUN_BINDING_ROWS : [])]) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.action = row.action;
      const label = document.createElement("span");
      locale.setText(label, row.label);
      const icons = document.createElement("span");
      icons.className = "key-icons";
      const codes = map[row.action] ?? [];
      for (const code of codes.length > 0 ? codes : [""]) {
        const cap = document.createElement("kbd");
        cap.className = "keycap";
        cap.textContent = keyIcon(code) ?? "—";
        icons.append(cap);
      }
      button.append(label, icons);
      button.addEventListener("click", () => {
        listeningAction = row.action;
        for (const child of keyBindingList.querySelectorAll("button")) child.classList.remove("is-listening");
        button.classList.add("is-listening");
      });
      keyBindingList.append(button);
    }
    showKeyPage();
  };
  keyPagePrev.addEventListener("click", () => {
    listeningAction = null;
    keyPage -= 1;
    showKeyPage();
  });
  keyPageNext.addEventListener("click", () => {
    listeningAction = null;
    keyPage += 1;
    showKeyPage();
  });
  window.addEventListener("keydown", (event) => {
    if (!listeningAction || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    const result = input.setBinding(listeningAction, 0, event.code);
    locale.refresh();
    const rebound = listeningAction;
    listeningAction = null;
    if (result.ok) {
      const lost = (result.displaced ?? []).map((other) => {
        const row = [...KEY_BINDING_ROWS, ...FUN_BINDING_ROWS].find((candidate) => candidate.action === other);
        return row ? locale.t(row.label) : other;
      });
      if (lost.length > 0) {
        locale.setText(keyBindingStatus, "bindTaken", lost.join(", "));
        keyBindingStatus.hidden = false;
      } else {
        keyBindingStatus.hidden = true;
      }
    } else {
      locale.setText(keyBindingStatus, result.reason === "empty" ? "bindRefusedEmpty" : result.reason === "reserved" ? "bindReserved" : result.reason === "slot" ? "bindRefusedSlot" : "bindRefusedOther");
      keyBindingStatus.hidden = false;
    }
    refreshFunBindings();
    showKeyPage(rebound);
    document.querySelector<HTMLElement>(`.key-binding-list button[data-action="${rebound}"]`)?.focus();
  }, true);
  refreshFunBindings();

  const characterName = element<HTMLInputElement>("character-name");
  const characterOutfit = element<HTMLSelectElement>("character-outfit");
  const characterLook = element<HTMLInputElement>("character-look");
  const SELECT_KEYS = LOOK_KEYS.filter((key) => key !== "skin");
  const lookSelects = Object.fromEntries(SELECT_KEYS.map((key) => [key, element<HTMLSelectElement>(`character-${key}`)])) as Record<Exclude<keyof LookOptions, "skin">, HTMLSelectElement>;
  const preview = createCharacterPreview(element<HTMLCanvasElement>("character-preview"), () => document.documentElement.classList.contains("reduced-motion"));
  settings.onTabShown((tab) => {
    preview.setActive(tab === "character");
    if (tab === "character") analytics.track("character_customizer_opened", {});
  });
  const characterUndo = createUndo<CharacterSettings>();
  let quick: ReturnType<typeof mountCharacterQuick> | null = null;
  const syncCharacterUi = (): void => {
    characterName.value = characterSettings.name;
    characterOutfit.value = characterSettings.outfit;
    for (const key of SELECT_KEYS) lookSelects[key].value = characterSettings[key];
    characterLook.value = encodeLookCode(characterSettings);
    quick?.sync(characterSettings, characterUndo.size() > 0);
    preview.set(characterSettings.outfit, readLook(characterSettings));
  };
  const persistCharacter = (next: CharacterSettings, rebuild: boolean, record = true): void => {
    const visible = avatar.visible;
    const before = character.snapshot();
    if (record) {
      const last = characterSettings;
      const changed = LOOK_KEYS.some((key) => last[key] !== next[key]) || last.outfit !== next.outfit;
      if (changed) characterUndo.push(last);
    }
    characterSettings = saveCharacterSettings(next);
    syncCharacterUi();
    const look = readLook(characterSettings);
    if (rebuild && (before.outfit !== characterSettings.outfit || LOOK_KEYS.some((key) => before.look[key] !== look[key]))) {
      rebuildAvatar(characterSettings.outfit, look, visible);
      analytics.track("character_appearance_changed", { outfit: characterSettings.outfit });
    }
    mp.setProfile(characterSettings.name, encodeLookCode(characterSettings));
  };
  quick = mountCharacterQuick(element("settings-character"), () => characterSettings, {
    choose: (next) => persistCharacter(next, true),
    undo: () => {
      const back = characterUndo.pop();
      if (back) persistCharacter(back, true, false);
    },
    reset: () => persistCharacter(resetCharacterSettings(), true),
    setText: (target, message) => locale.setText(target, message),
  });
  syncCharacterUi();
  mp.setProfile(characterSettings.name, encodeLookCode(characterSettings));
  characterName.addEventListener("change", () => {
    persistCharacter({ ...characterSettings, name: characterName.value }, false);
  });
  characterOutfit.addEventListener("change", () => {
    persistCharacter({ ...characterSettings, outfit: characterOutfit.value as OutfitName }, true);
  });
  for (const key of SELECT_KEYS) {
    lookSelects[key].addEventListener("change", () => {
      persistCharacter({ ...characterSettings, [key]: lookSelects[key].value }, true);
    });
  }
  element<HTMLButtonElement>("character-turn-left").addEventListener("click", () => preview.turn(-1));
  element<HTMLButtonElement>("character-turn-right").addEventListener("click", () => preview.turn(1));
  element<HTMLButtonElement>("character-apply").addEventListener("click", () => {
    const decoded = decodeLookCode(characterLook.value);
    if (decoded) persistCharacter(decoded, true);
    else syncCharacterUi();
  });
  const sensitivityInput = element<HTMLInputElement>("sensitivity");
  let multiplier = loadSensitivityMultiplier();
  sensitivityInput.value = String(multiplier);
  let lookSensitivity = effectiveSensitivity(multiplier);
  sensitivityInput.addEventListener("input", () => {
    multiplier = saveSensitivityMultiplier(Number(sensitivityInput.value));
    sensitivityInput.value = String(multiplier);
    lookSensitivity = effectiveSensitivity(multiplier);
  });
  const northUpInput = element<HTMLInputElement>("north-up");
  northUpInput.checked = minimap.isNorthUp();
  northUpInput.addEventListener("change", () => {
    minimap.setNorthUp(northUpInput.checked);
  });
  let display = loadDisplaySettings();
  if (consumeContextLossFallback()) {
    display = saveDisplaySettings({ ...display, quality: "low" });
  }
  const deviceHints = {
    deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
  };
  let resolvedQuality = resolveQuality(display.quality, deviceHints);
  let profile = qualityProfile(resolvedQuality);
  let shadowCadence = profile.shadowCadence;
  let shadowFrame = 0;
  const showFpsInput = element<HTMLInputElement>("show-fps");
  const frameCapSelect = element<HTMLSelectElement>("frame-cap");
  const qualitySelect = element<HTMLSelectElement>("quality");
  const lifeDensitySelect = element<HTMLSelectElement>("life-density");
  const fpsHud = element("fps");
  const onlinePill = new OnlinePill(element("hud-online"));
  const reducedMotionInput = element<HTMLInputElement>("reduced-motion");
  const highContrastInput = element<HTMLInputElement>("high-contrast");
  const analyticsConsentInput = element<HTMLInputElement>("analytics-consent");
  analyticsConsentInput.checked = analytics.getConsent() !== "denied";
  analyticsConsentInput.addEventListener("change", () => {
    analytics.setConsent(analyticsConsentInput.checked ? "allowed" : "denied");
  });
  /** True once loading is done. */
  let ready = false;
  /** True while shaders for a new quality level compile in the background; the last frame stays up. */
  let shadersPending = false;
  /** True while the arrays dropped after upload are rebuilt for a restored context. */
  let restoring = false;
  // The post-process targets, then the first canvas size, are each a wait on the GPU process.
  await yieldToEventLoop();
  const post = createPostProcess(renderer, scene, camera, resolvedQuality);
  const resizeLook = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    look.resize(width, height, pixelRatioForQuality(resolvedQuality, window.devicePixelRatio || 1));
    post.resize(width, height);
  };
  /** Without the sun's shadow pass the frame draws the buildings once, not twice. */
  const setSunShadows = (on: boolean): void => {
    if (renderer.shadowMap.enabled === on) return;
    renderer.shadowMap.enabled = on;
    const sun = scene.getObjectByName("sun") as THREE.DirectionalLight | undefined;
    if (sun) sun.castShadow = on;
    // Every shader is made again, with or without its shadow lookups.
    scene.traverse((object) => {
      const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const each of Array.isArray(material) ? material : material ? [material] : []) each.needsUpdate = true;
    });
    if (!ready) return;
    // Left to the next frame they compile one after the other with the main thread waiting on each
    // (80-250 ms in one task). Started together they compile in parallel in the GPU process while the
    // page stays alive, and the frame already on screen stays until they are ready.
    shadersPending = true;
    const restore = showEverything(scene);
    let compiling: Promise<unknown>;
    try {
      compiling = look.compile();
    } finally {
      restore();
    }
    void Promise.race([compiling, new Promise((resolve) => setTimeout(resolve, COMPILE_TIMEOUT_MS))]).finally(() => {
      shadersPending = false;
    });
  };
  const applyQuality = (): void => {
    resolvedQuality = resolveQuality(display.quality, deviceHints);
    profile = qualityProfile(resolvedQuality);
    shadowCadence = profile.shadowCadence;
    shadowFrame = 0;
    setSunShadows(profile.shadows);
    // The haze closes in with the draw distance, so what is left out was already fog.
    scene.userData.drawScale = profile.drawDistance;
    applyEnvironment(scene, renderer, gameHud.preferences());
    look.setQuality(profile);
    // Three sizes the canvas again with a new pixel ratio, so a pass that sizes it itself is left to.
    if (!canvasOwned()) renderer.setPixelRatio(pixelRatioForQuality(resolvedQuality, window.devicePixelRatio || 1));
    resize();
    post.setQuality(resolvedQuality);
    resizeLook();
  };
  window.addEventListener("resize", resizeLook);
  await yieldToEventLoop();
  applyQuality();
  showFpsInput.checked = display.showFps;
  reducedMotionInput.checked = display.reducedMotion;
  highContrastInput.checked = display.highContrast;
  const crosshair = document.createElement("div");
  crosshair.id = "aim-dot";
  crosshair.hidden = true;
  crosshair.setAttribute("aria-hidden", "true");
  document.body.append(crosshair);
  const hideHudInput = element<HTMLInputElement>("hide-hud");
  const setHudHidden = (hidden: boolean): void => {
    hideHudInput.checked = hidden;
    document.body.classList.toggle("hud-hidden", hidden);
  };
  hideHudInput.checked = false;
  hideHudInput.addEventListener("change", () => setHudHidden(hideHudInput.checked));
  frameCapSelect.value = String(display.frameCap);
  qualitySelect.value = display.quality;
  lifeDensitySelect.value = display.lifeDensity;
  const audioMuteInput = element<HTMLInputElement>("audio-mute");
  const audioVolumeInput = element<HTMLInputElement>("audio-volume");
  audioMuteInput.checked = ambientAudio.settings().muted;
  audioVolumeInput.value = String(ambientAudio.settings().volume);
  const persistAudio = (): void => {
    ambientAudio.setSettings({
      muted: audioMuteInput.checked,
      volume: Number(audioVolumeInput.value),
    });
  };
  audioMuteInput.addEventListener("change", persistAudio);
  audioVolumeInput.addEventListener("input", persistAudio);
  fpsHud.hidden = !display.showFps;
  document.documentElement.classList.toggle("reduced-motion", display.reducedMotion);
  document.documentElement.classList.toggle("high-contrast", display.highContrast);
  // Ambient life adds one draw. Until tools/smoke DRAW_LIMIT is raised, require ?life=1
  // so the default smoke route stays within budget.
  const lifeEnabled = query.get("life") === "1" || query.get("life") === "on";
  const rebuildAmbient = (): void => {
    const density = gray || !lifeEnabled
      ? "off"
      : resolveAmbientDensity(display.lifeDensity, resolvedQuality, display.reducedMotion);
    ambient = createAmbientState(ambientPaths, density, (x, z) => collision.terrainHeight(x, z));
    syncAmbient();
    steam = createSteamState(steamSites, density);
    steamView.sync(steam);
  };
  rebuildAmbient();
  const persistDisplay = (): void => {
    const prevQuality = display.quality;
    display = saveDisplaySettings({
      frameCap: Number(frameCapSelect.value) as FrameCap,
      showFps: showFpsInput.checked,
      reducedMotion: reducedMotionInput.checked,
      highContrast: highContrastInput.checked,
      quality: qualitySelect.value as QualityPreset,
      lifeDensity: lifeDensitySelect.value as LifeDensityPreset,
    });
    fpsHud.hidden = !display.showFps;
    document.documentElement.classList.toggle("reduced-motion", display.reducedMotion);
    document.documentElement.classList.toggle("high-contrast", display.highContrast);
    applyQuality();
    rebuildAmbient();
    if (display.quality !== prevQuality) analytics.track("settings_quality_changed", { quality: display.quality });
    analytics.track("settings_hud_changed", {
      show_fps: display.showFps,
      reduced_motion: display.reducedMotion,
      high_contrast: display.highContrast,
    });
  };
  showFpsInput.addEventListener("change", persistDisplay);
  reducedMotionInput.addEventListener("change", persistDisplay);
  highContrastInput.addEventListener("change", persistDisplay);
  frameCapSelect.addEventListener("change", persistDisplay);
  qualitySelect.addEventListener("change", persistDisplay);
  lifeDensitySelect.addEventListener("change", persistDisplay);
  // Filled in once every layer has been added.
  let chunks: Chunk[] = [];
  const released: Released[] = [];
  const chunkCounts = (): { total: number; near: number } =>
    ({ total: chunks.length, near: chunks.filter((chunk) => chunk.mesh.visible).length });
  // Measurement only (PERF-501.2): ?cull=0 turns the distance culling off; three's frustum test stays.
  const adoptSplits = (splits: ChunkedMesh[]): void => {
    for (const split of splits) {
      chunks = [...chunks, ...split.chunks];
      if (split.rebuild) released.push(releaseAfterUpload(split.whole, split.rebuild, split.rebuildSteps ?? undefined));
    }
  };
  adoptSplits(splitsSeen);
  takeSplits = adoptSplits;
  const distanceCulling = query.get("cull") !== "0";
  const renderFrame = (): void => {
    if (shadersPending || restoring) return;
    if (shadowFrame % shadowCadence === 0) renderer.shadowMap.needsUpdate = true;
    shadowFrame += 1;
    if (!distanceCulling) for (const chunk of chunks) chunk.mesh.visible = !chunk.held;
    else if (scene.fog instanceof THREE.Fog) cullByDistance(chunks, camera, scene.fog.far, profile.detailDistance);
    drawFrame(look, post, renderer.info);
  };

  let draggingCanvas = false;
  canvas.addEventListener("mousedown", (event) => {
    if (!title.isPlaying() || panelOpen()) return;
    if (event.button === 0) {
      draggingCanvas = true;
      // The left button is the active feature's main action (hold and release); it still looks and locks.
      registry.primaryDown();
    }
  });
  window.addEventListener("mouseup", (event) => {
    if (event.button === 0) {
      draggingCanvas = false;
      registry.primaryUp();
    }
  });
  window.addEventListener("blur", () => { draggingCanvas = false; registry.primaryUp(); });
  /**
   * Hands the keyboard and the mouse to the game, from inside a click or key press (a user gesture, which pointer lock
   * needs): focus leaves whatever button or select held it (a focused select swallows W, J and Z), and on a mouse
   * device the pointer locks, so no second click on the canvas is ever needed. Touch never locks.
   */
  const giveToGame = (lock = true): void => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && !active.closest("input:not([type=checkbox]):not([type=range]), textarea")) active.blur();
    window.focus();
    if (!lock || matchMedia("(pointer: coarse)").matches || document.pointerLockElement || !canvas.requestPointerLock) return;
    try {
      void Promise.resolve(canvas.requestPointerLock()).catch(() => undefined);
    } catch {
      // A browser can deny pointer lock; dragging the canvas still orbits.
    }
  };
  canvas.addEventListener("click", () => {
    if (!title.isPlaying() || panelOpen()) return;
    giveToGame();
  });
  // Escape leaves pointer lock before the page sees the key, so the first Escape would do nothing: read the unlock as that Escape.
  let lockedSince = 0;
  let gaveUpAt = -1e9;
  const exitLock = document.exitPointerLock.bind(document);
  // Every place that opens a panel leaves the lock through this: the unlock that follows is ours, not the player's Escape.
  document.exitPointerLock = (): void => { gaveUpAt = performance.now(); exitLock(); };
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement) {
      lockedSince = performance.now();
      return;
    }
    // A lock the game itself gave up a moment after taking it (a panel opening) is not an Escape.
    if (performance.now() - lockedSince < 1200 || performance.now() - gaveUpAt < 1000 || !title.isPlaying() || transitionT !== null || panelOpen() || !document.hasFocus()) return;
    settings.show();
  });
  // Keys must work right after a HUD select or a closed panel: a select that keeps focus eats the game's keys.
  document.addEventListener("change", (event) => {
    if (event.target instanceof HTMLSelectElement && title.isPlaying() && !settings.isOpen()) event.target.blur();
  });
  window.addEventListener("mousemove", (event) => {
    if (!title.isPlaying() || panelOpen()) return;
    if (document.pointerLockElement === canvas || (draggingCanvas && (event.buttons & 1))) {
      orbit.rotate(event.movementX, event.movementY, lookSensitivity);
    }
  });
  canvas.addEventListener("wheel", (event) => {
    if (!title.isPlaying() || panelOpen()) return;
    event.preventDefault();
    orbit.scroll(event.deltaY);
  }, { passive: false });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  let current: PlayerState = createPlayer(collision, START.x, START.z, START.facing);
  let previous = current;
  let bike: BikeState = createBike(collision, START.x + 2.5, START.z + 1.5, START.facing);
  let previousBike = bike;
  // --- Share this place (src/ui/share/): a link starts the player at a shared spot. ---
  const share = new Share({
    hud,
    locale,
    input,
    view: () => ({ x: current.position.x, z: current.position.z, yaw: orbit.yaw, ...gameHud.preferences() }),
    canAct: () => canAct("share"),
    beforeOpen: () => {
      if (fullMap.isOpen()) fullMap.hide();
      if (settings.isOpen()) settings.hide();
      if (wayfinding.isOpen()) wayfinding.close();
      if (document.pointerLockElement) document.exitPointerLock();
    },
  });
  /** Where a visit starts: the shared link's spot for this whole session, else the default spawn. */
  let sessionSpawn: { x: number; z: number; facing: number } = START;
  const sharedStart = pose ? null : readSharedStart({ applyEnvironment: (choice) => gameHud.applyForSession(choice), collision, bounds: world.bounds, spawn: START }, query);
  if (sharedStart) {
    const s = sharedStart.start;
    sessionSpawn = s;
    current = previous = createPlayer(collision, s.x, s.z, s.facing);
    bike = previousBike = createBike(collision, s.x + 2.5, s.z + 1.5, s.facing);
    orbit.reset(s.facing);
    share.flashWhenVisible(sharedStart.note);
  }
  // --- end Share this place ---
  /** The rack slot the player's bike came from, which stands empty. */
  let takenSlot: string | null = null;
  /** The rack bike E would take: only when it is nearer than the player's own bike. */
  const offeredRackBike = (): ReturnType<typeof nearestRackBike> => {
    const found = racks && nearestRackBike(current, takenSlot, collision);
    if (!found) return null;
    const own = Math.hypot(current.position.x - bike.position.x, current.position.z - bike.position.z);
    return current.rideAvailable && own <= found.distance ? null : found;
  };
  let dash: DashState = createDashState();
  let dashRecorded = false;
  let jumpQueued = false;
  let hopQueued = false;
  let transitionT: number | null = null;
  touchControls.bindLook(
    canvas,
    orbit,
    () => lookSensitivity,
    () => title.isPlaying() && transitionT === null && !panelOpen(),
  );
  const eye = { x: 0, y: 0, z: 0 };
  const titleTarget = { x: 0, y: 0, z: 0 };
  const transitionFrom = {
    eye: { x: 0, y: 0, z: 0 },
    target: { x: 0, y: 0, z: 0 },
  };
  const openMap = (): void => {
    if (!title.isPlaying() || transitionT !== null) return;
    if (settings.isOpen()) settings.hide();
    if (wayfinding.isOpen()) wayfinding.close();
    if (document.pointerLockElement) document.exitPointerLock();
    fullMap.setPins(activities.pins());
    fullMap.toggle(current.position.x, current.position.z, current.facing);
  };
  const openSettings = (): void => {
    if (!title.isPlaying() || transitionT !== null) return;
    if (fullMap.isOpen()) fullMap.hide();
    if (wayfinding.isOpen()) wayfinding.close();
    if (document.pointerLockElement) document.exitPointerLock();
    const wasOpen = settings.isOpen();
    settings.toggle();
    if (!wasOpen && settings.isOpen()) analytics.track("settings_opened", {});
  };
  input.onPress("toggleMap", () => { analytics.track("map_opened", {}); openMap(); });
  element<HTMLCanvasElement>("minimap").addEventListener("click", () => { analytics.track("map_opened", {}); openMap(); });
  const settingsOpen = element<HTMLButtonElement>("settings-open");
  decorateIconButton(settingsOpen, "settings");
  settingsOpen.addEventListener("click", openSettings);
  element<HTMLButtonElement>("title-settings").addEventListener("click", () => {
    if (!title.isPlayEnabled()) return;
    settings.show("controls");
  });
  element<HTMLButtonElement>("title-character").addEventListener("click", () => {
    if (!title.isPlayEnabled()) return;
    settings.show("character");
  });
  const chatEntry = element<HTMLButtonElement>("chat-entry");
  chatEntry.hidden = true;
  fullMap.onTeleportRequest((x, z) => {
    const next = teleportPlayer(current, x, z, collision, playBounds);
    if (next === current) return false;
    // A bike teleported away from stays where it was, upright and still.
    if (current.mounted) bike = previousBike = parkBike(bike);
    activities.reset();
    tennis.reset();
    emotes.reset();
    current = next;
    previous = next;
    mp.sendTeleport();
    analytics.track("fast_travel", { x: Math.round(x), z: Math.round(z) });
    return true;
  });
  // Winter activities (src/activities/): sledding and snowballs.
  const activities = new Activities({
    input,
    collision,
    bounds: playBounds,
    orbit,
    t: (message) => locale.t(message),
    player: () => current,
    setPlayer: (state) => {
      current = state;
      previous = state;
      mp.sendTeleport();
    },
    canAct: (): boolean => title.isPlaying() && transitionT === null && !panelOpen() && !tennis.active && !snowFight?.snowedUnder(),
    winter: () => environmentOf(scene).season === "winter",
    reducedMotion: () => display.reducedMotion,
    sledBlocked: () => dash.phase === "running",
    snowCover: () => environmentOf(scene).snowCover,
    snowing: () => environmentOf(scene).weather === "snow",
    groundSnow: () => environmentOf(scene).snowCover,
    // Soft and short; ambientAudio.play stays silent while muted.
    sound: (kind) => {
      ambientAudio.play(kind === "pack"
        ? { kind: "noise", frequency: 1800, seconds: 0.35, gain: 0.05 }
        : { kind: "noise", frequency: 700, seconds: 0.2, gain: 0.06 });
    },
    bodies: () => {
      const out: Body[] = [];
      const fighting = snowFight?.isOn() ? snowFight.recruited() : null;
      for (const [index, walker] of ambient.walkers.entries()) {
        if (fighting?.has(index)) continue;
        if (walker.kind === "car") {
          out.push({ x: walker.x, y: walker.y, z: walker.z, radius: 1.1, height: 1.35 });
          continue;
        }
        const squirrel = walker.kind === "squirrel";
        out.push({ x: walker.x, y: walker.y, z: walker.z, radius: squirrel ? 0.15 : PLAYER.radius, height: squirrel ? 0.3 : PLAYER.height });
      }
      // Snow fight opponents (only while the mode is on) can be hit by the player's balls.
      if (snowFight?.isOn()) out.push(...snowFight.bodies());
      // The "hide players" setting empties this list, so hidden players are not solid either.
      for (const view of remotes.views(current.position, performance.now(), online.hidePlayers)) {
        out.push({ x: view.state.position.x, y: view.state.position.y, z: view.state.position.z, radius: PLAYER.radius, height: PLAYER.height });
      }
      return out;
    },
  });
  const activityView = createActivityView(collision);
  scene.add(activityView.root);
  const tennis = new Tennis({
    input,
    aimYaw: () => orbit.yaw,
    t: (message) => locale.t(message),
    player: () => current,
    canAct: (): boolean => title.isPlaying() && transitionT === null && !panelOpen(),
    blocked: (): boolean => activities.riding || dash.phase === "running",
    play: (voice) => ambientAudio.play(voice),
  });
  const tennisView = createTennisView();
  scene.add(tennisView.root);
  const tennisHud = createTennisHud(document.getElementById("toast-stack") ?? document.body, touchControls.root, touchControls.dock, locale, tennis);
  // Emotes (src/emotes/) and photo mode (src/photo/).
  const playing = (): boolean => title.isPlaying() && transitionT === null && !panelOpen();
  const emotes = new Emotes({
    input,
    collision,
    bounds: playBounds,
    imprints: imprintStoreOf(scene),
    t: (message) => locale.t(message),
    player: () => current,
    canAct: playing,
    winter: () => environmentOf(scene).season === "winter",
    reducedMotion: () => display.reducedMotion,
    busy: () => activities.riding || activities.snowState().hand !== "empty",
  });
  {
    const pressEmote = emotes.press.bind(emotes);
    emotes.press = (kind) => {
      const before = emotes.kind();
      pressEmote(kind);
      const after = emotes.kind();
      if (after && after !== before) analytics.track("emote_played", { kind: after });
    };
  }
  const photo = createPhotoMode({
    input,
    locale,
    canvas,
    collision,
    orbit,
    canOpen: () => playing() && featureAllowed("photo", world_build.isDone()),
    preferences: () => gameHud.preferences(),
    setPreference: (name, value) => {
      const select = element<HTMLSelectElement>(name === "time" ? "hud-time" : "hud-weather");
      select.value = value;
      select.dispatchEvent(new Event("change"));
    },
    setAvatarHidden: (hidden) => {
      avatarHidden = hidden;
    },
  });
  {
    const openPhoto = photo.open.bind(photo);
    const savePhoto = photo.save.bind(photo);
    photo.open = () => {
      openPhoto();
      if (photo.isOpen()) analytics.track("photo_mode_entered", {});
    };
    photo.save = () => {
      savePhoto();
      analytics.track("photo_captured", {});
    };
  }
  const emoteButtons = addEmoteButtons(touchControls.dock, locale, emotes, photo, playing,
    () => environmentOf(scene).season === "winter");
  // Features register here, one line each (docs/features.md, "Adding a feature").
  registry.register(bikeFeature({
    collision,
    orbit,
    player: () => current,
    bike: () => bike,
    offeredRack: offeredRackBike,
    mounted: (player, ridden, slot) => {
      if (slot) takenSlot = slot;
      previousBike = ridden;
      current = previous = player;
      bike = ridden;
      analytics.track("bike_mounted", { from_rack: Boolean(slot) });
      analytics.noteRealAction("bike");
    },
    dismounted: (player, parked) => {
      current = previous = player;
      bike = parked;
      analytics.track("bike_dismounted", {});
    },
  }));
  registry.register(sledFeature(activities));
  registry.register(skiFeature(activities));
  registry.register(snowballFeature(activities, () => tennis.active));
  // Camera entries of the quick menu: the same press as the V key (their guards apply there).
  const cameraEntry = (id: string, action: "camera", title: Bilingual, note: Bilingual, on: () => boolean): void => {
    const run = (): void => input.triggerPress(action);
    registry.register({ id, title, note, action, isActive: on, start: run, stop: run, press: run });
  };
  cameraEntry(
    "camera-first", "camera",
    { en: "First person", fr: "Vue subjective" },
    { en: "See through the player's eyes; press again to return to your third-person view.", fr: "Voir par les yeux du joueur; appuyez de nouveau pour reculer." },
    () => orbit.firstPerson,
  );
  // Fun Mode (FEAT-401): a master toggle in the quick menu, and one entry (and bar slot) per enabled ability.
  registry.register({
    id: "fun-mode",
    title: { en: "Fun Mode", fr: "Mode fun" },
    note: { en: "Web swing, glider, roll and more. Off by default; each ability can be switched in Settings.", fr: "Balancement, planeur, roulade et plus. Désactivé par défaut; chaque capacité se règle dans les réglages." },
    isActive: () => currentFunSettings().enabled,
    start: () => setFunSettings({ ...currentFunSettings(), enabled: true }),
    stop: () => setFunSettings({ ...currentFunSettings(), enabled: false }),
  });
  const funAbility = (
    id: FunAbilityId, key: Action, title: Bilingual, note: Bilingual, active: () => boolean,
  ): void => {
    const on = (): boolean => currentFunSettings().enabled && currentFunSettings().abilities[id];
    registry.register({
      id: funFeatureId(id), title, note, available: on, barHidden: () => !on(),
      bar: { icon: "dot", key }, isActive: active, start: () => {}, stop: () => {}, press: () => {},
    });
  };
  funAbility("webSwing", "webSwing", { en: "Web swing", fr: "Balancement" }, { en: "Hold the key near a building to swing.", fr: "Maintenez la touche près d'un bâtiment pour vous balancer." }, () => input.isDown("webSwing"));
  funAbility("glider", "glider", { en: "Glider", fr: "Planeur" }, { en: "Hold the key in the air to glide.", fr: "Maintenez la touche en l'air pour planer." }, () => current.mode === "air" && input.isDown("glider"));
  funAbility("chargeJump", "chargeJump", { en: "Charge jump", fr: "Saut chargé" }, { en: "Hold the key, then jump for a higher leap.", fr: "Maintenez la touche, puis sautez plus haut." }, () => input.isDown("chargeJump"));
  funAbility("roll", "roll", { en: "Dodge roll", fr: "Roulade" }, { en: "Press the key to roll forward.", fr: "Appuyez sur la touche pour rouler vers l'avant." }, () => input.isDown("roll"));
  // No snow to take: say why, and set winter and snow weather in one click through the HUD's own selects.
  registry.register(makeSnowFeature(activities, () => {
    for (const [id, value] of [["hud-season", "winter"], ["hud-weather", "snow"]] as const) {
      const select = element<HTMLSelectElement>(id);
      select.value = value;
      select.dispatchEvent(new Event("change"));
    }
  }));
  for (const feature of tennisFeatures(tennis)) registry.register(feature);
  // Snowman and campus tour (FEAT-225, src/winterfun/).
  const snowmen = new Snowmen({
    player: () => current.position,
    groundAt: (x, z, y) => collision.surfaceHeight(x, z, y),
    keys: () => ({ interact: hintKey(keyLabel(input.getBindings().interact[0]) ?? "E"), menu: hintKey(keyLabel(input.getBindings().menu[0]) ?? "Z") }),
    reducedMotion: () => display.reducedMotion,
    trail: rollTrailOf(scene),
  });
  const snowmanView = createSnowmanView();
  scene.add(snowmanView.root);
  const tour = new Tour({
    world,
    locale,
    setWaypoint: (place) => (place ? wayfinding.set(place) : wayfinding.clear()),
    waypointId: () => wayfinding.waypoint()?.id,
    beforeOpen: () => {
      if (fullMap.isOpen()) fullMap.hide();
      if (settings.isOpen()) settings.hide();
      if (wayfinding.isOpen()) wayfinding.close();
    },
  });
  for (const feature of snowmanFeatures(snowmen)) registry.register(feature);
  const tourFeature = tourFeatures(tour)[0]!;
  registry.register(tourFeature);
  // The small Tour button beside Map and Settings: activates the tour at the first stop, reads Exit tour while it runs.
  const tourToggle = element<HTMLButtonElement>("tour-toggle");
  decorateIconButton(tourToggle, "flag");
  const tourToggleText = document.createElement("span");
  tourToggle.append(tourToggleText);
  let tourToggleShown = "";
  const syncTourToggle = (): void => {
    const on = tour.isActive();
    const shown = `${on}|${locale.lang()}`;
    if (shown === tourToggleShown) return;
    tourToggleShown = shown;
    const label = locale.t(on ? "tourExitLabel" : "tourButtonLabel");
    tourToggleText.textContent = locale.t(on ? "tourExit" : "tourButton");
    tourToggle.setAttribute("aria-label", label);
    tourToggle.setAttribute("aria-pressed", String(on));
    tourToggle.title = label;
  };
  tourToggle.addEventListener("click", (event) => {
    if (title.isPlaying()) registry.toggle(tourFeature.id);
    if (event.detail > 0) tourToggle.blur();
    tourToggle.classList.remove("tour-nudge");
    syncTourToggle();
  });
  registry.onUpdate(syncTourToggle);
  syncTourToggle();
  registry.register(whereIsFeature(whereIs));
  registry.register(wayfindingFeature(wayfinding, () => {
    camera.getWorldDirection(wayfindDirection);
    return Math.atan2(wayfindDirection.x, -wayfindDirection.z);
  }));
  registry.register(passportFeature(passport));
  registry.register(shareFeature(share));
  registry.register(photoFeature(photo));
  const flight: FlightFeature = registry.register(flightFeature({
    collision,
    bounds: playBounds,
    orbit,
    input,
    player: () => current,
    land: (next) => {
      current = previous = next;
    },
    context: () => registry.context(),
    audio: () => ambientAudio,
    reducedMotion: () => display.reducedMotion,
    language: () => locale.lang(),
    hud,
    touchRoot: touchControls.dock,
  }));
  const featureMenu = mountFeatureMenu({ registry, input, locale, hud, touchRoot: touchControls.dock });
  // The bottom action bar: what every key does, each slot also a button; "?" opens the full list (Settings, Controls).
  mountActionBar({
    registry, input, locale, hud,
    firstPerson: () => orbit.firstPerson,
    openMenu: () => (featureMenu.isOpen() ? featureMenu.close() : featureMenu.open()),
    openControls: () => {
      if (!title.isPlaying() || transitionT !== null) return;
      if (document.pointerLockElement) document.exitPointerLock();
      settings.show("controls");
    },
  });

  // Snow fight (src/snowfight/): off until switched on; students throw back, snowballs lower the health bar.
  const fight = new SnowFight({
    collision,
    bounds: playBounds,
    player: () => current,
    setPlayer: (state) => {
      current = state;
      previous = state;
      // A respawn is a jump: tell the room so the server does not read it as a speed hack.
      mp.sendTeleport();
    },
    running: () => title.isPlaying() && transitionT === null && !panelOpen() && !current.mounted && !activities.riding && !flight.active() && !photo.active,
    students: () => ambient.walkers.flatMap((w, index) => (w.kind === "student" ? [{ index, x: w.x, z: w.z }] : [])),
    playerSnow: () => activities.snowState(),
    dropHand: () => activities.dropHand(),
    cameraYaw: () => orbit.yaw,
    sound: (kind) => {
      // Soft and short, cartoon: ambientAudio.play stays silent while muted.
      const voices = {
        throw: { kind: "noise", frequency: 900, seconds: 0.15, gain: 0.03 },
        hit: { kind: "noise", frequency: 450, seconds: 0.28, gain: 0.09 },
        splat: { kind: "noise", frequency: 1200, seconds: 0.2, gain: 0.06 },
        knockout: { kind: "tone", frequency: 420, sweepTo: 120, seconds: 0.6, gain: 0.07 },
        respawn: { kind: "tone", frequency: 330, sweepTo: 660, seconds: 0.4, gain: 0.05 },
      } as const;
      ambientAudio.play(voices[kind]);
    },
    storage: (() => { try { return window.localStorage; } catch { return null; } })(),
  });
  snowFight = fight;
  const fightView = createFightView();
  scene.add(fightView.root);
  const fightHud = createSnowFightHud(document.getElementById("hud") ?? document.body);
  const fightBox = element<HTMLInputElement>("snowfight-checkbox");
  fightBox.checked = fight.isPreferred();
  fightBox.addEventListener("change", () => fight.choose(fightBox.checked));
  for (const feature of snowFightFeatures(fight, () => activities.snowAvailable())) registry.register(feature);
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Escape" || event.defaultPrevented || !title.isPlaying()) return;
    if (fullMap.isOpen() || settings.isOpen()) return;
    event.preventDefault();
    if (document.pointerLockElement) document.exitPointerLock();
    settings.show();
  });
  // Fun Mode keeps X (glider, in the air) and C (charge jump, ledge release); Fly and the snowball yield on those
  // keys and keep their alternates (5, J).
  for (const [action, winner] of CONTEXT_SPLIT_OVERLAPS) {
    input.suppress(action, winner, () => funWinnerApplies(winner, current.mode, currentFunSettings()));
  }
  // Queued so a tap shorter than one simulation step still jumps.
  input.onPress("jump", () => {
    if (title.isPlaying() && transitionT === null && !panelOpen()) {
      if (current.mounted) hopQueued = true;
      else jumpQueued = true;
    }
  });
  // The context action (F): sits on or leaves a sled, skis, tennis, the snowman; more features join through the registry.
  input.onPress("interact", () => registry.contextAction());
  // The bike key (E): rides or leaves a bike within reach, and calls the bike when none is near.
  input.onPress("bike", () => {
    if (!title.isPlaying() || transitionT !== null || panelOpen() || activities.riding) return;
    if (current.mounted || registry.isAvailable(registry.get("bike")!)) {
      registry.toggle("bike");
      return;
    }
    bike = callBike(current, bike, collision);
    analytics.track("bike_called", {});
  });
  input.onPress("bell", () => {
    if (title.isPlaying() && transitionT === null && !panelOpen() && current.mounted) ambientAudio.bell();
  });
  // A hidden tab stops drawing frames, so the tyres would otherwise keep humming.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) ambientAudio.ride(null);
  });
  // One short hint on the first Play in snow: gone after the first throw or 15 s, remembered so it never repeats.
  const SNOW_HINT_KEY = "mcgill.hint.snowball.v1";
  let snowHintDone = false;
  try { snowHintDone = localStorage.getItem(SNOW_HINT_KEY) !== null; } catch { /* private mode: show it once per visit */ }
  let snowHintSince: number | null = null;
  const snowHintVisible = (): boolean => {
    if (snowHintDone || !title.isPlaying() || !world_build.isDone() || !activities.snowOffered()) return false;
    const now = performance.now();
    snowHintSince ??= now;
    if (activities.snowState().hand !== "empty" || activities.snowState().balls.length > 0 || now - snowHintSince > 15000) {
      snowHintDone = true;
      try { localStorage.setItem(SNOW_HINT_KEY, "1"); } catch { /* ignore */ }
      return false;
    }
    return true;
  };
  const beginDash = (): void => {
    if (!title.isPlaying() || transitionT !== null || !featureAllowed("dash", world_build.isDone())) return;
    if (dash.phase === "running" || activities.riding) return;
    dash = startDash(dash, "regular");
    dashRecorded = false;
    analytics.track("campus_dash_started", { mode: "regular" });
    // Tag uses T; dash uses H — leave KeyT for FEAT-305 via raw listener below.
  };
  input.onPress("dash", () => {
    if (panelOpen()) return;
    beginDash();
  });
  // Secondary, like the campus tour: a quick-menu entry (the menu is a panel; it closes on choosing) and the H key; no permanent prompt.
  registry.register({
    id: "campus-dash",
    title: { en: "Campus Dash (timed run)", fr: "Course du campus (chrono)" },
    note: { en: "Race through 5 checkpoints", fr: "Cinq points de passage à la course" },
    action: "dash",
    where: { onFoot: true },
    isActive: () => dash.phase === "running",
    start: () => beginDash(),
    stop: () => {},
  });
  input.onPress("camera", () => {
    if (!title.isPlaying() || transitionT !== null || panelOpen()) return;
    // The frame hides the body in first person and shows it again in third (see `character.showBody`).
    // One press each way; the third-person distance is left as it was, so the second press returns to them.
    orbit.toggleFirstPerson();
    analytics.track(orbit.firstPerson ? "camera_first_person" : "camera_third_person", {});
  });
  window.addEventListener("keydown", (event) => {
    if (!title.isPlaying() || transitionT !== null || panelOpen() || event.defaultPrevented) return;
    const target = event.target;
    if (target instanceof HTMLElement && target.closest("input, textarea, select")) return;
    if (event.code === "KeyN") {
      const token = social.sessionToken();
      if (!token || !social.serverUrl()) return;
      event.preventDefault();
      const text = window.prompt("Leave a note (max 160 characters)")?.trim();
      if (!text) return;
      void postNote(social.serverUrl(), token, {
        text,
        x: current.position.x,
        y: current.position.y,
        z: current.position.z,
        locationId: "campus",
      }).then(() => {
        notesRefreshAt = 0;
        analytics.track("note_created", {});
      });
    } else if (event.code === "KeyT") {
      if (mp.status !== "joined") return;
      event.preventDefault();
      if (event.repeat) {
        tagHold += FIXED_DT;
        if (tagHold >= 1.1) {
          mp.sendTag({ t: "tagquit" });
          tagHold = 0;
        }
        return;
      }
      tagHold = 0;
      const peers = [...mp.peers.values()].map((peer) => {
        const sample = peer.lastPose ? remotes.views(current.position, performance.now(), false).find((v) => v.id === peer.id) : null;
        return {
          id: peer.id,
          name: peer.name,
          x: sample?.state.position.x ?? current.position.x + 999,
          z: sample?.state.position.z ?? current.position.z + 999,
        };
      });
      const target = nearestTagTarget({ id: mp.selfId, x: current.position.x, z: current.position.z }, peers);
      if (target) mp.sendTag({ t: "tagask", to: target.id });
    }
  });
  const remoteBalls = new RemoteSnowballs();
  // Online snow fight (FEAT-307): invite, join, leave, mute. A fight starts only from an accepted invite; the
  // server picks the arena and the team, and decides every hit. In free roam nothing here can hurt anyone.
  const arenaView = createArenaView();
  scene.add(arenaView.root);
  const groundAt = (x: number, z: number): number => collision.terrainHeight(x, z);
  const fightStore = (() => { try { return window.localStorage; } catch { return null; } })();
  let fightMuted = loadFightMute(fightStore);
  if (fightMuted) mp.setFightMute(true);
  const placeAt = (x: number, z: number, yaw: number | null): void => {
    const next = teleportPlayer(current, x, z, collision, playBounds);
    if (next === current) return;
    if (current.mounted) bike = previousBike = parkBike(bike);
    activities.reset();
    tennis.reset();
    emotes.reset();
    current = next;
    previous = next;
    if (yaw !== null) orbit.yaw = yaw;
    mp.sendTeleport();
  };
  const onlinePanel = createOnlinePanel(document.getElementById("hud") ?? document.body, {
    invite: () => {
      const here = current.position;
      const peers = [...mp.peers.values()].flatMap((peer) => {
        const view = remotes.views(here, performance.now(), false).find((v) => v.id === peer.id);
        return view && !social.isMuted(peer.publicId) ? [{ id: peer.id, name: peer.name, x: view.state.position.x, z: view.state.position.z }] : [];
      });
      const target = nearestInvitee(here, peers);
      if (!target) return onlinePanel.note(onlineStrings.noOne[locale.lang()]);
      mp.askFight(target.id);
      onlinePanel.note(`${onlineStrings.sent[locale.lang()]}: ${target.name}`);
    },
    answer: (from, yes) => mp.answerFight(from, yes),
    join: () => mp.joinFight(),
    leave: () => mp.leaveFight(),
    mute: (on) => {
      fightMuted = on;
      saveFightMute(fightStore, on);
      mp.setFightMute(on);
      if (on) onlinePanel.clearInvite();
    },
  });
  window.addEventListener("keydown", (event) => {
    if (title.isPlaying() && !event.repeat && onlinePanel.key(event.code)) event.preventDefault();
  });
  /** What the local player is doing, as the activity code of the pose frame (src/player/poseActivity.ts). */
  const poseActivity = (): number => {
    if (flight.active()) return ACTIVITY.fly;
    // The Fun Mode glider: canopy held open in the air (the controller's own condition).
    if (current.mode === "air" && input.isDown("glider") && currentFunAbilities().glider) return ACTIVITY.glider;
    if (activities.sledState()) return ACTIVITY.sled;
    const ski = activities.skiAction();
    if (ski) return ski.stance === "glide" ? ACTIVITY.skiCrossCountry : ACTIVITY.skiDownhill;
    if (tennis.action()) return ACTIVITY.tennis;
    if (fight.snowedUnder()) return ACTIVITY.sit;
    const emote = emotes.action();
    if (emote) return EMOTE_ACTIVITY[emote.kind];
    const snow = activities.snowAction();
    if (snow?.kind === "throw") return ACTIVITY.throwing;
    if (snow?.kind === "pack") return ACTIVITY.packing;
    return ACTIVITY.none;
  };
  let wasSledding = false;
  const stepper = new FixedStepper(() => {
    if (transitionT !== null || panelOpen()) return;
    previous = current;
    previousBike = bike;
    let riding: RideMotion | undefined;
    const sledWas = wasSledding;
    const ridden = activities.stepRide(current, FIXED_DT);
    wasSledding = Boolean(activities.sledState());
    if (wasSledding && !sledWas) analytics.track("sled_started", {});
    if (!wasSledding && sledWas) analytics.track("sled_ended", {});
    const flown = ridden ? null : flight.step(current, FIXED_DT);
    if (ridden) {
      current = ridden;
      riding = activities.rideMotion();
      jumpQueued = false;
      hopQueued = false;
    } else if (flown || flight.active()) {
      // Flying (src/player/flightFeature.ts); a step that lands or ends a flight hands back the walker.
      if (flown) current = flown;
      jumpQueued = false;
    } else if (current.mounted) {
      const drive = input.axis("forward", "back");
      bike = stepBike(bike, {
        drive,
        steer: input.axis("right", "left"),
        // A tap hops once; holding Space no longer bounces the bike over and over.
        hop: hopQueued,
        sprint: input.isDown("sprint"),
      }, collision, playBounds, FIXED_DT);
      current = {
        ...current,
        position: { ...bike.position },
        facing: bike.yaw,
        verticalSpeed: bike.verticalSpeed,
        mode: bike.mode === "air" ? "air" : "ground",
        anim: "bike",
        mounted: true,
        rideAvailable: false,
        ride: bikeMotion(bike),
      };
      riding = { speed: bike.speed, drive };
      hopQueued = false;
    } else {
      // Snowed under: sitting in the snow pile, nothing works for a moment.
      const snowed = fight.snowedUnder();
      const step = buildStepArgs(input, currentFunAbilities(), { snowed, jumpQueued, cameraYaw: orbit.yaw });
      current = stepPlayer(current, step.intent, collision, playBounds, FIXED_DT, step.abilities);
      jumpQueued = false;
      current = withRideAvailability(current, bike);
    }
    const snowBefore = activities.snowState();
    activities.stepSnow(current, FIXED_DT);
    // A ball left the hand this step: tell opted-in peers (visual only; sent only if the server relays it).
    const swing = snowBefore.hand === "throwing" ? snowBefore.swing : null;
    if (swing && activities.snowState().hand !== "throwing") {
      mp.sendThrow({ x: current.position.x, y: current.position.y, z: current.position.z, yaw: swing.yaw, pitch: swing.pitch, p: swing.power });
      analytics.track("snowball_thrown", {});
      analytics.noteRealAction("snowball");
    }
    fight.auto(activities.snowAvailable() || environmentOf(scene).season === "winter", mp.status === "joined");
    fight.step(FIXED_DT);
    tennis.step(current, FIXED_DT);
    emotes.step(current, FIXED_DT);
    const priorPhase = dash.phase;
    dash = stepDash(
      dash,
      dashPoints,
      current.position.x,
      current.position.z,
      dash.phase === "running" && input.isDown("dash"),
      FIXED_DT,
    );
    if (priorPhase === "running" && dash.phase === "abandoned") {
      analytics.track("campus_dash_abandoned", {});
    }
    if (dash.phase === "finished" && priorPhase === "running" && !dashRecorded) {
      analytics.track("campus_dash_finished", {
        mode: dash.mode,
        time_s: Math.round((dash.resultTime ?? dash.elapsed) * 10) / 10,
      });
      recordDashResult({
        mode: dash.mode,
        timeSeconds: dash.resultTime ?? dash.elapsed,
        completedAt: Date.now(),
        order: dash.order,
      });
      dashRecorded = true;
      const token = social.sessionToken();
      if (token && social.serverUrl() && dash.mode === "regular") {
        void submitHopRun(social.serverUrl(), token, {
          mode: "regular",
          timeSeconds: dash.resultTime ?? dash.elapsed,
          order: dash.order,
        });
      }
    }
    ambient = stepAmbient(
      ambient,
      ambientPaths,
      FIXED_DT,
      (x, z) => collision.terrainHeight(x, z),
      { x: current.position.x, z: current.position.z },
    );
    steam = stepSteam(steam, FIXED_DT);
    if (!current.mounted && !activities.riding && (current.mode === "ground" || current.mode === "climb" || current.mode === "roll")) {
      const movedFeet = Math.hypot(
        current.position.x - previous.position.x,
        current.position.z - previous.position.z,
      );
      if (movedFeet > 0.02) {
        ambientAudio.footstep(footSurface(current.mode, current.anim, environmentOf(scene).snowCover));
      }
    }
    character.step(current, FIXED_DT, riding, activities.snowAction() ?? tennis.action(), fight.snowedUnder() ? { kind: "sit", time: 0, weight: 1, still: true } : emotes.action(), flight.avatar(), activities.skiAction());
    // FEAT-301.1/.2: upload quantized poses at ~12 Hz while joined.
    poseUploadAccum += FIXED_DT;
    if (mp.status === "joined" && poseUploadAccum >= 1 / 12) {
      poseUploadAccum = 0;
      mp.sendPose(current, world.bounds, poseActivity());
    }
    remotes.ingest(mp.peers.values(), world.bounds, performance.now());
  });

  // Resume and every other way out of Settings: the game has the keys again at once, not after a click on the canvas.
  settings.onClosed(() => { refreshFunSettings(); if (title.isPlaying()) giveToGame(false); });
  watchFunStorage();
  onFunSettingsChange(() => touchControls.setFunButtons(currentFunAbilities()));
  // The server applies the Fun Mode speed limits only to peers who say Fun Mode is on (when it advertises `fun`).
  mp.setFun(currentFunSettings().enabled);
  onFunSettingsChange((fun) => mp.setFun(fun.enabled));
  // Settings > Controls: the Fun Mode master switch and one toggle per ability.
  const funMaster = element<HTMLInputElement>("fun-master");
  const funToggles = [...document.querySelectorAll<HTMLInputElement>("[data-fun-ability]")];
  funMaster.addEventListener("change", () => setFunSettings({ ...currentFunSettings(), enabled: funMaster.checked }));
  for (const toggle of funToggles) {
    toggle.addEventListener("change", () => {
      const fun = currentFunSettings();
      setFunSettings({ ...fun, abilities: { ...fun.abilities, [toggle.dataset.funAbility as FunAbilityId]: toggle.checked } });
    });
  }
  onFunSettingsChange((fun) => {
    funMaster.checked = fun.enabled;
    for (const toggle of funToggles) {
      const id = toggle.dataset.funAbility as FunAbilityId;
      toggle.checked = fun.abilities[id];
      toggle.disabled = !fun.enabled;
    }
    refreshFunBindings();
  });
  element("settings-resume").addEventListener("click", () => { if (title.isPlaying()) giveToGame(); });
  // The title link only enters the campus: the tour stays off until the top Tour button (or the quick menu) turns it on.
  title.onTourLink(() => {
    tourToggle.classList.add("tour-nudge");
    window.setTimeout(() => tourToggle.classList.remove("tour-nudge"), 4000);
  });
  title.onStart(() => {
    analytics.track("load_finished", { duration_ms: Math.round(performance.now() - loadStartedAt) });
    analytics.track("spawn_chosen", { x: Math.round(sessionSpawn.x), z: Math.round(sessionSpawn.z) });
    analytics.enterPlay();
    giveToGame();
    hud.hidden = false;
    element("terrain-notice").hidden = !manifest.terrainSynthetic;
    avatar.visible = true;
    bikeMesh.visible = true;
    syncBikeMesh(bikeMesh, bike);
    syncAmbient();
    steamView.sync(steam);
    ambientAudio.unlock();
    touchControls.start();
    chat.setTouchChatVisible(window.matchMedia("(pointer: coarse)").matches);
    chat.setFeedVisible(true);
    syncPresence();
    if (display.reducedMotion) {
      transitionT = null;
    } else {
      transitionFrom.eye = { ...eye };
      transitionFrom.target = { ...titleTarget };
      transitionT = 0;
    }
  });

  let avatarHidden = false;
  /** For the first-person hand: where the feet were last frame, and how far the ski poles have strode. */
  const walkedFrom = { x: 0, z: 0 };
  let poleStride = 0;
  let handHidden = false;
  element("settings-main-menu").addEventListener("click", () => {
    analytics.leavePlay();
    analytics.setInMenu(true);
    // A shared link's environment was for that visit only: the menu shows what is saved.
    gameHud.restoreSaved();
    settings.hide();
    photo.close();
    hud.hidden = true;
    touchControls.stop();
    const audioSettings = ambientAudio.settings();
    ambientAudio.dispose();
    ambientAudio = createAmbientAudio();
    ambientAudio.setSettings(audioSettings);
    input.clearHeld();
    draggingCanvas = false;
    jumpQueued = false;
    hopQueued = false;
    transitionT = null;

    current = createPlayer(collision, sessionSpawn.x, sessionSpawn.z, sessionSpawn.facing);
    previous = current;
    bike = createBike(collision, sessionSpawn.x + 2.5, sessionSpawn.z + 1.5, sessionSpawn.facing);
    previousBike = bike;
    takenSlot = null;
    dash = createDashState();
    activities.reset();
    tennis.reset();
    emotes.reset();
    activityView.root.visible = false;
    dashRecorded = false;
    dashView.sync(dash, (x, z) => collision.terrainHeight(x, z));
    gameHud.setDash("");
    orbit.reset(sessionSpawn.facing);
    rideCamera = createRideCamera();
    camera.fov = EXPLORE.fov;
    camera.updateProjectionMatrix();
    character.step(current, FIXED_DT);
    avatarHidden = false;
    avatar.visible = false;
    bikeMesh.visible = false;
    mp.disconnect();
    remotes.clear();
    peerAvatars.sync([], false);
    refreshOnlineStatus();
    wayfinding.clear();
    wayfinding.close();
    tour.deactivate();
    whereIs.stop();
    title.returnToMenu();
  });
  let framesRun = 0;
  window.__sim = {
    hideAvatar: (hidden) => {
      avatarHidden = hidden;
    },
    hideHand: (hidden) => {
      handHidden = hidden;
    },
    place: (x, z, cameraYaw) => {
      const next = teleportPlayer(current, x, z, collision, playBounds);
      if (next === current) return false;
    // A bike teleported away from stays where it was, upright and still.
    if (current.mounted) bike = previousBike = parkBike(bike);
      activities.reset();
    tennis.reset();
    emotes.reset();
      current = next;
      previous = next;
      orbit.yaw = cameraYaw;
      mp.sendTeleport();
      return true;
    },
    lookFrom: (next) => {
      if (pose) pose = next;
    },
    flushAnalytics: () => analytics.flush(),
    setAnalyticsConsent: (allowed) => {
      analytics.setConsent(allowed ? "allowed" : "denied");
      analyticsConsentInput.checked = allowed;
    },
    snapshot: () => {
      const prefs = gameHud.preferences();
      return {
        position: { ...current.position },
        cameraEye: { ...eye },
        cameraInsideBuilding: collision.solidAt(eye.x, eye.y, eye.z),
        mode: current.mode,
        mounted: current.mounted,
        rideAvailable: current.rideAvailable,
        bike: { x: bike.position.x, y: bike.position.y, z: bike.position.z },
        dash: {
          phase: dash.phase,
          elapsed: dash.elapsed,
          captured: dash.captured.length,
          total: dashPoints.length,
        },
        cameraPreset: orbit.preset().id,
        firstPerson: orbit.firstPerson,
        drawCalls: renderer.info.render.calls,
        frames: framesRun,
        triangles: renderer.info.render.triangles,
        rendererMemory: {
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
        },
        stages: stageDurations(),
        programs: renderer.info.programs?.length ?? 0,
        chunks: chunkCounts(),
        releasedBytes: released.reduce((sum, item) => sum + item.freedBytes(), 0),
        world: {
          built: world_build.isDone(),
          ring: world_build.builtRing(),
          safeRadius: Number.isFinite(world_build.safeRadius()) ? world_build.safeRadius() : null,
        },
        time: prefs.time,
        weather: prefs.weather,
        season: prefs.season,
        avatar: character.snapshot(),
        viewmodel: { visible: viewmodelInput.visible, item: viewmodelInput.state.item, hand: viewmodelInput.state.hand, pack: viewmodelInput.state.pack, swing: viewmodelInput.state.swing },
        activity: {
          sled: activities.sledState(),
          snow: activities.snowState(),
          ski: activities.skiState(),
        },
        tennis: tennis.snapshot(),
        winterFun: {
          snowmen: snowmen.snowmen().length,
          melt: snowmen.meltFactor(),
          rolling: snowmen.rolling(),
          tourVisited: tour.progressNow().visited.length,
          tourOpen: tour.isOpen(),
        },
        emote: emotes.kind(),
        photo: photo.isOpen(),
        imprints: imprintStoreOf(scene).items.length,
        fight: {
          on: fight.isOn(),
          aimPitch: orbit.pitch,
          hp: fight.hud().hp,
          snowedUnder: fight.snowedUnder(),
          grace: fight.hud().grace,
          hits: fight.rules.score.hits,
          snowedCount: fight.rules.score.snowedUnder,
          bestStreak: fight.rules.score.bestStreak,
          events: fight.rules.log.events.map((e) => e.type),
          opponents: fight.fighters().map((o) => ({ x: o.x, z: o.z, mode: o.mode, hp: o.fighter.hp, snow: o.snow })),
        },
      };
    },
  };

  let last = performance.now();
  let firstFrame = true;
  let renderCarry = 0;
  // Time since the last drawn frame. Under a frame cap, animation frames pass without drawing, and
  // what animates or counts frames must see all of that time.
  let sinceDrawn = 0;
  let fpsFrames = 0;
  let fpsElapsed = 0;
  // A small note while the far part of the campus is still being made; gone when it is (EN/FR in the locale).
  const worldLoading = element("world-loading");
  let worldLoadingShown = false;
  const frame = (now: number): void => {
    // The canvas keeps its last picture when nothing is drawn. Redrawing a still scene while it
    // loads would only slow the loading, a great deal on a software GPU.
    if (!ready && stillDrawn) {
      last = now;
      return;
    }
    stillDrawn = true;
    framesRun++;
    const seconds = Math.max(0, (now - last) / 1000);
    last = now;
    const interval = frameInterval(
      effectiveFrameCap(display.frameCap, isPageThrottled(document.hidden, document.hasFocus())),
    );
    let shouldRender = true;
    if (interval > 0) {
      renderCarry += seconds;
      shouldRender = renderCarry >= interval;
      if (shouldRender) renderCarry %= interval;
    }
    sinceDrawn += seconds;
    const drawnSeconds = sinceDrawn;
    if (shouldRender || firstFrame || pose) sinceDrawn = 0;

    if (pose) {
      // Review screenshots: hold a fixed camera with no player, title or HUD.
      title.hide();
      const place = (p: Pose["eye"]): [number, number, number] => [p.x, collision.terrainHeight(p.x, p.z) + p.height, p.z];
      camera.position.set(...place(pose.eye));
      camera.lookAt(...place(pose.target));
      const [x, y, z] = place(pose.target);
      look.update(seconds, { x, y, z });
      renderFrame();
      // A review pose is the whole campus: it is ready when the last ring is.
      if (ready && firstFrame && world_build.isDone()) {
        firstFrame = false;
        endFirstFrame();
        // The loading cover (#boot) leaves with Play's gate; a pose has no Play, but must not stay under it.
        title.setCollisionReady(true);
        title.setContentReady(true);
        document.body.dataset.poseReady = "true";
      }
      return;
    }

    if (!title.isPlaying()) {
      const view = title.advance(firstFrame ? 0 : seconds, display.reducedMotion);
      Object.assign(eye, view.eye);
      Object.assign(titleTarget, view.target);
      if (shouldRender || firstFrame) {
        camera.position.set(view.eye.x, view.eye.y, view.eye.z);
        camera.lookAt(view.target.x, view.target.y, view.target.z);
        avatar.visible = false;
        look.update(drawnSeconds, view.target);
        renderFrame();
      }
      if (ready && firstFrame) {
        firstFrame = false;
        endFirstFrame();
        title.setContentReady(true);
        // A props failure stays readable beside Play; the campus is walkable without them.
        if (propsError) locale.setText(detail, "propsError", propsError.message);
        else detail.hidden = true;
      }
      return;
    }

    const buildingRest = !world_build.isDone();
    if (buildingRest) pacing.budgetMs = world_build.needsHurry(current.position) ? HURRY_MS : BACKGROUND_MS;
    if (buildingRest !== worldLoadingShown) {
      worldLoadingShown = buildingRest;
      worldLoading.hidden = !buildingRest;
    }
    const alpha = stepper.advance(seconds);
    if (transitionT !== null) {
      transitionT = Math.min(TITLE_TRANSITION_SECONDS, transitionT + seconds);
      if (transitionT >= TITLE_TRANSITION_SECONDS) transitionT = null;
    }
    const motion = current.mounted && !panelOpen() ? current.ride : undefined;
    ambientAudio.ride(motion && !motion.airborne
      ? {
          speed: motion.speed,
          coasting: !motion.pedaling && motion.speed > 0,
          braking: motion.braking,
          snow: environmentOf(scene).snowCover > 0,
        }
      : null);
    if (!shouldRender) return;
    const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
    const feet = {
      x: mix(previous.position.x, current.position.x, alpha),
      y: mix(previous.position.y, current.position.y, alpha),
      z: mix(previous.position.z, current.position.z, alpha),
    };
    analytics.tick();
    if (analytics.isActivePlay()) {
      const moved = Math.hypot(current.position.x - previous.position.x, current.position.z - previous.position.z);
      if (moved > 0.05) analytics.noteRealAction(current.mounted ? "bike" : "walk");
      const sample = campusSampler.maybeSample(feet.x, feet.z, current.mounted ? "bike" : "foot");
      if (sample) analytics.track("campus_sample", sample);
    }
    // A ridden bike and its rider are drawn at the same in-between position and tilt.
    const blended = blendBike(previousBike, bike, alpha);
    const drawnBike = current.mounted ? { ...blended, position: feet } : blended;
    character.update(feet, tennis.drawnFacing(activities.drawnFacing(current.facing)), alpha,
      current.mounted ? { pitch: drawnBike.pitch, roll: drawnBike.roll, ...BIKE_SEAT } : activities.seat());
    syncBikeMesh(bikeMesh, drawnBike);
    racks?.sync(takenSlot, camera.position);
    const remoteViews = remotes.views(feet, performance.now(), online.hidePlayers);
    peerAvatars.sync(remoteViews, !online.hidePlayers, drawnSeconds);
    remoteBalls.step(collision, world.bounds, drawnSeconds);
    chat.setSelf(mp.selfId);
    while (mp.inbox.length) {
      const message = mp.inbox.shift()!;
      if (message.t === "say" || message.t === "g") {
        chat.receive(message.t === "say" ? "nearby" : "campus", message.name, message.text, message.from);
      }
      else if (message.t === "throw") {
        const sender = mp.peers.get(message.from);
        const muted = sender ? social.isMuted(sender.publicId) : false;
        if (shouldDrawThrow({ hidePlayers: online.hidePlayers, serverThrow: mp.match !== null && !fightMuted, senderKnown: sender !== undefined, senderMuted: muted })) {
          remoteBalls.spawn(message, collision);
        }
      }
      else if (message.t === "fightask") {
        // A player you muted cannot invite you: the card never shows (the server only knows blocks, mutes are local).
        const sender = mp.peers.get(message.from);
        if (!(sender && social.isMuted(sender.publicId)) && !fightMuted) onlinePanel.showInvite(message.from, message.name);
      }
      else if (message.t === "fightnote") {
        // The sender gave up, left or became unavailable, or the invite timed out: the card must not stay.
        if (message.code === "timeout" || message.code === "unavailable") onlinePanel.clearInvite();
        onlinePanel.note(noteText(message.code, locale.lang()));
      }
      else if (message.t === "fightstart") {
        const arena = arenaById(message.arena);
        onlinePanel.clearInvite();
        fight.enterMatch();
        remoteBalls.clear();
        if (arena) {
          arenaView.show(arena, groundAt);
          collision.setTemporaryPosts(arenaView.posts(arena, groundAt));
        }
        placeAt(message.x, message.z, message.yaw);
      }
      else if (message.t === "fightend") {
        fight.leaveMatch();
        remoteBalls.clear();
        arenaView.show(null, groundAt);
        collision.setTemporaryPosts([]);
        onlinePanel.note(onlineStrings.back[locale.lang()]);
      }
      else if (message.t === "hit") {
        if (message.target === mp.selfId) fight.serverHit(String(message.by), message.dmg, message.hp, message.from);
        else if (message.by === mp.selfId) fight.serverLanded(String(message.target), message.dmg, message.from, message.hp);
      }
      else if (message.t === "knockout") {
        if (message.target === mp.selfId) fight.serverKnockout(String(message.by));
      }
      else if (message.t === "respawn") {
        if (message.target === mp.selfId) {
          fight.serverRespawn(message.x, message.z);
          placeAt(message.x, message.z, null);
        }
      }
      else if (message.t === "tagask") gameHud.setPrompt(`${message.name} · Tag?`);
      else if (message.t === "tagover") gameHud.setDash(message.results.map((r) => r.name).join(" · "));
    }
    // The connection dropped inside a match: free roam, the mounds go.
    if (fight.inMatch() && mp.match === null) {
      fight.leaveMatch();
      remoteBalls.clear();
      arenaView.show(null, groundAt);
      collision.setTemporaryPosts([]);
    }
    onlinePanel.sync({
      available: mp.status === "joined" && mp.has(CAPS.match),
      inMatch: mp.match !== null,
      team: mp.match?.team ?? null,
      members: mp.match?.members.size ?? 0,
      muted: fightMuted,
      language: locale.lang(),
    });
    // Turning online features on sends one health check; the player's position goes out only once signed in.
    if (social.serverUrl() && social.sessionToken() && performance.now() > notesRefreshAt) {
      notesRefreshAt = performance.now() + 5000;
      void fetchNotes(social.serverUrl(), feet).then((notes) => {
        noteMarkers = notes;
      });
    }
    notesView.sync(noteMarkers, feet);
    dashView.sync(dash, (x, z) => collision.terrainHeight(x, z));
    syncAmbient();
    steamView.sync(steam);
    const featurePrompt = emotes.prompt() ?? registry.prompt();
    if (featurePrompt !== null) gameHud.setPrompt(featurePrompt);
    else if (snowHintVisible()) gameHud.setPrompt(locale.t(touchUi() ? "snowHintTouch" : "snowHint"));
    else gameHud.setPrompt("");
    bikeHud.update(current.ride?.speed ?? null, document.body.classList.contains("touch-hud"));
    touchControls.setRiding(current.mounted);
    if (dash.phase === "running") {
      const nearest = nearestOpenCheckpoint(dash, dashPoints, feet.x, feet.z);
      const near = nearest ? ` · ${nearest.point.name} ${nearest.distance.toFixed(0)} m` : "";
      // The chip stays slim: the abandon hint shows only while H is held .
      const abandon = dash.abandonHold > 0
        ? `${locale.t("dashAbandoning")} ${locale.timer(dash.abandonHold)}/${locale.timer(DASH_ABANDON_HOLD)}`
        : "";
      const dashLabel = dash.mode === "fun" ? locale.t("dashNameFun") : locale.t("dashName");
      gameHud.setDash(`${dashLabel} ${locale.timer(dash.elapsed)} s · ${dash.captured.length}/${dashPoints.length}${near}${abandon ? ` · ${abandon}` : ""}`);
    } else if (dash.phase === "finished") {
      // FEAT-402.1: local boards stay partitioned by DashMode (online Fun board needs server).
      const history = loadDashHistory().filter((e) => e.mode === dash.mode);
      const best = history.reduce((min, e) => Math.min(min, e.timeSeconds), Number.POSITIVE_INFINITY);
      const time = locale.timer(dash.resultTime ?? dash.elapsed);
      const bestText = Number.isFinite(best) ? ` · ${locale.t("dashBest")} ${locale.timer(best)} s (${history.length})` : "";
      const finished = dash.mode === "fun" ? locale.t("dashFinishedFun") : locale.t("dashFinished");
      gameHud.setDash(`${finished} · ${time} s${bestText}${touchUi() ? "" : ` · ${locale.t("dashAgain")}`}`);
      if (social.serverUrl() && dash.mode === "regular") {
        void fetchHopBoard(social.serverUrl(), "regular").then((entries) => {
          const online = formatHopBoard(entries);
          if (online) gameHud.setDash(`${finished} · ${time} s${bestText} · ${online}`);
        });
      }
    } else if (dash.phase === "abandoned") {
      gameHud.setDash(touchUi() ? locale.t("dashAbandoned") : `${locale.t("dashAbandoned")} · ${locale.t("dashRetry")}`);
    } else {
      gameHud.setDash("");
    }
    if (!panelOpen()) {
      rideCamera = stepRideCamera(
        rideCamera, orbit, current.ride ? { motion: current.ride, yaw: drawnBike.yaw } : null, display.reducedMotion, seconds,
      );
    }
    camera.fov = photo.active ? photo.fov() : orbit.fov() * rideFovScale(rideCamera);
    camera.updateProjectionMatrix();
    const view = photo.view(feet, camera.aspect) ?? orbit.place(feet, collision, camera.aspect);
    let eyeX = view.eye.x;
    let eyeY = view.eye.y;
    let eyeZ = view.eye.z;
    let targetX = view.target.x;
    let targetY = view.target.y;
    let targetZ = view.target.z;
    if (transitionT !== null) {
      const t = easeInOutCubic(transitionT / TITLE_TRANSITION_SECONDS);
      eyeX = mix(transitionFrom.eye.x, view.eye.x, t);
      eyeY = mix(transitionFrom.eye.y, view.eye.y, t);
      eyeZ = mix(transitionFrom.eye.z, view.eye.z, t);
      targetX = mix(transitionFrom.target.x, view.target.x, t);
      targetY = mix(transitionFrom.target.y, view.target.y, t);
      targetZ = mix(transitionFrom.target.z, view.target.z, t);
    }
    eye.x = eyeX;
    eye.y = eyeY;
    eye.z = eyeZ;
    camera.position.set(eyeX, eyeY, eyeZ);
    camera.lookAt(targetX, targetY, targetZ);
    if (orbit.roll !== 0 && !photo.active) camera.rotateZ(orbit.roll);
    peerAvatars.projectLabels(window.innerWidth, window.innerHeight);
    for (const id of chat.speakerIds()) {
      const local = id === 0 || id === mp.selfId;
      if (local && orbit.firstPerson) {
        chat.place(id, 0, 0, false);
        continue;
      }
      const head = local ? null : peerAvatars.head(id);
      const point = local
        ? { x: feet.x, y: feet.y + 1.85, z: feet.z }
        : head;
      if (!point) {
        chat.place(id, 0, 0, false);
        continue;
      }
      speechPoint.set(point.x, point.y, point.z).project(camera);
      const onScreen = speechPoint.z <= 1;
      chat.place(
        id,
        onScreen ? (speechPoint.x * 0.5 + 0.5) * renderer.domElement.clientWidth : 0,
        onScreen ? (-speechPoint.y * 0.5 + 0.5) * renderer.domElement.clientHeight : 0,
        onScreen,
      );
    }
    notesView.project(window.innerWidth, window.innerHeight);
    // The avatar would fill the screen when the camera is pulled right up to it.
    // In first person the body is hidden (you would see the inside of your own head) but its contact shadow stays.
    avatar.visible = !avatarHidden && (orbit.firstPerson || Math.hypot(eyeX - targetX, eyeY - targetY, eyeZ - targetZ) > 0.9);
    character.showBody(!orbit.firstPerson);
    // The hand of the first-person view (src/render/viewmodel): only where it makes sense, and with the HUD.
    const skiing = activities.skiState();
    const handShown = !handHidden && orbit.firstPerson && title.isPlaying() && transitionT === null && !photo.active && !hud.hidden &&
      !document.body.classList.contains("photo-mode") && !current.mounted && !activities.riding && !flight.active() && !emotes.action();
    viewmodelInput.visible = handShown;
    viewmodelInput.reducedMotion = display.reducedMotion;
    if (handShown) {
      if (skiing) {
        poleStride += seconds * Math.min(skiing.speed, 14) * 0.12;
        fromPoles(poleStride, viewmodelInput.state);
      } else if (tennis.active) fromRacket(tennis.action(), viewmodelInput.state);
      else fromSnowball(activities.snowState(), viewmodelInput.state);
      const moved = seconds > 0 ? Math.hypot(feet.x - walkedFrom.x, feet.z - walkedFrom.z) / seconds : 0;
      // A teleport or a first frame is not a walk.
      viewmodelInput.speed = moved > 30 ? 0 : moved / PLAYER.walkSpeed;
    }
    walkedFrom.x = feet.x;
    walkedFrom.z = feet.z;
    // A small aim dot while a snowball is held or packing (first and third person); not with the HUD hidden.
    const snowHand = activities.snowState().hand;
    const dotShown = snowHand !== "empty" && !skiing && !tennis.active && title.isPlaying() && !hud.hidden && !photo.active &&
      !document.body.classList.contains("hud-hidden") && !document.body.classList.contains("photo-mode");
    if (dotShown === crosshair.hidden) crosshair.hidden = !dotShown;
    // Feet and bike wheels press the grass down (FEAT-204.6).
    const holding = handShown && holdsBall(viewmodelInput.state) ? null : activities.holding();
    const mitts = holding === "both" ? [character.hand("L"), character.hand("R")] : holding ? [character.hand("R")] : [];
    activityView.sync({
      winter: environmentOf(scene).season === "winter",
      player: feet,
      held: mitts.length
        ? {
            x: mitts.reduce((sum, m) => sum + m.x, 0) / mitts.length,
            y: mitts.reduce((sum, m) => sum + m.y, 0) / mitts.length,
            z: mitts.reduce((sum, m) => sum + m.z, 0) / mitts.length,
          }
        : null,
      facing: current.facing,
      sled: activities.sledState(),
      snow: activities.snowState(),
      remoteBalls: remoteBalls.balls,
      remotePuffs: remoteBalls.puffs,
      ski: activities.skiState(),
      skiSpray: activities.skiSpray(),
      skiGear: handShown ? null : character.skiGear(),
      reducedMotion: display.reducedMotion,
      time: now / 1000,
    });
    snowmanView.sync({ snowmen: snowmen.snowmen(), melt: snowmen.meltFactor(), rolling: snowmen.rollSpot() });
    tennisView.sync(tennis.viewFrame(
      tennis.active && !handShown ? character.hand("R") : null,
      tennis.drawnFacing(activities.drawnFacing(current.facing)),
      now / 1000,
      display.reducedMotion,
    ));
    tennisHud.sync();
    fightView.sync({
      opponents: fight.isOn() ? fight.fighters() : [],
      enemy: fight.enemySnow(),
      playerPile: fight.snowedUnder() ? feet : null,
      reducedMotion: display.reducedMotion,
      time: now / 1000,
    });
    fightHud.sync(fight.hud(), locale.lang());
    if (fightBox.checked !== fight.isPreferred()) fightBox.checked = fight.isPreferred();
    emoteButtons.sync();
    look.setTreadSamples(activities.treadSamples() ?? grassTreadUniform(current, current.mounted ? bike : null));
    look.update(drawnSeconds, feet);
    renderFrame();
    photo.afterRender();

    minimap.setPins(activities.pins());
    minimap.update(feet.x, feet.z, current.facing);
    frameFeet.x = feet.x;
    frameFeet.z = feet.z;
    registry.update(drawnSeconds);
    areaBanner.update(feet.x, feet.z, now);
    {
      const [hit] = areasAt(world, feet.x, feet.z);
      const id = hit?.id ?? null;
      if (id && id !== lastAreaId) {
        lastAreaId = id;
        analytics.track("area_entered", { area_id: id, area_kind: hit!.kind });
      } else if (!id) {
        lastAreaId = null;
      }
    }
    overlay.frame(drawnSeconds, {
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }, current, { quality: resolvedQuality, shadowCadence, chunks: chunkCounts() });

    onlinePill.update(onlineLabel(mp.status === "joined", mp.onlineCount(), locale.t("onlinePlayers")));
    if (display.showFps) {
      fpsFrames += 1;
      fpsElapsed += drawnSeconds;
      if (fpsElapsed >= 0.5) {
        fpsHud.textContent = `${Math.round(fpsFrames / fpsElapsed)} ${locale.t("fpsUnit")}`;
        fpsFrames = 0;
        fpsElapsed = 0;
      }
    }
  };
  // The title scene's first frame would otherwise build every shader so far in one blocking draw.
  await look.compile();
  renderer.setAnimationLoop(frame);

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    markContextLoss();
    status.hidden = false;
    locale.setText(status, "contextLost");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    // Three uploads everything again on the next frame, so the dropped arrays must be back first. They
    // are rebuilt in turns (in one go it was a task of 1.3 s), and no frame is drawn until they are.
    restoring = true;
    void sliced((function* () {
      for (const item of released) yield* item.restoreSteps();
    })()).catch((error: unknown) => console.error(error)).finally(() => {
      restoring = false;
    });
    display = saveDisplaySettings({ ...display, quality: "low" });
    qualitySelect.value = "low";
    applyQuality();
    status.hidden = false;
    locale.setText(status, "contextRestored");
    window.setTimeout(() => {
      if (status.dataset.text === "contextRestored") status.hidden = true;
    }, 4000);
  });

  // The title scene is drawing. Decoration follows one layer at a time, so the page stays alive.
  const rest = layers.filter((layer) => !FIRST_LAYERS.has(layer) && !(progressive && (layer === snowbanksLayer || layer === roofSnowLayer)));
  setLoading(PROGRESS.core, "building");
  await nextFrame();
  for (const [i, layer] of rest.entries()) {
    await look.add(layer);
    setLoading(PROGRESS.core + ((i + 1) / rest.length) * (PROGRESS.layers - PROGRESS.core), "building");
    await paintIfDue();
  }
  forgetLandmarks(world);
  const endChunks = startStage("chunks");
  // The rings split what they make as they make it; ring 0's cells are what the warm-up leaves out below.
  const splits = progressive ? splitsSeen.slice() : await sliced(chunkSteps(scene, cellFromQuery(query.get("cell"))));
  if (!progressive) adoptSplits(splits);
  endChunks();
  setLoading(PROGRESS.shaders, "loadingShaders");
  await nextFrame();
  const endWarmUp = startStage("warm-up");
  await warmUp({
    scene,
    compile: () => look.compile(),
    initTexture: (texture) => renderer.initTexture(texture),
    leaveOut: new Set(splits.flatMap((split) => split.chunks.slice(1).map((chunk) => chunk.mesh))),
    draw: () => {
      renderer.shadowMap.needsUpdate = true;
      drawFrame(look, post, renderer.info);
    },
    progress: (done, total) => setLoading(PROGRESS.shaders + (0.99 - PROGRESS.shaders) * (done / total), "loadingShaders"),
    // Forced in group by group; the real view goes back over each before the browser paints.
    after: () => {
      renderer.shadowMap.needsUpdate = true;
      drawFrame(look, post, renderer.info);
    },
  });
  endWarmUp();
  ready = true;
  if (!rings) world_build.markBuilt(RING_COUNT - 1);
  // The real view over the warm-up frame, in the same task and whatever the frame cap says.
  renderCarry = 1;
  frame(performance.now());
  if (rings) {
    // The other rings, between frames: a few milliseconds of work after each, and more when the player nears the edge.
    const loader = rings;
    paceByFrame(BACKGROUND_MS);
    void (async () => {
      try {
        for (let ring = 1; ring < RING_COUNT; ring++) await loader.buildRing(ring);
      } catch (error) {
        // A ring that fails leaves the campus without its far part, and the player free to go on in what is there.
        console.error(error);
        world_build.markBuilt(RING_COUNT - 1);
      } finally {
        paceByTurn();
        landmarks?.geometry.dispose();
      }
    })();
  }
}

start().catch((error: unknown) => {
  console.error(error);
  const status = element("status");
  const title = document.getElementById("title");
  if (title) title.hidden = true;
  status.hidden = false;
  status.setAttribute("role", "alert");
  status.setAttribute("aria-live", "assertive");
  locale.setText(status, "startError", error instanceof Error ? error.message : String(error));
});
