import { describe, expect, it } from "vitest";
import { campusBounds, CAMPUS_BBOX, ORIGIN, toLatLon, toLocal, type LatLon } from "../src/core/coords.ts";

/** Vincenty inverse on WGS84: an independent reference for the local projection. */
function geodesic(a: LatLon, b: LatLon): number {
  const A = 6378137;
  const f = 1 / 298.257223563;
  const B = A * (1 - f);
  const rad = Math.PI / 180;
  const L = (b.lon - a.lon) * rad;
  const u1 = Math.atan((1 - f) * Math.tan(a.lat * rad));
  const u2 = Math.atan((1 - f) * Math.tan(b.lat * rad));
  let lambda = L;
  let sinS = 0, cosS = 1, sigma = 0, cos2A = 1, cos2M = 0;
  for (let i = 0; i < 100; i++) {
    sinS = Math.hypot(Math.cos(u2) * Math.sin(lambda),
      Math.cos(u1) * Math.sin(u2) - Math.sin(u1) * Math.cos(u2) * Math.cos(lambda));
    if (sinS === 0) return 0;
    cosS = Math.sin(u1) * Math.sin(u2) + Math.cos(u1) * Math.cos(u2) * Math.cos(lambda);
    sigma = Math.atan2(sinS, cosS);
    const sinA = (Math.cos(u1) * Math.cos(u2) * Math.sin(lambda)) / sinS;
    cos2A = 1 - sinA * sinA;
    cos2M = cosS - (2 * Math.sin(u1) * Math.sin(u2)) / cos2A;
    const C = (f / 16) * cos2A * (4 + f * (4 - 3 * cos2A));
    const next = L + (1 - C) * f * sinA * (sigma + C * sinS * (cos2M + C * cosS * (-1 + 2 * cos2M ** 2)));
    if (Math.abs(next - lambda) < 1e-12) break;
    lambda = next;
  }
  const uu = (cos2A * (A * A - B * B)) / (B * B);
  const K = 1 + (uu / 16384) * (4096 + uu * (-768 + uu * (320 - 175 * uu)));
  const k = (uu / 1024) * (256 + uu * (-128 + uu * (74 - 47 * uu)));
  const delta = k * sinS * (cos2M + (k / 4) * (cosS * (-1 + 2 * cos2M ** 2) -
    (k / 6) * cos2M * (-3 + 4 * sinS ** 2) * (-3 + 4 * cos2M ** 2)));
  return B * K * (sigma - delta);
}

describe("local metric frame", () => {
  it("puts the origin at zero with +x east and +z south", () => {
    expect(toLocal(ORIGIN)).toEqual({ x: 0, z: 0 });
    expect(toLocal({ lat: ORIGIN.lat + 0.001, lon: ORIGIN.lon }).z).toBeLessThan(0);
    expect(toLocal({ lat: ORIGIN.lat, lon: ORIGIN.lon + 0.001 }).x).toBeGreaterThan(0);
  });

  it("round-trips", () => {
    const point = { lat: 45.5052, lon: -73.5776 };
    const back = toLatLon(toLocal(point));
    expect(back.lat).toBeCloseTo(point.lat, 10);
    expect(back.lon).toBeCloseTo(point.lon, 10);
  });

  it("stays within 0.5 m of geodesic distance from the origin to every corner", () => {
    for (const lat of [CAMPUS_BBOX.south, CAMPUS_BBOX.north]) {
      for (const lon of [CAMPUS_BBOX.west, CAMPUS_BBOX.east]) {
        const { x, z } = toLocal({ lat, lon });
        expect(Math.abs(Math.hypot(x, z) - geodesic(ORIGIN, { lat, lon }))).toBeLessThan(0.5);
      }
    }
  });

  it("has ordered bounds", () => {
    const b = campusBounds();
    expect(b.minX).toBeLessThan(0);
    expect(b.maxX).toBeGreaterThan(0);
    expect(b.minZ).toBeLessThan(0);
    expect(b.maxZ).toBeGreaterThan(0);
  });
});
