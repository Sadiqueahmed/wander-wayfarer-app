import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { MapPin, Search, Clock, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isMapboxConfigured, MAPBOX_NOT_CONFIGURED_MESSAGE } from '@/config/mapbox';
import { searchPlaces, type GeocodeResult } from '@/lib/mapbox/geocoding';

interface PlacesAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onPlaceSelect: (place: { placeId: string; address: string; lat: number; lng: number }) => void;
  onManualResolve?: () => void;
  placeholder?: string;
  className?: string;
  isGeocoding?: boolean;
}

const PlacesAutocomplete: React.FC<PlacesAutocompleteProps> = ({
  value,
  onChange,
  onPlaceSelect,
  onManualResolve,
  placeholder = 'Search for a destination...',
  className,
  isGeocoding = false,
}) => {
  const [predictions, setPredictions] = useState<GeocodeResult[]>([]);
  const [showPredictions, setShowPredictions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem('recentLocationSearches');
    if (stored) {
      try {
        setRecentSearches(JSON.parse(stored));
      } catch {
        // ignore
      }
    }
  }, []);

  const saveRecentSearch = useCallback(
    (description: string) => {
      const updated = [description, ...recentSearches.filter((s) => s !== description)].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem('recentLocationSearches', JSON.stringify(updated));
    },
    [recentSearches]
  );

  const fetchPredictions = useCallback(async (query: string) => {
    const q = query.trim();
    if (q.length < 2) {
      setPredictions([]);
      setSearching(false);
      return;
    }

    if (!isMapboxConfigured) {
      setSearching(false);
      return;
    }

    setSearching(true);
    try {
      const results = await searchPlaces(q);
      setPredictions(results);
      setShowPredictions(results.length > 0);
      setSelectedIndex(-1);
    } catch (err) {
      console.error('[PlacesAutocomplete] search error:', err);
      setPredictions([]);
    } finally {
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

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    if (newValue.trim()) {
      debounceTimerRef.current = setTimeout(() => {
        fetchPredictions(newValue);
      }, 250);
    } else {
      setPredictions([]);
      setShowPredictions(false);
    }
  };

  const handleSelectResult = (result: GeocodeResult) => {
    onChange(result.address || result.name);
    onPlaceSelect({
      placeId: result.id,
      address: result.address,
      lat: result.lat,
      lng: result.lng,
    });
    saveRecentSearch(result.address || result.name);
    setShowPredictions(false);
    setPredictions([]);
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
        setSelectedIndex((prev) => (prev < predictions.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && predictions[selectedIndex]) {
          handleSelectResult(predictions[selectedIndex]);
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

  const handleRecentSearchClick = (search: string) => {
    onChange(search);
    fetchPredictions(search);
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

  const isLoading = searching || isGeocoding;
  const isMissingConfig = !isMapboxConfigured;

  return (
    <div className="relative">
      <div className="relative">
        {isLoading ? (
          <Loader2 className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-primary animate-spin" />
        ) : isMissingConfig ? (
          <span title={MAPBOX_NOT_CONFIGURED_MESSAGE}>
            <AlertCircle className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-amber-500" />
          </span>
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
          placeholder={isMissingConfig ? 'Mapbox token needed in .env' : placeholder}
          className={cn('pl-10', isLoading && 'pr-8 animate-pulse', className)}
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
                key={prediction.id}
                type="button"
                onClick={() => handleSelectResult(prediction)}
                className={cn(
                  'w-full text-left px-4 py-3 hover:bg-muted transition-colors flex items-center space-x-3',
                  selectedIndex === index && 'bg-muted'
                )}
              >
                {isHistory ? (
                  <Clock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                ) : (
                  <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">{prediction.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{prediction.address}</div>
                </div>
              </button>
            ))
          ) : recentSearches.length > 0 ? (
            <>
              <div className="px-4 py-2 text-xs font-medium text-muted-foreground border-b">
                Recent Searches
              </div>
              {recentSearches.map((search, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleRecentSearchClick(search)}
                  className="w-full text-left px-4 py-3 hover:bg-muted transition-colors flex items-center space-x-3"
                >
                  <Clock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 text-sm truncate">{search}</div>
                </button>
              ))}
            </>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default PlacesAutocomplete;
