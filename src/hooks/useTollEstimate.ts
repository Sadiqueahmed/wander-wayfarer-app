import { useEffect, useState } from "react";
import { estimateTolls, loadTollFees, type TollEstimate } from "@/lib/route-intel/tolls";
import type { TollPoint } from "@/types";

/**
 * RR3b: the tolls on a route for this vehicle. null until the fee file has
 * loaded, or when the route has no toll data (trips saved before RR3b keep
 * none until the route is worked out again).
 */
export function useTollEstimate(points: TollPoint[] | undefined, vehicleType: string): TollEstimate | null {
  const [est, setEst] = useState<TollEstimate | null>(null);
  useEffect(() => {
    if (!points) {
      setEst(null);
      return;
    }
    let live = true;
    loadTollFees()
      .then((fees) => {
        if (live) setEst(estimateTolls(points, vehicleType, fees));
      })
      .catch(() => {
        if (live) setEst(null);
      });
    return () => {
      live = false;
    };
  }, [points, vehicleType]);
  return est;
}
