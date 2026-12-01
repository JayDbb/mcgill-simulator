/** FEAT-303 / TEST-301.2: notes limits, duplicates, reports. */
import { describe, expect, it } from "vitest";
import { NOTE_MAX_PER_USER, NOTE_POST_INTERVAL_MS, NotesService } from "../server/notes.ts";

describe("FEAT-303 notes service", () => {
  it("creates, lists nearby, and rejects rate/limit/duplicate", () => {
    let now = 1_000;
    const store = new NotesService(() => now);
    const author = { publicId: "a".repeat(22), displayName: "Ada", eligible: true };
    const first = store.create(author, { text: "Hello field", x: 0, y: 1, z: 0, locationId: "arts" });
    expect(first.text).toBe("Hello field");
    expect(store.list({ x: 0, z: 0, radius: 20 })).toHaveLength(1);

    expect(() => store.create(author, { text: "Too soon", x: 1, y: 1, z: 0, locationId: "arts" })).toThrow();
    now += NOTE_POST_INTERVAL_MS;
    expect(() => store.create(author, { text: "Hello field", x: 0.5, y: 1, z: 0, locationId: "arts" })).toThrow();

    for (let i = 0; i < NOTE_MAX_PER_USER - 1; i++) {
      now += NOTE_POST_INTERVAL_MS;
      store.create(author, { text: `Note ${i}`, x: 10 + i, y: 1, z: 0, locationId: "arts" });
    }
    now += NOTE_POST_INTERVAL_MS;
    expect(() => store.create(author, { text: "overflow", x: 100, y: 1, z: 0, locationId: "arts" })).toThrow();
  });

  it("reports notes", () => {
    const store = new NotesService(() => 10);
    const note = store.create(
      { publicId: "b".repeat(22), displayName: "Bea", eligible: true },
      { text: "Report me", x: 0, y: 0, z: 0, locationId: "x" },
    );
    expect(store.report(note.id, "c".repeat(22)).noteId).toBe(note.id);
    expect(store.reportQueue()).toHaveLength(1);
  });
});
