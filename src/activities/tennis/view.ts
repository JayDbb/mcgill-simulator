/**
 * Draws what a game of tennis adds to the world, as flat-coloured low-poly shapes: the ball and its
 * shadow, a short trail, bounce puffs, the opponent, and the player's racket. At most six draw
 * calls, and none while no game is on. The courts themselves are a landmark.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PALETTE } from "../../render/tokens.ts";

const BALL_DRAWN_RADIUS = 0.07;
const TRAIL = 8;
const PUFFS = 6;
const PUFF_SECONDS = 0.45;

function block(color: string, w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.translate(x, y, z);
  const tint = new THREE.Color(color);
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** The racket at the hand, handle down, face toward -z and up. */
export function racketGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    block("#2b2f36", 0.035, 0.3, 0.035, 0, 0.15, 0),
    block(PALETTE.accent, 0.26, 0.03, 0.03, 0, 0.45, 0),
    block(PALETTE.accent, 0.26, 0.03, 0.03, 0, 0.72, 0),
    block(PALETTE.accent, 0.03, 0.3, 0.03, -0.115, 0.585, 0),
    block(PALETTE.accent, 0.03, 0.3, 0.03, 0.115, 0.585, 0),
    block(PALETTE.snowLight, 0.2, 0.24, 0.008, 0, 0.585, 0),
  ]);
}

/** The opponent, standing at the origin facing +z (toward the player's end), arm out. */
function opponentGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    block("#2a3040", 0.15, 0.85, 0.2, -0.1, 0.43, 0),
    block("#2a3040", 0.15, 0.85, 0.2, 0.1, 0.43, 0),
    block("#3b6ea5", 0.46, 0.6, 0.26, 0, 1.15, 0),
    block("#e0b08c", 0.22, 0.24, 0.22, 0, 1.58, 0),
    block("#3a2c24", 0.24, 0.1, 0.24, 0, 1.7, 0),
    block("#3b6ea5", 0.12, 0.55, 0.12, 0.3, 1.2, 0.18),
    block("#3b6ea5", 0.12, 0.12, 0.45, -0.3, 1.25, 0.1),
  ]);
}

/** What the view needs from the game each frame, in world space. */
export interface TennisFrame {
  active: boolean;
  ball: { x: number; y: number; z: number } | null;
  /** The court surface under the ball, for its shadow. */
  surface: number;
  opponent: { x: number; y: number; z: number; swing: number; facing: number } | null;
  /** The player's right mitt and the way the avatar faces, or null with nothing to show. */
  hand: { x: number; y: number; z: number } | null;
  facing: number;
  /** Swing progress, from `swingProgress`: below 0 winding up, 1 at contact. */
  progress: number;
  /** New bounces this frame: where, and how hard. */
  bounces: readonly { x: number; y: number; z: number; speed: number }[];
  reducedMotion: boolean;
  /** Seconds, for the puffs. */
  time: number;
}

export interface TennisView {
  root: THREE.Group;
  sync(frame: TennisFrame): void;
}

export function createTennisView(): TennisView {
  const root = new THREE.Group();
  root.name = "tennis";
  root.visible = false;
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

  const ball = new THREE.Mesh(
    new THREE.IcosahedronGeometry(BALL_DRAWN_RADIUS, 1),
    new THREE.MeshLambertMaterial({ color: "#d9e84a", emissive: "#8a9a14", emissiveIntensity: 0.5, flatShading: true }),
  );
  ball.name = "tennis-ball";
  ball.frustumCulled = false;
  root.add(ball);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.11, 8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: PALETTE.deepShadow, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  shadow.name = "tennis-ball-shadow";
  shadow.renderOrder = 2;
  shadow.frustumCulled = false;
  root.add(shadow);

  const trailMaterial = new THREE.MeshBasicMaterial({ color: "#e6f08a", transparent: true, opacity: 0.45, depthWrite: false });
  const trail = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), trailMaterial, TRAIL);
  trail.name = "tennis-trail";
  trail.frustumCulled = false;
  trail.count = 0;
  root.add(trail);

  const puffs = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: PALETTE.snowLight, transparent: true, opacity: 0.5, depthWrite: false }),
    PUFFS,
  );
  puffs.name = "tennis-puffs";
  puffs.frustumCulled = false;
  puffs.count = 0;
  root.add(puffs);

  const opponent = new THREE.Mesh(opponentGeometry(), lit);
  opponent.name = "tennis-opponent";
  opponent.visible = false;
  root.add(opponent);
  const opponentRacket = new THREE.Mesh(racketGeometry(), lit);
  opponentRacket.position.set(0.3, 1.25, 0.45);
  opponent.add(opponentRacket);

  const racket = new THREE.Mesh(racketGeometry(), lit);
  racket.name = "tennis-racket";
  racket.rotation.order = "YXZ";
  racket.visible = false;
  root.add(racket);

  const history: THREE.Vector3[] = [];
  const puffList: { x: number; y: number; z: number; born: number }[] = [];
  const dummy = new THREE.Object3D();

  return {
    root,
    sync(frame) {
      root.visible = frame.active;
      if (!frame.active) {
        history.length = 0;
        puffList.length = 0;
        return;
      }
      ball.visible = shadow.visible = frame.ball !== null;
      if (frame.ball) {
        ball.position.set(frame.ball.x, frame.ball.y + 0.01, frame.ball.z);
        shadow.position.set(frame.ball.x, frame.surface + 0.05, frame.ball.z);
        shadow.scale.setScalar(1 / (1 + Math.max(0, frame.ball.y - frame.surface) * 0.25));
      }

      // Trail: the last few drawn positions of a fast ball. None under reduced motion.
      if (frame.reducedMotion || !frame.ball) history.length = 0;
      else if (!history.length || history[0]!.distanceTo(ball.position) > 0.35) {
        history.unshift(ball.position.clone());
        history.length = Math.min(history.length, TRAIL);
      }
      trail.count = frame.reducedMotion ? 0 : Math.max(0, history.length - 1);
      for (let i = 0; i < trail.count; i++) {
        const p = history[i + 1]!;
        dummy.position.copy(p);
        dummy.scale.setScalar(1 - (i / TRAIL) * 0.85);
        dummy.updateMatrix();
        trail.setMatrixAt(i, dummy.matrix);
      }
      trail.instanceMatrix.needsUpdate = true;

      // Bounce puffs: a ring of dust that spreads and fades. None under reduced motion.
      if (!frame.reducedMotion) {
        for (const b of frame.bounces) {
          puffList.push({ x: b.x, y: b.y, z: b.z, born: frame.time });
          if (puffList.length > PUFFS) puffList.shift();
        }
      } else puffList.length = 0;
      while (puffList.length && frame.time - puffList[0]!.born > PUFF_SECONDS) puffList.shift();
      puffs.count = puffList.length;
      puffList.forEach((puff, i) => {
        const age = (frame.time - puff.born) / PUFF_SECONDS;
        dummy.position.set(puff.x, puff.y + 0.06, puff.z);
        dummy.scale.setScalar(0.12 + age * 0.5);
        dummy.updateMatrix();
        puffs.setMatrixAt(i, dummy.matrix);
      });
      puffs.instanceMatrix.needsUpdate = true;

      opponent.visible = frame.opponent !== null;
      if (frame.opponent) {
        opponent.position.set(frame.opponent.x, frame.opponent.y, frame.opponent.z);
        // The model faces +z; `facing` is the world heading of the way it looks (0 is north, -z).
        opponent.rotation.y = Math.PI - frame.opponent.facing;
        opponentRacket.rotation.x = -0.6 - frame.opponent.swing * 1.1;
      }

      racket.visible = frame.hand !== null;
      if (frame.hand) {
        racket.position.set(frame.hand.x, frame.hand.y - 0.05, frame.hand.z);
        racket.rotation.y = -frame.facing;
        // Head up at rest, laid back while winding up and driven forward and down at contact.
        racket.rotation.x = -0.35 - frame.progress * 1.1;
      }
    },
  };
}
