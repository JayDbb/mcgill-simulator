/** Downloads with byte progress and errors that say which file failed and why. */
export class LoadError extends Error {}

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error));

async function get(url: string, fetcher: Fetcher): Promise<Response> {
  let response: Response;
  try {
    response = await fetcher(url, { cache: "no-cache" });
  } catch (error) {
    throw new LoadError(`Could not download ${url}: the network request failed (${reason(error)}). Check the connection and reload.`);
  }
  if (!response.ok) throw new LoadError(`Could not load ${url} (HTTP ${response.status}). Reload to try again.`);
  return response;
}

/**
 * Reads the whole body, calling `onChunk` with the bytes received so far and the first chunk.
 * These are the bytes the page gets: a server's own transfer compression is already undone.
 */
export async function fetchBytes(
  url: string, onChunk?: (loaded: number, first: Uint8Array) => void, fetcher: Fetcher = (u, init) => fetch(u, init),
): Promise<Uint8Array<ArrayBuffer>> {
  const response = await get(url, fetcher);
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  const take = (chunk: Uint8Array): void => {
    if (!chunk.length) return;
    chunks.push(chunk);
    loaded += chunk.length;
    onChunk?.(loaded, chunks[0]!);
  };
  try {
    if (response.body) {
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        take(value);
      }
    } else {
      take(new Uint8Array(await response.arrayBuffer()));
    }
  } catch (error) {
    throw new LoadError(`The download of ${url} was interrupted after ${loaded} bytes (${reason(error)}). Reload to try again.`);
  }
  const out = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export function parseJson<T>(url: string, bytes: Uint8Array): T {
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    // A missing file behind a single-page fallback comes back as HTML with status 200.
    throw new LoadError(`${url} is not valid JSON. The file may be missing or damaged.`);
  }
}
