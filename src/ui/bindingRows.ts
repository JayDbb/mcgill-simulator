import type { Action } from "../player/input.ts";
import type { Message } from "./locale.ts";

export interface BindingRow { action: Action; label: Message }

/** Rows of the Controls tab, always shown. Every action in DEFAULT_BINDINGS has a row here or in FUN_BINDING_ROWS. */
export const KEY_BINDING_ROWS: readonly BindingRow[] = [
  { action: "forward", label: "bindForward" },
  { action: "back", label: "bindBack" },
  { action: "left", label: "bindLeft" },
  { action: "right", label: "bindRight" },
  { action: "sprint", label: "bindSprint" },
  { action: "jump", label: "bindJump" },
  { action: "interact", label: "bindInteract" },
  { action: "callBike", label: "bindCallBike" },
  { action: "bell", label: "bindBell" },
  { action: "dash", label: "bindDash" },
  { action: "toggleMap", label: "bindToggleMap" },
  { action: "toggleHud", label: "bindToggleHud" },
  { action: "toggleDebug", label: "bindToggleDebug" },
  { action: "cycleView", label: "bindCycleView" },
  { action: "swapShoulder", label: "bindSwapShoulder" },
  { action: "firstPerson", label: "bindFirstPerson" },
  { action: "sled", label: "bindSled" },
  { action: "snowball", label: "bindSnowball" },
  { action: "ski", label: "bindSki" },
  { action: "campusPassport", label: "bindCampusPassport" },
  { action: "findPlace", label: "bindFindPlace" },
  { action: "clearWaypoint", label: "bindClearWaypoint" },
  { action: "shareHere", label: "bindShareHere" },
  { action: "whereIs", label: "bindWhereIs" },
  { action: "photo", label: "bindPhoto" },
  { action: "emoteWave", label: "bindEmoteWave" },
  { action: "emoteCheer", label: "bindEmoteCheer" },
  { action: "emoteSit", label: "bindEmoteSit" },
  { action: "snowAngel", label: "bindSnowAngel" },
  { action: "tennis", label: "bindTennis" },
  { action: "menu", label: "bindMenu" },
  { action: "fly", label: "bindFly" },
];

/** Rows shown only while Fun Mode is on. */
export const FUN_BINDING_ROWS: readonly BindingRow[] = [
  { action: "webSwing", label: "bindWebSwing" },
  { action: "chargeJump", label: "bindChargeJump" },
  { action: "releaseLedge", label: "bindReleaseLedge" },
  { action: "glider", label: "bindGlider" },
  { action: "roll", label: "bindRoll" },
];
