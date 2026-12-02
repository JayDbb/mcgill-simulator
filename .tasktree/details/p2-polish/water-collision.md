# FEAT-214: Water you cannot walk or ride into

From the Phase 2 acceptance run (docs/gate-p2-evidence.md): waterAt returns null, so players walked through all three mapped water bodies and the bike's water check never fires. Done when: mapped fountains and stream segments block walking and riding with the same geometry that is drawn, shallow rims stay walkable where mapped as such, no trapped player, sled and bike stop safely, tests prove it.
