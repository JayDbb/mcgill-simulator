/** REL-201.1 gap: the touch Bike button needs a long press to call the bike, so its label must say so. */
import { describe, expect, it } from "vitest";
import { messages } from "../src/ui/locale.ts";

describe("touch bike button label", () => {
  it("tells English players that holding calls the bike", () => {
    expect(messages.en.touchBikeLabel).toMatch(/hold/i);
  });

  it("tells French players that holding calls the bike", () => {
    expect(messages.fr.touchBikeLabel).toMatch(/maintenir|maintenez|appui long/i);
  });
});
