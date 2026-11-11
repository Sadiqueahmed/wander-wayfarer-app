/** MapLibre and its CSS, in their own chunk (see engine.ts). */
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// MapLibre finds its worker next to its own file, which isn't where Vite puts
// either (in dev or in the build), so point it at the worker explicitly.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

maplibregl.setWorkerUrl(workerUrl);

export default maplibregl;
