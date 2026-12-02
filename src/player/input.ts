export type Action =
  | "forward"
  | "back"
  | "left"
  | "right"
  | "sprint"
  | "jump"
  | "toggleDebug"
  | "toggleMap"
  | "interact"
  | "bike"
  | "bell"
  | "dash"
  | "cycleView"
  | "swapShoulder"
  | "camera"
  | "webSwing"
  | "chargeJump"
  | "releaseLedge"
  | "glider"
  | "roll"
  | "sled"
  | "snowball"
  | "findPlace"
  | "clearWaypoint"
  | "campusPassport"
  | "shareHere"
  | "whereIs"
  | "photo"
  | "emoteWave"
  | "emoteCheer"
  | "emoteSit"
  | "snowAngel"
  | "menu"
  | "fly"
  | "tennis"
  | "ski"
  | "toggleHud";

export const ACTIONS: readonly Action[] = [
  "forward", "back", "left", "right", "sprint", "jump", "toggleDebug", "toggleMap", "interact", "bike", "bell", "dash",
  "cycleView", "swapShoulder", "camera",
  "webSwing", "chargeJump", "releaseLedge", "glider", "roll",
  "sled", "snowball", "findPlace", "clearWaypoint", "campusPassport", "shareHere", "whereIs",
  "photo", "emoteWave", "emoteCheer", "emoteSit", "snowAngel", "menu", "fly", "tennis", "ski", "toggleHud",
] as const;

/** Actions added after players may already have saved keys. */
const LATER_ACTIONS: readonly Action[] = [
  "interact", "bike", "camera",
  "sled", "snowball", "findPlace", "clearWaypoint", "campusPassport", "shareHere", "whereIs",
  "photo", "emoteWave", "emoteCheer", "emoteSit", "snowAngel", "menu", "fly", "tennis", "ski", "toggleHud",
];

/** Defaults from SPEC.md section 6.1. */
export const DEFAULT_BINDINGS: Readonly<Record<Action, readonly string[]>> = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  sprint: ["ShiftLeft"],
  jump: ["Space"],
  toggleDebug: ["Backquote"],
  toggleMap: ["KeyM"],
  /** F: the context action (sled, ski, tennis, snowman, ...), in the registry's contextPriority order. */
  interact: ["KeyF"],
  /** E: calls the bike when none is near, rides it when near, gets off when riding. B stays as a hidden alternate. */
  bike: ["KeyE", "KeyB"],
  bell: ["KeyG"],
  dash: ["KeyH"],
  /** No default key (V does it in a press cycle); bindable in Settings, and a customised old key is kept. */
  cycleView: [],
  swapShoulder: ["KeyQ"],
  /** V: first person, then each third-person view distance, then first person again. */
  camera: ["KeyV"],
  webSwing: ["KeyR"],
  chargeJump: ["KeyC"],
  releaseLedge: ["KeyC"],
  glider: ["KeyX"],
  roll: ["ControlLeft"],
  sled: ["KeyL"],
  /** The left mouse button throws; J is the only key (hidden from the bar). C belongs to Fun Mode's charge jump and ledge release. */
  snowball: ["KeyJ"],
  findPlace: ["KeyP"],
  clearWaypoint: ["KeyO"],
  campusPassport: ["KeyK"],
  shareHere: ["KeyU"],
  whereIs: ["KeyI"],
  photo: ["KeyY"],
  emoteWave: ["Digit1"],
  emoteCheer: ["Digit2"],
  emoteSit: ["Digit3"],
  snowAngel: ["Digit4"],
  menu: ["KeyZ"],
  /** X first; 5 stays as the alternate. X is split with the Fun Mode glider (see CONTEXT_SPLIT_OVERLAPS). */
  fly: ["KeyX", "Digit5"],
  /**
   * The racket: hold to wind up, let go to swing. Starting tennis is the context action (F) or the menu (Z).
   * Not Enter (it opens the campus chat) and not Space (it jumps).
   */
  tennis: ["Digit7"],
  /** Skis on and off at a ski spot (FEAT-222). Free: Tab, 8 and 9. */
  ski: ["Digit6"],
  /** Hide the play HUD for screenshots / cinematic walking (credits stay). */
  toggleHud: ["Backslash"],
};

/**
 * Default-key pairs [action, winner] that share a key on purpose and are split by context: when Fun Mode makes the
 * winner apply (glider in the air, charge jump on the ground, ledge release on a hang), the key does the winner's
 * job and `action` does not fire (Input.suppress, wired in main.ts). The action keeps its alternate key.
 */
export const CONTEXT_SPLIT_OVERLAPS: ReadonlyArray<readonly [Action, Action]> = [
  ["fly", "glider"],
];

/**
 * Action pairs that may share a key (SPEC §6.1 intentional overlaps).
 * Wall run reuses sprint; charge jump and ledge release share C.
 */
export const ALLOWED_OVERLAPS: ReadonlyArray<readonly [Action, Action]> = [
  ["chargeJump", "releaseLedge"],
  ...CONTEXT_SPLIT_OVERLAPS,
];

/**
 * Keys that raw listeners outside this table own: Enter (campus chat), Slash (nearby chat), N (notes), T (tag).
 * No action may be bound to them, so a remap can never collide with those listeners.
 */
export const RESERVED_KEYS: readonly string[] = ["Enter", "Slash", "KeyN", "KeyT"];

/** Single-key values that older versions saved as the default; only these move to the new defaults. */
const OLD_DEFAULTS: Partial<Record<Action, string>> = { fly: "Digit5", snowball: "KeyJ" };

const STORAGE_KEY = "mcgill.bindings.v1";
/** Saved maps carry this number; older ones (none) hold the pre-v2 defaults: interact E, callBike B, cycleView F, firstPerson V. */
export const BINDINGS_VERSION = 2;
const VERSION_FIELD = "__version";

const same = (value: unknown, codes: readonly string[]): boolean =>
  Array.isArray(value) && value.length === codes.length && codes.every((code, i) => value[i] === code);

/**
 * Brings a saved map from before BINDINGS_VERSION 2 to the new action set: only actions still at their OLD default
 * move to the new default (they are dropped, so the default applies); a customised key is kept, including the old
 * firstPerson key (now camera) and callBike key (now a second key of bike).
 */
export function migrateSavedBindings(saved: Record<string, unknown>): Record<string, unknown> {
  if (saved[VERSION_FIELD] === BINDINGS_VERSION) return saved;
  const out: Record<string, unknown> = { ...saved };
  delete out.firstPerson;
  delete out.callBike;
  if (same(saved.interact, ["KeyE"])) delete out.interact;
  if (same(saved.cycleView, ["KeyF"])) delete out.cycleView;
  if (Array.isArray(saved.firstPerson) && !same(saved.firstPerson, ["KeyV"])) out.camera = saved.firstPerson;
  if (Array.isArray(saved.callBike) && !same(saved.callBike, ["KeyB"])) {
    const extra = saved.callBike.filter((code): code is string => typeof code === "string" && code !== "KeyE");
    if (extra.length > 0) out.bike = ["KeyE", extra[0]!];
  }
  return out;
}

export type BindingMap = Record<Action, string[]>;

function cloneDefaults(): BindingMap {
  const out = {} as BindingMap;
  for (const action of ACTIONS) out[action] = [...DEFAULT_BINDINGS[action]];
  return out;
}

function overlapAllowed(a: Action, b: Action): boolean {
  if (a === b) return true;
  return ALLOWED_OVERLAPS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

function loadBindings(): BindingMap {
  const defaults = cloneDefaults();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = migrateSavedBindings(JSON.parse(raw) as Record<string, unknown>) as Partial<Record<Action, unknown>>;
    const stored: Action[] = [];
    for (const action of ACTIONS) {
      const value = parsed[action];
      if (!Array.isArray(value)) continue;
      // The old defaults (fly on 5, snowball on J) were saved with the whole map: that is "unset", so the new defaults apply.
      if (OLD_DEFAULTS[action] && value.length === 1 && value[0] === OLD_DEFAULTS[action]) continue;
      // The snowball briefly defaulted to C then J; C now belongs to Fun Mode, so that saved default is "unset" too.
      if (action === "snowball" && value.length === 2 && value[0] === "KeyC" && value[1] === "KeyJ") continue;
      const codes = value.filter((code): code is string => typeof code === "string" && code.length > 0 && !RESERVED_KEYS.includes(code));
      if (codes.length === 0) continue;
      defaults[action] = codes.slice(0, 2);
      stored.push(action);
    }
    // A later action must not take a key the player has given to another one.
    for (const action of LATER_ACTIONS) {
      if (stored.includes(action)) continue;
      defaults[action] = defaults[action].filter((code) => !stored.some((other) => defaults[other].includes(code) && !overlapAllowed(action, other)));
    }
  } catch {
    // Offline / private mode: keep defaults in memory.
  }
  return defaults;
}

function saveBindings(bindings: BindingMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...bindings, [VERSION_FIELD]: BINDINGS_VERSION }));
  } catch {
    // Remaps still apply for the session.
  }
}

export class Input {
  private readonly down = new Set<string>();
  private readonly pressHandlers = new Map<Action, () => void>();
  /** Extra listeners that never replace an action's own press handler (skiing's pole taps). */
  private readonly tapListeners = new Map<Action, Array<() => void>>();
  private readonly releaseListeners = new Map<Action, Array<() => void>>();
  private readonly virtualDown = new Set<Action>();
  private readonly virtualAxis = new Map<Action, number>();
  private bindings: BindingMap;
  /** Context precedence: `action` does not fire (or count as held) on a key bound to `winner` while `applies()`. */
  private readonly suppressors: Array<{ action: Action; winner: Action; applies: () => boolean }> = [];

  constructor(target: Window, initial?: BindingMap) {
    this.bindings = initial ? structuredClone(initial) : loadBindings();
    target.addEventListener("keydown", (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const eventTarget = event.target;
      // Typing fields only. Buttons and links keep focus after Enter Campus / HUD clicks;
      // ignoring them left ArrowLeft (and other binds) unable to strafe (UX-203).
      if (
        typeof HTMLElement !== "undefined" &&
        eventTarget instanceof HTMLElement &&
        eventTarget.closest(
          "input, select, textarea, [contenteditable]:not([contenteditable=false])",
        )
      ) return;
      this.down.add(event.code);
      for (const action of ACTIONS) {
        if (!this.bindings[action].includes(event.code)) continue;
        if (this.suppressed(action, event.code)) continue;
        event.preventDefault();
        if (!event.repeat) this.firePress(action);
      }
    });
    target.addEventListener("keyup", (event) => {
      const wasDown = this.down.delete(event.code);
      if (wasDown) {
        for (const action of ACTIONS) {
          if (this.bindings[action].includes(event.code)) for (const listener of this.releaseListeners.get(action) ?? []) listener();
        }
      }
      // macOS sends no keyup for keys released while Command is held.
      if (event.key === "Meta") this.down.clear();
    });
    // A key released while unfocused never sends keyup.
    target.addEventListener("blur", () => this.down.clear());
  }

  /** `action` yields to `winner` on a shared key while `applies()`; its other keys and the touch buttons still work. */
  suppress(action: Action, winner: Action, applies: () => boolean): void {
    this.suppressors.push({ action, winner, applies });
  }

  private suppressed(action: Action, code: string): boolean {
    return this.suppressors.some((s) => s.action === action && this.bindings[s.winner].includes(code) && s.applies());
  }

  onPress(action: Action, handler: () => void): void {
    this.pressHandlers.set(action, handler);
  }

  /** Also listens for the action's key press, beside whatever `onPress` set; it never replaces it. */
  onTap(action: Action, handler: () => void): void {
    const list = this.tapListeners.get(action) ?? [];
    list.push(handler);
    this.tapListeners.set(action, list);
  }

  /** Called when a key of the action is let go (not for the touch buttons, which set `setVirtualDown`). */
  onRelease(action: Action, handler: () => void): void {
    const list = this.releaseListeners.get(action) ?? [];
    list.push(handler);
    this.releaseListeners.set(action, list);
  }

  private firePress(action: Action): void {
    this.pressHandlers.get(action)?.();
    for (const listener of this.tapListeners.get(action) ?? []) listener();
  }

  clearHeld(): void {
    this.down.clear();
    this.virtualDown.clear();
    this.virtualAxis.clear();
  }

  /** Fire a bound press handler (touch HUD). */
  triggerPress(action: Action): void {
    this.firePress(action);
  }

  /** Hold an action from the touch HUD (0/1). */
  setVirtualDown(action: Action, down: boolean): void {
    if (down) this.virtualDown.add(action);
    else this.virtualDown.delete(action);
  }

  /** Analog stick contribution in 0..1 for a move action. */
  setVirtualAxis(action: Action, value: number): void {
    if (value <= 0) this.virtualAxis.delete(action);
    else this.virtualAxis.set(action, Math.min(1, value));
  }

  isDown(action: Action): boolean {
    if (this.virtualDown.has(action)) return true;
    return this.isKeyDown(action);
  }

  private strength(action: Action): number {
    return Math.max(this.virtualAxis.get(action) ?? 0, Number(this.isKeyDown(action)), Number(this.virtualDown.has(action)));
  }

  private isKeyDown(action: Action): boolean {
    return this.bindings[action].some((code) => this.down.has(code) && !this.suppressed(action, code));
  }

  axis(positive: Action, negative: Action): number {
    return this.strength(positive) - this.strength(negative);
  }

  getBindings(): Readonly<Record<Action, readonly string[]>> {
    const out = {} as Record<Action, readonly string[]>;
    for (const action of ACTIONS) out[action] = [...this.bindings[action]];
    return out;
  }

  /** Replace the key at `slot` (0 or 1). Fails on a bad slot or empty code; `displaced` names actions that lost the key to this one. */
  setBinding(action: Action, slot: number, code: string): { ok: true; displaced?: Action[] } | { ok: false; reason: string } {
    if (slot < 0 || slot > 1) return { ok: false, reason: "slot" };
    if (!code) return { ok: false, reason: "empty" };
    if (RESERVED_KEYS.includes(code)) return { ok: false, reason: "reserved" };

    const displaced: Action[] = [];
    for (const other of ACTIONS) {
      if (overlapAllowed(action, other)) continue;
      const index = this.bindings[other].indexOf(code);
      if (index < 0) continue;
      this.bindings[other].splice(index, 1);
      if (other !== action) displaced.push(other);
    }

    const next = [...this.bindings[action]];
    while (next.length <= slot) next.push("");
    next[slot] = code;
    // Drop duplicate / empty slots on the same action.
    this.bindings[action] = next.filter((value, index) => value && next.indexOf(value) === index);
    saveBindings(this.bindings);
    return displaced.length > 0 ? { ok: true, displaced } : { ok: true };
  }

  /** Restore SPEC defaults and clear persistence. */
  resetBindings(): void {
    this.bindings = cloneDefaults();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // In-memory defaults still apply.
    }
    saveBindings(this.bindings);
  }
}
