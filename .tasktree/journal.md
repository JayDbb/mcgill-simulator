# Journal

## 2026-11-30

- Initialized tasktree 0.1.1 in Companion Repository Mode; split by phase.
- Source: SPEC.md at 065dbef, plus a review of it. SPEC.md was not edited.
- Additions beyond the spec: French/English UI, Quebec Law 25 review, deployment, trademark and ODbL checks.
- Assumptions pending approval: Fun Mode in Phase 4; Phase 3 tag and boards Regular-only; extra camera views in Phase 2; single app before monorepo.
- Dataset and policy notes come from web search summaries; no files were downloaded.
- Not committed yet.
- Moved from the companion repo mcgill-simulator.tasktree to .tasktree/ (Local Mode) at the user's request: the team is small. Removed source-repo.md and the empty sessions/ folder. This replaces the Companion Mode entry above.
- Added VISION.md and AGENT.md as drafts for review.
- Added README.md with project overview and tasktree navigation.
- The user asked for no human bottleneck before an overnight agent swarm: agents or reviewer subagents approve decisions and code. [H] tasks became #decision tasks. Real-world permissions, people, devices and outward actions moved to OPS-900 (non-blocking, IDs preserved). Replaces the earlier pending-approval notes: agents may now settle them. The detailed autonomy and git rules were drafted by the agent and not yet reviewed by the user.
- An independent subagent reviewed the swarm rules. Fixed: worktree bootstrap, [-] not-planned status, waivable gate checks, safe merges, task state recovery, measurement and landmark review honesty, deploy wording. Kept the OPS-800 pointer ID (reusing OPS-900 fails lint). Not test-run with a swarm.
- The user decided all work happens on main. Replaced the swarm/* branch flow: agents now pull --rebase, claim tasks by pushing, and push reviewed work to origin/main. OPS-900.3 marked [-]. Supersedes the earlier no-push rule. Not test-run.
- The user rejected the 22-33 week estimate for parallel agents and expects under 3 days. Set a 3-day target for Phases 0-2, with 3 and 4 as stretch (that cut was proposed by the agent). Throughput not measured yet.
- At the user's request, compressed the schedule to an 8-hour target with more parallel work. Same scope, gates and stretch phases. Replaces the 3-day target. Not measured.
- At the user's request, split work into BRIK.md (world) and JUSTIN.md (game), with takeover when the other lane stalls, commit and push as work advances, and conflict steps. Lane assignment, the 30-minute threshold and work-ahead rule were drafted by the agent. Not test-run.
- Claimed by Brik's lane at the user's request to build the project skeleton: INF-001 and FEAT-001 (Justin's lane, taken by direct request), DATA-002, DATA-003, DATA-001.6.
- Heartbeat (brik): skeleton in progress. Config, coordinates, pack format, collision, controller and camera written locally; not reviewed or pushed yet.
- (brik) Skeleton pushed at the user's request before verification of the review fixes finished. An independent review found must-fix issues (roof/collision mismatch, weak tests, validation gaps, disclaimer, docs); fixed, with 36 tests, pack check and build passing, and six deliberate breakages caught. Pending: smoke rerun without its one test-caused console warning, reviewer re-check, task marks.
- (brik) Reviewer re-check found no remaining must-fix issues. Marked [x]: INF-001 (.1-.5), DATA-003 (.1-.5), FEAT-001.3-.7, DATA-001.6, DATA-002.1, SEC-001.4, DOC-001.3-.4. [Q]: FEAT-001 (.1, .2), DATA-002.4. Released the DATA-002 claim; DATA-002.3 is still open. All claims from this run are released.
- Reviewer's non-blocking findings: courtyard walls of relation/5232096 face the wrong way; the report wording about relation/15982217 overstates what is known.
- (brik) Fixed the courtyard wall winding in relation/5232096, with a wall-direction test; reviewer verified code and test. Correction: the earlier finding about relation/15982217 was wrong. Its separate ring comes from outer-tagged members, so the original report wording stands.
- (brik) Claimed the terrain work: DATA-001.1-.5 and DATA-002 (.2-.6). Order: independent survey checkpoints first (DATA-002.2), reviewed before any height error is measured.
- (brik) Replaced the stand-in terrain with the NRCan HRDEM DTM. Marked [x]: DATA-002.3, DATA-002.4, FEAT-001.1, FEAT-001.2. DATA-002.2 is [B] (survey sheet licence unclear; OPS-900.5), so height accuracy is unverified and REL-001 cannot pass. All Brik claims are released.
- (brik to justin) `TerrainGrid` gained optional `originElevation`; `sampleTerrain` now follows the mesh triangles; `buildingExtent` follows terrain along edges; I added an elevation credit to index.html and locale.ts. New tasks found in review, in your lane: FEAT-103.8 (no uphill limit on steep cells) and UX-101.9 (reviewer: title camera inside buildings in 736 of 1440 frames, avatar hidden at spawn; present before this change). `npm run smoke` also shows 4 SwiftShader ReadPixels warnings that make it exit non-zero.
