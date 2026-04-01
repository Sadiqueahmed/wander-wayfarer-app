import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { getGoogleMapsLoader, GoogleMapsConfigError } from "@/config/googleMaps";
import {
  Search, Shield, Heart, Leaf, MapPin, Volume2,
  Snowflake, Sun, CloudRain, Mountain, Bird, Star,
  Bookmark, BookmarkCheck, ChevronLeft, ChevronRight,
  Filter, SortAsc, Compass, TreePine, Tent, Plus,
  X, ExternalLink, AlertTriangle, Globe, Backpack,
  FileCheck, ScrollText, Flower2, Skull, ThermometerSun,
  ArrowLeft, Users, Info, Navigation, Eye
} from "lucide-react";

/* ══════════════════════════════════════════
   Data — NE India Destinations & Knowledge
   ══════════════════════════════════════════ */

interface Destination {
  id: string;
  name: string;
  state: string;
  category: 'campground' | 'viewpoint' | 'trek' | 'cultural' | 'wildlife' | 'waterfall' | 'pass' | 'lake';
  lat: number;
  lng: number;
  rating: number;
  reviews: number;
  image: string;
  description: string;
  altitude?: string;
  bestTime?: string;
  difficulty?: 'easy' | 'moderate' | 'hard' | 'extreme';
  permitRequired?: boolean;
  highlights?: string[];
  nearbyFuel?: boolean;
  petFriendly?: boolean;
}

const DESTINATIONS: Destination[] = [
  // Assam
  { id: 'kaziranga', name: 'Kaziranga National Park', state: 'Assam', category: 'wildlife', lat: 26.5775, lng: 93.1711, rating: 4.8, reviews: 1243, image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=400&h=250&fit=crop', description: 'Home to the one-horned rhinoceros. UNESCO World Heritage Site with elephant safaris and jeep tours.', bestTime: 'Nov–Apr', difficulty: 'easy', highlights: ['One-horned Rhino', 'Elephant Safari', 'Bird Watching'], nearbyFuel: true, petFriendly: false },
  { id: 'majuli', name: 'Majuli River Island', state: 'Assam', category: 'cultural', lat: 26.9500, lng: 94.1650, rating: 4.5, reviews: 567, image: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=250&fit=crop', description: 'World\'s largest river island. Neo-Vaishnavite monasteries (Sattras) and traditional mask-making.', bestTime: 'Oct–Mar', difficulty: 'easy', highlights: ['Sattra Culture', 'Mask Making', 'Sunset Views'], nearbyFuel: false },

  // Meghalaya
  { id: 'living-root', name: 'Double Decker Living Root Bridge', state: 'Meghalaya', category: 'trek', lat: 25.2107, lng: 91.7162, rating: 4.9, reviews: 2100, image: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=400&h=250&fit=crop', description: 'Ancient bio-engineered bridge grown by Khasi tribes over 200 years. Trek through lush rainforest.', bestTime: 'Oct–May', difficulty: 'moderate', altitude: '80m', highlights: ['Living Root Bridge', 'Natural Pool', 'Rainforest Trek'], nearbyFuel: false, petFriendly: false },
  { id: 'dawki', name: 'Dawki — Crystal Clear Umngot River', state: 'Meghalaya', category: 'lake', lat: 25.1833, lng: 92.0167, rating: 4.7, reviews: 1850, image: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=400&h=250&fit=crop', description: 'India\'s cleanest river with crystal-clear waters. Boats appear to float in mid-air.', bestTime: 'Nov–Apr', difficulty: 'easy', highlights: ['Boating', 'India-Bangladesh Border', 'Photography'], nearbyFuel: true },
  { id: 'mawsynram', name: 'Mawsynram — Wettest Place on Earth', state: 'Meghalaya', category: 'viewpoint', lat: 25.2972, lng: 91.5822, rating: 4.3, reviews: 430, image: 'https://images.unsplash.com/photo-1433086966358-54859d0ed716?w=400&h=250&fit=crop', description: 'Receives 11,871mm of annual rainfall. Mystical living root bridges and stunning cloud formations.', bestTime: 'Oct–Feb', difficulty: 'easy', highlights: ['Extreme Rainfall', 'Cloud Views', 'Sacred Groves'] },

  // Arunachal Pradesh
  { id: 'tawang', name: 'Tawang Monastery', state: 'Arunachal Pradesh', category: 'cultural', lat: 27.5860, lng: 91.8595, rating: 4.9, reviews: 1650, image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=400&h=250&fit=crop', description: 'India\'s largest Buddhist monastery. 400-year-old gompa at 3048m with breathtaking Himalayan views.', altitude: '3048m', bestTime: 'Mar–Jun, Sep–Nov', difficulty: 'moderate', permitRequired: true, highlights: ['Buddhist Monastery', 'Sela Pass', 'War Memorial'], nearbyFuel: true },
  { id: 'ziro', name: 'Ziro Valley', state: 'Arunachal Pradesh', category: 'cultural', lat: 27.5439, lng: 93.8310, rating: 4.7, reviews: 890, image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=400&h=250&fit=crop', description: 'UNESCO World Heritage tentative site. Home to Apatani tribe and famous Ziro Music Festival.', altitude: '1688m', bestTime: 'Mar–Oct', difficulty: 'easy', permitRequired: true, highlights: ['Apatani Tribe', 'Rice Paddies', 'Ziro Festival'] },
  { id: 'sela', name: 'Sela Pass', state: 'Arunachal Pradesh', category: 'pass', lat: 27.5000, lng: 92.1000, rating: 4.6, reviews: 780, image: 'https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?w=400&h=250&fit=crop', description: 'One of India\'s highest motorable passes at 4170m. Frozen Sela Lake and snow-capped peaks.', altitude: '4170m', bestTime: 'Apr–Jun, Sep–Nov', difficulty: 'hard', permitRequired: true, highlights: ['4170m Altitude', 'Frozen Lake', 'Snow Views'] },

  // Nagaland
  { id: 'dzukou', name: 'Dzükou Valley', state: 'Nagaland', category: 'trek', lat: 25.5608, lng: 94.0722, rating: 4.8, reviews: 920, image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=250&fit=crop', description: 'The "Valley of Flowers of the East". Carpet of wildflowers in summer, stunning bamboo forests.', altitude: '2452m', bestTime: 'Jun–Sep', difficulty: 'moderate', highlights: ['Dzükou Lily', 'Bamboo Forest', 'Camping'], nearbyFuel: false },
  { id: 'hornbill', name: 'Kisama Heritage Village', state: 'Nagaland', category: 'cultural', lat: 25.6250, lng: 94.1139, rating: 4.6, reviews: 1100, image: 'https://images.unsplash.com/photo-1504457047772-27faf1c00561?w=400&h=250&fit=crop', description: 'Venue of the legendary Hornbill Festival (Dec). Showcases all Naga tribal cultures in one place.', bestTime: 'Dec', difficulty: 'easy', highlights: ['Hornbill Festival', 'Tribal Dance', 'Naga Food'] },

  // Sikkim
  { id: 'gurudongmar', name: 'Gurudongmar Lake', state: 'Sikkim', category: 'lake', lat: 28.0233, lng: 88.7167, rating: 4.9, reviews: 1400, image: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?w=400&h=250&fit=crop', description: 'Sacred high-altitude lake at 5183m. One of the highest lakes in the world with surreal blue waters.', altitude: '5183m', bestTime: 'Mar–Jun, Oct–Dec', difficulty: 'extreme', permitRequired: true, highlights: ['5183m Altitude', 'Sacred Lake', 'Snow Peaks'] },
  { id: 'pelling', name: 'Pelling — Kangchenjunga Views', state: 'Sikkim', category: 'viewpoint', lat: 27.3000, lng: 88.2333, rating: 4.5, reviews: 670, image: 'https://images.unsplash.com/photo-1454496522488-7a8e488e8606?w=400&h=250&fit=crop', description: 'Panoramic views of Mt. Kangchenjunga. Skywalk, ancient monasteries, and Rabdentse Ruins.', altitude: '2150m', bestTime: 'Oct–May', difficulty: 'easy', permitRequired: true, highlights: ['Kangchenjunga View', 'Skywalk', 'Monasteries'] },

  // Manipur
  { id: 'loktak', name: 'Loktak Lake & Keibul Lamjao', state: 'Manipur', category: 'wildlife', lat: 24.5333, lng: 93.8000, rating: 4.4, reviews: 450, image: 'https://images.unsplash.com/photo-1468276311594-df7cb65d8df6?w=400&h=250&fit=crop', description: 'World\'s only floating national park. Home to the endangered Sangai deer on floating phumdis.', bestTime: 'Oct–Mar', difficulty: 'easy', highlights: ['Floating Park', 'Sangai Deer', 'Phumdi Islands'] },

  // Mizoram
  { id: 'phawngpui', name: 'Phawngpui (Blue Mountain)', state: 'Mizoram', category: 'trek', lat: 22.6167, lng: 93.0333, rating: 4.3, reviews: 210, image: 'https://images.unsplash.com/photo-1458668383970-8ddd3927deed?w=400&h=250&fit=crop', description: 'Mizoram\'s highest peak at 2157m. Rhododendron forests and orchid-rich meadows.', altitude: '2157m', bestTime: 'Oct–Mar', difficulty: 'moderate', highlights: ['Highest Peak', 'Rhododendrons', 'Orchids'] },

  // Tripura
  { id: 'neermahal', name: 'Neermahal Water Palace', state: 'Tripura', category: 'cultural', lat: 23.5000, lng: 91.3167, rating: 4.2, reviews: 380, image: 'https://images.unsplash.com/photo-1512100356356-de1b84283e18?w=400&h=250&fit=crop', description: 'India\'s largest water palace, floating on Rudrasagar Lake. Mughal-Hindu fusion architecture.', bestTime: 'Sep–Mar', difficulty: 'easy', highlights: ['Water Palace', 'Boating', 'Light Show'] },
];

const CATEGORIES = [
  { id: 'all', label: 'All', icon: Compass },
  { id: 'campground', label: 'Camps', icon: Tent },
  { id: 'trek', label: 'Treks', icon: Mountain },
  { id: 'viewpoint', label: 'Viewpoints', icon: Eye },
  { id: 'cultural', label: 'Culture', icon: Heart },
  { id: 'wildlife', label: 'Wildlife', icon: Bird },
  { id: 'waterfall', label: 'Waterfalls', icon: TreePine },
  { id: 'pass', label: 'Passes', icon: Navigation },
  { id: 'lake', label: 'Lakes', icon: Globe },
];

const NE_STATES = [
  'All States', 'Assam', 'Meghalaya', 'Arunachal Pradesh', 'Nagaland', 'Manipur', 'Mizoram', 'Tripura', 'Sikkim'
];

const SORT_OPTIONS = ['Popularity', 'Rating', 'Name A–Z'];

const NE_STATE_VIEWPORTS: Record<string, { center: { lat: number; lng: number }; zoom: number }> = {
  Assam: { center: { lat: 26.2, lng: 92.9 }, zoom: 7 },
  Meghalaya: { center: { lat: 25.5, lng: 91.3 }, zoom: 8 },
  'Arunachal Pradesh': { center: { lat: 28.1, lng: 94.5 }, zoom: 7 },
  Nagaland: { center: { lat: 26.1, lng: 94.3 }, zoom: 8 },
  Manipur: { center: { lat: 24.8, lng: 93.9 }, zoom: 8 },
  Mizoram: { center: { lat: 23.2, lng: 92.8 }, zoom: 8 },
  Tripura: { center: { lat: 23.9, lng: 91.8 }, zoom: 8 },
  Sikkim: { center: { lat: 27.5, lng: 88.5 }, zoom: 8 },
};

const CATEGORY_COLORS: Record<string, string> = {
  campground: '#22A355', trek: '#F59E0B', viewpoint: '#3B82F6', cultural: '#EC4899',
  wildlife: '#10B981', waterfall: '#06B6D4', pass: '#EF4444', lake: '#6366F1',
};

/* ══════════════════════════════════════════
   Component
   ══════════════════════════════════════════ */
const Campendium = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Map<string, { marker: google.maps.marker.AdvancedMarkerElement; pin: HTMLDivElement }>>(new Map());
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [stateFilter, setStateFilter] = useState('All States');
  const [sort, setSort] = useState('Popularity');
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [hoveredDest, setHoveredDest] = useState<string | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  // Filter & sort
  const filtered = useMemo(() => {
    let items = DESTINATIONS.filter(d => {
      if (category !== 'all' && d.category !== category) return false;
      if (stateFilter !== 'All States' && d.state !== stateFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return d.name.toLowerCase().includes(q) || d.state.toLowerCase().includes(q) || d.description.toLowerCase().includes(q);
      }
      return true;
    });

    if (sort === 'Popularity') items.sort((a, b) => b.reviews - a.reviews);
    else if (sort === 'Rating') items.sort((a, b) => b.rating - a.rating);
    else if (sort === 'Name A–Z') items.sort((a, b) => a.name.localeCompare(b.name));

    return items;
  }, [search, category, stateFilter, sort]);

  const toggleSave = (id: string) => {
    setSaved(prev => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); toast({ title: 'Removed from saved' }); }
      else { next.add(id); toast({ title: '📌 Saved!', description: 'Added to your collection.' }); }
      return next;
    });
  };

  // ── Google Map ──
  useEffect(() => {
    let cancelled = false;
    const initMap = async () => {
      try {
        setMapError(null);
        const google = await getGoogleMapsLoader();
        if (cancelled || !mapRef.current) return;

        const map = new google.maps.Map(mapRef.current, {
          center: { lat: 26.2, lng: 92.9 },
          zoom: 6,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true,
          styles: [
            { featureType: 'poi', stylers: [{ visibility: 'off' }] },
            { featureType: 'transit', stylers: [{ visibility: 'off' }] },
            { featureType: 'water', stylers: [{ color: '#c9e8f5' }] },
            { featureType: 'landscape.natural', stylers: [{ color: '#e8f0e4' }] },
          ],
        });
        mapInstanceRef.current = map;
        setIsMapLoaded(true);
      } catch (e) {
        setIsMapLoaded(false);
        setMapError(
          e instanceof GoogleMapsConfigError
            ? e.message
            : 'We could not load the Northeast explorer map. Please verify the Google Maps API configuration.'
        );
        console.error('Map init error:', e);
      }
    };
    initMap();
    return () => { cancelled = true; };
  }, []);

  // ── Update markers ──
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isMapLoaded) return;

    // Clear old markers
    markersRef.current.forEach(({ marker }) => { marker.map = null; });
    markersRef.current.clear();

    // Create info window if not exists
    if (!infoWindowRef.current) {
      infoWindowRef.current = new google.maps.InfoWindow({ disableAutoPan: true });
    }

    filtered.forEach(dest => {
      const color = CATEGORY_COLORS[dest.category] || '#227845';

      const pin = document.createElement('div');
      pin.style.cssText = `width:32px;height:32px;background:${color};border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.3);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:14px;transition:all 0.25s ease;`;
      pin.textContent = dest.rating >= 4.7 ? '⭐' : '📍';

      // Hover on pin → show InfoWindow popup
      pin.addEventListener('mouseenter', () => {
        pin.style.transform = 'scale(1.4)';
        pin.style.zIndex = '999';
        setHoveredDest(dest.id);
        showInfoPopup(dest);
      });
      pin.addEventListener('mouseleave', () => {
        pin.style.transform = 'scale(1)';
        pin.style.zIndex = '';
        setHoveredDest(null);
        infoWindowRef.current?.close();
      });

      try {
        const marker = new google.maps.marker.AdvancedMarkerElement({
          map,
          position: { lat: dest.lat, lng: dest.lng },
          content: pin,
          title: dest.name,
        });

        marker.addListener('click', () => {
          setSelectedDest(dest);
          setPanelCollapsed(false);
        });

        markersRef.current.set(dest.id, { marker, pin });
      } catch {
        // Fallback for older API
        const marker = new google.maps.Marker({
          map,
          position: { lat: dest.lat, lng: dest.lng },
          title: dest.name,
        }) as any;
        marker.addListener('click', () => {
          setSelectedDest(dest);
          setPanelCollapsed(false);
        });
      }
    });
  }, [filtered, isMapLoaded]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isMapLoaded || selectedDest) return;

    if (stateFilter !== 'All States') {
      const viewport = NE_STATE_VIEWPORTS[stateFilter];
      if (viewport) {
        map.panTo(viewport.center);
        map.setZoom(viewport.zoom);
      }
    }

    if (filtered.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      filtered.forEach((dest) => bounds.extend({ lat: dest.lat, lng: dest.lng }));
      map.fitBounds(bounds, 48);
      google.maps.event.addListenerOnce(map, 'bounds_changed', () => {
        if (map.getZoom() && map.getZoom()! > 10) map.setZoom(10);
      });
    }
  }, [filtered, isMapLoaded, selectedDest, stateFilter]);

  // Show InfoWindow popup helper
  const showInfoPopup = useCallback((dest: Destination) => {
    const map = mapInstanceRef.current;
    const iw = infoWindowRef.current;
    if (!map || !iw) return;

    const catColor = CATEGORY_COLORS[dest.category] || '#227845';
    iw.setContent(`
      <div style="min-width:220px;max-width:280px;font-family:system-ui,sans-serif;padding:2px;">
        <img src="${dest.image}" alt="${dest.name}" style="width:100%;height:100px;object-fit:cover;border-radius:8px;margin-bottom:8px;" />
        <div style="font-weight:700;font-size:13px;margin-bottom:2px;">${dest.name}</div>
        <div style="font-size:11px;color:#888;margin-bottom:6px;">${dest.state}${dest.altitude ? ' · ' + dest.altitude : ''}</div>
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
          <span style="background:${catColor};color:#fff;font-size:9px;padding:2px 7px;border-radius:10px;font-weight:600;text-transform:uppercase;">${dest.category}</span>
          <span style="font-size:12px;">⭐ ${dest.rating}</span>
          <span style="font-size:10px;color:#999;">(${dest.reviews})</span>
          ${dest.permitRequired ? '<span style="color:#ef4444;font-size:10px;font-weight:600;">🛡️ ILP</span>' : ''}
        </div>
        <div style="font-size:11px;color:#666;line-height:1.4;">${dest.description.slice(0, 120)}${dest.description.length > 120 ? '…' : ''}</div>
      </div>
    `);
    iw.setPosition({ lat: dest.lat, lng: dest.lng });
    iw.open(map);
  }, []);

  // ── Highlight marker when hovering card in list ──
  useEffect(() => {
    markersRef.current.forEach(({ pin }, id) => {
      if (id === hoveredDest) {
        pin.style.transform = 'scale(1.5)';
        pin.style.zIndex = '999';
        pin.style.boxShadow = '0 0 0 4px rgba(34,120,69,0.4), 0 4px 12px rgba(0,0,0,0.4)';
      } else {
        pin.style.transform = 'scale(1)';
        pin.style.zIndex = '';
        pin.style.boxShadow = '0 2px 8px rgba(0,0,0,0.3)';
      }
    });

    // Show popup for hovered card
    if (hoveredDest) {
      const dest = DESTINATIONS.find(d => d.id === hoveredDest);
      if (dest) {
        showInfoPopup(dest);
        // Soft pan map toward hovered item
        mapInstanceRef.current?.panTo({ lat: dest.lat, lng: dest.lng });
      }
    } else {
      infoWindowRef.current?.close();
    }
  }, [hoveredDest, showInfoPopup]);

  // Fly to destination
  const flyTo = useCallback((dest: Destination) => {
    setSelectedDest(dest);
    mapInstanceRef.current?.panTo({ lat: dest.lat, lng: dest.lng });
    mapInstanceRef.current?.setZoom(10);
  }, []);

  /* ══════════════════════════════════════════
     Destination Card
     ══════════════════════════════════════════ */
  const DestCard = ({ dest }: { dest: Destination }) => {
    const isSaved = saved.has(dest.id);
    const isSelected = selectedDest?.id === dest.id;
    return (
      <div
        className={`group relative rounded-xl overflow-hidden border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
          isSelected ? 'border-primary shadow-lg ring-2 ring-primary/20' : 'border-transparent hover:border-primary/30'
        }`}
        onClick={() => flyTo(dest)}
        onMouseEnter={() => setHoveredDest(dest.id)}
        onMouseLeave={() => setHoveredDest(null)}
      >
        {/* Image */}
        <div className="relative h-36 overflow-hidden">
          <img src={dest.image} alt={dest.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
          {/* Overlay buttons */}
          <div className="absolute top-2 right-2 flex gap-1.5">
            <button
              onClick={(e) => { e.stopPropagation(); navigate('/plan'); }}
              className="h-8 w-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-md hover:bg-white transition-colors"
              title="Add to trip"
            >
              <Plus className="h-4 w-4 text-primary" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); toggleSave(dest.id); }}
              className="h-8 w-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-md hover:bg-white transition-colors"
              title={isSaved ? 'Remove bookmark' : 'Save'}
            >
              {isSaved ? <BookmarkCheck className="h-4 w-4 text-primary" /> : <Bookmark className="h-4 w-4 text-muted-foreground" />}
            </button>
          </div>
          {/* Category badge */}
          <div className="absolute bottom-2 left-2">
            <Badge className="text-[10px] font-semibold" style={{ background: CATEGORY_COLORS[dest.category] || '#227845', color: '#fff', border: 'none' }}>
              {dest.category.toUpperCase()}
            </Badge>
          </div>
          {/* Permit badge */}
          {dest.permitRequired && (
            <div className="absolute top-2 left-2">
              <Badge variant="destructive" className="text-[10px] gap-1">
                <Shield className="h-3 w-3" /> ILP
              </Badge>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="p-3">
          <h3 className="font-bold text-sm leading-tight line-clamp-2">{dest.name}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{dest.state}</p>
          <div className="flex items-center gap-2 mt-1.5">
            <div className="flex items-center gap-0.5">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="text-xs font-bold">{dest.rating}</span>
            </div>
            <span className="text-[10px] text-muted-foreground">({dest.reviews} reviews)</span>
          </div>
          {dest.altitude && (
            <span className="text-[10px] text-muted-foreground flex items-center gap-0.5 mt-1">
              <Mountain className="h-3 w-3" /> {dest.altitude}
            </span>
          )}
        </div>
      </div>
    );
  };

  /* ══════════════════════════════════════════
     Detail Panel (when a destination is selected)
     ══════════════════════════════════════════ */
  const DetailPanel = ({ dest }: { dest: Destination }) => (
    <div className="animate-fade-in">
      <button onClick={() => setSelectedDest(null)} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to list
      </button>

      <div className="relative rounded-xl overflow-hidden mb-4">
        <img src={dest.image} alt={dest.name} className="w-full h-48 object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        <div className="absolute bottom-3 left-3 right-3">
          <h2 className="text-white font-bold text-lg leading-tight">{dest.name}</h2>
          <p className="text-white/80 text-xs mt-0.5">{dest.state}</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Rating & Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-amber-50 text-amber-700 px-2 py-1 rounded-full">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="text-sm font-bold">{dest.rating}</span>
            </div>
            <span className="text-xs text-muted-foreground">({dest.reviews} reviews)</span>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => toggleSave(dest.id)}>
              {saved.has(dest.id) ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            </Button>
            <Button size="sm" onClick={() => navigate('/plan')}>
              <Plus className="h-4 w-4 mr-1" /> Add to Trip
            </Button>
          </div>
        </div>

        {/* Quick Info Grid */}
        <div className="grid grid-cols-2 gap-2">
          {dest.bestTime && (
            <div className="p-2.5 rounded-lg bg-muted/50 border">
              <p className="text-[10px] text-muted-foreground uppercase font-medium">Best Time</p>
              <p className="text-xs font-semibold flex items-center gap-1"><Sun className="h-3 w-3 text-amber-500" />{dest.bestTime}</p>
            </div>
          )}
          {dest.altitude && (
            <div className="p-2.5 rounded-lg bg-muted/50 border">
              <p className="text-[10px] text-muted-foreground uppercase font-medium">Altitude</p>
              <p className="text-xs font-semibold flex items-center gap-1"><Mountain className="h-3 w-3 text-primary" />{dest.altitude}</p>
            </div>
          )}
          {dest.difficulty && (
            <div className="p-2.5 rounded-lg bg-muted/50 border">
              <p className="text-[10px] text-muted-foreground uppercase font-medium">Difficulty</p>
              <p className={`text-xs font-semibold capitalize ${
                dest.difficulty === 'extreme' ? 'text-destructive' :
                dest.difficulty === 'hard' ? 'text-orange-600' :
                dest.difficulty === 'moderate' ? 'text-amber-600' : 'text-primary'
              }`}>{dest.difficulty}</p>
            </div>
          )}
          {dest.permitRequired && (
            <div className="p-2.5 rounded-lg bg-destructive/5 border border-destructive/20">
              <p className="text-[10px] text-muted-foreground uppercase font-medium">Permit</p>
              <p className="text-xs font-semibold text-destructive flex items-center gap-1"><Shield className="h-3 w-3" />ILP Required</p>
            </div>
          )}
        </div>

        {/* Description */}
        <p className="text-sm text-muted-foreground leading-relaxed">{dest.description}</p>

        {/* Highlights */}
        {dest.highlights && dest.highlights.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground mb-2">Highlights</p>
            <div className="flex flex-wrap gap-1.5">
              {dest.highlights.map((h, i) => (
                <Badge key={i} variant="outline" className="text-xs">{h}</Badge>
              ))}
            </div>
          </div>
        )}

        {/* Amenities */}
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          {dest.nearbyFuel && <span className="flex items-center gap-1">⛽ Fuel Nearby</span>}
          {dest.petFriendly && <span className="flex items-center gap-1">🐕 Pet Friendly</span>}
          {dest.petFriendly === false && <span className="flex items-center gap-1">🚫 No Pets</span>}
        </div>

        {/* Plan Trip CTA */}
        <Button className="w-full gap-2" onClick={() => navigate('/plan')}>
          <Navigation className="h-4 w-4" />
          Plan Route to {dest.name.split(' ')[0]}
        </Button>
      </div>
    </div>
  );

  /* ══════════════════════════════════════════
     Render
     ══════════════════════════════════════════ */
  return (
    <div className="h-screen w-full flex overflow-hidden bg-background">

      {/* ── Left Panel ── */}
      <div
        className={`relative flex flex-col border-r bg-background transition-all duration-300 ${
          panelCollapsed ? 'w-0 min-w-0 overflow-hidden' : 'w-[420px] min-w-[380px]'
        }`}
      >
        {/* Panel Header */}
        <div className="shrink-0 p-4 border-b space-y-3">
          {/* Logo + Back */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate('/')}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-1.5">
                <Globe className="h-5 w-5 text-primary" />
                <span className="font-bold text-sm">TripWeave</span>
              </div>
            </div>
            <span className="text-xs text-muted-foreground">{filtered.length} places</span>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search destinations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10 rounded-full bg-muted/50 border-0 focus-visible:ring-1"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* Filter + Sort row */}
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" className="text-xs gap-1.5" onClick={() => setShowFilters(!showFilters)}>
              <Filter className="h-3.5 w-3.5" /> Filter
            </Button>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <span>Sort by:</span>
              <select
                value={sort}
                onChange={e => setSort(e.target.value)}
                className="bg-transparent font-bold text-foreground border-none outline-none cursor-pointer text-xs"
              >
                {SORT_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
            {CATEGORIES.map(cat => {
              const Icon = cat.icon;
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* State Filter (shown when filters toggled) */}
          {showFilters && (
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
              {NE_STATES.map(s => (
                <button
                  key={s}
                  onClick={() => setStateFilter(s)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-all ${
                    stateFilter === s
                      ? 'bg-secondary text-secondary-foreground'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Panel Content */}
        <ScrollArea className="flex-1">
          <div className="p-3">
            {selectedDest ? (
              <DetailPanel dest={selectedDest} />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {filtered.map(dest => (
                  <DestCard key={dest.id} dest={dest} />
                ))}
                {filtered.length === 0 && (
                  <div className="col-span-2 py-16 text-center">
                    <MapPin className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="text-sm font-medium">No destinations found</p>
                    <p className="text-xs text-muted-foreground mt-1">Try adjusting your filters or search</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* ── Collapse Toggle ── */}
      <button
        onClick={() => setPanelCollapsed(!panelCollapsed)}
        className="absolute left-0 top-1/2 -translate-y-1/2 z-20 bg-background border rounded-r-lg p-1.5 shadow-md hover:bg-muted transition-colors"
        style={{ left: panelCollapsed ? 0 : 'calc(420px - 1px)' }}
      >
        {panelCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
      </button>

      {/* ── Map ── */}
      <div className="relative min-h-[500px] flex-1">
        <div ref={mapRef} className="h-full min-h-[500px] w-full" />

        {mapError && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/95 p-6 text-center">
            <div className="max-w-md space-y-2">
              <p className="text-base font-semibold text-foreground">Map unavailable</p>
              <p className="text-sm text-muted-foreground">{mapError}</p>
            </div>
          </div>
        )}

        {!isMapLoaded && !mapError && (
          <div className="absolute inset-0 flex items-center justify-center bg-muted/40 backdrop-blur-sm">
            <div className="text-center">
              <div className="mx-auto mb-2 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              <p className="text-sm text-muted-foreground">Loading explorer map...</p>
            </div>
          </div>
        )}

        {/* Map overlay controls */}
        <div className="absolute left-4 top-4 z-10">
          <div className="bg-background/90 backdrop-blur-sm rounded-lg shadow-lg px-3 py-2 flex items-center gap-2">
            <Compass className="h-4 w-4 text-primary" />
            <span className="text-xs font-bold">Northeast India Explorer</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Campendium;
