/**
 * Opening the Ridgeloom guide from anywhere (R1.61a). In the app the guide has
 * no floating button (it covered content and bottom bars); an icon in the top
 * bar on Home and Ride calls `openGuide`, and the guide listens for it.
 */
export const OPEN_GUIDE_EVENT = "ridgeloom:open-guide";

export const openGuide = (): void => {
  window.dispatchEvent(new Event(OPEN_GUIDE_EVENT));
};

/** Top-bar screens in the app that show the guide's icon. */
export const GUIDE_BAR_PATHS = ["/", "/road"];
