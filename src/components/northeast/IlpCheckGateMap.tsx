/**
 * IlpCheckGateMap — Interactive map + searchable list of Inner Line Permit (ILP)
 * check gates for Arunachal Pradesh and Nagaland, with their tourist entry
 * points / authorised ILP issuing offices.
 *
 * Data derived from the Government of Arunachal Pradesh eILP portal
 * (eilp.arunachal.gov.in) and the Government of Nagaland ILP portal
 * (ilp.nagaland.gov.in). Falls back to a list-only view if the map SDK
 * cannot load.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { escapeHtml } from "@/lib/escapeHtml";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShieldCheck, MapPin, Search, ExternalLink, Navigation, Landmark } from "lucide-react";
import { MAPBOX_STYLE, createPinMarkerEl } from "@/config/mapbox";
import { useMapbox, createMapSafely } from "@/lib/mapbox/gl";
import MapUnavailable from "@/components/maps/MapUnavailable";
import type mapboxgl from "mapbox-gl";
import {
  ILP_CHECK_GATES,
  ILP_TOURIST_PLACES,
  ILP_DISTRICTS,
  type IlpCheckGate,
} from "@/data/ilpCheckGates";
import {
  NAGALAND_CHECK_GATES,
  NAGALAND_ILP_OFFICES,
  NAGALAND_DISTRICTS,
} from "@/data/ilpCheckGatesNagaland";

const GATE_PIN =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 30 38"><path d="M15 0C7.8 0 2 5.8 2 13c0 9.2 13 25 13 25s13-15.8 13-25C28 5.8 22.2 0 15 0z" fill="#dc2626" stroke="#fff" stroke-width="2"/><rect x="9" y="9" width="12" height="3" rx="1" fill="#fff"/><rect x="13" y="12" width="4" height="9" rx="1" fill="#fff"/></svg>`
  );

const PLACE_PIN =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 30 38"><path d="M15 0C7.8 0 2 5.8 2 13c0 9.2 13 25 13 25s13-15.8 13-25C28 5.8 22.2 0 15 0z" fill="#2563eb" stroke="#fff" stroke-width="2"/><circle cx="15" cy="13" r="4.5" fill="#fff"/></svg>`
  );

const ILP_STATES = {
  arunachal: {
    label: "Arunachal Pradesh",
    center: { lat: 28.05, lng: 94.3 },
    zoom: 7,
    gates: ILP_CHECK_GATES,
    districts: ILP_DISTRICTS,
    places: ILP_TOURIST_PLACES,
    placesLabel: "Tourist places",
    placeLegend: "Tourist place",
    portal: "https://www.eilp.arunachal.gov.in/",
    credit:
      "Gate locations sourced from the Government of Arunachal Pradesh eILP portal. Carry your ILP at every gate.",
  },
  nagaland: {
    label: "Nagaland",
    center: { lat: 26.0, lng: 94.3 },
    zoom: 8,
    gates: NAGALAND_CHECK_GATES,
    districts: NAGALAND_DISTRICTS,
    places: NAGALAND_ILP_OFFICES,
    placesLabel: "ILP issuing offices",
    placeLegend: "ILP issuing office",
    portal: "https://ilp.nagaland.gov.in/",
    credit:
      "Entry checkposts and authorised issuing offices compiled from the Government of Nagaland ILP portal and Nagaland Tourism. Carry your ILP at every gate.",
  },
} as const;

export type GateStateKey = keyof typeof ILP_STATES;
type StateKey = GateStateKey;

interface Props {
  className?: string;
  /** Which state the map opens on; following it when it changes (e.g. the trip's picks). */
  initialState?: GateStateKey;
}

export default function IlpCheckGateMap({ className = "", initialState }: Props) {
  const { isLoaded, error, mapboxgl } = useMapbox();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const popupRef = useRef<mapboxgl.Popup | null>(null);

  const [stateKey, setStateKey] = useState<StateKey>(initialState ?? "arunachal");
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState<string>("all");
  const [showPlaces, setShowPlaces] = useState(true);
  const [selected, setSelected] = useState<IlpCheckGate | null>(null);

  // Follow the page when it asks for another state (trip picks, "Where it's checked").
  useEffect(() => {
    if (!initialState) return;
    setStateKey(initialState);
    setDistrict("all");
    setSelected(null);
  }, [initialState]);

  const active = ILP_STATES[stateKey];

  const gates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return active.gates.filter(
      (g) =>
        (district === "all" || g.district === district) &&
        (!q || g.name.toLowerCase().includes(q) || g.district.toLowerCase().includes(q))
    );
  }, [query, district, active]);

  const [mapReady, setMapReady] = useState(false);
  const [mapUnavailable, setMapUnavailable] = useState(false);

  // Initialise the map once
  useEffect(() => {
    if (!isLoaded || !mapboxgl || !containerRef.current || mapRef.current) return;

    const created = createMapSafely({
      container: containerRef.current,
      style: MAPBOX_STYLE,
      center: [active.center.lng, active.center.lat],
      zoom: active.zoom,
    });
    if (!created) {
      setMapUnavailable(true);
      return;
    }
    mapRef.current = created;
    mapRef.current.addControl(new mapboxgl.FullscreenControl(), 'bottom-right');
    mapRef.current.on('load', () => setMapReady(true));

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, mapboxgl]);

  // Re-center when the state switch changes
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    mapRef.current.jumpTo({ center: [active.center.lng, active.center.lat], zoom: active.zoom });
  }, [stateKey, mapReady, active]);

  // Draw markers whenever the filters change
  useEffect(() => {
    if (!mapReady || !mapboxgl || !mapRef.current) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    popupRef.current?.remove();

    const bounds = new mapboxgl.LngLatBounds();
    const map = mapRef.current;

    gates.forEach((g) => {
      const marker = new mapboxgl.Marker({ element: createPinMarkerEl(GATE_PIN), anchor: 'bottom' })
        .setLngLat([g.lng, g.lat])
        .addTo(map);
      marker.getElement().addEventListener("click", (ev) => {
        ev.stopPropagation();
        setSelected(g);
        popupRef.current?.remove();
        popupRef.current = new mapboxgl.Popup({ offset: 24 })
          .setLngLat([g.lng, g.lat])
          .setHTML(
            `<div style="font:600 13px system-ui;padding:2px 4px">${escapeHtml(g.name)} Check Gate<div style="font:400 12px system-ui;color:hsl(var(--muted-foreground));margin-top:2px">${escapeHtml(g.district)} district</div></div>`
          )
          .addTo(map);
      });
      markersRef.current.push(marker);
      bounds.extend([g.lng, g.lat]);
    });

    if (showPlaces) {
      active.places.forEach((p) => {
        const marker = new mapboxgl.Marker({ element: createPinMarkerEl(PLACE_PIN), anchor: 'bottom' })
          .setLngLat([p.lng, p.lat])
          .addTo(map);
        marker.getElement().addEventListener("click", (ev) => {
          ev.stopPropagation();
          popupRef.current?.remove();
          popupRef.current = new mapboxgl.Popup({ offset: 24 })
            .setLngLat([p.lng, p.lat])
            .setHTML(
              `<div style="font:600 13px system-ui;padding:2px 4px">${escapeHtml(p.name)}<div style="font:400 12px system-ui;color:hsl(var(--muted-foreground));margin-top:2px">${escapeHtml(
                p.entryPoint ? `Entry via ${p.entryPoint} gate` : active.placeLegend
              )}</div></div>`
            )
            .addTo(map);
        });
        markersRef.current.push(marker);
        bounds.extend([p.lng, p.lat]);
      });
    }

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, { padding: 40 });
    }
  }, [gates, showPlaces, mapReady, mapboxgl, active]);

  const focusGate = (g: IlpCheckGate) => {
    setSelected(g);
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [g.lng, g.lat], zoom: 11 });
    }
  };

  return (
    <div className={className}>
      {/* State switch */}
      <div className="inline-flex rounded-lg border bg-muted/40 p-1 mb-4">
        {(Object.keys(ILP_STATES) as StateKey[]).map((key) => (
          <Button
            key={key}
            size="sm"
            variant={stateKey === key ? "default" : "ghost"}
            aria-pressed={stateKey === key}
            className="text-xs sm:text-sm"
            onClick={() => {
              setStateKey(key);
              setDistrict("all");
              setSelected(null);
            }}
          >
            {ILP_STATES[key].label}
          </Button>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center mb-4">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a check gate or district…"
            className="pl-9"
            aria-label="Search ILP check gates"
          />
        </div>
        <Button
          variant={showPlaces ? "default" : "outline"}
          size="sm"
          className="gap-1.5 shrink-0"
          onClick={() => setShowPlaces((v) => !v)}
        >
          <Landmark className="h-3.5 w-3.5" />
          {active.placesLabel}
        </Button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-1 px-1 mb-4">
        <Button
          variant={district === "all" ? "secondary" : "ghost"}
          size="sm"
          className="text-xs shrink-0"
          onClick={() => setDistrict("all")}
        >
          All districts ({active.gates.length})
        </Button>
        {active.districts.map((d) => (
          <Button
            key={d}
            variant={district === d ? "secondary" : "ghost"}
            size="sm"
            className="text-xs whitespace-nowrap shrink-0"
            onClick={() => setDistrict(d)}
          >
            {d}
          </Button>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Map */}
        <Card className="lg:col-span-2 overflow-hidden">
          <CardContent className="p-0 relative">
            {error ? (
              <div className="h-[320px] sm:h-[460px] flex flex-col items-center justify-center text-center px-6 bg-muted/40">
                <MapPin className="h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm font-medium">Interactive map unavailable</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  All {active.gates.length} check gates are still listed alongside — tap any gate to open directions.
                </p>
              </div>
            ) : (
              <>
                <div className="relative">
                  <div ref={containerRef} className="h-[320px] sm:h-[460px] w-full" />
                  {mapUnavailable && <MapUnavailable />}
                </div>
                {!mapReady && (
                  <div className="absolute inset-0 flex items-center justify-center bg-muted/40 text-sm text-muted-foreground">
                    Loading map…
                  </div>
                )}
              </>
            )}
            {/* Legend */}
            <div className="absolute bottom-3 left-3 bg-background/95 backdrop-blur-sm rounded-lg border px-3 py-2 text-xs space-y-1 shadow-sm">
              <div className="font-semibold">Categories</div>
              <div className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-danger" /> Check gate
              </div>
              {showPlaces && (
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-river" /> {active.placeLegend}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* List */}
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary" />
                {gates.length} check gate{gates.length === 1 ? "" : "s"}
              </p>
              <a
                href={active.portal}
                target="_blank"
                rel="noopener noreferrer"
                className="-my-3 inline-flex min-h-10 items-center gap-1 text-xs text-primary hover:underline desk:my-0 desk:min-h-0"
              >
                Apply for ILP <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="max-h-[420px] overflow-y-auto divide-y">
              {gates.map((g, i) => (
                <div
                  key={`${g.district}-${g.name}-${i}`}
                  className={`py-2 px-1 flex items-start justify-between gap-2 cursor-pointer rounded ${
                    selected?.name === g.name && selected?.district === g.district ? "bg-muted" : "hover:bg-muted/60"
                  }`}
                  onClick={() => focusGate(g)}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{g.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{g.district}</p>
                  </div>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${g.lat},${g.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="-my-2 flex h-10 w-10 shrink-0 items-center justify-center text-muted-foreground hover:text-primary desk:my-0 desk:h-auto desk:w-auto desk:p-1"
                    aria-label={`Directions to ${g.name} check gate`}
                  >
                    <Navigation className="h-4 w-4" />
                  </a>
                </div>
              ))}
              {gates.length === 0 && (
                <p className="text-sm text-muted-foreground py-6 text-center">No check gate matches that search.</p>
              )}
            </div>
            <Badge variant="outline" className="mt-3 text-xs font-normal leading-snug whitespace-normal text-left">
              {active.credit}
            </Badge>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
