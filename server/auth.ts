/** Magic-link sign-in and sessions (SEC-302). Emails and tokens are never stored in the clear. */
import { createHash, createHmac, randomBytes } from "node:crypto";
import { POLICY_VERSION } from "../src/net/protocol.ts";
import type { Mailer } from "./mailer.ts";
import { mcgillEligibilityFromEmail } from "./mcgillEmail.ts";
import { RETENTION } from "./retention.ts";
import type { Storage, User } from "./storage/types.ts";

export const LOGIN_TOKEN_MS = 15 * 60_000;
export const SESSION_MS = 30 * 24 * 60 * 60_000;

export const newToken = (): string => randomBytes(32).toString("base64url");
/** Tokens are long and random, so a plain hash keeps a copied database from being used to sign in. */
export const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");
/** Keyed, because email addresses are guessable. */
export const hashEmail = (secret: string, email: string): string => createHmac("sha256", secret).update(email).digest("hex");

export interface AuthDeps {
  storage: Storage;
  mailer: Mailer;
  secret: string;
  publicUrl: string;
  now: () => number;
}

export async function startSignIn(deps: AuthDeps, email: string): Promise<void> {
  const emailHash = hashEmail(deps.secret, email);
  const now = deps.now();
  // A banned address gets no link; the caller's response is the same either way.
  if (await deps.storage.activeBan(emailHash, now)) return;
  const token = newToken();
  // Domain check while the raw address is still available; only the result is kept.
  await deps.storage.putLoginToken({
    tokenHash: hashToken(token),
    emailHash,
    mcgillEligibility: mcgillEligibilityFromEmail(email),
    policyVersion: POLICY_VERSION,
    createdAt: now,
    expiresAt: now + LOGIN_TOKEN_MS,
  });
  // The fragment is not sent to web servers, so the token stays out of their logs.
  await deps.mailer.sendSignInLink(email, `${deps.publicUrl}/#signin=${token}`);
}

export async function finishSignIn(deps: AuthDeps, token: string): Promise<{ session: string; user: User } | null> {
  const now = deps.now();
  const login = await deps.storage.takeLoginToken(hashToken(token), now);
  if (!login || (await deps.storage.activeBan(login.emailHash, now))) return null;
  const user = await deps.storage.findOrCreateUser({
    publicId: randomBytes(16).toString("base64url"),
    emailHash: login.emailHash,
    displayName: `Visitor ${randomBytes(3).toString("hex")}`,
    role: "user",
    mcgillEligibility: login.mcgillEligibility,
    presenceOptIn: false,
    policyVersion: login.policyVersion,
    ageAttestedAt: login.createdAt,
    createdAt: now,
    lastSeenAt: now,
  });
  const session = newToken();
  await deps.storage.createSession({
    tokenHash: hashToken(session),
    userId: user.id,
    createdAt: now,
    lastUsedAt: now,
    expiresAt: now + SESSION_MS,
  });
  return { session, user };
}

/** The signed-in, unbanned user for a session token hash, or null. */
export async function sessionUser(deps: Pick<AuthDeps, "storage" | "now">, tokenHash: string): Promise<User | null> {
  const now = deps.now();
  const user = await deps.storage.useSession(tokenHash, now, RETENTION.sessionIdleMs);
  if (!user || (await deps.storage.activeBan(user.emailHash, now))) return null;
  return user;
}
