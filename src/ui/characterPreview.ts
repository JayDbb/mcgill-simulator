/**
 * FEAT-205.2: the Character tab's live preview. A second, tiny WebGL renderer with its own scene
 * and its own copy of the avatar, so the game's renderer, scene and draw calls are untouched.
 * It is made the first time the tab is shown, draws only while the tab is visible (about 20 times
 * a second, at a pixel-art size), and survives losing and regaining its own WebGL context.
 */
import * as THREE from "three";
import { OUTFITS, type OutfitName } from "../render/character/colorways.ts";
import type { LookOptions } from "../render/character/look.ts";
import { buildFigure, type Figure } from "../render/character/model.ts";
import { clipPose } from "../render/character/pose.ts";
import { PALETTE } from "../render/tokens.ts";

const WIDTH = 96;
const HEIGHT = 120;
const FRAME_MS = 50;
const TURN = Math.PI / 6;

export interface CharacterPreview {
  /** Shows these choices; cheap when the preview is not on screen. */
  set(outfit: OutfitName, look: LookOptions): void;
  /** True while the tab is on screen; false stops all drawing. */
  setActive(active: boolean): void;
  /** Turns the figure by a step to the left (-1) or right (1). */
  turn(direction: -1 | 1): void;
  /** For tests: how many frames were drawn. */
  frames(): number;
  dispose(): void;
}

export function createCharacterPreview(canvas: HTMLCanvasElement, reducedMotion: () => boolean): CharacterPreview {
  let renderer: THREE.WebGLRenderer | null = null;
  let failed = false;
  let lost = false;
  let active = false;
  let raf = 0;
  let last = 0;
  let drawn = 0;
  let yaw = Math.PI * 0.12;
  let distance = 4.4;
  let wanted: { outfit: OutfitName; look: LookOptions } | null = null;
  let shown: Figure | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, WIDTH / HEIGHT, 0.1, 20);
  camera.position.set(0, 1.0, 4.4);
  camera.lookAt(0, 0.9, 0);
  scene.add(new THREE.HemisphereLight(PALETTE.snowLight, PALETTE.skyHorizon, 1.7));
  const sun = new THREE.DirectionalLight(PALETTE.warmLight, 1.1);
  sun.position.set(-2, 3, -3);
  scene.add(sun);
  const stand = new THREE.Group();
  scene.add(stand);

  const onLost = (event: Event): void => {
    // Without this the browser never offers the context back.
    event.preventDefault();
    lost = true;
    cancel();
  };
  const onRestored = (): void => {
    lost = false;
    shown = null;
    refresh();
    schedule();
  };
  // Drag to turn, wheel to zoom, arrow keys to turn: the same on touch, mouse and keyboard.
  let dragging: number | null = null;
  let dragX = 0;
  const redraw = (): void => {
    if (active && renderer && !lost) draw();
  };
  const onDown = (event: PointerEvent): void => {
    dragging = event.pointerId;
    dragX = event.clientX;
    canvas.setPointerCapture?.(event.pointerId);
  };
  const onMove = (event: PointerEvent): void => {
    if (dragging !== event.pointerId) return;
    yaw += (event.clientX - dragX) * 0.02;
    dragX = event.clientX;
    redraw();
  };
  const onUp = (event: PointerEvent): void => {
    if (dragging === event.pointerId) dragging = null;
  };
  const onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    distance = Math.min(6.5, Math.max(2.6, distance + Math.sign(event.deltaY) * 0.3));
    camera.position.z = distance;
    redraw();
  };
  const onKey = (event: KeyboardEvent): void => {
    const turn = event.code === "ArrowLeft" ? -1 : event.code === "ArrowRight" ? 1 : 0;
    if (!turn) return;
    event.preventDefault();
    yaw += turn * TURN;
    redraw();
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("keydown", onKey);

  const onVisibility = (): void => {
    if (document.hidden) cancel();
    else schedule();
  };

  function ensureRenderer(): THREE.WebGLRenderer | null {
    if (renderer || failed) return renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "low-power" });
      renderer.setPixelRatio(1);
      renderer.setSize(WIDTH, HEIGHT, false);
      renderer.setClearColor(0x000000, 0);
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
      document.addEventListener("visibilitychange", onVisibility);
    } catch {
      // No second context: the options still work, only the preview is missing.
      failed = true;
      canvas.hidden = true;
    }
    return renderer;
  }

  /** Builds the figure again only when its choices differ from the one on show. */
  function refresh(): void {
    if (!wanted || shown) return;
    const figure = buildFigure(OUTFITS[wanted.outfit], wanted.look);
    figure.apply(clipPose("idle", 0, 0));
    figure.mesh.receiveShadow = false;
    stand.clear();
    stand.add(figure.mesh);
    shown = figure;
  }

  function draw(): void {
    if (!renderer || lost) return;
    refresh();
    stand.rotation.y = yaw;
    renderer.render(scene, camera);
    drawn++;
    canvas.dataset.frames = String(drawn);
  }

  function loop(time: number): void {
    raf = 0;
    if (!active || lost || document.hidden) return;
    if (time - last >= FRAME_MS) {
      last = time;
      if (!reducedMotion()) yaw += 0.03;
      draw();
    }
    raf = requestAnimationFrame(loop);
  }

  function schedule(): void {
    if (!active || lost || document.hidden || raf || !ensureRenderer()) return;
    raf = requestAnimationFrame(loop);
  }

  function cancel(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  return {
    set(outfit, look) {
      wanted = { outfit, look };
      disposeShown();
      // Redraw at once when on screen, so a reduced-motion preview still shows the change.
      if (active && renderer && !lost) draw();
    },
    setActive(next) {
      active = next;
      if (!next) {
        cancel();
        return;
      }
      ensureRenderer();
      if (renderer && !lost) draw();
      schedule();
    },
    turn(direction) {
      yaw += direction * TURN;
      if (active && renderer && !lost) draw();
    },
    frames: () => drawn,
    dispose() {
      cancel();
      active = false;
      disposeShown();
      for (const [name, handler] of [["pointerdown", onDown], ["pointermove", onMove], ["pointerup", onUp], ["pointercancel", onUp], ["wheel", onWheel], ["keydown", onKey]] as const) {
        canvas.removeEventListener(name, handler as EventListener);
      }
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer?.dispose();
      renderer = null;
    },
  };

  function disposeShown(): void {
    if (shown) {
      shown.mesh.geometry.dispose();
      (shown.mesh.material as THREE.Material).dispose();
      shown.mesh.skeleton.dispose();
    }
    stand.clear();
    shown = null;
  }
}
