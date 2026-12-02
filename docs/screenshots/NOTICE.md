# Notice for the images in this folder

These are renders of McGill Simulator, an unofficial project that is not affiliated with or endorsed by McGill University. The capture tool hides the in-game credits, so they are given here.

- `before/`: the gray-box view at the five fixed review poses (`src/render/poses.ts`), as first captured. Today's `?look=gray` is lit differently, so it does not reproduce these exactly.
- `after/`: the default look at the same five poses, regenerated from commit `00c6edb` (ART-114.1; table in `after/README.md`), taken with `SHOTS_SIZE=1280x720 node tools/shots.ts docs/screenshots/after`. It shows hand-built landmarks, and props, signs and names taken from OpenStreetMap. The landmarks were modelled by eye with openly licensed photographs as visual references (`docs/provenance/landmark-references.json`); no photograph or part of one is in these images.

- `lod2/`: offline inspection renders (DATA-001.2), not the game. Data: Ville de Montréal, ["Bâtiments 3D 2020 (maquette LOD2 avec textures)"](https://donnees.montreal.ca/dataset/batiments-3d-2020-maquette-lod2-avec-textures), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified: selected objects, triangulated, recoloured and rendered without textures. The City does not endorse this. The two credits below do not apply to this folder.

- Contains information from [OpenStreetMap](https://www.openstreetmap.org/copyright), which is made available under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). © OpenStreetMap contributors.
- Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).

An image copied elsewhere needs these credits next to it. This notice does not clear any other rights; see `.tasktree/details/decisions/naming-rights.md`.
