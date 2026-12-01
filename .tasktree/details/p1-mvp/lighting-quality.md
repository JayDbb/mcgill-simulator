# FEAT-106 Lighting and quality profiles

Status: [ ]
Updated: 2026-12-01
Tasktree path: phases/p1-mvp/TASKTREE.md
Spec: SPEC.md §9.2-9.3

## Goal

Day, dusk and night presets with Low, Medium, High and Auto.

## Done When

Paths and avatar readable in all presets; quality changes without reload.

## Notes

- FEAT-106.1: `src/render/lighting.ts` presets + HUD time wiring.
- FEAT-106.2: sun shadows + landmark PointLights at dusk/night.
- FEAT-106.3: EffectComposer bloom/FXAA on Medium/High.
- FEAT-106.4: Auto from deviceMemory/cores; DPR caps; shadow cadence.
- FEAT-106.5: context-loss marker forces Low on boot/restore.
- FEAT-106.6: unfocused/hidden tabs cap at 30 fps.

## Verification

Children marked [Q] with `npm run check`, smoke where relevant, and independent review APPROVE.
