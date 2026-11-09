import { useCallback, useEffect, useState } from "react";
import { locateForSos } from "@/lib/sos";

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
    navigator.permissions
      ?.query({ name: "geolocation" as PermissionName })
      .then((status) => {
        if (!cancelled && status.state === "granted") locate();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locate]);
  return [here, locate, failed];
}
