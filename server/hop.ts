import type { IncomingMessage } from "node:http";
import type { User } from "./storage/types.ts";
import { DASH_CHECKPOINTS } from "../src/player/dash.ts";
import { exactFields, FeatureError, featureJson, featureOk, finite, type FeatureReply } from "./socialFeature.ts";

export type HopMode = "regular" | "fun";
export const HOP_BOARD_LIMIT = 100;
const CHECKPOINT_IDS = new Set(DASH_CHECKPOINTS.map((point) => point.id));

export interface HopRun {
  id: number;
  mode: HopMode;
  name: string;
  publicId: string;
  durationMs: number;
  checkpoints: readonly string[];
  completedAt: number;
}

export interface HopSubmission {
  mode: unknown;
  durationMs: unknown;
  checkpoints: unknown;
  startedAt: unknown;
  finishedAt: unknown;
}

/** Reject malformed, incomplete, implausibly fast, stale, or internally inconsistent client runs. */
export function validateHopRun(input: HopSubmission, now = Date.now()): Omit<HopRun, "id" | "name" | "publicId"> {
  if (input.mode !== "regular" && input.mode !== "fun") throw new FeatureError(400, "invalid-mode");
  const durationMs = Math.round(finite(input.durationMs, 10_000, 30 * 60_000, "invalid-run"));
  const startedAt = Math.round(finite(input.startedAt, 0, now, "invalid-run"));
  const finishedAt = Math.round(finite(input.finishedAt, startedAt, now + 5000, "invalid-run"));
  if (Math.abs(finishedAt - startedAt - durationMs) > 2000 || now - finishedAt > 5 * 60_000) {
    throw new FeatureError(400, "invalid-run");
  }
  if (!Array.isArray(input.checkpoints) || input.checkpoints.some((id) => typeof id !== "string")) {
    throw new FeatureError(400, "invalid-run");
  }
  const checkpoints = input.checkpoints as string[];
  if (checkpoints.length !== CHECKPOINT_IDS.size || new Set(checkpoints).size !== CHECKPOINT_IDS.size ||
      checkpoints.some((id) => !CHECKPOINT_IDS.has(id))) {
    throw new FeatureError(400, "invalid-run");
  }
  return { mode: input.mode, durationMs, checkpoints: [...checkpoints], completedAt: finishedAt };
}

export class HopLeaderboard {
  private readonly boards: Record<HopMode, HopRun[]> = { regular: [], fun: [] };
  private nextId = 1;

  private readonly now: () => number;
  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  submit(user: Pick<User, "publicId" | "displayName">, input: HopSubmission): HopRun {
    const valid = validateHopRun(input, this.now());
    const run: HopRun = { id: this.nextId++, publicId: user.publicId, name: user.displayName, ...valid };
    const board = this.boards[run.mode];
    board.push(run);
    board.sort((a, b) => a.durationMs - b.durationMs || a.completedAt - b.completedAt);
    // Keep only a person's best run on each board.
    const first = board.findIndex((entry) => entry.publicId === user.publicId);
    for (let i = board.length - 1; i > first; i--) if (board[i]!.publicId === user.publicId) board.splice(i, 1);
    board.splice(HOP_BOARD_LIMIT);
    return { ...run, checkpoints: [...run.checkpoints] };
  }

  list(mode: HopMode): HopRun[] {
    return this.boards[mode].map((run) => ({ ...run, checkpoints: [...run.checkpoints] }));
  }

  async route(request: IncomingMessage, url: URL, user: User | null): Promise<FeatureReply> {
    const mode = url.searchParams.get("mode");
    if (mode !== "regular" && mode !== "fun") throw new FeatureError(400, "invalid-mode");
    if (request.method === "GET" && url.pathname === "/api/hop") return featureOk({ runs: this.list(mode) });
    if (!user) throw new FeatureError(401, "unauthorized");
    if (request.method === "POST" && url.pathname === "/api/hop") {
      const body = await featureJson(request);
      exactFields(body, ["mode", "durationMs", "checkpoints", "startedAt", "finishedAt"]);
      if (body.mode !== mode) throw new FeatureError(400, "invalid-mode");
      return featureOk({ run: this.submit(user, body as unknown as HopSubmission) }, 201);
    }
    throw new FeatureError(404, "not-found");
  }
}
