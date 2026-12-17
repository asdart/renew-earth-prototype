"use client";
import { useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Map as MapLibreMap, Marker, Popup, type StyleSpecification } from "maplibre-gl";
import type { Feature, FeatureCollection, Geometry, Position } from "geojson";
import { Button, Collapsible, CollapsibleContent, CollapsibleTrigger, Icons } from "@/components/ui/renew-earth";
import type { Season } from "../data";
import { CloudUpload, Clock, Images, Maximize, Play, SquareDashedPointer } from "../lucide-extra";
import { SITE_BOUNDS, SITE_GEOJSON_URL, surveyPointsFor } from "../site-geo";
import { isOverdue, needsAction, type CurrentMission, type CurrentStatus } from "./current-data";

// Same free sources as the new design: Esri imagery, or OpenFreeMap's street style.
const SATELLITE: StyleSpecification = {
  version: 8,
  sources: {
    imagery: {
      type: "raster", tileSize: 256, maxzoom: 19,
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
    },
  },
  layers: [{ id: "imagery", type: "raster", source: "imagery" }],
};
const STREET = "https://tiles.openfreemap.org/styles/liberty";
const PARCEL = "#f5b70a"; // the current page's amber parcel outline
const MARKER = "#f97316";
const OVERDUE = "#dc2626";
const NEEDS_ACTION = "#facc15";

const STATUS_ICON: Record<CurrentStatus, React.ReactNode> = {
  notStarted: null,
  inProgress: <Play className="size-3 fill-current" />,
  photosUploaded: <Images className="size-3" />,
  done: <Icons.Check />,
};
const STATUS_LABEL: Record<CurrentStatus, string> = {
  notStarted: "Not started", inProgress: "In progress", photosUploaded: "Photos uploaded", done: "Done",
};

/** A rough label point: the average of the outer ring of the largest part. */
function centreOf(geometry: Geometry): Position | null {
  const rings: Position[][] =
    geometry.type === "Polygon" ? [geometry.coordinates[0]]
      : geometry.type === "MultiPolygon" ? geometry.coordinates.map((p) => p[0])
      : [];
  const ring = rings.sort((a, b) => b.length - a.length)[0];
  if (!ring) return null;
  const pts = ring.slice(0, -1);
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
}

function MissionMarker({ m }: { m: CurrentMission }) {
  return (
    <span className="relative block">
      <span
        className="flex size-[26px] items-center justify-center rounded-full border-2 border-white text-white shadow-[0_1px_3px_rgba(0,0,0,.4)] [&_svg]:size-3.5"
        style={{ background: MARKER, boxShadow: isOverdue(m) ? `0 0 0 2.5px ${OVERDUE}, 0 1px 3px rgba(0,0,0,.4)` : undefined }}
      >
        {STATUS_ICON[m.status]}
      </span>
      {needsAction(m) && (
        <span className="absolute -top-1 -right-1 size-2.5 rounded-full border border-white" style={{ background: NEEDS_ACTION }} />
      )}
    </span>
  );
}

function LegendIcon({ children, ring }: { children?: React.ReactNode; ring?: string }) {
  return (
    <span
      className="flex size-4 items-center justify-center rounded-full bg-[#1e293b] text-white [&_svg]:size-2.5"
      style={ring ? { boxShadow: `0 0 0 2px ${ring}` } : undefined}
    >
      {children}
    </span>
  );
}

function Legend() {
  const [open, setOpen] = useState(true);
  const row = (icon: React.ReactNode, label: string) => (
    <span className="flex items-center gap-2 text-xs text-foreground">{icon}{label}</span>
  );
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="absolute bottom-3 left-3 z-[2] w-[316px] rounded-xl bg-background p-4 shadow-md">
      <CollapsibleTrigger asChild>
        <button className="flex w-full cursor-pointer items-center justify-between text-sm font-semibold" aria-label={open ? "Collapse legend" : "Expand legend"}>
          Legend
          <Icons.ChevronDown className={`size-4 transition-transform ${open ? "" : "-rotate-90"}`} />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="m-0 mt-3 mb-1.5 text-xs text-muted-foreground">Missions</p>
        {row(<span className="size-3 rounded-full" style={{ background: MARKER }} />, "Habitat")}
        <p className="m-0 mt-3 mb-1.5 text-xs text-muted-foreground">Status</p>
        <div className="grid grid-cols-2 gap-y-2">
          {row(<LegendIcon />, "Not started")}
          {row(<LegendIcon><Clock /></LegendIcon>, "Active soon")}
          {row(<LegendIcon><Play className="fill-current" /></LegendIcon>, "In progress")}
          {row(<LegendIcon><CloudUpload /></LegendIcon>, "Waiting upload")}
          {row(<LegendIcon><Images /></LegendIcon>, "Photos uploaded")}
          {row(<LegendIcon><Icons.Check /></LegendIcon>, "Done")}
        </div>
        <p className="m-0 mt-3 mb-1.5 text-xs text-muted-foreground">Marks</p>
        <div className="grid grid-cols-2 gap-y-2">
          {row(<LegendIcon ring={OVERDUE} />, "Overdue")}
          {row(<span className="relative"><LegendIcon /><span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full" style={{ background: NEEDS_ACTION }} /></span>, "Needs action")}
          {row(<LegendIcon ring="#475569" />, "Selected")}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

const roundControl = "!size-8 !rounded-full !border-0 !bg-background !p-0 shadow-md";

export function CurrentMap({ missions, season, baseMap, onBaseMapChange }: {
  missions: CurrentMission[];
  season: Season;
  baseMap: "satellite" | "map";
  onBaseMapChange: (b: "satellite" | "map") => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [parcels, setParcels] = useState<FeatureCollection | null>(null);
  const markersRef = useRef<{ marker: Marker; root: Root }[]>([]);

  // Map + parcel outlines.
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new MapLibreMap({
      container: containerRef.current, style: SATELLITE, bounds: SITE_BOUNDS,
      fitBoundsOptions: { padding: { top: 60, bottom: 30, left: 340, right: 70 } }, attributionControl: false,
    });
    mapRef.current = map;
    const addSite = () => {
      if (map.getSource("parcels")) return;
      map.addSource("parcels", { type: "geojson", data: SITE_GEOJSON_URL });
      map.addLayer({ id: "parcel-fill", type: "fill", source: "parcels", filter: ["==", ["get", "linear"], false],
        paint: { "fill-color": PARCEL, "fill-opacity": 0.12 } });
      map.addLayer({ id: "parcel-line", type: "line", source: "parcels",
        layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": PARCEL, "line-width": 3 } });
    };
    map.on("style.load", addSite);
    fetch(SITE_GEOJSON_URL).then((r) => r.json()).then(setParcels).catch(() => undefined);
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);
    return () => { ro.disconnect(); map.remove(); mapRef.current = null; };
  }, []);

  // Base map switch.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    mapRef.current?.setStyle(baseMap === "map" ? STREET : SATELLITE);
  }, [baseMap]);

  // Mission markers: one per located mission, on its parcel (or its survey point).
  const [located, setLocated] = useState(0);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !parcels) return;
    const byName = new Map(parcels.features.map((f: Feature) => [f.properties?.name as string, f.geometry]));
    const points = new Map(surveyPointsFor(season).map((p) => [p.name, [p.lon, p.lat] as Position]));
    let count = 0;
    for (const m of missions) {
      const at = m.parcel ? centreOf(byName.get(m.parcel)!) : m.point ? points.get(m.point) : null;
      if (!at) continue;
      count++;
      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", `${m.name}, ${STATUS_LABEL[m.status]}${isOverdue(m) ? ", overdue" : ""}`);
      el.className = "cursor-pointer border-0 bg-transparent p-0";
      const root = createRoot(el);
      root.render(<MissionMarker m={m} />);
      const popupBody = document.createElement("div");
      popupBody.className = "text-xs";
      popupBody.textContent = `${m.name} · ${STATUS_LABEL[m.status]}`;
      const marker = new Marker({ element: el })
        .setLngLat(at as [number, number])
        .setPopup(new Popup({ offset: 16, closeButton: false }).setDOMContent(popupBody))
        .addTo(map);
      markersRef.current.push({ marker, root });
    }
    setLocated(count);
    return () => {
      for (const { marker, root } of markersRef.current) { marker.remove(); setTimeout(() => root.unmount()); }
      markersRef.current = [];
    };
  }, [missions, parcels, season]);

  const segment = (value: "satellite" | "map", label: string) => (
    <button
      type="button" aria-pressed={baseMap === value} onClick={() => onBaseMapChange(value)}
      className={`cursor-pointer rounded-md px-4 py-1.5 text-xs font-medium ${baseMap === value ? "bg-background shadow-sm" : "text-foreground/80"}`}
    >
      {label}
    </button>
  );

  return (
    <div ref={frameRef} className="relative h-[420px] overflow-hidden rounded-2xl bg-[#c4c4c4] [&:fullscreen]:h-full">
      <div ref={containerRef} className="!absolute inset-0 h-full w-full" aria-label="Map of Ornithology House" />

      <div className="absolute top-3 left-3 z-[2] flex items-center gap-2">
        <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-background px-3 text-xs font-medium shadow-sm">
          <Icons.MapPin className="size-3.5" />
          {located} on map · {missions.length - located} without location
        </span>
        <Button variant="outline" size="sm" className="!h-8 !rounded-lg !border-0 shadow-sm">
          <SquareDashedPointer />Select area
        </Button>
      </div>

      <div className="absolute top-3 right-3 z-[2] flex rounded-lg bg-muted/90 p-1 shadow-sm">
        {segment("satellite", "Satellite")}
        {segment("map", "Map")}
      </div>

      <Legend />

      <div className="absolute right-3 bottom-3 z-[2] flex flex-col items-center gap-3">
        <Button variant="elevated" size="icon" className={roundControl} aria-label="Full screen"
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : frameRef.current?.requestFullscreen())}>
          <Maximize />
        </Button>
        <div className="flex flex-col overflow-hidden rounded-md bg-background shadow-md">
          <button className="flex size-8 cursor-pointer items-center justify-center border-b border-border" aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn()}>
            <Icons.Plus className="size-4" />
          </button>
          <button className="flex size-8 cursor-pointer items-center justify-center" aria-label="Zoom out" onClick={() => mapRef.current?.zoomOut()}>
            <Icons.Minus className="size-4" />
          </button>
        </div>
        <button className="flex size-6 cursor-pointer items-center justify-center rounded-full bg-black text-white" aria-label="Map attribution"
          title={baseMap === "satellite" ? "Imagery © Esri, Maxar, Earthstar Geographics | MapLibre" : "OpenFreeMap © OpenMapTiles Data from OpenStreetMap | MapLibre"}>
          <Icons.Info className="size-4" />
        </button>
      </div>
    </div>
  );
}
