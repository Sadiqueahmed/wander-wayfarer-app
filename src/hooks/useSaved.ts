/**
 * useSaved (P5.8 follow-up): which stays and places the signed-in person has
 * saved, and save / unsave. One query per person feeds every Save button on
 * the page; a tap updates the screen at once and rolls back if the server
 * refuses. Signed out, a tap goes to sign-in and back.
 */
import { useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Stay } from "@/types/stay";
import { idsOf, isAlreadySaved, savedKeys, signInToSave, toggled, type SavedKind, type SavedRow } from "@/lib/saved";

async function fetchSaved(userId: string): Promise<SavedRow[]> {
  const { data, error } = await supabase
    .from("saved_items")
    .select("kind, item_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as SavedRow[];
}

export function useSaved() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const key = savedKeys.all(user?.id);

  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchSaved(user!.id),
    enabled: !!user,
    staleTime: 60_000,
  });

  const mutation = useMutation({
    mutationFn: async ({ kind, id, save }: { kind: SavedKind; id: string; save: boolean }) => {
      if (save) {
        const { error } = await supabase.from("saved_items").insert({ user_id: user!.id, kind, item_id: id });
        if (error && !isAlreadySaved(error)) throw error;
      } else {
        const { error } = await supabase.from("saved_items").delete().eq("user_id", user!.id).eq("kind", kind).eq("item_id", id);
        if (error) throw error;
      }
    },
    onMutate: async ({ kind, id }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<SavedRow[]>(key);
      qc.setQueryData<SavedRow[]>(key, toggled(before, kind, id));
      return { before };
    },
    onError: (_e, _v, ctx) => {
      qc.setQueryData(key, ctx?.before);
      toast.error("Couldn't update your saved list. Try again.");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });

  const stayIds = useMemo(() => new Set(idsOf(query.data, "stay")), [query.data]);
  const placeIds = useMemo(() => new Set(idsOf(query.data, "place")), [query.data]);

  const isSaved = useCallback(
    (kind: SavedKind, id: string) => (kind === "stay" ? stayIds : placeIds).has(id),
    [stayIds, placeIds],
  );

  const toggle = useCallback(
    (kind: SavedKind, id: string, name?: string) => {
      if (!user) {
        navigate(signInToSave(pathname, search));
        return;
      }
      const save = !isSaved(kind, id);
      mutation.mutate({ kind, id, save });
      if (save) {
        toast.success(name ? `Saved ${name}` : "Saved", {
          action: { label: "View saved", onClick: () => navigate("/saved?tab=stays") },
        });
      } else {
        toast(name ? `Removed ${name} from saved` : "Removed from saved");
      }
    },
    [user, navigate, pathname, search, isSaved, mutation],
  );

  return { rows: query.data, isLoading: query.isLoading, signedIn: !!user, isSaved, toggle };
}

/** The person's saved stays, newest save first. Stays that were removed since simply drop out. */
export function useSavedStays() {
  const { rows, isLoading: savedLoading, signedIn } = useSaved();
  const ids = useMemo(() => idsOf(rows, "stay"), [rows]);
  const query = useQuery({
    queryKey: ["saved-stays", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("stays").select("*").in("id", ids);
      if (error) throw error;
      const byId = new Map((data ?? []).map((s) => [s.id, s]));
      return ids.map((id) => byId.get(id)).filter((s): s is Stay => !!s);
    },
    placeholderData: (prev) => prev,
  });
  return {
    signedIn,
    isLoading: savedLoading || (ids.length > 0 && query.isLoading),
    stays: ids.length ? (query.data ?? []).filter((s) => ids.includes(s.id)) : [],
  };
}
