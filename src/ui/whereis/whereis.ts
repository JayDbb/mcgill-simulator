import type { Input } from "../../player/input.ts";
import type { Pose } from "../../render/poses.ts";
import type { WorldData } from "../../world/types.ts";
import { FocusTrap } from "../focusTrap.ts";
import type { Locale, Message } from "../locale.ts";
import { ARRIVE_METRES, distanceToPlace, formatDistance } from "../wayfinding/navigation.ts";
import { buildPlaces, type Place } from "../wayfinding/places.ts";
import { type Compass, hintParts } from "./hint.ts";
import { MAX_ROUND, ROUNDS } from "./scoring.ts";
import { CAMPUS, clueView, eligiblePlaces, mulberry32 } from "./selection.ts";
import { Session, type RoundResult } from "./session.ts";
import { loadSaved, saveSaved, type Saved } from "./storage.ts";
import "./whereis.css";

const DIR: Record<Compass, Message> = {
  n: "whereDirN", ne: "whereDirNe", e: "whereDirE", se: "whereDirSe", s: "whereDirS", sw: "whereDirSw", w: "whereDirW", nw: "whereDirNw",
};
const TO: Record<Compass, Message> = {
  n: "whereToN", ne: "whereToNe", e: "whereToE", se: "whereToSe", s: "whereToS", sw: "whereToSw", w: "whereToW", nw: "whereToNw",
};

function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

function keyName(code: string | undefined): string {
  return code ? code.replace(/^Key/, "").replace(/^Digit/, "") : "?";
}

function clock(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

export interface WhereIsHost {
  hud: HTMLElement;
  world: WorldData;
  locale: Locale;
  input: Input;
  /** Draws the pose from the game's own camera into the canvas; false if it could not. */
  capture(pose: Pose, into: HTMLCanvasElement): boolean;
  /** Sets (or with null clears) the Find a building waypoint, so the answer is marked on the HUD and both maps. */
  setWaypoint(place: Place | null): void;
  waypointName(): string | null;
  /** Called before a dialog opens, e.g. to release pointer lock. */
  beforeOpen?: () => void;
  /** Whether the key may act now (playing, no map or other panel). Defaults to always. */
  canAct?: () => boolean;
  /** Overrides the seed (also read from `?whereisSeed=`), so a run can be repeated. */
  seed?: number;
}

type Mode = "idle" | "intro" | "round" | "reveal" | "summary";

/**
 * "Where on campus is this?": ten rounds, each a picture taken by the game at a hidden named place. The player walks
 * there (or uses the map) and confirms; the answer is revealed and marked with the wayfinding waypoint.
 */
export class WhereIs {
  private readonly host: WhereIsHost;
  private readonly pool: Place[];
  private readonly openButton: HTMLButtonElement;
  private readonly backdrop: HTMLElement;
  private readonly dialog: HTMLElement;
  private readonly body: HTMLElement;
  private readonly trap: FocusTrap;
  private readonly roundPanel: HTMLElement;
  private readonly roundHead: HTMLElement;
  private readonly clueToggle: HTMLButtonElement;
  private readonly clue: HTMLCanvasElement;
  private readonly hintText: HTMLElement;
  private readonly keysText: HTMLElement;
  private readonly live: HTMLElement;
  private readonly hintButton: HTMLButtonElement;
  private readonly buildingRings: Float32Array[];
  private mode: Mode = "idle";
  private session: Session | null = null;
  private saved: Saved = loadSaved();
  private feet = { x: 0, z: 0 };
  private hintShown = false;
  private pictureOk = false;
  private newBest = false;
  private lastSecond = -1;
  private lastLanguage = "";
  private revealed: RoundResult | null = null;

  constructor(host: WhereIsHost) {
    this.host = host;
    this.pool = eligiblePlaces(buildPlaces(host.world), CAMPUS);
    this.buildingRings = host.world.buildings.flatMap((building) => building.rings);
    const { locale } = host;

    const root = make("div", { id: "whereis" });
    this.openButton = make("button", { type: "button", id: "whereis-open", className: "panel" });
    this.openButton.setAttribute("aria-haspopup", "dialog");
    locale.setText(this.openButton, "whereOpen");

    this.roundPanel = make("div", { id: "whereis-round", className: "panel", hidden: true });
    this.roundPanel.setAttribute("role", "group");
    locale.setLabel(this.roundPanel, "whereClue");
    this.roundHead = make("p", { id: "whereis-head" });
    this.clue = make("canvas", { id: "whereis-clue" });
    this.clue.setAttribute("role", "img");
    locale.setLabel(this.clue, "whereClueAlt");
    this.hintText = make("p", { id: "whereis-hint" });
    this.hintText.setAttribute("role", "status");
    const buttons = make("div", { className: "whereis-buttons" });
    const guess = make("button", { type: "button", id: "whereis-guess" });
    locale.setText(guess, "whereGuess");
    this.hintButton = make("button", { type: "button", id: "whereis-hint-button" });
    const skip = make("button", { type: "button", id: "whereis-skip" });
    locale.setText(skip, "whereSkip");
    const quit = make("button", { type: "button", id: "whereis-quit" });
    locale.setText(quit, "whereQuit");
    buttons.append(guess, this.hintButton, skip, quit);
    this.keysText = make("p", { id: "whereis-keys", className: "whereis-small" });
    this.live = make("p", { id: "whereis-live", className: "whereis-hidden" });
    this.live.setAttribute("role", "status");
    // On a phone the clue is a thumbnail that expands on a tap (or Enter / Space on the button).
    this.clueToggle = make("button", { type: "button", id: "whereis-clue-toggle" });
    this.clueToggle.setAttribute("aria-expanded", "false");
    locale.setLabel(this.clueToggle, "whereClueExpand");
    this.clueToggle.append(this.clue);
    this.clueToggle.addEventListener("click", () => {
      (document.activeElement as HTMLElement | null)?.blur();
      const big = this.roundPanel.classList.toggle("whereis-big");
      this.clueToggle.setAttribute("aria-expanded", String(big));
    });
    this.roundPanel.append(this.roundHead, this.clueToggle, buttons, this.hintText, this.keysText, this.live);

    this.backdrop = make("div", { id: "whereis-backdrop", className: "sheet", hidden: true });
    this.dialog = make("div", { id: "whereis-dialog", className: "panel" });
    this.dialog.setAttribute("role", "dialog");
    this.dialog.setAttribute("aria-modal", "true");
    this.dialog.setAttribute("aria-labelledby", "whereis-title");
    this.body = make("div", { id: "whereis-body" });
    this.dialog.append(this.body);
    this.backdrop.append(this.dialog);
    this.trap = new FocusTrap(this.backdrop);
    this.backdrop.setAttribute("inert", "");

    root.append(this.openButton, this.roundPanel);
    host.hud.append(root);
    document.body.append(this.backdrop);

    // A focused button swallows the game keys (see Input), so each press hands focus back to the page first (a dialog the press opens then takes focus).
    const release = (): void => (document.activeElement as HTMLElement | null)?.blur();
    this.openButton.addEventListener("click", () => {
      release();
      if (this.mode === "idle") this.openIntro();
    });
    guess.addEventListener("click", () => { release(); this.guess(); });
    this.hintButton.addEventListener("click", () => { release(); this.showHint(); });
    skip.addEventListener("click", () => { release(); this.skip(); });
    quit.addEventListener("click", () => { release(); this.quit(); });
    // Enter on a button of ours must press the button, not open the chat (which listens on window).
    const keepEnter = (event: KeyboardEvent): void => {
      if (event.key === "Enter" && event.target instanceof HTMLButtonElement) event.stopPropagation();
    };
    this.roundPanel.addEventListener("keydown", keepEnter);
    this.backdrop.addEventListener("keydown", keepEnter);
    this.backdrop.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (this.mode === "reveal") this.advance();
      else this.closeDialog();
    });
    host.input.onPress("whereIs", () => {
      if (!(host.canAct?.() ?? true)) return;
      if (this.mode === "round") this.guess();
      else if (this.mode === "idle") this.openIntro();
    });
    this.lastLanguage = host.locale.t("whereStart");
    this.syncKeys();
  }

  /** A dialog is open (intro, answer or results). */
  isOpen(): boolean {
    return !this.backdrop.hidden;
  }

  /** The intro, a round or the results are on screen: the game is not idle. */
  isActive(): boolean {
    return this.mode !== "idle";
  }

  /** Opens the intro (the same as the key, from the idle state). */
  open(): void {
    if (this.mode === "idle" && (this.host.canAct?.() ?? true)) this.openIntro();
  }

  /** A game is in progress. */
  playing(): boolean {
    return this.mode === "round" || this.mode === "reveal";
  }

  /** Per frame: where the feet are, and the clock. */
  update(x: number, z: number, nowMs: number): void {
    this.feet.x = x;
    this.feet.z = z;
    const language = this.host.locale.t("whereStart");
    if (language !== this.lastLanguage) {
      this.lastLanguage = language;
      const hadFocus = this.backdrop.contains(document.activeElement);
      this.render();
      if (hadFocus) this.body.querySelector<HTMLElement>("[data-primary]")?.focus();
    }
    if (this.mode === "round" && this.session) {
      const second = Math.floor(this.session.elapsed(nowMs));
      if (second !== this.lastSecond) {
        this.lastSecond = second;
        this.renderHead(nowMs);
      }
    }
  }

  /** Back to the title screen, or anything else that ends the game at once. */
  stop(): void {
    this.endGame();
  }

  private now(): number {
    return performance.now();
  }

  private key(): string {
    return keyName(this.host.input.getBindings().whereIs[0]);
  }

  /** The key shown follows the player's own bindings. */
  syncKeys(): void {
    this.keysText.textContent = fill(this.host.locale.t("whereGuessKey"), { key: this.key() });
  }

  private seed(): number {
    if (this.host.seed !== undefined) return this.host.seed;
    const fromUrl = Number(new URLSearchParams(globalThis.location?.search ?? "").get("whereisSeed"));
    return Number.isFinite(fromUrl) && fromUrl > 0 ? fromUrl : Math.floor(Math.random() * 2 ** 32);
  }

  private openIntro(): void {
    this.host.beforeOpen?.();
    this.mode = "intro";
    this.showDialog();
  }

  private start(): void {
    if (this.pool.length === 0) return;
    this.session = new Session(this.pool, mulberry32(this.seed()), this.now());
    this.newBest = false;
    this.beginRound();
  }

  private beginRound(): void {
    const session = this.session!;
    session.next(this.now());
    this.clearOwnWaypoint();
    this.revealed = null;
    this.hintShown = this.saved.textOnly;
    this.pictureOk = false;
    this.mode = "round";
    this.closeDialog(false);
    if (!this.saved.textOnly) {
      const view = clueView(session.current(), this.buildingRings, mulberry32(this.seed() + session.index() * 7919));
      this.pictureOk = view !== null && this.host.capture(view, this.clue);
    }
    this.lastSecond = -1;
    this.roundPanel.hidden = false;
    this.roundPanel.classList.remove("whereis-big");
    this.clueToggle.setAttribute("aria-expanded", "false");
    this.render();
    this.live.textContent = this.t("whereStatus", { n: session.index() + 1, total: session.total() });
  }

  private showHint(): void {
    if (this.mode !== "round" || !this.session || this.hintShown) return;
    this.hintShown = true;
    if (this.pictureOk) this.session.useHint();
    this.render();
  }

  private guess(): void {
    if (this.mode !== "round" || !this.session) return;
    const place = this.session.current();
    // The distance is measured against the same footprints the waypoint arrow uses.
    this.reveal(this.session.guess(distanceToPlace(place, this.feet.x, this.feet.z), this.now()));
  }

  private skip(): void {
    if (this.mode !== "round" || !this.session) return;
    this.reveal(this.session.skip(this.now()));
  }

  private reveal(result: RoundResult): void {
    this.revealed = result;
    this.mode = "reveal";
    this.roundPanel.hidden = true;
    this.host.beforeOpen?.();
    this.host.setWaypoint(result.place);
    this.showDialog();
  }

  /** From the answer to the next round, or to the results after the tenth. */
  private advance(): void {
    const session = this.session;
    if (!session) return;
    session.next(this.now());
    if (!session.finished()) {
      this.beginRound();
      return;
    }
    const score = session.score();
    this.newBest = score > this.saved.best;
    this.saved = { ...this.saved, best: Math.max(this.saved.best, score), games: this.saved.games + 1 };
    saveSaved(this.saved);
    this.mode = "summary";
    this.showDialog();
  }

  private quit(): void {
    this.endGame();
  }

  private endGame(): void {
    this.clearOwnWaypoint();
    this.session = null;
    this.revealed = null;
    this.mode = "idle";
    this.roundPanel.hidden = true;
    this.closeDialog(false);
  }

  private clearOwnWaypoint(): void {
    const answer = this.revealed?.place ?? null;
    if (answer && this.host.waypointName() === answer.name) this.host.setWaypoint(null);
  }

  private showDialog(): void {
    this.backdrop.hidden = false;
    this.trap.activate();
    this.render();
    this.body.querySelector<HTMLElement>("[data-primary]")?.focus();
  }

  /** Closes the dialog; from the intro or results that returns to idle. */
  private closeDialog(toIdle = true): void {
    if (!this.backdrop.hidden) {
      this.trap.deactivate();
      this.backdrop.hidden = true;
    }
    (document.activeElement as HTMLElement | null)?.blur();
    if (toIdle && (this.mode === "intro" || this.mode === "summary")) {
      this.clearOwnWaypoint();
      this.mode = "idle";
      this.session = null;
    }
  }

  private t(message: Message, values: Record<string, string | number> = {}): string {
    return fill(this.host.locale.t(message), values);
  }

  private render(): void {
    if (this.mode === "round") this.renderRound();
    else if (this.mode === "intro") this.renderIntro();
    else if (this.mode === "reveal") this.renderReveal();
    else if (this.mode === "summary") this.renderSummary();
  }

  private hintSentence(place: Place): string {
    const parts = hintParts(place, this.pool, CAMPUS);
    const where = parts.where === "centre" ? this.t("whereHintCentre") : this.t("whereHintPart", { dir: this.t(DIR[parts.where]) });
    let text = this.t(parts.kind === "building" ? "whereHintBuilding" : "whereHintArea", { size: parts.size, where });
    if (parts.near) {
      text += ` ${this.t("whereHintNear", { distance: parts.near.distance, dir: this.t(TO[parts.near.dir]), name: parts.near.name })}`;
    }
    return text;
  }

  private renderHead(nowMs: number): void {
    const session = this.session;
    if (!session) return;
    this.roundHead.textContent = [
      this.t("whereRound", { n: session.index() + 1, total: session.total() }),
      this.t("whereScore", { score: session.score() }),
      this.t("whereTime", { time: clock(session.elapsed(nowMs)) }),
    ].join(" · ");
  }

  private renderRound(): void {
    const session = this.session;
    if (!session) return;
    this.renderHead(this.now());
    const text = this.saved.textOnly || !this.pictureOk;
    this.clue.hidden = text;
    this.clueToggle.hidden = text;
    this.roundPanel.classList.toggle("whereis-hinted", this.hintShown || text);
    const showHint = this.hintShown || text;
    this.hintText.hidden = !showHint;
    const hint = showHint ? this.hintSentence(session.current()) : "";
    this.hintText.textContent = !this.saved.textOnly && !this.pictureOk ? `${this.t("whereClueFailed")} ${hint}` : hint;
    this.hintButton.hidden = showHint;
    this.host.locale.setText(this.hintButton, "whereHint");
    this.roundPanel.classList.toggle("whereis-text", text);
    this.syncKeys();
  }

  private renderIntro(): void {
    const { locale } = this.host;
    const title = make("h2", { id: "whereis-title" });
    locale.setText(title, "whereTitle");
    const intro = make("p", { textContent: this.t("whereIntro", { key: this.key() }) });
    const best = make("p", {
      className: "whereis-best",
      textContent: this.saved.best > 0 ? this.t("whereBest", { score: this.saved.best, max: MAX_ROUND * ROUNDS }) : this.t("whereNoBest"),
    });
    const label = make("label", { className: "whereis-check" });
    const box = make("input", { type: "checkbox", id: "whereis-text-only", checked: this.saved.textOnly });
    const caption = make("span");
    locale.setText(caption, "whereTextOnly");
    label.append(box, caption);
    const explain = make("p", { className: "whereis-small", textContent: this.t("whereIntroText") });
    box.addEventListener("change", () => {
      this.saved = { ...this.saved, textOnly: box.checked };
      saveSaved(this.saved);
    });
    const note = make("p", { className: "whereis-small", textContent: this.t("whereNote") });
    const row = make("div", { className: "whereis-buttons" });
    const start = make("button", { type: "button", id: "whereis-start" });
    start.dataset.primary = "";
    locale.setText(start, "whereStart");
    start.disabled = this.pool.length === 0;
    start.addEventListener("click", () => this.start());
    const close = make("button", { type: "button", id: "whereis-close" });
    locale.setText(close, "whereClose");
    close.addEventListener("click", () => this.closeDialog());
    row.append(start, close);
    this.body.replaceChildren(title, intro, best, label, explain, note, row);
  }

  private renderReveal(): void {
    const result = this.revealed;
    const session = this.session;
    if (!result || !session) return;
    const { locale } = this.host;
    const title = make("h2", { id: "whereis-title", textContent: this.t("whereRevealTitle", { name: result.place.name }) });
    const lines: string[] = [];
    if (result.skipped) lines.push(this.t("whereSkipped"));
    else if (result.distance <= ARRIVE_METRES) lines.push(this.t("whereDistanceInside"));
    else lines.push(this.t("whereDistance", { distance: formatDistance(result.distance) }));
    lines.push(this.t("wherePoints", { points: result.points, seconds: Math.round(result.seconds) }));
    if (result.hint) lines.push(this.t("whereHintUsed"));
    const summary = make("p", { id: "whereis-result", textContent: lines.join(" ") });
    summary.setAttribute("role", "status");
    const total = make("p", { className: "whereis-best", textContent: `${this.t("whereRound", { n: session.index() + 1, total: session.total() })} · ${this.t("whereScore", { score: session.score() })}` });
    const waypoint = make("p", { className: "whereis-small", textContent: this.t("whereWaypoint", { name: result.place.name }) });
    const row = make("div", { className: "whereis-buttons" });
    const next = make("button", { type: "button", id: "whereis-next" });
    next.dataset.primary = "";
    const last = session.index() + 1 >= session.total();
    locale.setText(next, last ? "whereFinish" : "whereNext");
    next.addEventListener("click", () => this.advance());
    const quit = make("button", { type: "button", id: "whereis-quit-dialog" });
    locale.setText(quit, "whereQuit");
    quit.addEventListener("click", () => this.endGame());
    row.append(next, quit);
    this.body.replaceChildren(title, summary, total, waypoint, row);
  }

  private renderSummary(): void {
    const session = this.session;
    if (!session) return;
    const { locale } = this.host;
    const title = make("h2", { id: "whereis-title" });
    locale.setText(title, "whereSummaryTitle");
    const score = make("p", { id: "whereis-final", className: "whereis-best", textContent: this.t("whereSummary", { score: session.score(), max: MAX_ROUND * session.total() }) });
    score.setAttribute("role", "status");
    const best = make("p", { textContent: this.newBest ? this.t("whereNewBest") : this.t("whereBest", { score: this.saved.best, max: MAX_ROUND * ROUNDS }) });
    const list = make("ol", { className: "whereis-list" });
    session.results().forEach((result) => {
      list.append(make("li", { textContent: this.t("whereRow", { name: result.place.name, points: result.points }) }));
    });
    const row = make("div", { className: "whereis-buttons" });
    const again = make("button", { type: "button", id: "whereis-again" });
    again.dataset.primary = "";
    locale.setText(again, "whereAgain");
    again.addEventListener("click", () => this.start());
    const close = make("button", { type: "button", id: "whereis-close" });
    locale.setText(close, "whereClose");
    close.addEventListener("click", () => this.closeDialog());
    row.append(again, close);
    this.body.replaceChildren(title, score, best, list, row);
  }
}
