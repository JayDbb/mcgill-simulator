# McGill flag on the Arts Building pole

Decided 2026-12-01 by the project owner, at their own request. Linked from `product-decisions.md`.
Reviewer: an independent reviewer, 2026-12-01 (a second independent review found no logo issues).

## Decision

The flagpole on the Arts Building's cupola flies a flag in McGill's colours with a simplified martlet
emblem. This is the owner's own decision. It is **not** permission from McGill: the visual identity
guide and the name and trademarks policy (SEC-001.1, §3.1.6 and §3.2) ask for authorisation, and
nobody has asked. The risk is recorded and accepted by the owner. The "unofficial, not affiliated"
notice stays.

## Options

- **Keep the bare pole.** No brand risk; the owner found it looked like a splinter.
- **Plain red or white cloth with no emblem.** Lower risk, but not recognisable.
- **Simplified original emblem on red and white cloth (chosen).** Recognisable, original geometry.
- **Official artwork or a Commons file, copied.** Rejected: licence and trademark not cleared.

## Reason

The owner asked for it, and a bare pole reads as a modelling mistake on the signature building.

## Sources read (2026-12-01)

- McGill Secretariat, University Flag page: the flag flies on the McCall MacBain Arts Building; it
  shows the coat of arms elements and its three martlets. No dimensions, colours or reuse terms.
- Flags of the World, McGill: armorial banner on white, three red martlets in a row. Colours
  red and white. Description only; its images were not used.
- Wikipedia, Heraldry of McGill University: arms are argent three martlets gules on a chief dancetty
  gules, with an open book and two crowns. Its Commons files (`McGill_University_CoA.svg`) licence
  could not be read from here and **was not verified**. No file was downloaded or traced.

## What was built

No official artwork was copied or traced. The emblem is an original simplification on a 128 by 80
texel canvas (1.6:1, nearest filtering, about 2 cm a texel): an off-white field, a red chief a third
of the height whose lower edge is a white zigzag (a simplification of the dancetty line, teeth 11
texels deep, period 32), a five-point crown mark in off-white on the chief near the hoist, and three
red bird-shaped martlets drawn from our own pixel shapes, two over one. The open book, second crown
and motto are left out. Red is near PMS 485, which is a public colour value, not artwork.

### Reference photograph

The owner supplied a reference photograph of the real flag: a stock photo of **unknown licence**. It is
**not stored in the repo and was not copied, traced or committed**; only the owner's textual
description of it was used: a wide cloth about 1.6:1 fly to hoist, hung on the pole at its hoist
edge, off-white field, a red chief along the top whose lower edge is a white zigzag (dancetty), a
small crown-like mark on the red near the hoist, and three red martlets two over one. (Red at the
lower fly corner in the photo is the cloth folding, treated as shading, not design.)

The cloth is 2.8 m fly by 1.75 m hoist (a plausible size for that pole, readable from the main
approach) with the halyard toggles to match. It hangs as a near-horizontal cloth with at most 15
degrees of droop, and the chief sits on its top edge. The review poses `flag` and `flag2`
(`REVIEW_POSES` in `src/render/poses.ts`) look up at the cupola from the lawn. One mesh, one draw
call, wind and wet hang, reduced motion, one switch.

Code: `src/render/mcgillFlag.ts` (the switch, colours, emblem), `src/render/layers/mcgillFlag.ts`
(cloth), halyard and finial in `src/render/landmarks/arts.ts`.

## Limits

The flag is on this one pole only. No McGill logos or crests elsewhere, no wording that implies
endorsement.

## Reverse

Set `SHOW_MCGILL_FLAG = false` in `src/render/mcgillFlag.ts`. The cloth layer adds no mesh and the
halyard and finial vanish. To remove it for good, delete the module, the layer, its line in
`src/render/registry.ts`, the halyard block in `arts.ts`, and revert the brand rule in `AGENT.md`
and `docs/art-direction.md`. If McGill objects or the identity guide is applied, do this first.
