/**
 * Opening the Ridgeloom guide from anywhere (R1.61a). In the app the guide has
 * no floating button (it covered content and bottom bars): the "Ask the
 * guide" row in Me's Settings sheet calls `openGuide`, and the guide listens.
 */
export const OPEN_GUIDE_EVENT = "ridgeloom:open-guide";

export const openGuide = (): void => {
  window.dispatchEvent(new Event(OPEN_GUIDE_EVENT));
};
