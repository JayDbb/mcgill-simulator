const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keep Tab cycling inside an open dialog and restore focus on close. */
export class FocusTrap {
  private readonly root: HTMLElement;
  private previous: HTMLElement | null = null;
  private active = false;

  constructor(root: HTMLElement) {
    this.root = root;
    this.root.addEventListener("keydown", (event) => {
      if (!this.active || event.key !== "Tab") return;
      const nodes = this.focusable();
      if (nodes.length === 0) return;
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  activate(): void {
    if (this.active) return;
    this.active = true;
    // Only a keyboard user gets focus back where it was; after a mouse click (or on a select, which eats the game's keys) it goes to the page.
    const active = document.activeElement;
    this.previous = active instanceof HTMLElement && active.matches(":focus-visible") && !(active instanceof HTMLSelectElement) ? active : null;
    this.root.removeAttribute("inert");
    const nodes = this.focusable();
    (nodes[0] ?? this.root).focus();
  }

  deactivate(): void {
    if (!this.active) return;
    this.active = false;
    this.root.setAttribute("inert", "");
    this.previous?.focus();
    this.previous = null;
  }

  private focusable(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => !el.hasAttribute("disabled") && el.offsetParent !== null,
    );
  }
}
