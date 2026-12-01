/**
 * Everything the game downloads before it can build the campus (SPEC.md 11.3): the manifest and
 * the props file start together, and the world pack follows as soon as the manifest names it.
 * The outer terrain pack is not fetched, because nothing in the game draws it.
 */
import { PROPS_SCHEMA, type PropsFile } from "../render/props/schema.ts";
import { propsProblem } from "../render/props/validate.ts";
import { fetchBytes, LoadError, parseJson, type Fetcher } from "./fetchBytes.ts";
import { SCHEMA_VERSION, type Manifest } from "./schema.ts";

export interface ByteProgress {
  loaded: number;
  /** 0 until every size is known: the pack's depends on how the server sends it. */
  total: number;
}

export interface CampusDownload {
  manifest: Manifest;
  pack: Uint8Array<ArrayBuffer>;
  /** Null when not asked for, or when it failed: the campus stays walkable without props. */
  props: PropsFile | null;
  propsError: Error | null;
}

export interface DownloadOptions {
  base?: string;
  /** The props file and its size in bytes, or null to skip it. */
  props?: { url: string; bytes: number } | null;
  onProgress?: (progress: ByteProgress) => void;
  fetcher?: Fetcher;
}

function checkManifest(url: string, manifest: Manifest): Manifest {
  const pack = manifest?.pack;
  if (!pack || typeof pack.file !== "string" || !(pack.bytes > 0) || !(pack.decodedBytes > 0)) {
    throw new LoadError(`${url} is not a world manifest.`);
  }
  if (manifest.schema !== SCHEMA_VERSION) {
    throw new LoadError(`${url} has schema ${manifest.schema}, but this version needs ${SCHEMA_VERSION}. Reload to get the current version.`);
  }
  return manifest;
}

export async function downloadCampus(options: DownloadOptions = {}): Promise<CampusDownload> {
  const { base = "data/pack/", props = null, onProgress, fetcher } = options;
  const loaded = { pack: 0, props: 0 };
  let packTotal = 0;
  const report = (): void => {
    // Until the pack's size is known there is no honest fraction to show.
    const sum = loaded.pack + loaded.props;
    const total = packTotal ? packTotal + (props?.bytes ?? 0) : 0;
    onProgress?.({ loaded: total ? Math.min(sum, total) : sum, total });
  };

  let propsError: Error | null = null;
  const loadProps = async ({ url, bytes }: { url: string; bytes: number }): Promise<PropsFile | null> => {
    try {
      const body = await fetchBytes(url, (count) => {
        loaded.props = Math.min(count, bytes);
        report();
      }, fetcher);
      const file = parseJson<PropsFile>(url, body);
      if (file.schema !== PROPS_SCHEMA) throw new LoadError(`${url} has unsupported props schema ${file.schema}.`);
      const problem = propsProblem(file);
      if (problem) throw new LoadError(`${url} is damaged: ${problem}.`);
      return file;
    } catch (error) {
      propsError = error instanceof Error ? error : new Error(String(error));
      return null;
    } finally {
      // Nothing more is coming either way, so it no longer holds the bar back.
      loaded.props = bytes;
      report();
    }
  };
  const propsDone = props ? loadProps(props) : Promise.resolve(null);

  const manifestUrl = `${base}manifest.json`;
  const manifest = checkManifest(manifestUrl, parseJson<Manifest>(manifestUrl, await fetchBytes(manifestUrl, undefined, fetcher)));
  const [pack, file] = await Promise.all([
    fetchBytes(base + manifest.pack.file, (count, first) => {
      // A server may send the .gz file with Content-Encoding, and then these are inflated bytes.
      const compressed = first[0] === 0x1f && (first.length < 2 || first[1] === 0x8b);
      packTotal = compressed ? manifest.pack.bytes : manifest.pack.decodedBytes;
      loaded.pack = Math.min(count, packTotal);
      report();
    }, fetcher),
    propsDone,
  ]);
  return { manifest, pack, props: file, propsError };
}
