/**
 * TripTabs — Upcoming / Active / Past Memories sub-tabs for profile trips.
 */
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plane, Navigation, BookHeart, MapPin } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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

const EmptyState = ({ type }: { type: string }) => (
  <Card>
    <CardContent className="py-12 text-center">
      <MapPin className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
      <h3 className="text-lg font-semibold mb-2">
        {type === "upcoming" ? "No upcoming trips" : type === "active" ? "No active trips" : "No past memories yet"}
      </h3>
      <p className="text-muted-foreground mb-4">
        {type === "upcoming"
          ? "Plan your next Northeast adventure!"
          : type === "active"
          ? "You'll see your ongoing trips here."
          : "Complete a trip to start your digital diary."}
      </p>
      {type === "upcoming" && (
        <Button className="bg-primary text-primary-foreground border-0" asChild>
          <a href="/plan">Plan Your Trip</a>
        </Button>
      )}
    </CardContent>
  </Card>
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
          Past Memories ({past.length})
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
