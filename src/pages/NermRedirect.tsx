/** /nerm: always the current North East Riders Meet (in season, else the next, else the latest). */
import { Navigate } from "react-router-dom";
import Header from "@/components/Header";
import { Skeleton } from "@/components/ui/skeleton";
import { useFestivalCalendar } from "@/hooks/useNortheastEvents";
import { festivalPath } from "@/lib/events/calendar";
import { currentRidersMeet } from "@/lib/events/nerm";

const NermRedirect = () => {
  const { events, settled } = useFestivalCalendar();
  const meet = currentRidersMeet(events);
  if (meet) return <Navigate to={festivalPath(meet)} replace />;
  if (!settled) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-6xl px-4 pt-24" aria-busy="true" aria-label="Loading NERM">
          <Skeleton className="h-[28rem] w-full rounded-3xl" />
        </div>
      </div>
    );
  }
  return <Navigate to="/festivals" replace />;
};

export default NermRedirect;
