/** Simple archival line drawings for passport stamps (original geometry, not study copies). */

export type StampMotif = "hall" | "gate" | "dome" | "tree" | "building";

/** Pick a motif from the place name / kind without inventing historical claims. */
export function stampMotif(name: string, kind: "building" | "area", hero: boolean): StampMotif {
  const folded = name.toLowerCase();
  if (kind === "area") return "tree";
  if (/gate|portail|roddick/.test(folded)) return "gate";
  if (/museum|musée|dome/.test(folded) || /^arts\b/.test(folded)) return "dome";
  if (hero || /hall|library|bibliothèque/.test(folded)) return "hall";
  return "building";
}

/** Inline SVG for a round stamp face. */
export function stampSvg(motif: StampMotif, visited: boolean): string {
  const ink = visited ? "#821e32" : "rgb(48 56 62 / 45%)";
  const common = `fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"`;
  const body =
    motif === "tree"
      ? `<path ${common} d="M16 26v-6"/><path ${common} d="M16 8l-6 8h4l-5 6h14l-5-6h4z"/>`
      : motif === "gate"
        ? `<path ${common} d="M7 26V12h18v14"/><path ${common} d="M7 12c0-6 4.5-9 9-9s9 3 9 9"/><path ${common} d="M16 12v14"/>`
        : motif === "dome"
          ? `<path ${common} d="M6 26V16h20v10"/><path ${common} d="M8 16c0-7 3.5-11 8-11s8 4 8 11"/><circle ${common} cx="16" cy="7" r="1.4"/>`
          : motif === "hall"
            ? `<path ${common} d="M5 26V14l11-8 11 8v12"/><path ${common} d="M12 26v-8h8v8"/><path ${common} d="M9 14h14"/>`
            : `<path ${common} d="M7 26V13l9-7 9 7v13"/><path ${common} d="M13 26v-7h6v7"/>`;
  return `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${body}</svg>`;
}
