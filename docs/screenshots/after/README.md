# After screenshots at the five fixed poses (ART-114.1)

Taken from commit `00c6edb` (the production build), the default look (winter, dusk, light snow, pixel look on), headless Chrome 151 with `--use-angle=gl`, no visible window, HUD hidden by the tool. Command: `SHOTS_SIZE=1280x720 node tools/shots.ts <dir>` and the same with `SHOTS_SIZE=1920x1080`.

GPU (the renderer string Chrome reported): `ANGLE (Intel, Mesa Intel(R) Graphics (ARL), OpenGL 4.6)`, the Intel integrated GPU. Not SwiftShader.

| Pose | Size | File | Commit | GPU |
|---|---|---|---|---|
| vista | 1280x720 | `vista.png` | `00c6edb` | Intel integrated |
| gates | 1280x720 | `gates.png` | `00c6edb` | Intel integrated |
| path | 1280x720 | `path.png` | `00c6edb` | Intel integrated |
| mountain | 1280x720 | `mountain.png` | `00c6edb` | Intel integrated |
| downtown | 1280x720 | `downtown.png` | `00c6edb` | Intel integrated |
| vista | 1920x1080 | `1080p/vista.jpg` | `00c6edb` | Intel integrated |
| gates | 1920x1080 | `1080p/gates.jpg` | `00c6edb` | Intel integrated |
| path | 1920x1080 | `1080p/path.jpg` | `00c6edb` | Intel integrated |
| mountain | 1920x1080 | `1080p/mountain.jpg` | `00c6edb` | Intel integrated |
| downtown | 1920x1080 | `1080p/downtown.jpg` | `00c6edb` | Intel integrated |

The 1280x720 files are optimised PNG (the same names and size as `../before/`); the 1080p files are JPEG quality 90. Total size of this folder: 2.9 MB.

These renders are of an unofficial project that is not affiliated with McGill University; see `../NOTICE.md` for the data credits that apply.
