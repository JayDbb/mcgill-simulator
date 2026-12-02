# FEAT-307: Online snow fight (Justin's lane)

Owner request 2026-12-02: snow fight as the main gameplay, also online. Requirements for the multiplayer lane (do not publish until SEC-301 moderation is decided):
- Opt-in: only players who switch on 'Snow fight' can be hit, and they can see it is on; default off online. Strangers cannot hit players who did not opt in.
- Blocked, muted and hidden players cannot hit you and you cannot hit them; hidden players' snowballs are not shown.
- The server decides hits (position and time plausibility, line of sight, range, rate limits, damage), the client only predicts; throw events and hit events as small messages (id, thrower, position, direction, power), health is per player on the server, respawn is a server event with a safe spawn and protection.
- No health numbers or kill feed text that humiliates: cartoon feedback, a gentle scoreboard (hits landed, times snowed under), optional and local to the room.
- Rate limits and anti-grief: no spawn camping (protection time and distance), a mute-all-fights switch.
- Reuse the offline module of FEAT-226 (src/snowfight/) for rules so client and server agree.
