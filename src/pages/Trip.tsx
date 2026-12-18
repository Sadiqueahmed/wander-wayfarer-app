/**
 * /trips/:id (P11.8 B5b): a saved trip's own screen in the app (11-trip
 * mockup). The website has no such page: it opens the trip in the planner.
 */
import { Navigate, useParams } from "react-router-dom";
import Header from "@/components/Header";
import SEO from "@/components/SEO";
import AppTrip from "@/components/app/AppTrip";
import { isNative } from "@/lib/native/platform";

const TripPage = () => {
  const { id = "" } = useParams<{ id: string }>();
  if (!isNative()) return <Navigate to={`/plan?trip=${encodeURIComponent(id)}`} replace />;
  return (
    <div className="min-h-screen bg-background">
      <SEO title="Your trip — Ridgeloom" description="Your saved trip, day by day." noindex />
      <Header />
      <AppTrip id={id} />
    </div>
  );
};

export default TripPage;
