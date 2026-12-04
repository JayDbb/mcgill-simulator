# Online snow fight: WebSocket events (FEAT-307)

Status: implemented, **on by default** (`SERVER_SNOWFIGHT_ENABLED=false` turns it off: every message below is then accepted and ignored, never an error or a strike, and `welcome.caps` lacks `match`). No browser run of this feature has been done yet.

## Rules (owner, 2026-12-03: no invite)

- No invite, no accept, no arena, no joining. Every player in a room who has not muted fights is a fighter (free for all). Throwing a snowball at another player in the same room hits them and lowers their health bar.
- The server decides everything (`src/snowfight/roomFight.ts`): the ball's origin comes from the server's copy of the thrower's pose, flight uses the offline `SNOWBALL` physics, hits use `applyHit`/`damageForSize` (`src/snowfight/rules.ts`). A fighter who is knocked out sits in the snow for `FIGHT.snowedSeconds` and stands up where they fell with `FIGHT.respawnGrace` protection. A new fighter starts protected.
- A player is a fighter only after the client sends `fightmute` with `on: false`, which it does after every welcome. An old client never does, so it can neither hit nor be hit.
- Blocked pairs never hit each other (a ball flies through the blocked player and may hit someone behind). `fightmute` with `on: true` (the mute-all-fights button; hiding other players counts too) removes the player: they neither hit nor are hit, and their throws are dropped. Players in other rooms are never hit.
- Cartoon feedback only: no kill feed, no numbers on screen (`hp` drives the bar).

Same room, same `PROTOCOL_VERSION 1`. Every message is JSON under 1 KB. Rate limits: the control bucket for everything, the throw bucket (4 per 3 s) for throws.

## Client to server

| Message | Meaning |
|---|---|
| `{"t":"fightmute","on":false}` / `{"t":"fightmute","on":true}` | Take part in fights / mute all fights, for this connection (not stored). Sent after every welcome and when the choice changes. |
| `{"t":"throw","x":..,"y":..,"z":..,"yaw":..,"pitch":..,"p":0.8}` | A ball left the hand; x, y, z must be within 4 m / 6 m of the server's last pose. Dropped silently from a non-fighter. |
| `{"t":"fight","on":..}`, `fightask`, `fightyes`, `fightno`, `fightjoin`, `fightleave` | Old opt-in and invite messages of cached clients: still parsed, ignored. |

## Server to client

`throw {from,...}` (to fighters who are not blocked or muted either way), `hit {eid,by,target,dmg,hp,from}` and `knockout {eid,by,target}` (to the thrower and the target), `respawn {eid,target}` (to the target). The invite messages (`fightask`, `fightnote`, `fightstart`, `fightteam`, `fightleft`, `fightend`) are gone.

## Known limits

- Hits use each target's latest accepted pose (no lag compensation) and the server has no terrain or building model: only the ground at the thrower's feet height stops a ball, so a ball can hit someone behind a wall that the thrower's own screen shows it splatting on.
- A locally muted player (client-side mute) can still hit you; only blocks are known to the server.
- A throw needs snow (the local snowball rule); the default weather is winter with snow.
- Hit/knockout of *other* players is not drawn (only your own health bar reacts).
- Positions are still client claims, as for presence (`docs/multiplayer-feature-matrix.md`).
