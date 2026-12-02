/**
 * `mergeGeometries` of three.js in turns, for `sliced`. Merging the campus's two large meshes is a
 * copy of tens of megabytes plus a loop over every index: 50-60 ms in one call, which by itself broke
 * the 50 ms budget. This copies `TURN` elements between turns. Only what the game's builders make is
 * handled: the same attributes on every part, all indexed or none, no morph targets or groups.
 */
import * as THREE from "three";
import type { Steps } from "../core/slice.ts";

/** Elements copied between two turns of the browser. */
const TURN = 1_000_000;

export function* mergeSteps(parts: readonly THREE.BufferGeometry[], turn = TURN): Steps<THREE.BufferGeometry> {
  const first = parts[0];
  if (!first) throw new Error("Nothing to merge");
  const indexed = first.getIndex() !== null;
  const merged = new THREE.BufferGeometry();
  for (const name of Object.keys(first.attributes)) {
    const template = first.getAttribute(name);
    if ("isInterleavedBufferAttribute" in template) throw new Error(`Cannot merge interleaved attribute ${name}`);
    const { itemSize, normalized } = template;
    let total = 0;
    for (const part of parts) {
      const found = part.getAttribute(name);
      if (!found || found.itemSize !== itemSize) throw new Error(`Parts differ in attribute ${name}`);
      total += found.array.length;
    }
    const array = new (template.array.constructor as Float32ArrayConstructor)(total);
    let at = 0;
    let sinceTurn = 0;
    for (const part of parts) {
      const source = part.getAttribute(name).array;
      array.set(source, at);
      at += source.length;
      sinceTurn += source.length;
      if (sinceTurn >= turn) {
        sinceTurn = 0;
        yield;
      }
    }
    merged.setAttribute(name, new THREE.BufferAttribute(array, itemSize, normalized));
    yield;
  }
  if (indexed) {
    let count = 0;
    for (const part of parts) {
      if (!part.getIndex()) throw new Error("Parts differ in being indexed");
      count += part.getIndex()!.count;
    }
    const index = new Uint32Array(count);
    let at = 0;
    let base = 0;
    let sinceTurn = 0;
    for (const part of parts) {
      const source = part.getIndex()!.array;
      for (let i = 0; i < source.length; i++) index[at + i] = source[i]! + base;
      at += source.length;
      base += part.getAttribute("position").count;
      sinceTurn += source.length;
      if (sinceTurn >= turn) {
        sinceTurn = 0;
        yield;
      }
    }
    merged.setIndex(new THREE.BufferAttribute(index, 1));
  } else if (parts.some((part) => part.getIndex())) {
    throw new Error("Parts differ in being indexed");
  }
  return merged;
}
