/**
 * TripTabs — Upcoming / Active / Past sub-tabs for profile trips.
 */
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plane, Navigation, BookHeart, MapPin } from "lucide-react";
import { EmptyState as DesignEmptyState } from "@/components/design";
import TripCard from "./TripCard";
import type { Trip } from "@/hooks/useTrips";

interface TripTabsProps {
  trips: Trip[];
  userId: string;
  onTripsChange: () => void;
}

function categorizeTrips(trips: Trip[]) {
  const now = new Date();
  const today = now.toISOString().split("T")[0];

  const upcoming: Trip[] = [];
  const active: Trip[] = [];
  const past: Trip[] = [];

  for (const trip of trips) {
    if (trip.status === "completed") {
      past.push(trip);
    } else if (trip.status === "ongoing" || (trip.start_date && trip.start_date <= today && (!trip.end_date || trip.end_date >= today))) {
      active.push(trip);
    } else if (trip.start_date && trip.start_date > today) {
      upcoming.push(trip);
    } else if (trip.status === "draft") {
      upcoming.push(trip);
    } else {
      past.push(trip);
    }
  }

  return { upcoming, active, past };
}

const EMPTY: Record<string, { title: string; description: string }> = {
  upcoming: { title: "No upcoming trips", description: "Plan your next Northeast adventure!" },
  active: { title: "No active trips", description: "You'll see your ongoing trips here." },
  past: { title: "No past memories yet", description: "Complete a trip to start your digital diary." },
};

/** A short row on phones, the centred card from sm up. */
const EmptyState = ({ type }: { type: string }) => (
  <DesignEmptyState
    icon={MapPin}
    compact
    title={EMPTY[type].title}
    description={EMPTY[type].description}
    action={type === "upcoming" ? { label: "Plan your trip", to: "/plan" } : undefined}
  />
);

const TripTabs = ({ trips, userId, onTripsChange }: TripTabsProps) => {
  const { upcoming, active, past } = categorizeTrips(trips);

  return (
    <Tabs defaultValue="upcoming" className="space-y-4">
      <TabsList className="flex w-full scroll-x justify-start sm:grid sm:grid-cols-3">
        <TabsTrigger value="upcoming" className="gap-1.5">
          <Plane className="h-3.5 w-3.5" />
          Upcoming ({upcoming.length})
        </TabsTrigger>
        <TabsTrigger value="active" className="gap-1.5">
          <Navigation className="h-3.5 w-3.5" />
          Active ({active.length})
        </TabsTrigger>
        <TabsTrigger value="past" className="gap-1.5">
          <BookHeart className="h-3.5 w-3.5" />
          Past ({past.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="upcoming" className="space-y-4">
        {upcoming.length === 0 ? (
          <EmptyState type="upcoming" />
        ) : (
          upcoming.map((trip) => (
            <TripCard key={trip.id} trip={trip} variant="upcoming" userId={userId} onUpdate={onTripsChange} />
          ))
        )}
      </TabsContent>

      <TabsContent value="active" className="space-y-4">
        {active.length === 0 ? (
          <EmptyState type="active" />
        ) : (
          active.map((trip) => (
            <TripCard key={trip.id} trip={trip} variant="active" userId={userId} onUpdate={onTripsChange} />
          ))
        )}
      </TabsContent>

      <TabsContent value="past" className="space-y-4">
        {past.length === 0 ? (
          <EmptyState type="past" />
        ) : (
          past.map((trip) => (
            <TripCard key={trip.id} trip={trip} variant="past" userId={userId} onUpdate={onTripsChange} />
          ))
        )}
      </TabsContent>
    </Tabs>
  );
};

export default TripTabs;
