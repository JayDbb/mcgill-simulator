/** Checks the shape of a downloaded props file, so that a bad one cannot stop the game from starting. */
import { PROP_TYPES, TREE_KINDS, type PropsFile } from "./schema.ts";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const finite = (...values: unknown[]): boolean => values.every((value) => Number.isFinite(value));

const isRow = (row: unknown): boolean => Array.isArray(row) && row.length === 6 && finite(...(row as unknown[]));

const isEntry = (entry: unknown): boolean => isRecord(entry) && typeof entry.fr === "string" &&
  (entry.en === null || typeof entry.en === "string") && finite(entry.x, entry.z);

const isSign = (sign: unknown): boolean => isRecord(sign) && finite(sign.x, sign.z, sign.heading) &&
  Array.isArray(sign.entries) && sign.entries.length > 0 && sign.entries.every(isEntry);

/** What is wrong with the file's contents, or null. The schema number is checked by the caller. */
export function propsProblem(file: PropsFile): string | null {
  const { props, signs } = file as { props: unknown; signs: unknown };
  if (!isRecord(props)) return "props is missing";
  for (const type of PROP_TYPES) {
    const rows = props[type];
    if (!Array.isArray(rows)) return `props.${type} is not a list`;
    if (!rows.every(isRow)) return `props.${type} has a bad row`;
  }
  // Each tree row names its kind by index.
  if (!(props.tree as number[][]).every((row) => TREE_KINDS[row[3]!] !== undefined)) return "props.tree has an unknown kind";
  if (!Array.isArray(signs)) return "signs is not a list";
  return signs.every(isSign) ? null : "signs has a bad sign";
}
