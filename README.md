# McGill Simulator

A browser-based 3D McGill campus you can walk around, inspired by [Stanford Simulator](https://stanfordsimulator.com/). This is a working name; its use is not cleared yet.

**This is an unofficial project. It is not affiliated with or endorsed by McGill University.**

**Status:** early prototype, playable offline in a desktop or touch browser. It is not deployed anywhere public. **Its height accuracy on campus (terrain and buildings) is not verified, and nothing in it has been checked on site.** The name is not cleared with McGill.

What exists now (each item, where it lives and how to try it: [features](docs/features.md)):

- The campus from OpenStreetMap footprints on a 4 m terrain grid made from a 1 m federal elevation model, with facades and roofs styled from OSM tags, 12 hand-built landmarks (Arts, Roddick Gates, Redpath Museum, McLennan and Redpath libraries, Leacock, Burnside, Schulich, Macdonald Engineering, James Administration, Morrice, Strathcona, McIntyre), stairs with treads, and walls, fences and railings from OSM that block walking.
- Trees, street lamps, benches, bins, bike racks and signs from OSM, plus a few props of our own placed as art, not survey data; water (fountains, streams) drawn only, with no swimming or collision; time of day, weather (clear, overcast, snow, rain) and seasons (winter, autumn, summer).
- Walking, jumping, a bike with racks, sledding and snowballs in winter, photo mode, emotes (a snow angel leaves an imprint), the Campus Dash, and optional Fun Mode abilities.
- Place search with a waypoint arrow, a map with teleport, a campus passport, a "Where on campus?" guessing game, a "Share this place" link, English and French.
- Optional online features (account, chat, notes, tag, rankings) need a server you start yourself on your own computer. They are off by default, talk only to a loopback address and are not deployed.

## Run it

Needs Node 24 or newer.

```sh
npm ci
npm run dev        # open the printed URL; /viewer.html shows the map data
npm run check      # lint, types, tests, pack check and build: what CI runs
npm run smoke      # after a build: browser test, needs Google Chrome and a display GPU or software WebGL
```

Controls: click the view to look around (Esc releases), WASD or arrows to move, Shift to sprint, Space to jump, M for the map. The full table, touch controls and remapping are in [controls](docs/controls.md). Ambient life (students, squirrels, steam) is drawn only with `?life=1` in the URL, until the smoke test's draw-call limit is raised; its density is under Settings, Display.

How the code is organized: [architecture](docs/architecture.md), [features](docs/features.md), [controls](docs/controls.md), [coordinates](docs/coordinates.md), [data format](docs/data-format.md).

## Data and licenses

| Data | Source | License |
|---|---|---|
| Buildings, ways, green areas | [OpenStreetMap](https://www.openstreetmap.org/copyright) via Overpass; extract in `data/raw/osm-campus.json.gz` | ODbL 1.0, © OpenStreetMap contributors |
| Walls, fences, railings, gates, rails beside steps | OpenStreetMap via Overpass; `data/raw/walls/osm-walls.json.gz`, built into the pack's `barriers` | ODbL 1.0, © OpenStreetMap contributors |
| Trees, lamps, benches, bins, bike racks, bollards, sign names | OpenStreetMap via Overpass; `data/raw/osm-props.json.gz`, built into `public/data/props.json` | ODbL 1.0, © OpenStreetMap contributors |
| Fountains and streams | OpenStreetMap via Overpass; `data/raw/osm-water.json.gz`, built into `data/water.json` | ODbL 1.0, © OpenStreetMap contributors |
| Facade and road-marking tags | Tags copied from the same extract into `data/facade-osm-tags.json` and `src/render/layers/ground/wayTags.json` | ODbL 1.0, © OpenStreetMap contributors |
| Terrain | [NRCan HRDEM mosaic](https://open.canada.ca/data/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b), 1 m DTM; campus and outer windows in `data/raw/` | [Open Government Licence – Canada 2.0](https://open.canada.ca/en/open-government-licence-canada). Contains information licensed under the Open Government Licence – Canada. |
| Most building heights | The same mosaic, 1 m DSM minus DTM; campus window in `data/raw/` | [Open Government Licence – Canada 2.0](https://open.canada.ca/en/open-government-licence-canada). Contains information licensed under the Open Government Licence – Canada. |

Everything derived from the OpenStreetMap rows is OpenStreetMap data under ODbL, including the pack and `props.json`. The in-game credits and map carry the attribution; saved photos carry the credit line. Landmark shapes, artistic props (`data/props-placement.json`), colours and the procedural ambient sound are our own work. Landmarks were modelled by eye with openly licensed photographs as references (`docs/provenance/landmark-references.json`); none is stored or shown. Montreal's LiDAR and LOD2 building data were inspected offline only and nothing from them ships (see `data/reports/`; the images in `docs/screenshots/lod2/` are credited in `docs/screenshots/NOTICE.md`). Provenance is in `docs/provenance/` and the pack manifest. Rebuild with `npm run data:build` (and `npm run props:build`, `npm run water:build`); see [data format](docs/data-format.md). The project code has no license yet.

## Known inaccuracies

- **Not verified on site, and not verified against a survey.** Terrain height accuracy is unverified: no openly licensed survey reference has been found (`DATA-002.2`). The elevation data is from a late-2023 survey and campus has changed since ([changes report](data/reports/campus-changes.md), not a complete list).
- On the 4 m grid, real stairs, terraces and retaining walls are smoothed into slopes. Stair treads are drawn from OSM `highway=steps` lines at heights taken from that smoothed terrain, so riser counts, depths and landings do not match the real flights.
- Building heights are unverified. Most are one percentile of a federal surface model over the OSM footprint, which can include trees or miss towers and later construction. 22 of 750 are still a 10 m default, and the pack's Leacock height is one of them; the hand-built Leacock model uses estimates of ours. See the [height report](data/reports/building-heights.md).
- Pack buildings are solid blocks. Wall material, roof shape and material come from OSM tags where present and otherwise from a seeded choice of ours; windows are our own pattern, and doors are placed by rule, not at real entrances. You cannot go inside or through them, so real arches and passages are blocked except where a hand-built landmark has them. Hand-built landmarks were modelled from a few photographs: details, colours and the sides not photographed are guesses.
- Walls, fences and railings come from OSM with default thickness and height (258 of 300 runs have no tagged height). Openings are cut only where a mapped path, road or gate crosses. A fence with no mapped gap blocks for real, for example the one across the Lower Field ([barrier report](data/reports/barriers.md)).
- Trees: OSM gives positions only. Species, height and crown are invented, and coverage is uneven; street lamps outside the core are mostly unmapped ([props report](data/reports/osm-props.md)). Props from `props-placement.json` are artistic and say nothing about the real campus.
- Water is drawn from OSM and cannot be entered; `waterAt` returns `null`, so you walk through it. Water level and stream width are assumed.
- Sled spots, the Campus Dash checkpoints, the Y-intersection position and the bike racks are game places of ours. They say nothing about what is allowed or where things are. The game is not a safety or accessibility routing tool and its waypoint arrow is a straight line.
- Frame rate: one partial, unreviewed set of measurements exists ([performance report](data/reports/performance.md)). It was taken on one laptop with a busy GPU and 60 Hz on integrated graphics is unverified. There are no performance guarantees.
- The McGill name is not cleared (`SEC-001`), the project is unofficial, and nothing is deployed publicly.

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
| `data/`, `public/data/` | OSM extracts, reports, and the built world pack and `props.json` |
| [docs/features.md](docs/features.md), [docs/controls.md](docs/controls.md) | What is built, where it lives in code and how to try it; every key and touch control |
| `docs/` | Also architecture, coordinates, data format, provenance and policy drafts |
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

The index lists the current next task under "Next Recommended Task" in [.tasktree/TASKTREE.md](.tasktree/TASKTREE.md).

## Commits

Use the `mcgill-commit` skill: `/mcgill-commit` or `$mcgill-commit`, depending on your agent.
