export type Action = "forward" | "back" | "left" | "right" | "sprint" | "jump";

/** Defaults from SPEC.md section 6.1. Remapping is UX work for Phase 1. */
const BINDINGS: Record<Action, readonly string[]> = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  sprint: ["ShiftLeft"],
  jump: ["Space"],
};

export class Input {
  private readonly down = new Set<string>();

  constructor(target: Window) {
    target.addEventListener("keydown", (event) => {
      if (Object.values(BINDINGS).some((codes) => codes.includes(event.code))) event.preventDefault();
      this.down.add(event.code);
    });
    target.addEventListener("keyup", (event) => {
      this.down.delete(event.code);
      // macOS sends no keyup for keys released while Command is held.
      if (event.key === "Meta") this.down.clear();
    });
    // A key released while unfocused never sends keyup.
    target.addEventListener("blur", () => this.down.clear());
  }

  isDown(action: Action): boolean {
    return BINDINGS[action].some((code) => this.down.has(code));
  }

  axis(positive: Action, negative: Action): number {
    return Number(this.isDown(positive)) - Number(this.isDown(negative));
  }
}
