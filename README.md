# McGill Simulator

A browser-based 3D McGill campus you can walk around, inspired by [Stanford Simulator](https://stanfordsimulator.com/). This is a working name; its use is not cleared yet.

**Status:** planning. There is no application code yet.

## Vision

In the long term, someone who has never been to Montreal can learn their way around campus, and someone who left years ago can recognize it. See [VISION.md](VISION.md) (draft).

## What's here

| Path | What it is |
|---|---|
| [VISION.md](VISION.md) | Why we're building this and what it is not (draft) |
| [SPEC.md](SPEC.md) | Reverse-engineering notes on Stanford Simulator and a proposed McGill build. It has known inconsistencies |
| [.tasktree/](.tasktree/TASKTREE.md) | Tasks, decisions and blockers for the whole project |
| [AGENT.md](AGENT.md) | Rules for AI agents, also useful for people (draft) |
| [BRIK.md](BRIK.md), [JUSTIN.md](JUSTIN.md) | Each person's tasks and start prompt |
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
