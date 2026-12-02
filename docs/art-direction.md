# Art direction: "Heure bleue"

**Default (`ART-101.4`, 2026-12-01, reviewer pending):** this style, opening in winter at dusk with light snow. Either person can change it; agents record changes as a `#decision`. The reason and how to reverse it are in `.tasktree/details/p1v-look/art-direction.md`. Colour tokens: `src/render/tokens.ts`. Mood references: `docs/provenance/montreal-references.json`.

McGill in Montreal at the blue hour after snowfall: cold blue snow and sky, warm light in windows and lamps, grey stone under green copper roofs, and red as the one strong accent. Pixel art in a 3D world.

## Why this and not a copy

In a screenshot of Stanford Simulator, edges look stair-stepped and colours flat and limited; we do not know how it is rendered. The idea that such a look can make simple geometry feel finished is our judgement. We take that idea, not its art. Our palette, season, materials and assets are our own.

## Pillars

1. **Winter is the identity.** Snow cover, cleared paths, snowbanks, light snowfall. Autumn "maple dusk" is the second preset.
2. **Cold outside, warm inside.** Blue ambient light against amber windows and lamps. This is also what keeps paths and the player readable.
3. **Stone and copper.** Grey limestone and red brick walls; verdigris, slate and flat roofs.
4. **The mountain is always there.** Mount Royal behind the campus, the downtown skyline on the other side.
5. **Montreal in the details.** French first on bilingual signs, orange construction cones, squirrels, bike racks.

## Starting palette

| Use | Colour |
|---|---|
| Sky, top | `#1b2446` |
| Sky, horizon | `#6f7fb5` |
| Snow in shade | `#8fa3c8` |
| Snow in light | `#dfe6f2` |
| Limestone | `#8d8a86` |
| Brick | `#7d4a42` |
| Copper verdigris | `#6fa38c` |
| Window and lamp light | `#ffc774` |
| Accent red | `#c8102e` |
| Deep shadow | `#141826` |

### Interface palette

The 3D world uses the table above. The interface (ART-119, Montréal Collegiate) has its own `--mc-*` tokens in the `:root` of `src/ui/style.css`, listed in `.tasktree/details/p2-polish/montreal-collegiate.md`. Its scarlet `#ed1b2f` is an interface token only: it is declared once in that `:root` and used through `var(--mc-scarlet)`. The old scarlet stays out of the world and of every other literal (`tests/art-tokens.test.ts`).

## Rendering

- Render the 3D scene at a low internal height (start near 360-480 lines) and upscale with nearest-neighbour. HUD text stays at native resolution.
- Keep pixels stable as the camera moves. Dithering is optional and must not shimmer.
- Prefer flat colour bands and small repeated textures over photographs.

## Limits

- No McGill logos or crests, no McGill flags except one, and no transit or business logos. Red is used as a colour elsewhere.
- The one exception, at the owner's request on 2026-12-01: a flag on the Arts Building's flagpole (red and white, three simplified martlets on a red zigzag chief; original pixels, a simplification of the arms and banner that leaves out the book, crowns and motto). The owner supplied a reference photograph (stock photo, unknown licence): it is not stored or used as artwork, only described in the decision file; the design is drawn from scratch. It is the owner's decision, not McGill's permission, and implies no endorsement. It waves with the weather, hangs limp when calm or wet, and is still with reduced motion. One switch, `SHOW_MCGILL_FLAG` in `src/render/mcgillFlag.ts`, removes it; see `.tasktree/details/decisions/mcgill-flag.md`.
- No assets or code from Stanford Simulator.
- Every texture, sound, model and reference photo is original or openly licensed with a provenance record.
- City LOD2 shapes may be used with attribution (none are imported; see `ART-113`). Their aerial photo textures do not fit this style and are not used by default.
- Colour is never the only signal for gameplay information.

## Fixed review poses

`ART-101.3` records them: Lower Field toward Arts (the signature vista), Roddick Gates entrance, a path between buildings, a slope toward Mount Royal, and a view toward downtown. Compare the same poses before and after.
