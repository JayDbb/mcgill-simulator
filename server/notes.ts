import type { IncomingMessage } from "node:http";
import type { User } from "./storage/types.ts";
import { exactFields, FeatureError, featureJson, featureOk, finite, type FeatureReply } from "./socialFeature.ts";
import { sanitizeChat } from "../src/net/chatSanitize.ts";

export const NOTE_POST_INTERVAL_MS = 30_000;
export const NOTE_MAX_PER_USER = 20;
export const NOTE_EXPIRY_MS = 30 * 24 * 60 * 60_000;
export const NOTE_DUPLICATE_RADIUS = 10;

export interface Note {
  id: number;
  authorPublicId: string;
  name: string;
  text: string;
  x: number;
  y: number;
  z: number;
  locationId: string;
  createdAt: number;
  expiresAt: number;
}

export interface NoteReport {
  id: number;
  noteId: number;
  reporterPublicId: string;
  createdAt: number;
}

export class NotesService {
  private readonly notes = new Map<number, Note>();
  private readonly reports: NoteReport[] = [];
  private readonly lastPost = new Map<string, number>();
  private nextNoteId = 1;
  private nextReportId = 1;
  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  list(near?: { x: number; z: number; radius: number }): Note[] {
    this.prune();
    const result = [...this.notes.values()].filter((note) =>
      !near || Math.hypot(note.x - near.x, note.z - near.z) <= near.radius);
    result.sort((a, b) => near
      ? Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z)
      : b.createdAt - a.createdAt);
    return result.slice(0, 50).map((note) => ({ ...note }));
  }

  create(
    author: { publicId: string; displayName: string; eligible: boolean },
    input: { text: unknown; x: unknown; y: unknown; z: unknown; locationId: unknown },
  ): Note {
    this.prune();
    if (!author.eligible) throw new FeatureError(403, "eligibility-required");
    const at = this.now();
    if (at - (this.lastPost.get(author.publicId) ?? -Infinity) < NOTE_POST_INTERVAL_MS) {
      throw new FeatureError(429, "rate-limited");
    }
    const active = [...this.notes.values()].filter((note) => note.authorPublicId === author.publicId);
    if (active.length >= NOTE_MAX_PER_USER) throw new FeatureError(409, "note-limit");
    const clean = sanitizeChat(input.text);
    if (!clean.ok) throw new FeatureError(400, `note-${clean.reason}`);
    const x = finite(input.x, -100_000, 100_000, "invalid-coordinates");
    const y = finite(input.y, -1000, 10_000, "invalid-coordinates");
    const z = finite(input.z, -100_000, 100_000, "invalid-coordinates");
    if (typeof input.locationId !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(input.locationId)) {
      throw new FeatureError(400, "invalid-location");
    }
    if (active.some((note) =>
      note.text.toLocaleLowerCase() === clean.text.toLocaleLowerCase() &&
      Math.hypot(note.x - x, note.z - z) < NOTE_DUPLICATE_RADIUS)) {
      throw new FeatureError(409, "duplicate-note");
    }
    const note: Note = {
      id: this.nextNoteId++,
      authorPublicId: author.publicId,
      name: author.displayName,
      text: clean.text,
      x,
      y,
      z,
      locationId: input.locationId,
      createdAt: at,
      expiresAt: at + NOTE_EXPIRY_MS,
    };
    this.notes.set(note.id, note);
    this.lastPost.set(author.publicId, at);
    return { ...note };
  }

  delete(id: number, authorPublicId: string): void {
    const note = this.notes.get(id);
    if (!note) throw new FeatureError(404, "note-not-found");
    if (note.authorPublicId !== authorPublicId) throw new FeatureError(403, "not-note-author");
    this.notes.delete(id);
  }

  report(id: number, reporterPublicId: string): NoteReport {
    this.prune();
    if (!this.notes.has(id)) throw new FeatureError(404, "note-not-found");
    const old = this.reports.find((report) => report.noteId === id && report.reporterPublicId === reporterPublicId);
    if (old) return { ...old };
    const report = { id: this.nextReportId++, noteId: id, reporterPublicId, createdAt: this.now() };
    this.reports.push(report);
    return { ...report };
  }

  reportQueue(): readonly NoteReport[] {
    return this.reports.map((report) => ({ ...report }));
  }

  async route(request: IncomingMessage, url: URL, user: User | null): Promise<FeatureReply> {
    if (request.method === "GET" && url.pathname === "/api/notes") {
      const values = ["x", "z", "radius"].map((key) => url.searchParams.get(key));
      const near = values.every((value) => value !== null)
        ? {
            x: finite(Number(values[0]), -100_000, 100_000, "invalid-query"),
            z: finite(Number(values[1]), -100_000, 100_000, "invalid-query"),
            radius: finite(Number(values[2]), 1, 1000, "invalid-query"),
          }
        : undefined;
      if (values.some((value) => value !== null) && !near) throw new FeatureError(400, "invalid-query");
      return featureOk({ notes: this.list(near) });
    }
    if (!user) throw new FeatureError(401, "unauthorized");
    if (request.method === "POST" && url.pathname === "/api/notes") {
      const body = await featureJson(request);
      exactFields(body, ["text", "x", "y", "z", "locationId"]);
      // Local beta: any signed-in account may post; McGill eligibility stays separate.
      const note = this.create(
        { publicId: user.publicId, displayName: user.displayName, eligible: true },
        { text: body.text, x: body.x, y: body.y, z: body.z, locationId: body.locationId },
      );
      return featureOk({ note }, 201);
    }
    const match = /^\/api\/notes\/(\d+)(\/report)?$/.exec(url.pathname);
    if (!match) throw new FeatureError(404, "not-found");
    const id = Number(match[1]);
    if (request.method === "DELETE" && !match[2]) {
      this.delete(id, user.publicId);
      return featureOk();
    }
    if (request.method === "POST" && match[2]) return featureOk({ report: this.report(id, user.publicId) }, 201);
    throw new FeatureError(404, "not-found");
  }

  prune(): void {
    const at = this.now();
    for (const [id, note] of this.notes) if (note.expiresAt <= at) this.notes.delete(id);
  }
}
