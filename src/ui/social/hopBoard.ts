/** FEAT-304.3: fetch and display online Campus Dash rankings. */
export interface HopEntry {
  rank: number;
  name: string;
  timeSeconds: number;
}

export async function fetchHopBoard(
  origin: string,
  mode: "regular" | "fun",
  fetchImpl: typeof fetch = fetch,
): Promise<HopEntry[]> {
  const response = await fetchImpl(`${origin.replace(/\/$/, "")}/api/hop?mode=${mode}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) return [];
  const body = (await response.json()) as { runs?: { name?: string; durationMs?: number }[] };
  if (!Array.isArray(body.runs)) return [];
  return body.runs.flatMap((run, index) => {
    if (typeof run?.name !== "string" || typeof run.durationMs !== "number") return [];
    return [{ rank: index + 1, name: run.name, timeSeconds: run.durationMs / 1000 }];
  });
}

export async function submitHopRun(
  origin: string,
  token: string,
  run: {
    mode: "regular" | "fun";
    timeSeconds: number;
    order: readonly string[];
  },
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const finishedAt = Date.now();
  const durationMs = Math.round(run.timeSeconds * 1000);
  const startedAt = finishedAt - durationMs;
  const response = await fetchImpl(`${origin.replace(/\/$/, "")}/api/hop?mode=${run.mode}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      mode: run.mode,
      durationMs,
      checkpoints: [...run.order],
      startedAt,
      finishedAt,
    }),
  });
  if (response.ok) return { ok: true };
  try {
    const body = (await response.json()) as { error?: string };
    return { ok: false, error: body.error ?? "error" };
  } catch {
    return { ok: false, error: "error" };
  }
}

export function formatHopBoard(entries: readonly HopEntry[]): string {
  if (!entries.length) return "";
  return entries.slice(0, 10).map((e) => `${e.rank}. ${e.name} ${e.timeSeconds.toFixed(2)}s`).join(" · ");
}
