# Landmark checklist

**Before you push a landmark, run `npm run landmarks:ready`.** It runs tsc, eslint, and the landmark tests (`landmarks`, `landmark-weather`, `triangle-budget`, `camera-fuzz`, `world-fuzz`, `barriers-routes`, `golden`) in order and stops at the first failure with the fix to make. `npm run landmarks:ready -- --fix` first regenerates the goldens and prints what changed; commit `tests/golden/` with the landmark. CI runs the same steps first in a 'Landmark checks' step.

Before you push a hand-built landmark (or a change to one):

1. Every collision prism has a drawn surface at its lid (`kit.cap` or a roof), and every low prism that is not a wall is a `kit.floor`; a prism that hangs above the ground on a slope is skipped by the game, so use `"ground"` as its base.
2. A landmark that replaces no building needs `needs: [...]` (ids of buildings beside it), so it is built only where the pack has them.
3. Stay inside the triangle tier (`tests/landmark-weather.test.ts`); fences and nets are thin barriers (`barrier`, `passRays`).
4. Run `npx vitest run tests/landmarks.test.ts tests/world-fuzz.test.ts tests/camera-fuzz.test.ts tests/world-slopes.test.ts`, one file at a time.
5. Move anything the new prisms now cover: props (`npm run props:build`), bike racks, sled spots, paths.
6. Last, `UPDATE_GOLDEN=1 npx vitest run tests/golden.test.ts`, then `flock /tmp/mcgill-check.lock -c 'timeout 1500 npm run check'` before you push.
