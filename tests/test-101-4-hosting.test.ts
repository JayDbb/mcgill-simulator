/** TEST-101.4: static hosting / CDN header config exists for production deploys. */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("TEST-101.4 static hosting config", () => {
  it("ships Netlify-style _headers and Vercel header rules", () => {
    expect(existsSync("public/_headers")).toBe(true);
    expect(existsSync("vercel.json")).toBe(true);
    const headers = readFileSync("public/_headers", "utf8");
    const vercel = readFileSync("vercel.json", "utf8");
    expect(headers).toContain("Cache-Control");
    expect(headers).toContain("/data/pack/");
    expect(vercel).toContain("Cache-Control");
    expect(vercel).toContain("/data/pack/");
  });
});
