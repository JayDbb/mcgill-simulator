# Online snow fight: WebSocket events (FEAT-307)

Status: implemented on the server and in the client, **off everywhere** behind `SERVER_SNOWFIGHT_ENABLED=true` (default off; when off every message below is accepted and ignored, never an error or a strike, and `welcome.caps` lacks `match`). Do not enable it publicly until SEC-301 moderation is decided. Not deployed.

## Rules (owner, 2026-12-02)

- No peer snowball damage in free roam. A fight starts only from an accepted invite; refusing or timing out leaves both free.
- Accept moves both players to a Lower Field arena (`src/snowfight/arenas.ts`, four arenas, each with two team pads and temporary snow mounds that stop balls and are solid while the match is live). The challenger is team A, the accepter team B.
- Someone can join an open match (`fightjoin`); the server puts them on the smaller team (alternating when even) and on that team's pad. Friendly fire is off.
- A new accepted pair gets an **empty** arena; none empty gives `arenas-full`. Soft cap 8 per match, 4 a side; over it, `match-full` with the other open arenas in `open`.
- The server decides everything inside a match: origin comes from the server's copy of the thrower's pose, ball flight uses the offline `SNOWBALL` physics, hits use `applyHit`/`damageForSize` (`src/snowfight/rules.ts`), the fallen get up on their own side with `FIGHT.respawnGrace` protection (`respawnPoint`). Only members of the same match, and only the other team, can be hit. A throw from free roam is dropped; match balls never reach free-roam players.
- Block, hide: no invite either way, a join into a match with a blocked player is refused, and a block raised mid-match removes the later joiner. Mute all fights (`fightmute`): no invites either way, a running match is left. Leaving, disconnecting or `fightmute` frees the player; the match ends with its last member.
- Cartoon feedback only: no kill feed, no numbers on screen (`hp` drives the bar).

Same room, same `PROTOCOL_VERSION 1`: new `t` values only. Every message is JSON under 1 KB. Rate limits: the control bucket for everything, the throw bucket (4 per 3 s) for throws; invites time out after 20 s, range 25 m.

## Client to server

| Message | Meaning |
|---|---|
| `{"t":"fightask","to":7}` | Invite someone nearby (≤ 25 m, visible, not muted). One pending per sender and per receiver. |
| `{"t":"fightyes","from":7}` / `{"t":"fightno","from":7}` | Answer an invite. Only yes starts a match. |
| `{"t":"fightjoin"}` / `{"t":"fightjoin","arena":"west"}` | Join an open match (named, or the one with the fewest fighters). |
| `{"t":"fightleave"}` | Leave the match. |
| `{"t":"fightmute","on":true}` | Mute all fights for this connection (not stored). |
| `{"t":"throw","x":..,"y":..,"z":..,"yaw":..,"pitch":..,"p":0.8}` | A ball left the hand inside a match; x, y, z must be within 4 m / 6 m of the server's last pose. Dropped silently from free roam. |
| `{"t":"fight","on":..}` | Old opt-in, still parsed and ignored. |

## Server to client

`fightask {from,name}`, `fightnote {code, open?}` (codes in `FightNote`: refused, timeout, not-nearby, busy, unavailable, muted, arenas-full, match-full, no-match, no-open-match, in-match, not-in-match), `fightstart {arena,team,x,z,yaw,roster}` (teleport to the pad and show the arena mounds), `fightteam {id,team}`, `fightleft {id}`, `fightend` (free roam again), `throw {from,...}` (members only), `hit {eid,by,target,dmg,hp,from}`, `knockout {eid,by,target}`, `respawn {eid,target,x,z}` (members only).

## Known limits

- Hits use each target's latest accepted pose (no lag compensation) and the server has no terrain model: mounds and the ground are tested against the thrower's feet height, fine on the flat arenas.
- Only the players in a match see the mounds; a bystander on the lawn does not.
- A match needs snow to throw (the local snowball rule); the default weather is winter with snow.
- Hit/knockout of *other* players is not drawn (only your own health bar reacts).
- Positions are still client claims, as for presence (`docs/multiplayer-feature-matrix.md`).
