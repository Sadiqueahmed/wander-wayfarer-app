import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { MapPin, Search, Clock, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getGoogleMapsLoader, isGoogleMapsConfigured, isValidCoordinate } from '@/config/googleMaps';
import { supabase } from '@/integrations/supabase/client';
import {
  loadPlaceHistory,
  savePlaceHistory,
  matchHistory,
  type PlaceHistoryEntry,
} from './placeHistory';

interface PlacesAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onPlaceSelect: (place: { placeId: string; address: string; lat: number; lng: number }) => void;
  onManualResolve?: () => void;
  placeholder?: string;
  className?: string;
  isGeocoding?: boolean;
}

interface Prediction {
  place_id: string;
  description: string;
  main_text: string;
  secondary_text: string;
}

type Row =
  | { kind: 'history'; entry: PlaceHistoryEntry }
  | { kind: 'prediction'; prediction: Prediction };

const DEBOUNCE_MS = 250;

/** Bolds the portion of `text` that matches `query`, like Google Maps suggestions. */
const Highlighted: React.FC<{ text: string; query: string; className?: string }> = ({
  text,
  query,
  className,
}) => {
  const q = query.trim();
  if (!q || !text) return <span className={className}>{text}</span>;
  const index = text.toLowerCase().indexOf(q.toLowerCase());
  if (index === -1) return <span className={className}>{text}</span>;
  return (
    <span className={className}>
      {text.slice(0, index)}
      <strong className="font-semibold text-foreground">{text.slice(index, index + q.length)}</strong>
      {text.slice(index + q.length)}
    </span>
  );
};

const PlacesAutocomplete: React.FC<PlacesAutocompleteProps> = ({
  value,
  onChange,
  onPlaceSelect,
  onManualResolve,
  placeholder = 'Search for a location...',
  className,
  isGeocoding = false,
}) => {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [showPredictions, setShowPredictions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [history, setHistory] = useState<PlaceHistoryEntry[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [mapsError, setMapsError] = useState(false);
  const [query, setQuery] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const placesLibRef = useRef<any>(null);
  const sessionTokenRef = useRef<any>(null);
  const requestIdRef = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isGoogleMapsConfigured) {
      setMapsError(true);
    } else {
      let cancelled = false;
      getGoogleMapsLoader()
        .then(async () => {
          if (cancelled || !window.google) return;
          try {
            const placesLib: any = await (window.google.maps as any).importLibrary('places');
            placesLibRef.current = placesLib;
            sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
            geocoderRef.current = new window.google.maps.Geocoder();
            setMapsError(false);
          } catch (err) {
            console.error('[PlacesAutocomplete] Failed to load places library', err);
            setMapsError(true);
          }
        })
        .catch(() => {
          if (!cancelled) setMapsError(true);
        });
      // eslint-disable-next-line consistent-return
      return () => {
        cancelled = true;
      };
    }
  }, []);

  useEffect(() => {
    setHistory(loadPlaceHistory());
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  const commitHistory = useCallback((entry: PlaceHistoryEntry) => {
    setHistory(savePlaceHistory(entry));
  }, []);

  // ---- resolution chain -----------------------------------------------------

  const edgeFunctionGeocode = useCallback(
    (prediction: Prediction) => {
      supabase.functions
        .invoke('geocoding', { body: { placeId: prediction.place_id } })
        .then(({ data, error }) => {
          setResolving(false);
          const location = data?.results?.[0]?.geometry?.location;
          if (!error && location) {
            const address = data.results[0].formatted_address || prediction.description;
            onPlaceSelect({ placeId: prediction.place_id, address, lat: location.lat, lng: location.lng });
            commitHistory({
              placeId: prediction.place_id,
              description: prediction.description,
              mainText: prediction.main_text,
              secondaryText: prediction.secondary_text,
              lat: location.lat,
              lng: location.lng,
              address,
            });
            setShowPredictions(false);
          } else {
            console.error('Edge-function geocode failed:', error || data?.status);
          }
        })
        .catch(() => setResolving(false));
    },
    [onPlaceSelect, commitHistory],
  );

  const fallbackGeocode = useCallback(
    (prediction: Prediction) => {
      if (!geocoderRef.current) {
        edgeFunctionGeocode(prediction);
        return;
      }
      geocoderRef.current.geocode({ placeId: prediction.place_id }, (results, status) => {
        const location = results?.[0]?.geometry?.location;
        if (status === 'OK' && location) {
          setResolving(false);
          const lat = location.lat();
          const lng = location.lng();
          const address = results[0].formatted_address || prediction.description;
          onPlaceSelect({ placeId: prediction.place_id, address, lat, lng });
          commitHistory({
            placeId: prediction.place_id,
            description: prediction.description,
            mainText: prediction.main_text,
            secondaryText: prediction.secondary_text,
            lat,
            lng,
            address,
          });
          setShowPredictions(false);
        } else {
          console.warn('Client Geocoder failed, trying edge function');
          edgeFunctionGeocode(prediction);
        }
      });
    },
    [onPlaceSelect, commitHistory, edgeFunctionGeocode],
  );

  const getPlaceDetails = useCallback(
    async (prediction: Prediction) => {
      setResolving(true);
      const placesLib = placesLibRef.current;
      if (!placesLib?.Place) {
        fallbackGeocode(prediction);
        return;
      }
      try {
        const place = new placesLib.Place({ id: prediction.place_id });
        await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
        const loc = place.location;
        if (!loc) throw new Error('No location returned');
        const lat = typeof loc.lat === 'function' ? loc.lat() : loc.lat;
        const lng = typeof loc.lng === 'function' ? loc.lng() : loc.lng;
        if (!isValidCoordinate(lat, lng)) throw new Error('Invalid coords');
        const address = place.formattedAddress || prediction.description;
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        setResolving(false);
        onPlaceSelect({ placeId: prediction.place_id, address, lat, lng });
        commitHistory({
          placeId: prediction.place_id,
          description: prediction.description,
          mainText: prediction.main_text,
          secondaryText: prediction.secondary_text,
          lat,
          lng,
          address,
        });
        setShowPredictions(false);
      } catch (err) {
        console.warn('[PlacesAutocomplete] Place.fetchFields failed, falling back', err);
        fallbackGeocode(prediction);
      }
    },
    [onPlaceSelect, commitHistory, fallbackGeocode],
  );

  // ---- suggestions ----------------------------------------------------------

  const runSearch = useCallback(async (search: string) => {
    const requestId = ++requestIdRef.current;
    setSearching(true);
    try {
      const { data, error } = await supabase.functions.invoke('places-autocomplete', {
        body: { input: search },
      });
      if (requestId !== requestIdRef.current) return; // stale response
      if (error) throw error;
      const mapped: Prediction[] = (data?.suggestions ?? [])
        .map((suggestion: any) => suggestion.placePrediction)
        .filter(Boolean)
        .map((prediction: any) => ({
          place_id: prediction.placeId,
          description: prediction.text?.text ?? '',
          main_text: prediction.structuredFormat?.mainText?.text ?? prediction.text?.text ?? '',
          secondary_text: prediction.structuredFormat?.secondaryText?.text ?? '',
        }));
      setPredictions(mapped);
      setSearchFailed(false);
      setSearching(false);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.warn('[PlacesAutocomplete] Secure suggestions failed', err);
      setPredictions([]);
      setSearchFailed(true);
      setSearching(false);
    }
  }, []);

  const scheduleSearch = useCallback(
    (search: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (search.trim().length < 2) {
        requestIdRef.current++;
        setPredictions([]);
        setSearching(false);
        setSearchFailed(false);
        return;
      }
      setSearching(true);
      debounceRef.current = setTimeout(() => runSearch(search.trim()), DEBOUNCE_MS);
    },
    [runSearch],
  );

  const rows = useMemo<Row[]>(() => {
    const historyRows: Row[] = matchHistory(history, query).map((entry) => ({ kind: 'history', entry }));
    const seen = new Set(historyRows.map((row) => (row as any).entry.placeId));
    const predictionRows: Row[] = predictions
      .filter((prediction) => !seen.has(prediction.place_id))
      .map((prediction) => ({ kind: 'prediction', prediction }));
    return [...historyRows, ...predictionRows];
  }, [history, predictions, query]);

  useEffect(() => {
    if (selectedIndex < 0 || !listRef.current) return;
    const node = listRef.current.querySelector<HTMLElement>(`[data-row-index="${selectedIndex}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const selectRow = useCallback(
    (row: Row) => {
      if (row.kind === 'history') {
        const { entry } = row;
        onChange(entry.address || entry.description);
        setQuery('');
        setShowPredictions(false);
        commitHistory(entry);
        onPlaceSelect({
          placeId: entry.placeId,
          address: entry.address || entry.description,
          lat: entry.lat,
          lng: entry.lng,
        });
        return;
      }
      onChange(row.prediction.description);
      setQuery('');
      setShowPredictions(false);
      setPredictions([]);
      setSelectedIndex(-1);
      getPlaceDetails(row.prediction);
    },
    [onChange, onPlaceSelect, commitHistory, getPlaceDetails],
  );

  // ---- handlers -------------------------------------------------------------

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    onChange(newValue);
    setQuery(newValue);
    setSelectedIndex(-1);
    setShowPredictions(true);
    scheduleSearch(newValue);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab') {
      setShowPredictions(false);
      return;
    }
    if (!showPredictions || rows.length === 0) {
      if (e.key === 'Enter' && value.trim()) {
        e.preventDefault();
        onManualResolve?.();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) => (prev < rows.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && rows[selectedIndex]) {
          selectRow(rows[selectedIndex]);
        } else if (value.trim()) {
          onManualResolve?.();
        }
        break;
      case 'Escape':
        setShowPredictions(false);
        setSelectedIndex(-1);
        break;
    }
  };

  const handleFocus = () => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    setQuery(value);
    setShowPredictions(true);
    if (value.trim()) scheduleSearch(value);
  };

  const handleBlur = () => {
    blurTimerRef.current = setTimeout(() => setShowPredictions(false), 250);
  };

  const isLoading = resolving || isGeocoding;
  const trimmedQuery = query.trim();
  const showEmptyState = !searching && rows.length === 0 && trimmedQuery.length >= 2;

  return (
    <div className="relative">
      <div className="relative">
        {isLoading ? (
          <Loader2 className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-primary animate-spin" />
        ) : mapsError ? (
          <AlertCircle className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-destructive" />
        ) : (
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        )}
        <Input
          ref={inputRef}
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={showPredictions}
          aria-autocomplete="list"
          className={cn('pl-10', isLoading && 'pr-8 animate-pulse', className)}
          disabled={isLoading}
        />
      </div>

      {showPredictions && (rows.length > 0 || searching || showEmptyState || searchFailed) && (
        <div
          ref={listRef}
          className="absolute top-full left-0 right-0 z-50 mt-1 bg-popover border rounded-md shadow-lg max-h-64 overflow-y-auto"
        >
          {rows.map((row, index) => {
            const isHistory = row.kind === 'history';
            const main = isHistory ? row.entry.mainText || row.entry.description : row.prediction.main_text;
            const secondary = isHistory ? row.entry.secondaryText : row.prediction.secondary_text;
            const key = isHistory ? `h-${row.entry.placeId}-${index}` : `p-${row.prediction.place_id}`;
            return (
              <button
                key={key}
                type="button"
                data-row-index={index}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectRow(row)}
                onMouseEnter={() => setSelectedIndex(index)}
                className={cn(
                  'w-full text-left px-4 py-3 hover:bg-muted transition-colors flex items-center space-x-3',
                  selectedIndex === index && 'bg-muted',
                )}
              >
                {isHistory ? (
                  <Clock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                ) : (
                  <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm truncate text-muted-foreground">
                    <Highlighted text={main} query={trimmedQuery} />
                  </div>
                  {secondary && (
                    <div className="text-xs text-muted-foreground/80 truncate">
                      <Highlighted text={secondary} query={trimmedQuery} />
                    </div>
                  )}
                </div>
              </button>
            );
          })}

          {searching && (
            <div className="px-4 py-3 flex items-center gap-3 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Searching places…
            </div>
          )}

          {!searching && showEmptyState && !searchFailed && (
            <div className="px-4 py-3 text-sm text-muted-foreground">No matching places</div>
          )}

          {!searching && searchFailed && (
            <div className="px-4 py-3 text-sm text-muted-foreground">
              Place search is unavailable right now. Press Enter to use the typed location, or pick it on the map.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PlacesAutocomplete;
