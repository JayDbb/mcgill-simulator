# FEAT-309 Same-device online presence

Status: [ ]  # {owner:brik}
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

## Verification

Not started.
