/** Idle / unfocused frame throttle (FEAT-106.6). */

/** Cap applied while the tab is hidden or the window is unfocused. */
export const UNFOCUSED_FRAME_CAP = 30;

export function isPageThrottled(
  hidden: boolean,
  hasFocus: boolean,
): boolean {
  return hidden || !hasFocus;
}

/** Effective frame cap: unfocused pages never exceed UNFOCUSED_FRAME_CAP. */
export function effectiveFrameCap(
  preferred: 30 | 60 | 0,
  throttled: boolean,
): 30 | 60 | 0 {
  if (!throttled) return preferred;
  if (preferred === 0) return UNFOCUSED_FRAME_CAP;
  return Math.min(preferred, UNFOCUSED_FRAME_CAP) as 30 | 60;
}
