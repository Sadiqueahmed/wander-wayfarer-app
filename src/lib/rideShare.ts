/**
 * Sharing from a ride: the group invite (code + link) and a family watch link.
 * The phone's share sheet where there is one; else the text is copied.
 * In the app that's Capacitor's Share (the WebView has no navigator.share;
 * owner's phone, 2026-12-19, showed "Copy invite").
 */
import { toast } from "sonner";
import { isNative } from "@/lib/native/platform";
import { joinLink } from "@/lib/liveRide";
import { watchLink } from "@/lib/tellHome";

const shareOrCopy = async (data: { title: string; text: string; url: string }, copied: string) => {
  try {
    if (isNative()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title: data.title, text: data.text, url: data.url, dialogTitle: data.title });
      return;
    }
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share(data);
      return;
    }
    await navigator.clipboard.writeText(`${data.text}\n${data.url}`);
    toast.success(copied);
  } catch {
    /* the rider closed the share sheet */
  }
};

/** "Ride with me on Ridgeloom: Guwahati to Tawang. Join with code K7MPQ2" + the join link. */
export const shareRideInvite = (title: string, code: string) =>
  shareOrCopy({ title, text: `Ride with me on Ridgeloom: ${title}. Join with code ${code}`, url: joinLink(code) }, "Invite copied");

/** A family link: "Tenzin is riding. See where I am while I ride". */
export const shareWatchLink = (token: string, label: string, myName: string) =>
  shareOrCopy(
    {
      title: "Where I am",
      text: `${myName ? `${myName} is` : "I'm"} riding. See where I am while I ride (Ridgeloom):`,
      url: watchLink(token),
    },
    `Link for ${label} copied`,
  );

/** True where the phone has a share sheet (else the buttons say Copy). */
export const canShare = () => isNative() || (typeof navigator !== "undefined" && "share" in navigator);
