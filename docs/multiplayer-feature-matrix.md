# Multiplayer feature matrix

Owner request 2026-12-02: all features must work with multiplayer over the WebSocket. This lists, per feature, what a peer sees today, what the server accepts, what is local only by design, and the gap. Wire basics: one binary 16-byte pose frame (`src/player/poseCodec.ts`, about 12 per second, relayed with a 4-byte peer id) plus small JSON controls (`src/net/protocol.ts`, under 1 KB). The server checks plausibility (`src/player/plausibility.ts`) but trusts nothing else. Multiplayer is off unless the player and the server turn it on; nothing is deployed.

Pose frame: x u16, z u16, y u16, yaw u16, flags u8 (mode 2 bits, anim 4 bits, mounted, rideAvailable), pad u8, verticalSpeed i16, **activity u8 (byte 12, new)**, reserved u8, unused u16. The activity table is `src/player/poseActivity.ts`: 0 none, 1 sled, 2 ski downhill, 3 ski cross-country, 4 fly, 5 glider, 6 tennis, 7 wave, 8 cheer, 9 sit, 10 snow angel, 11 throwing, 12 packing a snowball. Old clients send 0 and ignore the byte; the server zeroes unknown codes in the relay.

Legend: **Done** works for peers now; **Local** local only by design; **Gap** missing, with the fix.

| Feature | What peers see | What the server accepts | Status and gap |
|---|---|---|---|
| Walk, sprint | Interpolated walking and running clips (decoded anim) | Sprint 7 m/s x 1.35 + 1.5 m slack per step, and a one-second window so small hops do not add up | Done |
| Jump, fall, land | Jump and fall clips; vertical speed | Ascent up to jumpSpeed x 1.25 + step height | Done |
| Climb, ledge hang | Climb clip (hang is sent as climb, wall-run as a mode slot) | Same limits | Done; hang and roll are drawn as climb and ground (wire has 4 mode slots) |
| Bike | Bike pose, mounted flag, and the bike mesh (the local `bikeMesh.ts`, wheels turned from the distance the peer moved) | Bike max speed 11 x 1.35; a mount change over more than 4 m in under 0.25 s is rejected | Done. At most 2 peers get a bike mesh at once (nearest first, one draw call each, created on first use); more riders are seated without it |
| Sled | Seated sled pose and the sled mesh (activity 1; one shared instanced mesh, up to 8) | Sled max 10 m/s x 1.35 (inside the walking margin, so it always passed) | Done |
| Ski downhill and cross-country | Ski stance, pole push, lean, and skis, poles and baskets (activities 2 and 3; the local `gearBoxes` as one shared instanced mesh, up to 5 skiers) | Ski max 18 m/s x 1.35, vertical too; teleports still rejected | Done. Snow spray is not drawn for peers |
| Free flight (aircraft pose) | Flat flying pose with pitch (new, activity 4); poses were not sent while flying before, so peers saw a frozen avatar | Flight max 40 m/s x 1.35, vertical too, teleports rejected | Done (upload no longer suppressed in `src/main.ts`) |
| Glider and Fun Mode abilities (web zip, roll, charge jump) | Activity 5 (sent while the canopy is held open in the air) draws a canopy; air mode and fall clip; roll is sent as ground | A client with Fun Mode on sends `{"t":"fun","on":true}` (only if `welcome.caps` has `fun`, again after a reconnect); the server then applies the Fun Mode limits (`fun: true`, roll, web zip and charge jump speeds) to that peer only, everyone else keeps the strict limit; teleports fail for both | Done. Roll and zip still look like running to peers |
| Emotes (wave, cheer, sit) | The same emote pose (new, activities 7 to 9) | Nothing extra | Done |
| Snow angel | Lying pose (activity 10) | Nothing extra | Pose Done. Local: the imprint in the snow is not shared. Fix (optional): an `imprint` message, owner decision on persistence |
| Snowball throw | Throw and packing arm poses (activities 11, 12), and the thrown ball: the client sends `throw` on release and draws a relayed `throw` as a harmless ball from the peer's feet along the aim (local ball code, puffs on walls, no hit) | Visual `throw` relay behind `SERVER_SNOWFIGHT_ENABLED` (off), opted-in peers only; the server advertises `fight` and `throw` in `welcome.caps` only when the flag is on, so with the flag off the client sends and draws nothing | Done behind the flag. Not drawn when players are hidden, the sender is muted (blocked senders are never relayed) or unknown |
| Snow fight health, hits, knock-out, respawn | Snowed-under shows as the sit pose for the local player only | Nothing: hits are local against NPC students | Local by design until FEAT-307; the opt-in flag exists. See `docs/multiplayer-snowfight-events.md`. Respawn now announces a teleport so it is not read as a speed hack |
| Tennis | Activity 6 while a match is on: racket in the right mitt and a looping ready stance with a swing every 2.6 s (the real swing is local, only the code is sent) | Nothing | Done. Play is offline against the machine; two-player tennis would need a new message set (not planned) |
| Snowman, roll trail | Nothing | Nothing | Local by design (stored in this browser). Gap by choice: shared snowmen need persistence and moderation; owner decision |
| Passport, campus tour, Campus Dash | Nothing, except Dash results | Dash results to the leaderboard API (regular mode, own account) | Local by design; the dash leaderboard is server-side already |
| Photo mode | Nothing (camera only) | Nothing | Local by design |
| First-person view | Peers still see your whole body | Nothing | Local by design |
| Share link | Nothing | Nothing | Local by design (the link carries a start point, not a room). Gap: a room parameter would let friends land together; owner decision |
| Random spawn, map teleport, photo-mode place, respawn | A jump of the avatar | `teleport` control, then the next pose is accepted; limited to 1 per 10 s | Done, with two missing calls added (snow fight respawn, photo-mode place). Risk: a rejected teleport leaves the history in place and later poses stay implausible until the next allowed teleport; fix on the server side: accept the first pose after a rejected teleport as a teleport when the client was silent for 5 s or more |
| Character look, name | Saved outfit and name on the avatar and label | `hello` and `profile` with a look code (validated) | Done |
| Chat (nearby, campus) | Speech bubbles and chat panel | `say` within 40 m, `g` room wide, sanitised, rate limited, blocks respected | Done |
| Tag (Regular) | Prompt, "it" state, results | Server-owned `TagArena`, Regular only (`fun:false`) | Done; Fun tag waits for the Fun Mode decision |
| Block, hide, report | Blocked players vanish both ways; Hide players draws none | Per-pair `sees()` | Done |

## Where the pose activity is trusted

The activity code buys speed: a modified client could claim "fly" always and move at 54 m/s. That is bounded (teleports still fail, nothing is decided by position) and the same trust as every pose, but a leaderboard or a snow fight hit must never rely on it. Checks that could be added later: a flight or ski claim only valid while above or on terrain that allows it, or from the point where a take-off or ski spot was entered.

## Compatibility

New client on an old server: the old validator rejects any pose with a non-zero byte 12 as malformed (a strike, then disconnect after repeats), and an unknown `fight` or `throw` is a bad message. To degrade gracefully, the server lists what it understands in `welcome.caps` (`activity` always; `fight` and `throw` only with `SERVER_SNOWFIGHT_ENABLED=true`; constants `CAPS` in `src/net/protocol.ts`) and the client sends the activity byte, `fight` and `throw` only for advertised caps. A welcome without `caps` is an old server: the client sends activity 0 and no fight or throw, so no strikes. Peers still draw each other (as before) from what they receive. **Deploy order: server first, then the web client** (both ship from this repository). Old client on the new server: byte 12 is 0, so behaviour is as before.

## Left for FEAT-307 (online snow fight)

Server `Fighter` per opted-in peer, the hit pipeline and events in `docs/multiplayer-snowfight-events.md`, spawn protection by distance, lag-compensated hit checks, tests for blocked pairs, and a mute-all-fights switch.

## Owner decisions needed

1. Moderation of fight grief (reports, mute, cool-downs) and whether fights are limited to McGill-verified players or open to guests.
2. Consent: the wording of the opt-in, an age gate (the account already needs 14 or older), a reminder that it is on.
3. Fun Mode online: allowed in Regular rooms (speeds and flight), or only in Fun tag.
4. Shared things: snow angels, snowmen, a room link, two-player tennis.
5. Turning on `SERVER_SNOWFIGHT_ENABLED` anywhere beyond local tests.
