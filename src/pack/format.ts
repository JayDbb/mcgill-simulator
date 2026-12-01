/**
 * TPK1 container: "TPK1", u32 LE header length, JSON header, then 8-byte aligned
 * typed-array payloads. Gzip is applied outside this layer. See docs/data-format.md.
 * All payloads are little-endian, which every supported platform is.
 */
const TYPES = {
  i8: Int8Array, u8: Uint8Array, i16: Int16Array, u16: Uint16Array,
  i32: Int32Array, u32: Uint32Array, f32: Float32Array, f64: Float64Array,
} as const;

export type ArrayType = keyof typeof TYPES;
export type PackArray =
  | Int8Array | Uint8Array | Int16Array | Uint16Array
  | Int32Array | Uint32Array | Float32Array | Float64Array;

export interface ArrayEntry {
  name: string;
  type: ArrayType;
  offset: number;
  length: number;
  shuffle: boolean;
}

export interface DecodedPack<M = unknown> {
  meta: M;
  arrays: Record<string, PackArray>;
}

const MAGIC = [0x54, 0x50, 0x4b, 0x31];
const ALIGN = 8;
const align = (n: number): number => Math.ceil(n / ALIGN) * ALIGN;

function typeOf(array: PackArray): ArrayType {
  for (const [name, ctor] of Object.entries(TYPES)) if (array.constructor === ctor) return name as ArrayType;
  throw new Error("Unsupported array type");
}

/** Groups byte 0 of every element, then byte 1, and so on. It often compresses better. */
function shuffleBytes(bytes: Uint8Array, width: number, inverse: boolean): Uint8Array {
  const out = new Uint8Array(bytes.length);
  const count = bytes.length / width;
  for (let i = 0; i < count; i++) {
    for (let b = 0; b < width; b++) {
      if (inverse) out[i * width + b] = bytes[b * count + i]!;
      else out[b * count + i] = bytes[i * width + b]!;
    }
  }
  return out;
}

export function encodePack(meta: unknown, arrays: Record<string, PackArray>, shuffle = true): Uint8Array {
  const entries: ArrayEntry[] = [];
  const payloads: Uint8Array[] = [];
  let offset = 0;
  for (const [name, array] of Object.entries(arrays)) {
    const width = array.BYTES_PER_ELEMENT;
    const raw = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    const shuffled = shuffle && width > 1;
    payloads.push(shuffled ? shuffleBytes(raw, width, false) : raw);
    entries.push({ name, type: typeOf(array), offset, length: array.length, shuffle: shuffled });
    offset = align(offset + array.byteLength);
  }
  const header = new TextEncoder().encode(JSON.stringify({ meta, arrays: entries }));
  const dataStart = align(8 + header.length);
  const out = new Uint8Array(dataStart + offset);
  out.set(MAGIC, 0);
  new DataView(out.buffer).setUint32(4, header.length, true);
  out.set(header, 8);
  entries.forEach((entry, i) => out.set(payloads[i]!, dataStart + entry.offset));
  return out;
}

export function decodePack<M = unknown>(bytes: Uint8Array): DecodedPack<M> {
  if (bytes.length < 8 || MAGIC.some((v, i) => bytes[i] !== v)) throw new Error("Not a TPK1 pack");
  const headerLength = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true);
  if (8 + headerLength > bytes.length) throw new Error("Truncated pack header");
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + headerLength))) as {
    meta: M;
    arrays: ArrayEntry[];
  };
  const dataStart = align(8 + headerLength);
  const arrays: Record<string, PackArray> = {};
  for (const { name, type, offset, length, shuffle } of header.arrays) {
    const ctor = TYPES[type];
    if (!ctor) throw new Error(`Unknown array type "${type}" in ${name}`);
    const start = dataStart + offset;
    const size = length * ctor.BYTES_PER_ELEMENT;
    if (!Number.isInteger(length) || length < 0 || !Number.isInteger(offset) || offset < 0 || start + size > bytes.length) {
      throw new Error(`Array ${name} is out of range`);
    }
    // slice() copies into a fresh buffer, so every array is aligned and transferable.
    const copy = bytes.slice(start, start + size);
    const data = shuffle ? shuffleBytes(copy, ctor.BYTES_PER_ELEMENT, true) : copy;
    arrays[name] = new ctor(data.buffer as ArrayBuffer);
  }
  return { meta: header.meta, arrays };
}
