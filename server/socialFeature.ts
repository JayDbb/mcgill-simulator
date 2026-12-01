import type { IncomingMessage } from "node:http";
import { MAX_HTTP_BODY_BYTES } from "../src/net/protocol.ts";

export interface FeatureReply {
  status: number;
  body: unknown;
}

export class FeatureError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export const featureOk = (body: unknown = { ok: true }, status = 200): FeatureReply => ({ status, body });

export async function featureJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  if (!/^application\/json\s*(;|$)/i.test(request.headers["content-type"] ?? "")) {
    throw new FeatureError(415, "json-required");
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += (chunk as Buffer).length;
    if (size > MAX_HTTP_BODY_BYTES) throw new FeatureError(413, "too-large");
    chunks.push(chunk as Buffer);
  }
  let value: unknown;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new FeatureError(400, "invalid-json");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new FeatureError(400, "invalid-body");
  return value as Record<string, unknown>;
}

export function exactFields(body: Record<string, unknown>, allowed: readonly string[]): void {
  if (Object.keys(body).some((key) => !allowed.includes(key))) throw new FeatureError(400, "unknown-field");
}

export function finite(value: unknown, min: number, max: number, code = "invalid-body"): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new FeatureError(400, code);
  }
  return value;
}
