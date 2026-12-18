/**
 * Moments for the whole app: which faces get a ring, and one player any ringed
 * face can open. The moments query only runs for a signed-in rider while
 * something on screen wants it (a ring or the Moments row), so pages without
 * faces cost nothing.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { STORIES_KEY, fetchStories, type Story } from "@/hooks/useStories";
import { firstUnseenIndex, liveMomentsOf, momentRing, type MomentRingState } from "@/lib/community/moments";
import MomentViewer from "./MomentViewer";

interface MomentsValue {
  /** Register interest while mounted, so the query runs. */
  want: () => () => void;
  moments: Story[];
  ringFor: (userId: string | null | undefined) => MomentRingState;
  openMoments: (userId: string) => void;
}

const MomentsContext = createContext<MomentsValue | null>(null);

export function MomentsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [wanted, setWanted] = useState(0);
  const [viewing, setViewing] = useState<{ stories: Story[]; index: number } | null>(null);

  const query = useQuery({
    queryKey: STORIES_KEY,
    queryFn: fetchStories,
    enabled: !!user && wanted > 0,
    staleTime: 60_000,
  });
  const moments = useMemo(() => query.data ?? [], [query.data]);

  const markViewed = useMutation({
    mutationFn: async (storyId: string) => {
      if (!user) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any).from("story_views").insert({ story_id: storyId, viewer_id: user.id });
    },
    // Grey the ring straight away, without refetching every moment on each view.
    onMutate: (storyId: string) => {
      qc.setQueryData<Story[]>(STORIES_KEY, (list) => list?.map((s) => (s.id === storyId ? { ...s, has_viewed: true } : s)));
    },
  });

  const want = useCallback(() => {
    setWanted((n) => n + 1);
    return () => setWanted((n) => n - 1);
  }, []);

  const ringFor = useCallback((userId: string | null | undefined) => momentRing(moments, userId), [moments]);

  const openMoments = useCallback(
    (userId: string) => {
      const list = liveMomentsOf(moments, userId);
      if (!list.length) return;
      const index = firstUnseenIndex(list);
      setViewing({ stories: list, index });
      if (!list[index].has_viewed) markViewed.mutate(list[index].id);
    },
    [moments, markViewed],
  );

  const value = useMemo(() => ({ want, moments, ringFor, openMoments }), [want, moments, ringFor, openMoments]);

  return (
    <MomentsContext.Provider value={value}>
      {children}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        {/* The player has its own close button, so the dialog's built-in one is hidden. */}
        <DialogContent appSheet={false} className="max-w-sm overflow-hidden border-0 bg-espresso p-0 [&>button:last-child]:hidden">
          <DialogTitle className="sr-only">
            {viewing ? `${viewing.stories[0].profile?.full_name || "Traveller"}'s moment` : "Moment"}
          </DialogTitle>
          {viewing && (
            <MomentViewer
              stories={viewing.stories}
              index={viewing.index}
              onAdvance={(idx) => {
                if (idx >= viewing.stories.length) {
                  setViewing(null);
                  return;
                }
                const s = viewing.stories[idx];
                if (!s.has_viewed) markViewed.mutate(s.id);
                setViewing({ ...viewing, index: idx });
              }}
              onClose={() => setViewing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </MomentsContext.Provider>
  );
}

/** Moments state; mounting a consumer turns the query on. Outside the provider it's inert. */
export function useMoments(): Omit<MomentsValue, "want"> {
  const ctx = useContext(MomentsContext);
  const want = ctx?.want;
  useEffect(() => want?.(), [want]);
  return ctx ?? { moments: [], ringFor: () => null, openMoments: () => {} };
}
