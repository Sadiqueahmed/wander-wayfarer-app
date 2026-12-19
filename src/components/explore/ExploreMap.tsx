/**
 * ExploreMap (P3.1) — the places on Explore, clustered. A pin opens a place
 * card (PlacePopupCard: photo, ride time, season, Save, Plan a trip here,
 * View) and gets a ring. On desktop it's a Mapbox popup beside the pin; on
 * phones it's a bottom sheet (R1.53). Lazy-loaded so Mapbox stays out of the
 * first load. The map always shows the same filtered set as the list.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { FeatureCollection, Point } from "geojson";
import { EARTH } from "@/lib/palette";
import { DEFAULT_MAP_STYLE, MAPBOX_TOKEN, MAP_STYLES, NORTHEAST_CENTER, isMapboxConfigured } from "@/config/mapbox";
import MapUnavailable from "@/components/maps/MapUnavailable";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import type { RideFrom } from "@/lib/cafes";
import { NE_BOUNDS } from "@/lib/places";
import { LEAN_IN_ZOOM, pullProgress, type Snaps } from "@/lib/explore/sheetSnap";
import type { SheetFollower } from "@/hooks/useMapSheet";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { Sheet } from "@/components/design";
import PlacePopupCard from "./PlacePopupCard";
import { CAFE_PIN, addCafePinImages } from "./cafePin";

const SOURCE_ID = "explore-places";

/**
 * The opening glide: how much closer the map starts, and how long it takes to settle out to
 * the view. It starts closer, not further out, so every tile it shows is one the final view has
 * already loaded: nothing loads mid-glide (a glide in from further out needed new tiles and
 * stuttered on first load).
 */
const INTRO_ZOOM_IN = 0.55;
const INTRO_MS = 1100;

type Camera = { center: mapboxgl.LngLatLike; zoom: number; offset: [number, number] };

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * How far the Explore map can pan: the Northeast with room around it, so a tall phone map
 * pulled all the way down still fills with land and sea (Bangladesh, the bay, Tibet), not space.
 */
// More room south (the Bay of Bengal): the short strip centres on the places while most of the
// map's canvas sits under the list, and that canvas must stay inside the bounds too.
const EXPLORE_MAX_BOUNDS: [[number, number], [number, number]] = [
  [NE_BOUNDS.west - 5, NE_BOUNDS.south - 12],
  [NE_BOUNDS.east + 5, NE_BOUNDS.north + 6],
];

/** `slug` finds the place for its card; cafes get a cup pin (R1.45d). */
type PinProps = { slug: string; community: boolean; cafe: boolean };

/** Layers a tap on a single place can land on. */
const POINT_LAYERS = ["place-point", "cafe-point"];

function toGeoJSON(places: ExplorePlace[]): FeatureCollection<Point, PinProps> {
  return {
    type: "FeatureCollection",
    features: places
      .filter((p) => p.lngLat)
      .map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: p.lngLat as [number, number] },
        properties: {
          slug: p.slug,
          community: p.verification === "community",
          cafe: p.category === "cafe",
        },
      })),
  };
}

interface Props {
  places: ExplorePlace[];
  /**
   * Explore's phone map strip (R1.52): a strip above the list that the list's
   * sheet drags open. No zoom buttons (the Map / List pill sits in that
   * corner), no clusters (every place its own small dot), and framed tight on
   * the places, leaving room for the sheet edge.
   */
  strip?: boolean;
  /** The strip's sheet is pulled down: one finger pans the map (not two). */
  freeGestures?: boolean;
  /** The ride to a place from the rider's "Riding from", for its card. */
  rideOf?: (p: ExplorePlace) => RideFrom | null;
  /**
   * The strip's geometry (R1.53/R1.54). The map is drawn once, taller than the
   * strip, and the strip only clips it, so moving the sheet never resizes it.
   * `lift`: px of canvas above the strip's top (room for the map to slide down
   * with the sheet). `visible`: px of map showing above the list at rest.
   * `fullVisible`: that, with the list pulled all the way down. `progress`:
   * 0 at the strip, 1 pulled down (the map leans in by LEAN_IN_ZOOM).
   */
  sheetView?: SheetView;
  /** The map is on screen (after the opening glide's fade-in starts): the page can drop its loading shimmer. */
  onShown?: () => void;
}

export interface SheetView {
  lift: number;
  visible: number;
  fullVisible: number;
  progress: number;
}

/**
 * The strip map is also the sheet's `SheetFollower` (R1.54): while the sheet
 * moves, the canvas slides with it (keeping the middle of what shows in the
 * middle) and leans in a touch as the map opens, all as a CSS transform (no
 * redraw, no tiles). When the sheet rests, the camera takes that view for real
 * in one frame and the transform goes: nothing moves after you let go.
 */
const ExploreMap = forwardRef<SheetFollower, Props>(function ExploreMap(
  { places, strip = false, freeGestures = false, rideOf, sheetView, onShown },
  ref,
) {
  const stripRef = useRef(strip);
  const onShownRef = useRef(onShown);
  onShownRef.current = onShown;
  const viewRef = useRef(sheetView);
  viewRef.current = sheetView;
  // The pins have grown in (once per visit).
  const grown = useRef(false);
  // The rider panned or zoomed since the last framing: leave their view alone.
  const userMoved = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const placesRef = useRef(places);
  placesRef.current = places;
  // Desktop: the open popup's place and the element React renders the card into.
  const [popup, setPopup] = useState<{ place: ExplorePlace; node: HTMLDivElement } | null>(null);
  // Phones and tablets: the card across the top of the map.
  const [sheetPlace, setSheetPlace] = useState<ExplorePlace | null>(null);
  const desktop = useBreakpoint() === "desktop";
  const desktopRef = useRef(desktop);
  desktopRef.current = desktop;
  const selectedRef = useRef<string | null>(null);
  const selectRef = useRef<(slug: string | null) => void>(() => {});
  const closeSheet = () => {
    setSheetPlace(null);
    selectRef.current(null);
  };

  useEffect(() => {
    if (!containerRef.current || !isMapboxConfigured) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: MAP_STYLES[DEFAULT_MAP_STYLE],
        center: NORTHEAST_CENTER,
        zoom: 5.2,
        // A flat map of the Northeast, never a globe in space (Mapbox v3 draws a globe when
        // zoomed out: the dark space around it showed under the list in the app, R1.53).
        projection: "mercator",
        maxBounds: EXPLORE_MAX_BOUNDS,
        minZoom: 4,
        renderWorldCopies: false,
        // The strip's map runs on under the list, so its corners at the bottom are often hidden:
        // the logo and the credits sit at the top, where they always show (and clear of the pill).
        ...(stripRef.current ? { logoPosition: "top-left" as const, attributionControl: false } : {}),
        // On phones the map sits in the page flow, so one finger scrolls the page.
        cooperativeGestures: window.matchMedia("(max-width: 1023px)").matches,
      });
    } catch (err) {
      console.warn("[ExploreMap] Map could not start:", err);
      setFailed(true);
      return;
    }
    if (!stripRef.current) map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
    else map.addControl(new mapboxgl.AttributionControl({ compact: true }), "top-right");

    for (const ev of ["dragstart", "zoomstart", "rotatestart", "pitchstart"] as const) {
      map.on(ev, (e) => {
        // Only a finger or mouse counts, not the map's own framing moves.
        if (!(e as { originalEvent?: Event }).originalEvent) return;
        userMoved.current = true;
        finishIntroRef.current();
      });
    }
    // The opening glide starts out of sight; if it never gets going (no places, slow network),
    // the map still shows.
    if (intro.current.state !== "done") map.getCanvasContainer().style.opacity = "0";
    const introFallback = window.setTimeout(() => finishIntroRef.current(), 6000);

    map.on("load", () => {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: !stripRef.current,
        clusterRadius: 44,
        clusterMaxZoom: 10,
        // Feature ids from the slug, so the tapped pin can carry a "selected" state.
        promoteId: "slug",
      });
      map.addLayer({
        id: "place-clusters",
        type: "circle",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        paint: {
          "circle-color": EARTH.espresso,
          "circle-radius": ["step", ["get", "point_count"], 15, 5, 19, 15, 24],
          "circle-stroke-width": 3,
          "circle-stroke-color": EARTH.amber,
        },
      });
      map.addLayer({
        id: "place-cluster-count",
        type: "symbol",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 12,
          "text-font": ["DIN Pro Medium", "Arial Unicode MS Bold"],
        },
        paint: { "text-color": EARTH.paper },
      });
      // The tapped place: a soft amber ring under its pin (works for dots and cup pins alike).
      map.addLayer({
        id: "place-selected",
        type: "circle",
        source: SOURCE_ID,
        filter: ["!", ["has", "point_count"]],
        paint: {
          // A tap pulses the ring once (17 → 23 → 17), then it rests.
          "circle-radius": ["case", ["boolean", ["feature-state", "pulse"], false], 23, 17],
          "circle-radius-transition": { duration: 260, delay: 0 },
          "circle-color": EARTH.amber,
          "circle-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 0.35, 0],
          "circle-stroke-width": 2,
          "circle-stroke-color": EARTH.amber,
          "circle-stroke-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 1, 0],
          // Fade the ring in and out rather than blink.
          "circle-opacity-transition": { duration: 200, delay: 0 },
          "circle-stroke-opacity-transition": { duration: 200, delay: 0 },
        },
      });
      // Cafes get a cup pin when the canvas can draw it; otherwise they stay plain dots.
      const cupPins = addCafePinImages(map);
      map.addLayer({
        id: "place-point",
        type: "circle",
        source: SOURCE_ID,
        filter: cupPins
          ? ["all", ["!", ["has", "point_count"]], ["!", ["get", "cafe"]]]
          : ["!", ["has", "point_count"]],
        paint: {
          // Community-added, unverified places get a river-blue pin.
          "circle-color": ["case", ["get", "community"], EARTH.river, EARTH.amber],
          // Pins grow in once the map has its places (R1.54): they start at nothing.
          "circle-radius": 0,
          "circle-stroke-width": 0,
          "circle-radius-transition": { duration: 420, delay: 0 },
          "circle-stroke-width-transition": { duration: 420, delay: 0 },
          "circle-stroke-color": EARTH.paper,
        },
      });
      map.addLayer({
        id: "cafe-point",
        type: "symbol",
        source: SOURCE_ID,
        filter: cupPins ? ["all", ["!", ["has", "point_count"]], ["get", "cafe"]] : ["==", 1, 0],
        layout: {
          "icon-image": ["case", ["get", "community"], CAFE_PIN.community, CAFE_PIN.verified],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        paint: { "icon-opacity": 0, "icon-opacity-transition": { duration: 420, delay: 0 } },
      });

      map.on("click", "place-clusters", (e) => {
        const feature = map.queryRenderedFeatures(e.point, { layers: ["place-clusters"] })[0];
        const clusterId = feature?.properties?.cluster_id;
        const source = map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
        if (clusterId == null || !source) return;
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err || zoom == null) return;
          map.easeTo({ center: (feature.geometry as Point).coordinates as [number, number], zoom });
        });
      });
      map.on("click", POINT_LAYERS, (e) => {
        const f = e.features?.[0];
        if (!f) return;
        const place = placesRef.current.find((p) => p.slug === (f.properties as PinProps).slug);
        if (!place) return;
        select(place.slug);
        if (!desktopRef.current) {
          setSheetPlace(place);
          return;
        }
        const node = document.createElement("div");
        // Draw the card first: Mapbox picks the popup's side from its size when it's added.
        flushSync(() => setPopup({ place, node }));
        const p = new mapboxgl.Popup({ offset: 12, closeButton: false, maxWidth: "none", className: "stay-popup" })
          .setLngLat((f.geometry as Point).coordinates as [number, number])
          .setDOMContent(node)
          .addTo(map);
        p.on("close", () => {
          setPopup((cur) => (cur?.node === node ? null : cur));
          if (selectedRef.current === place.slug) select(null);
        });
      });

      // Phones: a tap on empty map closes the card.
      map.on("click", (e) => {
        if (map.queryRenderedFeatures(e.point, { layers: POINT_LAYERS }).length) return;
        setSheetPlace(null);
        if (!desktopRef.current) select(null);
      });
      for (const layer of ["place-clusters", ...POINT_LAYERS]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
      }
      setLoaded(true);
    });

    // One ring at a time: the newly tapped place, or none.
    const select = (slug: string | null) => {
      const prev = selectedRef.current;
      if (prev && map.getSource(SOURCE_ID)) map.setFeatureState({ source: SOURCE_ID, id: prev }, { selected: false });
      selectedRef.current = slug;
      if (!slug) return;
      map.setFeatureState({ source: SOURCE_ID, id: slug }, { selected: true, pulse: true });
      window.setTimeout(() => {
        if (map.getSource(SOURCE_ID)) map.setFeatureState({ source: SOURCE_ID, id: slug }, { pulse: false });
      }, 260);
    };
    selectRef.current = select;

    mapRef.current = map;
    // Dev only: lets browser checks find a pin on screen.
    if (import.meta.env.DEV) (window as unknown as { __exploreMap?: mapboxgl.Map }).__exploreMap = map;
    return () => {
      window.clearTimeout(introFallback);
      map.remove();
      mapRef.current = null;
      setLoaded(false);
    };
  }, []);

  // The strip pulled open: let one finger pan; back to a strip, the page scrolls again.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !strip) return;
    map.setCooperativeGestures(!freeGestures && window.matchMedia("(max-width: 1023px)").matches);
  }, [freeGestures, strip, loaded]);

  /**
   * The opening glide (R1.55), once per visit: the first framing doesn't ease from wherever
   * the map started. The map draws the final view out of sight (faded out); once its tiles are
   * in, it steps a touch closer (INTRO_ZOOM_IN), fades in and settles out to the view (ease-out,
   * so it lands softly), and the pins grow in as it settles. A touch on the map or the sheet
   * ends it at once.
   */
  const intro = useRef<{ state: "waiting" | "running" | "done"; target: Camera | null; scheduled: boolean }>({
    state: reducedMotion() ? "done" : "waiting",
    target: null,
    scheduled: false,
  });

  /** The pins grow from nothing to their size (the layers start at 0), once. */
  const growPins = () => {
    const map = mapRef.current;
    if (grown.current || !map?.getLayer("place-point")) return;
    grown.current = true;
    map.setPaintProperty("place-point", "circle-radius", stripRef.current ? 5 : 7);
    map.setPaintProperty("place-point", "circle-stroke-width", stripRef.current ? 2 : 2.5);
    if (map.getLayer("cafe-point")) map.setPaintProperty("cafe-point", "icon-opacity", 1);
  };

  const reveal = (animate: boolean) => {
    const el = mapRef.current?.getCanvasContainer();
    if (!el) return;
    el.style.transition = animate ? "opacity 450ms ease-out" : "none";
    el.style.opacity = "1";
    // After the fade, so the shimmer underneath isn't pulled out mid-fade.
    window.setTimeout(() => onShownRef.current?.(), animate ? 500 : 0);
  };

  /** End the intro now (a touch, or it never got going): the view as it should be, visible, pins on. */
  const finishIntro = () => {
    const i = intro.current;
    if (i.state === "done") return;
    const map = mapRef.current;
    if (map && i.state === "running") map.stop();
    if (map && i.target) map.easeTo({ ...i.target, duration: 0 });
    i.state = "done";
    reveal(false);
    growPins();
  };
  const finishIntroRef = useRef(finishIntro);
  finishIntroRef.current = finishIntro;

  /** Move the camera: the first time, as the opening glide; after that, a short ease. */
  const go = (cam: Camera) => {
    const map = mapRef.current;
    if (!map) return;
    const i = intro.current;
    if (i.state === "done") {
      map.easeTo({ ...cam, duration: 450 });
      // No glide (reduced motion): the first framing still shows the map and its pins.
      if (!grown.current) reveal(false);
      growPins();
      return;
    }
    i.target = cam;
    if (i.state === "running") return;
    // Waiting: draw the final view out of sight, so its tiles load before anything moves.
    map.easeTo({ ...cam, duration: 0 });
    if (i.scheduled) return;
    i.scheduled = true;
    const start = () => {
      if (i.state !== "waiting" || !i.target) return;
      i.state = "running";
      const goal = i.target;
      map.easeTo({ ...goal, zoom: goal.zoom + INTRO_ZOOM_IN, duration: 0 });
      reveal(true);
      map.easeTo({ ...goal, duration: INTRO_MS, easing: (t) => 1 - (1 - t) ** 3 });
      window.setTimeout(growPins, 650);
      map.once("moveend", () => {
        if (i.state !== "running") return;
        i.state = "done";
        growPins();
        // The view changed while it glided (the box resized): finish there.
        if (i.target && i.target !== goal) map.easeTo({ ...i.target, duration: 450 });
      });
    };
    // When its tiles are in, or after a second at most (shorter only made it judder: tiles then
    // loaded mid-glide, with no sooner start; the time before is the map loading its style).
    map.once("idle", start);
    window.setTimeout(start, 1000);
  };

  const goRef = useRef(go);
  goRef.current = go;

  // New data: redraw and frame the places that are left.
  const frameRef = useRef<() => void>(() => {});
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const data = toGeoJSON(places);
    (map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource | undefined)?.setData(data);
    const coords = data.features.map((f) => f.geometry.coordinates as [number, number]);
    frameRef.current = () => {
      userMoved.current = false;
      if (coords.length === 0 || map.getContainer().clientWidth === 0) return;
      const H = map.getContainer().clientHeight;
      // The strip: where the visible part sits on the taller canvas.
      const v = viewRef.current ?? { lift: 0, visible: H - 24, fullVisible: H - 24, progress: 0 };
      const offset: [number, number] = stripRef.current ? [0, v.lift + v.visible / 2 - H / 2] : [0, 0];
      if (coords.length === 1) {
        goRef.current({ center: coords[0], zoom: 9, offset });
        return;
      }
      const bounds = coords.reduce((b, c) => b.extend(c), new mapboxgl.LngLatBounds(coords[0], coords[0]));
      if (!stripRef.current) {
        const cam = map.cameraForBounds(bounds, { padding: 48, maxZoom: 9 });
        if (cam?.center && cam.zoom != null) goRef.current({ center: mapboxgl.LngLat.convert(cam.center), zoom: cam.zoom, offset });
        return;
      }
      // The strip: the zoom that fits the places on the whole map (the list pulled down, its
      // title peeking), plus the lean-in for where the sheet rests. The places' middle sits in
      // the middle of what shows. (fitBounds can't: it drops the padding below the min zoom.)
      const fit = { top: v.lift + 20, bottom: Math.max(20, H - v.lift - v.fullVisible + 20), left: 20, right: 20 };
      const zoom = (map.cameraForBounds(bounds, { padding: fit, maxZoom: 9 })?.zoom ?? map.getZoom()) + LEAN_IN_ZOOM * v.progress;
      goRef.current({ center: bounds.getCenter(), zoom, offset });
    };
    frameRef.current();
  }, [places, loaded]);

  // The sheet's follower: slide and lean in with it live, then make it real at rest.
  const follow = useRef<{ anchor: mapboxgl.LngLat; zoom: number; from: number; snaps: Snaps; dz: number; y: number } | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      begin(h, snaps) {
        finishIntroRef.current();
        const map = mapRef.current;
        const el = containerRef.current;
        if (!map || !el || !loaded || el.clientWidth === 0) return;
        const lift = viewRef.current?.lift ?? 0;
        // The point in the middle of what shows: it stays in the middle as the sheet moves.
        const y = lift + (h - 24) / 2;
        follow.current = { anchor: map.unproject([el.clientWidth / 2, y]), zoom: map.getZoom(), from: h, snaps, dz: 0, y };
      },
      preview(h, transition) {
        const f = follow.current;
        // Only the drawn map moves (pins with it); the logo and credits stay where they are.
        const el = mapRef.current?.getCanvasContainer();
        if (!f || !el) return;
        f.dz = LEAN_IN_ZOOM * (pullProgress(h, f.snaps) - pullProgress(f.from, f.snaps));
        el.style.transformOrigin = `50% ${f.y}px`;
        el.style.transition = transition ?? "none";
        el.style.transform = `translate3d(0, ${(h - f.from) / 2}px, 0) scale(${2 ** f.dz})`;
      },
      commit(h) {
        const f = follow.current;
        const map = mapRef.current;
        const el = map?.getCanvasContainer();
        follow.current = null;
        if (!f || !map || !el) return;
        const dz = LEAN_IN_ZOOM * (pullProgress(h, f.snaps) - pullProgress(f.from, f.snaps));
        const y = f.y + (h - f.from) / 2;
        // The real camera, in one frame; the transform goes in that same frame (after Mapbox draws).
        const clear = () => {
          el.style.transition = "none";
          el.style.transform = "";
        };
        map.once("render", clear);
        map.easeTo({ center: f.anchor, zoom: f.zoom + dz, offset: [0, y - map.getContainer().clientHeight / 2], duration: 0 });
        window.setTimeout(clear, 120);
      },
    }),
    [loaded],
  );

  // The map's box changed size (it became visible, the phone turned, or the strip learnt its
  // tallest height): resize, and re-frame unless the rider has moved the map.
  useEffect(() => {
    const el = containerRef.current;
    const map = mapRef.current;
    if (!el || !map || !loaded) return;
    // Not the box's size now: the map may have been drawn at an earlier one (the strip learns its
    // tallest height after the map starts), so the first callback always resizes.
    let last = { w: -1, h: -1 };
    const observer = new ResizeObserver(() => {
      const now = { w: el.clientWidth, h: el.clientHeight };
      if (now.w === last.w && now.h === last.h) return;
      const wasHidden = last.w <= 0;
      last = now;
      map.resize();
      if (now.w > 0 && (wasHidden || !userMoved.current)) frameRef.current();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [loaded]);

  // No map at all: nothing to wait for, so the page drops its loading shimmer.
  useEffect(() => {
    if (failed || !isMapboxConfigured) onShownRef.current?.();
  }, [failed]);

  if (failed || !isMapboxConfigured) return <MapUnavailable />;

  return (
    <>
      <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of places in Northeast India" />
      {popup && createPortal(<PlacePopupCard place={popup.place} ride={rideOf?.(popup.place) ?? null} />, popup.node)}
      {/* Phones: the list's sheet covers the map's edge, so a pin's card opens in a sheet of its own. */}
      {!desktop && (
        <Sheet
          open={sheetPlace !== null}
          onOpenChange={(o) => !o && closeSheet()}
          side="bottom"
          bare
          title={sheetPlace?.name ?? "Place"}
        >
          {sheetPlace && (
            <PlacePopupCard place={sheetPlace} ride={rideOf?.(sheetPlace) ?? null} layout="sheet" onClose={closeSheet} />
          )}
        </Sheet>
      )}
    </>
  );
});

export default ExploreMap;
