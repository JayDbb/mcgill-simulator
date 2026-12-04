/**
 * The "Online: N" pill under the minimap: the number of players connected to the server (the server's
 * count, yourself included). Shown only while joined to a server that reports it; never "Online: 0".
 */

/** The pill text, or null when nothing should be shown (offline, or a server that does not report a count). */
export function onlineLabel(joined: boolean, count: number, template: string): string | null {
  if (!joined || !Number.isInteger(count) || count < 1) return null;
  return template.replace("{n}", String(count));
}

/** Writes the pill only when its text changes, so a frame with no change touches nothing. */
export class OnlinePill {
  private text: string | null | undefined;

  private readonly el: HTMLElement;

  constructor(el: HTMLElement) {
    this.el = el;
  }

  /** Returns true when the DOM was touched. */
  update(label: string | null): boolean {
    if (label === this.text) return false;
    this.text = label;
    this.el.hidden = label === null;
    if (label !== null) {
      const num = this.el.querySelector(".online-text");
      (num ?? this.el).textContent = label;
    }
    return true;
  }
}
