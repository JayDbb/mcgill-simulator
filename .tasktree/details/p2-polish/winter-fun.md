# FEAT-225: More winter fun

Build a snowman (roll snow, stack, accessories from a short palette; persists locally), and a campus tour with short texts we write ourselves (no copying), using the wayfinding marker; no McGill claims.

## Verification (2026-12-02, brik-swarm)

Built under `src/winterfun/` on the feature registry. Verified in headless Chrome with `node tests/winter-fun.browser.ts` (after `npm run build`): snowman rolled, stacked to three balls and dressed from the quick menu with real keys, kept across a reload, hidden in summer and back in winter; tour of 8 stops with the wayfinding marker moving to the next stop, arrival cards in English and French, progress kept across a reload; touch (390x844) Snowman, Dress and Tour buttons. `tests/winter-fun.test.ts` (19 tests) covers the rules, storage parsing and that all 8 stops resolve on the real pack. `tests/hud-layout.browser.ts` and `tests/features-menu.browser.ts` still pass. Not verified: the full suite and smoke, a read of the tour texts by a native speaker, a real touch device. Needs an independent reviewer before `[x]`.

## Independent review (2026-12-02): approved

A fresh reviewer who did not write the work ran `npx vitest run tests/winter-fun.test.ts tests/features-registry.test.ts` (32 passed), `npm run lint`, `npm run typecheck`, `npm run build` and `node tests/winter-fun.browser.ts` (every step ok, no page or console errors), looked at the screenshots (snowman reads as a snowman; the tour card fits at 1280x720 and 390x844; French correct and no official-status claims or logos) and read all 8 tour cards in both languages (no factual errors, nothing sounding copied). It found no network access in `src/winterfun/`. Stays `[Q]`, not `[x]`: later-phase work waits for its gate (REL-001 is blocked). Not verified: full suite, smoke, a real touch device, a native French read.

Minor follow-ups from the review, none blocking:
1. `markerFor` in `tour.ts` freezes the localized stop name when the marker is set; switching language afterwards leaves the old language on the marker.
2. An open card is not re-rendered when the language changes (may be unreachable).
3. `wfStartNew` in `strings.ts` is unused.
4. The "SNOWMAN" touch label nearly clips at 390 px.
5. `snowmanBusy` (within 6 m of a snowman) disables E at a tour stop; the menu and the touch button still work.
6. `parseTour` validates against all stops while `Tour` uses only those that resolve in the pack (latent).
7. `parseSnowmen` does not de-duplicate ids.
Wording: "monument modelé à la main" reads better as "repère"; "Roddick Gates" and "Lower Field" stay in English in the French text.
