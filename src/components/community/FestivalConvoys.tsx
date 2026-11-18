/**
 * "Riding to <festival>" on a festival page (Ride to the festival, step 1):
 * convoys heading there, Going / Interested, and Start a convoy. Signed-out
 * riders go to sign-in and come back with the form open (`?convoy=start`).
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Bike, Plus } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, Section } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ClubEventDialog from "@/components/community/ClubEventDialog";
import ConvoyList from "@/components/community/ConvoyList";
import { useAuth } from "@/hooks/useAuth";
import { convoyExtras, isRealFestivalId, useFestivalConvoys, useSaveConvoy } from "@/hooks/useConvoys";
import { eventDraftToRow, splitEvents, type EventDraft } from "@/lib/community/clubs";
import { convoyCountLabel } from "@/lib/community/convoys";
import type { NortheastEvent } from "@/types/event";

interface Props {
  festival: NortheastEvent;
  ended: boolean;
  /** Sits in a page column (the NERM page): no band padding of its own, one card per row. */
  column?: boolean;
}

const FestivalConvoys = ({ festival, ended, column = false }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { data: convoys = [], isLoading } = useFestivalConvoys(festival.id);
  const save = useSaveConvoy();
  const [open, setOpen] = useState(false);

  // Back from sign-in with the form asked for.
  useEffect(() => {
    if (params.get("convoy") !== "start" || !user) return;
    if (!ended) setOpen(true);
    const next = new URLSearchParams(params);
    next.delete("convoy");
    setParams(next, { replace: true });
  }, [params, setParams, user, ended]);

  if (!isRealFestivalId(festival.id)) return null;

  const { upcoming, past } = splitEvents(convoys);
  // After the festival, only show the section if someone rode there.
  if (ended && convoys.length === 0 && !isLoading) return null;

  const start = () => {
    if (user) return setOpen(true);
    navigate(`/auth?redirect=${encodeURIComponent(`${location.pathname}?convoy=start`)}`);
  };

  const onSubmit = (draft: EventDraft) =>
    save.mutate(
      { fields: eventDraftToRow(draft), extras: convoyExtras(draft) },
      {
        onSuccess: () => {
          toast.success("Convoy started. You're going.");
          setOpen(false);
        },
        onError: (e: Error) => toast.error(e.message),
      },
    );

  const shown = ended ? past : upcoming;

  return (
    <Section
      id="convoys"
      width={column ? "bare" : "default"}
      className={column ? "py-0 sm:py-0" : undefined}
      eyebrow="Ride to the festival"
      title={ended ? `Rode to ${festival.name}` : `Riding to ${festival.name}`}
      description={
        isLoading
          ? undefined
          : ended
            ? convoyCountLabel(past.length, "rode")
            : upcoming.length > 0
              ? `${convoyCountLabel(upcoming.length, "riding")}. Say you're going, or start one from your town.`
              : "Riders from different states meet up and ride in together. Start one from your town; WhatsApp stays your chat."
      }
      action={
        !ended && (
          <Button onClick={start}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Start a convoy
          </Button>
        )
      }
    >
      {isLoading ? (
        <div className={column ? "grid gap-4" : "grid gap-4 md:grid-cols-2"} aria-busy="true" aria-label="Loading convoys">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      ) : shown.length > 0 ? (
        <ConvoyList convoys={shown} columns={column ? 1 : 2} />
      ) : (
        <EmptyState
          icon={Bike}
          title="No convoys yet"
          description={`Be the first: pick a meeting point and a start time, and riders heading to ${festival.name} can join you.`}
        />
      )}

      {!ended && (
        <ClubEventDialog
          open={open}
          onOpenChange={setOpen}
          saving={save.isPending}
          onSubmit={onSubmit}
          fixedFestival={{ id: festival.id, name: festival.name }}
        />
      )}
    </Section>
  );
};

export default FestivalConvoys;
