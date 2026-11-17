import { useCallback, useEffect, useState } from "react";
import { locateForSos } from "@/lib/sos";
import { locationAllowed } from "@/lib/native/geo";

export type Here = { lat: number; lng: number } | null;

/**
 * The rider's position for distances. It's found on load only if location is
 * already allowed (no prompt on page load); `locate` asks when the rider taps.
 */
export function useQuietLocation(): [Here, () => void, boolean] {
  const [here, setHere] = useState<Here>(null);
  const [failed, setFailed] = useState(false);
  const locate = useCallback(() => {
    setFailed(false);
    locateForSos()
      .then(({ lat, lng }) => setHere({ lat, lng }))
      .catch(() => {
        setHere(null);
        setFailed(true);
      });
  }, []);
  useEffect(() => {
    let cancelled = false;
    void locationAllowed().then((allowed) => {
      if (!cancelled && allowed) locate();
    });
    return () => {
      cancelled = true;
    };
  }, [locate]);
  return [here, locate, failed];
}
