/** FEAT-206.1: coarse-pointer stick, jump and bike buttons (SPEC §6.3 light exploration). */
import type { Input } from "../player/input.ts";

const STICK_RADIUS = 48;

function coarsePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

export class TouchControls {
  readonly root: HTMLElement;
  private readonly stick: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly input: Input;
  private readonly host: HTMLElement;
  private active = false;
  private stickId: number | null = null;
  private origin = { x: 0, y: 0 };

  constructor(input: Input, host: HTMLElement = document.body) {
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
    jump.textContent = "Jump";
    jump.setAttribute("aria-label", "Jump");
    const bike = document.createElement("button");
    bike.type = "button";
    bike.className = "touch-btn touch-bike";
    bike.textContent = "Bike";
    bike.setAttribute("aria-label", "Ride or call bike");
    this.root.append(this.stick, jump, bike);
    this.host.append(this.root);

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
    let callTimer: number | null = null;
    let called = false;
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
