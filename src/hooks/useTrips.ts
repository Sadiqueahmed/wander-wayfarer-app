import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import type { Trip, TripDataPayload } from '@/types';
import type { TablesUpdate } from '@/integrations/supabase/types';

/* ------------------------------------------------------------------ */
/*  Query keys                                                         */
/* ------------------------------------------------------------------ */

export const tripKeys = {
  all: ['trips'] as const,
  lists: () => [...tripKeys.all, 'list'] as const,
  list: (userId: string) => [...tripKeys.lists(), userId] as const,
  details: () => [...tripKeys.all, 'detail'] as const,
  detail: (id: string) => [...tripKeys.details(), id] as const,
};

/* ------------------------------------------------------------------ */
/*  Fetch function                                                     */
/* ------------------------------------------------------------------ */

async function fetchTrips(userId: string): Promise<Trip[]> {
  const { data, error } = await supabase
    .from('trips')
    .select(`
      *,
      waypoints (*)
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data as unknown as Trip[]) || [];
}

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */

export const useTrips = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  /* ---- Query: list trips ---------------------------------------- */
  const {
    data: trips = [],
    isLoading: loading,
    error: fetchError,
  } = useQuery({
    queryKey: tripKeys.list(user?.id ?? ''),
    queryFn: () => fetchTrips(user!.id),
    enabled: !!user,
    staleTime: 30_000,       // 30s — trips don't change behind the user's back
    refetchOnWindowFocus: true,
  });

  /* ---- Mutation: create trip ------------------------------------ */
  const createMutation = useMutation({
    mutationFn: async (tripData: Partial<Trip>) => {
      if (!user) throw new Error('User not authenticated');
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { waypoints, ...dbTripData } = tripData as Trip & { waypoints?: unknown };
      const { data, error } = await supabase
        .from('trips')
        .insert({ ...dbTripData, user_id: user.id } as any)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as Trip;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() });
      toast({ title: 'Success', description: 'Trip created successfully' });
    },
    onError: (error) => {
      console.error('Error creating trip:', error);
      toast({
        title: 'Error',
        description: 'Failed to create trip',
        variant: 'destructive',
      });
    },
  });

  /* ---- Mutation: update trip ------------------------------------ */
  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<Trip>;
    }) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { waypoints, ...dbUpdates } = updates;
      const { data, error } = await supabase
        .from('trips')
        .update(dbUpdates as unknown as TablesUpdate<'trips'>)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as Trip;
    },
    onSuccess: (data) => {
      // Optimistically update the cache
      queryClient.setQueryData<Trip[]>(
        tripKeys.list(user?.id ?? ''),
        (old = []) => old.map(t => (t.id === data.id ? { ...t, ...data } : t)),
      );
      toast({ title: 'Success', description: 'Trip updated successfully' });
    },
    onError: (error) => {
      console.error('Error updating trip:', error);
      toast({
        title: 'Error',
        description: 'Failed to update trip',
        variant: 'destructive',
      });
    },
  });

  /* ---- Mutation: delete trip ------------------------------------ */
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('trips').delete().eq('id', id);
      if (error) throw error;
      return id;
    },
    onSuccess: (deletedId) => {
      queryClient.setQueryData<Trip[]>(
        tripKeys.list(user?.id ?? ''),
        (old = []) => old.filter(t => t.id !== deletedId),
      );
      toast({ title: 'Success', description: 'Trip deleted successfully' });
    },
    onError: (error) => {
      console.error('Error deleting trip:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete trip',
        variant: 'destructive',
      });
    },
  });

  /* ---- Mutation: add waypoint ----------------------------------- */
  const addWaypointMutation = useMutation({
    mutationFn: async ({
      tripId,
      waypoint,
    }: {
      tripId: string;
      waypoint: Partial<import('@/types').DBWaypoint>;
    }) => {
      if (!waypoint.name || waypoint.stop_order === undefined) {
        throw new Error('Name and stop order are required for waypoints');
      }
      const { data, error } = await supabase
        .from('waypoints')
        .insert({ ...waypoint, trip_id: tripId } as any)
        .select()
        .single();

      if (error) throw error;
      return { tripId, waypoint: data };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() });
    },
    onError: (error) => {
      console.error('Error adding waypoint:', error);
      toast({
        title: 'Error',
        description: 'Failed to add waypoint',
        variant: 'destructive',
      });
    },
  });

  /* ---- Mutation: remove waypoint -------------------------------- */
  const removeWaypointMutation = useMutation({
    mutationFn: async (waypointId: string) => {
      const { error } = await supabase
        .from('waypoints')
        .delete()
        .eq('id', waypointId);

      if (error) throw error;
      return waypointId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() });
    },
    onError: (error) => {
      console.error('Error removing waypoint:', error);
      toast({
        title: 'Error',
        description: 'Failed to remove waypoint',
        variant: 'destructive',
      });
    },
  });

  /* ---- Stable wrappers matching old API ------------------------- */
  const createTrip = async (tripData: Partial<Trip>) => {
    return createMutation.mutateAsync(tripData);
  };

  const updateTrip = async (id: string, updates: Partial<Trip>) => {
    return updateMutation.mutateAsync({ id, updates });
  };

  const deleteTrip = async (id: string) => {
    return deleteMutation.mutateAsync(id);
  };

  const addWaypoint = async (
    tripId: string,
    waypoint: Partial<import('@/types').DBWaypoint>,
  ) => {
    return addWaypointMutation.mutateAsync({ tripId, waypoint });
  };

  const removeWaypoint = async (waypointId: string) => {
    return removeWaypointMutation.mutateAsync(waypointId);
  };

  const fetchTripsManual = () => {
    queryClient.invalidateQueries({ queryKey: tripKeys.lists() });
  };

  return {
    trips,
    loading,
    fetchTrips: fetchTripsManual,
    createTrip,
    updateTrip,
    deleteTrip,
    addWaypoint,
    removeWaypoint,
  };
};

/* ------------------------------------------------------------------ */
/*  Re-export Trip type from central types for backwards compat        */
/* ------------------------------------------------------------------ */
export type { Trip } from '@/types';