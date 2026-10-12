import { useState, useCallback, useRef, useMemo } from 'react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { streamAIItinerary } from '@/lib/streamAIItinerary';
import type { TripState } from '@/hooks/useTripState';
import type { AIItinerary, AIRecommendations, AIBudget } from '@/types';
import { aiItineraryToDays } from '@/lib/aiItineraryToDays';
import type { TripContext } from '@/lib/streamCopilot';

/* ------------------------------------------------------------------ */
/*  AI features: itinerary generation, recommendations, budget,        */
/*  route optimization                                                 */
/* ------------------------------------------------------------------ */

export function useTripAI(state: TripState) {
  const { toast } = useToast();

  /* ---- abort controller for cancellable generation --------------- */
  const itineraryAbortRef = useRef<AbortController | null>(null);

  /* ---- AI state -------------------------------------------------- */
  const [generatingItinerary, setGeneratingItinerary] = useState(false);
  const [generatingRecommendations, setGeneratingRecommendations] = useState(false);
  const [generatingBudget, setGeneratingBudget] = useState(false);
  const [optimizing, setOptimizing] = useState(false);

  const [aiItinerary, setAiItinerary] = useState<AIItinerary | null>(null);
  const [aiRecommendations, setAiRecommendations] = useState<AIRecommendations | null>(null);
  const [aiBudget, setAiBudget] = useState<AIBudget | null>(null);

  /* ---- route optimization --------------------------------------- */
  const optimizeRoute = useCallback(async () => {
    if (state.unresolvedWaypoints.length > 0) {
      const pending = state.unresolvedWaypoints[0];
      toast({
        title: 'Coordinates required',
        description: `Add a confirmed map result for ${pending.name} before optimizing the route.`,
        variant: 'destructive',
      });
      return;
    }

    const validWaypoints = state.waypoints.filter(
      wp => wp.lat !== 0 && wp.lng !== 0,
    );
    if (validWaypoints.length < 3) {
      toast({
        title: 'More Waypoints Needed',
        description: 'Add at least one intermediate stop to optimize the route',
        variant: 'destructive',
      });
      return;
    }

    const hasStart = validWaypoints.some(wp => wp.type === 'start');
    const hasEnd = validWaypoints.some(wp => wp.type === 'end');
    if (!hasStart || !hasEnd) {
      toast({
        title: 'Route Incomplete',
        description: 'Please set both start and end locations',
        variant: 'destructive',
      });
      return;
    }

    setOptimizing(true);
    try {
      const { data, error } = await supabase.functions.invoke('optimize-route', {
        body: {
          waypoints: validWaypoints,
          preferences: {
            priority: 'distance',
            vehicleType: state.tripData.vehicleType,
            fuelType: state.tripData.fuelType,
          },
        },
      });
      if (error) throw error;

      if (data?.optimized_waypoints) {
        state.setWaypoints(data.optimized_waypoints);
        toast({
          title: '✨ Route Optimized!',
          description:
            data.reasoning || 'Your route has been optimized for efficiency.',
        });

        if (data.estimated_savings) {
          const { distance_percent, time_percent } = data.estimated_savings;
          setTimeout(() => {
            toast({
              title: 'Estimated Savings',
              description: `Distance: ${distance_percent}% shorter, Time: ${time_percent}% faster`,
            });
          }, 1500);
        }
      }
    } catch (error) {
      console.error('Route optimization error:', error);
      toast({
        title: 'Optimization Failed',
        description:
          error instanceof Error
            ? error.message
            : 'Failed to optimize route. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setOptimizing(false);
    }
  }, [state.unresolvedWaypoints, state.waypoints, state.tripData.vehicleType, state.tripData.fuelType, state.setWaypoints, toast]);

  const handleOptimizeRouteClick = useCallback(() => {
    if (!state.canOptimizeRoute) {
      if (state.unresolvedWaypoints.length > 0) {
        const pendingNames = state.unresolvedWaypoints
          .slice(0, 2)
          .map(wp => wp.name)
          .join(', ');
        toast({
          title: 'Confirm all stop coordinates',
          description: `Please select a map suggestion for ${pendingNames}${state.unresolvedWaypoints.length > 2 ? ' and the remaining stops' : ''} before using AI Optimize Route.`,
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: 'More waypoints needed',
        description:
          'Add valid start, end, and at least one stop with coordinates to optimize the route.',
        variant: 'destructive',
      });
      return;
    }
    void optimizeRoute();
  }, [state.canOptimizeRoute, state.unresolvedWaypoints, optimizeRoute, toast]);

  /* ---- AI itinerary --------------------------------------------- */
  const generateAIItinerary = useCallback(async () => {
    if (state.waypoints.length < 2) {
      toast({
        title: 'Not enough waypoints',
        description:
          'Add at least start and end locations to generate an itinerary',
        variant: 'destructive',
      });
      return;
    }
    if (!state.tripData.startDate || !state.tripData.endDate) {
      toast({
        title: 'Missing dates',
        description: 'Please set start and end dates for your trip',
        variant: 'destructive',
      });
      return;
    }

    setGeneratingItinerary(true);
    setAiItinerary({ days: [] });

    // Cancel any previous in-flight generation
    itineraryAbortRef.current?.abort();
    const controller = new AbortController();
    itineraryAbortRef.current = controller;

    await streamAIItinerary(
      state.waypoints.map(wp => ({
        id: wp.id,
        name: wp.name,
        address: wp.address,
        type: wp.type,
      })),
      {
        start_date: state.tripData.startDate,
        end_date: state.tripData.endDate,
        budget: state.tripData.budget,
        travelers: state.tripData.travelers,
        vehicle_type: state.tripData.vehicleType,
      },
      {
        signal: controller.signal,
        onPartial: partial => setAiItinerary({ ...partial }),
        onDone: final => {
          setAiItinerary(final);
          setGeneratingItinerary(false);
          itineraryAbortRef.current = null;
          toast({
            title: '✨ Itinerary Generated!',
            description: `Created a ${final.days?.length || 0}-day detailed plan for your trip`,
          });
        },
        onError: err => {
          console.error('Itinerary generation error:', err);
          setGeneratingItinerary(false);
          itineraryAbortRef.current = null;
          toast({
            title: 'Generation Failed',
            description: err.message || 'Failed to generate itinerary',
            variant: 'destructive',
          });
        },
      },
    );
  }, [state.waypoints, state.tripData, toast]);

  /** Cancel a running AI itinerary generation. */
  const abortItinerary = useCallback(() => {
    itineraryAbortRef.current?.abort();
    itineraryAbortRef.current = null;
    setGeneratingItinerary(false);
  }, []);

  /* ---- AI recommendations --------------------------------------- */
  const getDestinationRecommendations = useCallback(async () => {
    setGeneratingRecommendations(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        'ai-recommend-destinations',
        {
          body: {
            preferences: {
              travelStyle: state.tripData.vehicleType,
              budget: state.tripData.budget,
              travelers: state.tripData.travelers,
              duration:
                state.tripData.startDate && state.tripData.endDate
                  ? Math.ceil(
                      (new Date(state.tripData.endDate).getTime() -
                        new Date(state.tripData.startDate).getTime()) /
                        (1000 * 60 * 60 * 24),
                    )
                  : undefined,
              vehicleType: state.tripData.vehicleType,
              interests:
                'Northeast India unexplored hidden gems, biking, trekking, cultural heritage, tribal villages',
              season: state.tripData.startDate
                ? new Date(state.tripData.startDate).toLocaleString('en', {
                    month: 'long',
                  })
                : undefined,
            },
          },
        },
      );
      if (error) throw error;
      if (data) {
        setAiRecommendations(data);
        toast({
          title: '✨ NE Recommendations Ready!',
          description: `Found ${data.recommendations?.length || 0} Northeast India destinations for you`,
        });
      }
    } catch (error) {
      console.error('Recommendations error:', error);
      toast({
        title: 'Generation Failed',
        description:
          error instanceof Error
            ? error.message
            : 'Failed to get recommendations',
        variant: 'destructive',
      });
    } finally {
      setGeneratingRecommendations(false);
    }
  }, [state.tripData, toast]);

  /* ---- AI budget breakdown -------------------------------------- */
  const generateBudgetBreakdown = useCallback(async () => {
    if (state.waypoints.length < 1) {
      toast({
        title: 'No destinations',
        description:
          'Add at least one destination to generate a budget breakdown',
        variant: 'destructive',
      });
      return;
    }

    setGeneratingBudget(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        'ai-budget-breakdown',
        {
          body: {
            waypoints: state.waypoints.map(wp => ({
              id: wp.id,
              name: wp.name,
              address: wp.address,
            })),
            tripData: {
              start_date: state.tripData.startDate,
              end_date: state.tripData.endDate,
              budget: state.tripData.budget,
              travelers: state.tripData.travelers,
              vehicle_type: state.tripData.vehicleType,
              fuel_type: state.tripData.fuelType,
              total_distance: state.routeData.distance,
              mileage: state.tripData.mileage,
            },
          },
        },
      );
      if (error) throw error;
      if (data) {
        setAiBudget(data);
        toast({
          title: '✨ Budget Breakdown Ready!',
          description: `Total estimated: ₹${data.total_estimated_cost?.toLocaleString() || 0}`,
        });
      }
    } catch (error) {
      console.error('Budget breakdown error:', error);
      toast({
        title: 'Generation Failed',
        description:
          error instanceof Error
            ? error.message
            : 'Failed to generate budget breakdown',
        variant: 'destructive',
      });
    } finally {
      setGeneratingBudget(false);
    }
  }, [state.waypoints, state.tripData, state.routeData.distance, toast]);

  /* ---- AI itinerary → DayPlan[] for DayByDay importedDays -------- */
  const aiItineraryAsDays = useMemo(() => {
    if (!aiItinerary?.days?.length) return null;
    return aiItineraryToDays(aiItinerary.days);
  }, [aiItinerary]);

  /* ---- Build trip context for Co-Pilot --------------------------- */
  const copilotContext = useMemo<TripContext>(() => ({
    title: state.tripData.title,
    start_date: state.tripData.startDate || undefined,
    end_date: state.tripData.endDate || undefined,
    travelers: state.tripData.travelers,
    budget: state.tripData.budget,
    vehicle_type: state.tripData.vehicleType,
    fuel_type: state.tripData.fuelType,
    mileage: state.tripData.mileage,
    total_distance: state.routeData.distance,
    total_duration: state.routeData.duration,
    is_hill_route: state.isHillRoute,
    permit_states: state.permitStates,
    waypoints: state.waypoints.map(wp => ({
      name: wp.name,
      address: wp.address,
      lat: wp.lat,
      lng: wp.lng,
      type: wp.type,
    })),
    dayPlans: state.dayPlans,
  }), [state.tripData, state.routeData, state.isHillRoute, state.permitStates, state.waypoints, state.dayPlans]);

  return {
    // Loading flags
    generatingItinerary,
    generatingRecommendations,
    generatingBudget,
    optimizing,

    // AI data
    aiItinerary,
    aiRecommendations,
    aiBudget,
    aiItineraryAsDays,

    // Co-Pilot context
    copilotContext,

    // Actions
    handleOptimizeRouteClick,
    generateAIItinerary,
    abortItinerary,
    getDestinationRecommendations,
    generateBudgetBreakdown,
  };
}

export type TripAI = ReturnType<typeof useTripAI>;
