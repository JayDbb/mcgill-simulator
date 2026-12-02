# Decision: snowballs now hurt, in a playful way (owner, 2026-12-02)

Earlier rule (my own brief to the snowball agents): snowballs have no hurt effect and no score. The owner decided to change it: a health bar and snowballs that lower it, with respawn, as the main gameplay.

Options: (1) keep snowballs harmless; (2) a Snow fight mode with health, hits, respawn and campus students fighting back, opt-in, cartoon feedback only; (3) always-on hits. Chosen: 2, by the owner. Reason: fun and a clear goal. Safety limits kept: cartoon snow splat only, no blood or violence, opt-in, protection after respawn, online play only with consent, server authority and moderation decided (SEC-301) before it opens. Reverse: set the mode off by default or remove the health rules in src/snowfight/ (the snowball itself keeps working).

## Owner decision 2026-12-02: ON by default offline in snow

The owner wants snowball fighting as the main gameplay. Offline, when the season is winter or it snows, the health bar shows and up to 3 easy opponents appear after 20 s of calm (tip: "Snow fight: students will throw back. Click to throw"). Toggle in the quick menu, remembered in localStorage (mcgill.snowfight), one-click off. Online it stays opt-in and off unless chosen (FEAT-307 is separate). Only opponent snowballs lower health (rules.hitPlayer is the only writer). Reverse: set SNOW_FIGHT_DEFAULT_ON to false in src/snowfight/fight.ts.
