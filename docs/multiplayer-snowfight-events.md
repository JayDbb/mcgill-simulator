# Online snow fight: WebSocket events (FEAT-307 spec)

Status: spec. Implemented now: the opt-in flag (`fight`) and a visual-only `throw` relay, both behind `SERVER_SNOWFIGHT_ENABLED=true` (off by default; when off the messages are accepted and ignored, never an error or a strike). **Hits are not implemented and PvP stays off**: hits remain local-NPC only (`src/snowfight/`). Everything else below is the agreed shape for FEAT-307, blocked on the owner decisions in `docs/multiplayer-feature-matrix.md`.

Rules shared with the offline game live in `src/snowfight/rules.ts` (`FIGHT`, `applyHit`, `respawnPoint`, `damageForSize`); the server imports them, so client and server agree. Authority: the server owns health, protection and respawn; a client only predicts. Every message is JSON under 1 KB (`MAX_WS_MESSAGE_BYTES`); these are under 130 bytes. Same room, same `PROTOCOL_VERSION 1`: new `t` values only, so old clients ignore what they do not know. Angles are radians, lengths metres, rounded by the sender (x, y, z to 0.1; yaw, pitch, p to 0.01).

Capabilities: `welcome` carries `caps`, which lists `fight` and `throw` only while the server flag is on (and `activity` always). The client sends `fight` (from its Snow fight setting) and `throw` (when a ball leaves the hand) only for advertised caps and draws a relayed `throw` only then, so nothing shows with the flag off and an old server, whose welcome has no `caps`, is never sent an unknown message. Deploy the server before the client.

## Client to server

| Message | Meaning | Server checks |
|---|---|---|
| `{"t":"fight","on":true}` | Opt in or out of the snow fight. Default off on every connection; never remembered by the server. | Flag on. Rebroadcast to roommates only on a change. |
| `{"t":"throw","x":..,"y":..,"z":..,"yaw":..,"pitch":..,"p":0.8}` | A ball left the hand: origin, camera yaw and pitch, power 0..1 (the `size` of `ThrowEvent`). | Flag on, sender opted in, origin within 4 m horizontally and 6 m vertically of the sender's last accepted pose, bucket of 4 per 3 s, finite numbers in range. Otherwise dropped silently. |

## Server to client

| Message | Meaning |
|---|---|
| `{"t":"fight","id":7,"on":true}` | Peer `id` changed the flag. Also `fight:true` on a `PeerInfo` in `welcome` and `join` while it is on. |
| `{"t":"throw","from":7,"x":..,"y":..,"z":..,"yaw":..,"pitch":..,"p":0.8}` | Visual only: draw a ball flying from that origin, puffing on walls (the local snowball code, no hit test). Sent only to roommates who also opted in and who neither side has blocked or hidden. |

## Reserved for the hit phase (not implemented)

All server to client, `eid` is the room's counting event id and `ts` the fight clock in seconds, as in `EventLog`.

| Message | Meaning |
|---|---|
| `{"t":"hit","eid":41,"by":7,"target":9,"dmg":14,"hp":86,"from":2.1}` | Server decided a hit (`applyHit`). Sent to the target, the thrower and opted-in roommates in range. `hp` is a bar fraction for display; no health numbers or text on screen (cartoon feedback). |
| `{"t":"knockout","eid":42,"by":7,"target":9}` | Target is snowed under for `FIGHT.snowedSeconds`; it cannot act. Shown as the sit pose (activity code 9). No kill-feed text. |
| `{"t":"respawn","eid":43,"target":9,"x":..,"z":..}` | Target is up at `respawnPoint` (at least 18 m from throwers), with `FIGHT.respawnGrace` protection. The server also checks the new pose against this point. |

Hit decision, all on the server: both players opted in and neither blocked, muted or hiding the other; ball age and travel within `SNOWBALL.maxRange` (80 m) and `SNOWBALL.speed`; line of sight against the same collision world; target pose within a radius at the ball's time (lag-compensated by at most 200 ms); target not protected (`hitGrace`, `respawnGrace`) and not down; thrower rate limit. A client `hit` message is never accepted; a client cannot send `knockout` or `respawn` either.

## Mute, block, hide

- Blocked or hidden players: no `fight`, `throw`, `hit` between them, in either direction (the same `sees()` check as poses and chat; a block removes them from the room list).
- "Hide players" on the receiving client: `throw` from hidden peers is not drawn (the peer avatar pool already draws nothing for them).
- Mute all fights (client switch, planned): the client stops drawing `throw` and sends `fight:false`; nothing is sent to the server for it.
- Only opted-in players can ever be hit. The opt-in is visible to peers through the flag, and the HUD shows the player that it is on.

## Remaining for FEAT-307

Server-side `Fighter` per opted-in peer, the hit pipeline above, a client toggle that sends `fight`, drawing a received `throw` (the pure ball code in `src/activities/snowball.ts` can take a remote ball), the server's safe respawn, tests for hit authority and for blocked pairs, and the owner decisions (consent text, moderation of grief, age gate). Not enabled anywhere until SEC-301 is decided.
