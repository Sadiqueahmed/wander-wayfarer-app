/**
 * useHost (P5.4): a host's listings, claims, stats, enquiries and photos.
 * Ownership is `stays.owner_id`; RLS and a trigger decide what a host may change.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { stayKeys } from "@/hooks/useStays";
import type { Stay } from "@/types/stay";
import type { Tables, TablesUpdate } from "@/integrations/supabase/types";
import { resizePhoto } from "@/lib/images/resizePhoto";
import {
  MAX_PHOTOS,
  PHOTO_BUCKET,
  photosPatch,
  sinceDay,
  summarizeStats,
  type ClaimRelation,
  type EnquiryStatus,
} from "@/lib/listings/host";

export type ListingClaim = Tables<"listing_claims"> & { stays: Pick<Stay, "id" | "name" | "village" | "state"> | null };
export type HostEnquiry = Pick<
  Tables<"enquiries">,
  "id" | "reference" | "channel" | "start_date" | "end_date" | "guests" | "destination" | "drive_mode" | "message" | "created_at" | "status"
>;
export type VerificationRequest = Pick<Tables<"host_verification_requests">, "id" | "listing_id" | "status" | "reason" | "created_at">;

export const hostKeys = {
  all: ["host"] as const,
  listings: (uid: string) => ["host", "listings", uid] as const,
  claims: (uid: string) => ["host", "claims", uid] as const,
  stats: (ids: string[]) => ["host", "stats", ids] as const,
  enquiries: (id: string) => ["host", "enquiries", id] as const,
  verification: (uid: string) => ["host", "verification", uid] as const,
};

export const STATS_DAYS = 30;

export function useMyListings() {
  const { user } = useAuth();
  return useQuery({
    queryKey: hostKeys.listings(user?.id ?? ""),
    enabled: !!user,
    queryFn: async (): Promise<Stay[]> => {
      const { data, error } = await supabase.from("stays").select("*").eq("owner_id", user!.id).order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyClaims() {
  const { user } = useAuth();
  return useQuery({
    queryKey: hostKeys.claims(user?.id ?? ""),
    enabled: !!user,
    queryFn: async (): Promise<ListingClaim[]> => {
      const { data, error } = await supabase
        .from("listing_claims")
        .select("*, stays(id, name, village, state)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ListingClaim[];
    },
  });
}

/** Verified listings nobody manages yet, for the claim search. */
export function useClaimableListings(q: string) {
  const term = q.trim();
  return useQuery({
    queryKey: ["host", "claimable", term],
    enabled: term.length >= 2,
    staleTime: 60_000,
    queryFn: async (): Promise<Pick<Stay, "id" | "name" | "village" | "state" | "listing_type" | "stay_type">[]> => {
      const like = `%${term.replace(/[%_,()]/g, " ")}%`;
      const { data, error } = await supabase
        .from("stays")
        .select("id, name, village, state, listing_type, stay_type")
        .eq("status", "verified")
        .is("owner_id", null)
        .or(`name.ilike.${like},village.ilike.${like}`)
        .order("name")
        .limit(8);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useClaimListing() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: { listingId: string; phone: string; relation: ClaimRelation; note: string }) => {
      if (!user) throw new Error("Sign in to claim a listing.");
      const { error } = await supabase.from("listing_claims").insert({
        listing_id: c.listingId,
        user_id: user.id,
        phone: c.phone.trim(),
        relation: c.relation,
        note: c.note.trim() || null,
      });
      if (error?.code === "23505") throw new Error("You've already claimed this listing. We'll be in touch.");
      if (error) throw new Error("Couldn't send the claim. Someone may already manage this listing.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: hostKeys.all }),
  });
}

/** Views and enquiries over the last 30 days, per listing. */
export function useListingStats(ids: string[]) {
  return useQuery({
    queryKey: hostKeys.stats(ids),
    enabled: ids.length > 0,
    queryFn: async () => {
      const since = sinceDay(STATS_DAYS);
      const [views, enquiries] = await Promise.all([
        supabase.from("listing_views").select("listing_id, day, views").in("listing_id", ids).gte("day", since),
        supabase.from("enquiries").select("listing_id, channel, created_at").in("listing_id", ids).gte("created_at", since),
      ]);
      if (views.error) throw views.error;
      if (enquiries.error) throw enquiries.error;
      return summarizeStats({
        views: views.data ?? [],
        enquiries: (enquiries.data ?? []).filter((e): e is typeof e & { listing_id: string } => !!e.listing_id),
      });
    },
  });
}

export function useListingEnquiries(listingId: string | undefined) {
  return useQuery({
    queryKey: hostKeys.enquiries(listingId ?? ""),
    enabled: !!listingId,
    queryFn: async (): Promise<HostEnquiry[]> => {
      const { data, error } = await supabase
        .from("enquiries")
        .select("id, reference, channel, start_date, end_date, guests, destination, drive_mode, message, created_at, status")
        .eq("listing_id", listingId!)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** The host marks an enquiry replied, booked or closed. Only for their own listings (checked in the database). */
export function useSetEnquiryStatus(listingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: EnquiryStatus }) => {
      const { error } = await supabase.rpc("set_enquiry_status", { p_enquiry: id, p_status: status });
      if (error) throw new Error("Couldn't update the enquiry. Try again.");
    },
    onMutate: async ({ id, status }) => {
      const key = hostKeys.enquiries(listingId);
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<HostEnquiry[]>(key);
      qc.setQueryData<HostEnquiry[]>(key, (list) => list?.map((e) => (e.id === id ? { ...e, status } : e)));
      return { before };
    },
    onError: (_err, _vars, ctx) => qc.setQueryData(hostKeys.enquiries(listingId), ctx?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: hostKeys.enquiries(listingId) }),
  });
}

/** The host's Verified host requests, newest first (all listings). */
export function useMyVerificationRequests() {
  const { user } = useAuth();
  return useQuery({
    queryKey: hostKeys.verification(user?.id ?? ""),
    enabled: !!user,
    queryFn: async (): Promise<VerificationRequest[]> => {
      const { data, error } = await supabase
        .from("host_verification_requests")
        .select("id, listing_id, status, reason, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useRequestVerification() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ listingId, note }: { listingId: string; note: string }) => {
      if (!user) throw new Error("Sign in first.");
      const { error } = await supabase
        .from("host_verification_requests")
        .insert({ listing_id: listingId, user_id: user.id, note: note.trim() || null });
      if (error?.code === "23505") throw new Error("You've already asked. We'll be in touch.");
      if (error) throw new Error("Couldn't send the request. The listing needs to be live and yours.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: hostKeys.all }),
  });
}

function useInvalidateListing() {
  const qc = useQueryClient();
  return (_id: string) => {
    qc.invalidateQueries({ queryKey: hostKeys.all });
    qc.invalidateQueries({ queryKey: stayKeys.all }); // includes this listing's page
  };
}

export function useUpdateListing(id: string) {
  const invalidate = useInvalidateListing();
  return useMutation({
    mutationFn: async (patch: TablesUpdate<"stays">) => {
      const { error, count } = await supabase.from("stays").update(patch, { count: "exact" }).eq("id", id);
      if (error)
        throw new Error(
          error.message.startsWith("Hosts") || error.message.startsWith("Contact")
            ? error.message
            : "Couldn't save. Check your connection and try again.",
        );
      if (count === 0) throw new Error("You can't edit this listing.");
    },
    onSuccess: () => invalidate(id),
  });
}

/** Upload photos (resized), then add them to the listing. Cover = first photo. */
export function useAddPhotos(listing: Pick<Stay, "id" | "photos">) {
  const invalidate = useInvalidateListing();
  return useMutation({
    mutationFn: async (files: File[]) => {
      const room = MAX_PHOTOS - listing.photos.length;
      if (room <= 0) throw new Error(`A listing can have ${MAX_PHOTOS} photos. Remove one first.`);
      const uploaded: string[] = [];
      try {
        for (const file of files.slice(0, room)) {
          const blob = await resizePhoto(file);
          const path = `${listing.id}/${crypto.randomUUID()}.jpg`;
          const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg" });
          if (error) throw new Error("A photo didn't upload. Check your connection and try again.");
          uploaded.push(path);
        }
        const { error } = await supabase
          .from("stays")
          .update(photosPatch([...listing.photos, ...uploaded]))
          .eq("id", listing.id);
        if (error) throw new Error("The photos uploaded but couldn't be added. Try again.");
      } catch (err) {
        if (uploaded.length) void supabase.storage.from(PHOTO_BUCKET).remove(uploaded);
        throw err;
      }
      return { added: uploaded.length, skipped: Math.max(0, files.length - room) };
    },
    onSuccess: () => invalidate(listing.id),
  });
}

/** Reorder or remove photos; removed files are deleted from storage afterwards. */
export function useSetPhotos(listing: Pick<Stay, "id" | "photos">) {
  const invalidate = useInvalidateListing();
  return useMutation({
    mutationFn: async (next: string[]) => {
      const { error } = await supabase.from("stays").update(photosPatch(next)).eq("id", listing.id);
      if (error) throw new Error("Couldn't update the photos. Try again.");
      const removed = listing.photos.filter((p) => !next.includes(p));
      if (removed.length) void supabase.storage.from(PHOTO_BUCKET).remove(removed);
    },
    onSuccess: () => invalidate(listing.id),
  });
}

const VIEWED_KEY = "tw-viewed-listings";

/** Count one view per listing per browser session (verified listings only; hosts' own views aren't counted). */
export function recordListingView(id: string) {
  try {
    const seen: string[] = JSON.parse(sessionStorage.getItem(VIEWED_KEY) ?? "[]");
    if (seen.includes(id)) return;
    sessionStorage.setItem(VIEWED_KEY, JSON.stringify([...seen, id].slice(-200)));
  } catch {
    // Storage blocked: still count it.
  }
  void supabase.rpc("record_listing_view", { p_listing: id }).then(({ error }) => {
    if (error) console.warn("[listing views]", error.message);
  });
}
