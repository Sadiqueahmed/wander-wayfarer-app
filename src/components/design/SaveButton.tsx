import { Bookmark } from "lucide-react";
import { useSaved } from "@/hooks/useSaved";
import type { SavedKind } from "@/lib/saved";
import { cn } from "@/lib/utils";
import { buzz } from "@/lib/native/haptics";

interface SaveButtonProps {
  kind: SavedKind;
  id: string;
  /** For the label and the toast: "Save Cedar Homestay". */
  name: string;
  /** "icon": round button for card photos. "pill": icon and text, for listing pages. */
  variant?: "icon" | "pill";
  /** Icon only. "photo": a paper circle over a photo. "card": on a card, light or dark theme (the map's place cards). */
  tone?: "photo" | "card";
  className?: string;
}

/** Save or unsave a stay or place (P5.8 follow-up). Signed out, it goes to sign-in and back. */
const SaveButton = ({ kind, id, name, variant = "icon", tone = "photo", className }: SaveButtonProps) => {
  const { isSaved, toggle } = useSaved();
  const saved = isSaved(kind, id);
  const onClick = (e: React.MouseEvent) => {
    // Cards are links; a save shouldn't open the listing.
    e.preventDefault();
    e.stopPropagation();
    toggle(kind, id, name);
    buzz("light");
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        className={cn(
          "inline-flex h-10 items-center justify-center gap-2 rounded-md border px-4 text-sm font-medium transition-colors",
          saved ? "border-primary bg-primary/10 text-primary" : "border-input bg-background text-foreground hover:bg-muted",
          className,
        )}
      >
        <Bookmark className={cn("h-4 w-4", saved && "fill-current")} aria-hidden="true" />
        {saved ? "Saved" : "Save"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
      title={saved ? "Saved" : "Save"}
      className={cn(
        "relative z-10 flex h-10 w-10 items-center justify-center rounded-full transition-colors desk:h-9 desk:w-9",
        tone === "card"
          ? "border border-border bg-card text-foreground hover:bg-muted"
          : "bg-paper/90 text-espresso shadow-sm hover:bg-paper",
        // Photo buttons keep their callers' icon colour (white on glass); on a card, saved always shows amber.
        saved && tone === "photo" && "text-primary",
        className,
        saved && tone === "card" && "text-primary",
      )}
    >
      <Bookmark className={cn("h-4 w-4", saved && "fill-current")} aria-hidden="true" />
    </button>
  );
};

export default SaveButton;
