/** "Where on campus is this?" as a registered feature (FEAT-220); its key (I) and button are unchanged. */
import type { Feature } from "../../features/registry.ts";
import type { WhereIs } from "./whereis.ts";

export function whereIsFeature(whereIs: WhereIs): Feature {
  return {
    id: "whereis",
    title: { en: "Where on campus is this?", fr: "Où est-ce sur le campus ?" },
    action: "whereIs",
    isActive: () => whereIs.isActive(),
    start: () => whereIs.open(),
    stop: () => whereIs.stop(),
    update: (_dt, ctx) => whereIs.update(ctx.x, ctx.z, ctx.now),
  };
}
