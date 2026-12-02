# UX-204 Campus life stays at medium

Status: [Q]
Updated: 2026-12-02
Tasktree path: phases/p2-polish/TASKTREE.md

Owner: Justin's lane.

## Decision

The owner, 2026-12-02: campus life is always medium, from cars to people. It does not follow the graphics quality setting.

`src/ui/displaySettings.ts` defaults `lifeDensity` to `"auto"`, and `resolveAmbientDensity` then picks low, medium, or high from the quality preset. Change the default to `"medium"` and keep it there. A saved `"auto"`, `"low"`, or `"high"` from an older visit should also come up as medium. Reduced motion still turns life off.

There are walkers and squirrels (`src/life/ambientWalkers.ts`, medium is 20 students and 10 squirrels). There are no cars. Add a small number of original cars on mapped roads at that same medium density: simple bodies, no logos, no readable plates. They stay at that count on every quality preset.

## Done when

A low-quality and a high-quality session both show the medium crowd and the cars. Reduced motion shows neither. A test covers the default.
