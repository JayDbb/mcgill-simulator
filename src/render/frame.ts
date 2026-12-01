/** Chooses who draws a frame: the look layer that has taken over, or the quality composer. */
import type { Look } from "./look.ts";
import type { PostProcess } from "./postprocess.ts";

export function drawFrame(
  look: Pick<Look, "render" | "ownsFrame">,
  post: Pick<PostProcess, "render" | "enabled">,
  info: { autoReset: boolean; reset(): void },
): void {
  if (look.ownsFrame() || !post.enabled()) {
    look.render();
    return;
  }
  // The composer renders several passes; count them as one frame, as the pixel look does.
  info.autoReset = false;
  info.reset();
  post.render();
  info.autoReset = true;
}
