/** FEAT-206: coarse-pointer stick, buttons, drag look and pinch zoom (SPEC §6.3). */
import type { OrbitCamera } from "../camera/orbit.ts";
import type { Action, Input } from "../player/input.ts";
import type { Locale } from "./locale.ts";
import { createTouchDock, type TouchDock } from "./touchDock.ts";

const STICK_RADIUS = 48;

function coarsePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

export class TouchControls {
  readonly root: HTMLElement;
  /** Where every round touch button goes: one grid, see touchDock.ts. */
  readonly dock: HTMLElement;
  private readonly dockLayout: TouchDock;
  private readonly stick: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly swing: HTMLButtonElement;
  private readonly glider: HTMLButtonElement;
  private readonly bell: HTMLButtonElement;
  private readonly input: Input;
  private readonly host: HTMLElement;
  private active = false;
  private stickId: number | null = null;
  private origin = { x: 0, y: 0 };
  private readonly lookPointers = new Map<number, { x: number; y: number }>();
  private pinchStart = 0;
  private lookBound = false;
  private cancelBikeHold: () => void;
  private funButtons = { webSwing: false, glider: false };

  constructor(input: Input, locale: Locale, host: HTMLElement = document.body) {
    this.input = input;
    this.host = host;
    this.root = document.createElement("div");
    this.root.id = "touch-controls";
    this.root.hidden = true;
    this.stick = document.createElement("div");
    this.stick.className = "touch-stick";
    this.knob = document.createElement("div");
    this.knob.className = "touch-stick-knob";
    this.stick.append(this.knob);
    const jump = document.createElement("button");
    jump.type = "button";
    jump.className = "touch-btn touch-jump";
    jump.dataset.dockPrimary = "1";
    locale.setText(jump, "touchJump");
    const bike = document.createElement("button");
    bike.type = "button";
    bike.className = "touch-btn touch-bike";
    bike.dataset.dockPrimary = "1";
    locale.setText(bike, "touchBike");
    locale.setLabel(bike, "touchBikeLabel");
    this.swing = document.createElement("button");
    this.swing.type = "button";
    this.swing.className = "touch-btn touch-swing";
    this.swing.hidden = true;
    locale.setText(this.swing, "touchSwing");
    this.glider = document.createElement("button");
    this.glider.type = "button";
    this.glider.className = "touch-btn touch-glider";
    this.glider.hidden = true;
    locale.setText(this.glider, "touchGlider");
    this.bell = document.createElement("button");
    this.bell.type = "button";
    this.bell.className = "touch-btn touch-bell";
    this.bell.hidden = true;
    locale.setText(this.bell, "touchBell");
    this.bell.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.input.triggerPress("bell");
    });
    this.root.append(this.stick);
    this.host.append(this.root);
    this.dockLayout = createTouchDock(this.root, this.stick);
    this.dock = this.dockLayout.element;
    this.dock.append(bike, jump, this.bell, this.swing, this.glider);

    this.stick.addEventListener("pointerdown", (event) => {
      if (this.stickId !== null) return;
      this.stickId = event.pointerId;
      this.stick.setPointerCapture(event.pointerId);
      const rect = this.stick.getBoundingClientRect();
      this.origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this.moveStick(event.clientX, event.clientY);
    });
    this.stick.addEventListener("pointermove", (event) => {
      if (event.pointerId !== this.stickId) return;
      this.moveStick(event.clientX, event.clientY);
    });
    const endStick = (event: PointerEvent): void => {
      if (event.pointerId !== this.stickId) return;
      this.stickId = null;
      this.knob.style.transform = "translate(-50%, -50%)";
      this.input.setVirtualAxis("forward", 0);
      this.input.setVirtualAxis("back", 0);
      this.input.setVirtualAxis("left", 0);
      this.input.setVirtualAxis("right", 0);
    };
    this.stick.addEventListener("pointerup", endStick);
    this.stick.addEventListener("pointercancel", endStick);

    const hold = (action: "jump", button: HTMLElement): void => {
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.input.setVirtualDown(action, true);
        this.input.triggerPress(action);
      });
      const up = (): void => this.input.setVirtualDown(action, false);
      button.addEventListener("pointerup", up);
      button.addEventListener("pointercancel", up);
      button.addEventListener("pointerleave", up);
    };
    hold("jump", jump);
    const holdFun = (action: Action, button: HTMLElement): void => {
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.input.setVirtualDown(action, true);
        this.input.triggerPress(action);
      });
      const up = (): void => this.input.setVirtualDown(action, false);
      button.addEventListener("pointerup", up);
      button.addEventListener("pointercancel", up);
      button.addEventListener("pointerleave", up);
    };
    holdFun("webSwing", this.swing);
    holdFun("glider", this.glider);
    let callTimer: number | null = null;
    let called = false;
    this.cancelBikeHold = () => {
      if (callTimer !== null) window.clearTimeout(callTimer);
      callTimer = null;
      called = true;
    };
    bike.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      called = false;
      callTimer = window.setTimeout(() => {
        this.input.triggerPress("callBike");
        called = true;
        callTimer = null;
      }, 450);
    });
    const endBike = (): void => {
      if (callTimer !== null) {
        window.clearTimeout(callTimer);
        callTimer = null;
      }
      if (!called) this.input.triggerPress("interact");
    };
    bike.addEventListener("pointerup", endBike);
    bike.addEventListener("pointercancel", endBike);
  }

  /** Show on coarse pointers once Explore has started. */
  start(): void {
    this.active = coarsePointer();
    this.root.hidden = !this.active;
    document.body.classList.toggle("touch-hud", this.active);
    this.dockLayout.layout();
  }

  stop(): void {
    this.active = false;
    this.root.hidden = true;
    document.body.classList.remove("touch-hud");
    this.input.setVirtualAxis("forward", 0);
    this.input.setVirtualAxis("back", 0);
    this.input.setVirtualAxis("left", 0);
    this.input.setVirtualAxis("right", 0);
    this.input.setVirtualDown("jump", false);
    this.input.setVirtualDown("webSwing", false);
    this.input.setVirtualDown("glider", false);
    this.stickId = null;
    this.knob.style.transform = "translate(-50%, -50%)";
    this.cancelBikeHold();
    this.lookPointers.clear();
    this.pinchStart = 0;
  }

  /** The bell button shows only while on the bike. */
  setRiding(riding: boolean): void {
    this.bell.hidden = !riding;
  }

  /** FEAT-401.9: show Web Swing / Glider only when Fun Mode enables those abilities. */
  setFunButtons(flags: { webSwing?: boolean; glider?: boolean }): void {
    this.funButtons = {
      webSwing: flags.webSwing === true,
      glider: flags.glider === true,
    };
    this.swing.hidden = !this.funButtons.webSwing;
    this.glider.hidden = !this.funButtons.glider;
    if (!this.funButtons.webSwing) this.input.setVirtualDown("webSwing", false);
    if (!this.funButtons.glider) this.input.setVirtualDown("glider", false);
  }

  /** FEAT-206.2: one-finger drag looks; two-finger pinch zooms. */
  bindLook(
    canvas: HTMLElement,
    orbit: OrbitCamera,
    sensitivity: () => number,
    canLook: () => boolean,
  ): void {
    if (this.lookBound) return;
    this.lookBound = true;
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (event) => {
      if (!this.active || !canLook() || event.pointerType === "mouse") return;
      if ((event.target as Element | null)?.closest?.("#touch-controls")) return;
      this.lookPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      canvas.setPointerCapture(event.pointerId);
      if (this.lookPointers.size === 2) {
        const pts = [...this.lookPointers.values()];
        this.pinchStart = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      }
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!this.active || !canLook() || !this.lookPointers.has(event.pointerId)) return;
      const prev = this.lookPointers.get(event.pointerId)!;
      const next = { x: event.clientX, y: event.clientY };
      if (this.lookPointers.size === 1) {
        orbit.rotate(next.x - prev.x, next.y - prev.y, sensitivity());
      } else if (this.lookPointers.size >= 2) {
        this.lookPointers.set(event.pointerId, next);
        const pts = [...this.lookPointers.values()];
        const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
        if (this.pinchStart > 0) {
          const delta = this.pinchStart - dist;
          orbit.scroll(delta * 2);
          this.pinchStart = dist;
        }
      }
      this.lookPointers.set(event.pointerId, next);
    });
    const endLook = (event: PointerEvent): void => {
      this.lookPointers.delete(event.pointerId);
      if (this.lookPointers.size < 2) this.pinchStart = 0;
    };
    canvas.addEventListener("pointerup", endLook);
    canvas.addEventListener("pointercancel", endLook);
  }

  private moveStick(clientX: number, clientY: number): void {
    const dx = clientX - this.origin.x;
    const dy = clientY - this.origin.y;
    const len = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(1, len / STICK_RADIUS);
    const nx = (dx / len) * clamped;
    const ny = (dy / len) * clamped;
    this.knob.style.transform = `translate(calc(-50% + ${nx * STICK_RADIUS}px), calc(-50% + ${ny * STICK_RADIUS}px))`;
    this.input.setVirtualAxis("right", Math.max(0, nx));
    this.input.setVirtualAxis("left", Math.max(0, -nx));
    this.input.setVirtualAxis("back", Math.max(0, ny));
    this.input.setVirtualAxis("forward", Math.max(0, -ny));
  }
}
