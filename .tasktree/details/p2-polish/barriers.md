# FEAT-210: Mapped walls, fences and handrails

Added 2026-12-01; closes the gap listed under FEAT-102.7. Done when: barriers from licensed OSM data are drawn and block walking with the same mesh, gates and mapped paths stay open, no trapped spawn or route, provenance recorded, draw calls within budget.

Status [Q] 2026-12-01: 294 OSM lines became 300 runs (13 wall, 67 retaining, 49 fence, 171 railing) and 20 gates; 3812 of 4550 m kept; 258 runs use a default height. Source: fresh Overpass query in data/raw/walls/, ODbL, docs/provenance/openstreetmap-walls.json. Heights and thickness are ours, unchecked on site; handrail=yes puts a rail on both sides; two draw calls added. check passed (761 tests), no smoke, not independently reviewed. Open risk: tests for Campus Dash, gray-box traversal and landmark proxies ran with barriers off; a regression check with barriers on is in progress.
