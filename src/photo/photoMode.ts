/**
 * Photo mode: the player is frozen, the HUD is hidden and the camera moves freely (within
 * photoCamera.ts's limits) while a small dialog offers the time of day, the weather and Save.
 * main.ts only asks `isOpen()` (it counts as an open panel), asks `view()` for the camera, and calls
 * `afterRender()` once a frame so that a photo is taken from the frame on screen.
 *
 * Keys: the bound photo key (I) enters and leaves; arrows or A D W S orbit, Q E height, + - distance,
 * Enter saves, Escape always leaves. Mouse and touch: drag to orbit, wheel or pinch to move closer.
 */
import { EXPLORE, type OrbitCamera } from "../camera/orbit.ts";
import type { Input } from "../player/input.ts";
import { FocusTrap } from "../ui/focusTrap.ts";
import type { Locale, Message } from "../ui/locale.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import { composePhoto, creditLine, downloadBlob, photoFileName, toPng } from "./capture.ts";
import { PHOTO, PhotoCamera } from "./photoCamera.ts";
import "./photo.css";

export interface PhotoHost {
  input: Input;
  locale: Locale;
  canvas: HTMLCanvasElement;
  collision: WorldCollision;
  /** The game camera, whose view photo mode starts from. */
  orbit: Pick<OrbitCamera, "yaw" | "pitch" | "zoom">;
  /** Playing, with no panel open. */
  canOpen(): boolean;
  preferences(): { time: string; weather: string };
  /** Changes the time or the weather as the HUD's own controls do. */
  setPreference(name: "time" | "weather", value: string): void;
  setAvatarHidden(hidden: boolean): void;
}

export interface PhotoMode {
  readonly active: boolean;
  isOpen(): boolean;
  open(): void;
  close(): void;
  toggle(): void;
  save(): void;
  /** The camera, or null when photo mode is off. */
  view(feet: Vec3, aspect: number): { eye: Vec3; target: Vec3 } | null;
  fov(aspect: number): number;
  /** Call right after each frame is drawn: a requested photo is taken from it. */
  afterRender(): void;
  /** The dialog, for tests. */
  readonly root: HTMLElement;
}

const TURN_RATE = 1.4;
const TILT_RATE = 1;
const HEIGHT_RATE = 3;
const ZOOM_RATE = 1.2;
const DRAG = 0.006;
const TIMES = [["day", "timeDay"], ["dusk", "timeDusk"], ["night", "timeNight"]] as const;
const WEATHERS = [["clear", "weatherClear"], ["overcast", "weatherOvercast"], ["rain", "weatherRain"], ["snow", "weatherSnow"]] as const;
const FORM = "INPUT, SELECT, TEXTAREA";

const TWO_PI = Math.PI * 2;
const degrees = (radians: number): number => (radians * 180) / Math.PI;
const wrapped = (yaw: number): number => ((yaw % TWO_PI) + TWO_PI) % TWO_PI;
/** The slider's 0..100 for a zoom, on a log scale so each step is the same change of distance. */
const sliderOf = (zoom: number): number => (100 * Math.log(zoom / PHOTO.minZoom)) / Math.log(PHOTO.maxZoom / PHOTO.minZoom);
const zoomOf = (slider: number): number => PHOTO.minZoom * (PHOTO.maxZoom / PHOTO.minZoom) ** (slider / 100);
const metres = (value: number): string => `${value.toFixed(1)} m`;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", id = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (id) element.id = id;
  return element;
}

export function createPhotoMode(host: PhotoHost): PhotoMode {
  const { locale, input, canvas } = host;
  const camera = new PhotoCamera();
  let open = false;
  let wanted = false;
  let frame = 0;
  let lastTick = 0;
  const held = new Set<string>();
  /** Keys let go before a frame could use them still move the camera once. */
  const tapped = new Set<string>();
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;

  // The dialog.
  const root = make("section", "photo-panel", "photo");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "false");
  root.setAttribute("aria-labelledby", "photo-heading");
  root.setAttribute("aria-describedby", "photo-keys");
  root.tabIndex = -1;
  root.hidden = true;
  root.setAttribute("inert", "");
  const heading = make("h2", "", "photo-heading");
  locale.setText(heading, "photoTitle");
  const keys = make("p", "photo-keys", "photo-keys");
  locale.setText(keys, "photoKeys");
  const header = make("header", "photo-header");
  header.append(heading, keys);

  const button = (id: string, message: Message, primary: boolean, press: () => void): HTMLButtonElement => {
    const control = make("button", primary ? "photo-button photo-primary" : "photo-button", id);
    control.type = "button";
    locale.setText(control, message);
    control.addEventListener("click", press);
    return control;
  };
  const actions = make("div", "photo-actions");
  actions.append(
    button("photo-save", "photoSave", true, () => save()),
    button("photo-close", "photoClose", false, () => close()),
  );

  const more = make("details", "photo-more");
  const summary = make("summary");
  locale.setText(summary, "photoScene");
  const fields = make("div", "photo-fields");
  more.append(summary, fields);
  const field = (id: string, message: Message, control: HTMLElement): void => {
    const label = make("label");
    label.htmlFor = id;
    const text = make("span");
    locale.setText(text, message);
    label.append(text, control);
    fields.append(label);
  };
  const slider = (id: string, message: Message, min: number, max: number, step: number, set: (value: number) => void): HTMLInputElement => {
    const control = make("input", "", id);
    control.type = "range";
    control.min = String(min);
    control.max = String(max);
    control.step = String(step);
    control.addEventListener("input", () => {
      set(Number(control.value));
      sync();
    });
    field(id, message, control);
    return control;
  };
  const turn = slider("photo-turn", "photoTurn", 0, 359, 1, (value) => camera.setYaw((value * Math.PI) / 180));
  const tilt = slider("photo-tilt", "photoTilt", Math.ceil(degrees(PHOTO.minPitch)), Math.floor(degrees(PHOTO.maxPitch)), 1,
    (value) => camera.setPitch((value * Math.PI) / 180));
  const height = slider("photo-height", "photoHeight", PHOTO.minHeight, PHOTO.maxHeight, 0.1, (value) => camera.setHeight(value));
  const distance = slider("photo-distance", "photoDistance", 0, 100, 1, (value) => camera.setZoom(zoomOf(value)));
  const choose = (id: string, message: Message, options: readonly (readonly [string, Message])[], name: "time" | "weather"): HTMLSelectElement => {
    const control = make("select", "", id);
    for (const [value, label] of options) {
      const option = make("option");
      option.value = value;
      locale.setText(option, label);
      control.append(option);
    }
    control.addEventListener("change", () => host.setPreference(name, control.value));
    field(id, message, control);
    return control;
  };
  const time = choose("photo-time", "hudTime", TIMES, "time");
  const weather = choose("photo-weather", "hudWeather", WEATHERS, "weather");
  const avatar = make("input", "", "photo-avatar");
  avatar.type = "checkbox";
  avatar.addEventListener("change", () => host.setAvatarHidden(avatar.checked));
  const avatarLabel = make("label", "photo-check");
  avatarLabel.htmlFor = "photo-avatar";
  const avatarText = make("span");
  locale.setText(avatarText, "photoAvatar");
  avatarLabel.append(avatar, avatarText);
  fields.append(avatarLabel);

  const status = make("p", "photo-status", "photo-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  root.append(header, actions, more, status);
  document.body.append(root);
  const trap = new FocusTrap(root);

  const describe = (control: HTMLInputElement, text: string): void => control.setAttribute("aria-valuetext", text);
  /** Puts the controls where the camera is, leaving the one being used alone. */
  function sync(): void {
    const set = (control: HTMLInputElement, value: number): void => {
      if (document.activeElement !== control) control.value = String(value);
    };
    set(turn, Math.round(degrees(wrapped(camera.yaw))));
    set(tilt, Math.round(degrees(camera.pitch)));
    set(height, Math.round(camera.height * 10) / 10);
    set(distance, Math.round(sliderOf(camera.zoom)));
    describe(turn, `${turn.value}°`);
    describe(tilt, `${tilt.value}°`);
    describe(height, `${Number(height.value) > 0 ? "+" : ""}${metres(Number(height.value))}`);
    describe(distance, metres(EXPLORE.distance * camera.zoom));
    const prefs = host.preferences();
    if (document.activeElement !== time) time.value = prefs.time;
    if (document.activeElement !== weather) weather.value = prefs.weather;
  }

  function tick(now: number): void {
    if (!open) return;
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
    lastTick = now;
    const down = (...codes: string[]): number => codes.reduce((sum, code) => sum + Number(held.has(code) || tapped.has(code)), 0) > 0 ? 1 : 0;
    // A key that was let go before this frame still counts for one frame.
    const yaw = down("ArrowRight", "KeyD") - down("ArrowLeft", "KeyA");
    const pitch = down("ArrowUp", "KeyW") - down("ArrowDown", "KeyS");
    const lift = down("KeyE") - down("KeyQ");
    const closer = down("Equal", "NumpadAdd", "PageUp") - down("Minus", "NumpadSubtract", "PageDown");
    // A tap on its own is too short to see: give it a small step.
    const step = (axis: number, codes: string[]): number =>
      axis !== 0 && codes.every((code) => !held.has(code)) ? 0.06 : dt;
    if (yaw) camera.turn(yaw * TURN_RATE * step(yaw, ["ArrowRight", "KeyD", "ArrowLeft", "KeyA"]), 0);
    if (pitch) camera.turn(0, pitch * TILT_RATE * step(pitch, ["ArrowUp", "KeyW", "ArrowDown", "KeyS"]));
    if (lift) camera.setHeight(camera.height + lift * HEIGHT_RATE * step(lift, ["KeyE", "KeyQ"]));
    if (closer) camera.zoomBy(Math.exp(-closer * ZOOM_RATE * step(closer, ["Equal", "NumpadAdd", "PageUp", "Minus", "NumpadSubtract", "PageDown"])));
    tapped.clear();
    sync();
  }

  function setStatus(message: Message, detail = ""): void {
    locale.setText(status, message, detail);
  }

  function openMode(): void {
    if (open || !host.canOpen()) return;
    if (document.pointerLockElement) document.exitPointerLock();
    camera.start(host.orbit);
    input.clearHeld();
    open = true;
    document.body.classList.add("photo-mode");
    root.hidden = false;
    if (window.matchMedia("(min-width: 700px) and (min-height: 560px)").matches) more.open = true;
    avatar.checked = false;
    status.textContent = "";
    status.removeAttribute("data-text");
    trap.activate();
    // Focus the dialog itself, so the arrow keys steer the camera instead of a control.
    root.focus();
    sync();
    lastTick = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function close(): void {
    if (!open) return;
    open = false;
    wanted = false;
    cancelAnimationFrame(frame);
    held.clear();
    tapped.clear();
    pointers.clear();
    pinch = 0;
    host.setAvatarHidden(false);
    document.body.classList.remove("photo-mode");
    // A control left focused in a hidden dialog would swallow the game's keys until the next frame.
    if (document.activeElement instanceof HTMLElement && root.contains(document.activeElement)) document.activeElement.blur();
    trap.deactivate();
    root.hidden = true;
    input.clearHeld();
  }

  function save(): void {
    if (!open) return;
    wanted = true;
  }

  function afterRender(): void {
    if (!wanted || !open) return;
    wanted = false;
    try {
      const credit = creditLine({
        product: locale.t("productTitle"),
        unofficial: locale.t("photoUnofficial"),
        mapData: locale.t("photoCredit"),
        contributors: locale.t("contributors"),
        elevation: locale.t("photoElevation"),
      });
      // Composed in this task, while the canvas still holds the frame.
      const picture = composePhoto(canvas, credit);
      const name = photoFileName(new Date());
      toPng(picture).then((blob) => {
        downloadBlob(blob, name);
        setStatus("photoSaved", name);
      }).catch(() => setStatus("photoFailed"));
    } catch {
      setStatus("photoFailed");
    }
  }

  // Keys. In the capture phase, so that Escape reaches us before the game's own Escape handler.
  window.addEventListener("keydown", (event) => {
    if (!open) return;
    if (event.code === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    const typing = target?.matches(FORM) ?? false;
    if (!typing && input.getBindings().photo.includes(event.code)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) close();
      return;
    }
    if (typing) return;
    const onButton = target?.closest("button, summary, a[href]") != null;
    if (event.code === "Enter" || event.code === "NumpadEnter") {
      if (onButton) return;
      event.preventDefault();
      save();
      return;
    }
    if (onButton && event.code === "Space") return;
    if (/^(Arrow(Up|Down|Left|Right)|Key[ADWSQE]|Equal|Minus|Numpad(Add|Subtract)|Page(Up|Down))$/.test(event.code)) {
      event.preventDefault();
      // The game's own movement keys must not see these.
      event.stopImmediatePropagation();
      held.add(event.code);
      tapped.add(event.code);
    }
  }, true);
  window.addEventListener("keyup", (event) => {
    if (held.delete(event.code)) tapped.add(event.code);
  }, true);
  window.addEventListener("blur", () => held.clear());

  // Mouse, pen and touch on the picture: drag to orbit, wheel or pinch to move in and out.
  canvas.addEventListener("pointerdown", (event) => {
    if (!open) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is already gone cannot be captured; the drag simply does not start.
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    }
  });
  canvas.addEventListener("pointermove", (event) => {
    const before = pointers.get(event.pointerId);
    if (!open || !before) return;
    const now = { x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, now);
    if (pointers.size === 1) {
      camera.turn((now.x - before.x) * DRAG, (now.y - before.y) * DRAG);
    } else {
      const [a, b] = [...pointers.values()];
      const span = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (pinch > 0 && span > 0) camera.zoomBy(pinch / span);
      pinch = span;
    }
  });
  const release = (event: PointerEvent): void => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = 0;
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("wheel", (event) => {
    if (!open) return;
    event.preventDefault();
    camera.zoomBy(Math.exp(event.deltaY * 0.001));
  }, { passive: false });

  input.onPress("photo", () => {
    if (open) close();
    else openMode();
  });

  return {
    get active() {
      return open;
    },
    isOpen: () => open,
    open: openMode,
    close,
    toggle: () => (open ? close() : openMode()),
    save,
    view(feet, aspect) {
      if (!open) return null;
      return camera.place(feet, host.collision, aspect);
    },
    fov: (aspect) => camera.fov(aspect),
    afterRender,
    root,
  };
}
