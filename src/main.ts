import * as THREE from "three";
import { EXPLORE, OrbitCamera } from "./camera/orbit.ts";
import {
  effectiveSensitivity,
  loadSensitivityMultiplier,
  saveSensitivityMultiplier,
} from "./camera/sensitivity.ts";
import { FIXED_DT, FixedStepper } from "./core/fixedStep.ts";
import { stageDurations, startStage } from "./core/perf.ts";
import { loadWorld } from "./pack/load.ts";
import { createPlayer, PLAYER, stepPlayer, type PlayerState } from "./player/controller.ts";
import { Input } from "./player/input.ts";
import { Locale } from "./ui/locale.ts";
import { Minimap } from "./ui/minimap.ts";
import { DebugOverlay } from "./ui/overlay.ts";
import { TitleScreen, collisionPlayReady } from "./ui/title.ts";
import "./ui/style.css";
import { FootprintCollision } from "./world/collision.ts";
import { buildScene } from "./world/scene.ts";

/** Lower Field, facing the Arts Building. */
const SPAWN = { x: 0, z: 0, facing: Math.atan2(-166, 163) };

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}

const locale = new Locale(element<HTMLSelectElement>("language"));

/** Read-only state for browser tests and debugging. */
export interface SimSnapshot {
  position: { x: number; y: number; z: number };
  cameraEye: { x: number; y: number; z: number };
  cameraInsideBuilding: boolean;
  mode: string;
  drawCalls: number;
  triangles: number;
  stages: Record<string, number>;
}

declare global {
  interface Window {
    __sim?: { snapshot(): SimSnapshot };
  }
}

async function start(): Promise<void> {
  const endFirstFrame = startStage("first-frame");
  const status = element("status");
  const canvas = element<HTMLCanvasElement>("view");
  const title = new TitleScreen(element("title"), (key) => {
    locale.setText(element("title-caption"), key);
  });
  title.show();
  title.setProgress(0.08, true);
  status.hidden = true;

  const { world, manifest } = await loadWorld();
  title.setProgress(0.55, true);
  // Let the progress bar paint before the main thread is busy.
  await new Promise((resolve) => setTimeout(resolve, 0));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const scene = buildScene(world, renderer.capabilities.getMaxAnisotropy());
  title.setProgress(0.85, true);
  const camera = new THREE.PerspectiveCamera(EXPLORE.fov, 1, EXPLORE.near, 2000);
  const resize = (): void => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", resize);
  resize();

  const avatar = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(PLAYER.radius, PLAYER.height - PLAYER.radius * 2),
    new THREE.MeshLambertMaterial({ color: "#ed1b2f" }),
  );
  body.position.y = PLAYER.height / 2;
  // A nose, so the facing direction is visible.
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.2), new THREE.MeshLambertMaterial({ color: "#fff" }));
  nose.position.set(0, PLAYER.height - 0.35, -PLAYER.radius);
  avatar.add(body, nose);
  avatar.visible = false;
  scene.add(avatar);

  const collision = new FootprintCollision(world);
  title.setCollisionReady(collisionPlayReady(collision, SPAWN.x, SPAWN.z));
  const input = new Input(window);
  const orbit = new OrbitCamera(SPAWN.facing);
  const minimap = new Minimap(element<HTMLCanvasElement>("minimap"), world);
  const overlay = new DebugOverlay(element("debug"));
  input.onPress("toggleDebug", () => {
    if (title.isPlaying()) overlay.toggle();
  });
  element<HTMLButtonElement>("reset-keys").addEventListener("click", () => {
    input.resetBindings();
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

  let draggingCanvas = false;
  canvas.addEventListener("mousedown", (event) => {
    if (!title.isPlaying()) return;
    if (event.button === 0) draggingCanvas = true;
  });
  window.addEventListener("mouseup", (event) => {
    if (event.button === 0) draggingCanvas = false;
  });
  window.addEventListener("blur", () => { draggingCanvas = false; });
  canvas.addEventListener("click", async () => {
    if (!title.isPlaying()) return;
    if (document.pointerLockElement || !canvas.requestPointerLock) return;
    try {
      await canvas.requestPointerLock();
    } catch {
      // A browser can deny pointer lock; dragging the canvas still orbits.
    }
  });
  window.addEventListener("mousemove", (event) => {
    if (!title.isPlaying()) return;
    if (document.pointerLockElement === canvas || (draggingCanvas && (event.buttons & 1))) {
      orbit.rotate(event.movementX, event.movementY, lookSensitivity);
    }
  });
  canvas.addEventListener("wheel", (event) => {
    if (!title.isPlaying()) return;
    event.preventDefault();
    orbit.scroll(event.deltaY);
  }, { passive: false });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  let current: PlayerState = createPlayer(collision, SPAWN.x, SPAWN.z, SPAWN.facing);
  let previous = current;
  let jumpQueued = false;
  // Queued so a tap shorter than one simulation step still jumps.
  input.onPress("jump", () => {
    if (title.isPlaying()) jumpQueued = true;
  });
  const stepper = new FixedStepper(() => {
    previous = current;
    current = stepPlayer(current, {
      forward: input.axis("forward", "back"),
      right: input.axis("right", "left"),
      sprint: input.isDown("sprint"),
      jump: jumpQueued || input.isDown("jump"),
      cameraYaw: orbit.yaw,
    }, collision, world.bounds, FIXED_DT);
    jumpQueued = false;
  });

  title.onStart(() => {
    element("hud").hidden = false;
    element("terrain-notice").hidden = !manifest.terrainSynthetic;
    avatar.visible = true;
  });

  const eye = { x: 0, y: 0, z: 0 };
  window.__sim = {
    snapshot: () => ({
      position: { ...current.position },
      cameraEye: { ...eye },
      cameraInsideBuilding: collision.solidAt(eye.x, eye.y, eye.z),
      mode: current.mode,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      stages: stageDurations(),
    }),
  };

  let last = performance.now();
  let firstFrame = true;
  renderer.setAnimationLoop((now: number) => {
    const seconds = Math.max(0, (now - last) / 1000);
    last = now;

    if (!title.isPlaying()) {
      const view = title.advance(seconds);
      Object.assign(eye, view.eye);
      camera.position.set(view.eye.x, view.eye.y, view.eye.z);
      camera.lookAt(view.target.x, view.target.y, view.target.z);
      avatar.visible = false;
      renderer.render(scene, camera);
      if (firstFrame) {
        firstFrame = false;
        endFirstFrame();
        title.setContentReady(true);
      }
      return;
    }

    const alpha = stepper.advance(seconds);
    const lerp = (a: number, b: number): number => a + (b - a) * alpha;
    const feet = {
      x: lerp(previous.position.x, current.position.x),
      y: lerp(previous.position.y, current.position.y),
      z: lerp(previous.position.z, current.position.z),
    };
    avatar.position.set(feet.x, feet.y, feet.z);
    avatar.rotation.y = -current.facing;
    const view = orbit.place(feet, collision, camera.aspect);
    Object.assign(eye, view.eye);
    camera.position.set(view.eye.x, view.eye.y, view.eye.z);
    camera.lookAt(view.target.x, view.target.y, view.target.z);
    // The avatar would fill the screen when the camera is pulled right up to it.
    avatar.visible = Math.hypot(view.eye.x - view.target.x, view.eye.y - view.target.y, view.eye.z - view.target.z) > 0.9;
    renderer.render(scene, camera);

    minimap.update(feet.x, feet.z, current.facing);
    overlay.frame(seconds, {
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }, current);
  });

  canvas.addEventListener("webglcontextlost", () => {
    status.hidden = false;
    title.hide();
    locale.setText(status, "contextLost");
  });
}

start().catch((error: unknown) => {
  console.error(error);
  const status = element("status");
  const title = document.getElementById("title");
  if (title) title.hidden = true;
  status.hidden = false;
  status.setAttribute("role", "alert");
  locale.setText(status, "startError", error instanceof Error ? error.message : String(error));
});
