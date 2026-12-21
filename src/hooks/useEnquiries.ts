/**
 * useEnquiries (P5.3): open a call or WhatsApp chat with a host, and log the
 * enquiry for signed-in travellers. The chat opens first, inside the tap, so
 * pop-up blockers allow it and a failed log never stops anyone reaching a host.
 */
import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  contactOf,
  enquiryMessage,
  enquiryRow,
  newReference,
  whatsappUrl,
  type ContactableListing,
  type EnquiryChannel,
  type EnquiryDetails,
} from "@/lib/listings/enquiry";
import { track } from "@/lib/telemetry/analytics";

export interface MyEnquiry {
  id: string;
  reference: string;
  channel: EnquiryChannel | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
}

export const enquiryKeys = {
  mine: (listingId: string) => ["enquiries", "mine", listingId] as const,
};

/** Contact for one listing (or none yet, e.g. before an agency is picked). */
export function useContactHost(listing: ContactableListing | null) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { phone, whatsapp } = listing ? contactOf(listing) : { phone: null, whatsapp: null };

  const log = useCallback(
    (channel: EnquiryChannel, details: EnquiryDetails, reference: string) => {
      if (!user || !listing) return;
      void supabase
        .from("enquiries")
        .insert(enquiryRow(listing, user.id, channel, details, reference))
        .then(({ error }) => {
          if (error) console.warn("[enquiries] not logged:", error.message);
          else qc.invalidateQueries({ queryKey: enquiryKeys.mine(listing.id) });
        });
    },
    [user, listing, qc],
  );

  /**
   * Opens WhatsApp with the message filled in; returns the reference (signed in) or null.
   * `text` writes the message itself (Ask the host, S3); it gets the reference to quote.
   */
  const openWhatsApp = useCallback(
    (details: EnquiryDetails = {}, text?: (reference: string | null) => string): string | null => {
      if (!whatsapp || !listing) return null;
      const reference = user ? newReference() : null;
      const message = text ? text(reference) : enquiryMessage(listing, details, reference);
      window.open(whatsappUrl(whatsapp, message), "_blank", "noopener,noreferrer");
      track("stay_contact", { channel: "whatsapp" });
      if (reference) log("whatsapp", details, reference);
      return reference;
    },
    [whatsapp, user, listing, log],
  );

  /** For a tel: link's onClick: logs the call and lets the link dial. */
  const onCall = useCallback(() => {
    if (phone) track("stay_contact", { channel: "call" });
    if (phone && user) log("call", {}, newReference());
  }, [phone, user, log]);

  return { phone, whatsapp, signedIn: !!user, openWhatsApp, onCall };
}

/** The signed-in traveller's own enquiries to one listing, newest first. */
export function useMyEnquiries(listingId: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: enquiryKeys.mine(listingId),
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<MyEnquiry[]> => {
      const { data, error } = await supabase
        .from("enquiries")
        .select("id, reference, channel, start_date, end_date, created_at")
        .eq("listing_id", listingId)
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return (data ?? []) as MyEnquiry[];
    },
  });
}
