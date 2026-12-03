# FEAT-309 Same-device online presence

Status: [Q]  # {owner:brik}
Updated: 2026-12-03
Tasktree path: phases/p3-social/TASKTREE.md

Owner: Brik's lane by owner request (2026-12-03). Claim with `{owner:brik}`. You may edit `server/`, `src/net/`, and the small client join path needed for a stable guest identity. Rest of multiplayer product work stays Justin's unless the owner says otherwise. Do not deploy.

## Goal

When one person on one physical device joins the online campus, the room must show **one** player for them — not a new peer for every browser, tab profile, or private window they open on that device.

Today each WebSocket welcome creates a fresh guest. Opening Chrome and Safari, or a normal window and an Incognito/Private window, draws multiple avatars for the same person. The owner wants that to stop, including across different browsers and private modes.

## Hard rules

- No covert browser fingerprinting (canvas, audio, fonts, WebGL hashes, and the like). That conflicts with the project's privacy stance and SEC-301.
- Do not use raw IP alone as identity (shared NAT, campus Wi‑Fi, mobile carriers).
- Do not put long-lived secrets in URLs or logs.
- Offline single-player must still work with no server and no network until the player turns Online on.
- Signed-in accounts already share one `publicId`; this task is about **guests** (and any mix of guest + signed-in that would otherwise double them).

## Approaches to investigate (pick one that meets the goal)

1. **Platform authenticator / passkey-backed device credential** that several browsers on the same machine can present, so the server maps reconnects to one guest `publicId`. Private windows may still fail if the OS withholds the authenticator — document that limit honestly if it cannot be fixed without fingerprinting.
2. **Signed-in account required for presence** on the public host, so identity is the account. Only acceptable if guests remain welcome offline and the owner accepts that anonymous multiplayer ends.
3. **Explicit "this is still me" recover flow** (short code, QR between browsers on the same desk, or similar) if (1) cannot cover private windows. Must be usable without SMTP if SMTP is unset.

If the only way to meet "including Incognito across browsers" is covert fingerprinting, stop and open a `#decision` instead of shipping it. Record the decision in this file.

## Done when

- Two browsers on one machine, joining the same room as guests, show as **one** peer (or the second join takes over / replaces the first under clear rules — not two simultaneous bodies for the same person).
- A private/incognito window on that same device does not add a second simultaneous body when a solution exists under the hard rules; otherwise the remaining gap is written here and accepted by a `#decision`.
- Refresh / reconnect on the same browser still recovers the same guest when the previous socket is gone (no orphan pile of ghosts for one person).
- Unit or real-socket tests cover: replace-on-reconnect, no double body for the chosen credential path, and rejection of forged device claims.
- Docs name what works, what does not (especially private windows), and what is stored on the server.

## Decision (#decision, FEAT-309.1), 2026-12-03

**Chosen: option 1 (WebAuthn device credential) plus option 3 (pairing code, works with SMTP unset). Option 2 (account required) rejected. Covert fingerprinting rejected.**

Options considered:
1. WebAuthn passkey. The server issues a random single-use challenge, the authenticator signs it, the server verifies against a stored public key and maps the credential id to one guest `publicId`. Browsers on one OS account that share a passkey store (Windows Hello, iCloud Keychain, Google Password Manager sync) present the same credential. Fits the hard rules: no fingerprint, no IP, only a credential id and public key stored.
2. Account required for presence. Not chosen: ends anonymous multiplayer and needs SMTP, which is unset on the public host.
3. Pairing code between browsers. Chosen for what (1) cannot reach: an 8-character single-use code valid 5 minutes, issued over the WebSocket to an already-joined device guest and claimed over HTTP.
4. Fingerprinting (canvas, audio, fonts, WebGL, IP). Rejected by the hard rules and SEC-301.

**Honest limit: "the same device in a private window with no passkey and no code" is impossible without fingerprinting.** A private window has no storage shared with the normal window by design, and the only link left would be a hardware or network trait. So a private window works only when the browser and OS let it reach the device passkey (not guaranteed, decided by the vendor), or when the person pairs it with a code. Without either, a private window is an ordinary second guest, and the gap is accepted by this decision.

Reason: the simplest reversible combination that meets the goal honestly. The two paths are additive (caps `device`, optional `hello.dev`), so an older client or server is unaffected.

Reverse: remove `device` from `Gateway.caps()` and the `/api/mp/device/` routes (clients then fall back to ephemeral guests), drop the `devices` table (`DROP TABLE devices`), and delete `server/device.ts`, `src/net/deviceIdentity.ts`, `src/ui/deviceSettings.ts`. Nothing else depends on them.

Also changed: a window that was replaced (close code 4009) no longer reconnects and takes the body back; this also stops two windows of one signed-in account from fighting.

Docs: [docs/same-device-presence.md](../../../docs/same-device-presence.md) (what works, what does not, what is stored).

## Verification

Done (2026-12-03):
- `tests/server-device-presence.test.ts`: real-socket tests against a real server with a software WebAuthn authenticator (ES256): register, second browser takes over (no double body, same guest id and name, `leave` then `join` seen by an observer), reconnect with the rotated ticket after the socket is gone, single-use ticket, ticket kept when the room is full, forged signature, unknown credential, replayed challenge, made-up challenge, rolled-back counter, wrong origin, wrong relying party, wrong ceremony type, unknown fields, a stranger cannot take another guest, pairing code (single use, expiry, guess limit, replaces first body), linking a second credential only with a valid ticket, storage contents and 90-day retention.
- `tests/net-device-identity.test.ts`: client hello carries `dev` only with a ticket and never beside a session token, ticket rotation across reconnect, replaced window stays closed, refused ticket dropped, pairing code, DeviceIdentity with fake credentials (never calls the authenticator unless turned on).

Unverified: no real browser, no real passkey or platform authenticator, no private-window run, no screenshot of the Online tab buttons, no independent reviewer. Attestation is not checked (`none`), by design. A real authenticator may send a signature counter of 0 always (accepted) or an RSA key (supported by the same verify call, untested).
