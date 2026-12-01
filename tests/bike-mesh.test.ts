/** The drawn bicycle: one draw call, with wheels, cranks, pedals and handlebars that move. */
import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import { blendBike, createBikeMesh, syncBikeMesh, bikeGeometry, CRANK, type BikePart } from "../src/life/bikeMesh.ts";
import { BIKE, createBike } from "../src/player/bike.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const collision = new FootprintCollision(flatWorld());
const parked = createBike(collision, 0, 0, 0);
const { ranges } = bikeGeometry();

function vertices(mesh: THREE.Group, part: BikePart): number[] {
  const geometry = (mesh.children[0] as THREE.Mesh).geometry;
  const { start, count } = ranges[part];
  return Array.from(geometry.getAttribute("position").array.slice(start * 3, (start + count) * 3));
}

const centre = (flat: number[], axis: number): number => {
  const values = flat.filter((_, i) => i % 3 === axis);
  return (Math.min(...values) + Math.max(...values)) / 2;
};

describe("bicycle mesh", () => {
  it("is a single mesh that stands on its tyres", () => {
    const mesh = createBikeMesh();
    expect(mesh.children).toHaveLength(1);
    const geometry = (mesh.children[0] as THREE.Mesh).geometry;
    geometry.computeBoundingBox();
    expect(Math.abs(geometry.boundingBox!.min.y)).toBeLessThan(0.05);
    expect(geometry.boundingBox!.max.z - geometry.boundingBox!.min.z).toBeLessThan(BIKE.wheelBase + 0.75);
  });

  it("spins both wheels about their own axles and leaves the frame alone", () => {
    const mesh = createBikeMesh();
    syncBikeMesh(mesh, parked);
    const before = { frame: vertices(mesh, "frame"), front: vertices(mesh, "frontWheel"), rear: vertices(mesh, "rearWheel") };
    syncBikeMesh(mesh, { ...parked, wheelAngle: 1 });
    expect(vertices(mesh, "frame")).toEqual(before.frame);
    for (const [part, was] of [["frontWheel", before.front], ["rearWheel", before.rear]] as const) {
      const now = vertices(mesh, part);
      expect(now).not.toEqual(was);
      expect(centre(now, 1)).toBeCloseTo(centre(was, 1), 1);
      expect(centre(now, 2)).toBeCloseTo(centre(was, 2), 1);
    }
  });

  it("turns the cranks, carrying the pedals round without tipping them", () => {
    const mesh = createBikeMesh();
    syncBikeMesh(mesh, parked);
    const start = vertices(mesh, "rightPedal");
    syncBikeMesh(mesh, { ...parked, pedalPhase: Math.PI });
    const half = vertices(mesh, "rightPedal");
    // Half a turn moves the pedal from one end of the crank's circle to the other.
    expect(centre(half, 2) - centre(start, 2)).toBeCloseTo(2 * CRANK.length, 3);
    const shift = half[2]! - start[2]!;
    half.forEach((value, i) => {
      if (i % 3 === 2) expect(value - start[i]!).toBeCloseTo(shift, 5);
    });
  });

  it("turns the front wheel and handlebars with the steering", () => {
    const mesh = createBikeMesh();
    syncBikeMesh(mesh, parked);
    const bars = vertices(mesh, "handlebars");
    const rear = vertices(mesh, "rearWheel");
    syncBikeMesh(mesh, { ...parked, steer: 1 });
    expect(vertices(mesh, "handlebars")).not.toEqual(bars);
    expect(vertices(mesh, "rearWheel")).toEqual(rear);
    // Steering right swings the front of the wheel toward +x.
    const front = vertices(mesh, "frontWheel");
    let tip = 0;
    for (let i = 0; i < front.length; i += 3) if (front[i + 2]! < front[tip + 2]!) tip = i;
    expect(front[tip]!).toBeGreaterThan(0.05);
  });

  it("moves between simulation steps, but jumps when the bike is called", () => {
    const next = { ...parked, position: { ...parked.position, z: -0.2 }, wheelAngle: 0.6 };
    const half = blendBike(parked, next, 0.5);
    expect(half.position.z).toBeCloseTo(-0.1, 6);
    expect(half.wheelAngle).toBeCloseTo(0.3, 6);
    const called = { ...parked, position: { ...parked.position, x: 40 } };
    expect(blendBike(parked, called, 0.5).position.x).toBe(40);
  });
});
