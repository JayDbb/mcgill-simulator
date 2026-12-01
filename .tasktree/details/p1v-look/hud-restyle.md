# ART-110 HUD and menu restyle

Status: [x]
Updated: 2026-12-01
Tasktree path: phases/p1v-look/TASKTREE.md

## Goal

A quiet HUD that lets the campus show.

## Done When

Default play shows no debug panel; HUD is readable in English and French at 720p and phone width.

## Notes

- ART-110.1 [B]: smoke expects `#debug` visible then Backquote hides; needs a smoke update under TEST-501 before hide-by-default can land.
- ART-110.2: compact EN/FR help via `HelpHint`; ink fades after 5 s idle.
- ART-110.3: Heure bleue CSS tokens; area banner left accent bar + uppercase; HUD time/weather readout restyled.
- ART-110.4: Credits toggle collapses elevation/affiliation; map attribution + language stay on the bar.
- ART-110.5: skipped until ART-108 is [x] on origin/main.

## Verification

- ART-110.2: check + smoke + reviewer APPROVE → [Q].
- ART-110.3: check + smoke + reviewer APPROVE → [Q].
- ART-110.4: check + smoke + reviewer APPROVE → [Q].
- Parent close (2026-12-01): children .1–.5 all [x]; check+smoke green; independent reviewer APPROVE → [x].

