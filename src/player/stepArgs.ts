import type { Action } from "./input.ts";
import type { MoveIntent, PlayerAbilities } from "./controller.ts";

export interface StepKeys {
  isDown(action: Action): boolean;
  axis(positive: Action, negative: Action): number;
}

export interface StepArgs {
  intent: MoveIntent;
  abilities: PlayerAbilities;
}

/**
 * The on-foot stepPlayer arguments for one fixed step (what main.ts feeds the controller): the keys become the
 * intent, and the cached Fun Mode abilities ride along so web swing, glider, roll and the rest can engage.
 */
export function buildStepArgs(
  keys: StepKeys,
  abilities: PlayerAbilities,
  opts: { snowed: boolean; jumpQueued: boolean; cameraYaw: number },
): StepArgs {
  const { snowed } = opts;
  return {
    intent: {
      forward: snowed ? 0 : keys.axis("forward", "back"),
      right: snowed ? 0 : keys.axis("right", "left"),
      sprint: !snowed && keys.isDown("sprint"),
      jump: !snowed && (opts.jumpQueued || keys.isDown("jump")),
      chargeJump: keys.isDown("chargeJump"),
      webSwing: keys.isDown("webSwing"),
      glider: keys.isDown("glider"),
      roll: keys.isDown("roll"),
      releaseLedge: keys.isDown("releaseLedge"),
      cameraYaw: opts.cameraYaw,
    },
    abilities,
  };
}
