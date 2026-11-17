/**
 * The app's first-launch welcome (P11.7) is shown once per install. Storage
 * can be blocked, in which case it simply shows again next launch.
 */
const KEY = "rl_welcome_seen";

export function welcomeSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    /* storage blocked: nothing to do */
  }
}
