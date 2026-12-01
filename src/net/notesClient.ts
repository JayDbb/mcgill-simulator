/** FEAT-303.1 client: fetch/create notes against a loopback social server. */
import type { NoteMarker } from "../ui/social/notesView.ts";

export async function fetchNotes(
  origin: string,
  at: { x: number; z: number },
  fetchImpl: typeof fetch = fetch,
): Promise<NoteMarker[]> {
  const url =
    `${origin.replace(/\/$/, "")}/api/notes?x=${encodeURIComponent(String(at.x))}` +
    `&z=${encodeURIComponent(String(at.z))}&radius=80`;
  const response = await fetchImpl(url, { headers: { Accept: "application/json" } });
  if (!response.ok) return [];
  const body = (await response.json()) as { notes?: Partial<NoteMarker & { id: number | string }>[] };
  if (!Array.isArray(body.notes)) return [];
  return body.notes.flatMap((note) => {
    if (
      note?.id === undefined || typeof note.text !== "string" ||
      typeof note.x !== "number" || typeof note.y !== "number" || typeof note.z !== "number" ||
      typeof note.name !== "string"
    ) return [];
    return [{ id: String(note.id), text: note.text, x: note.x, y: note.y, z: note.z, name: note.name }];
  });
}

export async function postNote(
  origin: string,
  token: string,
  note: { text: string; x: number; y: number; z: number; locationId: string },
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const response = await fetchImpl(`${origin.replace(/\/$/, "")}/api/notes`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(note),
  });
  if (response.ok) return { ok: true };
  try {
    const body = (await response.json()) as { error?: string };
    return { ok: false, error: body.error ?? "error" };
  } catch {
    return { ok: false, error: "error" };
  }
}
