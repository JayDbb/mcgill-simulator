/** Photo mode as a registered feature (FEAT-220); its key (Y) and button are unchanged. */
import type { Feature } from "../features/registry.ts";
import type { PhotoMode } from "./photoMode.ts";

export function photoFeature(photo: PhotoMode): Feature {
  return {
    id: "photo",
    title: { en: "Photo mode", fr: "Mode photo" },
    action: "photo",
    bar: { icon: "photo", label: { en: "Photo", fr: "Photo" } },
    blocksMovement: true,
    isActive: () => photo.isOpen(),
    start: () => photo.open(),
    stop: () => photo.close(),
  };
}
