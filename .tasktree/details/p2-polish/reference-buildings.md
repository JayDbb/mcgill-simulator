# FEAT-215.18 Model buildings from local references

Status: [ ]  # {owner:brik}
Updated: 2026-12-03
Tasktree path: phases/p2-polish/TASKTREE.md
Parent: FEAT-215 (`.tasktree/details/p2-polish/fidelity.md`)

Owner: Brik's lane by owner request (2026-12-03). Claim with `{owner:brik}`. World / landmark files only (`src/render/landmarks/`, poses, provenance). Do not take unrelated Justin multiplayer work.

## Goal

Use the owner's local reference pack in `assets/references/` (indexed by `assets/README.md`) to make the campus buildings match what those photos show. Someone who knows the place should recognize each building from the model.

The references are **git-ignored** third-party / owner-collected photos. They must never be committed, pushed, used as textures, or redistributed. On a machine without the files, follow `assets/README.md` descriptions and openly licensed records in `docs/provenance/landmark-references.json`.

## How to work

1. Read `assets/README.md` and walk every `references/` row that names a building or facade.
2. For each place, find the live mesh (registry + landmark file). Compare massing, roof, entrance, material read, and neighbours against the reference.
3. Remodel mismatches **one building at a time**. Pull before editing. Keep footprint ids. Write a journal line before starting a building so another swarm does not collide.
4. Record an openly licensed (or owner-taken) reference in `docs/provenance/landmark-references.json` before changing the mesh when the change is justified from a public source; owner-only private photos stay local and are cited only as "owner reference" in the review note — never pasted into the repo.
5. No McGill logos, crests, flags, or lettering. Do not paste a photograph into a texture.
6. Stay inside the landmark triangle budgets (`tools/landmark-budget.ts`). Run `npm run landmarks:ready` before a push.
7. A fresh reviewer compares screenshots to the references and says whether the building is recognizable. Mark `[Q]` only after that approval. Do not mark `[x]` while `REL-001` is blocked.

## Relation to open FEAT-215 children

Do not skip the named open buildings (Armstrong, SSMU / University Centre, and any still-open Service Point / PGSS / Redpath work). Prefer finishing those when their references exist in the pack. After the named list, continue with the next generic box that has a usable row in `assets/references/`.

## Done when

Every building with a usable `assets/references/` row either matches the reference well enough for reviewer APPROVE, or has a written skip reason (no mesh yet outside pack bounds, unusable photo, licence block). Progress is pushed per building, not as one giant commit.

## Verification

Not started.
