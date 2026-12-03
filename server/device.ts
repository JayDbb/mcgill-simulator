/**
 * FEAT-309: same-device presence. A browser proves it holds a WebAuthn credential (a signature over a
 * server challenge), and the server maps that credential to one guest id, so the same person is the
 * same guest in every browser that can reach the credential. Stored: credential id, public key, guest id,
 * counters. Never stored or logged: tickets and pairing codes (memory only, single use).
 * No fingerprinting and no IP: identity is a key the person's own authenticator holds.
 */
import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { PAIR_CODE_PATTERN } from "../src/net/protocol.ts";
import type { Storage } from "./storage/types.ts";

export const CHALLENGE_MS = 2 * 60_000;
export const TICKET_MS = 60 * 60_000;
export const PAIR_MS = 5 * 60_000;
const MAX_PENDING = 5000;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class DeviceError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

const b64 = (value: string): Buffer => Buffer.from(value, "base64url");
const sha256 = (data: Buffer | string): Buffer => createHash("sha256").update(data).digest();
const hashKey = (value: string): string => sha256(value).toString("hex");

export interface AssertionInput {
  challenge: string;
  credentialId: string;
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
  /** Needed only the first time a credential is seen. */
  publicKey?: string;
  /** Link a new credential to the guest of this ticket (another browser or window of the same person). */
  ticket?: string;
}

/** Oldest entries go first when a map is full. */
function put<V>(map: Map<string, V>, key: string, value: V): void {
  if (map.size >= MAX_PENDING) map.delete(map.keys().next().value as string);
  map.set(key, value);
}

export class DeviceService {
  private readonly challenges = new Map<string, number>();
  private readonly tickets = new Map<string, { guestId: string; expiresAt: number }>();
  private readonly codes = new Map<string, { guestId: string; expiresAt: number }>();

  private readonly storage: Storage;
  private readonly now: () => number;

  constructor(storage: Storage, now: () => number) {
    this.storage = storage;
    this.now = now;
  }

  newChallenge(): string {
    const challenge = randomBytes(32).toString("base64url");
    put(this.challenges, challenge, this.now() + CHALLENGE_MS);
    return challenge;
  }

  /** One challenge, one use: a replayed assertion finds it gone. */
  private takeChallenge(challenge: string): boolean {
    const expiresAt = this.challenges.get(challenge);
    this.challenges.delete(challenge);
    return expiresAt !== undefined && expiresAt > this.now();
  }

  issueTicket(guestId: string): string {
    const ticket = randomBytes(32).toString("base64url");
    put(this.tickets, hashKey(ticket), { guestId, expiresAt: this.now() + TICKET_MS });
    return ticket;
  }

  /** The guest id a ticket stands for, without using it up. */
  peekTicket(ticket: string): string | null {
    const entry = this.tickets.get(hashKey(ticket));
    return entry && entry.expiresAt > this.now() ? entry.guestId : null;
  }

  /** Uses a ticket up. Null when it is unknown, expired or already used. */
  redeemTicket(ticket: string): string | null {
    const guestId = this.peekTicket(ticket);
    this.tickets.delete(hashKey(ticket));
    return guestId;
  }

  /** A short code for a joined device guest. A newer code replaces the older one. */
  newPairCode(guestId: string): { code: string; ttl: number } {
    for (const [code, entry] of this.codes) if (entry.guestId === guestId) this.codes.delete(code);
    const bytes = randomBytes(8);
    const code = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
    put(this.codes, code, { guestId, expiresAt: this.now() + PAIR_MS });
    return { code, ttl: PAIR_MS / 1000 };
  }

  /** Trades a pairing code for a ticket. Single use. */
  claimPairCode(input: string): string | null {
    const code = input.toUpperCase().replace(/[\s-]/g, "");
    if (!PAIR_CODE_PATTERN.test(code)) return null;
    const entry = this.codes.get(code);
    this.codes.delete(code);
    return entry && entry.expiresAt > this.now() ? this.issueTicket(entry.guestId) : null;
  }

  /**
   * Checks an assertion and returns a ticket for the credential's guest. `originOk` decides whether the origin the
   * browser signed is one of ours; the relying party id is that origin's host name.
   */
  async assert(input: AssertionInput, originOk: (origin: string) => boolean): Promise<string> {
    // The challenge is used up first, so a failed or replayed attempt cannot be retried.
    if (!this.takeChallenge(input.challenge)) throw new DeviceError("bad-challenge");
    let client: { type?: unknown; challenge?: unknown; origin?: unknown };
    try {
      client = JSON.parse(b64(input.clientDataJSON).toString("utf8")) as typeof client;
    } catch {
      throw new DeviceError("bad-assertion");
    }
    if (client.type !== "webauthn.get" || client.challenge !== input.challenge) throw new DeviceError("bad-assertion");
    if (typeof client.origin !== "string" || !originOk(client.origin)) throw new DeviceError("bad-origin");
    let rpId: string;
    try {
      rpId = new URL(client.origin).hostname;
    } catch {
      throw new DeviceError("bad-origin");
    }
    const auth = b64(input.authenticatorData);
    if (auth.length < 37 || !auth.subarray(0, 32).equals(sha256(rpId))) throw new DeviceError("bad-assertion");
    if ((auth[32]! & 0x01) === 0) throw new DeviceError("bad-assertion"); // user present
    const signCount = auth.readUInt32BE(33);

    const known = await this.storage.deviceByCredential(input.credentialId);
    const publicKey = known?.publicKey ?? input.publicKey;
    if (!publicKey) throw new DeviceError("unknown-credential");
    const signed = Buffer.concat([auth, sha256(b64(input.clientDataJSON))]);
    let valid: boolean;
    try {
      valid = verify("sha256", signed, createPublicKey({ key: b64(publicKey), format: "der", type: "spki" }), b64(input.signature));
    } catch {
      valid = false;
    }
    if (!valid) throw new DeviceError("bad-signature");

    const now = this.now();
    if (known) {
      // A counter that does not move forward means a cloned or replayed credential. Many authenticators always send 0.
      if ((known.signCount > 0 || signCount > 0) && signCount <= known.signCount) throw new DeviceError("replayed");
      await this.storage.touchDevice(known.credentialId, signCount, now);
      return this.issueTicket(known.guestId);
    }
    // First sight: trust on first use. The signature proves the caller holds the key it submitted, nothing more.
    let guestId = randomBytes(16).toString("base64url");
    if (input.ticket) {
      const linked = this.redeemTicket(input.ticket);
      if (!linked) throw new DeviceError("bad-ticket");
      guestId = linked;
    }
    await this.storage.putDevice({
      credentialId: input.credentialId, publicKey, guestId, signCount, createdAt: now, lastSeenAt: now,
    });
    const stored = await this.storage.deviceByCredential(input.credentialId);
    return this.issueTicket(stored?.guestId ?? guestId);
  }

  prune(): void {
    const now = this.now();
    for (const [key, at] of this.challenges) if (at <= now) this.challenges.delete(key);
    for (const [key, entry] of this.tickets) if (entry.expiresAt <= now) this.tickets.delete(key);
    for (const [key, entry] of this.codes) if (entry.expiresAt <= now) this.codes.delete(key);
  }
}

/** Display label for a guest id: stable, so a returning device keeps its name. */
export const guestLabel = (guestId: string): string => `Guest ${sha256(guestId).toString("hex").slice(0, 4)}`;
