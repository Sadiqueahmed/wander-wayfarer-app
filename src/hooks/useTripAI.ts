import { useState, useCallback, useRef, useMemo } from 'react';
import { useToast } from '@/hooks/use-toast';
import { invokeUserFunction } from '@/lib/aiAuth';
import { streamAIItinerary } from '@/lib/streamAIItinerary';
import type { TripState } from '@/hooks/useTripState';
import type { AIItinerary, AIRecommendations, AIBudget } from '@/types';
import type { TripContext } from '@/lib/streamCopilot';
import { tripTitle } from '@/lib/planner/tripTitle';
import { aiTripSettings } from '@/lib/planner/tripDefaults';
import { estimateTolls, loadTollFees, type TollEstimate } from '@/lib/route-intel/tolls';

/* ------------------------------------------------------------------ */
/*  AI features: itinerary generation, stop ideas, budget              */
/* ------------------------------------------------------------------ */

export function useTripAI(state: TripState) {
  const { toast } = useToast();

  /* ---- abort controller for cancellable generation --------------- */
  const itineraryAbortRef = useRef<AbortController | null>(null);

  /* ---- AI state -------------------------------------------------- */
  const [generatingItinerary, setGeneratingItinerary] = useState(false);
  const [generatingBudget, setGeneratingBudget] = useState(false);

  const [aiItinerary, setAiItinerary] = useState<AIItinerary | null>(null);
  const [aiBudget, setAiBudget] = useState<AIBudget | null>(null);

  /* ---- AI itinerary --------------------------------------------- */
  /**
   * Stream a day-by-day itinerary. Partial days land in `aiItinerary` as they
   * arrive; resolves with the final plan, or null if it failed or was stopped.
   * The caller checks for a route and dates first.
   */
  const generateAIItinerary = useCallback(async (): Promise<AIItinerary | null> => {
    setGeneratingItinerary(true);
    setAiItinerary({ days: [] });

    // Cancel any previous in-flight generation
    itineraryAbortRef.current?.abort();
    const controller = new AbortController();
    itineraryAbortRef.current = controller;

    const outcome: { result: AIItinerary | null; failure: Error | null } = { result: null, failure: null };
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
        ...aiTripSettings(state.tripData),
      },
      {
        signal: controller.signal,
        onPartial: partial => setAiItinerary({ ...partial }),
        onDone: final => {
          outcome.result = final;
          setAiItinerary(final);
        },
        onError: err => {
          outcome.failure = err;
        },
      },
    );
    if (itineraryAbortRef.current === controller) {
      itineraryAbortRef.current = null;
      setGeneratingItinerary(false);
    }
    if (outcome.failure) throw outcome.failure;
    return outcome.result;
  }, [state.waypoints, state.tripData]);

  /** Cancel a running AI itinerary generation. */
  const abortItinerary = useCallback(() => {
    itineraryAbortRef.current?.abort();
    itineraryAbortRef.current = null;
    setGeneratingItinerary(false);
  }, []);

  /* ---- AI stop ideas --------------------------------------------- */
  /** Northeast places that suit this trip. Throws on failure. */
  const getDestinationRecommendations = useCallback(async (): Promise<AIRecommendations | null> => {
    const { startDate, endDate } = state.tripData;
    const data = await invokeUserFunction<AIRecommendations>('ai-recommend-destinations', {
      preferences: {
        travelStyle: state.tripData.vehicleType || undefined,
        budget: aiTripSettings(state.tripData).budget,
        travelers: aiTripSettings(state.tripData).travelers,
        duration:
          startDate && endDate
            ? Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24))
            : undefined,
        vehicleType: state.tripData.vehicleType || undefined,
        interests:
          'Northeast India unexplored hidden gems, biking, trekking, cultural heritage, tribal villages',
        season: startDate ? new Date(startDate).toLocaleString('en', { month: 'long' }) : undefined,
        // The route, so ideas are on the way and not repeats.
        route: state.waypoints.map(wp => wp.name).filter(Boolean),
      },
    });
    return data ?? null;
  }, [state.tripData, state.waypoints]);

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
      const tollPoints = state.routeData.distance ? state.routeData.tolls : undefined;
      const tolls: TollEstimate | null = tollPoints
        ? await loadTollFees().then((fees) => estimateTolls(tollPoints, state.tripData.vehicleType, fees)).catch(() => null)
        : null;
      const data = await invokeUserFunction<any>('ai-budget-breakdown', {
            waypoints: state.waypoints.map(wp => ({
              id: wp.id,
              name: wp.name,
              address: wp.address,
            })),
            tripData: {
              start_date: state.tripData.startDate,
              end_date: state.tripData.endDate,
              ...aiTripSettings(state.tripData),
              fuel_type: state.tripData.fuelType,
              total_distance: state.routeData.distance,
              // RR3b: the route's tolls, so the AI budget uses real fees.
              tolls: tolls ? { total: tolls.total, count: tolls.count, bike: tolls.cls === 'free' } : undefined,
            },
          }
      );
      
      if (data) {
        setAiBudget(data);
        toast({
          title: 'Budget ready',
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
  }, [state.waypoints, state.tripData, state.routeData.distance, state.routeData.tolls, toast]);

  /* ---- Build trip context for Co-Pilot --------------------------- */
  const copilotContext = useMemo<TripContext>(() => ({
    title: tripTitle(state.tripData.title, state.waypoints),
    start_date: state.tripData.startDate || undefined,
    end_date: state.tripData.endDate || undefined,
    ...aiTripSettings(state.tripData),
    fuel_type: state.tripData.fuelType,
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
    generatingBudget,

    // AI data
    aiItinerary,
    aiBudget,

    // Co-Pilot context
    copilotContext,

    // Actions
    generateAIItinerary,
    abortItinerary,
    getDestinationRecommendations,
    generateBudgetBreakdown,
  };
}

export type TripAI = ReturnType<typeof useTripAI>;
