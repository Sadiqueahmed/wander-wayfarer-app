/**
 * What a screen asks of the app's frame (P11.8 B3): a photo header (the bar
 * floats clear over the screen's photo until you scroll past it, then turns
 * solid), a share button on that bar, and hiding the tab bar when the screen
 * has its own bottom action bar (the 06-place and 08-stay mockups).
 *
 * A tiny store instead of context, so AppTopBar and AppTabBar (outside the
 * routes) can read what the current page set. The page clears it on unmount.
 */
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

export interface AppChrome {
  /** The bar floats over a photo until the page scrolls past this many px. */
  photoHeader?: { solidAfter: number };
  /** A share button on the bar (detail screens). */
  onShare?: () => void;
  /** The screen has its own bottom action bar: the tabs hide and floating buttons sit above it. */
  hideTabs?: boolean;
  /** One more button on the bar, before share (a stay's Save). Gets the bar's icon-button classes. */
  barAction?: (iconClassName: string) => ReactNode;
  /** The screen shows its own large title: the bar's title only comes in once you scroll. */
  largeTitle?: boolean;
  /** The bar's title once it's solid, when the page title is too long to use (a place's name). */
  title?: string;
  /** The bar's search opens this screen's own search (Community: riders and clubs) instead of the app's. */
  onSearch?: () => void;
  /** The screen brings its own top bar (an open chat, 17-messages): the app's bar steps aside. */
  hideBar?: boolean;
}

let current: AppChrome = {};
const listeners = new Set<() => void>();

const set = (next: AppChrome) => {
  current = next;
  listeners.forEach((l) => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Read by the frame. */
export const useAppChromeState = (): AppChrome => useSyncExternalStore(subscribe, () => current, () => current);

/** Called by a screen while it's shown. Pass a stable object (useMemo) or plain values. */
export function useAppChrome(chrome: AppChrome | null): void {
  const solidAfter = chrome?.photoHeader?.solidAfter;
  const onShare = chrome?.onShare;
  const hideTabs = chrome?.hideTabs;
  const title = chrome?.title;
  const barAction = chrome?.barAction;
  const largeTitle = chrome?.largeTitle;
  const onSearch = chrome?.onSearch;
  const hideBar = chrome?.hideBar;
  const on = chrome !== null;
  useEffect(() => {
    if (!on) return;
    set({ photoHeader: solidAfter !== undefined ? { solidAfter } : undefined, onShare, hideTabs, title, barAction, largeTitle, onSearch, hideBar });
    // The guide button (`.fab-offset`) clears the screen's action bar instead of the tabs (src/index.css).
    if (hideTabs) document.documentElement.dataset.actionBar = "";
    return () => {
      set({});
      delete document.documentElement.dataset.actionBar;
    };
  }, [on, solidAfter, onShare, hideTabs, title, barAction, largeTitle, onSearch, hideBar]);
}
