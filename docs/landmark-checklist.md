# Landmark checklist

Before you push a hand-built landmark (or a change to one):

1. Every collision prism has a drawn surface at its lid (`kit.cap` or a roof), and every low prism that is not a wall is a `kit.floor`; a prism that hangs above the ground on a slope is skipped by the game, so use `"ground"` as its base.
2. A landmark that replaces no building needs `needs: [...]` (ids of buildings beside it), so it is built only where the pack has them.
3. Stay inside the triangle tier (`tests/landmark-weather.test.ts`); fences and nets are thin barriers (`barrier`, `passRays`).
4. Run `npx vitest run tests/landmarks.test.ts tests/world-fuzz.test.ts tests/camera-fuzz.test.ts tests/world-slopes.test.ts`, one file at a time.
5. Move anything the new prisms now cover: props (`npm run props:build`), bike racks, sled spots, paths.
6. Last, `UPDATE_GOLDEN=1 npx vitest run tests/golden.test.ts`, then `flock /tmp/mcgill-check.lock -c 'timeout 1500 npm run check'` before you push.
