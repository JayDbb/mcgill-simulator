/**
 * Minimal gzip/DEFLATE decoder (RFC 1951/1952) for browsers without `DecompressionStream` (Safari before 16.4,
 * so iPhones on iOS 15 to 16.3). Slow next to the native one but only used when that is missing.
 */
const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

interface Huffman {
  count: Uint16Array;
  symbol: Uint16Array;
}

function build(lengths: ArrayLike<number>, n: number): Huffman {
  const count = new Uint16Array(16);
  for (let i = 0; i < n; i++) count[lengths[i]!]!++;
  const offs = new Uint16Array(16);
  for (let i = 1; i < 15; i++) offs[i + 1] = offs[i]! + count[i]!;
  const symbol = new Uint16Array(n);
  for (let i = 0; i < n; i++) if (lengths[i]) symbol[offs[lengths[i]!]!++] = i;
  return { count, symbol };
}

const FIXED_LIT = (() => {
  const l = new Uint8Array(288);
  l.fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280, 288);
  return build(l, 288);
})();
const FIXED_DIST = build(new Uint8Array(30).fill(5), 30);

/** Inflates a whole gzip member (header and trailer skipped, not verified: the caller checks a SHA-256). */
export function gunzipSync(input: Uint8Array): Uint8Array {
  let pos = 10;
  const flags = input[3]!;
  if (input[0] !== 0x1f || input[1] !== 0x8b || input[2] !== 8) throw new Error("not gzip");
  if (flags & 4) pos += 2 + (input[pos]! | (input[pos + 1]! << 8));
  if (flags & 8) while (input[pos++]) { /* name */ }
  if (flags & 16) while (input[pos++]) { /* comment */ }
  if (flags & 2) pos += 2;
  // The last four bytes of a gzip member say the inflated size (mod 2^32).
  const size = new DataView(input.buffer, input.byteOffset, input.byteLength).getUint32(input.length - 4, true);
  let out = new Uint8Array(size > 0 ? size : input.length * 4);
  let o = 0;
  let bitBuf = 0;
  let bitCnt = 0;
  const bits = (n: number): number => {
    while (bitCnt < n) {
      if (pos >= input.length) throw new Error("truncated gzip data");
      bitBuf |= input[pos++]! << bitCnt;
      bitCnt += 8;
    }
    const v = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return v;
  };
  const decode = (h: Huffman): number => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const count = h.count[len]!;
      if (code - count < first) return h.symbol[index + (code - first)]!;
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    throw new Error("bad huffman code");
  };
  const ensure = (extra: number): void => {
    if (o + extra <= out.length) return;
    const bigger = new Uint8Array(Math.max(out.length * 2, o + extra));
    bigger.set(out);
    out = bigger;
  };
  let last = 0;
  while (!last) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      bitBuf = 0;
      bitCnt = 0;
      const len = input[pos]! | (input[pos + 1]! << 8);
      pos += 4;
      ensure(len);
      out.set(input.subarray(pos, pos + len), o);
      pos += len;
      o += len;
      continue;
    }
    if (type === 3) throw new Error("bad block type");
    let lit = FIXED_LIT;
    let dist = FIXED_DIST;
    if (type === 2) {
      const nlen = bits(5) + 257;
      const ndist = bits(5) + 1;
      const ncode = bits(4) + 4;
      const cl = new Uint8Array(19);
      for (let i = 0; i < ncode; i++) cl[CL_ORDER[i]!] = bits(3);
      const clh = build(cl, 19);
      const lengths = new Uint8Array(nlen + ndist);
      for (let i = 0; i < nlen + ndist; ) {
        const sym = decode(clh);
        if (sym < 16) lengths[i++] = sym;
        else {
          let prev = 0;
          let rep: number;
          if (sym === 16) {
            prev = lengths[i - 1]!;
            rep = 3 + bits(2);
          } else if (sym === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          while (rep-- && i < lengths.length) lengths[i++] = prev;
        }
      }
      lit = build(lengths.subarray(0, nlen), nlen);
      dist = build(lengths.subarray(nlen), ndist);
    }
    for (;;) {
      const sym = decode(lit);
      if (sym < 256) {
        ensure(1);
        out[o++] = sym;
      } else if (sym === 256) break;
      else {
        const s = sym - 257;
        const len = LEN_BASE[s]! + bits(LEN_EXTRA[s]!);
        const d = decode(dist);
        const back = DIST_BASE[d]! + bits(DIST_EXTRA[d]!);
        if (back > o) throw new Error("bad distance");
        ensure(len);
        for (let i = 0; i < len; i++, o++) out[o] = out[o - back]!;
      }
    }
  }
  return out.subarray(0, o);
}
