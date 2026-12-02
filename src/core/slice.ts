/**
 * Long builds, written once as steps. `finish` runs them in one go, as tests and tools do; `sliced`
 * runs them in turns of a few milliseconds and lets the browser draw and answer input in between,
 * so that loading leaves no long task (SPEC 12.3).
 */
export type Steps<T> = Generator<void, T, void>;

export function finish<T>(steps: Steps<T>): T {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

/** Gives the browser a turn. A message is not slowed down in a hidden tab as a timer is. */
export function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}

/** One turn of work is kept under about a frame, so the next paint is not held up. */
export const SLICE_MS = 8;

/**
 * Gives the browser the next frame, and runs again straight after it was drawn: the work of a turn then
 * comes between two frames, not in front of one. A hidden tab draws no frames, so a timer ends the wait.
 */
export function yieldToFrame(timeoutMs = 120): Promise<void> {
  return new Promise((resolve) => {
    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    requestAnimationFrame(() => {
      // A message runs after the frame that this callback belongs to has been drawn.
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        finish();
      };
      channel.port2.postMessage(null);
    });
  });
}

/**
 * How `sliced` paces itself when its caller does not say. Loading before Play gives the browser a turn
 * after a few milliseconds; once the game is running (PERF-506) the rest of the world is built between
 * frames, a budget of work after each one. `budgetMs` may be raised for a while to build outward faster.
 */
export const pacing: { budgetMs: number; yieldNow: () => Promise<void> } = {
  budgetMs: SLICE_MS,
  yieldNow: yieldToEventLoop,
};

/** Builds at the pace of the game: a few milliseconds of work between two frames. */
export function paceByFrame(budgetMs = SLICE_MS): void {
  pacing.budgetMs = budgetMs;
  pacing.yieldNow = yieldToFrame;
}

/** Back to a turn after a few milliseconds, as before Play. */
export function paceByTurn(): void {
  pacing.budgetMs = SLICE_MS;
  pacing.yieldNow = yieldToEventLoop;
}

export async function sliced<T>(
  steps: Steps<T>,
  budgetMs?: number,
  now: () => number = () => performance.now(),
  yieldNow?: () => Promise<void>,
): Promise<T> {
  let began = now();
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
    if (now() - began >= (budgetMs ?? pacing.budgetMs)) {
      await (yieldNow ?? pacing.yieldNow)();
      began = now();
    }
  }
}
