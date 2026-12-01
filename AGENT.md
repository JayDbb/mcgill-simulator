# Agent Guide

## Read first

1. `VISION.md`: why the project exists.
2. Your lane file: `BRIK.md` or `JUSTIN.md`. If you do not know your lane, ask the person who started you; in an unattended run, stop and report.
3. `.tasktree/TASKTREE.md`: current tasks, blockers and next step.
4. `SPEC.md`: only the sections your task needs.

## Current state

There is a walkable, styled prototype on real OSM footprints and a real elevation model whose **height accuracy is unverified**. `docs/features.md` lists what is built and where it lives; `?look=gray` still draws the plain gray boxes. Read `docs/architecture.md` before changing code. Much of `SPEC.md` is still a plan: do not describe it as built.

- `npm ci`, then `npm run check` (lint, types, tests, pack check, build). It must pass before any push.
- `npm run smoke` after a build, for changes to anything visible or interactive. Add checks to it as features land.
- After changing the pipeline, its inputs or the pack layout, run `npm run data:build` and commit the pack.
- `src/world/types.ts` is the contract between the two lanes. Tell the other lane in the journal when you change it.

## The spec

- Keep its labels. An inference or recommendation about Stanford is not a confirmed fact or a requirement.
- It has known inconsistencies, listed under `DOC-002` in the tasktree. Do not resolve them silently.
- Agents settle tasks tagged `#decision`; see Autonomy.

## Tasks

- Task state lives in `.tasktree/` ([tasktree](https://github.com/alvax64/tasktree), Local Mode). Update it as you work and add the tasks you discover.
- Mark `[x]` only after checks pass and an independent reviewer approves. Record both as evidence.
- Never delete unfinished tasks or reuse task IDs.
- The team is small and task state travels with the code, so check for others' changes before editing it.

## Autonomy

Agents run unattended. Do not stop to ask a person.

- **Decisions (`#decision`):** pick the simplest reversible option that fits `VISION.md`. A reviewer must approve it. Record options, reason and how to reverse it in the parent's detail file.
- **Review:** a reviewer is a fresh subagent that did not write the work. Give it the task, its done-when criteria and the diff or decision, not your conclusion. It runs the checks itself and approves or rejects with reasons. This applies to code, decisions, docs and phase gates. For landmark recognition, review blind: show screenshots and openly licensed reference photos without names, and ask it to match them.
- **Visual criteria:** the reviewer inspects screenshots of the running app. If it cannot run or see something, that item is unverified.
- **Retries:** after 3 rejections or failed attempts, mark `[B]`, record why and take other work.
- **No faking:** never weaken a test, budget or criterion to pass. A reviewer's approval does not override a failing check.
- **Gates:** all criteria must be verified. The only waivable checks are those that need physical hardware the machine lacks, including GPU-dependent timing (frame rate and long tasks) when no GPU is usable. Add them to `OPS-900` and list them in the gate evidence. Functional checks and measured failures are never waivable.
- **Not planned:** when a reviewed decision defers or rejects work, mark it `[-]` with the reason. A parent can be `[x]` when each child is `[x]` or `[-]` and its own criteria pass. Never use `[-]` for gate criteria or to avoid failed or difficult work.
- **Measure honestly:** record checkpoints, reference sources and tolerances, and get them reviewed, before measuring against them. References must be independent of the model's input data; otherwise the check is unverified.
- **Human-only:** if something needs `OPS-900`, add it there, do any safe local part and continue. Never deploy, publish, contact anyone outside, spend money, create accounts or accept agreements.
- **Unclear license:** do not use the data or asset. Pick another source.
- **Independent tracks:** `ART-*` and `TEST-5xx`/`PERF-501`/`DOC-501` are not behind `REL-001`. They can be `[x]` with passing checks, evidence and reviewer approval. This does not verify height or datum accuracy and passes no phase gate. A `FEAT` or `DATA` task that overlaps one stays open or `[Q]` until verified in its own phase. Any vertical datum conversion data needs a license record.
- **Reachable or not done:** a feature counts only if a person can use or see it in the running game. A module that only tests import stays open. Show it with a browser check and a screenshot.
- **Look:** visual work follows `docs/art-direction.md`. Review it from screenshots at the fixed poses.
- **Green main:** run `npm run check` before every push and `npm run smoke` for anything visible. Either lane may claim `TEST-501.1`; the first claim wins. Until it is done, a smoke run whose only problems are the SwiftShader "GPU stall due to ReadPixels" warnings counts as passing; any other problem fails.
- **CI:** after pushing, read it with `curl -s "https://api.github.com/repos/JayDbb/mcgill-simulator/actions/runs?head_sha=<sha>"` (`gh` may be missing). If it cannot be read, record that and run `npm run check` in a fresh clone. Whoever broke `main` fixes or reverts it first; if they are silent for 30 minutes, anyone does. Do not push unrelated work onto a red `main`. Check smoke works on the CI runner before making it required.
- **Draw calls:** instance repeated objects. The smoke limits (`DRAW_LIMIT` and the others in `tools/smoke.ts`) were first 20 for the gray box and are now measured values. They may be raised for new content only to a measured value, below `SPEC.md`'s Medium target of 450, with reviewer approval.
- **No usable GPU:** `ART-102.5`, `ART-114.3` and `PERF-501` report performance as unverified and claim no pass.
- **Shared files:** the look track adds its code in new files under `src/world/` or `src/render/` (Brik); campus life and audio go in new `src/life/` and `src/audio/` (Cursor). To get a hook in a file another lane owns, either side writes the request in `.tasktree/lanes/codex.md` or the journal and takes other work. If there is no answer in 30 minutes, add the smallest hook yourself and log it.
- **Next work:** `[ ]`, `[?]` and `[!]` can be assigned once dependencies are met. `[Q]` goes to verification (work done ahead waits there until its gate passes) and `[R]` to review. An `[I]` task whose agent stopped is reassigned and continues from the pushed work; across lanes, use **Taking over**.
- **Keep going:** a blocked task or slow lane is not a reason to stop. Take the next ready task in your lane, then work ahead, then take over.
- **Work ahead:** while an earlier gate is pending, you may build tasks from any later phase, following the priority order in the task index, against stand-in data or interfaces. Mark them `[Q]`. They become `[x]` only after the earlier gate passes and they are verified on real data. Gates are still approved in order.
- **Stop:** only when no task in either lane can be worked, taken over or worked ahead. Then write a report in `.tasktree/sessions/` and end.

## Swarm coordination

All work happens on `main`. More than one person or swarm may be pushing to it.

**Before starting workers**, the orchestrator checks that a signed commit and a push can be made without a prompt: git author identity is set, the signing key is usable and the remote accepts this login. If not, report it and stop. Do not change git config or disable signing.

- Each agent that edits files uses its own clone on `main`. Agents never share a working directory.
- In each swarm, only its orchestrator writes `.tasktree/`. Workers and reviewers send it findings, new tasks and results.
- **Pull:** run `git pull --rebase` before starting a task and again before pushing.
- **Claim:** the orchestrator marks the task `[I] ... {owner:<agent>}`, commits and pushes before work starts. If the push is rejected, pull and check the claim again. If someone else has the task, take another. Take another swarm's claim only as described in **Taking over**.
- **Push:** only reviewed work that passes checks. Pull first, then rerun the checks on the combined result.
- **Commit and push as you advance:** after each approved subtask, commit, pull and push right away. Do not save up work. Split large tasks into pieces that can each be reviewed in under 30 minutes. Stand-in work marked `[Q]` can be pushed once reviewed and passing checks, if it does not break what already works.
- **Heartbeat:** while working, push at least every 30 minutes. If nothing is ready to push, add one journal line with your lane, task ID and progress, and push that.
- **Rejected push:** pull, rerun the checks and try again.
- **Conflicts:** when `git pull --rebase` stops:
  1. Read both versions and the commits behind them (`git log`) before editing.
  2. Keep both sides' intent, including all unfinished tasks and journal entries. Never resolve by taking one whole side without reading the other. During a rebase, `ours` is the upstream code and `theirs` is your commit.
  3. For task status, keep the less complete one unless there is evidence for the other.
  4. Remove all conflict markers, run the checks, `git add` only the resolved files and run `git rebase --continue`.
  5. A reviewer approves any resolution beyond joining separate additions, before you push.
  6. If unsure, run `git rebase --abort`, keep your commits, mark the task `[B]`, report where they are and take other work.
- **Broken `main`:** if checks fail after a pull, fix that first or revert the cause with a new commit. Push nothing else on top.
- Never force push, run `git clean`, hard reset, force delete or force checkout, rewrite pushed history, or delete another agent's or a person's work.
- If the commit skill would ask for direction because of unrelated staged or changed files, leave them untouched and use a fresh clone.
- The final report lists completed work, decisions made, `[B]` tasks, unverified items, unpushed commits and new `OPS-900` entries. Commit and push it.

## Taking over

Brik and Justin each own a lane. Ownership gives priority, not exclusivity: the goal is to finish the project.

- **Order:** your ready tasks first, then work ahead, then the other lane. Take over sooner if a stalled task is holding you back.
- **Stalled:** after a fresh pull, the other lane has pushed nothing about that task for 30 minutes. For an unclaimed task, the other lane has pushed nothing at all for 30 minutes. Check commit times and the journal. An active lane keeps its claims.
- **Claim it:** set `{owner:<your lane>}`, add a journal line saying what you took and why, commit and push before starting. If the push is rejected, pull and check again.
- Take one task at a time. Continue from what was pushed; never delete or overwrite the other lane's work without reading it.
- **Returning lane:** pull first. If a task was taken over, leave it with its new owner. If you have unpushed work on it, tell the new owner in the journal, keep your commits and take another task.

## Project rules

- **Original work:** do not copy Stanford Simulator's code or assets.
- **Data:** record source, license, retrieval date and transformations (`SPEC.md` §10.4) before using a dataset in the project. Do not assume public means reusable.
- **McGill brand:** the name is not cleared (`SEC-001`). Do not add McGill logos or crests or imply endorsement. One exception, at the owner's request on 2026-12-01: the simplified flag on the Arts Building's flagpole, behind `SHOW_MCGILL_FLAG` in `src/render/mcgillFlag.ts`. It is the owner's decision, not McGill's permission; keep the "unofficial, not affiliated" notice. Reverse it by setting the switch to false (`.tasktree/details/decisions/mcgill-flag.md`).
- **Offline first:** exploration must work without our servers.
- **Social features:** nothing goes public without moderation and privacy policy (`SEC-301`).
- **Scope:** follow the priority order in the task index, including allowed work ahead. Do not add structure for later phases before it is needed.

## Verification

Report which checks you ran and their results. If a check does not exist or was skipped, say so.

## Git

- Work sessions are swarm runs, or any session where a person asks you to work on a lane. Other sessions, such as questions or one-off edits: commit and push only when asked.
- Work sessions: this file is the explicit request to commit on `main`, run `git pull --rebase` (which rebases only your unpushed commits) and push to `origin/main`, under the rules above.
- Use the `mcgill-commit` skill for commits.
- If a push to `main` would deploy or publish something, stop pushing and add it to `OPS-900`.
