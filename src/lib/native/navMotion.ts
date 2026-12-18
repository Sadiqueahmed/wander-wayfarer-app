/**
 * Which way a screen moves in the app (P11.8 A3), like a native app:
 * - a tab's own screen fades through (switching tabs isn't "going deeper"),
 * - opening something slides in from the right,
 * - going back slides in from the left.
 */
import { isAppTabRoot } from "@/config/navigation";

export type NavMotion = "tab" | "forward" | "back";

export function navMotion(navType: "POP" | "PUSH" | "REPLACE", pathname: string): NavMotion {
  if (isAppTabRoot(pathname)) return "tab";
  return navType === "POP" ? "back" : "forward";
}
