import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Input } from '@/components/ui/input';
import {
  MapPin, Search, Clock, Loader2, AlertCircle,
  MountainSnow, ShieldCheck, Tent, TreePine, Droplets, Landmark,
  ArrowUpRight, Waves, Route, ArrowLeft, XCircle, LocateFixed
} from 'lucide-react';
import { useBreakpoint } from '@/hooks/useBreakpoint';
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
  /** Phones open a full-screen search. Turn off inside dialogs (focus is trapped there). Default true. */
  phoneFullscreen?: boolean;
  /** Show the magnifier in the box (default). The route boxes have their own marker. Spinner/config icons still show. */
  leadingIcon?: boolean;
  /** A "Your location" row at the top of the suggestions (e.g. the trip's start): full-screen search on phones, dropdown on desktop. */
  onUseMyLocation?: () => void;
  /** Shows a spinner on the "Your location" row while finding the rider. */
  locating?: boolean;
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
  phoneFullscreen = true,
  onUseMyLocation,
  locating = false,
  leadingIcon = true,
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
  const phoneInputRef = useRef<HTMLInputElement>(null);
  /** Phones get a full-screen search (like Google Maps); a dropdown under a narrow box cuts names off. */
  const isPhone = useBreakpoint() === 'mobile' && phoneFullscreen;
  const [phoneOpen, setPhoneOpen] = useState(false);
  const closePhoneRef = useRef<() => void>(() => {});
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
    if (phoneOpen) closePhoneRef.current();
  };

  // "Your location" is keyboard item 0 when shown; search results follow it.
  const locOffset = onUseMyLocation ? 1 : 0;
  const pickMyLocation = () => {
    setShowPredictions(false);
    setSelectedIndex(-1);
    if (phoneOpen) closePhoneRef.current();
    onUseMyLocation?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (phoneOpen && e.key === 'Escape') {
      e.preventDefault();
      closePhone();
      return;
    }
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
          const next = prev < predictions.length - 1 + locOffset ? prev + 1 : prev;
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
        if (locOffset && selectedIndex === 0) {
          pickMyLocation();
        } else if (selectedIndex >= locOffset && predictions[selectedIndex - locOffset]) {
          handleSelectResult(predictions[selectedIndex - locOffset]);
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

  const closePhone = useCallback(() => {
    setPhoneOpen(false);
    setShowPredictions(false);
    setSelectedIndex(-1);
    onBlurDone?.();
  }, [onBlurDone]);

  // While the layer is open: page behind can't scroll, Escape goes back.
  useEffect(() => {
    if (!phoneOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [phoneOpen]);

  // Leaving phone width (rotate, resize) closes the layer.
  useEffect(() => {
    if (!isPhone && phoneOpen) closePhone();
  }, [isPhone, phoneOpen, closePhone]);

  closePhoneRef.current = closePhone;

  const handleRecentSearchClick = (search: string) => {
    onChange(search);
    fetchPredictions(search);
  };

  const handleFocus = () => {
    if (isPhone) {
      // Hand off to the full-screen layer, inside this tap so the keyboard opens.
      flushSync(() => setPhoneOpen(true));
      phoneInputRef.current?.focus();
    }
    if (value.trim()) {
      fetchPredictions(value);
    } else if (recentSearches.length > 0 || onUseMyLocation) {
      setShowPredictions(true);
    }
  };

  const handleBlur = () => {
    // On phones the full-screen layer owns focus; it closes with Back or a pick.
    if (isPhone) return;
    setTimeout(() => {
      setShowPredictions(false);
      onBlurDone?.();
    }, 200);
  };

  const isLoading = searching || retrieving || isGeocoding;
  const isMissingConfig = !isMapboxConfigured;
  const listOpen = showPredictions && (!!onUseMyLocation || predictions.length > 0 || recentSearches.length > 0);

  const renderRows = (large: boolean) =>
    predictions.length > 0 ? (
      predictions.map((prediction, index) => {
        const isGaz = !isSuggestion(prediction) && isGazetteerResult(prediction);
        const Icon = isGaz ? getTypeIcon(prediction.meta.type) : MapPin;
        const permitStyle = isGaz ? getPermitBadgeStyle(prediction.meta.permitRequired) : null;
        const altitude = isGaz ? prediction.meta.altitude : undefined;
        const note = isGaz ? prediction.meta.note : undefined;

        return (
          <button
            key={prediction.id}
            type="button"
            data-autocomplete-item
            role="option"
            aria-selected={selectedIndex === index + locOffset}
            // Keep focus in the box, so a tap picks before blur closes the list.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSelectResult(prediction)}
            className={cn(
              'flex w-full items-start gap-3 border-b border-border/40 text-left transition-colors last:border-b-0 hover:bg-muted/70',
              large ? 'min-h-[64px] px-4 py-3' : 'px-4 py-3',
              selectedIndex === index + locOffset && 'bg-muted/70'
            )}
          >
            <div
              className={cn(
                'flex flex-shrink-0 items-center justify-center rounded-full',
                large ? 'mt-0.5 h-9 w-9' : 'mt-0.5 h-7 w-7',
                isGaz ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
              )}
            >
              <Icon className={large ? 'h-[18px] w-[18px]' : 'h-4 w-4'} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className={cn('line-clamp-2 break-words font-medium leading-snug text-foreground', large ? 'text-base' : 'text-sm')}>
                {prediction.name}
              </div>
              {prediction.address && prediction.address !== prediction.name && (
                <div className={cn('mt-0.5 truncate text-muted-foreground', large ? 'text-sm' : 'text-xs')}>
                  {prediction.address}
                </div>
              )}
              {(altitude || permitStyle || note) && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {permitStyle && (
                    <span className={cn('rounded px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wider', permitStyle)}>
                      {isGaz && prediction.meta.permitRequired}
                    </span>
                  )}
                  {altitude && (
                    <span className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-muted-foreground">
                      {altitude.toLocaleString()} ft
                    </span>
                  )}
                  {note && <span className="line-clamp-2 basis-full text-xs leading-snug text-muted-foreground">{note}</span>}
                </div>
              )}
            </div>
            <ArrowUpRight
              className={cn('mt-1 flex-shrink-0 text-muted-foreground', large ? 'h-5 w-5' : 'h-3.5 w-3.5', !large && !isGaz && 'invisible')}
              aria-hidden="true"
            />
          </button>
        );
      })
    ) : recentSearches.length > 0 ? (
      <>
        <div className="border-b border-border/30 px-4 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Recent searches
        </div>
        {recentSearches.map((search, index) => (
          <button
            key={index}
            type="button"
            data-autocomplete-item
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleRecentSearchClick(search)}
            className={cn(
              'flex w-full items-center gap-3 border-b border-border/40 px-4 text-left transition-colors last:border-b-0 hover:bg-muted/70',
              large ? 'min-h-[56px] py-3' : 'py-3'
            )}
          >
            <Clock className={cn('flex-shrink-0 text-muted-foreground', large ? 'h-5 w-5' : 'h-4 w-4')} aria-hidden="true" />
            <div className={cn('line-clamp-2 flex-1 break-words', large ? 'text-base' : 'text-sm')}>{search}</div>
          </button>
        ))}
      </>
    ) : null;

  const failedNote = searchFailed && (
    <p role="status" className="mt-1 flex items-center gap-1.5 px-1 text-sm text-destructive">
      <AlertCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      Search isn’t working right now. Check your signal and try again.
    </p>
  );

  const leadIcon = (cls: string) =>
    isLoading ? (
      <Loader2 className={cn(cls, 'text-primary animate-spin')} aria-hidden="true" />
    ) : isMissingConfig ? (
      <span title={MAPBOX_NOT_CONFIGURED_MESSAGE}>
        <AlertCircle className={cn(cls, 'text-primary')} aria-hidden="true" />
      </span>
    ) : (
      <Search className={cn(cls, 'text-muted-foreground')} aria-hidden="true" />
    );

  const fieldProps = {
    value,
    onChange: handleInputChange,
    onKeyDown: handleKeyDown,
    placeholder: isMissingConfig ? 'Mapbox token needed in .env' : locating ? 'Finding you…' : placeholder,
    'aria-busy': locating || undefined,
    role: 'combobox' as const,
    'aria-autocomplete': 'list' as const,
    'aria-controls': 'autocomplete-listbox',
    autoComplete: 'off',
    enterKeyHint: 'search' as const,
  };

  // ─── Phone: Google-Maps-style full-screen search ───
  const phoneLayer =
    phoneOpen &&
    createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label={placeholder}
        className="fixed inset-0 z-[100] flex flex-col bg-background pt-[env(safe-area-inset-top)]"
      >
        <div className="flex items-center gap-1 border-b border-border/60 px-2 py-2">
          <button
            type="button"
            onClick={closePhone}
            aria-label="Back"
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="relative min-w-0 flex-1">
            <input
              ref={phoneInputRef}
              {...fieldProps}
              aria-expanded={listOpen}
              className="h-12 w-full rounded-full bg-muted/70 pl-4 pr-11 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/40"
            />
            <div className="pointer-events-none absolute right-11 top-1/2 -translate-y-1/2">
              {isLoading && <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />}
            </div>
            {value && (
              <button
                type="button"
                onClick={() => {
                  handleInputChange({ target: { value: '' } } as React.ChangeEvent<HTMLInputElement>);
                  phoneInputRef.current?.focus();
                }}
                aria-label="Clear"
                className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"
              >
                <XCircle className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
        {searchFailed && <div className="px-4 pt-2">{failedNote}</div>}
        <div ref={listRef} id="autocomplete-listbox" role="listbox" className="flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          {onUseMyLocation && (
            <button
              type="button"
              disabled={locating}
              onClick={() => {
                closePhone();
                onUseMyLocation();
              }}
              className="flex min-h-[56px] w-full items-center gap-3 border-b border-border/40 px-4 py-3 text-left hover:bg-muted/70 disabled:opacity-60"
            >
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                {locating ? (
                  <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
                ) : (
                  <LocateFixed className="h-[18px] w-[18px]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-base font-medium text-foreground">Your location</div>
                <div className="text-sm text-muted-foreground">Start from where you are now</div>
              </div>
            </button>
          )}
          {(predictions.length > 0 || !value.trim()) && renderRows(true)}
          {onManualResolve && value.trim().length >= 2 && !isLoading && (
            <button
              type="button"
              onClick={() => {
                closePhone();
                onManualResolve();
              }}
              className="flex min-h-[56px] w-full items-center gap-3 border-t border-border/40 px-4 py-3 text-left hover:bg-muted/70"
            >
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Search className="h-[18px] w-[18px]" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 break-words text-base font-medium">Use “{value.trim()}”</div>
                <div className="text-sm text-muted-foreground">Find it from the text as typed</div>
              </div>
            </button>
          )}
        </div>
      </div>,
      document.body
    );

  return (
    <div className="relative">
      <div className="relative">
        {(leadingIcon || isLoading || isMissingConfig) && leadIcon('absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2')}
        <Input
          ref={inputRef}
          id={inputId}
          {...fieldProps}
          onFocus={handleFocus}
          onBlur={handleBlur}
          autoFocus={autoFocus}
          className={cn(leadingIcon || isLoading || isMissingConfig ? 'pl-10' : 'pl-3', isPhone && 'text-base', isLoading && 'pr-8 animate-pulse', locating && 'pr-9', className)}
          aria-expanded={isPhone ? phoneOpen : listOpen}
        />
        {/* The phone search closes when "Your location" is tapped, so show progress in the field itself. */}
        {locating && (
          <Loader2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary" aria-hidden="true" />
        )}
      </div>

      {!phoneOpen && failedNote}

      {!isPhone && listOpen && (
        <div
          ref={listRef}
          id="autocomplete-listbox"
          role="listbox"
          className="absolute top-full left-0 right-0 z-50 mt-1 max-h-80 overflow-y-auto rounded-lg border border-border/60 bg-background shadow-xl backdrop-blur-sm"
        >
          {onUseMyLocation && (
            <button
              type="button"
              data-autocomplete-item
              role="option"
              aria-selected={selectedIndex === 0}
              disabled={locating}
              // Keep focus in the box, so a click picks before blur closes the list.
              onMouseDown={(e) => e.preventDefault()}
              onClick={pickMyLocation}
              className={cn(
                'flex w-full items-center gap-3 border-b border-border/40 px-4 py-2.5 text-left transition-colors hover:bg-muted/70 disabled:opacity-60',
                selectedIndex === 0 && 'bg-muted/70'
              )}
            >
              <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                {locating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LocateFixed className="h-4 w-4" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-foreground">Your location</div>
                {!value.trim() && <div className="text-xs text-muted-foreground">Start from where you are now</div>}
              </div>
            </button>
          )}
          {renderRows(false)}
        </div>
      )}
      {phoneLayer}
    </div>
  );
};

export default PlacesAutocomplete;
