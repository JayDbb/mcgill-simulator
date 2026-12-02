/**
 * Free flight as a registered feature (FEAT-223): the key (5 by default, remappable), the quick menu entry and
 * a touch button start it; the same key glides down and lands; Escape or a second press of the key sets the
 * walker down at the nearest safe spot at once. main.ts keeps the walker; this owns the flight state, the
 * HUD (altitude and speed, the edge-of-the-map cue, subtle speed lines), the wind, the camera extras and the
 * avatar's flying pose, and hands back a `PlayerState` every fixed step like the sled and the bike do.
 */
import type { Bounds } from "../core/coords.ts";
import { EXPLORE_PITCH, type OrbitCamera } from "../camera/orbit.ts";
import { flightViewTarget, STEADY, stepFlightView, type FlightView } from "../camera/flightCamera.ts";
import type { AmbientAudio } from "../audio/ambient.ts";
import type { Bilingual, Feature, FeatureContext, Language } from "../features/registry.ts";
import { keyLabel } from "../features/menuModel.ts";
import type { FlightAction } from "../render/character/flightPose.ts";
import { createPlayer, type PlayerState } from "./controller.ts";
import {
  createFlight, FLIGHT, safeLanding, stepFlight, touchdown, type FlightCollision, type FlightIntent, type FlightState,
} from "./flight.ts";
import type { Input } from "./input.ts";
import "./flight.css";

export interface FlightHost {
  collision: FlightCollision;
  bounds: Bounds;
  orbit: OrbitCamera;
  input: Input;
  /** The walker as the game holds it. */
  player(): PlayerState;
  /** Sets the walker down (and the previous state with it, so nothing blends across the jump). */
  land(next: PlayerState): void;
  context(): FeatureContext;
  audio(): AmbientAudio;
  reducedMotion(): boolean;
  language(): Language;
  /** The HUD layer and the touch controls' root. */
  hud: HTMLElement;
  touchRoot: HTMLElement;
}

export interface FlightFeature extends Feature {
  /** One fixed step: the walker as the flight leaves it, or null when not flying. */
  step(current: PlayerState, dt: number): PlayerState | null;
  /** The flying pose for the avatar this step, or undefined on foot. */
  avatar(): FlightAction | undefined;
  active(): boolean;
}

const TEXT = {
  land: { en: "Land", fr: "Atterrir" },
  fly: { en: "Fly", fr: "Voler" },
  stop: { en: "Esc Stop", fr: "Échap Arrêter" },
  edge: { en: "Edge of the map: turn back", fr: "Bord de la carte : faites demi-tour" },
  altitude: { en: "Altitude", fr: "Altitude" },
  speed: { en: "Speed", fr: "Vitesse" },
  dive: { en: "Dive", fr: "Piquer" },
  boost: { en: "Boost", fr: "Élan" },
  diveLabel: { en: "Descend", fr: "Descendre" },
  boostLabel: { en: "Speed up", fr: "Accélérer" },
} satisfies Record<string, Bilingual>;

/** The HUD readout, in the player's language: "Altitude 123 m · Speed 28 m/s". Pure, so it is unit tested. */
export function flightReadout(altitude: number, speed: number, language: Language): string {
  return `${TEXT.altitude[language]} ${Math.round(altitude)} m · ${TEXT.speed[language]} ${Math.round(speed)} m/s`;
}

/** How visible the speed lines are, 0..1: none under 22 m/s, subtle at top speed, and none with reduced motion. */
export function speedLineOpacity(speed: number, reducedMotion: boolean): number {
  if (reducedMotion) return 0;
  return Math.max(0, Math.min(1, (speed - 22) / 18)) * 0.5;
}

declare global {
  interface Window {
    /** Browser tests: reads the flight, and moves it as a fast climb would. Not used by the game. */
    __flight?: {
      state(): FlightState | null;
      /** Puts the craft this many metres above the terrain where it is, in cruise. */
      setAltitude(metres: number): void;
      /** Turns the camera. */
      look(yaw: number, pitch: number): void;
    };
  }
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, id: string, className = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.id = id;
  if (className) el.className = className;
  return el;
}

export function flightFeature(host: FlightHost): FlightFeature {
  let flight: FlightState | null = null;
  /** The key pressed once: glide down to the ground. */
  let gliding = false;
  /** Where the last step left the walker: another position means a teleport, which ends the flight. */
  let lastOut: { x: number; y: number; z: number } | null = null;
  let weight = 0;
  let clock = 0;
  let view: FlightView = STEADY;
  let readoutAt = -Infinity;
  /** A test moved the craft itself: the next step is not a teleport. */
  let moved = false;

  const readout = element("div", "flight-hud", "panel");
  readout.hidden = true;
  const altitude = element("span", "flight-altitude");
  const edge = element("div", "flight-edge", "panel");
  edge.hidden = true;
  edge.setAttribute("role", "status");
  edge.setAttribute("aria-live", "polite");
  const lines = element("div", "flight-lines");
  lines.setAttribute("aria-hidden", "true");
  lines.hidden = true;
  const shade = element("div", "flight-shade");
  shade.setAttribute("aria-hidden", "true");
  shade.hidden = true;
  readout.append(altitude);
  host.hud.append(edge, lines, shade);
  // The readout is a line of the transient band, so it never covers another panel.
  const band = host.hud.querySelector<HTMLElement>("#toast-stack");
  if (band) band.append(readout);
  else host.hud.append(readout);

  // Touch: Jump (already there) climbs; these two hold dive and boost while flying.
  const touchButtons: HTMLButtonElement[] = [];
  const holdButton = (className: string, label: Bilingual, name: Bilingual, action: "chargeJump" | "sprint"): void => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `touch-btn ${className}`;
    button.hidden = true;
    button.dataset.en = label.en;
    button.dataset.fr = label.fr;
    button.dataset.nameEn = name.en;
    button.dataset.nameFr = name.fr;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      host.input.setVirtualDown(action, true);
    });
    const up = (): void => host.input.setVirtualDown(action, false);
    button.addEventListener("pointerup", up);
    button.addEventListener("pointercancel", up);
    button.addEventListener("pointerleave", up);
    button.dataset.dockPinned = "1";
    host.touchRoot.append(button);
    touchButtons.push(button);
  };
  holdButton("touch-fly-dive", TEXT.dive, TEXT.diveLabel, "chargeJump");
  holdButton("touch-fly-boost", TEXT.boost, TEXT.boostLabel, "sprint");

  const key = (): string => keyLabel(host.input.getBindings().fly[0]) ?? "X";

  const reset = (): void => {
    flight = null;
    gliding = false;
    lastOut = null;
    host.input.setVirtualDown("chargeJump", false);
    host.input.setVirtualDown("sprint", false);
  };

  /** The walker as the flight leaves it: the centre of the body is the position, the nose is the facing. */
  const walkerOf = (current: PlayerState, state: FlightState): PlayerState => ({
    ...current,
    position: { ...state.position },
    verticalSpeed: state.climb,
    mode: "air",
    facing: state.heading,
    anim: "fall",
    rideAvailable: false,
    mounted: false,
    ride: undefined,
    airJumps: 0,
    swingAnchor: undefined,
    rollTime: 0,
  });

  /** Sets the walker down at once, on the ground or a roof under the craft or at the nearest walkable spot. */
  const setDown = (): void => {
    const state = flight;
    const here = host.player();
    reset();
    if (!state) return;
    const spot = safeLanding(host.collision, host.bounds, here, state.position, state.heading);
    // Nothing found at all: the ground under the craft, as a last resort, so control always returns.
    const next = spot === here ? createPlayer(host.collision, state.position.x, state.position.z, state.heading) : spot;
    host.land({ ...next, facing: state.heading });
  };

  const intentOf = (): FlightIntent => ({
    forward: host.input.axis("forward", "back"),
    right: host.input.axis("right", "left"),
    sprint: host.input.isDown("sprint"),
    climb: host.input.isDown("jump"),
    descend: host.input.isDown("chargeJump"),
    cameraYaw: host.orbit.yaw,
    look: Math.max(-1, Math.min(1, -(host.orbit.pitch - EXPLORE_PITCH) / 0.6)),
    land: gliding,
  });

  const start = (): void => {
    if (flight) return;
    const player = host.player();
    if (player.mounted || host.context().onFoot === false) return;
    flight = createFlight(host.collision, player.position, host.orbit.yaw);
    gliding = false;
    lastOut = { ...flight.position };
    host.input.clearHeld();
  };

  /** The key while flying: glide down; low down or pressed again, set down at once. */
  const press = (): void => {
    if (!flight) {
      start();
      return;
    }
    if (gliding || flight.altitude < 4) setDown();
    else gliding = true;
  };

  host.input.onPress("fly", () => {
    const ctx = host.context();
    if (!ctx.playing) return;
    if (flight || ctx.onFoot) press();
  });
  // Escape always sets the walker down, wherever focus is; Settings still opens as it always does.
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Escape" || !flight || !host.context().playing) return;
    setDown();
  }, true);

  const feature: FlightFeature = {
    id: "fly",
    title: { en: "Fly", fr: "Voler" },
    action: "fly",
    bar: { icon: "fly", hint: { en: "Get off the bike first", fr: "Descends du vélo d'abord" } },
    where: { onFoot: true },
    touch: {
      get label(): Bilingual {
        return flight ? TEXT.land : TEXT.fly;
      },
    },
    isActive: () => flight !== null,
    active: () => flight !== null,
    prompt() {
      if (!flight) return null;
      if (flight.edge > 0.45) return TEXT.edge;
      const language = host.language();
      return `${key()} ${TEXT.land[language]} · ${TEXT.stop[language]}`;
    },
    start,
    stop: setDown,
    press,
    step(current, dt) {
      if (!flight) return null;
      if (moved) {
        moved = false;
      } else if (lastOut && (Math.hypot(current.position.x - lastOut.x, current.position.z - lastOut.z) > 3 || Math.abs(current.position.y - lastOut.y) > 6)) {
        // The map moved the walker: a teleport ends the flight where it put them.
        reset();
        return null;
      }
      clock += dt;
      const next = stepFlight(flight, intentOf(), host.collision, host.bounds, dt);
      if (next.landed) {
        const walker = touchdown(next, host.collision, current);
        if (walker) {
          reset();
          return { ...walker, anim: "land" };
        }
      }
      flight = next.landed ? { ...next, landed: false, phase: "cruise" } : next;
      if (flight.phase === "landing" && flight.phaseTime > FLIGHT.landingSeconds) {
        // The glide did not find a place to touch down: set down at the nearest safe spot.
        const spot = safeLanding(host.collision, host.bounds, current, flight.position, flight.heading);
        reset();
        return spot === current ? null : spot;
      }
      const out = walkerOf(current, flight);
      lastOut = { ...out.position };
      return out;
    },
    avatar() {
      if (!flight) {
        weight = 0;
        return undefined;
      }
      // About an eighth of a second to go from standing to lying flat.
      weight = Math.min(1, weight + 1 / 8);
      return { weight, pitch: flight.pitch, bank: flight.bank, time: clock, speed: flight.speed, still: host.reducedMotion() };
    },
    update(dt, ctx) {
      if (flight && !ctx.inGame) reset();
      const live = flight !== null;
      const showing = live && ctx.inGame;
      // Camera extras: eased toward the flight's speed and bank, back to steady on foot or under a panel.
      const target = flightViewTarget(showing && ctx.playing ? flight!.speed : null, flight?.bank ?? 0, host.reducedMotion());
      view = stepFlightView(view, target, dt);
      host.orbit.extraZoom = view.zoom;
      host.orbit.fovScale = view.fov;
      host.orbit.roll = view.roll;
      host.audio().fly(showing && ctx.playing ? { speed: flight!.speed } : null);
      readout.hidden = !showing;
      const edgeNear = showing && flight!.edge > 0.45;
      edge.hidden = !edgeNear;
      shade.hidden = !(showing && flight!.edge > 0.1);
      lines.hidden = !showing;
      for (const button of touchButtons) {
        button.hidden = !showing || !!host.touchRoot.closest("[hidden]");
        const language = host.language();
        const text = language === "fr" ? button.dataset.fr! : button.dataset.en!;
        if (button.textContent !== text) button.textContent = text;
        button.setAttribute("aria-label", language === "fr" ? button.dataset.nameFr! : button.dataset.nameEn!);
      }
      if (!showing) return;
      const language = host.language();
      if (ctx.now - readoutAt > 200) {
        readoutAt = ctx.now;
        const text = flightReadout(flight!.altitude, flight!.speed, language);
        if (altitude.textContent !== text) altitude.textContent = text;
        readout.dataset.altitude = String(Math.round(flight!.altitude));
        const edgeText = TEXT.edge[language];
        if (edge.textContent !== edgeText) edge.textContent = edgeText;
      }
      lines.style.opacity = String(speedLineOpacity(flight!.speed, host.reducedMotion()));
      shade.style.opacity = String(Math.min(0.6, flight!.edge * 0.8));
    },
  };

  window.__flight = {
    state: () => (flight ? { ...flight, position: { ...flight.position } } : null),
    setAltitude(metres) {
      if (!flight) return;
      const ground = host.collision.terrainHeight(flight.position.x, flight.position.z);
      flight = { ...flight, phase: "cruise", position: { ...flight.position, y: ground + metres }, altitude: metres, speed: Math.max(flight.speed, FLIGHT.cruiseSpeed), pitch: 0 };
      lastOut = { ...flight.position };
      moved = true;
    },
    look(yaw, pitch) {
      host.orbit.yaw = yaw;
      host.orbit.pitch = pitch;
    },
  };
  return feature;
}
