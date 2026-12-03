# Same-device online presence (FEAT-309)

Goal: one person on one device is one player online, not a new player in every browser or private window. Status: built, `[Q]`, **not run in a real browser or with a real passkey** (see Unverified). Not deployed.

## What a person can do

1. **Use this device as one player** (Settings, Online tab). The browser uses a WebAuthn passkey of the device. A passkey the device already offers (shared by browsers on the same OS account, or synced) is reused; otherwise one is created. Every browser that can reach the same passkey then joins as the **same guest** (same id and same name), and a second join replaces the first body.
2. **Pairing code**, for a browser that cannot reach the passkey (often a private window). In a window that is already online as the device guest, "Show a pairing code" gives 8 characters (`XXXX-XXXX`). In the other window, type it under "Join with this code". The code works once and for 5 minutes. It works with no email and no SMTP.
3. Refresh or a dropped connection: the tab keeps a rotating single-use ticket in `sessionStorage`, so it comes back as the same guest without asking the authenticator again. If the ticket is gone (server restarted, or an hour passed) and the passkey is enabled, the browser signs a fresh challenge.

Nothing changes offline or for a person who never turns this on: they join as an ordinary ephemeral guest, as before. Signed-in accounts already share one `publicId` and are unchanged.

## Rules the server enforces

- **Replace on reconnect:** a second join with the same device identity closes the first socket with code 4009 and takes over. The old window stays closed (it does not reconnect and fight for the body) and says so in the Online tab.
- **Forged or replayed claims are refused (HTTP 401):** the challenge is random, used once and expires in 2 minutes; the signature must verify against the stored public key (or, for a new credential, the key submitted, which proves possession only); the signed origin must be one of ours and the relying party hash must match its host; user presence must be set; a signature counter that does not move forward is rejected as a clone.
- **A made-up or reused ticket** closes the socket with 4001 (`unauthorized`). A ticket is not used up when the room turns out to be full, so the client can try the next room.
- A stranger registering their own credential gets a new guest id; they cannot become someone else's guest. A credential can be added to an existing guest only with a valid ticket from that guest.
- Rate limits: 20 device requests a minute per IP, 8 code claims a minute per IP.

## What the server stores

Table `devices`: credential id, public key (SPKI), a random guest id, signature counter, created and last-used time. No name, email, IP address, user agent or fingerprint. Rows idle for **90 days** are deleted (`deviceIdleMs`, [retention schedule](policy/retention-schedule.md)). Challenges, tickets and pairing codes live in memory only (tickets and codes are never written to disk or logs; tickets travel in the `hello` message body, never in a URL) and are gone after a restart. Attestation is `none`: the server does not learn the authenticator model.

In the browser: the credential id in `localStorage` (not a secret) and the rotating ticket in `sessionStorage`.

## Wire changes (additive)

- Server `caps` gains `device`. The welcome of a device guest carries `ticket`.
- Client `hello` may carry `dev` (a ticket), only sent when the client holds a ticket, which it can only get from a server that has the HTTP endpoints. An older server never sees the field.
- `pair` (client) and `paircode` (server) messages. HTTP: `POST /api/mp/device/challenge`, `/assert`, `/claim`.

## What does not work

- **Private windows are not guaranteed.** Whether a private window can reach the device passkey is decided by the browser and OS, not by this game. Some browsers refuse authenticators in private mode, and a passkey stored inside one browser's own profile (rather than the OS) is not visible to other browsers. Use the pairing code there.
- **Different browsers on different passkey stores** (for example a passkey kept only in Chrome's own store, and Safari) do not share a credential; link them with a pairing code. Linking is per browser: a private window that was paired has no credential of its own, so after its ticket expires it must be paired again.
- It needs HTTPS (or localhost) and a browser with WebAuthn.
- Two physical devices are two people. This is deliberate.
- Not done without fingerprinting, so not done: recognizing the same device in a private window with no passkey and no code. See the decision in `.tasktree/details/p3-social/same-device-presence.md`.
- One in-memory ticket store means a server restart or a second server instance behind a load balancer forgets tickets (a passkey assertion then replaces them; a pairing code must be requested again).
