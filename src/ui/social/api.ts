/** HTTP client for the local social server. The session token travels only in the Authorization header. */
const TIMEOUT_MS = 8000;

/** `AbortSignal.timeout` is missing before Safari 16. */
function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === "function") return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

export class SocialError extends Error {
  /** A server error code, "unreachable" or "bad-response". Never holds request data. */
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export interface RequestInitLite {
  token?: string;
  body?: unknown;
}

export type SocialRequest = (method: string, path: string, init?: RequestInitLite) => Promise<Record<string, unknown>>;

export function createRequest(origin: string, fetcher: typeof fetch = (input, init) => fetch(input, init)): SocialRequest {
  return async (method, path, init = {}) => {
    let response: Response;
    try {
      response = await fetcher(origin + path, {
        method,
        headers: {
          ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        credentials: "omit",
        // A redirect could carry a request off this computer.
        redirect: "error",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        signal: timeoutSignal(TIMEOUT_MS),
      });
    } catch {
      // The browser gives no reason, and also fails this way when the server does not allow this page's origin.
      throw new SocialError("unreachable");
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new SocialError("bad-response");
    }
    if (typeof body !== "object" || body === null) throw new SocialError("bad-response");
    if (!response.ok) {
      const code = (body as { error?: unknown }).error;
      throw new SocialError(typeof code === "string" ? code : "bad-response");
    }
    return body as Record<string, unknown>;
  };
}
