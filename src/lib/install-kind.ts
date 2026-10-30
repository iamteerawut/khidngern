/** What this browser knows about installing the app. */
export interface InstallState {
  /** Already installed, or running as the installed app. */
  installed: boolean;
  /** The browser offered an install prompt we can trigger. */
  hasPrompt: boolean;
  ios: boolean;
}

/** `prompt`: one tap installs. `ios`: Safari has no install button, so show the steps. `manual`: use the browser's own menu. */
export type InstallKind = "prompt" | "ios" | "manual" | "none";

export function installKind(s: InstallState): InstallKind {
  if (s.installed) return "none";
  return s.hasPrompt ? "prompt" : s.ios ? "ios" : "manual";
}
