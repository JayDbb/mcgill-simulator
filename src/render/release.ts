/**
 * Drops the CPU copy of vertex data once the GPU has it. A lost WebGL context loses the GPU copy,
 * and three uploads again from the CPU arrays, so only geometry that can be built again from the
 * world is released, and it is rebuilt when the context comes back. Collision never reads these
 * meshes: it works from the world data. Everything else keeps its arrays.
 */
import type * as THREE from "three";
import type { Steps } from "../core/slice.ts";

export interface Released {
  /** Bytes of the arrays dropped so far and not rebuilt since. */
  freedBytes(): number;
  /** Rebuilds every dropped array. Call when the context is restored, before the next frame. */
  restore(): void;
  /** The same in turns, for `sliced`, when it was told how to rebuild in turns; else in one turn. */
  restoreSteps(): Steps<void>;
}

type Droppable = Omit<THREE.BufferAttribute, "array"> & { array: THREE.TypedArray | null };

const entries = (geometry: THREE.BufferGeometry): [string, Droppable][] => {
  const index = geometry.getIndex();
  return [
    ...Object.entries(geometry.attributes) as [string, Droppable][],
    ...(index ? [["index", index as Droppable] as [string, Droppable]] : []),
  ];
};

/** `rebuild` must return the same attributes, in the same order, as `geometry` holds now. */
export function releaseAfterUpload(
  geometry: THREE.BufferGeometry, rebuild: () => THREE.BufferGeometry, rebuildSteps?: () => Steps<THREE.BufferGeometry>,
): Released {
  const held = entries(geometry);
  const dropped = new Map<Droppable, number>();
  for (const [, attribute] of held) {
    (attribute as THREE.BufferAttribute).onUpload(() => {
      if (!attribute.array) return;
      dropped.set(attribute, attribute.array.byteLength);
      attribute.array = null;
    });
  }
  const refill = (rebuilt: THREE.BufferGeometry): void => {
    const fresh = new Map(entries(rebuilt));
    for (const [name, attribute] of held) {
      const bytes = dropped.get(attribute);
      if (bytes === undefined) continue;
      const array = fresh.get(name)?.array;
      if (!array || array.byteLength !== bytes) throw new Error(`Could not rebuild the released "${name}" data`);
      attribute.array = array;
      dropped.delete(attribute);
    }
  };
  return {
    freedBytes: () => [...dropped.values()].reduce((sum, bytes) => sum + bytes, 0),
    restore() {
      if (dropped.size) refill(rebuild());
    },
    *restoreSteps() {
      if (!dropped.size) return;
      refill(rebuildSteps ? yield* rebuildSteps() : rebuild());
    },
  };
}
