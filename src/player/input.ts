export type Action = "forward" | "back" | "left" | "right" | "sprint" | "jump" | "toggleDebug";

/** Defaults from SPEC.md section 6.1. Remapping is UX work for Phase 1. */
const BINDINGS: Record<Action, readonly string[]> = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  sprint: ["ShiftLeft"],
  jump: ["Space"],
  toggleDebug: ["Backquote"],
};

export class Input {
  private readonly down = new Set<string>();
  private readonly pressHandlers = new Map<Action, () => void>();

  constructor(target: Window) {
    target.addEventListener("keydown", (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest(
        "input, select, textarea, button, a[href], [contenteditable]:not([contenteditable=false])",
      )) return;
      this.down.add(event.code);
      for (const action of Object.keys(BINDINGS) as Action[]) {
        if (!BINDINGS[action].includes(event.code)) continue;
        event.preventDefault();
        if (!event.repeat) this.pressHandlers.get(action)?.();
      }
    });
    target.addEventListener("keyup", (event) => {
      this.down.delete(event.code);
      // macOS sends no keyup for keys released while Command is held.
      if (event.key === "Meta") this.down.clear();
    });
    // A key released while unfocused never sends keyup.
    target.addEventListener("blur", () => this.down.clear());
  }

  onPress(action: Action, handler: () => void): void {
    this.pressHandlers.set(action, handler);
  }

  isDown(action: Action): boolean {
    return BINDINGS[action].some((code) => this.down.has(code));
  }

  axis(positive: Action, negative: Action): number {
    return Number(this.isDown(positive)) - Number(this.isDown(negative));
  }
}
