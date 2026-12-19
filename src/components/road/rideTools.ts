/**
 * The app's Ride tab tools (R1.58): each one opens its own screen at
 * /road/<id>, so the tab itself stays one glance. The website keeps its long
 * /road page, where the same tools are sections (`anchor`).
 */
export const RIDE_TOOLS = {
  "help-nearby": { title: "Riders who need help", anchor: "help-nearby" },
  conditions: { title: "Road conditions", anchor: "conditions" },
  "fuel-help": { title: "Fuel, cash & help", anchor: "fuel-cash" },
  stops: { title: "Chai & Maggi stops", anchor: "pit-stops" },
  before: { title: "Before you ride", anchor: "tools" },
} as const;

export type RideToolId = keyof typeof RIDE_TOOLS;

export const isRideTool = (id: string | undefined): id is RideToolId => !!id && id in RIDE_TOOLS;

/**
 * Old website anchors (pushes, sign-in redirects, links) → the app screen that
 * holds that section now. `sos` opens the SOS sheet instead of a screen.
 */
export function toolForHash(hash: string): RideToolId | "sos" | null {
  switch (hash.replace(/^#/, "")) {
    case "sos":
      return "sos";
    case "help-nearby":
      return "help-nearby";
    case "report":
    case "conditions":
      return "conditions";
    case "fuel-cash":
    case "help":
      return "fuel-help";
    case "pit-stops":
      return "stops";
    case "tools":
      return "before";
    default:
      return null;
  }
}
