/**
 * Keeps the live ride card (N4) up to date while screen-off sharing is on in
 * the app. The card only changes when its words do, and at most every 20 s,
 * except that a new danger alert goes on at once. The card's SOS button opens
 * Ride Mode's SOS screen (`onSos`).
 */
import { useEffect, useRef } from "react";
import { isNative } from "@/lib/native/platform";
import { onRideCardSos, showRideCard } from "@/lib/native/rideLocation";
import { sameCard, type RideCard } from "@/lib/rideCard";

export const CARD_EVERY_MS = 20_000;

export function useRideCard(card: RideCard | null, on: boolean, onSos: () => void): void {
  const shown = useRef<RideCard | null>(null);
  const shownAt = useRef(0);
  const latest = useRef<RideCard | null>(card);
  latest.current = card;

  // The service draws its plain "sharing" notification again when it restarts.
  useEffect(() => {
    if (!on) shown.current = null;
  }, [on]);

  useEffect(() => {
    if (!on || !card || !isNative() || sameCard(shown.current, card)) return;
    const send = () => {
      const c = latest.current;
      if (!c || sameCard(shown.current, c)) return;
      shown.current = c;
      shownAt.current = Date.now();
      showRideCard(c);
    };
    const wait = card.urgent && !shown.current?.urgent ? 0 : CARD_EVERY_MS - (Date.now() - shownAt.current);
    if (wait <= 0) {
      send();
      return;
    }
    const t = setTimeout(send, wait);
    return () => clearTimeout(t);
  }, [on, card]);

  const sos = useRef(onSos);
  sos.current = onSos;
  useEffect(() => {
    if (!on || !isNative()) return;
    return onRideCardSos(() => sos.current());
  }, [on]);
}
