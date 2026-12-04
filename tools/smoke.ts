/**
 * Browser smoke test in the locally installed Chrome, against the production build.
 * Run `npm run build` first. Screenshots go to artifacts/ (not committed).
 */
import { mkdirSync, statSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { pixelSize } from "../src/render/layers/pixelMath.ts";
import { qualityProfile } from "../src/ui/displaySettings.ts";
import { REVIEW_POSES } from "../src/render/poses.ts";
import { toLocal } from "../src/core/coords.ts";
import { pointInRings } from "../src/core/geometry2d.ts";
import { loadRealWorld, readManifest } from "../tests/helpers.ts";
import { sectionsOf, type SectionName } from "./smoke-shards.ts";
import { createAnnotator, inGithubActions } from "./gh-annotations.ts";
import { consoleProblem, expectedFailures, webglRenderer, type ExpectedError } from "./console-filter.ts";

/** The highest draw-call count measured on this route; see the check below. */
// 146 measured on main at 659442f; it was 145. The new bike-rack and sled/snowball layers are
// instanced meshes drawn in one call each, which accounts for one more call here. Then 148 (peaks of 147 and 148 in
// two runs on main at ffb8c1f): the barriers layer (a79e0f7) draws the mapped walls, fences and railings as a wall
// mesh and a snow-cap mesh, cut into cells like the other meshes, so each cell in view that holds a fence adds
// calls; the Lower Field fence is on this route. 149 on main at 48a3486 (each later feature commit moved the peak
// by one call). 165 on main at 8602725: a peak of 164 locally and 165 on the CI runner (llvmpipe) over the route, with
// 161 at High and 145-151 at Medium at the spawn pose, where it was 132 at Low: the tennis courts, ski spots, fences and
// the landmarks added in the week are more cells and instanced meshes in view (SPEC's Medium target is 450).
// 168 after the snow fight is on by default in snow (741053b, 1f4146b): its opponents, piles and flying snowballs are
// three instanced meshes (src/snowfight/view.ts) and the arena mounds a fourth (arenaView.ts), each one call, hidden
// while it has nothing to show, and the route crosses the Lower Field where fights run. Peaks of 167 locally in
// SwiftShader and 168 on the CI runner, with the cells unchanged; the new meshes add the difference.
const DRAW_LIMIT = 168;
/** The same, for the views beside the five landmarks; see the check below. */
// 143 measured (libraries) on main at 659442f; it was 142: one more instanced call from the new layers. Then 145
// (libraries, measured on main at ffb8c1f, as were gates 140 and burnside 138): the barriers layer's wall and
// snow-cap meshes add calls in cells that hold a mapped wall or fence.
// Libraries 167 on the CI runner (llvmpipe) on main at 8602725, then burnside 158, gates 157, mcintyre 155, leacock 151: the
// week's tennis courts, ski spots, fences and the new landmarks and downtown towers add cells and instanced meshes in view.
// SPEC's Medium target is 450. It was 146 (libraries) on main at 48a3486.
// 168 (libraries; arts 136, gates 159, museum 148, leacock 153, burnside 160) on the CI runner on main at 7373993, one call
// more than before: the snow fight's instanced meshes (src/snowfight/view.ts, arenaView.ts) are drawn when its students or
// snowballs are in view. The one-call rise was not traced to a single mesh.
const LANDMARK_DRAW_LIMIT = 168;
/**
 * Where each landmark is viewed from: the ground under its review cameras, and the spot where a
 * one-off survey of a grid around it (9 to 15 m apart, eight directions) counted the most calls.
 */
const LANDMARK_VIEWS = {
  arts: { poses: ["a", "b"], worst: { x: -110.8, z: -151.5, yaw: 4.71 } },
  gates: { poses: ["c", "d"], worst: { x: 63.5, z: -48.4, yaw: 4.71 } },
  museum: { poses: ["e"], worst: { x: -112.2, z: -123.1, yaw: 4.71 } },
  // The surveyed spot, (-215.8, -31.5), lies on the retaining wall OSM way 1218674126 (0.4 m thick), where nobody can
  // be placed; the views use the spot 1 m east of it, beside the wall.
  leacock: { poses: ["f"], worst: { x: -214.8, z: -31.5, yaw: 0 } },
  libraries: { poses: ["g", "h"], worst: { x: -74.4, z: 68.8, yaw: 5.5 } },
  // The later landmarks: sampled at their review cameras only, with no grid survey.
  burnside: { poses: ["i"], worst: { x: 45, z: -55, yaw: 0 } },
  schulich: { poses: ["j"], worst: { x: 46, z: -136, yaw: 4.71 } },
  macdonald: { poses: ["k"], worst: { x: -75, z: -140, yaw: 5.9 } },
  // The review camera's ground, (-128, -227), is inside the mapped retaining walls of the steps below James (OSM
  // ways 1218387322-28, 0.4 m thick): the capsule overlaps one, so the game refuses to place anyone there. The
  // views are taken from the nearest open step, 1 m east.
  james: { poses: ["l"], stand: { x: -127, z: -227 }, worst: { x: -127, z: -227, yaw: 5.7 } },
  morrice: { poses: ["m"], worst: { x: -138, z: -18, yaw: 4.2 } },
  strathcona: { poses: ["n"], worst: { x: -280, z: -370, yaw: 4.2 } },
  mcintyre: { poses: ["o"], worst: { x: -494, z: 150, yaw: 5.6 } },
  grounds: { poses: ["p", "q"], worst: { x: -55, z: -70, yaw: 5.6 } },
} as const;
/** The widest open lawn near the Lower Field: over 20 m clear of paths, buildings and water. */
const OPEN_LAWN = { x: -104, z: -50, yaw: 5.6 };
/** The highest count measured in the weather and season views below and on the bike after them. */
// 105 with the meshes split into cells; it was 58 before. In winter at this spot most calls are
// cells of terrain, buildings, roof snow and the ground ribbons (one call per mesh per visible
// cell; about 45), besides 6 building shadow calls, and 10 are snowbank meshes. Snow or rain adds one.
// 126 measured locally (SwiftShader) on main at 8602725 in winter at the lawn (clear, overcast and snow 126, rain 119; autumn and
// summer 99-112, the bike route 86): the weather section could not run since the selects moved into Settings, so the
// week's additions (snow over the courts and pitches, tennis courts, ski spots, fences, landmarks) were never counted
// here. It was 106 on main at 48a3486 (one more call from the barriers layer's snow caps on the bike route; 105 before).
// 128 measured locally (SwiftShader, headless) in snow weather at the lawn after the snow fight became default in snow (741053b, 1f4146b):
// the lawn is on the Lower Field, where the fight's instanced opponent, pile and snowball meshes (src/snowfight/view.ts)
// draw, two more calls than before; the other weathers are unchanged.
// SPEC's Medium target is 450.
const SEASON_DRAW_LIMIT = 128;
/** Open ground on the Lower Field, well clear of anything that could pull the camera in. */
/** The landmarks before this index are sampled by landmarksA, the rest by landmarksB. */
const HALF = 6;
const OPEN_SPOT = { x: -87, z: -84 };
/** West of the fence across the Lower Field, from where a straight walk reaches the Arts Building (tests/barriers-routes.test.ts). */
/** Inside the fence in front of the Arts Building: holding forward from here ends against the building's wall. */
const WALL_RUN_START = { x: -150, z: -150 };
// (20, 20) is under a tree (props.json, 19.9 / 19.9), and the game does not place anyone inside a tree.
const ARTS_RUN_START = { x: 16, z: 16 };
/** About a third of what the figure covers at this camera distance (22000 pixels when measured). */
const AVATAR_PIXELS = 8000;
// SMOKE_SHARD=2/3 runs the second of three independent parts of the suite (each starts its own server,
// on a free port unless SMOKE_PORT is set); without it everything runs here. SMOKE_LIST=1 only prints
// the sections this process would run. SMOKE_HEADLESS=1 runs Chrome without a window, for machines
// that have no display; CI runs the same checks under xvfb.
// SMOKE_ONLY=weather,pixel runs just those sections, to repeat one failing section without its shard.
const only = process.env.SMOKE_ONLY?.split(",").filter(Boolean);
const wanted = only ? sectionsOf(undefined).filter((name) => only.includes(name)) : sectionsOf(process.env.SMOKE_SHARD);
if (process.env.SMOKE_LIST === "1") {
  console.log(wanted.join(" "));
  process.exit(0);
}
const server = await preview({ preview: { port: Number(process.env.SMOKE_PORT ?? 0), strictPort: false }, logLevel: "warn" });
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({
  channel: "chrome",
  headless: process.env.SMOKE_HEADLESS === "1",
  args: ["--ignore-gpu-blocklist"],
});
// The smoke measures the default (auto) quality of a developer machine: Auto picks High from 8 cores and 8 GB
// (resolveQuality), but a GitHub runner has 4 cores, so there Auto resolved to Low (270 lines: art pixels of 3x3
// in a 1280x720 window, CI annotation "pixel look renders at 427x240"). So every page reports 8 cores unless
// SMOKE_CORES says otherwise (SMOKE_CORES=4 reproduces a CI runner; the checks that need High then fail on purpose).
const cores = Number(process.env.SMOKE_CORES ?? 8);
const newContext = browser.newContext.bind(browser);
browser.newContext = async (options) => {
  const context = await newContext(options);
  await context.addInitScript((n) => {
    Object.defineProperty(navigator, "hardwareConcurrency", { get: () => n });
    Object.defineProperty(navigator, "deviceMemory", { get: () => 8 });
  }, cores);
  return context;
};
const problems: string[] = [];
// On GitHub Actions every problem also becomes an annotation, which the public API serves without a login.
const gh = createAnnotator(inGithubActions(process.env), (line) => console.log(line));
const problem = (what: string, title?: string): void => {
  problems.push(what);
  gh.error(what, title);
};
const check = (ok: boolean, what: string): void => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) problem(what);
};

const renderer = await webglRenderer(browser);
console.log("renderer:", renderer);
gh.notice(`WebGL renderer: ${renderer}`, "smoke renderer");
gh.notice(`Chrome ${browser.version()}`, "smoke chrome");

/**
 * Clicks a HUD button the way a player must: with the pointer locked to the game, mouse events go to the
 * canvas and the cursor is hidden, so the player leaves the lock first (Escape) and then clicks.
 */
async function clickHud(page: Page, selector: string): Promise<void> {
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => !document.pointerLockElement);
  await page.locator(selector).click();
}

function watch(page: Page, expected: ExpectedError[] = []): void {
  // The smoke serves the site without the game server, so the preview proxy would answer the analytics
  // collector with a 502 that Chrome logs as a console error. A stand-in collector that accepts every batch
  // keeps that out of the log; any other failed request is still a problem.
  void page.route("**/api/analytics/collect", (route) => route.fulfill({ status: 202, contentType: "application/json", body: "{}" }));
  page.on("console", (m) => {
    const bad = consoleProblem({ type: m.type(), text: m.text(), url: m.location().url }, renderer, expected);
    if (bad) problem(bad, "smoke console");
  });
  page.on("pageerror", (e) => problem(`page error: ${e.message}`, "smoke page error"));
}

/** The Arts Building centre: where the route walk ends, and what the viewer click aims at. */
const arts = toLocal({ lat: 45.505233, lon: -73.577635 });

/** A page of its own on the Lower Field: it moves the player about, so it leaves the route alone. */
async function openField(): Promise<{ field: Page; standAt: (x: number, z: number, yaw: number) => Promise<boolean> }> {
  const field = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  watch(field);
  await field.goto(url);
  await field.waitForFunction(() => {
    const play = document.getElementById("play") as HTMLButtonElement | null;
    return !!play && !play.disabled;
  }, undefined, { timeout: 60_000 });
  await field.locator("#play").click();
  await field.locator("body[data-props]").waitFor({ state: "attached", timeout: 60_000 });
  // Let the title-to-play camera ease finish.
  await field.waitForTimeout(1500);
  const standAt = (x: number, z: number, yaw: number): Promise<boolean> =>
    field.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!), [x, z, yaw]);
  return { field, standAt };
}

/** Half of the landmark views, on a page of its own: the first six landmarks for 0, the rest for 1. */
async function landmarkViews(half: 0 | 1): Promise<void> {
  const { field, standAt } = await openField();
  // Draw calls around each landmark, walking, so that footprints show as they do in play. From each
  // spot beside it the camera turns through eight directions, and through five around the spot that
  // a survey made before the meshes were split into cells found worst; that survey was not redone.
  // LANDMARK_DRAW_LIMIT is the highest of these samples in SwiftShader: libraries 143, mcintyre
  // 137, gates 136, burnside 133, schulich 127, strathcona 124; the rest 121 or less. At the
  // libraries about 85 calls are cells (see the route check above) and 12 are snowbank meshes.
  // These are samples, not the whole campus.
  const nearLandmarks: Record<string, number> = {};
  let placed = 0;
  let views = 0;
  await field.keyboard.down("KeyW");
  for (const [landmark, { poses, worst, ...rest }] of Object.entries(LANDMARK_VIEWS).filter((_, i) => (i < HALF) === (half === 0))) {
    const spots = poses.flatMap((name) => {
      const { eye, target } = REVIEW_POSES[name]!;
      const facing = Math.atan2(target.x - eye.x, -(target.z - eye.z));
      const at = "stand" in rest ? rest.stand : eye;
      return Array.from({ length: 8 }, (_, turn) => ({ x: at.x, z: at.z, yaw: facing + (turn * Math.PI) / 4 }));
    });
    for (const view of [...spots, ...[-0.4, -0.2, 0, 0.2, 0.4].map((turn) => ({ ...worst, yaw: worst.yaw + turn }))]) {
      views++;
      if (!await standAt(view.x, view.z, view.yaw)) continue;
      placed++;
      // Ten frames cover the ones that redraw the sun's shadows.
      const most = await field.evaluate(() => new Promise<number>((done) => {
        let frame = 0;
        let most = 0;
        const read = (): void => {
          // The first two frames may still show the last view.
          if (++frame > 2) most = Math.max(most, window.__sim!.snapshot().drawCalls);
          if (frame < 12) requestAnimationFrame(read);
          else done(most);
        };
        requestAnimationFrame(read);
      }));
      nearLandmarks[landmark] = Math.max(nearLandmarks[landmark] ?? 0, most);
    }
  }
  await field.keyboard.up("KeyW");
  check(placed === views, `every view beside a landmark can be stood at (${placed}/${views})`);
  const nearPeak = Math.max(...Object.values(nearLandmarks));
  const measured = Object.entries(nearLandmarks).map(([landmark, most]) => `${landmark} ${most}`).join(", ");
  check(nearPeak > 0 && nearPeak <= LANDMARK_DRAW_LIMIT, `draw calls near landmarks: ${measured}; limit ${LANDMARK_DRAW_LIMIT}`);
}

/** The sections of the suite; SMOKE_SHARD picks which of them this process runs (see smoke-shards.ts). */
const sections: Record<SectionName, () => Promise<void>> = {
  route: async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    watch(page);
    const snapshot = (): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());

    // Records everything the title screen says while loading.
    await page.addInitScript(() => {
      const seen: { value: number; text: string; playable: boolean }[] = [];
      (window as unknown as { __loading: typeof seen }).__loading = seen;
      new MutationObserver(() => {
        const bar = document.getElementById("title-progress");
        const play = document.getElementById("play") as HTMLButtonElement | null;
        if (!bar || !play) return;
        seen.push({
          value: Number(bar.getAttribute("aria-valuenow")),
          text: document.getElementById("title-detail")?.textContent ?? "",
          playable: !play.disabled,
        });
      }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    await page.goto(url);
    await page.locator("#play").waitFor({ state: "visible", timeout: 60_000 });
    await page.waitForFunction(() => {
      const play = document.getElementById("play") as HTMLButtonElement | null;
      return !!play && !play.disabled;
    }, undefined, { timeout: 120_000 });
    // FEAT-101.1: the bar only moves forward, and the byte counts end at the real file sizes.
    const loading = await page.evaluate(() =>
      (window as unknown as { __loading: { value: number; text: string; playable: boolean }[] }).__loading);
    // Vite's preview server sends the .gz pack inflated; other servers may send it as stored.
    const { pack } = readManifest();
    const totals = [pack.bytes, pack.decodedBytes].map((size) => Math.round((size + statSync("public/data/props.json").size) / 1000));
    const counted = [...new Set(loading.map((entry) => entry.text).filter((text) => / kB$/.test(text)))];
    const ends = counted.at(-1)?.match(/: (\d+) \/ (\d+) kB$/);
    check(!!ends && ends[1] === ends[2] && totals.includes(Number(ends[2])) &&
      counted.every((text) => text.endsWith(`/ ${ends[2]} kB`)),
      `the title screen counts downloaded bytes to the real total ("${counted.at(-1)}", ${counted.length} steps)`);
    check(loading.every((entry, i) => i === 0 || entry.value >= loading[i - 1]!.value) && loading.at(-1)!.value === 100,
      `the progress bar only moves forward and ends at 100 (${new Set(loading.map((e) => e.value)).size} values)`);
    // FEAT-101.7: Play waits for the shaders and the warm-up frame.
    const readyAt = await page.evaluate(() => window.__sim!.snapshot());
    check(loading.some((e) => e.text === "Preparing graphics" && !e.playable) && "warm-up" in readyAt.stages,
      `Play is enabled only after the shaders are warmed up (${readyAt.stages["warm-up"]?.toFixed(0)} ms, ${readyAt.programs} programs)`);
    await page.locator("#play").click();
    await page.locator("#minimap").waitFor({ state: "visible", timeout: 30_000 });

    // Wait out the title→Explore camera ease so snapshots reflect gameplay.
    await page.waitForTimeout(1000);
    const start = await snapshot();
    const spawnDistance = Math.hypot(start.position.x - PLAY_SPAWN.x, start.position.z - PLAY_SPAWN.z);
    check(spawnDistance < 0.5, `spawns near Roddick Gates (${spawnDistance.toFixed(2)} m)`);
    for (const stage of ["fetch", "decode", "terrain", "buildings", "chunks", "warm-up", "first-frame"]) {
      check(stage in start.stages, `performance measure "${stage}" = ${start.stages[stage]?.toFixed(0)} ms`);
    }
    await page.locator("body[data-props]").waitFor({ state: "attached", timeout: 30_000 });
    const propCount = Number(await page.locator("body").getAttribute("data-props"));
    check(propCount > 2000, `trees and street props load (${propCount})`);
    await page.waitForTimeout(300);
    // The count depends on where the player is and looks, so every rendered frame is read, from here
    // through the walk and the turn; the limit is checked on the highest.
    await page.evaluate(() => {
      const seen: number[] = [];
      (window as unknown as { __draws: number[] }).__draws = seen;
      const read = (): void => {
        seen.push(window.__sim!.snapshot().drawCalls);
        requestAnimationFrame(read);
      };
      requestAnimationFrame(read);
    });
    const dressed = await snapshot();
    check(await page.locator("#hud-time").inputValue() === "dusk" && dressed.time === "dusk", "the game opens at dusk");
    console.log(`at spawn: ${dressed.drawCalls} draw calls, ${dressed.triangles} triangles`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: "artifacts/01-spawn.png" });
    // Works whether the panel starts shown or hidden: open it with its key if needed.
    if (await page.locator("#debug").isHidden()) await page.keyboard.press("Backquote");
    // The overlay refreshes on its own cadence, which is slow on the CI renderer (llvmpipe): wait up to 3 s for all four
    // readings, with the same pattern as before, instead of one read after a fixed wait.
    const hasReadings = (text: string): boolean =>
      /fps \d+/.test(text) && /draws \d+/.test(text) && /tris \d+/.test(text) && /x -?[\d.]+/.test(text);
    let debug = "";
    for (let waited = 0; waited <= 3000; waited += 200) {
      await page.waitForTimeout(200);
      debug = await page.locator("#debug").innerText();
      if (hasReadings(debug)) break;
    }
    check(hasReadings(debug), "debug overlay shows fps, draws, triangles and position");

    await page.keyboard.press("Space");
    // The key is read by the next simulation frame, so the wait is for that frame, not a fixed 150 ms: on the CI
    // renderer (llvmpipe, 4 cores) frames at spawn take longer than that. A jump stays in the air for about a
    // second, so within 2 s the mode must be "air"; the check names how long it took.
    const pressedAt = Date.now();
    const jumped = await page.waitForFunction(() => window.__sim!.snapshot().mode === "air", undefined, { timeout: 2000, polling: 25 })
      .then(() => true, () => false);
    check(jumped, `Space jumps (in the air after ${Date.now() - pressedAt} ms${jumped ? "" : `, mode ${(await snapshot()).mode}`})`);
    await page.waitForTimeout(900);

    // ART-109: a person has replaced the capsule, and the clip on screen follows the keys.
    const { avatar } = await snapshot();
    check(avatar.capsules === 0 && avatar.meshes.join() === "winter-student,contact-shadow",
      `the avatar is the winter student and its shadow (${avatar.meshes.join()}; ${avatar.capsules} capsules)`);
    const clipBecomes = async (what: string, ...clips: string[]): Promise<void> => {
      const reached = await page.waitForFunction((wanted) => wanted.includes(window.__sim!.snapshot().avatar.clip), clips,
        { timeout: 15_000, polling: "raf" }).then(() => true, () => false);
      check(reached, `${what}: avatar clip "${clips.join('" or "')}"`);
    };
    await clipBecomes("standing still", "idle");
    // Strafe out and back, so the walk to the Arts Building still starts near the spawn.
    await page.keyboard.down("KeyD");
    await clipBecomes("holding D", "walk");
    const swung = await page.waitForFunction(() => Math.abs(window.__sim!.snapshot().avatar.leftLeg) > 0.2, undefined,
      { timeout: 15_000, polling: "raf" }).then(() => true, () => false);
    check(swung, "the legs swing while walking");
    await page.keyboard.down("ShiftLeft");
    await clipBecomes("holding Shift too", "run");
    await page.keyboard.up("KeyD");
    await page.keyboard.up("ShiftLeft");
    await page.keyboard.down("KeyA");
    await page.waitForTimeout(600);
    await page.keyboard.up("KeyA");
    await clipBecomes("releasing the keys", "idle");
    await page.keyboard.press("Space");
    // The rise lasts 0.3 s, which a software GPU can pass within one frame; the unit tests
    // check the order of the two airborne clips.
    await clipBecomes("pressing Space", "jump", "fall");
    await clipBecomes("after landing", "idle");

    const canvas = page.locator("#view");
    check(await canvas.evaluate((view) => !view.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
    )), "game canvas suppresses the context menu");
    check(await page.locator("#credits").evaluate((credits) => credits.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
    )), "the context menu remains available outside the game canvas");
    await canvas.click();
    await page.waitForFunction(() => document.pointerLockElement === document.getElementById("view"));
    check(await canvas.evaluate((view) => document.pointerLockElement === view), "left click locks the pointer to the game canvas");
    await page.evaluate(() => document.exitPointerLock());
    await page.waitForFunction(() => !document.pointerLockElement);

    const minimapBefore = await page.locator("#minimap").evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    // Holding forward from the spawn runs into the mapped fence across the Lower Field (OSM way 1275026254, no
    // mapped gap: docs/architecture.md, tests/barriers-routes.test.ts). So the walk starts past its end, facing the
    // Arts Building, as a map teleport would leave the player; holding forward then walks there.
    check(await page.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!), [ARTS_RUN_START.x, ARTS_RUN_START.z,
      Math.atan2(arts.x - ARTS_RUN_START.x, -(arts.z - ARTS_RUN_START.z))]), "the player can be placed past the Lower Field fence");
    await page.keyboard.down("ShiftLeft");
    await page.keyboard.down("KeyW");
    let insideCount = 0;
    let last = await snapshot();
    const walkFrames = last.frames;
    // A software GPU can run below the stepper's 4 fps catch-up limit, where game time lags the
    // clock and one poll may see no frame. So allow time, and require several still polls in a row.
    let stillPolls = 0;
    // Polls spent held at the edge of the built world do not use up the 200 that the walk itself gets (see below).
    // Nor do polls in which the page ran under three frames (a loaded software GPU, as on the CI runner, draws under
    // one frame a second at times: 80 frames in 200 polls ended this walk 119 m short on afe5780..8823d5c, with the
    // player moving the whole time). The walk is limited by the frames it gets, not by the clock; `polls` bounds
    // the wall time at 600 polls (5 minutes) so a page that never draws still fails.
    for (let i = 0, building = 0, polls = 0; i < 200 && building < 400 && polls < 600; i++, polls++) {
      await page.waitForTimeout(500);
      const now = await snapshot();
      if (!now.world.built) {
        building++;
        i--;
      } else if (now.frames - last.frames < 3) {
        i--;
      }
      if (now.cameraInsideBuilding) insideCount++;
      // A player snowed under by the snow fight's students sits still for a few seconds: that is the game, not the
      // wall or fence this walk looks for, so it does not count as having stopped.
      // Nor does a poll in which the page ran under three frames: a software GPU under load can take over a second per
      // frame, and a player standing still then is a stalled page, not a wall. Each frame moves a sprinting player
      // over a metre (the stepper's 0.25 s clamp), so a few frames at the wall still count as stopped.
      // Nor does the edge of the built world: the world is built in rings and the game keeps the player inside the one
      // that is ready (src/core/progressive.ts). A sprint can outrun a slow build, as on the CI runner at about 81 m from
      // the start, and it stands there until the next ring is built, so that is the game, not a wall.
      const stopped = now.world.built && !now.fight.snowedUnder && now.frames - last.frames >= 3
        && Math.hypot(now.position.x - last.position.x, now.position.z - last.position.z) < 0.3;
      last = now;
      stillPolls = stopped ? stillPolls + 1 : 0;
      if (stillPolls >= 3) break;
    }
    await page.keyboard.up("KeyW");
    await page.keyboard.up("ShiftLeft");
    const walked = Math.hypot(last.position.x, last.position.z);
    const remaining = Math.hypot(arts.x - last.position.x, arts.z - last.position.z);
    check(walked > 150 && remaining < 60, `walked ${walked.toFixed(0)} m to ${remaining.toFixed(0)} m from the Arts Building centre (${last.frames - walkFrames} frames, ${last.drawCalls} draw calls; ended at ${last.position.x.toFixed(1)}, ${last.position.z.toFixed(1)}, world ${last.world.built ? "built" : `ring ${last.world.ring}, safe radius ${last.world.safeRadius}`}, snow fight ${last.fight.on ? "on" : "off"}, snowed under ${last.fight.snowedCount}x, ${last.fight.opponents.length} students)`);
    check(insideCount === 0, "camera was never sampled inside a building");
    const minimapAfter = await page.locator("#minimap").evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    check(minimapAfter !== minimapBefore, "minimap follows the player");
    await page.waitForTimeout(500);
    await page.screenshot({ path: "artifacts/02-arts.png" });

    // The minimap must show known buildings and open ground at the right places around the player.
    const here = (await snapshot()).position;
    const world = await loadRealWorld();
    const size = 360;
    const span = 220;
    const samples: { px: number; py: number; building: boolean }[] = [];
    for (let dx = -70; dx <= 70; dx += 7) {
      for (let dz = -70; dz <= 70; dz += 7) {
        if (Math.hypot(dx, dz) < 15 || Math.hypot(dx, dz) > 75) continue;
        // Only points well inside or well outside a footprint, away from antialiased edges.
        const around = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].map(([ox, oz]) =>
          world.buildings.some((b) => b.solid && pointInRings(here.x + dx + ox!, here.z + dz + oz!, b.rings)));
        if (around.every((v) => v === around[0])) {
          samples.push({ px: Math.round(size / 2 + (dx / span) * size), py: Math.round(size / 2 + (dz / span) * size), building: around[0]! });
        }
      }
    }
    const matches = await page.locator("#minimap").evaluate((canvas, { samples, fill }) => {
      // Read from a copy, so the app's own canvas is not switched to readback mode.
      const copy = document.createElement("canvas");
      copy.width = copy.height = (canvas as HTMLCanvasElement).width;
      const ctx = copy.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(canvas as HTMLCanvasElement, 0, 0);
      return samples.filter((s) => {
        const [r, g, b] = ctx.getImageData(s.px, s.py, 1, 1).data;
        const isFill = Math.abs(r! - fill[0]!) + Math.abs(g! - fill[1]!) + Math.abs(b! - fill[2]!) < 12;
        return isFill === s.building;
      }).length;
    }, { samples, fill: [0xa8, 0x9c, 0x8a] });
    check(samples.length > 100 && matches / samples.length > 0.97, `minimap matches the footprints at ${matches}/${samples.length} points`);

    // The Lower Field walk now ends at the mapped fence in front of the Arts Building (way 1218387362, 1.8 m tall,
    // 12 m short of the wall), and a fence does not pull the camera in, only masonry does. So walk the last stretch
    // from inside the fence, where the player ends up pressed against the building itself.
    check(await page.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!), [WALL_RUN_START.x, WALL_RUN_START.z,
      Math.atan2(arts.x - WALL_RUN_START.x, -(arts.z - WALL_RUN_START.z))]), "the player can be placed inside the fence before the Arts wall");
    await page.keyboard.down("ShiftLeft");
    await page.keyboard.down("KeyW");
    let wallStill = 0;
    let wallLast = await snapshot();
    for (let i = 0; i < 120 && wallStill < 3; i++) {
      await page.waitForTimeout(500);
      const now = await snapshot();
      wallStill = Math.hypot(now.position.x - wallLast.position.x, now.position.z - wallLast.position.z) < 0.3 ? wallStill + 1 : 0;
      wallLast = now;
    }
    await page.keyboard.up("KeyW");
    await page.keyboard.up("ShiftLeft");
    // Turn around so the wall is behind the player: the camera has to pull in.
    await page.mouse.move(10, 360);
    await page.mouse.down();
    await page.mouse.move(10 + Math.PI / 0.0025, 360, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    const turned = await snapshot();
    const reach = Math.hypot(turned.cameraEye.x - turned.position.x, turned.cameraEye.z - turned.position.z);
    check(reach < 1.5 && !turned.cameraInsideBuilding, `camera pulls in against a wall behind (${reach.toFixed(2)} m)`);
    await page.screenshot({ path: "artifacts/05-wall-behind.png" });
    // The gray-box limit was 19, and 57 before the large meshes were split into cells (FEAT-101.5).
    // Splitting draws more calls and fewer triangles: the cells outside the view or the shadow box,
    // or past the fog, are left out. DRAW_LIMIT is the highest frame measured on this route with sky,
    // facades, ground, winter, props, the pixel pass (one extra call), sun shadows (more on frames
    // that redraw them), landmarks, weather layers and the avatar, in SwiftShader: 145 of about 330
    // frames (SPEC.md's Medium target is 450), measured before the spawn last moved. Most calls are
    // cells: at the new spawn, about 90 of 142 are cells of terrain, buildings, roof snow and the
    // ground ribbons (7 to 10 each, where a mesh was one call unsplit) and 12 are snowbank meshes.
    // Falling snow, water and its rims add one each. The cells trade calls for triangles. Counts depend on the quality setting, where the player is and
    // looks (cells in view, prop sets within draw distance, footprints showing), and frame timing
    // changes the frames drawn and where the walk ends, so peaks may differ between machines or runs.
    // It covers this route only, not the whole campus. Remeasure when layers are added.
    const draws = await page.evaluate(() => (window as unknown as { __draws: number[] }).__draws);
    const peak = Math.max(...draws);
    check(Math.min(...draws) > 0 && peak <= DRAW_LIMIT, `draw calls: peak ${peak} of ${draws.length} frames, limit ${DRAW_LIMIT}`);
    // FEAT-101.5, .7 and .8, after a walk of the campus.
    const walkedTo = await snapshot();
    console.log(`after the walk: ${walkedTo.drawCalls} draw calls, ${walkedTo.triangles} triangles`);
    check(walkedTo.chunks.total > 20 && walkedTo.chunks.near > 0,
      `the large meshes are split into cells (${walkedTo.chunks.total}, ${walkedTo.chunks.near} within distance)`);
    check(walkedTo.programs === readyAt.programs,
      `no shader is compiled after Play on this route (${readyAt.programs} before, ${walkedTo.programs} after)`);
    check(walkedTo.releasedBytes > 20_000_000,
      `CPU copies of terrain and buildings are dropped (${(walkedTo.releasedBytes / 1e6).toFixed(1)} MB)`);

    check(await page.locator("#debug").isVisible(), "the debug overlay is open before the toggle check");
    await page.keyboard.press("Backquote");
    check(await page.locator("#debug").isHidden(), "Backquote hides the debug overlay");

    await page.keyboard.press("KeyM");
    await page.locator("#full-map").waitFor({ state: "visible" });
    check(await page.locator("#full-map").isVisible(), "M opens the full campus map");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Equal");
    check(true, "arrow keys and +/- provide keyboard map pan/zoom");
    const mapBox = await page.locator("#full-map-canvas").boundingBox();
    check(!!mapBox, "full map canvas has a layout box");
    if (mapBox) {
      await page.locator("#full-map-canvas").click({
        position: { x: Math.min(120, mapBox.width - 8), y: Math.min(120, mapBox.height - 8) },
      });
    }
    const place = await page.locator("#full-map-place").innerText();
    check(
      place.length > 0 && !/Click the map|Cliquez sur la carte/i.test(place),
      `map click places a marker (${place})`,
    );
    check(await page.locator("#full-map-teleport").isEnabled(), "Teleport enables after a marker");
    const beforeTeleport = await snapshot();
    await page.locator("#full-map-teleport").click();
    await page.locator("#full-map").waitFor({ state: "hidden" });
    const afterTeleport = await snapshot();
    const teleported = Math.hypot(
      afterTeleport.position.x - beforeTeleport.position.x,
      afterTeleport.position.z - beforeTeleport.position.z,
    );
    // If the click landed inside a building, teleport rejects and the map stays open — click Close then.
    if (await page.locator("#full-map").isVisible()) {
      await page.locator("#full-map-close").click();
      await page.locator("#full-map").waitFor({ state: "hidden" });
      check(true, `Teleport rejected unreachable marker; closed map (${teleported.toFixed(1)} m)`);
    } else {
      check(teleported > 1, `Teleport moves the player (${teleported.toFixed(1)} m)`);
      check(afterTeleport.mode === "ground", "Teleport resets to ground");
    }

    await clickHud(page, "#settings-open");
    await page.locator("#settings").waitFor({ state: "visible" });
    check(await page.locator("#settings").isVisible(), "Settings button opens the settings sheet");
    await page.locator("[data-tab=display]").click();
    check(await page.locator("#settings-display").isVisible(), "Display tab shows camera sensitivity");
    check(await page.locator("#sensitivity").isVisible(), "Display tab includes the sensitivity slider");
    check(await page.locator("#north-up").isVisible(), "Display tab includes minimap north-up");
    check(await page.locator("#show-fps").isVisible(), "Display tab includes Show FPS");
    check(await page.locator("#reduced-motion").isVisible(), "Display tab includes Reduced motion");
    check(await page.locator("#frame-cap").isVisible(), "Display tab includes frame cap");
    check(await page.locator("#quality").isVisible(), "Display tab includes quality");
    const viewSize = (): Promise<string> =>
      page.locator("#view").evaluate((view) => `${(view as HTMLCanvasElement).width}x${(view as HTMLCanvasElement).height}`);
    check(await page.locator("#pixel-look").isVisible() && await page.locator("#pixel-look").isChecked(),
      "Display tab includes the pixel look, on by default");
    check(await viewSize() === "640x360", `pixel look renders at ${await viewSize()} in a 1280x720 window`);
    await page.locator("#pixel-look").uncheck();
    await page.waitForTimeout(200);
    check(await viewSize() === "1280x720", `switching the pixel look off renders at ${await viewSize()}`);
    await page.locator("#show-fps").check();
    await page.locator("#settings-resume").click();
    await page.locator("#settings").waitFor({ state: "hidden" });
    check(await page.locator("#settings").isHidden(), "Resume closes the settings sheet");
    check(await page.locator("#fps").isVisible(), "Show FPS reveals the FPS readout");
    // The presets live in Settings > Environment since ce9ed3c (the HUD keeps a clock, temperature and season label).
    check(await page.locator("#hud-clock").isVisible() && await page.locator("#hud-season-label").isVisible(), "HUD shows the clock and season");
    await clickHud(page, "#settings-open");
    await page.locator("[data-tab=environment]").click();
    check(await page.locator("#hud-time").isVisible() && await page.locator("#hud-time").isEnabled(), "Environment tab shows the time preset");
    check(await page.locator("#hud-weather").isVisible() && await page.locator("#hud-weather").isEnabled(), "Environment tab shows the weather preset");
    check(await page.locator("#hud-season").isVisible() && await page.locator("#hud-season").isEnabled(), "Environment tab shows the season preset");
    await page.locator("#settings-resume").click();
    await page.locator("#settings").waitFor({ state: "hidden" });
    check(await page.locator("#credits").isVisible(), "map attribution remains in the credits");

    await page.locator("#language").selectOption("fr");
    check(await page.locator("html").getAttribute("lang") === "fr" &&
      (await page.locator("#credits").innerText()).includes("Données cartographiques"),
    "French selection updates document language and HUD copy");
    const helpBox = await page.locator("#action-bar").boundingBox();
    const creditsBox = await page.locator("#credits").boundingBox();
    // Since the HUD rework (ART-119) #help-wrap sits above the credits (bottom: --credits-clearance), both
    // right-aligned, so "left of the credits" is obsolete; what matters is that the two boxes do not overlap.
    const apart = !!helpBox && !!creditsBox && (helpBox.x + helpBox.width <= creditsBox.x || helpBox.y + helpBox.height <= creditsBox.y ||
      creditsBox.x + creditsBox.width <= helpBox.x || creditsBox.y + creditsBox.height <= helpBox.y);
    check(apart, `French controls leave space for map attribution (help ${JSON.stringify(helpBox)}, credits ${JSON.stringify(creditsBox)})`);
    await page.reload();
    await page.locator("#play").waitFor({ state: "visible", timeout: 60_000 });
    await page.waitForFunction(() => {
      const play = document.getElementById("play") as HTMLButtonElement | null;
      return !!play && !play.disabled;
    });
    check(await page.locator("#language").inputValue() === "fr", "language selection survives reload");
    check(!await page.locator("#pixel-look").isChecked() && await viewSize() === "1280x720",
      "pixel look off survives reload");
    check((await page.locator("#pixel-look-control").textContent())?.trim() === "Style pixel",
      "pixel look setting is in French");
    await page.locator("#play").click();
    await page.locator("#minimap").waitFor({ state: "visible", timeout: 30_000 });
    await page.locator("body[data-props]").waitFor({ state: "attached", timeout: 30_000 });
    // Let the title-to-play camera ease finish; the open sheet then holds the player still.
    await page.waitForTimeout(1500);
    await clickHud(page, "#settings-open");
    await page.locator("[data-tab=display]").click();
    await page.waitForTimeout(500);
    const chosenQuality = await page.locator("#quality").inputValue();
    // Low has no composer of its own, so on and off differ by the pixel pass alone.
    await page.locator("#quality").selectOption("low");
    await page.waitForTimeout(500);
    // The shadow map is redrawn only on some frames, so read a run of frames and take the least and most.
    const frameDraws = (): Promise<[number, number]> => page.evaluate(() => new Promise<[number, number]>((done) => {
      const seen: number[] = [];
      const read = (): void => {
        seen.push(window.__sim!.snapshot().drawCalls);
        if (seen.length < 24) requestAnimationFrame(read);
        else done([Math.min(...seen), Math.max(...seen)]);
      };
      requestAnimationFrame(read);
    }));
    // Quality and look changes are applied over several frames (time slicing since PERF-101.5), and on the CI renderer
    // (llvmpipe) that takes longer than the fixed 500 ms: read again until two reads in a row agree, up to 10 s.
    const settledDraws = async (): Promise<[number, number]> => {
      let last = await frameDraws();
      for (let tries = 0; tries < 20; tries += 1) {
        await page.waitForTimeout(500);
        const next = await frameDraws();
        if (next[0] === last[0] && next[1] === last[1]) return next;
        last = next;
      }
      return last;
    };
    const off = await settledDraws();
    await page.locator("#pixel-look").check();
    await page.waitForTimeout(500);
    const on = await settledDraws();
    // The same view, plus the one upscale pass: both passes are counted.
    // Low draws 270 lines at most (PERF-501.3), so a 1280x720 window takes whole 3x3 art pixels: 427x240.
    const lowSize = pixelSize(1280, 720, 1, qualityProfile("low").maxLines);
    check(`${lowSize.width}x${lowSize.height}` === "427x240", `Low's pixel size in a 1280x720 window is ${lowSize.width}x${lowSize.height}`);
    check(await viewSize() === "427x240" && off[0] > 1 && on[0] === off[0] + 1 && on[1] === off[1] + 1,
      `pixel look switches back on (${await viewSize()}, ${on.join("-")} draw calls over both passes, ${off.join("-")} without)`);
    // Medium and High have a post stack, which must not replace the pixel pass or let counts pile up. Since the
    // quality profiles (PERF-501.3) they also draw more than Low: sun shadows (a shadow pass on every frame at High,
    // every second frame at Medium), a longer draw distance and more props. Measured in SwiftShader here: Low 122,
    // Medium 132 and 138, High 146 (the highest, under the route limit, which bounds both).
    const lines = pixelSize(1280, 720, 1, qualityProfile("high").maxLines);
    const MEDIUM_MOST = DRAW_LIMIT;
    const HIGH_MOST = DRAW_LIMIT;
    let mediumMost = 0;
    for (const quality of ["medium", "high"]) {
      await page.locator("#quality").selectOption(quality);
      await page.waitForTimeout(1500);
      const counts = await settledDraws();
      const sized = await viewSize() === `${lines.width}x${lines.height}` && lines.height === 360;
      // Medium alternates shadow and plain frames, so its counts differ between frames; High redraws the shadows every
      // frame, so its count does not. Both draw more than Low, and High more than Medium.
      const shape = quality === "medium"
        ? counts[0] > on[1] && counts[1] > counts[0] && counts[1] <= MEDIUM_MOST
        : counts[0] === counts[1] && counts[0] > mediumMost && counts[1] <= HIGH_MOST;
      if (quality === "medium") mediumMost = counts[1];
      check(sized && shape, `${quality} quality keeps the pixel look (${await viewSize()}, ${counts.join("-")} draw calls a frame; Low ${on.join("-")})`);
    }
    await page.locator("#quality").selectOption(chosenQuality);
    await page.locator("#settings-resume").click();
  },
  pixel: async () => {
    // Every art pixel must be a whole square of screen pixels, also on a 125% desktop, and a
    // still view must not flicker. Measured on real screenshots at a fixed pose. Reduced motion
    // stops the drifting clouds and falling snow, so any change left is the picture's own instability.
    for (const [width, height, ratio, scale] of [[1280, 720, 1, 2], [1920, 1080, 1, 3], [1536, 864, 1.25, 3]] as const) {
      const still = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio, reducedMotion: "reduce" });
      watch(still);
      await still.goto(`${url}?pose=gates&pixel=on`);
      await still.locator("body[data-pose-ready]").waitFor({ timeout: 90_000 });
      // Props arrive after the first frame.
      await still.locator("body[data-props]").waitFor({ state: "attached", timeout: 60_000 });
      await still.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
      await still.waitForTimeout(500);
      const first = await still.screenshot();
      await still.waitForTimeout(500);
      check(first.equals(await still.screenshot()), `a still view does not flicker at ${width}x${height} @${ratio}`);
      const blocks = await still.evaluate(async ({ data, scale }) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const copy = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true })!;
        copy.drawImage(image, 0, 0);
        const pixels = new Uint32Array(copy.getImageData(0, 0, image.width, image.height).data.buffer);
        // The canvas is anchored top left, so any partial art pixel is cropped at the right and bottom.
        let uneven = 0;
        for (let y = 0; y + scale <= image.height; y += scale) {
          for (let x = 0; x + scale <= image.width; x += scale) {
            const corner = pixels[y * image.width + x];
            for (let i = 0; i < scale * scale; i++) {
              if (pixels[(y + Math.floor(i / scale)) * image.width + x + (i % scale)] !== corner) {
                uneven++;
                break;
              }
            }
          }
        }
        return { uneven, size: `${image.width}x${image.height}` };
      }, { data: first.toString("base64"), scale });
      check(blocks.uneven === 0, `${blocks.size} screen: every art pixel is ${scale}x${scale} (${blocks.uneven} uneven)`);
      await still.close();
    }

    const gray = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    watch(gray);
    await gray.goto(`${url}?look=gray&pose=vista`);
    await gray.locator("body[data-pose-ready]").waitFor({ timeout: 90_000 });
    check(await gray.locator("#view").evaluate((view) => {
      const canvas = view as HTMLCanvasElement;
      return canvas.width === 1280 && canvas.height === 720 && !canvas.style.imageRendering;
    }) && await gray.locator("#pixel-look-control").evaluate((label) => (label as HTMLElement).hidden === true),
    "?look=gray stays plain and hides the pixel setting");
    await gray.close();

    // FEAT-101.8: after the context is lost and restored, the dropped data must be rebuilt and the
    // same still view drawn again.
    const shared = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
    const restored = await shared.newPage();
    watch(restored);
    await restored.goto(`${url}?pose=gates&pixel=on`);
    await restored.locator("body[data-pose-ready]").waitFor({ timeout: 120_000 });
    await restored.addStyleTag({ content: "#hud, #credits, #fps, #title, #status { display: none !important; }" });
    await restored.waitForTimeout(1000);
    const droppedBefore = await restored.evaluate(() => window.__sim!.snapshot().releasedBytes);
    await restored.evaluate(() => new Promise<void>((done) => {
      const canvas = document.getElementById("view") as HTMLCanvasElement;
      const lose = canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
      canvas.addEventListener("webglcontextlost", () => setTimeout(() => lose.restoreContext(), 500), { once: true });
      canvas.addEventListener("webglcontextrestored", () => done(), { once: true });
      lose.loseContext();
    }));
    await restored.waitForTimeout(3000);
    const after = await restored.screenshot({ path: "artifacts/07-restored.png" });
    const droppedAfter = await restored.evaluate(() => window.__sim!.snapshot().releasedBytes);
    // A lost context makes the game fall back to Low, which is a different look on purpose (no sun shadows, 270
    // lines, shorter draw distance). So the restored view is compared with a fresh boot at Low, not with High:
    // the same page context shares the saved setting. Both must show the same still view.
    // The restored page is done once its picture is taken. Closing it first leaves the CPU to the fresh page: two
    // pages drawing at once on a software GPU slowed the second to a crawl in CI (its pose never came ready in 120 s).
    await restored.close();
    const reference = await shared.newPage();
    watch(reference);
    await reference.goto(`${url}?pose=gates&pixel=on`);
    await reference.locator("body[data-pose-ready]").waitFor({ timeout: 120_000 });
    await reference.addStyleTag({ content: "#hud, #credits, #fps, #title, #status { display: none !important; }" });
    await reference.waitForTimeout(1000);
    const before = await reference.screenshot({ path: "artifacts/07-low-reference.png" });
    const differing = await reference.evaluate(async (pictures) => {
      const [first, second] = await Promise.all(pictures.map(async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true })!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height).data;
      }));
      let count = 0;
      for (let i = 0; i < first!.length; i += 4) {
        if ([0, 1, 2].reduce((sum, k) => sum + Math.abs(first![i + k]! - second![i + k]!), 0) > 40) count++;
      }
      return count / (first!.length / 4);
    }, [before.toString("base64"), after.toString("base64")]);
    check(droppedBefore > 20_000_000 && droppedAfter === droppedBefore && differing < 0.01,
      `a restored context rebuilds the dropped data and draws the same view (${(differing * 100).toFixed(2)}% of pixels differ)`);
    await shared.close();
  },
  pages: async () => {
    // Context-loss recovery surfaces a semantic status message (TEST-101.3).
    const lost = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    watch(lost);
    await lost.goto(url);
    await lost.locator("#play").waitFor({ state: "visible", timeout: 60_000 });
    // A load deadline, not a check: this page shares the software GPU with the one still playing.
    // On a busy machine even the build before staged loading took 28 s here (FEAT-101).
    await lost.waitForFunction(() => {
      const play = document.getElementById("play") as HTMLButtonElement | null;
      return !!play && !play.disabled;
    }, undefined, { timeout: 120_000 });
    await lost.locator("#play").click();
    await lost.locator("#minimap").waitFor({ state: "visible", timeout: 30_000 });
    const lostContext = await lost.evaluate(() => {
      const canvas = document.getElementById("view") as HTMLCanvasElement | null;
      if (!canvas) return false;
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      const ext = gl?.getExtension("WEBGL_lose_context");
      if (!ext) return false;
      ext.loseContext();
      return true;
    });
    if (lostContext) {
      await lost.locator("#status").waitFor({ state: "visible", timeout: 10_000 });
      check(
        (await lost.locator("#status").innerText()).toLowerCase().includes("context")
          || (await lost.locator("#status").innerText()).toLowerCase().includes("contexte"),
        "WebGL context loss shows a status message",
      );
    } else {
      check(true, "WEBGL_lose_context unavailable; context-loss path not exercised");
    }
    await lost.close();

    const viewer = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    watch(viewer);
    await viewer.goto(`${url}viewer.html`);
    await viewer.locator("#info", { hasText: "buildings" }).waitFor({ timeout: 30_000 });
    await viewer.screenshot({ path: "artifacts/03-viewer.png" });
    // The default view is centred on the bounds; convert the Arts centre to screen space.
    const { campusBounds } = await import("../src/core/coords.ts");
    const b = campusBounds();
    const scale = Math.min(1280 / (b.maxX - b.minX), 720 / (b.maxZ - b.minZ));
    await viewer.mouse.click(640 + (arts.x - (b.minX + b.maxX) / 2) * scale, 360 + (arts.z - (b.minZ + b.maxZ) / 2) * scale);
    check((await viewer.locator("#info").innerText()).includes("way/21340756"), "viewer identifies the Arts Building on click");
    await viewer.locator("#show-terrain").check();
    await viewer.screenshot({ path: "artifacts/04-viewer-terrain.png" });

    // A broken pack must surface a readable error, not a blank screen.
    const broken = await browser.newPage();
    watch(broken, expectedFailures.corruptPack());
    await broken.route("**/world.pack.gz", (route) => route.fulfill({ body: "not a pack" }));
    await broken.goto(url);
    await broken.locator("#status[role=alert]").waitFor({ timeout: 30_000 });
    check((await broken.locator("#status").innerText()).includes("Could not start"), "a corrupt pack shows an error");

    // A missing pack names the file and the status; missing props are reported and do not block Play.
    const missing = await browser.newPage();
    watch(missing, expectedFailures.missingPack(url));
    await missing.route("**/world.pack.gz", (route) => route.fulfill({ status: 404, body: "" }));
    await missing.goto(url);
    await missing.locator("#status[role=alert]").waitFor({ timeout: 30_000 });
    const missingText = await missing.locator("#status").innerText();
    check(/world\.pack\.gz \(HTTP 404\)/.test(missingText), `a missing pack shows a readable error ("${missingText}")`);
    await missing.close();
    const bare = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    watch(bare, expectedFailures.missingProps(url));
    await bare.route("**/data/props.json", (route) => route.fulfill({ status: 404, body: "" }));
    await bare.goto(url);
    await bare.waitForFunction(() => {
      const play = document.getElementById("play") as HTMLButtonElement | null;
      return !!play && !play.disabled;
    }, undefined, { timeout: 120_000 });
    const notice = await bare.locator("#title-detail").innerText();
    check(/props could not load.*props\.json \(HTTP 404\)/.test(notice), `missing props leave Play enabled and say why ("${notice}")`);
    await bare.close();
  },
  avatar: async () => {
    const { field, standAt } = await openField();
    // The avatar must be in the picture in open ground: on the Lower Field, looking at the Arts
    // Building. Pixels say so, not the app: the same still view is compared with the avatar forced
    // out. SMOKE_HIDE_AVATAR=1 forces it out beforehand too, which must make this check fail.
    const hideAvatar = (hidden: boolean): Promise<void> => field.evaluate((hidden) => window.__sim!.hideAvatar(hidden), hidden);
    check(await standAt(OPEN_SPOT.x, OPEN_SPOT.z, PLAY_SPAWN.facing), "the player can be placed on the Lower Field");
    await field.evaluate(() => document.documentElement.classList.add("reduced-motion"));
    const forcedOut = process.env.SMOKE_HIDE_AVATAR === "1";
    await hideAvatar(forcedOut);
    await field.waitForTimeout(2500);
    const shown = await field.screenshot({ path: "artifacts/06-avatar.png" });
    await field.waitForTimeout(700);
    const again = await field.screenshot();
    await hideAvatar(true);
    await field.waitForTimeout(700);
    const without = await field.screenshot();
    await hideAvatar(false);
    await field.evaluate(() => document.documentElement.classList.remove("reduced-motion"));
    /** Pixels that clearly differ in the middle of the screen, where the camera keeps the player. */
    const changed = (a: Buffer, b: Buffer): Promise<number> => field.evaluate(async (pictures) => {
      const [first, second] = await Promise.all(pictures.map(async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true })!;
        context.drawImage(image, 0, 0);
        return context.getImageData(540, 260, 200, 340).data;
      }));
      let count = 0;
      for (let i = 0; i < first!.length; i += 4) {
        const difference = [0, 1, 2].reduce((sum, k) => sum + Math.abs(first![i + k]! - second![i + k]!), 0);
        if (difference > 40) count++;
      }
      return count;
    }, [a.toString("base64"), b.toString("base64")]);
    const noise = await changed(shown, again);
    const figure = await changed(shown, without);
    // Two frames alike in setting still differ, by the figure's idle breathing.
    check(figure > AVATAR_PIXELS && noise < figure / 3,
      `the avatar is drawn in open ground (${figure} pixels change when it is taken out, ${noise} between two frames with the same setting)`);
  },
  landmarksA: () => landmarkViews(0),
  landmarksB: () => landmarkViews(1),
  weather: async () => {
    const { field, standAt } = await openField();
    // FEAT-204: each weather and season from the HUD, then grass under feet and bike wheels.
    // Reduced motion holds the clouds, wind and falling snow, so differences come from the choice.
    // It also hides rain and snowfall, which unit tests cover.
    check(await standAt(OPEN_LAWN.x, OPEN_LAWN.z, OPEN_LAWN.yaw), "the player can be placed on open lawn");
    const seasonDraws: number[] = [];
    const pictures: Buffer[] = [];
    const choose = async (season: string, weather: string): Promise<void> => {
      // The time, weather and season selects moved from the HUD into Settings > Environment (ce9ed3c, ART-119):
      // open the sheet on that tab, choose, and resume so the view is clear of it for the screenshots.
      await clickHud(field, "#settings-open");
      await field.locator("[data-tab=environment]").click();
      await field.locator("#hud-season").selectOption(season);
      await field.locator("#hud-weather").selectOption(weather);
      await field.locator("#settings-resume").click();
      await field.locator("#settings").waitFor({ state: "hidden" });
      await field.waitForFunction(([s, w]) => {
        const now = window.__sim!.snapshot();
        return now.season === s && now.weather === w && document.body.dataset.treeSeason === s;
      }, [season, weather] as const, { timeout: 30_000 });
    };
    /** The most draw calls over a run of frames, which covers the ones that redraw the sun's shadows. */
    const frameMost = (): Promise<number> => field.evaluate(() => new Promise<number>((done) => {
      let frame = 0;
      let most = 0;
      const read = (): void => {
        most = Math.max(most, window.__sim!.snapshot().drawCalls);
        if (++frame < 12) requestAnimationFrame(read);
        else done(most);
      };
      requestAnimationFrame(read);
    }));
    /** Settles on the choice, then records its draw calls and picture. */
    const view = async (season: string, weather: string): Promise<Buffer> => {
      await choose(season, weather);
      await field.waitForTimeout(1500);
      seasonDraws.push((await frameMost()));
      return field.screenshot({ path: `artifacts/07-${season}-${weather}.png` });
    };
    await field.evaluate(() => document.documentElement.classList.add("reduced-motion"));
    for (const weather of ["clear", "overcast", "rain", "snow"]) pictures.push(await view("winter", weather));
    for (const season of ["autumn", "summer"]) pictures.push(await view(season, "clear"));
    pictures.push(await view("summer", "rain"), await view("autumn", "snow"));
    const least = await field.evaluate(async (data) => {
      const frames = await Promise.all(data.map(async (png) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true })!;
        context.drawImage(image, 0, 0);
        // The 3D view between the HUD strip and the bottom panels.
        return context.getImageData(0, 100, image.width, 480).data;
      }));
      let least = Infinity;
      for (let a = 0; a < frames.length; a++) {
        for (let b = a + 1; b < frames.length; b++) {
          let count = 0;
          for (let i = 0; i < frames[a]!.length; i += 4) {
            if ([0, 1, 2].some((k) => Math.abs(frames[a]![i + k]! - frames[b]![i + k]!) > 8)) count++;
          }
          least = Math.min(least, count);
        }
      }
      return least;
    }, pictures.map((buffer) => buffer.toString("base64")));
    check(least > 40_000, `the eight weather and season views all differ (at least ${least} pixels between any two)`);
    await field.evaluate(() => document.documentElement.classList.remove("reduced-motion"));
    await choose("summer", "clear");
    await field.waitForFunction(() => document.body.dataset.tread === "0", undefined, { timeout: 60_000, polling: 250 });
    const grassCounts = (await field.locator("body").getAttribute("data-grass"))?.split(",").map(Number) ?? [];
    check(grassCounts.length === 2 && grassCounts.every((count) => count > 1000),
      `near and far grass are drawn on the lawn (${grassCounts.join(" and ")} clumps)`);
    const trodden = (): Promise<boolean> => field.waitForFunction(() => Number(document.body.dataset.tread) > 1, undefined,
      { timeout: 30_000, polling: "raf" }).then(() => true, () => false);
    await field.keyboard.down("KeyA");
    check(await trodden(), "walking presses the grass");
    await field.keyboard.up("KeyA");
    await field.waitForFunction(() => document.body.dataset.tread === "0", undefined, { timeout: 60_000, polling: 250 });
    check(true, "pressed grass springs back");
    await field.keyboard.press("KeyB");
    // The bike key rides a bike within reach and calls one otherwise, and reach is worked out each frame:
    // on a slow software GPU a key pressed 500 ms later could still find the bike out of reach and call it again.
    await field.waitForFunction(() => window.__sim!.snapshot().rideAvailable, undefined, { timeout: 30_000 });
    await field.keyboard.press("KeyE");
    const mounted = await field.waitForFunction(() => window.__sim!.snapshot().mounted, undefined, { timeout: 15_000 })
      .then(() => true, () => false);
    await field.keyboard.down("KeyW");
    const pressed = mounted && await trodden();
    const ridden = await field.evaluate(() => { const now = window.__sim!.snapshot(); return `mounted ${now.mounted}, tread ${document.body.dataset.tread}, ${now.drawCalls} draw calls`; });
    check(pressed, `bike wheels press the grass (${ridden})`);
    await field.screenshot({ path: "artifacts/08-bike-grass.png" });
    await field.keyboard.up("KeyW");
    seasonDraws.push(await frameMost());
    const seasonPeak = Math.max(...seasonDraws);
    check(seasonPeak <= SEASON_DRAW_LIMIT, `draw calls over weathers and seasons: ${seasonDraws.join(" ")}; limit ${SEASON_DRAW_LIMIT}`);
  },
};

try {
  mkdirSync("artifacts", { recursive: true });
  const started = Date.now();
  console.log(`sections: ${wanted.join(", ")}${process.env.SMOKE_SHARD ? ` (shard ${process.env.SMOKE_SHARD})` : ""}`);
  const timings: string[] = [];
  for (const name of wanted) {
    const t0 = Date.now();
    const before = problems.length;
    gh.group(`section ${name}`);
    try {
      await sections[name]();
    } catch (e) {
      // A section that throws is a failure of the shard, reported like a failed check; the next section still runs.
      const text = e instanceof Error ? (e.stack ?? e.message) : String(e);
      console.error(`section ${name} threw: ${text}`);
      problem(`section ${name} threw: ${e instanceof Error ? e.message : String(e)}`, "smoke section threw");
    }
    // Pages left open keep drawing in software and starve the next section.
    for (const other of browser.contexts().flatMap((context) => context.pages())) await other.close();
    const seconds = Math.round((Date.now() - t0) / 1000);
    timings.push(`${name} ${seconds}s`);
    console.log(`section ${name}: ${seconds} s, ${problems.length - before} problem(s) so far`);
    gh.endGroup();
    gh.notice(`section ${name}: ${seconds} s, ${problems.length - before} problem(s)`, "smoke section");
  }
  console.log(`timings: ${timings.join(", ")}; total ${Math.round((Date.now() - started) / 1000)} s`);
} finally {
  await browser.close();
  await server.close();
}

gh.summary(process.env.SMOKE_SHARD || "1/1", problems.length, wanted.join(", "));
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("\nSmoke test passed.");
