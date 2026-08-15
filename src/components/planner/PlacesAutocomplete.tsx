import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { MapPin, Search, Clock, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getGoogleMapsLoader, isGoogleMapsConfigured, isValidCoordinate } from '@/config/googleMaps';
import { supabase } from '@/integrations/supabase/client';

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
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

const PlacesAutocomplete: React.FC<PlacesAutocompleteProps> = ({
  value,
  onChange,
  onPlaceSelect,
  onManualResolve,
  placeholder = "Search for a location...",
  className,
  isGeocoding = false
}) => {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [showPredictions, setShowPredictions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [resolving, setResolving] = useState(false);
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const placesLibRef = useRef<any>(null);
  const sessionTokenRef = useRef<any>(null);

  useEffect(() => {
    if (!isGoogleMapsConfigured) {
      setMapsError(true);
      return;
    }

    let cancelled = false;

    getGoogleMapsLoader()
      .then(async () => {
        if (cancelled || !window.google) return;
        try {
          const placesLib: any = await (window.google.maps as any).importLibrary('places');
          placesLibRef.current = placesLib;
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
          geocoderRef.current = new window.google.maps.Geocoder();
          setMapsReady(true);
          setMapsError(false);
        } catch (err) {
          console.error('[PlacesAutocomplete] Failed to load places library', err);
          setMapsError(true);
        }
      })
      .catch(() => {
        if (!cancelled) setMapsError(true);
      });

    const stored = localStorage.getItem('recentLocationSearches');
    if (stored) setRecentSearches(JSON.parse(stored));

    return () => { cancelled = true; };
  }, []);

  const saveRecentSearch = useCallback((description: string) => {
    const updated = [description, ...recentSearches.filter(s => s !== description)].slice(0, 5);
    setRecentSearches(updated);
    localStorage.setItem('recentLocationSearches', JSON.stringify(updated));
  }, [recentSearches]);

  // Edge-function geocoding fallback (server-side Google key)
  const edgeFunctionGeocode = useCallback((placeId: string, description: string) => {
    supabase.functions.invoke('geocoding', { body: { placeId } })
      .then(({ data, error }) => {
        setResolving(false);
        if (!error && data?.results?.[0]?.geometry?.location) {
          const { lat, lng } = data.results[0].geometry.location;
          const address = data.results[0].formatted_address || description;
          onPlaceSelect({ placeId, address, lat, lng });
          saveRecentSearch(description);
          setShowPredictions(false);
        } else {
          console.error('Edge-function geocode failed:', error || data?.status);
        }
      })
      .catch(() => setResolving(false));
  }, [onPlaceSelect, saveRecentSearch]);

  // Fallback geocoding using client-side Geocoder
  const fallbackGeocode = useCallback((placeId: string, description: string) => {
    if (!geocoderRef.current) {
      // No client geocoder — try edge function
      edgeFunctionGeocode(placeId, description);
      return;
    }

    geocoderRef.current.geocode({ placeId }, (results, status) => {
      if (status === 'OK' && results?.[0]?.geometry?.location) {
        setResolving(false);
        const lat = results[0].geometry.location.lat();
        const lng = results[0].geometry.location.lng();
        const address = results[0].formatted_address || description;
        onPlaceSelect({ placeId, address, lat, lng });
        saveRecentSearch(description);
        setShowPredictions(false);
      } else {
        // Client geocoder failed — try edge function as last resort
        console.warn('Client Geocoder failed, trying edge function');
        edgeFunctionGeocode(placeId, description);
      }
    });
  }, [onPlaceSelect, saveRecentSearch, edgeFunctionGeocode]);

  const getPlaceDetails = useCallback(async (placeId: string, description: string) => {
    setResolving(true);

    const placesLib = placesLibRef.current;
    if (!placesLib?.Place) {
      fallbackGeocode(placeId, description);
      return;
    }

    try {
      const place = new placesLib.Place({ id: placeId });
      await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
      const loc = place.location;
      if (!loc) throw new Error('No location returned');
      const lat = typeof loc.lat === 'function' ? loc.lat() : loc.lat;
      const lng = typeof loc.lng === 'function' ? loc.lng() : loc.lng;
      if (!isValidCoordinate(lat, lng)) throw new Error('Invalid coords');
      const address = place.formattedAddress || description;
      // rotate session token after a completed selection
      sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      setResolving(false);
      onPlaceSelect({ placeId, address, lat, lng });
      saveRecentSearch(description);
      setShowPredictions(false);
    } catch (err) {
      console.warn('[PlacesAutocomplete] Place.fetchFields failed, falling back', err);
      fallbackGeocode(placeId, description);
    }
  }, [onPlaceSelect, saveRecentSearch, fallbackGeocode]);

  const fetchPredictions = useCallback(async (query: string) => {
    const placesLib = placesLibRef.current;
    if (query.length < 2) {
      setPredictions([]);
      return;
    }
    try {
      if (!placesLib?.AutocompleteSuggestion) throw new Error('Browser Places library unavailable');
      const { suggestions } = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: query,
        sessionToken: sessionTokenRef.current,
        region: 'IN',
      });
      const mapped: Prediction[] = (suggestions || [])
        .map((s: any) => s.placePrediction)
        .filter(Boolean)
        .map((p: any) => ({
          place_id: p.placeId,
          description: p.text?.text ?? '',
          structured_formatting: {
            main_text: p.mainText?.text ?? p.text?.text ?? '',
            secondary_text: p.secondaryText?.text ?? '',
          },
        }));
      setPredictions(mapped);
      setShowPredictions(true);
      setSelectedIndex(-1);
    } catch (err) {
      console.warn('[PlacesAutocomplete] Browser suggestions failed; using secure fallback', err);
      const { data, error } = await supabase.functions.invoke('places-autocomplete', {
        body: { input: query },
      });
      if (error) {
        setPredictions([]);
        return;
      }
      const mapped: Prediction[] = (data?.suggestions ?? [])
        .map((suggestion: any) => suggestion.placePrediction)
        .filter(Boolean)
        .map((prediction: any) => ({
          place_id: prediction.placeId,
          description: prediction.text?.text ?? '',
          structured_formatting: {
            main_text: prediction.structuredFormat?.mainText?.text ?? prediction.text?.text ?? '',
            secondary_text: prediction.structuredFormat?.secondaryText?.text ?? '',
          },
        }));
      setPredictions(mapped);
      setShowPredictions(true);
      setSelectedIndex(-1);
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    onChange(newValue);
    if (newValue.trim()) {
      fetchPredictions(newValue);
    } else {
      setPredictions([]);
      setShowPredictions(false);
    }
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
        setSelectedIndex(prev => prev < predictions.length - 1 ? prev + 1 : prev);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => prev > 0 ? prev - 1 : -1);
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && predictions[selectedIndex]) {
          const prediction = predictions[selectedIndex];
          onChange(prediction.description);
          getPlaceDetails(prediction.place_id, prediction.description);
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

  const handlePredictionClick = (prediction: Prediction) => {
    onChange(prediction.description);
    getPlaceDetails(prediction.place_id, prediction.description);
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
    setTimeout(() => setShowPredictions(false), 200);
  };

  const isLoading = resolving || isGeocoding;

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
          placeholder={mapsError ? "Type & select, or use map picker" : placeholder}
          className={cn("pl-10", isLoading && "pr-8 animate-pulse", className)}
          disabled={isLoading}
        />
      </div>

      {showPredictions && (predictions.length > 0 || recentSearches.length > 0) && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border rounded-md shadow-lg max-h-60 overflow-y-auto">
          {predictions.length > 0 ? (
            predictions.map((prediction, index) => (
              <button
                key={prediction.place_id}
                onClick={() => handlePredictionClick(prediction)}
                className={cn(
                  "w-full text-left px-4 py-3 hover:bg-muted transition-colors flex items-center space-x-3",
                  selectedIndex === index && "bg-muted"
                )}
              >
                <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">
                    {prediction.structured_formatting.main_text}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {prediction.structured_formatting.secondary_text}
                  </div>
                </div>
              </button>
            ))
          ) : recentSearches.length > 0 && (
            <>
              <div className="px-4 py-2 text-xs font-medium text-muted-foreground border-b">
                Recent Searches
              </div>
              {recentSearches.map((search, index) => (
                <button
                  key={index}
                  onClick={() => handleRecentSearchClick(search)}
                  className="w-full text-left px-4 py-3 hover:bg-muted transition-colors flex items-center space-x-3"
                >
                  <Clock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 text-sm truncate">{search}</div>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default PlacesAutocomplete;
