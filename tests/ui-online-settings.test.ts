/** FEAT-301.6: Online tab preference and title count formatting. */
import { describe, expect, it } from "vitest";
import { DEFAULT_ONLINE_SETTINGS, loadOnlineSettings, saveOnlineSettings } from "../src/ui/onlineSettings.ts";
import { formatOnlineCount, type TitleOnlineSnapshot } from "../src/ui/titleOnline.ts";
import { installStorage } from "./social-helpers.ts";

describe("FEAT-301.6 online settings", () => {
  it("defaults to showing players and persists hidePlayers", () => {
    installStorage();
    expect(loadOnlineSettings()).toEqual(DEFAULT_ONLINE_SETTINGS);
    expect(saveOnlineSettings({ hidePlayers: true })).toEqual({ hidePlayers: true });
    expect(loadOnlineSettings()).toEqual({ hidePlayers: true });
  });

  it("formats title online counts", () => {
    const t = (key: "onlineCount" | "onlineOffline"): string =>
      key === "onlineCount" ? "{n} online" : "Online server offline";
    const live: TitleOnlineSnapshot = { enabled: true, online: 12, reachable: true };
    expect(formatOnlineCount(live, t)).toBe("12 online");
    expect(formatOnlineCount({ enabled: false, online: 0, reachable: false }, t)).toBe("Online server offline");
  });
});
