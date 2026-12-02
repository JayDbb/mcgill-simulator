/**
 * SEC-302.3 and SEC-303.1: the account and safety dialog.
 * Every node is built here and every name is set as text, never as HTML.
 */
import { LIMITS, REPORT_REASONS, type ReportReason } from "../../net/protocol.ts";
import { FocusTrap } from "../focusTrap.ts";
import type { Locale } from "../locale.ts";
import { isLoopbackHost, pagePresenceOrigin } from "./config.ts";
import { SocialController, type ListedUser, type SocialState } from "./controller.ts";
import { Roster, type RosterPlayer } from "./roster.ts";
import type { SocialMessage } from "./strings.ts";
import "./social.css";

const REASON_LABELS: Record<ReportReason, SocialMessage> = {
  harassment: "socialReasonHarassment",
  hate: "socialReasonHate",
  sexual: "socialReasonSexual",
  threat: "socialReasonThreat",
  impersonation: "socialReasonImpersonation",
  cheating: "socialReasonCheating",
  spam: "socialReasonSpam",
  other: "socialReasonOther",
};

/** Removes a sign-in token from the address bar and history, and returns it. Nothing is sent. */
export function takeSignInFragment(
  at: Pick<Location, "hash" | "pathname" | "search">,
  history: Pick<History, "replaceState" | "state">,
): string | null {
  if (!at.hash.startsWith("#signin=")) return null;
  const token = at.hash.slice("#signin=".length);
  history.replaceState(history.state, "", at.pathname + at.search);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

export interface SocialPanel {
  isOpen(): boolean;
  /** Live session token when signed in; used by FEAT-301 presence. */
  sessionToken(): string | null;
  /** Loopback origin on localhost, or this page's origin on a hosted copy (INF-306.8). */
  serverUrl(): string;
  /** True when the signed-in account opted into room presence. Hide-me still applies to accounts. */
  presenceOptIn(): boolean;
  onSessionChange(listener: () => void): void;
  /** Whether the signed-in account muted this person (their relayed snowballs are not drawn). */
  isMuted(publicId: string): boolean;
}

export interface SocialPanelOptions {
  trigger: HTMLButtonElement;
  locale: Locale;
  /** Closes whatever panel the trigger sits in. */
  beforeOpen(): void;
}

export function mountSocial(options: SocialPanelOptions): SocialPanel {
  const fragment = takeSignInFragment(location, history);
  // Hosted copy: join this origin as a guest. No server URL field; sign-in stays local-only (no mailer).
  if (!isLoopbackHost(location.hostname)) {
    options.trigger.hidden = true;
    const origin = pagePresenceOrigin(location.hostname, location.origin, "") ?? "";
    return {
      isOpen: () => false,
      sessionToken: () => null,
      serverUrl: () => origin,
      presenceOptIn: () => false,
      onSessionChange: () => {},
      isMuted: () => false,
    };
  }
  const dialog = new SocialDialog(options.locale, new SocialController());
  if (fragment) dialog.offerLink(fragment);
  window.addEventListener("hashchange", () => {
    const later = takeSignInFragment(location, history);
    if (later) dialog.offerLink(later);
  });
  options.trigger.hidden = false;
  options.trigger.addEventListener("click", () => {
    options.beforeOpen();
    dialog.show();
  });
  return dialog;
}

interface ListRow {
  item: HTMLLIElement;
  update(player: RosterPlayer): void;
}

class SocialDialog implements SocialPanel {
  isMuted(publicId: string): boolean {
    return this.controller.state().mutes.some((user) => user.publicId === publicId);
  }

  private readonly locale: Locale;
  private readonly controller: SocialController;
  private readonly roster: Roster;
  private readonly root: HTMLDivElement;
  private readonly trap: FocusTrap;
  private open = false;
  private shownName: string | null = null;
  private renderAll: () => void = () => {};
  private resetForms: () => void = () => {};
  private setLink: (token: string) => void = () => {};
  private readonly closeButton: HTMLButtonElement;

  constructor(locale: Locale, controller: SocialController) {
    this.locale = locale;
    this.controller = controller;
    this.roster = new Roster(() => this.renderAll());

    this.root = document.createElement("div");
    this.root.id = "social";
    this.root.className = "sheet";
    this.root.hidden = true;
    this.root.setAttribute("inert", "");
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-modal", "true");
    this.root.setAttribute("aria-labelledby", "social-title");
    this.trap = new FocusTrap(this.root);

    this.closeButton = this.button("close", () => this.hide(), "social-close");
    this.build();
    document.body.append(this.root);

    this.root.addEventListener("keydown", (event) => event.stopPropagation());
    // While open, the game must not act on keys, even if focus has slipped out of the dialog.
    window.addEventListener("keydown", (event) => {
      if (!this.open) return;
      const inside = event.target instanceof Node && this.root.contains(event.target);
      if (event.code === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        this.hide();
      } else if (!inside) {
        event.stopPropagation();
        if (event.code === "Tab") event.preventDefault();
        this.closeButton.focus();
      }
    }, true);

    controller.onChange(() => this.renderAll());
    this.renderAll();
  }

  isOpen(): boolean {
    return this.open;
  }

  sessionToken(): string | null {
    return this.controller.sessionToken();
  }

  serverUrl(): string {
    const state = this.controller.state();
    // Empty while online features are off, so guests and signed-in clients stay offline.
    return state.phase === "off" ? "" : state.serverUrl;
  }

  presenceOptIn(): boolean {
    return this.controller.state().user?.presenceOptIn === true;
  }

  onSessionChange(listener: () => void): void {
    this.controller.onChange(listener);
  }

  show(): void {
    if (this.open) return;
    this.open = true;
    this.root.hidden = false;
    this.renderAll();
    this.trap.activate();
    // Does nothing unless the player turned online features on.
    void this.controller.refresh();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    // Presence lasts only while the player is looking at the list.
    this.roster.leave();
    this.resetForms();
    this.root.hidden = true;
    this.trap.deactivate();
  }

  offerLink(token: string): void {
    this.setLink(token);
  }

  private text<K extends keyof HTMLElementTagNameMap>(tag: K, message: SocialMessage, className = ""): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (className) node.className = className;
    this.locale.setText(node, message);
    return node;
  }

  private button(message: SocialMessage | "close", onClick: (() => void) | null, id = ""): HTMLButtonElement {
    const node = document.createElement("button");
    node.type = onClick ? "button" : "submit";
    if (id) node.id = id;
    this.locale.setText(node, message);
    if (onClick) node.addEventListener("click", onClick);
    return node;
  }

  private field(id: string, type: string, message: SocialMessage): { label: HTMLLabelElement; input: HTMLInputElement } {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.id = id;
    input.type = type;
    // No name attributes: a form that somehow submitted would put nothing in the URL.
    input.autocomplete = "off";
    input.spellcheck = false;
    if (type === "checkbox") {
      label.className = "social-check";
      label.append(input, this.text("span", message));
    } else {
      label.append(this.text("span", message), input);
    }
    return { label, input };
  }

  private form(onSubmit: () => void, ...children: HTMLElement[]): HTMLFormElement {
    const form = document.createElement("form");
    form.noValidate = true;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      onSubmit();
    });
    form.append(...children);
    return form;
  }

  private group(id: string, ...children: HTMLElement[]): HTMLElement {
    const section = document.createElement("section");
    section.id = id;
    section.append(...children);
    return section;
  }

  private row(...children: HTMLElement[]): HTMLDivElement {
    const node = document.createElement("div");
    node.className = "social-actions";
    node.append(...children);
    return node;
  }

  private build(): void {
    const controller = this.controller;
    const header = document.createElement("header");
    header.className = "sheet-header";
    const title = this.text("h2", "socialTitle");
    title.id = "social-title";
    header.append(title, this.closeButton);

    const status = document.createElement("p");
    status.id = "social-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    // Off.
    const server = this.field("social-url", "url", "socialServerUrl");
    server.input.placeholder = "http://127.0.0.1:8787";
    const setup = this.group(
      "social-setup",
      this.text("p", "socialOffNote"),
      this.form(
        () => void controller.enable(server.input.value),
        server.label,
        this.text("p", "socialServerHint", "settings-note"),
        this.button("socialEnable", null, "social-enable"),
      ),
    );

    // Signed out.
    const email = this.field("social-email", "email", "socialEmail");
    const age = this.field("social-age", "checkbox", "socialAge");
    // Masked: the link is a password.
    const link = this.field("social-link", "password", "socialLink");
    const opened = this.text("p", "socialLinkOpened", "social-warning");
    opened.hidden = true;
    this.setLink = (token) => {
      link.input.value = token;
      opened.hidden = false;
    };
    const signIn = this.group(
      "social-signin",
      this.text("h3", "socialSignInHeading"),
      this.text("p", "socialMailNote", "settings-note"),
      this.text("p", "socialDataNote", "settings-note"),
      this.form(
        () => void controller.requestLink(email.input.value, age.input.checked),
        email.label,
        age.label,
        this.button("socialSendLink", null, "social-send"),
      ),
      this.form(
        () => {
          void controller.signIn(link.input.value).then((done) => {
            if (!done) return;
            link.input.value = "";
            email.input.value = "";
            opened.hidden = true;
          });
        },
        opened,
        link.label,
        this.text("p", "socialLinkWarning", "settings-note"),
        this.button("socialSignInButton", null, "social-verify"),
      ),
      this.row(this.button("socialRetry", () => void controller.refresh(), "social-retry")),
    );

    // Account.
    const who = document.createElement("p");
    const whoName = document.createElement("bdi");
    whoName.id = "social-whoami";
    who.append(this.text("span", "socialSignedInAs"), " ", whoName);
    const name = this.field("social-name", "text", "socialDisplayName");
    name.input.maxLength = LIMITS.displayNameMax;
    const presence = this.field("social-presence", "checkbox", "socialPresence");
    let savingPresence = false;
    presence.input.addEventListener("change", () => {
      if (controller.state().busy) {
        this.renderAll();
        return;
      }
      // The box keeps the new choice while it is saved, and goes back if saving fails.
      savingPresence = true;
      void controller.saveProfile({ presenceOptIn: presence.input.checked }).then(() => {
        savingPresence = false;
        this.renderAll();
      });
    });
    const deleteStart = this.button("socialDelete", () => {
      confirm.hidden = false;
      deleteStart.hidden = true;
      cancelDelete.focus();
    }, "social-delete");
    const cancelDelete = this.button("socialCancel", () => {
      collapseDelete();
      deleteStart.focus();
    });
    const confirm = this.group(
      "social-delete-confirm",
      this.text("p", "socialDeleteNote", "social-warning"),
      this.row(this.button("socialDeleteConfirm", () => void controller.deleteAccount(), "social-delete-yes"), cancelDelete),
    );
    const collapseDelete = (): void => {
      confirm.hidden = true;
      deleteStart.hidden = false;
    };
    collapseDelete();
    const account = this.group(
      "social-account",
      this.text("h3", "socialAccountHeading"),
      who,
      this.form(
        () => void controller.saveProfile({ displayName: name.input.value }),
        name.label,
        this.button("socialSaveName", null, "social-save-name"),
      ),
      presence.label,
      this.text("p", "socialSessionNote", "settings-note"),
      this.row(
        this.button("socialSignOut", () => void controller.signOut(), "social-signout"),
        this.button("socialSignOutAll", () => void controller.signOutEverywhere(), "social-signout-all"),
        this.button("socialExport", () => void this.download(), "social-export"),
        deleteStart,
      ),
      confirm,
    );

    // Players, blocks and mutes.
    const presenceNeeded = this.text("p", "socialPresenceNeeded", "settings-note");
    const joinRoom = this.button("socialShowRoom", () => {
      const token = controller.sessionToken();
      if (token) this.roster.join(controller.state().serverUrl, token);
    }, "social-join");
    const leaveRoom = this.button("socialLeaveRoom", () => this.roster.leave(), "social-leave");
    const roomStatus = document.createElement("p");
    roomStatus.id = "social-room-status";
    roomStatus.setAttribute("role", "status");
    const players = this.playerList();
    const blocked = this.undoList("social-blocked", "socialUnblock", (user) => void controller.setListed("block", user, false));
    const muted = this.undoList("social-muted", "socialUnmute", (user) => void controller.setListed("mute", user, false));
    const people = this.group(
      "social-people",
      this.text("h3", "socialPeopleHeading"),
      this.text("p", "socialPeopleNote", "settings-note"),
      presenceNeeded,
      this.row(joinRoom, leaveRoom),
      roomStatus,
      players.list,
      this.text("h3", "socialBlockedHeading"),
      blocked.element,
      this.text("h3", "socialMutedHeading"),
      this.text("p", "socialMuteNote", "settings-note"),
      muted.element,
    );

    const turnOff = this.button("socialDisable", () => {
      link.input.value = "";
      email.input.value = "";
      age.input.checked = false;
      opened.hidden = true;
      void controller.disable();
    }, "social-disable");

    const panel = document.createElement("div");
    panel.className = "sheet-panel social-panel";
    panel.append(header, this.text("p", "socialDisclaimer", "social-warning"), status, setup, signIn, account, people, this.row(turnOff));
    this.root.append(panel);

    this.resetForms = () => {
      email.input.value = "";
      age.input.checked = false;
      this.shownName = null;
      collapseDelete();
      players.clear();
    };

    this.renderAll = () => {
      const state = controller.state();
      if (state.phase !== "signed-in") this.roster.leave();
      this.renderStatus(status, state);
      this.root.setAttribute("aria-busy", String(state.busy));
      setup.hidden = state.phase !== "off";
      signIn.hidden = state.phase !== "signed-out";
      account.hidden = state.phase !== "signed-in";
      people.hidden = state.phase !== "signed-in";
      turnOff.hidden = state.phase === "off";
      if (setup.hidden || !server.input.value) server.input.value = state.serverUrl;
      const user = state.user;
      if (!user) {
        this.shownName = null;
        collapseDelete();
        players.clear();
      } else {
        whoName.textContent = user.displayName;
        // Not on every render, which would undo what is being typed.
        if (this.shownName !== user.displayName) {
          this.shownName = user.displayName;
          name.input.value = user.displayName;
        }
        if (!savingPresence) presence.input.checked = user.presenceOptIn;
        const idle = this.roster.status === "closed";
        presenceNeeded.hidden = user.presenceOptIn;
        joinRoom.hidden = !user.presenceOptIn || !idle;
        leaveRoom.hidden = idle;
        const roster = this.roster.players();
        const note: SocialMessage | null = this.roster.problem ??
          (this.roster.status === "connecting" ? "socialRoomConnecting"
            : this.roster.status === "joined" && !roster.some((p) => p.here) ? "socialRoomEmpty" : null);
        this.setNote(roomStatus, note);
        players.render(roster, state);
        blocked.render(state.blocks);
        muted.render(state.mutes);
      }
      this.keepFocus();
    };
  }

  private setNote(node: HTMLElement, message: SocialMessage | null, detail = ""): void {
    if (message) {
      // Rewriting the same text would make a screen reader say it again.
      if (node.dataset.text !== message || node.dataset.detail !== detail) this.locale.setText(node, message, detail);
    } else {
      delete node.dataset.text;
      node.textContent = "";
    }
  }

  private renderStatus(node: HTMLElement, state: SocialState): void {
    this.setNote(node, state.notice?.message ?? null, state.notice?.detail ?? "");
    node.classList.toggle("is-error", state.notice?.error === true);
  }

  /** Moves focus back into the dialog when the focused control has been hidden or removed. */
  private keepFocus(): void {
    if (!this.open) return;
    const active = document.activeElement;
    if (!active || !this.root.contains(active) || active.closest("[hidden]")) this.closeButton.focus();
  }

  private playerList(): { list: HTMLUListElement; render(players: RosterPlayer[], state: SocialState): void; clear(): void } {
    const list = document.createElement("ul");
    list.id = "social-players";
    list.className = "social-list";
    const rows = new Map<string, ListRow>();
    let state = this.controller.state();
    let serial = 0;

    const create = (publicId: string): ListRow => {
      let player: RosterPlayer = { publicId, displayName: "", here: true };
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.id = `social-player-${++serial}`;
      const name = document.createElement("bdi");
      const left = this.text("span", "socialLeft");
      label.append(name, " ", left);
      const listed = (users: readonly ListedUser[]): boolean => users.some((u) => u.publicId === publicId);
      const mute = this.button("socialMute", () => void this.controller.setListed("mute", player, !listed(state.mutes)));
      const block = this.button("socialBlock", () => void this.controller.setListed("block", player, !listed(state.blocks)));
      const report = this.button("socialReport", () => {
        form.hidden = !form.hidden;
        report.setAttribute("aria-expanded", String(!form.hidden));
        if (!form.hidden) detail.focus();
      });
      report.setAttribute("aria-expanded", "false");
      mute.dataset.action = "mute";
      block.dataset.action = "block";
      report.dataset.action = "report";
      // Says which player each button acts on.
      for (const button of [mute, block, report]) button.setAttribute("aria-describedby", label.id);

      const detailLabel = document.createElement("label");
      const detail = document.createElement("textarea");
      detail.maxLength = LIMITS.reportDetailMax;
      detail.rows = 2;
      detailLabel.append(this.text("span", "socialReportDetail"), detail);
      const close = (): void => {
        form.hidden = true;
        detail.value = "";
        report.setAttribute("aria-expanded", "false");
      };
      const reasons = REPORT_REASONS.map((reason) => {
        const button = this.button(REASON_LABELS[reason], () => {
          void this.controller.report(player, reason, detail.value).then((done) => {
            if (!done) return;
            close();
            report.focus();
          });
        });
        button.dataset.reason = reason;
        return button;
      });
      const form = document.createElement("div");
      form.className = "social-report";
      form.hidden = true;
      form.append(
        detailLabel,
        this.text("p", "socialReportPick", "settings-note"),
        this.row(...reasons, this.button("socialCancel", () => {
          close();
          report.focus();
        })),
      );
      item.append(label, this.row(mute, block, report), form);
      return {
        item,
        update: (next) => {
          player = { ...next };
          name.textContent = next.displayName;
          left.hidden = next.here;
          this.locale.setText(mute, listed(state.mutes) ? "socialUnmute" : "socialMute");
          this.locale.setText(block, listed(state.blocks) ? "socialUnblock" : "socialBlock");
        },
      };
    };

    return {
      list,
      clear: () => {
        rows.clear();
        list.replaceChildren();
      },
      render: (players, next) => {
        state = next;
        const present = new Set(players.map((p) => p.publicId));
        for (const [id, row] of rows) {
          if (present.has(id)) continue;
          row.item.remove();
          rows.delete(id);
        }
        // Rows are only ever added at the end, so a button never moves to another player.
        for (const player of players) {
          let row = rows.get(player.publicId);
          if (!row) {
            row = create(player.publicId);
            rows.set(player.publicId, row);
            list.append(row.item);
          }
          row.update(player);
        }
      },
    };
  }

  private undoList(
    id: string,
    action: SocialMessage,
    undo: (user: ListedUser) => void,
  ): { element: HTMLElement; render(users: readonly ListedUser[]): void } {
    const element = document.createElement("div");
    element.id = id;
    const none = this.text("p", "socialNone", "settings-note");
    const list = document.createElement("ul");
    list.className = "social-list";
    element.append(none, list);
    let shown = "";
    return {
      element,
      render: (users) => {
        none.hidden = users.length > 0;
        const key = JSON.stringify(users);
        if (key === shown) return;
        shown = key;
        list.replaceChildren(...users.map((user, i) => {
          const item = document.createElement("li");
          const name = document.createElement("bdi");
          name.id = `${id}-${i}`;
          name.textContent = user.displayName;
          const button = this.button(action, () => undo(user));
          button.setAttribute("aria-describedby", name.id);
          item.append(name, this.row(button));
          return item;
        }));
      },
    };
  }

  private async download(): Promise<void> {
    const data = await this.controller.exportData();
    if (data === null) return;
    const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "mcgill-simulator-account.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
