/** Input validation and sanitizing (INF-301.5). Everything from a client is `unknown` until it passes here. */
import type { Bounds } from "../src/core/coords.ts";
import { sanitizeChat } from "../src/net/chatSanitize.ts";
import { LIMITS, PUBLIC_ID_PATTERN, ROOM_PATTERN, TICKET_PATTERN, type ClientControl } from "../src/net/protocol.ts";
import type { PlayerState } from "../src/player/controller.ts";
import { decodePose, POSE_BYTES } from "../src/player/poseCodec.ts";

export class InputError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

const fail = (code: string): never => {
  throw new InputError(code);
};

/** A plain object with only the allowed keys. */
export function record(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return fail("invalid-body");
  if (Object.keys(value).some((key) => !allowed.includes(key))) return fail("unknown-field");
  return value as Record<string, unknown>;
}

export function oneOf<T extends string>(value: unknown, options: readonly T[], code: string): T {
  return options.includes(value as T) ? (value as T) : fail(code);
}

export function integerIn(value: unknown, min: number, max: number, code: string): number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max ? (value as number) : fail(code);
}

export function publicId(value: unknown): string {
  return typeof value === "string" && PUBLIC_ID_PATTERN.test(value) ? value : fail("invalid-id");
}

/** 32 random bytes in base64url. */
export function secretToken(value: unknown): string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : fail("invalid-token");
}

/** Deliberately strict. It rejects spaces and control characters, which could inject mail headers. */
export function email(value: unknown): string {
  if (typeof value !== "string" || value.length > 254) return fail("invalid-email");
  const normal = value.toLowerCase();
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(normal) ? normal : fail("invalid-email");
}

const RESERVED_NAMES = ["admin", "administrator", "moderator", "mod", "staff", "system", "server", "official", "mcgill"];

/** Letters, numbers and simple punctuation, so a name cannot carry markup, control or invisible characters. */
export function displayName(value: unknown): string {
  if (typeof value !== "string" || value.length > LIMITS.displayNameMax * 4) return fail("invalid-name");
  const name = value.normalize("NFKC").replace(/ +/g, " ").trim();
  const length = [...name].length;
  if (length < LIMITS.displayNameMin || length > LIMITS.displayNameMax) return fail("invalid-name");
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.'-]*$/u.test(name)) return fail("invalid-name");
  // Stacked accents, and characters that render as blank space.
  if (/\p{M}{3,}/u.test(name) || /\p{Default_Ignorable_Code_Point}/u.test(name)) return fail("invalid-name");
  const words = name.toLowerCase().split(/[ _.'-]+/);
  if (words.some((word) => RESERVED_NAMES.includes(word))) return fail("reserved-name");
  return name;
}

/** A saved character name. Blank, or anything displayName would refuse, stays blank so the connection still opens. One letter is kept. */
export function optionalName(value: unknown): string {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string") return "";
  try {
    return displayName(value);
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    const name = value.normalize("NFKC").replace(/ +/g, " ").trim();
    if ([...name].length === 1 && /^[\p{L}\p{N}]$/u.test(name)) return name;
    return "";
  }
}

/** A saved look code, or blank. Anything else is ignored. */
export function optionalLook(value: unknown): string {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string" || value.length > 180) return "";
  return /^c(?:2|3)?\.[a-z0-9._~%-]+$/i.test(value) ? value : "";
}

/**
 * Free text for reports and moderator notes. Control and format characters are removed
 * (except newlines), which also stops terminal escape sequences in the console.
 * It is plain text: whatever shows it must not treat it as HTML.
 */
export function freeText(value: unknown, max: number = LIMITS.reportDetailMax): string {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > max * 2) return fail("invalid-text");
  const text = value.normalize("NFC").replace(/[^\P{C}\n]/gu, "").trim();
  return [...text].length <= max ? text : fail("invalid-text");
}

export function clientControl(text: string): ClientControl {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail("bad-message");
  }
  const kind = (parsed as { t?: unknown } | null)?.t;
  if (kind === "ping" || kind === "teleport" || kind === "tagquit" || kind === "pair") {
    record(parsed, ["t"]);
    return { t: kind };
  }
  if (kind === "say" || kind === "g") {
    const m = record(parsed, ["t", "text"]);
    const clean = sanitizeChat(m.text);
    if (!clean.ok) return fail("bad-message");
    return { t: kind, text: clean.text };
  }
  if (kind === "tagask") {
    const m = record(parsed, ["t", "to", "fun"]);
    if (m.fun !== false) return fail("bad-message");
    return { t: "tagask", to: integerIn(m.to, 1, 1_000_000, "bad-message"), fun: false };
  }
  if (kind === "tagyes" || kind === "tagno") {
    const m = record(parsed, ["t", "from"]);
    return { t: kind, from: integerIn(m.from, 1, 1_000_000, "bad-message") };
  }
  if (kind === "fight") {
    const m = record(parsed, ["t", "on"]);
    if (typeof m.on !== "boolean") return fail("bad-message");
    return { t: "fight", on: m.on };
  }
  if (kind === "fightask") {
    const m = record(parsed, ["t", "to"]);
    return { t: "fightask", to: integerIn(m.to, 1, 1_000_000, "bad-message") };
  }
  if (kind === "fightyes" || kind === "fightno") {
    const m = record(parsed, ["t", "from"]);
    return { t: kind, from: integerIn(m.from, 1, 1_000_000, "bad-message") };
  }
  if (kind === "fightjoin") {
    const m = record(parsed, ["t", "arena"]);
    if (m.arena === undefined) return { t: "fightjoin" };
    if (typeof m.arena !== "string" || !/^[a-z0-9-]{1,24}$/.test(m.arena)) return fail("bad-message");
    return { t: "fightjoin", arena: m.arena };
  }
  if (kind === "fightleave") {
    record(parsed, ["t"]);
    return { t: "fightleave" };
  }
  if (kind === "fightmute") {
    const m = record(parsed, ["t", "on"]);
    if (typeof m.on !== "boolean") return fail("bad-message");
    return { t: "fightmute", on: m.on };
  }
  if (kind === "fun") {
    const m = record(parsed, ["t", "on"]);
    if (typeof m.on !== "boolean") return fail("bad-message");
    return { t: "fun", on: m.on };
  }
  if (kind === "throw") {
    const m = record(parsed, ["t", "x", "y", "z", "yaw", "pitch", "p"]);
    const num = (value: unknown, min: number, max: number): number => {
      if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) return fail("bad-message");
      return value;
    };
    return {
      t: "throw",
      x: num(m.x, -5000, 5000),
      y: num(m.y, -100, 400),
      z: num(m.z, -5000, 5000),
      yaw: num(m.yaw, -7, 7),
      pitch: num(m.pitch, -1.6, 1.6),
      p: num(m.p, 0, 1),
    };
  }
  if (kind === "profile") {
    const m = record(parsed, ["t", "name", "look"]);
    return { t: "profile", name: optionalName(m.name), look: optionalLook(m.look) };
  }
  if (kind !== "hello") return fail("bad-message");
  const body = parsed as Record<string, unknown>;
  const allowed = ["t", "v", "token", "room"];
  if ("name" in body) allowed.push("name");
  if ("look" in body) allowed.push("look");
  if ("dev" in body) allowed.push("dev");
  const m = record(parsed, allowed);
  if (typeof m.room !== "string" || !ROOM_PATTERN.test(m.room)) return fail("bad-message");
  // Empty token = guest presence (FEAT-306.2); a real session uses a 43-character secret.
  const token = typeof m.token === "string" && m.token === "" ? "" : secretToken(m.token);
  return {
    t: "hello",
    v: integerIn(m.v, 0, 1000, "bad-message"),
    token,
    room: m.room,
    name: optionalName(m.name),
    look: optionalLook(m.look),
    ...(m.dev === undefined ? {} : { dev: typeof m.dev === "string" && TICKET_PATTERN.test(m.dev) && token === "" ? m.dev : fail("bad-message") }),
  };
}

/**
 * A binary pose from a client, or null if it is not a canonical poseCodec frame.
 * decodePose accepts longer buffers and unknown codes, so the server checks those itself,
 * which leaves no spare bytes to relay hidden data through. Byte 12 is the activity code
 * (src/player/poseActivity.ts): the gateway reads it with decodeActivity and zeroes unknown values.
 */
export function clientPose(bytes: Uint8Array, bounds: Bounds): PlayerState | null {
  if (bytes.byteLength !== POSE_BYTES) return null;
  const flags = bytes[8]!;
  const spare = [9, 13, 14, 15].some((i) => bytes[i] !== 0);
  // Mode codes 0..2 and animation codes 0..7 exist.
  if (spare || (flags & 0b11) > 2 || ((flags >> 2) & 0b1111) > 7) return null;
  return decodePose(bytes, bounds);
}
