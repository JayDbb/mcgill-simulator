/** Debug viewer for the world pack: what was decoded, where it is, and where it came from. */
import { toLatLon } from "./core/coords.ts";
import { pointInRings } from "./core/geometry2d.ts";
import { loadWorld } from "./pack/load.ts";
import { drawWorld, MAP_STYLE, type MapFrame } from "./ui/mapDraw.ts";
import "./ui/fonts.css";
import "./ui/style.css";
import { sampleTerrain } from "./world/terrain.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#map")!;
const info = document.querySelector<HTMLElement>("#info")!;
const showTerrain = document.querySelector<HTMLInputElement>("#show-terrain")!;
const showVertices = document.querySelector<HTMLInputElement>("#show-vertices")!;
const ctx = canvas.getContext("2d")!;

async function start(): Promise<void> {
  const { world, manifest } = await loadWorld();
  const frame: MapFrame = { minX: 0, minZ: 0, pixelsPerMetre: 1 };
  const fit = (): void => {
    const { minX, minZ, maxX, maxZ } = world.bounds;
    frame.pixelsPerMetre = Math.min(innerWidth / (maxX - minX), innerHeight / (maxZ - minZ));
    frame.minX = (minX + maxX) / 2 - innerWidth / 2 / frame.pixelsPerMetre;
    frame.minZ = (minZ + maxZ) / 2 - innerHeight / 2 / frame.pixelsPerMetre;
  };

  const draw = (): void => {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    drawWorld(ctx, world, frame, MAP_STYLE);
    const screen = (x: number, z: number): [number, number] =>
      [(x - frame.minX) * frame.pixelsPerMetre, (z - frame.minZ) * frame.pixelsPerMetre];
    if (showTerrain.checked) {
      const { minX, minZ, cellSize, cols, rows, heights } = world.terrain;
      let low = Infinity;
      let high = -Infinity;
      for (const h of heights) {
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
      const step = 4;
      for (let r = 0; r < rows; r += step) {
        for (let c = 0; c < cols; c += step) {
          const x = minX + c * cellSize;
          const z = minZ + r * cellSize;
          ctx.fillStyle = `hsl(${240 - 240 * ((sampleTerrain(world.terrain, x, z) - low) / (high - low || 1))} 90% 55% / 35%)`;
          const size = step * cellSize * frame.pixelsPerMetre;
          ctx.fillRect(...screen(x - (step * cellSize) / 2, z - (step * cellSize) / 2), size + 1, size + 1);
        }
      }
    }
    if (showVertices.checked) {
      ctx.fillStyle = "#ff5a6a";
      for (const ring of world.buildings.flatMap((b) => b.rings)) {
        for (let i = 0; i < ring.length; i += 2) ctx.fillRect(...screen(ring[i]!, ring[i + 1]!), 2, 2);
      }
    }
    const [ox, oz] = screen(0, 0);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox - 8, oz);
    ctx.lineTo(ox + 8, oz);
    ctx.moveTo(ox, oz - 8);
    ctx.lineTo(ox, oz + 8);
    ctx.stroke();
  };

  const summary = [
    `${manifest.counts.buildings} buildings, ${manifest.counts.ways} ways, ${manifest.counts.areas} areas`,
    `pack ${manifest.pack.bytes} bytes (${manifest.pack.decodedBytes} decoded)`,
    `terrain synthetic: ${manifest.terrainSynthetic}`,
    ...manifest.sources.map((s) => `\n${s.sourceName}\n${s.license}\n${s.sourceRevision ?? s.retrievedAt}`),
  ].join("\n");
  info.textContent = summary;

  let dragged = false;
  canvas.addEventListener("pointerdown", (event) => {
    dragged = false;
    try { canvas.setPointerCapture(event.pointerId); } catch { /* a synthetic or already-ended pointer */ }
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!(event.buttons & 1)) return;
    dragged ||= Math.abs(event.movementX) + Math.abs(event.movementY) > 1;
    frame.minX -= event.movementX / frame.pixelsPerMetre;
    frame.minZ -= event.movementY / frame.pixelsPerMetre;
    draw();
  });
  canvas.addEventListener("pointerup", (event) => {
    if (dragged) return;
    const x = frame.minX + event.offsetX / frame.pixelsPerMetre;
    const z = frame.minZ + event.offsetY / frame.pixelsPerMetre;
    const { lat, lon } = toLatLon({ x, z });
    const building = world.buildings.find((b) => pointInRings(x, z, b.rings));
    info.textContent = [
      `x ${x.toFixed(1)}  z ${z.toFixed(1)}  terrain ${sampleTerrain(world.terrain, x, z).toFixed(2)} m`,
      `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
      building
        ? `\n${building.name ?? "(unnamed)"}\n${building.id}\nheight ${building.height} m (${building.heightSource})\nsolid ${building.solid}\nrings ${building.rings.length}`
        : "\nNo building here.",
      `\n---\n${summary}`,
    ].join("\n");
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    const factor = Math.exp(-event.deltaY * 0.0015);
    const next = Math.max(0.2, Math.min(30, frame.pixelsPerMetre * factor));
    frame.minX += event.offsetX / frame.pixelsPerMetre - event.offsetX / next;
    frame.minZ += event.offsetY / frame.pixelsPerMetre - event.offsetY / next;
    frame.pixelsPerMetre = next;
    draw();
  }, { passive: false });
  showTerrain.addEventListener("change", draw);
  showVertices.addEventListener("change", draw);
  addEventListener("resize", draw);
  fit();
  draw();
}

start().catch((error: unknown) => {
  info.textContent = `Could not load: ${error instanceof Error ? error.message : String(error)}`;
});
