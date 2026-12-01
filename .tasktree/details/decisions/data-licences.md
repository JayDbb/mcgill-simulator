# DOC-001 Data licences and attribution

Status: [ ]
Updated: 2026-12-01
Tasktree path: phases/decisions/TASKTREE.md
Spec: SPEC.md §10.4, §18.2

## Goal

Every shipped dataset has recorded provenance and a license we can comply with.

## Done When

A provenance record with all DataProvenance fields exists for every source used, shipped or not.

## Notes

All web sources below were read on 2026-12-01 (project date). This is an engineering reading, **not legal advice**. **Reviewer: pending.**

### DOC-001.1 OpenStreetMap and ODbL 1.0

Sources:

- Licence text: https://opendatacommons.org/licenses/odbl/1-0/
- https://www.openstreetmap.org/copyright
- Attribution guideline (adopted 2021-06-25): https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
- Legal FAQ: https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ
- Produced Work (endorsed 2014-06-06): https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline
- Substantial (endorsed 2014-06-06): https://osmfoundation.org/wiki/Licence/Community_Guidelines/Substantial_-_Guideline
- Trivial Transformations (**proposal stage**, per the page): https://osmfoundation.org/wiki/Licence/Community_Guidelines/Trivial_Transformations_-_Guideline
- Collective Database (endorsed 2016-06-17): https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline
- Horizontal Map Layers (endorsed 2014-06-06): https://osmfoundation.org/wiki/Licence/Community_Guidelines/Horizontal_Map_Layers_-_Guideline

What the licence requires (section numbers are ODbL):

- **Public use** means to persons other than you or under your control (§1.0). Purely internal use does not trigger share-alike (§4.5c). A public repository or a hosted game is public use.
- **§4.2, conveying the database or a derivative database:** only under ODbL (or a later or compatible licence); include a copy of the licence **or its URI** with the database and relevant documentation; keep notices intact. If a file cannot hold them, put them where users would look.
- **§4.3, public use of a Produced Work** (image, audiovisual, etc.): a notice reasonably calculated to make viewers aware the content came from the database and that the database is available under ODbL. The licence gives a sample sentence with links.
- **§4.4, share-alike:** a publicly used derivative database stays under ODbL. §4.4c: using a Produced Work made from a derivative database counts as publicly using that database. §4.4d: do not add incompatible contents.
- **§4.5:** a Collective Database does not put the other independent databases under ODbL; making a Produced Work does not itself create a derivative database.
- **§4.6, access offer:** when publicly using a derivative database, or a Produced Work from one, offer recipients a machine-readable copy of the whole derivative database, or a file of all alterations or the method (for example the algorithm), including added contents. Free if distributed over the internet.
- **§4.7:** no terms or technical measures that restrict ODbL rights, unless an unrestricted copy is offered alongside (§4.7b).
- **§4.8, §9:** no sublicensing. Breach ends the licence automatically; §9.4 sets reinstatement conditions.
- **§2.4:** ODbL covers the database, not separate rights in individual contents. §2.3c: no trademark licence.

OSMF guidance:

- Attribute "OpenStreetMap" and make the ODbL clear, for example by linking to `/copyright`. "© OpenStreetMap contributors" is acceptable. It must be legible and visible without interaction.
- Games and simulations may credit on a start screen, in game, in credits or a menu, with details somewhere suitable. Collapsible map credits have their own conditions.
- Databases need attribution and the ODbL text or a link, inside the database or its metadata or readme.
- Static images follow the same rules as maps; one credit can cover several images in one document. Images of fewer than 100 features or less than 10,000 m2 need none.
- The guideline calls itself a safe harbour; the licence text prevails.
- A published result meant for extracting the data is a database; otherwise it is a Produced Work. For a Produced Work the underlying (derivative) database or alterations must still be offered (§4.6). The FAQ says unchanged OSM data may be satisfied by pointing to openstreetmap.org.
- "Substantial": under 100 features, among other cases, is not substantial. Our extract is far larger (750 buildings, 1767 ways).

Applied to this project (our reading):

| Artifact | Treat as | Obligations when public |
|---|---|---|
| `data/raw/osm-campus.json.gz` | Substantial extract of the database | §4.2 notices, ODbL |
| `public/data/pack/world.pack.gz` and any later derived pack | **Derivative database** | §4.2, §4.4, §4.6, §4.7 |
| 3D view, minimap, full map, `viewer.html` rendering, screenshots, video | Produced Works | §4.3 notice; §4.6 offer for the derivative database behind them |
| Code, original art, audio | Not OSM data | None from ODbL |

- The Trivial Transformations proposal says format changes, reprojection, filtering and generalization using only OSM data add nothing to share. We do not rely on it: it is a proposal, and our pipeline also applies `data/overrides.json` and default heights, and ships terrain from another source. Treat the whole OSM-derived vector part as ODbL.
- **Terrain in the same pack:** HRDEM adds a data type that is absent from the filtered OSM data, in a separate array. Under the Collective Database guideline we read it as an independent dataset that keeps OGL-Canada and is not relicensed. The guideline's tests concern references and per-feature-type mixing; its application to one container file is our inference.
- **Mixing risk:** if one property of one feature type (for example building height) is filled partly from OSM and partly from another source within the same area, the guideline's collective-database condition ("all OSM or all non-OSM") is not met. DATA-101.2 plans heights from HRDEM surface minus terrain with OSM tags: treat the resulting height values as part of the ODbL derivative database, release them and the method under ODbL, and keep the OGL-Canada credit. The same applies to hand corrections and to any LOD2 shape that replaces or adjusts only some buildings. Review before merging such data (see CC BY note below).
- **CC BY 4.0 data (Montreal) merged with OSM data:** CC BY 4.0 §2(a)(5) bars adding downstream restrictions and §3(a) requires attribution (https://creativecommons.org/licenses/by/4.0/legalcode.en). OSMF says licences that require the source's attribution directly on derived works are incompatible **for import into OpenStreetMap** (https://osmfoundation.org/wiki/Licence/Licence_Compatibility). Whether CC BY data may be merged into our own ODbL derivative database was **not settled** by any page read. Keep it in separate files (a collective database).

Current compliance (commit 529ae1f; read from source, not from a deployed site):

- Met: in-app and viewer footers credit OpenStreetMap contributors with "(ODbL)" (the app links to `/copyright`); README names ODbL 1.0; provenance and pack manifest carry the licence name; the repo holds the input, overrides and build code.
- Gap 1: `docs/provenance/openstreetmap.json`, the pack manifest and README name ODbL but do not give the **licence URI** (https://opendatacommons.org/licenses/odbl/1-0/) with the database (§4.2b). The `sourceUrl` is OSM's copyright page, which links onward.
- Gap 2: nothing in the running game offers the derivative database or its method (§4.6). Before any deployment, add a visible "Data and licences" link to the licence, the downloadable pack and the pipeline source (or an alteration file). The link target must be reachable by players.
- Gap 3: `tools/shots.ts` hides the credits, so `docs/screenshots/` images carried no notice. `docs/screenshots/NOTICE.md` now provides one. Any screenshot used elsewhere needs its own nearby credit (unless it is below the guideline's thresholds).
- Gap 4: do not publish the game under terms or technical measures that restrict reuse of the OSM-derived data (§4.7).
- Do not use OSM's tile servers or logo as part of these rights; neither is covered. We use neither.

### DOC-001.2 Government dataset licences

Method: `package_show` on each catalogue's CKAN API for every row, with a generic user agent, 2026-12-01 (HRDEM also: product specification and STAC). Catalogue pages: the Données Québec pages listed show "Attribution (CC-BY 4.0)"; the open.canada.ca page shows "Open Government Licence - Canada". The static HTML of the four donnees.montreal.ca dataset pages showed **no licence name**, only the site-wide "Licence d'utilisation" link (scripts were not run), so the Montreal per-dataset statements below come from its API. "Stated" is what the record says.

| Dataset | Catalogue record | Stated licence | Use here |
|---|---|---|---|
| Bâtiments 3D 2016 LOD2 (Ville de Montréal) | https://donnees.montreal.ca/dataset/batiment-3d-2016-maquette-citygml-lod2-avec-textures2 and https://www.donneesquebec.ca/recherche/dataset/vmtl-batiment-3d-2016-maquette-citygml-lod2-avec-textures2 | Montreal: `cc-by`, "Creative Commons Attribution 4.0 International". Données Québec: `cc-by`, "Attribution (CC-BY 4.0)". Modified 2026-02-10 | Mentioned |
| Bâtiments 3D 2020 LOD2 (Ville de Montréal) | https://donnees.montreal.ca/dataset/batiments-3d-2020-maquette-lod2-avec-textures and https://www.donneesquebec.ca/recherche/dataset/vmtl-batiments-3d-2020-maquette-lod2-avec-textures | Same two statements. Modified 2026-05-04 | Tile VM12 inspected |
| LiDAR aérien 2015 (Ville de Montréal) | https://donnees.montreal.ca/dataset/lidar-aerien-2015 and https://www.donneesquebec.ca/recherche/dataset/vmtl-lidar-aerien-2015 | Same two statements. Modified 2026-08-27 | Mentioned |
| Modèle numérique de surface (Ville de Montréal) | https://donnees.montreal.ca/dataset/modele-numerique-de-surface-mns and https://www.donneesquebec.ca/recherche/dataset/vmtl-modele-numerique-de-surface-mns | Same two statements. Modified 2026-08-27 | Mentioned |
| Données lidar du Québec (MRNF) | https://www.donneesquebec.ca/recherche/dataset/donnees-lidar-du-quebec | `cc-by`, "Attribution (CC-BY 4.0)"; page gives a recommended citation. Modified 2026-11-30 | Mentioned |
| Lidar - Modèles numériques, incl. 1 m DTM (MRNF) | https://www.donneesquebec.ca/recherche/dataset/produits-derives-de-base-du-lidar | `cc-by`, "Attribution (CC-BY 4.0)"; page gives a recommended citation. Modified 2026-11-30. **This replaces the earlier "licence not confirmed" note** | Mentioned |
| Points géodésiques (MRNF) | https://www.donneesquebec.ca/recherche/dataset/points-geodesiques | `cc-by`, "Attribution (CC-BY 4.0)". Modified 2026-11-30 | Heights from linked station sheets rejected; not used |
| HRDEM Mosaic, CanElevation (NRCan) | https://open.canada.ca/data/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b | `ca-ogl-lgo`, "Open Government Licence - Canada", https://open.canada.ca/en/open-government-licence-canada; `restrictions: unrestricted`. The CKAN flag `isopen` is `false` (the record gives no reason). Product specification §11.3 refers to the same licence. STAC collection `hrdem-mosaic-1m` says `OGL-Canada-2.0` (https://datacube.services.geo.ca/stac/api/collections/hrdem-mosaic-1m) | **Shipped** |

Licence-wide terms:

- Montreal (https://donnees.montreal.ca/pages/licence-d-utilisation): city open data is CC BY 4.0; some data from other organisations has different terms, shown per record. Reusers must credit, **say whether they modified or interpreted** the data, not suggest City endorsement (also when merged into their own database), and not restrict access to the original data. It forbids malicious or abusive use, including attempts to identify a person, business or organisation. It suggests citation wording with the dataset name, link and date.
- Données Québec (https://www.donneesquebec.ca/licence/): CC BY is the default variant; follow the licence attached to each dataset and its attribution; it points to the warranty and liability disclaimer in the licence.
- OGL-Canada 2.0: use any lawful purpose; give the provider's attribution statement or the default one, with a link where possible. It excludes personal information, unauthorised third-party rights, provider names, crests and logos, and other IP including trademarks and official marks; no endorsement; as is. Our footer carries the default statement.

What remains unclear:

1. **Station sheets.** The Points géodésiques record is CC BY. Its description says the interactive map gives access to each mark's station sheet (fiche signalétique). The record does not say whether CC BY covers the sheets or their heights; its listed resources are point layers, map services and a data-structure PDF. The interactive map is a script application and its terms could not be read. https://www.quebec.ca/droit-auteur says government content needs prior authorisation to reproduce (it is the general copyright page that Données Québec's footer links; how it interacts with open-data licences is not stated there). Rejection stands; OPS-900.5.
2. **LOD2 textures.** The city's method text says aerial photographs are projected onto walls and roofs and cites a CMM (Communauté métropolitaine de Montréal) aerial photo of 2016 or 2020. The record states CC BY for the dataset but does not separately confirm the City can license that imagery. Do not use the textures (art direction already avoids them).
3. The licence is stated per catalogue record. Licence files inside downloadable archives were not checked for datasets we did not download.
4. Attribution wording for Montreal data is a suggestion, not a fixed string. If any is used, credit "Ville de Montréal", name the dataset, link it and CC BY 4.0, give the date and state the changes. `docs/provenance/montreal-lod2.json` records a short credit; extend it before shipping any data.
5. Quality, not licence: Montreal LOD2, LiDAR and MNS records give CGVD28 heights; the MRNF DTM record gives CGVD28 for the grid; HRDEM uses CGVD2013. The MNS record gives accuracy as undetermined.
6. Federal sources only mentioned in passing (for example NRCan station reports) were not inspected and are not cleared.

### Follow-ups (not done; outside this documentation change)

- Add the ODbL URI to `docs/provenance/openstreetmap.json`, rebuild the pack, add it to README (gap 1).
- In-game "Data and licences" link with the §4.6 offer, before any deployment (gap 2); relates to OPS-900.4.
- Update the licence notes in `details/p0-data/source-evaluation.md` for the MRNF DTM.

## Verification

DOC-001.1 and .2: written; awaiting independent review. No app checks apply.

Earlier: Approved DOC-001.3 and .4 for the sources used so far (OpenStreetMap and the stand-in terrain). New sources need their own records.

`npm run check` (36 tests, pack check, build) and `npm run smoke` passed; fresh clone from GitHub passed; remote CI run for 46b92ae succeeded.
Reviewer: independent subagent, 2026-11-30, on commit 46b92ae.

### Re-approval, 2026-11-30

The stand-in terrain record was removed with the stand-in. The independent reviewer re-approved DOC-001.4 for the sources now used or inspected: OpenStreetMap, NRCan HRDEM (`docs/provenance/hrdem.json`) and Montreal LOD2 tile VM12 (`docs/provenance/montreal-lod2.json`, inspected only). The MRNF station sheets were rejected as unclearly licensed and their values are not used.
