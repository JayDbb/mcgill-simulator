# McGill Simulator

A browser-based 3D McGill campus you can walk around, inspired by [Stanford Simulator](https://stanfordsimulator.com/). This is a working name; its use is not cleared yet.

**This is an unofficial project. It is not affiliated with or endorsed by McGill University.**

**Status:** early prototype. You can walk a gray-box campus built from OpenStreetMap footprints. Terrain comes from a 1 m federal elevation model, resampled to 4 m. **Its height accuracy on campus is not verified.**

## Run it

Needs Node 24 or newer.

```sh
npm ci
npm run dev        # open the printed URL; /viewer.html shows the map data
npm run check      # lint, types, tests, pack check and build: what CI runs
npm run smoke      # after a build: browser test, needs Google Chrome and a display GPU or software WebGL
```

Controls: click to look around (Esc releases), WASD or arrows to move, Left Shift to sprint, Space to jump, E ride / B call bike, H Campus Dash, F/Q/V camera, M map, wheel to zoom, backquote for the debug overlay. Display settings include Campus life density and ambient mute/volume; ambient life also needs `?life=1` until the smoke draw limit is raised.

How the code is organized: [architecture](docs/architecture.md), [coordinates](docs/coordinates.md), [data format](docs/data-format.md).

## Data and licenses

| Data | Source | License |
|---|---|---|
| Buildings, ways, green areas | [OpenStreetMap](https://www.openstreetmap.org/copyright) via Overpass; extract in `data/raw/` | ODbL 1.0, © OpenStreetMap contributors |
| Terrain | [NRCan HRDEM mosaic](https://open.canada.ca/data/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b), 1 m DTM; campus window in `data/raw/` | [Open Government Licence – Canada 2.0](https://open.canada.ca/en/open-government-licence-canada). Contains information licensed under the Open Government Licence – Canada. |
| Most building heights | The same mosaic, 1 m DSM minus DTM; campus window in `data/raw/` | [Open Government Licence – Canada 2.0](https://open.canada.ca/en/open-government-licence-canada). Contains information licensed under the Open Government Licence – Canada. |

The extract and the pack derived from it are OpenStreetMap data under ODbL. Provenance is in `docs/provenance/` and the pack manifest. Rebuild the pack with `npm run data:build`; see [data format](docs/data-format.md). The project code has no license yet.

## Known inaccuracies

- Terrain height accuracy is unverified: no openly licensed survey reference has been found (`DATA-002.2`). On the 4 m grid, stairs, terraces and retaining walls are smoothed into slopes.
- Building heights are unverified. Most are one percentile of a federal surface model over the OSM footprint, which can include trees or miss towers and later construction. Some, including the Leacock Building, are still a 10 m default. See the [height report](data/reports/building-heights.md).
- Buildings are flat-roofed blocks with no entrances, arches or passages, so some real walkways are blocked.
- Roddick Gates is drawn on the map only, with no 3D model or collision.
- Walls, fences, trees, stairs and water are not modelled. You can walk through anything that is not a building.
- Frame rate has no budget work yet (`PERF-101`). One early measurement is in its [detail file](.tasktree/details/p1-mvp/performance-mvp.md).

## Vision

In the long term, someone who has never been to Montreal can learn their way around campus, and someone who left years ago can recognize it. See [VISION.md](VISION.md) (draft).

## What's here

| Path | What it is |
|---|---|
| [VISION.md](VISION.md) | Why we're building this and what it is not (draft) |
| [SPEC.md](SPEC.md) | Reverse-engineering notes on Stanford Simulator and a proposed McGill build. It has known inconsistencies |
| [.tasktree/](.tasktree/TASKTREE.md) | Tasks, decisions and blockers for the whole project |
| [docs/art-direction.md](docs/art-direction.md) | The Montreal look: "Heure bleue" |
| [AGENT.md](AGENT.md) | Rules for AI agents, also useful for people (draft) |
| [BRIK.md](BRIK.md), [JUSTIN.md](JUSTIN.md) | Each person's tasks and start prompt |
| `src/`, `tools/`, `tests/` | App, data pipeline and tests |
| `data/`, `public/data/pack/` | OSM extract, quality report and the built world pack |
| `docs/` | Architecture, coordinates, data format and provenance |
| `.agents/` and `.claude/` | The `mcgill-commit` skill for writing commits |

`.tasktree/` and the two skill folders are hidden. Use `ls -a` or show hidden files in your editor.

## Start here

1. Read [VISION.md](VISION.md).
2. Open the [task index](.tasktree/TASKTREE.md). It shows the phases, their order, the next task and open blockers.
3. Read [AGENT.md](AGENT.md) before changing anything.
4. Open your lane: [BRIK.md](BRIK.md) or [JUSTIN.md](JUSTIN.md).
5. Use [SPEC.md](SPEC.md) as a reference. Each task's detail file names the relevant sections.

## Phases

| Phase | Goal | Tasks |
|---|---|---|
| Decisions | Scope, team, name and data licenses; runs alongside Phase 0 | [open](.tasktree/phases/decisions/TASKTREE.md) |
| 0 | Test the data and build a gray-box area you can walk | [open](.tasktree/phases/p0-data/TASKTREE.md) |
| Look | Montreal "Heure bleue" visuals; priority track | [open](.tasktree/phases/p1v-look/TASKTREE.md) |
| Stability | Integration, verification and hardening, all night | [open](.tasktree/phases/p5-stability/TASKTREE.md) |
| 1 | Offline exploration MVP | [open](.tasktree/phases/p1-mvp/TASKTREE.md) |
| 2 | Campus polish and activities | [open](.tasktree/phases/p2-polish/TASKTREE.md) |
| 3 | Social beta | [open](.tasktree/phases/p3-social/TASKTREE.md) |
| 4 | Fun Mode and expansion | [open](.tasktree/phases/p4-fun/TASKTREE.md) |

## Using the tasktree

It's plain Markdown, so you only need an editor. We use [tasktree](https://github.com/alvax64/tasktree) in Local Mode; installing its skill is optional.

```text
.tasktree/
├── TASKTREE.md          start here
├── phases/              task list for each phase
├── details/             goal, completion criteria and spec sections for each main task
├── status-legend.md     what the markers mean
├── config.md            tasktree settings
├── journal.md           what changed and which assumptions are pending
└── completed.md         log of compacted completed tasks
```

A task looks like `DATA-001.1`: the first subtask of `DATA-001`.

| Marker | Meaning |
|---|---|
| `[ ]` | Pending |
| `[I]` | In progress |
| `[x]` | Done |
| `[-]` | Not planned (reviewed decision) |
| `[B]` | Blocked |
| `[Q]` | Waiting for verification |
| `[R]` | Waiting for an independent reviewer subagent |
| `[H]` | Human-only; used only in the non-blocking queue |
| `[?]` | Needs investigation |
| `[!]` | Risk or urgent |

To work on a task:

1. Run `git pull --rebase` and check nobody else has the task. In a swarm, the orchestrator assigns it.
2. Mark it `[I]` with your name, then commit and push so others see it.
3. Record findings in its parent's detail file, and add any new tasks you discover.
4. Mark it `[x]` only after checks pass and an independent reviewer approves.
5. Update the journal. If the next task or blockers changed, update the task index.

Never delete unfinished tasks or reuse task IDs.

## Agent swarms

Agents decide and review among themselves, using the rules in [AGENT.md](AGENT.md). All work happens on `main`: agents pull, commit and push reviewed work, following the same rules. Deploying and real-world permissions wait in the [human-only queue](.tasktree/phases/human-only/TASKTREE.md), which does not block their work. After a run, check `.tasktree/sessions/` and that queue.

## Next step

The index lists the current next task. To begin, it is `DATA-001.1`: check whether Montreal's 3D building data covers McGill.

## Commits

Use the `mcgill-commit` skill: `/mcgill-commit` or `$mcgill-commit`, depending on your agent.
