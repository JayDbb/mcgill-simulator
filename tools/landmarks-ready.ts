/**
 * `npm run landmarks:ready`: the checks a landmark change must pass before it is pushed, in order,
 * stopping at the first failure with the fix to make. `--fix` first regenerates the goldens
 * (UPDATE_GOLDEN=1) and prints what changed, so the diff can be reviewed and committed.
 *
 * The same steps run first in CI (the 'Landmark checks' step in .github/workflows/ci.yml).
 */
import { spawnSync } from "node:child_process";

interface Step {
  name: string;
  command: string[];
  fix: string;
}

const test = (file: string, fix: string): Step => ({
  name: `vitest ${file}`,
  command: ["npx", "vitest", "run", `tests/${file}`],
  fix,
});

const STEPS: Step[] = [
  { name: "tsc", command: ["npx", "tsc", "--noEmit"], fix: "Fix the type errors above (a landmark file usually: a wrong Paint surface, a Wall has no `length`)." },
  { name: "eslint", command: ["npx", "eslint", "src", "tests", "tools"], fix: "Fix the lint errors above (unused imports are the usual one)." },
  test("landmarks.test.ts",
    "A lid with no drawn surface (add kit.cap or a roof), an invisible wall (solid wider than what is drawn), a solid that hangs above the slope (use \"ground\" as its base), a low wall (make it a kit.floor or taller than 1.1 m), or a landmark that replaces nothing without `needs`. See docs/landmark-checklist.md."),
  test("landmark-weather.test.ts", "Landmark surfaces and weather: see the failing assertion and docs/landmark-checklist.md."),
  test("triangle-budget.test.ts",
    "Too many triangles. Run `npm run landmarks:tris`, then drop faces nobody sees, use kit.panel instead of kit.slab for thin bands, remove coplanar layers (docs/performance-budgets.md). Do not raise the ceiling."),
  test("camera-fuzz.test.ts",
    "The camera clips a wall: a floor or solid that a player can stand inside (a floor high above the hill needs a solid), or a prism that is not on the ground. Fix the geometry, not the test."),
  test("world-fuzz.test.ts", "A player enters a solid, sinks or gets stuck: see the first failures listed, and fix the landmark's collision."),
  test("barriers-routes.test.ts", "A walk route is lost or much longer: the landmark's solids block a path, stairs or a gate. Move or shrink them."),
  test("golden.test.ts", "The collision proxies changed. Review the diff, then run `npm run landmarks:ready -- --fix` and commit tests/golden/."),
];

function run(command: string[], env: NodeJS.ProcessEnv = process.env): number {
  const [bin, ...args] = command;
  return spawnSync(bin!, args, { stdio: "inherit", env }).status ?? 1;
}

const fix = process.argv.includes("--fix");
if (fix) {
  console.log("== regenerate the goldens (UPDATE_GOLDEN=1)");
  const status = run(["npx", "vitest", "run", "tests/golden.test.ts"], { ...process.env, UPDATE_GOLDEN: "1" });
  if (status !== 0) {
    console.error("The golden test failed even while updating: fix that first.");
    process.exit(1);
  }
  console.log("== what changed in tests/golden/");
  run(["git", "diff", "--stat", "--", "tests/golden"]);
}

for (const step of STEPS) {
  console.log(`\n== ${step.name}`);
  if (run(step.command) !== 0) {
    console.error(`\nlandmarks:ready stopped at: ${step.name}\nWhat to do: ${step.fix}`);
    process.exit(1);
  }
}
console.log("\nlandmarks:ready passed. Commit tests/golden/ if it changed, then push.");
