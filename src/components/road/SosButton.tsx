/**
 * The header's SOS button (P7.1), shown on every page at every width. Tap 1
 * opens the SOS panel and tap 2 sends the SOS. The panel's code loads only
 * when the button is first used (or hovered), so every page stays light.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Siren } from "lucide-react";
import { Sheet } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const loadPanel = () => import("@/components/road/SosPanel");
const SosPanel = lazy(loadPanel);

const SosButton = ({ className }: { className?: string }) => {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const { pathname } = useLocation();

  // A link inside the panel ("Add them", "Sign in") moves to another page: close the sheet.
  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpened(true);
          setOpen(true);
        }}
        onMouseEnter={() => void loadPanel()}
        onFocus={() => void loadPanel()}
        className={cn(
          "inline-flex h-10 desk:h-9 items-center gap-1.5 rounded-full bg-danger px-3 text-sm font-semibold text-danger-foreground shadow-sm transition-colors hover:bg-danger/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2",
          className,
        )}
        aria-haspopup="dialog"
        aria-label="SOS: get emergency help"
      >
        <Siren className="h-4 w-4" aria-hidden="true" />
        SOS
      </button>
      {opened && (
        <Sheet
          open={open}
          onOpenChange={setOpen}
          title="Get help now"
          description="Alert riders nearby with your location, call emergency services, or text someone where you are."
        >
          <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
            <SosPanel active={open} />
          </Suspense>
        </Sheet>
      )}
    </>
  );
};

export default SosButton;
