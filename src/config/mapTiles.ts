/**
 * Our own map tiles (P11.4): the hosted Northeast PMTiles file. Kept apart
 * from lib/map/ownTiles so checking "is it set up?" doesn't load the map code.
 */
export const MAP_TILES_URL: string = (import.meta.env.VITE_MAP_TILES_URL ?? "").trim();
/** An https URL, or a path on this site (handy for trying a small extract locally). */
export const isOwnTilesConfigured = /^(https:\/\/.+|\/[^/].*)\.pmtiles$/i.test(MAP_TILES_URL);
