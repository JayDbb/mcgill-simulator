/** The campus passport as a registered feature (FEAT-220); its key (K) and button are unchanged. */
import type { Feature } from "../../features/registry.ts";
import type { Passport } from "./passport.ts";

export function passportFeature(passport: Passport): Feature {
  return {
    id: "passport",
    title: { en: "Campus passport", fr: "Passeport du campus" },
    action: "campusPassport",
    blocksMovement: true,
    isActive: () => passport.isOpen(),
    start: () => passport.open(),
    stop: () => passport.close(),
    // The places stayed beside are counted only while the game is on.
    update: (_dt, ctx) => {
      if (ctx.inGame) passport.update(ctx.x, ctx.z, ctx.now);
    },
  };
}
