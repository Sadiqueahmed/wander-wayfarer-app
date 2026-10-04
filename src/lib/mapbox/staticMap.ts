import { MAPBOX_TOKEN, isMapboxConfigured, MAP_STYLES } from '@/config/mapbox';
import type { Waypoint } from '@/types';

export interface StaticMapOptions {
  width?: number;
  height?: number;
  retina?: boolean;
  styleId?: string; // e.g. 'outdoors-v12'
  waypoints?: Waypoint[];
  center?: [number, number]; // [lng, lat]
  zoom?: number;
}

/**
 * Builds a Mapbox Static Image URL for PDF exports and previews.
 */
export function getStaticMapUrl({
  width = 600,
  height = 300,
  retina = true,
  styleId = 'outdoors-v12',
  waypoints = [],
  center,
  zoom = 6,
}: StaticMapOptions): string {
  if (!isMapboxConfigured) {
    return '/placeholder.svg';
  }

  const validWaypoints = waypoints.filter((wp) => wp.lat !== 0 && wp.lng !== 0);

  // Markers overlay
  const overlays: string[] = [];

  validWaypoints.forEach((wp, idx) => {
    let pinColor = '3b82f6';
    let label = String(idx + 1);

    if (wp.type === 'start') {
      pinColor = '10b981';
      label = 's';
    } else if (wp.type === 'end') {
      pinColor = 'ef4444';
      label = 'e';
    }

    overlays.push(`pin-s-${label}+${pinColor}(${wp.lng},${wp.lat})`);
  });

  const overlayPart = overlays.length > 0 ? `${overlays.join(',')}/` : '';
  const scale = retina ? '@2x' : '';

  let positionPart = 'auto';
  if (center) {
    positionPart = `${center[0]},${center[1]},${zoom},0,0`;
  } else if (validWaypoints.length === 1) {
    positionPart = `${validWaypoints[0].lng},${validWaypoints[0].lat},${zoom},0,0`;
  }

  return `https://api.mapbox.com/styles/v1/mapbox/${styleId}/static/${overlayPart}${positionPart}/${width}x${height}${scale}?access_token=${MAPBOX_TOKEN}`;
}
