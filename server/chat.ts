import type { IncomingMessage } from "node:http";
import type { User } from "./storage/types.ts";
import { ChatRate, sanitizeChat } from "../src/net/chatSanitize.ts";
import { exactFields, FeatureError, featureJson, featureOk, finite, type FeatureReply } from "./socialFeature.ts";

export type ChatScope = "nearby" | "campus";

export interface ChatMessage {
  id: number;
  scope: ChatScope;
  publicId: string;
  name: string;
  text: string;
  at: number;
  x?: number;
  z?: number;
}

export class ChatService {
  private readonly messages: ChatMessage[] = [];
  private readonly rate = new ChatRate();
  private readonly last = new Map<string, { text: string; at: number }>();
  private nextId = 1;
  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  send(user: User, input: { scope: unknown; text: unknown; x?: unknown; z?: unknown }): ChatMessage {
    if (input.scope !== "nearby" && input.scope !== "campus") throw new FeatureError(400, "invalid-scope");
    // FEAT-306.3: nearby and campus chat require McGill eligibility set at sign-in.
    if (user.mcgillEligibility !== "verified") throw new FeatureError(403, "eligibility-required");
    const clean = sanitizeChat(input.text);
    if (!clean.ok) throw new FeatureError(400, `chat-${clean.reason}`);
    const at = this.now();
    if (!this.rate.take(user.publicId, at)) throw new FeatureError(429, "rate-limited");
    const previous = this.last.get(user.publicId);
    if (previous?.text === clean.text.toLocaleLowerCase() && at - previous.at < 15_000) {
      throw new FeatureError(409, "duplicate-message");
    }
    const position = input.scope === "nearby"
      ? {
          x: finite(input.x, -100_000, 100_000, "invalid-coordinates"),
          z: finite(input.z, -100_000, 100_000, "invalid-coordinates"),
        }
      : {};
    const message: ChatMessage = {
      id: this.nextId++,
      scope: input.scope,
      publicId: user.publicId,
      name: user.displayName,
      text: clean.text,
      at,
      ...position,
    };
    this.messages.push(message);
    if (this.messages.length > 500) this.messages.splice(0, this.messages.length - 500);
    this.last.set(user.publicId, { text: clean.text.toLocaleLowerCase(), at });
    return { ...message };
  }

  list(scope: ChatScope, after: number, near?: { x: number; z: number }): ChatMessage[] {
    return this.messages.filter((message) =>
      message.scope === scope && message.id > after &&
      (scope !== "nearby" || !near || Math.hypot(message.x! - near.x, message.z! - near.z) <= 25),
    ).slice(-80).map((message) => ({ ...message }));
  }

  async route(request: IncomingMessage, url: URL, user: User): Promise<FeatureReply> {
    const scope = url.searchParams.get("scope");
    if (scope !== "nearby" && scope !== "campus") throw new FeatureError(400, "invalid-scope");
    if (request.method === "GET" && url.pathname === "/api/chat") {
      const after = Number(url.searchParams.get("after") ?? 0);
      if (!Number.isSafeInteger(after) || after < 0) throw new FeatureError(400, "invalid-query");
      const x = url.searchParams.get("x");
      const z = url.searchParams.get("z");
      const near = x !== null && z !== null
        ? { x: finite(Number(x), -100_000, 100_000, "invalid-query"), z: finite(Number(z), -100_000, 100_000, "invalid-query") }
        : undefined;
      return featureOk({ messages: this.list(scope, after, near) });
    }
    if (request.method === "POST" && url.pathname === "/api/chat") {
      const body = await featureJson(request);
      exactFields(body, ["scope", "text", "x", "z"]);
      if (body.scope !== scope) throw new FeatureError(400, "invalid-scope");
      return featureOk({ message: this.send(user, { scope: body.scope, text: body.text, x: body.x, z: body.z }) }, 201);
    }
    throw new FeatureError(404, "not-found");
  }
}
