/**
 * FEAT-309 client: one guest per device. The browser proves it holds a WebAuthn credential (a signature over a
 * server challenge) and gets a single-use ticket for `hello.dev`. Nothing is read from the browser or hardware
 * to build an identity: no canvas, audio, font or GPU data. A person who never turns it on stays an ordinary
 * ephemeral guest, and offline play never touches this. Only the credential id (not a secret) and a rotating
 * ticket (this tab only) are kept in the browser.
 */
import { DEVICE_PATHS } from "./protocol.ts";

const CREDENTIAL_KEY = "mcgill.device.v1";
const TICKET_KEY = "mcgill.device.ticket";

export interface DeviceDeps {
  fetch?: typeof fetch;
  credentials?: Pick<CredentialsContainer, "create" | "get"> | null;
  local?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  session?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
}

const toB64 = (buffer: ArrayBuffer | Uint8Array): string => {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (text: string): Uint8Array<ArrayBuffer> => {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

export class DeviceIdentity {
  private readonly origin: string;
  private readonly http: typeof fetch;
  private readonly credentials: DeviceDeps["credentials"];
  private readonly local: DeviceDeps["local"];
  private readonly session: DeviceDeps["session"];

  constructor(origin: string, deps: DeviceDeps = {}) {
    this.origin = origin.replace(/\/$/, "");
    this.http = deps.fetch ?? ((...args) => fetch(...args));
    this.credentials = deps.credentials === undefined ? (typeof navigator === "undefined" ? null : navigator.credentials ?? null) : deps.credentials;
    this.local = deps.local === undefined ? safe(() => localStorage) : deps.local;
    this.session = deps.session === undefined ? safe(() => sessionStorage) : deps.session;
  }

  /** WebAuthn exists here. Without it the person can still pair with a code. */
  supported(): boolean {
    return Boolean(this.credentials) && typeof PublicKeyCredential !== "undefined";
  }

  /** The person turned the device identity on in this browser. */
  enabled(): boolean {
    return Boolean(this.read(this.local, CREDENTIAL_KEY));
  }

  /** The ticket kept for this tab (a refresh keeps it), or null. */
  storedTicket(): string | null {
    return this.read(this.session, TICKET_KEY) || null;
  }

  saveTicket(ticket: string): void {
    try {
      this.session?.setItem(TICKET_KEY, ticket);
    } catch {
      /* still works until the page closes */
    }
  }

  forgetTicket(): void {
    try {
      this.session?.removeItem(TICKET_KEY);
    } catch {
      /* nothing to do */
    }
  }

  /** Turn the identity off in this browser. The server copy ages out by itself (docs/same-device-presence.md). */
  forget(): void {
    this.forgetTicket();
    try {
      this.local?.removeItem(CREDENTIAL_KEY);
    } catch {
      /* nothing to do */
    }
  }

  /**
   * A ticket to join with: the tab's saved one, else an assertion from the stored credential. Null when the
   * person never enabled it, WebAuthn is unavailable or the server does not know the feature.
   */
  async restore(): Promise<string | null> {
    const saved = this.storedTicket();
    if (saved) return saved;
    const id = this.read(this.local, CREDENTIAL_KEY);
    if (!id || !this.credentials) return null;
    return this.assertWith(id, undefined, undefined);
  }

  /** Ask for the identity of this device: reuse a passkey the device already offers, otherwise make one. */
  async enable(linkTicket?: string): Promise<string | null> {
    if (!this.supported()) return null;
    // A passkey the platform already holds (shared by several browsers, or synced) means the same guest.
    const existing = await this.assertWith(undefined, undefined, linkTicket);
    if (existing) return existing;
    const challenge = await this.challenge();
    if (!challenge || !this.credentials) return null;
    let created: PublicKeyCredential | null;
    try {
      created = (await this.credentials.create({
        publicKey: {
          challenge: fromB64(challenge),
          rp: { name: "McGill Simulator (unofficial)" },
          user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "guest", displayName: "Guest" },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
          authenticatorSelection: { residentKey: "preferred", userVerification: "discouraged" },
          attestation: "none",
          timeout: 60_000,
        },
      })) as PublicKeyCredential | null;
    } catch {
      return null;
    }
    const response = created?.response as AuthenticatorAttestationResponse | undefined;
    const key = response?.getPublicKey?.();
    if (!created || !key) return null;
    return this.assertWith(toB64(created.rawId), toB64(key), linkTicket);
  }

  /** Trade a pairing code shown in another browser for a ticket. */
  async claim(code: string): Promise<string | null> {
    const reply = await this.post(DEVICE_PATHS.claim, { code });
    return typeof reply?.ticket === "string" ? reply.ticket : null;
  }

  private async challenge(): Promise<string | null> {
    const reply = await this.post(DEVICE_PATHS.challenge, {});
    return typeof reply?.challenge === "string" ? reply.challenge : null;
  }

  /** One assertion. `id` limits it to that credential; with none, the platform offers what it has. */
  private async assertWith(id: string | undefined, publicKey: string | undefined, ticket: string | undefined): Promise<string | null> {
    const challenge = await this.challenge();
    if (!challenge || !this.credentials) return null;
    let got: PublicKeyCredential | null;
    try {
      got = (await this.credentials.get({
        publicKey: {
          challenge: fromB64(challenge),
          allowCredentials: id ? [{ type: "public-key", id: fromB64(id) }] : [],
          userVerification: "discouraged",
          timeout: 60_000,
        },
      })) as PublicKeyCredential | null;
    } catch {
      return null;
    }
    const response = got?.response as AuthenticatorAssertionResponse | undefined;
    if (!got || !response) return null;
    const credentialId = toB64(got.rawId);
    const body: Record<string, string> = {
      challenge,
      credentialId,
      clientDataJSON: toB64(response.clientDataJSON),
      authenticatorData: toB64(response.authenticatorData),
      signature: toB64(response.signature),
    };
    if (publicKey) body.publicKey = publicKey;
    if (ticket) body.ticket = ticket;
    const reply = await this.post(DEVICE_PATHS.assert, body);
    if (typeof reply?.ticket !== "string") return null;
    try {
      this.local?.setItem(CREDENTIAL_KEY, credentialId);
    } catch {
      /* the tab still works */
    }
    return reply.ticket;
  }

  private async post(path: string, body: unknown): Promise<{ ticket?: unknown; challenge?: unknown } | null> {
    try {
      const response = await this.http(this.origin + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return response.ok ? ((await response.json()) as { ticket?: unknown; challenge?: unknown }) : null;
    } catch {
      return null;
    }
  }

  private read(store: DeviceDeps["local"], key: string): string {
    try {
      return store?.getItem(key) ?? "";
    } catch {
      return "";
    }
  }
}

function safe<T>(get: () => T): T | null {
  try {
    return get();
  } catch {
    return null;
  }
}
