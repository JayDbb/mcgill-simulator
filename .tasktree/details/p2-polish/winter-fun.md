# FEAT-225: More winter fun

Build a snowman (roll snow, stack, accessories from a short palette; persists locally), and a campus tour with short texts we write ourselves (no copying), using the wayfinding marker; no McGill claims.

## Verification (2026-12-02, brik-swarm)

Built under `src/winterfun/` on the feature registry. Verified in headless Chrome with `node tests/winter-fun.browser.ts` (after `npm run build`): snowman rolled, stacked to three balls and dressed from the quick menu with real keys, kept across a reload, hidden in summer and back in winter; tour of 8 stops with the wayfinding marker moving to the next stop, arrival cards in English and French, progress kept across a reload; touch (390x844) Snowman, Dress and Tour buttons. `tests/winter-fun.test.ts` (19 tests) covers the rules, storage parsing and that all 8 stops resolve on the real pack. `tests/hud-layout.browser.ts` and `tests/features-menu.browser.ts` still pass. Not verified: the full suite and smoke, a read of the tour texts by a native speaker, a real touch device. Needs an independent reviewer before `[x]`.
