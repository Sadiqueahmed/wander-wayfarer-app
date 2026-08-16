export interface PlaceHistoryEntry {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
  lat: number;
  lng: number;
  address: string;
}

const KEY = 'recentPlaceSelections';
const MAX = 8;

export function loadPlaceHistory(): PlaceHistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry: any) =>
        entry &&
        typeof entry.description === 'string' &&
        typeof entry.lat === 'number' &&
        typeof entry.lng === 'number',
    );
  } catch {
    return [];
  }
}

export function savePlaceHistory(entry: PlaceHistoryEntry): PlaceHistoryEntry[] {
  const existing = loadPlaceHistory().filter(
    (item) => item.placeId !== entry.placeId && item.description !== entry.description,
  );
  const updated = [entry, ...existing].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(updated));
  } catch {
    /* storage full or unavailable — history is best-effort */
  }
  return updated;
}

export function matchHistory(entries: PlaceHistoryEntry[], query: string): PlaceHistoryEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries.slice(0, 5);
  return entries.filter((entry) => entry.description.toLowerCase().includes(q)).slice(0, 3);
}
