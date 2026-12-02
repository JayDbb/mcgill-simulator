# Look track: Montreal, Heure bleue

Root index: ../../TASKTREE.md
Priority track. Not behind REL-001: its tasks can be [x] with checks, screenshots and reviewer approval. Style: ../../../docs/art-direction.md

p1v-look/
├── [ ] ART-101 Art direction: Heure bleue -> ../../details/p1v-look/art-direction.md
│   ├── [x] ART-101.1 Turn docs/art-direction.md into shared palette and lighting tokens in code, replacing the old #ed1b2f accent
│   ├── [x] ART-101.2 Collect openly licensed Montreal and campus reference photos with provenance records
│   ├── [x] ART-101.3 Fix five camera poses and save before screenshots
│   └── [x] ART-101.4 Confirm or change the proposed style and default season #decision
├── [ ] ART-102 Pixel rendering pipeline -> ../../details/p1v-look/pixel-pipeline.md
│   ├── [x] ART-102.1 Low internal resolution with nearest-neighbour upscale
│   ├── [R] ART-102.2 Stable pixels while the camera moves
│   ├── [x] ART-102.3 Colour grading and limited palette with optional ordered dithering
│   ├── [x] ART-102.4 Display setting to switch the pixel look off
│   └── [R] ART-102.5 Measure frame times at 720p and 1080p
├── [x] ART-103 Sky and atmosphere -> ../../details/p1v-look/sky-atmosphere.md
│   ├── [x] ART-103.1 Blue-hour sky gradient and sun position
│   ├── [x] ART-103.2 Original pixel clouds that drift slowly
│   ├── [x] ART-103.3 Distance haze matched to the sky
│   ├── [x] ART-103.4 Mount Royal backdrop with its lit cross, from openly licensed or original data
│   └── [x] ART-103.5 Distant downtown skyline silhouette with lit windows
├── [x] ART-104 Winter ground and snowfall -> ../../details/p1v-look/winter.md
│   ├── [x] ART-104.1 Snow cover on lawns and roofs
│   ├── [x] ART-104.2 Cleared walkways with snowbanks along edges
│   ├── [x] ART-104.3 Light falling snow with a reduced-motion switch
│   └── [x] ART-104.4 Footprints behind the player that fade
├── [x] ART-105 Crisp ground, streets and paths -> ../../details/p1v-look/crisp-ground.md
│   ├── [x] ART-105.1 Tiled or splatted ground materials with close-range detail
│   ├── [x] ART-105.2 Road, sidewalk and path meshes that follow the terrain
│   ├── [x] ART-105.3 Curbs, lane lines and crosswalks
│   ├── [x] ART-105.4 Stair meshes on mapped steps
│   └── [x] ART-105.5 Retaining walls where the terrain is steep
├── [x] ART-106 Montreal facade kit -> ../../details/p1v-look/facade-kit.md
│   ├── [x] ART-106.1 Greystone limestone, red brick and concrete facade materials
│   ├── [x] ART-106.2 Windows, doors and cornices on a shared atlas
│   ├── [x] ART-106.3 Seeded warm lit windows at dusk
│   ├── [x] ART-106.4 Verdigris copper, slate and flat roof types
│   └── [x] ART-106.5 Per-building style from OSM tags and an override file
├── [x] ART-107 Street furniture and campus props -> ../../details/p1v-look/props.md
│   ├── [x] ART-107.1 Fetch OSM trees, street lamps, benches, bins and bike racks; record how complete they are
│   ├── [x] ART-107.2 Hand-placement file for gaps
│   ├── [x] ART-107.3 Lamp posts with warm light pools at dusk
│   ├── [x] ART-107.4 Benches, bins, bike racks and bollards
│   ├── [x] ART-107.5 Bilingual wayfinding signs, French first, with no logos
│   ├── [x] ART-107.6 Orange construction cones and barriers as Montreal detail
│   └── [x] ART-107.7 Instancing and distance culling
├── [ ] ART-108 Signature vista: Lower Field to Arts -> ../../details/p1v-look/signature-vista.md
│   ├── [x] ART-108.1 Arts Building shape with copper roofs, cupola and portico
│   ├── [x] ART-108.2 Arts windows, entrance and steps lit at dusk
│   ├── [x] ART-108.3 Lower Field lawn, paths and tree lines in this view
│   ├── [x] ART-108.4 Roddick Gates as the view's starting landmark
│   └── [x] ART-108.5 Before and after screenshots at the fixed pose
├── [ ] ART-109 Winter student character -> ../../details/p1v-look/character-art.md
│   ├── [x] ART-109.1 Wire an animated humanoid into the running game
│   ├── [x] ART-109.2 Parka, toque, scarf and boots with colour options
│   ├── [Q] ART-109.3 Idle, walk, sprint, jump, climb and bike poses match movement
│   └── [x] ART-109.4 Contact shadow and visibility against snow and dusk
├── [x] ART-110 HUD and menu restyle -> ../../details/p1v-look/hud-restyle.md {owner:justin-cursor}
│   ├── [x] ART-110.1 Hide the debug panel by default {owner:justin-cursor}
│   ├── [x] ART-110.2 Compact controls hint that fades {owner:justin-cursor}
│   ├── [x] ART-110.3 Area banner and time readout in the art-direction style {owner:justin-cursor}
│   ├── [x] ART-110.4 Attribution collapsed into an always-reachable credits control {owner:justin-cursor}
│   └── [x] ART-110.5 Title screen over the signature vista {owner:justin-codex}
├── [x] ART-111 Campus life -> ../../details/p1v-look/campus-life.md {owner:justin-cursor}
│   ├── [x] ART-111.1 Original ambient walking students on mapped paths {owner:justin-cursor}
│   ├── [x] ART-111.2 Squirrels that move away from the player {owner:justin-cursor}
│   ├── [x] ART-111.3 Chimney or vent steam in winter {owner:justin-cursor}
│   └── [x] ART-111.4 Density setting tied to quality {owner:justin-cursor}
├── [x] ART-112 Ambient sound -> ../../details/p1v-look/audio.md {owner:justin-cursor}
│   ├── [x] ART-112.1 Footsteps on snow, pavement and stairs {owner:justin-cursor}
│   ├── [x] ART-112.2 Wind and distant city bed {owner:justin-cursor}
│   ├── [x] ART-112.3 Volume and mute settings, persisted {owner:justin-cursor}
│   └── [x] ART-112.4 Provenance records for every clip {owner:justin-cursor}
├── [-] ART-113 LOD2 geometry for landmarks -> ../../details/p1v-look/lod2-import.md
│   ├── [-] ART-113.1 Render three LOD2 landmarks and compare with photos
│   ├── [-] ART-113.2 Convert chosen models to the local frame and datum
│   ├── [-] ART-113.3 Merge split or shared model objects per building
│   ├── [-] ART-113.4 Simplify, apply project materials and build collision
│   └── [-] ART-113.5 Attribution and provenance
└── [x] ART-114 Look gate -> ../../details/p1v-look/look-gate.md
    ├── [x] ART-114.1 After screenshots at the five poses
    ├── [x] ART-114.2 Blind landmark recognition
    ├── [x] ART-114.3 Frame times at 1080p, recorded honestly
    └── [x] ART-114.4 Morning summary with before and after pairs
├── [I] ART-115 Landmark detail pass: stone variation, carved ornament, library and Macdonald Engineering massing -> ../../details/p1v-look/detail-pass.md {owner:brik}
└── [I] ART-116 Ground and skyline detail: foreground snow, road surface, downtown windows -> ../../details/p1v-look/ground-skyline.md {owner:brik}
