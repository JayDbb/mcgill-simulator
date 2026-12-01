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

export async function sliced<T>(
  steps: Steps<T>,
  budgetMs = SLICE_MS,
  now: () => number = () => performance.now(),
  yieldNow: () => Promise<void> = yieldToEventLoop,
): Promise<T> {
  let began = now();
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
    if (now() - began >= budgetMs) {
      await yieldNow();
      began = now();
    }
  }
}
