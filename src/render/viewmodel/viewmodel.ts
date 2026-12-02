/**
 * FEAT-227: the first-person view model. A right arm in the player's own coat sleeve and mitten,
 * drawn over the world with its own near camera and a cleared depth buffer, so it never clips into
 * a wall or a prop. It is drawn by the pixel pass (`Layer.overlay`), into the same low-resolution
 * target as the world, so it is pixelated and graded like everything else.
 *
 * Cost: at most two draw calls (the arms, then the snow or the racket), a few hundred triangles, and
 * nothing is allocated per frame. Poles are one call and replace the arms.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { LayerFactory } from "../layer.ts";
import type { Outfit } from "../character/colorways.ts";
import { DEFAULT_LOOK, type LookOptions } from "../character/look.ts";
import { OUTFITS } from "../character/colorways.ts";
import { armColors, characterMaterial, partGeometry, type Part } from "../character/model.ts";
import { PALETTE } from "../tokens.ts";
import { createHandPose, MAX_CRUMBS, solveHand, type ArmPose, type HandClock } from "./pose.ts";
import { createViewmodelState, type ViewmodelState } from "./state.ts";

/** What the game tells the view model each frame. Plain fields, written in place. */
export interface ViewmodelInput {
  /** False hides it entirely (third person, flying, riding, photo mode, menus). */
  visible: boolean;
  state: ViewmodelState;
  /** Walking speed as a fraction of the walk speed. */
  speed: number;
  reducedMotion: boolean;
}

export const viewmodelInput: ViewmodelInput = { visible: false, state: createViewmodelState(), speed: 0, reducedMotion: false };

let wanted: { key: string; outfit: Outfit; look: LookOptions } = { key: "red|default", outfit: OUTFITS.red, look: DEFAULT_LOOK };

/** Tells the hand which coat and mitten to wear: call when the avatar is built. */
export function setViewmodelOutfit(name: keyof typeof OUTFITS | string, look: LookOptions): void {
  const outfit = OUTFITS[name as keyof typeof OUTFITS] ?? OUTFITS.red;
  wanted = { key: `${name}|${look.top}`, outfit, look };
}

const OUTLINE = 0.014;

function parts(outfit: Outfit, look: LookOptions): Part[] {
  const { sleeve, cuff, mitts } = armColors(outfit, look);
  const box = (color: string, center: Part["center"], size: Part["size"], round = true, taper?: number): Part =>
    ({ joint: "spine", color, center, size, outline: true, round, ...(taper ? { taper } : {}) });
  // Built upright (y is forward, toward the mitten); `finish` lays it down along -z. The wrist is the origin.
  return [
    box(sleeve, [0, -0.17, 0], [0.125, 0.34, 0.125], true, 0.85),
    box(cuff, [0, -0.015, 0], [0.138, 0.05, 0.138]),
    box(mitts, [0, 0.065, 0], [0.1, 0.115, 0.115], true, 1.04),
    box(mitts, [0, 0.13, 0], [0.085, 0.03, 0.095], true, 0.8),
    box(mitts, [0, 0.07, 0.07], [0.042, 0.065, 0.042], true, 0.9),
  ];
}

function racketParts(): Part[] {
  const wood = "#6b4129";
  const frame = PALETTE.accent;
  const bar = (color: string, center: Part["center"], size: Part["size"]): Part =>
    ({ joint: "spine", color, center, size, outline: true, round: false });
  return [
    bar(wood, [0, 0.12, 0], [0.032, 0.3, 0.032]),
    bar(PALETTE.deepShadow, [0, 0.0, 0], [0.04, 0.12, 0.04]),
    bar(frame, [0, 0.3, 0.09], [0.03, 0.2, 0.026]),
    bar(frame, [0, 0.3, -0.09], [0.03, 0.2, 0.026]),
    bar(frame, [0, 0.43, 0], [0.03, 0.03, 0.2]),
    bar(PALETTE.snowLight, [0, 0.31, 0], [0.012, 0.19, 0.16]),
  ];
}

function poleParts(): Part[] {
  const bar = (color: string, center: Part["center"], size: Part["size"], round = false): Part =>
    ({ joint: "spine", color, center, size, outline: true, round });
  return [
    bar(PALETTE.limestone, [0, 0.2, 0], [0.018, 0.75, 0.018]),
    bar(PALETTE.deepShadow, [0, -0.12, 0], [0.04, 0.14, 0.04], true),
    bar(PALETTE.deepShadow, [0, 0.5, 0], [0.07, 0.012, 0.07], true),
    bar(PALETTE.accent, [0, 0.58, 0], [0.02, 0.1, 0.02]),
  ];
}

/** The parts, merged with their dark outlines, then laid down so +y (forward) becomes -z. */
function finish(list: Part[]): THREE.BufferGeometry {
  const ink = new THREE.Color(PALETTE.deepShadow);
  const pieces = list.flatMap((part) => {
    const solid = partGeometry(part, 0, new THREE.Color(part.color));
    return part.outline ? [solid, partGeometry(part, OUTLINE, ink)] : [solid];
  });
  const merged = mergeGeometries(pieces);
  pieces.forEach((piece) => piece.dispose());
  if (!merged) throw new Error("Could not merge the view model geometry");
  merged.rotateX(-Math.PI / 2);
  // The skinning attributes are of no use to a plain mesh.
  merged.deleteAttribute("skinIndex");
  merged.deleteAttribute("skinWeight");
  return merged;
}

export function triangleCount(geometry: THREE.BufferGeometry): number {
  return geometry.index ? geometry.index.count / 3 : geometry.getAttribute("position").count / 3;
}

export const viewmodel: LayerFactory = ({ renderer, scene, camera }) => {
  const world = new THREE.Scene();
  const view = new THREE.PerspectiveCamera(camera.fov, camera.aspect, 0.02, 4);
  const hemisphere = new THREE.HemisphereLight("#ffffff", "#808080", 1);
  const sun = new THREE.DirectionalLight("#ffffff", 1);
  world.add(hemisphere, sun);

  const material = characterMaterial();
  let appliedKey = wanted.key;
  let armGeometry = finish(parts(wanted.outfit, wanted.look));
  const arms = new THREE.InstancedMesh(armGeometry, material, 2);
  const racket = new THREE.Mesh(finish(racketParts()), material);
  const poles = new THREE.InstancedMesh(finish(poleParts()), material, 2);
  const snow = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshLambertMaterial({ color: PALETTE.snowLight, emissive: PALETTE.snowShade, emissiveIntensity: 0.45, flatShading: true }),
    1 + MAX_CRUMBS,
  );
  arms.name = "viewmodel-arms";
  racket.name = "viewmodel-racket";
  poles.name = "viewmodel-poles";
  snow.name = "viewmodel-snow";
  for (const mesh of [arms, racket, poles, snow]) {
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.visible = false;
    world.add(mesh);
  }
  for (const mesh of [arms, poles, snow]) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  racket.matrixAutoUpdate = false;

  const handPose = createHandPose();
  const clock: HandClock = { time: 0, speed: 0, reducedMotion: false };
  const rightObject = new THREE.Object3D();
  const leftObject = new THREE.Object3D();
  rightObject.rotation.order = leftObject.rotation.order = "YXZ";
  const tilt = new THREE.Matrix4().makeRotationX(0.3);
  const scratch = new THREE.Matrix4();
  const ballMatrix = new THREE.Matrix4();
  const cameraQuaternion = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const spin = new THREE.Quaternion();
  const size = new THREE.Vector3();
  let sky: THREE.HemisphereLight | undefined;
  let sunLight: THREE.DirectionalLight | undefined;
  // Numbers that change every frame live in an object's fields, which are updated in place; a closure's
  // variable would box a new number each time.
  const tuned = { speed: 0.5, across: 1.5 };
  let lastFov = camera.fov;
  let lastAspect = camera.aspect;

  /** A tall, narrow window shows little to the side: bring the hand in toward the middle. */
  const place = (object: THREE.Object3D, arm: ArmPose): void => {
    object.position.set(arm.x * tuned.across, arm.y, arm.z);
    object.rotation.set(arm.pitch, arm.yaw, arm.roll);
    object.updateMatrix();
  };

  return {
    update({ dt, elapsed }) {
      const input = viewmodelInput;
      if (!input.visible) return;
      if (wanted.key !== appliedKey) {
        appliedKey = wanted.key;
        const old = armGeometry;
        armGeometry = finish(parts(wanted.outfit, wanted.look));
        arms.geometry = armGeometry;
        old.dispose();
      }
      tuned.speed += (input.speed - tuned.speed) * Math.min(1, dt * 8);
      const { state } = input;
      tuned.across = Math.max(0.3, Math.min(1, camera.aspect / 1.5));
      clock.time = elapsed;
      clock.speed = tuned.speed;
      clock.reducedMotion = input.reducedMotion;
      solveHand(state, clock, handPose);
      place(rightObject, handPose.right);
      place(leftObject, handPose.left);

      const item = state.item;
      const showArms = item !== "poles";
      arms.visible = showArms;
      if (showArms) {
        arms.setMatrixAt(0, rightObject.matrix);
        arms.setMatrixAt(1, leftObject.matrix);
        arms.count = handPose.leftShown ? 2 : 1;
        arms.instanceMatrix.needsUpdate = true;
      }
      racket.visible = item === "racket";
      if (racket.visible) racket.matrix.multiplyMatrices(rightObject.matrix, tilt);
      poles.visible = item === "poles";
      if (poles.visible) {
        poles.setMatrixAt(0, rightObject.matrix);
        poles.setMatrixAt(1, leftObject.matrix);
        poles.instanceMatrix.needsUpdate = true;
      }

      snow.visible = handPose.ball > 0;
      if (snow.visible) {
        const [x, y, z] = handPose.ballAt;
        ballMatrix.compose(at.set(x, y, z), spin.identity(), size.setScalar(handPose.ball));
        scratch.multiplyMatrices(rightObject.matrix, ballMatrix);
        snow.setMatrixAt(0, scratch);
        const e = scratch.elements;
        const cx = e[12]!;
        const cy = e[13]!;
        const cz = e[14]!;
        for (let i = 0; i < handPose.crumbs; i++) {
          // Crumbs break off the ball and drop away, each on its own beat.
          const t = (elapsed * 1.7 + i / MAX_CRUMBS) % 1;
          const angle = i * 2.1;
          const r = handPose.ball * (0.6 + t * 1.1);
          ballMatrix.compose(
            at.set(cx + Math.cos(angle) * r, cy - handPose.ball * 0.4 - t * 0.12, cz + Math.sin(angle) * r * 0.5),
            spin.identity(),
            size.setScalar(0.011 * (1 - t)),
          );
          snow.setMatrixAt(1 + i, ballMatrix);
        }
        snow.count = 1 + handPose.crumbs;
        snow.instanceMatrix.needsUpdate = true;
      }

      // The same light as the world, turned into the hand's own space (it never moves with the camera).
      // Found once: walking the scene's children every frame would be wasted work.
      sky ??= scene.getObjectByName("hemisphere") as THREE.HemisphereLight | undefined;
      sunLight ??= scene.getObjectByName("sun") as THREE.DirectionalLight | undefined;
      if (sky) {
        hemisphere.color.copy(sky.color);
        hemisphere.groundColor.copy(sky.groundColor);
        hemisphere.intensity = sky.intensity;
      }
      if (sunLight) {
        sun.color.copy(sunLight.color);
        sun.intensity = sunLight.intensity;
        cameraQuaternion.copy(camera.quaternion).invert();
        sun.position.copy(sunLight.position).normalize().applyQuaternion(cameraQuaternion);
      }
      if (camera.fov !== lastFov || camera.aspect !== lastAspect) {
        lastFov = view.fov = camera.fov;
        lastAspect = view.aspect = camera.aspect;
        view.updateProjectionMatrix();
      }
    },
    overlay() {
      if (!viewmodelInput.visible) return;
      const info = renderer.info;
      const autoReset = info.autoReset;
      const autoClear = renderer.autoClear;
      info.autoReset = false;
      renderer.autoClear = false;
      // The world is behind it: only depth is cleared, so the hand is never inside a wall.
      renderer.clearDepth();
      renderer.render(world, view);
      renderer.autoClear = autoClear;
      info.autoReset = autoReset;
    },
  };
};
