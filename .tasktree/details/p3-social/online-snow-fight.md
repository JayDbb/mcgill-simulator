# FEAT-307 Online snow fight: challenge arenas

Status: [Q]  # {owner:brik}
Updated: 2026-12-03
Tasktree path: phases/p3-social/TASKTREE.md

Owner: Brik's lane by owner request (2026-12-02). Justin is out of tokens; claim with `{owner:brik}`. You may edit `server/`, `src/net/`, `src/snowfight/`, and the small UI needed for invite/join. Reuse the offline rules in `src/snowfight/` (FEAT-226). Do not publish online hits until SEC-301 moderation is decided. Do not deploy.

**Superseded 2026-12-03 (owner): no invite, no arena, no joining.** Online snow fights are a free-for-all inside a room: a ball thrown at another player who has not muted fights hits them; the server still decides hits, health, knock-out and respawn (`src/snowfight/roomFight.ts`); blocked pairs and muted players are never hit; the mute-all-fights button stays. The invite, arena, team and capacity sections below are the old design, kept for history. Spec: `docs/multiplayer-snowfight-events.md`.

## Goal

Online snowballs that hurt only happen inside an agreed snow fight. Strangers walking the campus are not hit by default. A fight starts only when someone accepts a challenge. Accepting moves both people to a Lower Field arena with temporary snow cover, where later joiners are put on an existing team. Several arenas exist so one lawn does not fill up.

## Owner rules (2026-12-02)

- Snow fights do not just happen. A player must agree.
- Accepting a challenge brings both players to the Lower Field.
- That spot has makeshift snow obstacles for the fight.
- Other people may join. A joiner is placed on a team of one of the players already fighting.
- More than one fight spot exists, because one spot can get overcrowded.

## Challenge and consent

- Default online: no peer can hurt you with a snowball.
- One player invites another nearby (reuse the tag-ask pattern: ask / yes / no with a short timeout).
- Only an accepted invite starts a fight. Declining or timing out leaves both on the campus with no damage.
- Blocked, muted, or hidden players cannot invite you, and you cannot invite them. Their snowballs stay hidden.
- Leaving the fight, the arena, or the room ends your fight state and restores free roam. A last player leaving ends the match.
- A mute-all-fights control still exists for people who want zero invites.

## Arenas

- Place several named arenas on or beside the Lower Field (at least three to start). Each has two team spawn pads, a soft boundary, and temporary snow mounds / walls that exist only while a match is live.
- When a challenge is accepted, the server picks an arena that is empty or under a soft capacity. Prefer an empty one. If every arena is full, refuse the accept with a clear message and keep both players free.
- Teleport both players with the existing safe teleport path. The server is the authority for who is in which arena and on which team.
- A spectator on the campus who is not in the match cannot be hit by match snowballs, and match players cannot be hit by campus throws.

## Teams and joining

- The first accepted challenge creates team A (challenger) and team B (accepter).
- Someone who wants to join an open match asks to join. The server assigns them to the smaller team, or alternates if the sides are even. They teleport to that team's pad.
- Friendly fire is off inside a match. Only the other team takes damage.
- Soft cap per arena (suggest 8 total, 4 per team). Over the cap, join is refused and the UI can point them at another open arena or at starting a new challenge.

## Combat (unchanged intent)

- The server decides hits: position and time, line of sight, range, rate limits, damage. The client only predicts.
- Messages stay small: throw and hit with id, thrower, position, direction, power. Health is per player on the server. Respawn is a server event at a safe pad with short protection.
- Cartoon feedback only. No humiliating kill feed. A gentle local scoreboard (hits landed, times snowed under) is enough.
- Reuse `src/snowfight/` for shared numbers so offline and online agree.

## World work

- Arena pads and obstacle footprints can live next to Lower Field landmarks. Keep props temporary (shown only for an active match) so free roam is unchanged.
- If a mesh change is needed under `src/render/`, keep it tiny and note it in `.tasktree/journal.md` for Brik.

## Done when

- Free roam online never applies peer snowball damage without an accepted fight.
- Accept moves both players to an arena with snow obstacles; refuse and timeout do nothing harmful.
- A third player can join and lands on an existing team at that arena's pad.
- A second concurrent fight can open in another arena when the first is occupied.
- Block / mute / hide still hold. Server authority and rate limits hold.
- Tests cover invite accept/refuse, arena pick, team assign, capacity refuse, and "no damage outside a match."

## Verification

- Two sockets: invite, accept, both arrive in the same arena on opposite teams; a throw from A can register on B and not on a free-roam guest.
- A third socket joins and is assigned to a team; a fourth arena opens when the first is at capacity or a new pair challenges while the first match is live.
- Unit tests for assignment and capacity. No deploy.
