import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import {
  MapPin, Search, Clock, Loader2, AlertCircle,
  MountainSnow, ShieldCheck, Tent, TreePine, Droplets, Landmark,
  ArrowUpRight, Waves, Route
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isMapboxConfigured, MAPBOX_NOT_CONFIGURED_MESSAGE } from '@/config/mapbox';
import {
  suggestPlaces,
  retrievePlace,
  newSearchSession,
  isSuggestion,
  type SearchHit,
} from '@/lib/mapbox/geocoding';
import { isGazetteerResult } from '@/lib/mapbox/northeast-gazetteer';

interface PlacesAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onPlaceSelect: (place: { placeId: string; address: string; lat: number; lng: number }) => void;
  onManualResolve?: () => void;
  placeholder?: string;
  className?: string;
  isGeocoding?: boolean;
  /** id for the input, so a <label htmlFor> can name it. */
  inputId?: string;
  autoFocus?: boolean;
  /** Called once the input has lost focus and the suggestions have closed. */
  onBlurDone?: () => void;
}

/**
 * Returns the appropriate Lucide icon component for a gazetteer entry type.
 */
function getTypeIcon(type: string) {
  switch (type) {
    case 'pass': return MountainSnow;
    case 'valley': return TreePine;
    case 'lake': return Droplets;
    case 'waterfall': return Waves;
    case 'border': return ShieldCheck;
    case 'campsite': return Tent;
    case 'monastery': return Landmark;
    case 'bridge': return Route;
    default: return MapPin;
  }
}

/**
 * Returns the CSS color class for a permit type badge.
 */
function getPermitBadgeStyle(permit: string | false | undefined): string | null {
  if (!permit) return null;
  switch (permit) {
    case 'ILP': return 'bg-primary/10 text-primary  ';
    case 'PAP': return 'bg-river/10 text-river  ';
    case 'RAP': return 'bg-river/10 text-river dark:bg-river/20 dark:text-river-light';
    default: return 'bg-muted text-muted-foreground';
  }
}

const PlacesAutocomplete: React.FC<PlacesAutocompleteProps> = ({
  value,
  onChange,
  onPlaceSelect,
  onManualResolve,
  placeholder = 'Search for a destination...',
  className,
  inputId,
  isGeocoding = false,
  autoFocus,
  onBlurDone,
}) => {
  const [predictions, setPredictions] = useState<SearchHit[]>([]);
  /** Mapbox couldn't be reached; say so rather than showing an empty list. */
  const [searchFailed, setSearchFailed] = useState(false);
  const [retrieving, setRetrieving] = useState(false);
  /** One Search Box billing session per pick (see newSearchSession). */
  const sessionRef = useRef(newSearchSession());
  /** Only the newest search may update the list (typing fast can reorder replies). */
  const requestRef = useRef(0);
  const [showPredictions, setShowPredictions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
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
    const request = ++requestRef.current;
    setSearchFailed(false);
    if (q.length < 2) {
      setPredictions([]);
      setSearching(false);
      return;
    }

    // Two letters, or no Mapbox: our own NE list only. Search Box (billed per
    // session) starts from the third letter.
    if (!isMapboxConfigured || q.length < 3) {
      const { searchGazetteer } = await import('@/lib/mapbox/northeast-gazetteer');
      if (request !== requestRef.current) return;
      const local = searchGazetteer(q, 6);
      setPredictions(local);
      setShowPredictions(local.length > 0);
      setSelectedIndex(-1);
      setSearching(false);
      return;
    }

    setSearching(true);
    try {
      const { hits, failed } = await suggestPlaces(q, { sessionToken: sessionRef.current });
      if (request !== requestRef.current) return;
      setPredictions(hits);
      setSearchFailed(failed);
      setShowPredictions(hits.length > 0);
      setSelectedIndex(-1);
    } catch (err) {
      if (request !== requestRef.current) return;
      console.error('[PlacesAutocomplete] search error:', err);
      setPredictions([]);
      setSearchFailed(true);
    } finally {
      if (request === requestRef.current) setSearching(false);
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    onChange(newValue);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    if (newValue.trim()) {
      debounceTimerRef.current = setTimeout(() => {
        fetchPredictions(newValue);
      }, 250);
    } else {
      requestRef.current++;
      setPredictions([]);
      setShowPredictions(false);
      setSearchFailed(false);
    }
  };

  const handleSelectResult = async (hit: SearchHit) => {
    let result = hit;
    if (isSuggestion(hit)) {
      setRetrieving(true);
      const got = await retrievePlace(hit, sessionRef.current);
      setRetrieving(false);
      if (!got) {
        setSearchFailed(true);
        return;
      }
      result = got;
    }
    if (isSuggestion(result)) return;
    // The pick ends this billing session; the next search starts a new one.
    sessionRef.current = newSearchSession();
    requestRef.current++;
    setSearchFailed(false);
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
    if (!showPredictions) {
      if (e.key === 'Enter' && value.trim()) {
        e.preventDefault();
        onManualResolve?.();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = prev < predictions.length - 1 ? prev + 1 : prev;
          scrollToIndex(next);
          return next;
        });
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = prev > 0 ? prev - 1 : -1;
          if (next >= 0) scrollToIndex(next);
          return next;
        });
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

  /** Scroll the dropdown to ensure the highlighted item is visible */
  const scrollToIndex = (index: number) => {
    if (!listRef.current) return;
    const items = listRef.current.querySelectorAll('[data-autocomplete-item]');
    items[index]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  const handleRecentSearchClick = (search: string) => {
    onChange(search);
    fetchPredictions(search);
  };

  const handleFocus = () => {
    if (value.trim()) {
      fetchPredictions(value);
    } else if (recentSearches.length > 0) {
      setShowPredictions(true);
    }
  };

  const handleBlur = () => {
    setTimeout(() => {
      setShowPredictions(false);
      onBlurDone?.();
    }, 200);
  };

  const isLoading = searching || retrieving || isGeocoding;
  const isMissingConfig = !isMapboxConfigured;

  return (
    <div className="relative">
      <div className="relative">
        {isLoading ? (
          <Loader2 className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-primary animate-spin" />
        ) : isMissingConfig ? (
          <span title={MAPBOX_NOT_CONFIGURED_MESSAGE}>
            <AlertCircle className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-primary" />
          </span>
        ) : (
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        )}
        <Input
          ref={inputRef}
          id={inputId}
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          onBlur={handleBlur}
          autoFocus={autoFocus}
          placeholder={isMissingConfig ? 'Mapbox token needed in .env' : placeholder}
          className={cn('pl-10', isLoading && 'pr-8 animate-pulse', className)}
          role="combobox"
          aria-expanded={showPredictions}
          aria-autocomplete="list"
          aria-controls="autocomplete-listbox"
        />
      </div>

      {searchFailed && (
        <p role="status" className="mt-1 flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
          Search isn’t working right now. Check your signal and try again.
        </p>
      )}

      {showPredictions && (predictions.length > 0 || recentSearches.length > 0) && (
        <div
          ref={listRef}
          id="autocomplete-listbox"
          role="listbox"
          className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border border-border/60 rounded-lg shadow-xl max-h-72 overflow-y-auto backdrop-blur-sm"
        >
          {predictions.length > 0 ? (
            predictions.map((prediction, index) => {
              const isGaz = !isSuggestion(prediction) && isGazetteerResult(prediction);
              const Icon = isGaz ? getTypeIcon(prediction.meta.type) : MapPin;
              const permitStyle = isGaz ? getPermitBadgeStyle(prediction.meta.permitRequired) : null;

              return (
                <button
                  key={prediction.id}
                  type="button"
                  data-autocomplete-item
                  role="option"
                  aria-selected={selectedIndex === index}
                  onClick={() => handleSelectResult(prediction)}
                  className={cn(
                    'w-full text-left px-4 py-3 hover:bg-muted/70 transition-colors flex items-start gap-3 border-b border-border/20 last:border-b-0',
                    selectedIndex === index && 'bg-muted/70'
                  )}
                >
                  <div className={cn(
                    'mt-0.5 flex-shrink-0 rounded-md p-1.5',
                    isGaz ? 'bg-primary/10 text-primary' : 'text-muted-foreground'
                  )}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm truncate">{prediction.name}</span>
                      {isGaz && prediction.meta.altitude && (
                        <span className="flex-shrink-0 text-[11px] font-mono tabular-nums font-semibold text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">
                          {prediction.meta.altitude.toLocaleString()} ft
                        </span>
                      )}
                      {permitStyle && (
                        <span className={cn(
                          'flex-shrink-0 text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded',
                          permitStyle
                        )}>
                          {isGaz && prediction.meta.permitRequired}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground truncate mt-0.5">
                      {prediction.address}
                    </div>
                    {isGaz && prediction.meta.note && (
                      <div className="text-[11px] text-muted-foreground truncate mt-0.5 italic">
                        {prediction.meta.note}
                      </div>
                    )}
                  </div>
                  {isGaz && (
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0 mt-1" />
                  )}
                </button>
              );
            })
          ) : recentSearches.length > 0 ? (
            <>
              <div className="px-4 py-2 text-xs font-medium text-muted-foreground border-b border-border/30 uppercase tracking-wider">
                Recent Searches
              </div>
              {recentSearches.map((search, index) => (
                <button
                  key={index}
                  type="button"
                  data-autocomplete-item
                  onClick={() => handleRecentSearchClick(search)}
                  className="w-full text-left px-4 py-3 hover:bg-muted/70 transition-colors flex items-center gap-3"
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
