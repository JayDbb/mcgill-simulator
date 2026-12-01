# Tasktree Config

Version: 1
Mode: Local
Root tasktree: TASKTREE.md (index)
Phase tasktrees: phases/<phase>/TASKTREE.md
Details directory: details
Journal: journal.md
Completed log: completed.md
Status legend: status-legend.md

## Completion

Done statuses:
- [x]

Mark [x] only with passing checks and independent reviewer approval, recorded as evidence.
Approval rules and swarm coordination: ../AGENT.md. They override tasktree skill defaults that ask a human.
Do not use [H] outside phases/human-only/.

## Split Policy

Split by milestone (the whole project exceeds 120 task lines). Preserve IDs.
Detail files exist per parent task; add leaf detail files only when needed.
ID numbers are grouped by phase: 0xx, 1xx, 2xx, 3xx, 4xx (OPS-001, SEC-001, DOC-00x are cross-phase).
