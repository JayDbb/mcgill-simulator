/** FEAT-309: the Online tab controls for one player per device. Hidden until an online server is configured. */
import type { DeviceIdentity } from "../net/deviceIdentity.ts";
import type { MpClient } from "../net/mpClient.ts";
import type { Locale } from "./locale.ts";

export interface DeviceSettingsOptions {
  root: HTMLElement;
  locale: Locale;
  mp: MpClient;
  /** The identity for the configured server, or null when there is none or the person is signed in. */
  identity(): DeviceIdentity | null;
}

export function mountDeviceSettings(options: DeviceSettingsOptions): { refresh(): void } {
  const { root, locale, mp } = options;
  const q = <T extends HTMLElement>(id: string): T => root.querySelector<T>(`#${id}`)!;
  const enable = q<HTMLButtonElement>("device-enable");
  const showCode = q<HTMLButtonElement>("device-code");
  const codeText = q("device-code-text");
  const input = q<HTMLInputElement>("device-code-input");
  const claim = q<HTMLButtonElement>("device-claim");
  const status = q("device-status");
  const say = (key: Parameters<Locale["t"]>[0]): void => {
    status.textContent = locale.t(key);
  };

  const refresh = (): void => {
    root.hidden = options.identity() === null;
    const code = mp.livePairCode();
    codeText.textContent = code
      ? locale.t("deviceCode").replace("{code}", `${code.slice(0, 4)}-${code.slice(4)}`).replace("{min}", "5")
      : "";
  };
  mp.onChange(refresh);

  // A new ticket means a new guest id: reconnect so this window is that guest, not an ordinary one.
  const adopt = (ticket: string): void => {
    mp.setDeviceTicket(ticket);
    options.identity()?.saveTicket(ticket);
    if (mp.status !== "closed") mp.reconnect();
  };

  enable.addEventListener("click", () => {
    const id = options.identity();
    if (!id) return;
    if (!id.supported()) return say("deviceUnsupported");
    void id.enable().then((ticket) => {
      if (!ticket) return say("deviceFailed");
      adopt(ticket);
      say("deviceOn");
    });
  });
  showCode.addEventListener("click", () => {
    if (!mp.has("device") || mp.status !== "joined") return say("deviceCodeNeedsOne");
    status.textContent = "";
    mp.requestPairCode();
  });
  claim.addEventListener("click", () => {
    const id = options.identity();
    if (!id) return;
    void id.claim(input.value).then((ticket) => {
      if (!ticket) return say("deviceBadCode");
      input.value = "";
      adopt(ticket);
      say("deviceClaimed");
    });
  });
  refresh();
  return { refresh };
}
