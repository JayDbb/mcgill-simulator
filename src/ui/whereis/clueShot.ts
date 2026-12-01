/**
 * The clue picture: a still taken from the game itself. The scene is drawn once from the clue camera, copied into a
 * small canvas in the same task (the browser still holds the frame then), and the camera is put back. No stored photos.
 */
import type { PerspectiveCamera } from "three";
import type { Pose } from "../../render/poses.ts";

export const CLUE_WIDTH = 480;
export const CLUE_HEIGHT = 270;

export interface ClueShotEnv {
  camera: PerspectiveCamera;
  /** The canvas the game draws to. */
  canvas: HTMLCanvasElement;
  /** Draws the scene with the camera as it now is. */
  render(): void;
  terrainHeight(x: number, z: number): number;
  /** Hides the avatar and anything else that is the player's; returns a function that puts it back. */
  hidePlayer(): () => void;
}

/** Draws the pose into `into` (cover-cropped to 16:9). Returns false if nothing could be drawn. */
export function captureClue(env: ClueShotEnv, pose: Pose, into: HTMLCanvasElement): boolean {
  const { camera, canvas } = env;
  if (canvas.width === 0 || canvas.height === 0) return false;
  const position = camera.position.clone();
  const quaternion = camera.quaternion.clone();
  const restore = env.hidePlayer();
  try {
    const at = (p: Pose["eye"]): [number, number, number] => [p.x, env.terrainHeight(p.x, p.z) + p.height, p.z];
    camera.position.set(...at(pose.eye));
    camera.lookAt(...at(pose.target));
    camera.updateMatrixWorld(true);
    env.render();
    const context = into.getContext("2d");
    if (!context) return false;
    into.width = CLUE_WIDTH;
    into.height = CLUE_HEIGHT;
    const scale = Math.max(CLUE_WIDTH / canvas.width, CLUE_HEIGHT / canvas.height);
    const w = canvas.width * scale;
    const h = canvas.height * scale;
    context.drawImage(canvas, (CLUE_WIDTH - w) / 2, (CLUE_HEIGHT - h) / 2, w, h);
    return true;
  } catch {
    return false;
  } finally {
    restore();
    camera.position.copy(position);
    camera.quaternion.copy(quaternion);
    camera.updateMatrixWorld(true);
  }
}
