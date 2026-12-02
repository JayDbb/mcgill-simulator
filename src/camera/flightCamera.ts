/**
 * The chase camera's extras in flight (FEAT-223): it pulls back and widens a little with speed, and rolls
 * a little with the bank. The camera itself is the orbit camera (look direction is the steering), so this
 * only eases three numbers on it, smoothly in both directions. Reduced motion keeps the view steady.
 */
export interface FlightView {
  /** Multiplies the orbit camera's distance. */
  zoom: number;
  /** Multiplies its vertical field of view. */
  fov: number;
  /** Radians of roll, positive rolls the horizon clockwise (banking right). */
  roll: number;
}

export const STEADY: FlightView = { zoom: 1, fov: 1, roll: 0 };

const TOP_SPEED = 40;
/** Seconds for the view to close most of the way to its target. */
const EASE = 0.35;

/** Where the view settles at this speed and bank; `speed` null is on foot. */
export function flightViewTarget(speed: number | null, bank: number, reducedMotion: boolean): FlightView {
  if (speed === null) return STEADY;
  const share = Math.max(0, Math.min(1, speed / TOP_SPEED));
  if (reducedMotion) return { zoom: 1 + 0.5 * share, fov: 1, roll: 0 };
  return { zoom: 1 + 0.9 * share, fov: 1 + 0.14 * share, roll: -Math.max(-1, Math.min(1, bank / 0.75)) * 0.2 };
}

/** One frame of easing toward the target. Frame-rate independent. */
export function stepFlightView(view: FlightView, target: FlightView, seconds: number): FlightView {
  const k = 1 - Math.exp(-Math.max(0, seconds) / EASE);
  const next = {
    zoom: view.zoom + (target.zoom - view.zoom) * k,
    fov: view.fov + (target.fov - view.fov) * k,
    roll: view.roll + (target.roll - view.roll) * k,
  };
  // Settle exactly, so a finished flight leaves the camera exactly as it was.
  const near = Math.abs(next.zoom - target.zoom) < 1e-3 && Math.abs(next.fov - target.fov) < 1e-3 && Math.abs(next.roll - target.roll) < 1e-3;
  return near ? { ...target } : next;
}
