/** Puts the samples of a Chrome CPU profile into the time windows of long tasks. */

export interface CpuProfile {
  nodes: { id: number; children?: number[]; callFrame: { functionName: string; url: string; lineNumber: number } }[];
  startTime: number;
  samples: number[];
  timeDeltas: number[];
}

export interface Attributed {
  at: number;
  ms: number;
  /** Heaviest functions by self time, in ms. */
  top: { name: string; ms: number }[];
  /** Functions with the most time under them (self and callees), in ms, outermost frames of the game's own code first. */
  inclusive: { name: string; ms: number }[];
}

/**
 * `offset` is the profile clock minus the page clock in microseconds. A sample counts for the time
 * until the next one. Functions are named `name file:line`; "(program)" inside a task is native work
 * such as GL calls and garbage collection.
 */
export function attribute(
  profile: CpuProfile, offset: number, tasks: readonly { at: number; ms: number }[], top: number,
): Attributed[] {
  const names = new Map(profile.nodes.map((n) => {
    const f = n.callFrame;
    const file = f.url ? f.url.slice(f.url.lastIndexOf("/") + 1) : "";
    return [n.id, f.functionName ? `${f.functionName} ${file}:${f.lineNumber + 1}` : f.url ? `(anonymous) ${file}:${f.lineNumber + 1}` : "(native)"] as const;
  }));
  const parent = new Map<number, number>();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  let t = profile.startTime;
  const stamps: number[] = [];
  for (const delta of profile.timeDeltas) stamps.push((t += delta));
  return tasks.map((task) => {
    const from = task.at * 1000 + offset;
    const to = (task.at + task.ms) * 1000 + offset;
    const spent = new Map<string, number>();
    const under = new Map<string, number>();
    for (let i = 0; i < stamps.length; i++) {
      if (stamps[i]! < from || stamps[i]! >= to) continue;
      const next = stamps[i + 1] ?? stamps[i]!;
      const name = names.get(profile.samples[i]!) ?? "(unknown)";
      const ms = (next - stamps[i]!) / 1000;
      spent.set(name, (spent.get(name) ?? 0) + ms);
      // Each function once per sample, however deep it recurses.
      const seen = new Set<string>();
      for (let id: number | undefined = profile.samples[i]; id !== undefined; id = parent.get(id)) {
        const n = names.get(id)!;
        if (n === "(native)" || n.startsWith("(root)") || seen.has(n)) continue;
        seen.add(n);
        under.set(n, (under.get(n) ?? 0) + ms);
      }
    }
    const inclusive = [...under].sort((a, b) => b[1] - a[1]).slice(0, top + 4);
    const sorted = [...spent].sort((a, b) => b[1] - a[1]).slice(0, top);
    return {
      at: task.at, ms: task.ms, top: sorted.map(([name, ms]) => ({ name, ms: Math.round(ms) })),
      inclusive: inclusive.map(([name, ms]) => ({ name, ms: Math.round(ms) })),
    };
  });
}
