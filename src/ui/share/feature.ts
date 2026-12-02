/** "Share this place" as a registered feature (FEAT-220); its key (U) and button are unchanged. */
import type { Feature } from "../../features/registry.ts";
import type { Share } from "./share.ts";

export function shareFeature(share: Share): Feature {
  return {
    id: "share",
    title: { en: "Share this place", fr: "Partager ce lieu" },
    action: "shareHere",
    blocksMovement: true,
    isActive: () => share.isOpen(),
    // As the key does: build the link and copy it, or open the share sheet on a phone.
    start: () => share.open(true),
    stop: () => share.close(),
  };
}
