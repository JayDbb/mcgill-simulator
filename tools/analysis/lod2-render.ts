/**
 * DATA-001.2: renders sample LOD2 landmarks from a downloaded CityGML tile into PNG sheets,
 * for inspection only. Nothing is added to the pack or the app, and the raw files stay outside
 * the repository. Textures are drawn only with --textures, for local viewing: do not commit
 * or publish those sheets (DOC-001.2, unclear item 2).
 * Usage: node tools/analysis/lod2-render.ts <VM12_2020.gml> <outDir> [--textures <jpgDir>]
 */
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { ShapeUtils, Vector2 } from "three";

/** Objects holding at least 5% of each footprint in the 2020 edition (data/reports/lod2-check.md). */
const SHEETS = [
  { file: "arts", title: "Arts Building", ids: ["Groupe9132550", "Groupe9132545", "Groupe9132552", "Groupe9132551"] },
  { file: "leacock", title: "Leacock Building", ids: ["Groupe9132545", "Groupe9132540"] },
  { file: "redpath-museum", title: "Redpath Museum", ids: ["Groupe9132539"] },
];

const args = process.argv.slice(2);
const flag = args.indexOf("--textures");
const textureDir = flag < 0 ? null : args.splice(flag, 2)[1]!;
const [gmlPath, outDir] = args as [string, string];
const gml = readFileSync(gmlPath, "utf8");

interface Corner { p: number[]; uv: number[] | null }
interface Face { roof: boolean; texture: string | null; rings: Corner[][] }

const numbers = (text: string): number[] => text.trim().split(/\s+/).map(Number);

function parseObject(block: string): { faces: Face[]; ground: number[] } {
  const uvs = new Map<string, { image: string; uv: number[] }>();
  for (const [, texture] of block.matchAll(/<app:ParameterizedTexture[ >]([\s\S]*?)<\/app:ParameterizedTexture>/g)) {
    const image = /<app:imageURI>([^<]+)</.exec(texture!)![1]!.split("/").at(-1)!;
    for (const [, ring, list] of texture!.matchAll(/<app:textureCoordinates ring="#([^"]+)">([^<]+)</g)) {
      uvs.set(ring!, { image, uv: numbers(list!) });
    }
  }
  const faces: Face[] = [];
  const ground: number[] = [];
  for (const surface of block.matchAll(/<bldg:(RoofSurface|WallSurface|GroundSurface)[ >][\s\S]*?<\/bldg:\1>/g)) {
    for (const [polygon] of surface[0].matchAll(/<gml:Polygon[ >][\s\S]*?<\/gml:Polygon>/g)) {
      let texture: string | null = null;
      const rings: Corner[][] = [];
      for (const [, attributes, list] of polygon.matchAll(/<gml:LinearRing([^>]*)>\s*<gml:posList[^>]*>([^<]+)</g)) {
        const values = numbers(list!);
        const mapped = uvs.get(/gml:id="([^"]+)"/.exec(attributes!)?.[1] ?? "");
        if (mapped) texture = mapped.image;
        // The last point repeats the first.
        const corners: Corner[] = [];
        for (let i = 0; i * 3 + 3 < values.length; i++) {
          corners.push({ p: values.slice(i * 3, i * 3 + 3), uv: mapped ? mapped.uv.slice(i * 2, i * 2 + 2) : null });
        }
        if (corners.length >= 3) rings.push(corners);
      }
      if (!rings.length) continue;
      if (surface[1] === "GroundSurface") ground.push(...rings[0]!.map((c) => c.p[2]!));
      else faces.push({ roof: surface[1] === "RoofSurface", texture, rings });
    }
  }
  return { faces, ground };
}

/** Triangulates a planar polygon by dropping the axis its normal points most along. */
function triangulate(face: Face): Corner[] {
  const outer = face.rings[0]!;
  const normal = [0, 0, 0];
  const o = outer[0]!.p;
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i]!.p.map((v, k) => v - o[k]!);
    const b = outer[(i + 1) % outer.length]!.p.map((v, k) => v - o[k]!);
    for (let k = 0; k < 3; k++) {
      const [u, w] = [(k + 1) % 3, (k + 2) % 3];
      normal[k]! += (a[u]! - b[u]!) * (a[w]! + b[w]!);
    }
  }
  const size = normal.map(Math.abs);
  const drop = size.indexOf(Math.max(...size));
  const flat = (ring: Corner[]): Vector2[] => ring.map((c) => new Vector2(c.p[(drop + 1) % 3]! - o[(drop + 1) % 3]!, c.p[(drop + 2) % 3]! - o[(drop + 2) % 3]!));
  const all = face.rings.flat();
  return ShapeUtils.triangulateShape(flat(outer), face.rings.slice(1).map(flat)).flat().map((i) => all[i]!);
}

const objects = new Map<string, ReturnType<typeof parseObject>>();
for (const block of gml.split(/<(?:core:)?cityObjectMember>/).slice(1)) {
  const id = /<bldg:Building gml:id="([^"]+)"/.exec(block)?.[1];
  if (id && SHEETS.some((s) => s.ids.includes(id))) objects.set(id, parseObject(block));
}

const threeDir = fileURLToPath(new URL("../../node_modules/three/build/", import.meta.url));

const PAGE = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff;font:15px sans-serif">
<div id="sheet" style="position:relative;width:1800px"></div>
<script type="module">
import * as THREE from "./three.module.js";
window.draw = async ({ title, note, meshes, edges, size }) => {
  const W = 600, H = 480;
  const sheet = document.getElementById("sheet");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe8f0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555050, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(0.5, 1, 0.8);
  scene.add(sun);
  for (const m of meshes) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(m.positions, 3));
    let material;
    if (m.image) {
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(m.uvs, 2));
      const map = await new THREE.TextureLoader().loadAsync("./texture/" + m.image);
      map.colorSpace = THREE.SRGBColorSpace;
      material = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
    } else {
      geometry.computeVertexNormals();
      material = new THREE.MeshLambertMaterial({ color: m.color, side: THREE.DoubleSide, flatShading: true });
    }
    material.polygonOffset = true;
    material.polygonOffsetFactor = 1;
    material.polygonOffsetUnits = 1;
    scene.add(new THREE.Mesh(geometry, material));
  }
  if (edges.length) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(edges, 3));
    scene.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x222222 })));
  }
  const heading = document.createElement("div");
  heading.style.cssText = "padding:8px 10px";
  heading.textContent = title;
  sheet.append(heading);
  const grid = document.createElement("div");
  grid.style.cssText = "display:grid;grid-template-columns:repeat(3,600px)";
  sheet.append(grid);
  // Azimuth is the compass direction the camera stands in; elevation is above the horizon.
  const views = [["from south-east, 28 deg", 135, 28], ["from south-west, 28 deg", 225, 28], ["from above, north up", 180, 89.9],
    ["from north-east, 28 deg", 45, 28], ["from north-west, 28 deg", 315, 28], ["level, from south-east", 135, 2]];
  const half = size * 0.64;
  for (const [label, azimuth, elevation] of views) {
    const camera = new THREE.OrthographicCamera(-half, half, half * H / W, -half * H / W, 1, 2000);
    const a = azimuth * Math.PI / 180, e = elevation * Math.PI / 180;
    camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(600);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    const cell = document.createElement("div");
    cell.style.cssText = "position:relative;height:480px";
    const image = new Image();
    image.src = renderer.domElement.toDataURL();
    await image.decode();
    const text = document.createElement("div");
    text.style.cssText = "position:absolute;left:8px;top:6px";
    text.textContent = label;
    cell.append(image, text);
    grid.append(cell);
  }
  const foot = document.createElement("div");
  foot.style.cssText = "padding:8px 10px";
  foot.textContent = note;
  sheet.append(foot);
  renderer.dispose();
};
window.ready = true;
</script>`;

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  mkdirSync(outDir, { recursive: true });
  for (const sheet of SHEETS) {
    const parts = sheet.ids.map((id) => {
      const object = objects.get(id);
      if (!object) throw new Error(`${id} is not in ${gmlPath}`);
      return object;
    });
    const faces = parts.flatMap((p) => p.faces);
    const points = faces.flatMap((f) => f.rings.flat().map((c) => c.p));
    const range = [0, 1, 2].map((k) => [Math.min(...points.map((p) => p[k]!)), Math.max(...points.map((p) => p[k]!))] as const);
    const centre = range.map(([lo, hi]) => (lo + hi) / 2);
    // East, up, south.
    const local = (p: number[]): number[] => [p[0]! - centre[0]!, p[2]! - centre[2]!, -(p[1]! - centre[1]!)];
    const span = range.map(([lo, hi]) => hi - lo);

    const groups = new Map<string, { color: number; image: string | null; positions: number[]; uvs: number[] }>();
    const edges: number[] = [];
    let triangles = 0;
    let textured = 0;
    for (const face of faces) {
      if (face.texture) textured++;
      const image = textureDir ? face.texture : null;
      const key = image ?? (face.roof ? "roof" : "wall");
      const group = groups.get(key) ?? { color: face.roof ? 0xb5654a : 0xd9d4c7, image, positions: [], uvs: [] };
      groups.set(key, group);
      const corners = triangulate(face);
      triangles += corners.length / 3;
      for (const corner of corners) {
        group.positions.push(...local(corner.p));
        if (image) group.uvs.push(...(corner.uv ?? [0, 0]));
      }
      if (!textureDir) {
        for (const ring of face.rings) {
          ring.forEach((c, i) => edges.push(...local(c.p), ...local(ring[(i + 1) % ring.length]!.p)));
        }
      }
    }
    const base = Math.min(...parts.flatMap((p) => p.ground));
    const stats = `${sheet.ids.length} object(s), ${faces.length} roof and wall polygons (${textured} with texture coordinates), ${triangles} triangles; `
      + `extent ${span[0]!.toFixed(1)} m east-west, ${span[1]!.toFixed(1)} m north-south, ${span[2]!.toFixed(1)} m high; lowest ground polygon ${base.toFixed(1)} m`;

    const page = await browser.newPage({ viewport: { width: 1800, height: 1040 } });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("http://lod2.local/**", (route) => {
      const path = new URL(route.request().url()).pathname.slice(1);
      if (!path) return route.fulfill({ contentType: "text/html", body: PAGE });
      if (path === "three.module.js" || path === "three.core.js") return route.fulfill({ contentType: "text/javascript", body: readFileSync(join(threeDir, path)) });
      const image = /^texture\/([\w-]+\.jpg)$/.exec(path)?.[1];
      if (image && textureDir) return route.fulfill({ contentType: "image/jpeg", body: readFileSync(join(textureDir, image)) });
      return route.fulfill({ status: 404 });
    });
    await page.goto("http://lod2.local/");
    await page.waitForFunction("window.ready === true");
    const data = {
      title: `${sheet.title}: Montreal LOD2 2020, ${textureDir ? "city textures (local inspection only)" : "geometry only (brown roofs, pale walls, polygon edges)"}`,
      note: `${stats}. Data: Ville de Montréal, "Bâtiments 3D 2020 (maquette LOD2 avec textures)", CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modified: selected objects, triangulated, recoloured and rendered. No endorsement.`,
      meshes: [...groups.values()],
      edges,
      size: Math.max(Math.hypot(span[0]!, span[1]!), span[2]! * 1.4),
    };
    await page.evaluate((input) => (globalThis as unknown as { draw: (d: unknown) => Promise<void> }).draw(input), data);
    if (errors.length) throw new Error(errors.join("\n"));
    const out = join(outDir, `${sheet.file}.png`);
    await page.locator("#sheet").screenshot({ path: out });
    await page.close();
    console.log(`${out}: ${stats}`);
  }
} finally {
  await browser.close();
}
