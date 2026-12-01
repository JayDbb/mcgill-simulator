/**
 * FEAT-305: local tag invite/markers/results helpers.
 * Server authority lives in server/tag.ts; this file stays browser-safe.
 */
export const TAG_INVITE_RANGE_M = 25;
export const TAG_INVITE_TIMEOUT_MS = 20_000;

export interface TagResultRow {
  id: number;
  name: string;
  itMs: number;
}

export function nearestTagTarget(
  self: { id: number; x: number; z: number },
  peers: readonly { id: number; x: number; z: number; name: string }[],
): { id: number; name: string; distance: number } | null {
  let best: { id: number; name: string; distance: number } | null = null;
  for (const peer of peers) {
    if (peer.id === self.id) continue;
    const distance = Math.hypot(peer.x - self.x, peer.z - self.z);
    if (distance > TAG_INVITE_RANGE_M) continue;
    if (!best || distance < best.distance) best = { id: peer.id, name: peer.name, distance };
  }
  return best;
}

export function formatTagResults(rows: readonly TagResultRow[]): string {
  return rows.map((row, i) => `${i + 1}. ${row.name} ${(row.itMs / 1000).toFixed(1)}s`).join(" · ");
}
