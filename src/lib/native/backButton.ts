/**
 * The Android back button (P11.7), decided in one pure function so it's easy
 * to test. Order: close an open sheet or dialog, go back inside the app, fall
 * back to the screen's tab, then Home, then "press again to exit".
 */
import { appTabFor, isAppTabRoot } from "@/config/navigation";

export const EXIT_WINDOW_MS = 2000;

export type BackAction =
  | { type: "close-overlay" }
  | { type: "history-back" }
  | { type: "navigate"; to: string }
  | { type: "warn-exit" }
  | { type: "exit" };

export interface BackState {
  pathname: string;
  /** A sheet, dialog or menu is open. */
  overlayOpen: boolean;
  /** React Router's history index: above 0 means there's an in-app page to go back to. */
  historyIndex: number;
  /** When back was last pressed on Home, or null. */
  lastHomePressAt: number | null;
  now: number;
}

/** Where a screen goes "up" to when there's no history: its tab, else Home. */
export function parentOf(pathname: string): string {
  const tab = appTabFor(pathname);
  return tab && tab.href !== pathname ? tab.href : "/";
}

export function decideBack(s: BackState): BackAction {
  if (s.overlayOpen) return { type: "close-overlay" };
  // The launch screen is the app's root while signed out (B1b).
  if (s.pathname === "/" || s.pathname === "/welcome") {
    return s.lastHomePressAt !== null && s.now - s.lastHomePressAt < EXIT_WINDOW_MS ? { type: "exit" } : { type: "warn-exit" };
  }
  if (isAppTabRoot(s.pathname)) return { type: "navigate", to: "/" };
  if (s.historyIndex > 0) return { type: "history-back" };
  return { type: "navigate", to: parentOf(s.pathname) };
}

/** React Router keeps its own index in history.state. */
export const historyIndex = (): number => {
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === "number" ? idx : 0;
};

/** Radix sheets, dialogs and menus mark themselves open. */
export const overlayOpen = (): boolean =>
  !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]');

/** Radix closes on Escape, so that's how back closes whatever is on top. */
export const closeTopOverlay = () =>
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
