"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Map as MapLibreMap, Popup, setWorkerUrl, type GeoJSONSource, type MapLayerMouseEvent, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection } from "geojson";
import {
  Button, Collapsible, CollapsibleContent, CollapsibleTrigger, Icons, Tooltip, TooltipContent, TooltipTrigger,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "./asset-icon";
import { Contrast, Satellite } from "./lucide-extra";
import { withGreyscale } from "./map-greyscale";
import { cooperativeGestureOptions, relaxGesturesInFullScreen, zoomTip } from "./map-gestures";
import { OVERDUE_COLOR, STATUS, type MissionStatus, type Season } from "./data";
import { pinColorExpression, pinKind, registerPinImages } from "./map-pins";
import { POINTS_WITHOUT_LOCATION, SITE_BOUNDS, SITE_EDGES_URL, SITE_GEOJSON_URL, surveyPointsFor, type SurveyPoint } from "./site-geo";

export const focusRing = "focus-visible:outline-3 focus-visible:outline-ring/50";

// MapLibre parses tiles in a worker that the bundler doesn't emit; serve the package's copy from /public
// (copied there by the "postinstall" script in package.json, so it always matches the installed version).
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

// Two base maps, both free with no API key. Attribution for the active one is shown under the map.
// - Satellite: Esri World Imagery raster tiles.
// - Map: OpenFreeMap's "Liberty" vector style (OpenStreetMap data), a street map like Google's default.
export type BaseMap = "satellite" | "map";
export const SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    imagery: {
      type: "raster", tileSize: 256, maxzoom: 19,
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
    },
  },
  layers: [{ id: "imagery", type: "raster", source: "imagery" }],
};
export const STREET_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
export const ATTRIBUTION: Record<BaseMap, { line: string; detail: string }> = {
  satellite: {
    line: "Imagery © Esri, Maxar, Earthstar Geographics | MapLibre",
    detail: "Satellite imagery: Esri World Imagery. Map rendering: MapLibre GL.",
  },
  map: {
    line: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap | MapLibre",
    detail: "Map tiles: OpenFreeMap. Data © OpenStreetMap contributors. Map rendering: MapLibre GL.",
  },
};
// The site's own sources and layers, carried over whenever the base map changes.
const SITE_SOURCES = ["parcels", "parcel-edges", "points"];
const SITE_LAYERS = ["parcel-fill", "parcel-outline", "parcel-boundary", "linear-features", "parcel-selected", "points-halo-outer", "points-halo-inner", "points", "points-clusters"];

/** What the map highlights for the open or expanded mission: its parcel and its tasks' points. */
export interface MapFocus {
  parcel: string | null;
  points: string[];
  /** Width of a panel covering the right of the screen (the mission drawer), so the zoom avoids it. */
  coverRight?: number;
  /** Bump to zoom to the mission again even if it hasn't changed (e.g. clicked again after panning). */
  fitRequest?: number;
  /** Zoom to the points only, not the whole field (an open task zooms to its own point). */
  pointsOnly?: boolean;
}

export type Bounds = [number, number, number, number]; // west, south, east, north

/** Each parcel's bounding box, from the site GeoJSON (fetched once). */
let parcelBoxes: Promise<Map<string, Bounds>> | null = null;
export function loadParcelBoxes() {
  parcelBoxes ??= fetch(SITE_GEOJSON_URL).then((r) => r.json()).then((fc: FeatureCollection) => {
    const boxes = new Map<string, Bounds>();
    for (const f of fc.features) {
      const name = (f.properties as { name?: string } | null)?.name;
      if (!name) continue;
      const box: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
      const visit = (c: unknown): void => {
        if (Array.isArray(c) && typeof c[0] === "number") {
          const [x, y] = c as number[];
          box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y);
          box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
        } else if (Array.isArray(c)) c.forEach(visit);
      };
      if (f.geometry && "coordinates" in f.geometry) visit(f.geometry.coordinates);
      if (box[0] !== Infinity) boxes.set(name, box);
    }
    return boxes;
  });
  return parcelBoxes;
}
export const FIT_PADDING = { top: 56, bottom: 24, left: 220, right: 64 }; // keeps the site clear of the legend and controls

// Site colours. In colour, parcels are yellow and hedgerows lime, as in the design. On a greyscale
// map they switch to the brand violets (brand-200 / 500 / 700 from tokens.css).
export const BRAND = { 200: "#bcb2d8", 500: "#6d55aa", 700: "#433468" };
export interface SitePalette { fill: string; fillOpacity: [number, number]; outline: string; linear: string; selected: string }
export function sitePalette(base: BaseMap, grey: boolean): SitePalette {
  if (grey) {
    // Greyscale is always the street map (see applyLook).
    return { fill: BRAND[500], fillOpacity: [0.14, 0.26], outline: BRAND[500], linear: BRAND[700], selected: BRAND[700] };
  }
  return {
    fill: "#facc15", fillOpacity: [0.18, 0.32], outline: "#facc15", linear: "#a3e635",
    // white reads on imagery, brand violet on the light street map
    selected: base === "satellite" ? "#ffffff" : BRAND[500],
  };
}
const INITIAL_PALETTE = sitePalette("satellite", false);

function LegendRow({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <div className="flex items-center justify-between py-0.5 pr-1 text-xs leading-4">
      <span className="inline-flex items-center gap-2">
        <span className="size-2 flex-none rounded-full" style={{ background: color }} />
        {label}
      </span>
      <span className="text-[#787d8f] tabular-nums">{count}</span>
    </div>
  );
}

/** A short line sample for the legend: solid for the site boundary, dashed for parcel divisions, thick for hedgerows. */
export function LineSample({ color, dashed, thin }: { color: string; dashed?: boolean; thin?: boolean }) {
  return (
    <svg width="16" height="8" viewBox="0 0 16 8" aria-hidden className="flex-none">
      <line x1="0" y1="4" x2="16" y2="4" stroke={color} strokeWidth={dashed ? 1.5 : thin ? 2 : 3}
        strokeDasharray={dashed ? "3 2.25" : undefined} strokeLinecap={dashed ? "butt" : "round"} />
    </svg>
  );
}

function StatusLegend({ counts, overdue, palette }: {
  counts: Record<MissionStatus, number>; overdue: number; palette: SitePalette;
}) {
  const [open, setOpen] = useState(true);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="absolute bottom-[13px] left-[13px] z-[2] w-[193px] rounded-xl border border-border bg-background p-3 shadow-xs"
    >
      <CollapsibleTrigger asChild>
        <button
          aria-label={open ? "Collapse status legend" : "Expand status legend"}
          className={`flex w-full cursor-pointer items-center justify-between rounded text-xs leading-4 font-semibold tracking-[-0.3px] ${focusRing}`}
        >
          <span>Status</span>
          <Icons.ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="pt-2">
          {(Object.keys(STATUS) as MissionStatus[]).map((k) => (
            <LegendRow key={k} color={STATUS[k].color} label={STATUS[k].label} count={counts[k]} />
          ))}
        </div>
        <div className="mt-2.5 border-t border-black/10 pt-1.5">
          <LegendRow color={OVERDUE_COLOR} label="Overdue" count={overdue} />
        </div>
        {/* What the lines on the map are. */}
        <div className="mt-2.5 flex flex-col gap-1.5 border-t border-black/10 pt-2.5 text-xs leading-4">
          <span className="inline-flex items-center gap-2"><LineSample color={palette.outline} thin />Site boundary</span>
          <span className="inline-flex items-center gap-2"><LineSample color={palette.outline} dashed />Parcel division</span>
          <span className="inline-flex items-center gap-2"><LineSample color={palette.linear} />Hedgerow / line of trees</span>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function MapControl({ label, icon, onClick, pressed, hint, className = "" }: {
  label: string; icon: React.ReactNode; onClick: () => void; pressed?: boolean; hint?: string; className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="elevated" size="icon" aria-label={label} aria-pressed={pressed} onClick={onClick}
          className={`!size-8 !p-0 max-md:!size-11 max-md:[&_svg]:!size-5 ${pressed ? "!bg-secondary !text-secondary-foreground" : ""} ${className}`}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="left">
        {label}
        {hint && <span className="block text-[11px] opacity-75">{hint}</span>}
      </TooltipContent>
    </Tooltip>
  );
}

const toFeatureCollection = (points: SurveyPoint[]): FeatureCollection => ({
  type: "FeatureCollection",
  features: points.map((p) => ({
    type: "Feature",
    properties: { name: p.name, parcel: p.parcel, status: p.status, overdue: p.overdue, pin: pinKind(p.status, p.overdue) },
    geometry: { type: "Point", coordinates: [p.lon, p.lat] },
  })),
});

/** Small popup body built from text nodes (no HTML strings). */
function popupContent(title: string, lines: string[]) {
  const root = document.createElement("div");
  root.className = "text-xs leading-4 text-foreground";
  const t = document.createElement("div");
  t.className = "font-semibold";
  t.textContent = title;
  root.append(t);
  for (const l of lines) {
    const d = document.createElement("div");
    d.className = "text-muted-foreground";
    d.textContent = l;
    root.append(d);
  }
  return root;
}

/** The site map. Survey points follow the season tab: each season's survey covers different points. */
export function MissionMap({ season, focus = null, hoverPoint = null, onOpenMission }: {
  season: Season;
  /**
   * "New design + side panel": a click on a pin (a task's point) or a field asks to open that
   * mission. Return true if a mission was opened; otherwise the map shows its own popup.
   */
  onOpenMission?: (target: { point: string } | { parcel: string }) => boolean;
  focus?: MapFocus | null;
  /** A task point to emphasise (hovered in the table or drawer). */
  hoverPoint?: string | null;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [baseMap, setBaseMap] = useState<BaseMap>("satellite");
  const [grey, setGrey] = useState(false);
  const [clickedPin, setClickedPin] = useState<string | null>(null);
  const openMissionRef = useRef(onOpenMission);
  openMissionRef.current = onOpenMission; // the map's handlers are bound once; read the latest callback

  const points = useMemo(() => surveyPointsFor(season), [season]);
  const pointsRef = useRef(points);
  const edgesRef = useRef<FeatureCollection | null>(null);
  pointsRef.current = points;
  const counts = useMemo(() => {
    const c = { notStarted: 0, inProgress: 0, photosUploaded: 0, done: 0 } as Record<MissionStatus, number>;
    for (const p of points) c[p.status]++;
    return c;
  }, [points]);
  // Overdue = red pins: done points show their check even if they were late.
  const overdue = points.filter((p) => pinKind(p.status, p.overdue) === "overdue").length;

  // Highlight the focused mission (parcel + task points) and zoom to it; emphasise the hovered task point.
  const focusKey = focus ? `${focus.parcel}|${focus.points.join(",")}|${focus.coverRight ?? 0}|${focus.fitRequest ?? 0}` : "";
  const lastFit = useRef("");
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      if (!map.getLayer("points")) return;
      map.setFilter("parcel-selected", ["==", ["get", "name"], focus?.parcel ?? ""]);
      if (focusKey && focusKey !== lastFit.current && focus) {
        // Zoom to the mission: its field and its tasks' points together. Site-wide missions with no
        // located task keep the current view.
        const target = focus;
        void loadParcelBoxes().then((boxes) => {
          const box: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
          const add = (w: number, s2: number, e: number, n: number) => {
            box[0] = Math.min(box[0], w); box[1] = Math.min(box[1], s2); box[2] = Math.max(box[2], e); box[3] = Math.max(box[3], n);
          };
          const parcel = target.parcel && !(target.pointsOnly && target.points.length) ? boxes.get(target.parcel) : undefined;
          if (parcel) add(...parcel);
          for (const p of pointsRef.current) if (target.points.includes(p.name)) add(p.lon, p.lat, p.lon, p.lat);
          if (box[0] === Infinity || mapRef.current !== map) return;
          // How much of the map the side panel hides on the right.
          const frame = frameRef.current?.getBoundingClientRect();
          const hidden = frame && target.coverRight ? Math.max(0, frame.right - (window.innerWidth - target.coverRight)) : 0;
          map.fitBounds([[box[0], box[1]], [box[2], box[3]]],
            { padding: { top: 80, bottom: 60, left: 240, right: 120 + hidden }, maxZoom: 17, duration: 700 });
        });
      }
      lastFit.current = focusKey;
    };
    if (map.isStyleLoaded()) apply(); else map.once("idle", apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);
  // Selected pin (Figma 25:26436): the hovered task, else the open task, else the pin clicked on the
  // map, gets both rings. The focused mission's other task points get the inner ring only.
  const focusPoints = focus?.points ?? [];
  const selected = hoverPoint ?? (focusPoints.length === 1 ? focusPoints[0] : null) ?? clickedPin;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      if (!map.getLayer("points-halo-outer")) return;
      map.setFilter("points-halo-outer", ["==", ["get", "name"], selected ?? ""]);
      map.setFilter("points-halo-inner", ["in", ["get", "name"], ["literal", selected ? [...focusPoints, selected] : focusPoints]]);
    };
    if (map.isStyleLoaded()) apply(); else map.once("idle", apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, focusKey]);

  // Swap the points when the season changes (the map itself stays put).
  useEffect(() => {
    const source = mapRef.current?.getSource("points") as GeoJSONSource | undefined;
    source?.setData(toFeatureCollection(points));
  }, [points]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const map = new MapLibreMap({
      container,
      style: SATELLITE_STYLE,
      bounds: SITE_BOUNDS,
      fitBoundsOptions: { padding: FIT_PADDING },
      attributionControl: false, // credits are shown under the map, as in the design
      canvasContextAttributes: { preserveDrawingBuffer: true }, // lets "Download map" capture the canvas
      ...cooperativeGestureOptions, // page scroll passes over the map; pinch or ⌘/Ctrl + scroll zooms
    });
    mapRef.current = map;
    registerPinImages(map);
    const stopRelaxing = relaxGesturesInFullScreen(map, frameRef.current!);

    map.on("load", () => {
      map.addSource("parcels", { type: "geojson", data: SITE_GEOJSON_URL, promoteId: "name" });
      // Zoomed out, pins that would overlap group into a white pin with a count (Figma 25:26344).
      map.addSource("points", {
        type: "geojson", data: toFeatureCollection(pointsRef.current),
        cluster: true, clusterRadius: 14, clusterMaxZoom: 16,
      });

      map.addLayer({
        id: "parcel-fill", type: "fill", source: "parcels", filter: ["==", ["get", "linear"], false],
        paint: {
          "fill-color": INITIAL_PALETTE.fill,
          "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], INITIAL_PALETTE.fillOpacity[1], INITIAL_PALETTE.fillOpacity[0]],
        },
      });
      // Parcel edges come prebuilt (scripts/build-parcel-edges.mjs), each drawn once:
      // dashed where they divide the site into parcels, solid around the outside of the site.
      map.addSource("parcel-edges", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "parcel-outline", type: "line", source: "parcel-edges", filter: ["==", ["get", "kind"], "division"],
        layout: { "line-join": "round" },
        paint: { "line-color": INITIAL_PALETTE.outline, "line-width": 1.5, "line-dasharray": [2, 1.5] },
      });
      map.addLayer({
        id: "parcel-boundary", type: "line", source: "parcel-edges", filter: ["==", ["get", "kind"], "boundary"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": INITIAL_PALETTE.outline, "line-width": 2 },
      });
      fetch(SITE_EDGES_URL).then((r) => r.json()).then((fc: FeatureCollection) => {
        edgesRef.current = fc;
        (map.getSource("parcel-edges") as GeoJSONSource | undefined)?.setData(fc);
      }).catch(() => undefined);
      map.addLayer({
        id: "linear-features", type: "line", source: "parcels", filter: ["==", ["get", "linear"], true],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": INITIAL_PALETTE.linear, "line-width": 3, "line-opacity": 0.9 },
      });
      map.addLayer({
        id: "parcel-selected", type: "line", source: "parcels", filter: ["==", ["get", "name"], ""],
        layout: { "line-join": "round" },
        paint: { "line-color": INITIAL_PALETTE.selected, "line-width": 3 },
      });
      // Selection rings behind the pins: 88px at 10% and 36px at 20% of the pin's colour.
      map.addLayer({
        id: "points-halo-outer", type: "circle", source: "points", filter: ["==", ["get", "name"], ""],
        paint: { "circle-radius": 44, "circle-color": pinColorExpression, "circle-opacity": 0.1 },
      });
      map.addLayer({
        id: "points-halo-inner", type: "circle", source: "points", filter: ["in", ["get", "name"], ["literal", []]],
        paint: { "circle-radius": 18, "circle-color": pinColorExpression, "circle-opacity": 0.2 },
      });
      // Pins (images drawn in map-pins.ts): status colour, white border, shadow; Done has a check.
      map.addLayer({
        id: "points", type: "symbol", source: "points", filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": ["concat", "pin-", ["get", "pin"]],
          "icon-allow-overlap": true, "icon-ignore-placement": true,
          // Overdue and in-progress pins draw above the rest, so problems aren't hidden under done ones.
          "symbol-sort-key": ["match", ["get", "pin"], "overdue", 4, "photosUploaded", 3, "inProgress", 2, "notStarted", 1, 0],
        },
      });
      map.addLayer({
        id: "points-clusters", type: "symbol", source: "points", filter: ["has", "point_count"],
        layout: {
          "icon-image": ["concat", "cluster-", ["to-string", ["get", "point_count"]]],
          "icon-allow-overlap": true, "icon-ignore-placement": true,
        },
      });

      // Hover a parcel to tint it; click it to outline it in white and see its details.
      let hovered: string | number | undefined;
      map.on("mousemove", "parcel-fill", (e: MapLayerMouseEvent) => {
        const id = e.features?.[0]?.id;
        if (hovered !== undefined) map.setFeatureState({ source: "parcels", id: hovered }, { hover: false });
        hovered = id;
        if (id !== undefined) map.setFeatureState({ source: "parcels", id }, { hover: true });
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "parcel-fill", () => {
        if (hovered !== undefined) map.setFeatureState({ source: "parcels", id: hovered }, { hover: false });
        hovered = undefined;
        map.getCanvas().style.cursor = "";
      });
      map.on("click", "parcel-fill", (e: MapLayerMouseEvent) => {
        if (map.queryRenderedFeatures(e.point, { layers: ["points", "points-clusters"] }).length) return; // a pin under the cursor wins
        const f = e.features?.[0];
        if (!f) return;
        const p = f.properties as { name: string; habitat: string; areaHa?: number };
        map.setFilter("parcel-selected", ["==", ["get", "name"], p.name]);
        if (openMissionRef.current?.({ parcel: p.name })) return;
        new Popup({ closeButton: false, maxWidth: "240px" })
          .setLngLat(e.lngLat)
          .setDOMContent(popupContent(p.name, [p.habitat, p.areaHa ? `${p.areaHa} ha` : ""].filter(Boolean)))
          .addTo(map);
      });

      // Survey points: hover shows the point, its status and its parcel.
      const pointPopup = new Popup({ closeButton: false, closeOnClick: false, offset: 10 });
      map.on("mouseenter", "points", (e: MapLayerMouseEvent) => {
        const f = e.features?.[0];
        if (!f || f.geometry.type !== "Point") return;
        const p = f.properties as { name: string; parcel: string; status: MissionStatus; overdue: boolean };
        map.getCanvas().style.cursor = "pointer";
        pointPopup
          .setLngLat(f.geometry.coordinates as [number, number])
          .setDOMContent(popupContent(p.name, [STATUS[p.status].label + (p.overdue ? " · Overdue" : ""), p.parcel]))
          .addTo(map);
      });
      map.on("mouseleave", "points", () => {
        map.getCanvas().style.cursor = "";
        pointPopup.remove();
      });
      // Click a pin to select it (rings); click anywhere else on the map to clear.
      map.on("click", (e) => {
        const pin = map.queryRenderedFeatures(e.point, { layers: ["points"] })[0];
        const name = pin ? (pin.properties as { name: string }).name : null;
        setClickedPin(name);
        if (name) openMissionRef.current?.({ point: name });
      });
      // Click a group to zoom in until it splits.
      map.on("click", "points-clusters", async (e: MapLayerMouseEvent) => {
        const f = e.features?.[0];
        if (!f || f.geometry.type !== "Point") return;
        const zoom = await (map.getSource("points") as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id as number);
        map.easeTo({ center: f.geometry.coordinates as [number, number], zoom, duration: 500 });
      });
      map.on("mouseenter", "points-clusters", () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", "points-clusters", () => { map.getCanvas().style.cursor = ""; });
    });

    // Keep the map sized to its box (sidebar collapse, window resize, full screen).
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(container);

    return () => {
      stopRelaxing();
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Change the base map and/or greyscale, keeping the site's parcels, points and selection on top.
  // Greyscale is a version of the street map only; satellite is always in colour.
  const applyLook = (nextBase: BaseMap, wantGrey: boolean) => {
    const map = mapRef.current;
    if (!map) return;
    const nextGrey = nextBase === "map" && wantGrey;
    setBaseMap(nextBase);
    setGrey(nextGrey);
    map.setStyle(nextBase === "map" ? STREET_STYLE_URL : SATELLITE_STYLE, {
      diff: false,
      transformStyle: (previous, style) => {
        const sources = { ...style.sources };
        const siteLayers = previous ? previous.layers.filter((l) => SITE_LAYERS.includes(l.id)) : [];
        if (previous) for (const id of SITE_SOURCES) if (previous.sources[id]) sources[id] = previous.sources[id];
        return withGreyscale({ ...style, sources, layers: [...style.layers, ...siteLayers] }, nextGrey, SITE_LAYERS);
      },
    });
    map.once("style.load", () => {
      const p = sitePalette(nextBase, nextGrey);
      map.setPaintProperty("parcel-fill", "fill-color", p.fill);
      map.setPaintProperty("parcel-fill", "fill-opacity",
        ["case", ["boolean", ["feature-state", "hover"], false], p.fillOpacity[1], p.fillOpacity[0]]);
      map.setPaintProperty("parcel-outline", "line-color", p.outline);
      map.setPaintProperty("parcel-boundary", "line-color", p.outline);
      map.setPaintProperty("linear-features", "line-color", p.linear);
      map.setPaintProperty("parcel-selected", "line-color", p.selected);
      (map.getSource("points") as GeoJSONSource | undefined)?.setData(toFeatureCollection(pointsRef.current));
      if (edgesRef.current) (map.getSource("parcel-edges") as GeoJSONSource | undefined)?.setData(edgesRef.current);
    });
  };

  const fitToSite = () => mapRef.current?.fitBounds(SITE_BOUNDS, { padding: FIT_PADDING, duration: 600 });
  const toggleFullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frameRef.current?.requestFullscreen();
  };
  const downloadMap = () => {
    mapRef.current?.getCanvas().toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "ornithology-house-map.png";
      a.click();
      URL.revokeObjectURL(a.href);
    }, "image/png");
  };

  return (
    <section aria-label="Mission map" className="flex flex-col gap-2">
      <div
        ref={frameRef}
        className="relative isolate h-[420px] overflow-hidden rounded-xl bg-[#c4c4c4] [&:fullscreen]:h-full [&:fullscreen]:rounded-none"
      >
        {/* maplibre-gl.css makes the map "position: relative" (outside Tailwind's layers), so size it explicitly. */}
        <div ref={containerRef} className="!absolute inset-0 h-full w-full" aria-label={baseMap === "satellite" ? "Satellite map of Ornithology House" : "Street map of Ornithology House"} />

        <StatusLegend counts={counts} overdue={overdue} palette={sitePalette(baseMap, grey)} />

        <div className="absolute top-3 right-3 bottom-3.5 z-[2] flex flex-col justify-between">
          <div className="flex flex-col gap-2">
            <MapControl label="Full screen" icon={<AssetIcon name="icon-expand.svg" />} onClick={toggleFullScreen} />
            <MapControl label="Download map" icon={<Icons.Download />} onClick={downloadMap} />
          </div>
          <div className="flex flex-col gap-2">
            {baseMap === "satellite"
              ? <MapControl label="Map view" icon={<Icons.Map />} onClick={() => applyLook("map", false)} />
              : <MapControl label="Satellite view" icon={<Satellite />} onClick={() => applyLook("satellite", false)} />}
            {/* Greyscale always shows the street map; from satellite it switches straight to it. */}
            <MapControl
              label={grey ? "Show map in colour" : "Greyscale map"} pressed={grey}
              icon={<Contrast />} onClick={() => applyLook("map", !grey)}
            />
            <MapControl label="Fit to site" icon={<AssetIcon name="icon-locate-fixed.svg" />} onClick={fitToSite} />
            <div className="flex flex-col rounded-full shadow-md">
              <MapControl label="Zoom in" hint={zoomTip()} icon={<Icons.Plus />} onClick={() => mapRef.current?.zoomIn()} className="!rounded-b-none" />
              <MapControl label="Zoom out" hint={zoomTip()} icon={<Icons.Minus />} onClick={() => mapRef.current?.zoomOut()} className="-mt-px !rounded-t-none" />
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <p className="m-0 flex items-center gap-1">
          {ATTRIBUTION[baseMap].line}
          <Tooltip>
            <TooltipTrigger asChild>
              <button aria-label="Map attribution details" className={`inline-flex cursor-pointer ${focusRing}`}>
                <Icons.Info className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{ATTRIBUTION[baseMap].detail}</TooltipContent>
          </Tooltip>
        </p>
        <p className="m-0 flex items-center gap-1" aria-live="polite">
          <span className="mr-3 inline-flex items-center gap-1">
            <Icons.Search className="size-3.5" aria-hidden />
            {zoomTip()}
          </span>
          <Icons.MapPin className="size-3.5" aria-hidden />
          {points.length} on map · {POINTS_WITHOUT_LOCATION} without location
        </p>
      </div>
    </section>
  );
}
