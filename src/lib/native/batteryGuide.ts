/**
 * RR4: what to change on each phone maker's Android so a live ride keeps
 * sharing with the screen off. Xiaomi, Vivo, Oppo, Realme, OnePlus, Samsung
 * and Huawei/Honor add their own battery savers on top of Android's, which
 * close background apps whatever Android says. Menu names move between
 * versions, so each step names what to look for, not an exact path.
 * (dontkillmyapp.com keeps the long versions.)
 */
export type PhoneFamily = "xiaomi" | "vivo" | "oppo" | "samsung" | "huawei" | "other";

export interface BatteryGuide {
  family: PhoneFamily;
  /** "Xiaomi, Redmi and POCO phones" */
  label: string;
  steps: string[];
  /** These phones close apps swiped out of recents too: lock it there. */
  lockInRecents: boolean;
}

const FAMILY: [RegExp, PhoneFamily][] = [
  [/xiaomi|redmi|poco/, "xiaomi"],
  [/vivo|iqoo/, "vivo"],
  [/oppo|realme|oneplus/, "oppo"],
  [/samsung/, "samsung"],
  [/huawei|honor/, "huawei"],
];

export function phoneFamily(manufacturer: string, brand = ""): PhoneFamily {
  const s = `${manufacturer} ${brand}`.toLowerCase();
  return FAMILY.find(([re]) => re.test(s))?.[1] ?? "other";
}

const GUIDES: Record<PhoneFamily, Omit<BatteryGuide, "family">> = {
  xiaomi: {
    label: "Xiaomi, Redmi and POCO phones",
    steps: [
      "Settings → Apps → Manage apps → Ridgeloom → Autostart: on.",
      "In the same place, Battery saver (or Battery): No restrictions.",
    ],
    lockInRecents: true,
  },
  vivo: {
    label: "Vivo and iQOO phones",
    steps: [
      "Settings → Battery → Background power consumption management → Ridgeloom: Allow.",
      "Settings → Apps → Autostart (or i Manager → App manager → Autostart) → Ridgeloom: on.",
    ],
    lockInRecents: true,
  },
  oppo: {
    label: "Oppo, Realme and OnePlus phones",
    steps: [
      "Settings → Apps → App management → Ridgeloom → Battery usage.",
      "Turn on Allow background activity and Allow auto launch.",
    ],
    lockInRecents: true,
  },
  samsung: {
    label: "Samsung phones",
    steps: [
      "Settings → Apps → Ridgeloom → Battery: Unrestricted.",
      "Settings → Battery → Background usage limits: Ridgeloom must not be in Sleeping or Deep sleeping apps.",
    ],
    lockInRecents: false,
  },
  huawei: {
    label: "Huawei and Honor phones",
    steps: [
      "Settings → Battery → App launch → Ridgeloom: Manage manually.",
      "Turn on Auto-launch, Secondary launch and Run in background.",
    ],
    lockInRecents: true,
  },
  other: {
    label: "your phone",
    steps: ["Settings → Apps → Ridgeloom → Battery: Unrestricted (or Don't optimise)."],
    lockInRecents: false,
  },
};

export function batteryGuide(manufacturer: string, brand = ""): BatteryGuide {
  const family = phoneFamily(manufacturer, brand);
  return { family, ...GUIDES[family] };
}

/** Phones whose own saver is known to stop ride sharing even when Android lets it run. */
export const hasOwnSaver = (g: BatteryGuide) => g.family !== "other";

/** Nothing reached the group for this long, with signal: the in-app warning. Matches the service's watchdog. */
export const STALL_MS = 5 * 60_000;

/** Ride Mode's "your group can't see you" check. Never with no signal: the group's "last seen" says why. */
export function isStalled(lastOkAt: number | null, now: number, online: boolean): boolean {
  return online && lastOkAt != null && now - lastOkAt >= STALL_MS;
}
