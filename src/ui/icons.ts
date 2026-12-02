/** Thin outline SVG icons for the Montréal Collegiate HUD (one stroke weight). */
const NS = "http://www.w3.org/2000/svg";

function svg(parts: Array<{ tag: "path" | "circle"; attrs: Record<string, string> }>, viewBox = "0 0 24 24"): SVGSVGElement {
  const root = document.createElementNS(NS, "svg");
  root.setAttribute("viewBox", viewBox);
  root.setAttribute("aria-hidden", "true");
  root.setAttribute("focusable", "false");
  for (const part of parts) {
    const el = document.createElementNS(NS, part.tag);
    for (const [key, value] of Object.entries(part.attrs)) el.setAttribute(key, value);
    root.append(el);
  }
  return root;
}

export const icons = {
  flag: () =>
    svg([
      { tag: "path", attrs: { d: "M5 21V4" } },
      { tag: "path", attrs: { d: "M5 4h12l-2 4 2 4H5" } },
    ]),
  map: () =>
    svg([
      { tag: "path", attrs: { d: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z" } },
      { tag: "path", attrs: { d: "M9 3v15" } },
      { tag: "path", attrs: { d: "M15 6v15" } },
    ]),
  book: () =>
    svg([
      { tag: "path", attrs: { d: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20" } },
      { tag: "path", attrs: { d: "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" } },
    ]),
  settings: () =>
    svg([
      {
        tag: "path",
        attrs: {
          d: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z",
        },
      },
      { tag: "circle", attrs: { cx: "12", cy: "12", r: "3" } },
    ]),
  chat: () =>
    svg([
      { tag: "path", attrs: { d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" } },
    ]),
  controls: () =>
    svg([
      { tag: "path", attrs: { d: "M4 8h4v4H4z" } },
      { tag: "path", attrs: { d: "M10 8h4v4h-4z" } },
      { tag: "path", attrs: { d: "M16 8h4v4h-4z" } },
      { tag: "path", attrs: { d: "M7 14h4v4H7z" } },
      { tag: "path", attrs: { d: "M13 14h4v4h-4z" } },
    ]),
};

export function decorateIconButton(button: HTMLButtonElement, icon: keyof typeof icons, badge?: string): void {
  button.classList.add("icon-btn");
  const label = button.getAttribute("aria-label") || button.textContent?.trim() || "";
  button.replaceChildren(icons[icon]());
  if (badge) {
    const mark = document.createElement("span");
    mark.className = "icon-btn-badge";
    mark.textContent = badge;
    button.append(mark);
  }
  if (label) {
    button.setAttribute("aria-label", label);
    button.title = label;
  }
}
