import type { WorldData } from "../world/types.ts";
import type { Locale } from "./locale.ts";
import { MapBaseRaster } from "./mapBase.ts";
import { PALETTE } from "../render/tokens.ts";

interface Place {
  name: string;
  searchName: string;
  kind: "directoryBuilding" | "directoryArea";
  rings: readonly Float32Array[];
}

function searchable(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Search the shipped campus data and draw the selected footprint using only Canvas 2D. */
export class CampusDirectory {
  private readonly base: MapBaseRaster;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly selection: HTMLElement;
  private readonly locale: Locale;

  constructor(root: HTMLElement, world: WorldData, locale: Locale) {
    this.locale = locale;
    this.base = new MapBaseRaster(world, undefined, 960);
    const canvas = root.querySelector<HTMLCanvasElement>("#directory-canvas")!;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D campus map is unavailable");
    this.ctx = context;
    canvas.width = this.base.canvas.width;
    canvas.height = this.base.canvas.height;
    this.selection = root.querySelector<HTMLElement>("#directory-selection")!;
    const search = root.querySelector<HTMLInputElement>("#directory-query")!;
    const list = root.querySelector<HTMLUListElement>("#directory-results")!;
    const empty = root.querySelector<HTMLElement>("#directory-empty")!;
    const places: Place[] = [];
    for (const [features, kind] of [
      [world.buildings, "directoryBuilding"],
      [world.areas, "directoryArea"],
    ] as const) {
      for (const { name, rings } of features) {
        const label = name?.trim();
        if (label) places.push({ name: label, searchName: searchable(label), kind, rings });
      }
    }
    places.sort((a, b) => a.name.localeCompare(b.name));

    let selected: HTMLButtonElement | undefined;
    const options = places.map((place) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-pressed", "false");
      const name = document.createElement("span");
      name.textContent = place.name;
      const kind = document.createElement("small");
      locale.setText(kind, place.kind);
      button.append(name, kind);
      item.append(button);
      button.addEventListener("click", () => {
        selected?.setAttribute("aria-pressed", "false");
        selected = button;
        selected.setAttribute("aria-pressed", "true");
        this.draw(place);
      });
      list.append(item);
      return { item, place, button };
    });

    const filter = (): void => {
      const words = searchable(search.value).trim().split(/\s+/);
      let found = false;
      for (const { item, place, button } of options) {
        item.hidden = !words.every((word) => place.searchName.includes(word));
        if (!item.hidden) found = true;
        if (item.hidden && selected === button) {
          selected.setAttribute("aria-pressed", "false");
          selected = undefined;
          this.draw();
        }
      }
      empty.hidden = found;
    };
    search.addEventListener("input", filter);
    filter();
    this.draw();
    root.hidden = false;
  }

  private draw(place?: Place): void {
    const { ctx, base } = this;
    ctx.drawImage(base.canvas, 0, 0);
    if (!place) {
      this.locale.setText(this.selection, "directoryMap");
      return;
    }
    const { minX, minZ, pixelsPerMetre } = base.frame;
    ctx.beginPath();
    for (const ring of place.rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const x = (ring[i]! - minX) * pixelsPerMetre;
        const y = (ring[i + 1]! - minZ) * pixelsPerMetre;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
    ctx.strokeStyle = PALETTE.deepShadow;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.warmLight;
    ctx.lineWidth = 3;
    ctx.stroke();
    this.locale.setText(this.selection, place.kind, place.name);
  }
}
