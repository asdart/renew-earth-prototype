"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Map as MapLibreMap, Popup, type GeoJSONSource, type MapLayerMouseEvent, type MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection } from "geojson";
import {
  Checkbox, Collapsible, CollapsibleContent, CollapsibleTrigger, Icons, Tooltip, TooltipContent, TooltipTrigger,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "../asset-icon";
import { Images, Satellite } from "../lucide-extra";
import { cooperativeGestureOptions, relaxGesturesInFullScreen, zoomTip } from "../map-gestures";
import { withGreyscale } from "../map-greyscale";
import {
  ATTRIBUTION, FIT_PADDING, focusRing, LineSample, loadParcelBoxes, MapControl, SATELLITE_STYLE, sitePalette,
  STREET_STYLE_URL, type BaseMap, type Bounds, type SitePalette,
} from "../mission-map";
import { SITE_BOUNDS, SITE_EDGES_URL, SITE_GEOJSON_URL } from "../site-geo";
import { daysLabel, daysOverdue, EV_STATUS_ORDER, fieldByParcel, isOverdue, nextTask, type EvMission, type EvStatus } from "./data";
import { OwnerAvatar } from "./owner-avatar";
import { FIELD_POINTS } from "./field-points";
import { evGroupUrl, evPinUrl, GROUP_SIDE, PIN_H, PIN_HEAD, PIN_TIP, PIN_W, registerEvMarkers, setPinTone, type PinTone } from "./ev-pins";
import { MORPH_MS, MorphLayer, type Ghost } from "./ev-morph";
import { idsInView, PillLayer } from "./ev-pill-layer";
import { EV_STATUS, EvStatusTag, OverdueIcon, StatusDot } from "./status";

/*
 * The Evenlode site map:
 * - one marker per mission, at its next task's location, in its status colour and icon;
 * - missions in the same field share one white marker with their count; clicking it lists them;
 * - hover a marker for a card (owner, status, tasks, PO, category, due or completed date);
 * - click a mission to open its side panel (which also highlights its table row and zooms to it);
 * - cancelled missions are never drawn; everything else matches the table exactly.
 */

const SITE_SOURCES = ["parcels", "parcel-edges", "ev-markers"];
const SITE_LAYERS = ["parcel-fill", "parcel-outline", "parcel-boundary", "linear-features", "parcel-selected-fill", "parcel-selected", "ev-halo-outer", "ev-halo-inner", "ev-markers"];
const BRAND_500 = "#6d55aa";

interface Marker {
  key: string;
  kind: "mission" | "group";
  field: string;
  missions: EvMission[];
  lon: number;
  lat: number;
  /** Zoomed in, pins that share a spot fan out sideways: 3 is centred, each step is SLOT_STEP px. */
  slot?: number;
}

/** From this zoom a field's count marker spreads into its missions' pins. */
const SPREAD_ZOOM = 16;
const SLOT_STEP = 30;
const SLOTS = [0, 1, 2, 3, 4, 5, 6];

/** Room kept clear around the site when fitting: the legend's side on desktop; on a narrow (phone) map just the controls. */
const fitPadding = (width: number, empty: boolean) =>
  width < 560 ? { top: 48, bottom: 24, left: 24, right: 60 } : empty ? { ...FIT_PADDING, left: 340 } : FIT_PADDING;

/** Missions → markers: one per mission, or one per field when the field has several (until zoomed in). */
function toMarkers(missions: EvMission[], spread: boolean): Marker[] {
  const byField = new Map<string, EvMission[]>();
  for (const m of missions) byField.set(m.field, [...(byField.get(m.field) ?? []), m]);
  return [...byField.entries()].flatMap(([field, list]): Marker[] => {
    if (list.length === 1) {
      const t = nextTask(list[0]);
      return [{ key: list[0].id, kind: "mission", field, missions: list, lon: t.lon, lat: t.lat }];
    }
    if (spread) {
      // One pin per mission at its next task; pins on (nearly) the same spot fan out side by side.
      const spots = new Map<string, EvMission[]>();
      for (const m of list) {
        const t = nextTask(m);
        const k = `${t.lon.toFixed(5)},${t.lat.toFixed(5)}`;
        spots.set(k, [...(spots.get(k) ?? []), m]);
      }
      return [...spots.values()].flatMap((group) => group.map((m, i): Marker => {
        const t = nextTask(m);
        const slot = group.length > 1 ? Math.max(0, Math.min(6, 3 + i - Math.floor((group.length - 1) / 2))) : 3;
        return { key: m.id, kind: "mission", field, missions: [m], lon: t.lon, lat: t.lat, slot };
      }));
    }
    const [lon, lat] = FIELD_POINTS[field]?.label ?? [list[0].tasks[0].lon, list[0].tasks[0].lat];
    return [{ key: `field:${field}`, kind: "group", field, missions: list, lon, lat }];
  });
}

/**
 * Field colours. On the street map (colour or greyscale) the fields use the brand primary — violet
 * outlines, divisions and a light violet tint — instead of the yellow that's there for satellite imagery.
 */
const evPalette = (base: BaseMap, grey: boolean): SitePalette => (base === "map" ? sitePalette("map", true) : sitePalette(base, grey));

/** Image, anchor and origin of a marker as an HTML ghost (matching how the symbol layer draws it). */
function ghostBase(mk: Marker) {
  if (mk.kind === "group") {
    return { src: evGroupUrl(mk.missions.length), w: GROUP_SIDE, h: GROUP_SIDE, left: -GROUP_SIDE / 2, top: -GROUP_SIDE / 2, origin: "50% 50%" };
  }
  const dx = ((mk.slot ?? 3) - 3) * SLOT_STEP;
  return { src: evPinUrl(mk.missions[0].status), w: PIN_W, h: PIN_H, left: -PIN_W / 2 + dx, top: -PIN_TIP, origin: `50% ${PIN_TIP - PIN_HEAD}px` };
}

/**
 * Ghosts for one morph. Spreading: each field's count marker shrinks away while its missions' pins
 * grow out of it and travel to their own spots (staggered). Grouping: the reverse. Others stay still.
 */
function morphGhosts(map: MapLibreMap, prev: Marker[], next: Marker[], spreading: boolean): Ghost[] {
  const shown = { s: 1, o: 1, blur: false };
  const gone = { s: 0.25, o: 0, blur: true };
  const groups = new Map((spreading ? prev : next).filter((m) => m.kind === "group").map((g) => [g.field, g]));
  const ghosts: Ghost[] = [];
  const stagger = new Map<string, number>();
  for (const mk of spreading ? next : prev) {
    const base = ghostBase(mk);
    const group = mk.kind === "mission" ? groups.get(mk.field) : undefined;
    if (!group) continue;
    // Offset that puts this pin's head on the count marker's centre.
    const c = map.project([group.lon, group.lat]);
    const p = map.project([mk.lon, mk.lat]);
    const dx = c.x - (p.x + base.left + PIN_W / 2);
    const dy = c.y - (p.y - PIN_HEAD);
    const i = stagger.get(group.field) ?? 0;
    stagger.set(group.field, i + 1);
    ghosts.push({
      key: `pin:${mk.key}`, ...base, at: [mk.lon, mk.lat],
      from: spreading ? { x: dx, y: dy, ...gone } : { x: 0, y: 0, ...shown },
      to: spreading ? { x: 0, y: 0, ...shown } : { x: dx, y: dy, ...gone },
      motion: spreading ? "open" : "close", delay: spreading ? Math.min(i, 6) * 30 : 0,
    });
  }
  for (const g of groups.values()) {
    ghosts.push({
      key: `group:${g.key}`, ...ghostBase(g), at: [g.lon, g.lat],
      from: spreading ? { x: 0, y: 0, ...shown } : { x: 0, y: 0, ...gone },
      to: spreading ? { x: 0, y: 0, ...gone } : { x: 0, y: 0, ...shown },
      // Grouping: the count pops back in once the pins have started to gather.
      motion: spreading ? "close" : "open", delay: spreading ? 0 : 120,
    });
  }
  // Everything else stays where it is.
  const moving = new Set([...groups.keys()]);
  for (const mk of next) {
    if (moving.has(mk.field)) continue;
    ghosts.push({ key: `still:${mk.key}`, ...ghostBase(mk), at: [mk.lon, mk.lat], from: { x: 0, y: 0, ...shown }, to: { x: 0, y: 0, ...shown }, motion: "still", delay: 0 });
  }
  return ghosts;
}

const toFeatures = (markers: Marker[]): FeatureCollection => ({
  type: "FeatureCollection",
  features: markers.map((mk) => {
    const status = mk.missions[0].status;
    return {
      type: "Feature",
      properties: {
        key: mk.key, kind: mk.kind, field: mk.field, slot: mk.slot ?? 3, missions: mk.missions.map((m) => m.id).join(","),
        icon: mk.kind === "group" ? `ev-group-${Math.min(mk.missions.length, 20)}` : `ev-${status}`,
        color: mk.kind === "group" || status === "draft" ? BRAND_500 : EV_STATUS[status].color,
        // Draw order: open work above finished work.
        sort: mk.kind === "group" ? 5 : ({ draft: 1, completed: 0 } as Partial<Record<EvStatus, number>>)[status] ?? 3,
      },
      geometry: { type: "Point", coordinates: [mk.lon, mk.lat] },
    };
  }),
});

/* ── Cards shown in map popups (rendered with React into the popup) ── */


const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "31/03/27" → "31 Mar 2027"; this year's dates drop the year ("19 Dec"). */
const shortDate = (d: string) => {
  const [dd, mm, yy] = d.split("/");
  return `${Number(dd)} ${MONTHS[Number(mm) - 1]}${yy === "26" ? "" : ` 20${yy}`}`;
};
/** Photos uploaded and still waiting for a decision. */
const photosToReview = (m: EvMission) =>
  m.tasks.filter((t) => t.kind === "photos" && t.status === "photosUploaded").reduce((n, t) => n + Math.max(0, t.photos - t.approved), 0);

/**
 * The hover / click card for one mission: only what you need from the map —
 * what it is (name, PO), where it stands (status, photos to review), who has it and when it's due.
 * Field, tasks, next task and category stay in the table and side panel.
 */
export function MissionCard({ m, onReview }: { m: EvMission; onReview?: (id: string) => void }) {
  // Figma "Renew Earth – Design" 38:29069 (card) and 38:29007 (with Review photos).
  const overdue = isOverdue(m);
  const review = m.status === "photosUploaded" && photosToReview(m) > 0;
  return (
    <div className="flex w-[167px] flex-col gap-3 text-xs leading-4">
      <div className="flex flex-col">
        <p className="m-0 truncate font-semibold tracking-[-0.3px] text-[#010618]" title={m.name}>{m.name}</p>
        <div className="flex flex-col items-start gap-2 pt-2">
          {m.poNumber && <p className="m-0 font-medium text-muted-foreground tabular-nums">{m.poNumber}</p>}
          <EvStatusTag status={m.status} />
          <div className="flex w-full items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5 font-medium text-muted-foreground">
              <OwnerAvatar owner={m.owner} size={20} />
              <span className="truncate">{m.owner ?? "Unassigned"}</span>
            </span>
            {m.completedDate ? (
              <span className="flex flex-none items-center gap-0.5 font-medium text-[#047857]"><Icons.Check className="size-3.5" />{shortDate(m.completedDate)}</span>
            ) : overdue ? (
              <span className="flex flex-none items-center gap-0.5 font-medium text-destructive" title={`${daysLabel(daysOverdue(m))} overdue`}><OverdueIcon className="size-3.5" />{shortDate(m.dueDate)}</span>
            ) : (
              <span className="flex flex-none items-center gap-0.5 font-medium text-muted-foreground" title="Due date"><Icons.Calendar className="size-3.5" />{shortDate(m.dueDate)}</span>
            )}
          </div>
        </div>
      </div>
      {review && onReview && (
        <div className="border-t border-border pt-3">
          <button
            type="button" onClick={() => onReview(m.id)}
            className="flex w-full cursor-pointer items-center justify-center rounded-full bg-secondary px-3 py-2 text-xs leading-none font-semibold text-secondary-foreground hover:bg-[color-mix(in_srgb,var(--secondary)_80%,var(--primary)_20%)] focus-visible:outline-3 focus-visible:outline-ring/50"
          >
            Review photos
          </button>
        </div>
      )}
    </div>
  );
}

/** The card for a field's group: its missions, each opening its side panel. */
function GroupCard({ field, missions, onOpen }: { field: string; missions: EvMission[]; onOpen?: (id: string) => void }) {
  return (
    <div className="w-[260px] text-xs leading-4">
      <p className="m-0 text-sm leading-5 font-semibold text-foreground">{fieldByParcel(field)?.name}</p>
      <p className="m-0 mt-0.5 text-muted-foreground">{missions.length} missions in this field{onOpen ? "" : " · click to choose one"}</p>
      <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
        {missions.map((m) => {
          const body = (
            <>
              <StatusDot status={m.status} />
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">{m.name}</span>
              {isOverdue(m) && <OverdueIcon className="size-3.5 text-destructive" />}
              {onOpen && <Icons.ChevronRight className="size-4 text-muted-foreground" />}
            </>
          );
          return (
            <li key={m.id}>
              {onOpen ? (
                <button
                  type="button" onClick={() => onOpen(m.id)}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-left hover:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50"
                  aria-label={`Open ${m.name}, ${EV_STATUS[m.status].label}${isOverdue(m) ? ", overdue" : ""}`}
                >
                  {body}
                </button>
              ) : <span className="flex items-center gap-2 px-1.5 py-1">{body}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ── Legend ── */

function LegendRow({ icon, label, count, muted }: { icon: React.ReactNode; label: string; count: number | string; muted?: boolean }) {
  return (
    <div className={`flex items-center justify-between py-0.5 pr-1 text-xs leading-4 ${muted ? "text-muted-foreground" : ""}`}>
      <span className="inline-flex items-center gap-2">{icon}{label}</span>
      <span className="text-[#787d8f] tabular-nums">{count}</span>
    </div>
  );
}

function Legend({ missions, showCompleted, palette, overdueOnly, onToggleOverdue }: {
  missions: EvMission[]; showCompleted: boolean; palette: SitePalette; overdueOnly: boolean; onToggleOverdue: () => void;
}) {
  const [open, setOpen] = useState(true);
  const count = (s: EvStatus) => missions.filter((m) => m.status === s).length;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="absolute bottom-[13px] left-[13px] z-[2] w-[212px] rounded-xl border border-border bg-background p-3 shadow-xs">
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
          {EV_STATUS_ORDER.filter((s) => EV_STATUS[s].onMap).map((s) => (
            <LegendRow
              key={s} icon={<StatusDot status={s} size={12} />} label={EV_STATUS[s].label}
              count={s === "completed" && !showCompleted ? "Hidden" : count(s)} muted={s === "completed" && !showCompleted}
            />
          ))}
        </div>
        <div className="mt-2.5 border-t border-black/10 pt-1.5">
          {/* Clicking shows only the overdue missions, on the map and in the table. */}
          <button
            type="button" aria-pressed={overdueOnly} onClick={onToggleOverdue}
            disabled={!overdueOnly && missions.filter(isOverdue).length === 0}
            title={overdueOnly ? "Show all missions" : "Show only overdue missions"}
            className={`-mx-1.5 w-[calc(100%+0.75rem)] cursor-pointer rounded-md px-1.5 text-left transition-colors hover:bg-background-muted disabled:cursor-default disabled:hover:bg-transparent ${overdueOnly ? "bg-secondary" : ""} ${focusRing}`}
          >
            <LegendRow icon={<OverdueIcon className="size-3 text-destructive" />} label={overdueOnly ? "Overdue (showing only)" : "Overdue"} count={missions.filter(isOverdue).length} />
          </button>
        </div>
        <div className="mt-2.5 flex flex-col gap-1.5 border-t border-black/10 pt-2.5 text-xs leading-4">
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex size-3 items-center justify-center rounded-full border border-black/20 bg-white text-[8px] font-semibold text-[#3f3f3f]">2</span>
            Missions in one field
          </span>
          <span className="inline-flex items-center gap-2"><LineSample color={palette.outline} thin />Site boundary</span>
          <span className="inline-flex items-center gap-2"><LineSample color={palette.outline} dashed />Field division</span>
          <span className="inline-flex items-center gap-2"><LineSample color={palette.linear} />Hedgerow / line of trees</span>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}


/** v2 legend: statuses only, each with a checkbox that filters the map, the table and the filter. Collapses to an icon button. */
export interface StatusLegendControl {
  selected: EvStatus[];
  /** Missions per status among what the other filters and search leave. */
  counts: Record<EvStatus, number>;
  onToggle: (s: EvStatus) => void;
  /** Replace the ticked statuses (select / deselect all). */
  onSet: (statuses: EvStatus[]) => void;
}
/** Figma "Status" legend (Renew Earth – Design, node 38:27978): outline status icons from the file, in public/legend. */
export const LEGEND_ICON: Partial<Record<EvStatus, string>> = {
  draft: "/legend/pencil.svg",
  notStarted: "/legend/clock.svg",
  inProgress: "/legend/play.svg",
  waitingUpload: "/legend/cloud-upload.svg",
  photosUploaded: "/legend/image.svg",
  completed: "/legend/check.svg",
};

function StatusLegend({ control }: { control: StatusLegendControl }) {
  // Open by default on desktop; on phones it starts closed so it doesn't cover the map.
  const [open, setOpen] = useState(() => typeof window === "undefined" || window.matchMedia("(min-width: 768px)").matches);
  const onMap = EV_STATUS_ORDER.filter((s) => EV_STATUS[s].onMap);
  const allOn = onMap.every((s) => control.selected.includes(s));
  const noneOn = onMap.every((s) => !control.selected.includes(s));
  const footerBtn = `cursor-pointer rounded text-xs leading-4 font-medium text-muted-foreground hover:text-foreground disabled:cursor-default disabled:opacity-50 disabled:hover:text-muted-foreground ${focusRing}`;
  return (
    <div
      data-open={open}
      className="t-morph border border-[#e2e8f0] bg-background shadow-[0_1px_1px_rgba(0,0,0,0.05)] data-[open=true]:!w-[226px] data-[open=true]:!rounded-[14px]"
      style={{ "--morph-h": "218px" } as React.CSSProperties}
    >
      <button
        type="button" aria-label="Show status legend" aria-expanded={open} tabIndex={open ? -1 : 0} onClick={() => setOpen(true)}
        className={`t-morph-btn hover:bg-background-muted ${focusRing}`}
      >
        <Icons.Info className="size-4" />
      </button>
      <div role="group" aria-label="Status legend and filter" aria-hidden={!open} inert={!open} className="t-morph-menu !w-[224px] flex flex-col gap-2.5 p-3">
        <div className="flex flex-col">
          <div className="flex items-start justify-between">
            <span className="text-xs leading-4 font-semibold tracking-[-0.3px] text-[#010618]">Status</span>
            <button type="button" aria-label="Hide status legend" onClick={() => setOpen(false)} className={`inline-flex size-4 cursor-pointer items-center justify-center rounded text-foreground hover:bg-background-muted ${focusRing}`}>
              <Icons.X className="size-4" />
            </button>
          </div>
          <div className="flex flex-col gap-0.5 pt-2">
            {onMap.map((s) => {
              const on = control.selected.includes(s);
              const id = `ev-legend-${s}`;
              return (
                <div key={s} className="flex items-center py-0.5 pr-1">
                  <div className="flex items-start gap-2">
                    <Checkbox id={id} checked={on} onCheckedChange={() => control.onToggle(s)} aria-label={`Show ${EV_STATUS[s].label}`} />
                    <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-xs leading-4 text-[#020617]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={LEGEND_ICON[s]} alt="" width={12} height={12} className="size-3 flex-none" />
                      {EV_STATUS[s].label}
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="border-t border-black/10 pt-1.5">
          <div className="flex h-5 items-end justify-between pr-1">
            <button type="button" className={footerBtn} disabled={allOn} onClick={() => control.onSet([...new Set([...control.selected, ...onMap])])}>Select all</button>
            <button type="button" className={footerBtn} disabled={noneOn} onClick={() => control.onSet(control.selected.filter((x) => !onMap.includes(x)))}>Deselect all</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── The map ── */

export function EvMap({ missions, showCompleted, openMissionId, hoverMissionId, onOpenMission, coverRight = 0, fitRequest = 0, children, emptyState = false, overdueOnly = false, onToggleOverdue = () => undefined, statusLegend, markerStyle = "pins", onHoverMission, onReviewMission, onAreaChange, pinTone = "vivid", fill = false, insetBottom = 0, onOpenStatus, controlsOffset = 0 }: {
  /** Phone layout: the map fills its parent (full screen), with no rounded frame or zoom tip underneath. */
  fill?: boolean;
  /** Phone layout: how much of the map's bottom a sheet covers, so the controls and legend sit above it. */
  insetBottom?: number;
  /** Phones: instead of the floating legend, a "Status" pill that opens the status bottom sheet. */
  onOpenStatus?: () => void;
  /** Phones: extra room above the controls (for the floating + button). */
  controlsOffset?: number;
  /** Pin colours: vivid (v4) or pastel like the table's status tags (v5). */
  pinTone?: PinTone;
  /** "pills": Airbnb-style markers (pills that shrink to dots when crowded, a card on click, no count markers). */
  markerStyle?: "pins" | "pills";
  /** Pills: hovering a marker highlights its table row. */
  onHoverMission?: (id: string | null) => void;
  onReviewMission?: (id: string) => void;
  /** Pills: the missions inside the map's view ("search as I move the map"), or null for all. */
  onAreaChange?: (ids: Set<string> | null) => void;
  /** v2: the legend becomes a status filter (checkboxes), without overdue, line samples or the stats line. */
  statusLegend?: StatusLegendControl;
  /** The legend's Overdue row filters the page to overdue missions. */
  overdueOnly?: boolean;
  onToggleOverdue?: () => void;
  /** The page's visible missions (same set as the table). Cancelled ones are left off the map. */
  missions: EvMission[];
  showCompleted: boolean;
  openMissionId: string | null;
  /** A mission hovered in the table: its marker is emphasised. */
  hoverMissionId: string | null;
  onOpenMission: (id: string) => void;
  /** Width of the side panel covering the right of the screen, so zooms avoid it. */
  coverRight?: number;
  fitRequest?: number;
  /** Overlay content (the empty state). */
  children?: React.ReactNode;
  emptyState?: boolean;
}) {
  // Set before the map registers its images and before ghosts read pin URLs.
  setPinTone(pinTone);
  const frameRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [baseMap, setBaseMap] = useState<BaseMap>("satellite");
  const [grey, setGrey] = useState(false);
  const edgesRef = useRef<FeatureCollection | null>(null);

  const onMap = useMemo(() => missions.filter((m) => EV_STATUS[m.status].onMap && !!m.field), [missions]);
  const cancelled = missions.length - onMap.length;
  const coverRightRef = useRef(coverRight);
  coverRightRef.current = coverRight;
  const [spread, setSpread] = useState(false);
  const pills = markerStyle === "pills";
  const pillsRef = useRef(pills);
  pillsRef.current = pills;
  const markers = useMemo(() => (pills ? [] : toMarkers(onMap, spread)), [onMap, spread, pills]);
  const [mapObj, setMapObj] = useState<MapLibreMap | null>(null);
  const [selectedPill, setSelectedPill] = useState<string | null>(null);
  // "Search as I move the map": on, the table follows the map's view; off, a "Search this area" button appears after a move.
  const [searchOnMove, setSearchOnMove] = useState(true);
  const [areaDirty, setAreaDirty] = useState(false);
  const searchOnMoveRef = useRef(searchOnMove);
  searchOnMoveRef.current = searchOnMove;
  const missionsRef = useRef(missions);
  missionsRef.current = missions;
  const areaRef = useRef(onAreaChange);
  areaRef.current = onAreaChange;
  const searchArea = () => { const map = mapRef.current; if (map) areaRef.current?.(idsInView(map, missionsRef.current)); setAreaDirty(false); };
  const markersRef = useRef(markers);
  markersRef.current = markers;

  // Grouping ↔ spreading: when the zoom crosses the spread level, play the morph with HTML ghosts.
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const prevMarkers = useRef<{ list: Marker[]; spread: boolean }>({ list: markers, spread });
  useEffect(() => {
    const prev = prevMarkers.current;
    prevMarkers.current = { list: markers, spread };
    const map = mapRef.current;
    if (!map || pills || prev.spread === spread || !map.getLayer("ev-markers")) return;
    const ghostsNow = morphGhosts(map, prev.list, markers, spread);
    if (!ghostsNow.some((g) => g.motion !== "still")) return;
    map.setPaintProperty("ev-markers", "icon-opacity", 0);
    setGhosts(ghostsNow);
    const finish = () => {
      if (map.getLayer("ev-markers")) map.setPaintProperty("ev-markers", "icon-opacity", 1);
      setGhosts([]);
    };
    const t = window.setTimeout(finish, MORPH_MS);
    // Interrupted (e.g. zooming back across the level): end this morph cleanly first.
    return () => { window.clearTimeout(t); finish(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers]);
  const openRef = useRef(onOpenMission);
  const reviewRef = useRef(onReviewMission);
  reviewRef.current = onReviewMission;
  openRef.current = onOpenMission;
  const byId = useMemo(() => new Map(missions.map((m) => [m.id, m])), [missions]);
  const byIdRef = useRef(byId);
  byIdRef.current = byId;

  // Popups: one follows the hover, one stays after clicking a field's group.
  const hoverPopup = useRef<{ popup: Popup; root: Root; el: HTMLDivElement } | null>(null);
  const listPopup = useRef<{ popup: Popup; root: Root; el: HTMLDivElement } | null>(null);
  const makePopup = (opts: ConstructorParameters<typeof Popup>[0]) => {
    const el = document.createElement("div");
    return { popup: new Popup(opts).setDOMContent(el), root: createRoot(el), el };
  };

  // Update the markers whenever the visible set changes.
  useEffect(() => {
    const src = mapRef.current?.getSource("ev-markers") as GeoJSONSource | undefined;
    src?.setData(toFeatures(markers));
    listPopup.current?.popup.remove();
  }, [markers]);

  // The open (or table-hovered) mission: rings around its marker, its field outlined.
  const emphasised = hoverMissionId ?? openMissionId;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      if (!map.getLayer("ev-halo-outer")) return;
      const mk = markersRef.current.find((x) => x.missions.some((m) => m.id === emphasised));
      map.setFilter("ev-halo-outer", ["==", ["get", "key"], mk?.key ?? ""]);
      map.setFilter("ev-halo-inner", ["==", ["get", "key"], mk?.key ?? ""]);
      // A pin's rings sit round its head (the pin's tip is the location); a field's count marker is centred.
      for (const id of ["ev-halo-outer", "ev-halo-inner"]) map.setPaintProperty(id, "circle-translate", mk?.kind === "group" ? [0, 0] : [((mk?.slot ?? 3) - 3) * SLOT_STEP, -PIN_HEAD]);
      const open = openMissionId ? byIdRef.current.get(openMissionId) : null;
      map.setFilter("parcel-selected", ["==", ["get", "name"], open?.field ?? ""]);
      const em = emphasised ? byIdRef.current.get(emphasised) : null;
      map.setFilter("parcel-selected-fill", ["==", ["get", "name"], em?.field ?? ""]);
    };
    if (map.isStyleLoaded()) apply(); else map.once("idle", apply);
  }, [emphasised, openMissionId, markers]);

  // Zoom to the open mission: its field and its tasks.
  useEffect(() => {
    const map = mapRef.current;
    const m = openMissionId ? byIdRef.current.get(openMissionId) : null;
    if (!map || !m) return;
    if (pillsRef.current) {
      // Like Airbnb, opening doesn't zoom: the map only pans if the mission is off screen or under the panel.
      const t = nextTask(m);
      const p = map.project([t.lon, t.lat]);
      const { clientWidth: W, clientHeight: H } = map.getContainer();
      const frame = frameRef.current?.getBoundingClientRect();
      const hidden = frame && coverRight ? Math.max(0, frame.right - (window.innerWidth - coverRight)) : 0;
      if (p.x < 40 || p.y < 40 || p.x > W - hidden - 40 || p.y > H - 40) map.easeTo({ center: [t.lon, t.lat], offset: [-hidden / 2, 0], duration: 500 });
      return;
    }
    void loadParcelBoxes().then((boxes) => {
      const box: Bounds = [...(boxes.get(m.field) ?? [Infinity, Infinity, -Infinity, -Infinity])] as Bounds;
      for (const t of m.tasks) {
        box[0] = Math.min(box[0], t.lon); box[1] = Math.min(box[1], t.lat);
        box[2] = Math.max(box[2], t.lon); box[3] = Math.max(box[3], t.lat);
      }
      if (box[0] === Infinity || mapRef.current !== map) return;
      const frame = frameRef.current?.getBoundingClientRect();
      const hidden = frame && coverRight ? Math.max(0, frame.right - (window.innerWidth - coverRight)) : 0;
      map.fitBounds([[box[0], box[1]], [box[2], box[3]]], { padding: { top: 80, bottom: 60, left: 260, right: 120 + hidden }, maxZoom: 17, duration: 700 });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openMissionId, fitRequest]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const map = new MapLibreMap({
      // In the empty state the message sits on the left, so frame the site to its right.
      container, style: SATELLITE_STYLE, bounds: SITE_BOUNDS, fitBoundsOptions: { padding: fill ? { top: 72, bottom: insetBottom + 16, left: 20, right: 68 } : fitPadding(container.clientWidth, emptyState) },
      attributionControl: false, canvasContextAttributes: { preserveDrawingBuffer: true },
      ...cooperativeGestureOptions,
    });
    mapRef.current = map;
    setMapObj(map);
    registerEvMarkers(map);
    map.on("moveend", () => {
      if (!pillsRef.current) return;
      if (searchOnMoveRef.current) areaRef.current?.(idsInView(map, missionsRef.current));
      else setAreaDirty(true);
    });
    // Zoomed in far enough, a field's count spreads into its missions' pins.
    map.on("zoom", () => setSpread(map.getZoom() >= SPREAD_ZOOM));
    const stopRelaxing = relaxGesturesInFullScreen(map, frameRef.current!);
    const p = sitePalette("satellite", false);
    hoverPopup.current = makePopup({ closeButton: false, closeOnClick: false, focusAfterOpen: false, offset: 12, maxWidth: "300px", className: "ev-card ev-card-v4" });
    listPopup.current = makePopup({ closeButton: true, closeOnClick: true, offset: 12, maxWidth: "300px", className: "ev-card" });

    map.on("load", () => {
      map.addSource("parcels", { type: "geojson", data: SITE_GEOJSON_URL, promoteId: "name" });
      map.addSource("ev-markers", { type: "geojson", data: toFeatures(markersRef.current) });
      map.addLayer({
        id: "parcel-fill", type: "fill", source: "parcels", filter: ["==", ["get", "linear"], false],
        paint: { "fill-color": p.fill, "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], p.fillOpacity[1], p.fillOpacity[0]] },
      });
      map.addSource("parcel-edges", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "parcel-outline", type: "line", source: "parcel-edges", filter: ["==", ["get", "kind"], "division"],
        layout: { "line-join": "round" }, paint: { "line-color": p.outline, "line-width": 1.5, "line-dasharray": [2, 1.5] },
      });
      map.addLayer({
        id: "parcel-boundary", type: "line", source: "parcel-edges", filter: ["==", ["get", "kind"], "boundary"],
        layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": p.outline, "line-width": 2 },
      });
      fetch(SITE_EDGES_URL).then((r) => r.json()).then((fc: FeatureCollection) => {
        edgesRef.current = fc;
        (map.getSource("parcel-edges") as GeoJSONSource | undefined)?.setData(fc);
      }).catch(() => undefined);
      map.addLayer({
        id: "linear-features", type: "line", source: "parcels", filter: ["==", ["get", "linear"], true],
        layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": p.linear, "line-width": 3, "line-opacity": 0.9 },
      });
      map.addLayer({
        id: "parcel-selected-fill", type: "fill", source: "parcels", filter: ["==", ["get", "name"], ""],
        paint: { "fill-color": "#fde047", "fill-opacity": 0.3 },
      });
      map.addLayer({
        id: "parcel-selected", type: "line", source: "parcels", filter: ["==", ["get", "name"], ""],
        layout: { "line-join": "round" }, paint: { "line-color": p.selected, "line-width": 4 },
      });
      // Selection rings (Figma 25:26436): 88px at 10% and 36px at 20% of the marker's colour.
      map.addLayer({
        id: "ev-halo-outer", type: "circle", source: "ev-markers", filter: ["==", ["get", "key"], ""],
        paint: { "circle-radius": 44, "circle-color": ["get", "color"], "circle-opacity": 0.12 },
      });
      map.addLayer({
        id: "ev-halo-inner", type: "circle", source: "ev-markers", filter: ["==", ["get", "key"], ""],
        paint: { "circle-radius": 18, "circle-color": ["get", "color"], "circle-opacity": 0.25 },
      });
      map.addLayer({
        id: "ev-markers", type: "symbol", source: "ev-markers",
        layout: {
          "icon-image": ["get", "icon"], "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["get", "sort"],
          // Pins point at the mission's location with their tip; the count marker for a field is centred on it.
          "icon-anchor": ["case", ["==", ["get", "kind"], "group"], "center", "bottom"],
          "icon-offset": ["case", ["==", ["get", "kind"], "group"], ["literal", [0, 0]],
            ["match", ["get", "slot"], ...SLOTS.flatMap((n) => [n, ["literal", [(n - 3) * SLOT_STEP, PIN_H - PIN_TIP]]]), ["literal", [0, PIN_H - PIN_TIP]]]] as unknown as [number, number],
        },
        // Hidden instantly (no fade) while the grouping/spreading morph plays over it.
        paint: { "icon-opacity": 1, "icon-opacity-transition": { duration: 0, delay: 0 } },
      });

      const showCard = (mk: Marker) => {
        const hp = hoverPopup.current!;
        hp.root.render(mk.kind === "group"
          ? <GroupCard field={mk.field} missions={mk.missions} />
          : <MissionCard m={mk.missions[0]} onReview={(id) => { hoverPopup.current?.popup.remove(); (reviewRef.current ?? openRef.current)(id); }} />);
        // Clear of the marker: a pin's head sits above its tip; a count marker is centred.
        const o = mk.kind === "group" ? 22 : 0;
        hp.popup.setOffset(mk.kind === "group" ? o : { center: [0, -PIN_HEAD], top: [0, 6], "top-left": [0, 6], "top-right": [0, 6], bottom: [0, -(PIN_TIP - 2)], "bottom-left": [0, -(PIN_TIP - 2)], "bottom-right": [0, -(PIN_TIP - 2)], left: [18, -PIN_HEAD], right: [-18, -PIN_HEAD] });
        hp.popup.setLngLat([mk.lon, mk.lat]).addTo(map);
      };
      // Click a field's count: zoom in to the field, where it spreads into its missions' pins.
      const zoomIntoField = (field: string) => {
        hoverPopup.current?.popup.remove();
        void loadParcelBoxes().then((boxes) => {
          const box = boxes.get(field);
          if (!box) return;
          const frame = frameRef.current?.getBoundingClientRect();
          const hidden = frame && coverRightRef.current ? Math.max(0, frame.right - (window.innerWidth - coverRightRef.current)) : 0;
          const cam = map.cameraForBounds([[box[0], box[1]], [box[2], box[3]]], { padding: { top: 80, bottom: 60, left: 120, right: 80 + hidden } });
          if (!cam) return;
          map.easeTo({ center: cam.center, zoom: Math.min(18, Math.max(cam.zoom ?? SPREAD_ZOOM, SPREAD_ZOOM + 0.3)), duration: 700 });
        });
      };
      const showList = (field: string, list: EvMission[], at: [number, number]) => {
        hoverPopup.current?.popup.remove();
        const lp = listPopup.current!;
        lp.root.render(<GroupCard field={field} missions={list} onOpen={(id) => { lp.popup.remove(); openRef.current(id); }} />);
        lp.popup.setLngLat(at).addTo(map);
      };

      /*
       * Precise hit test: only a pin's round head (and its short tail) or a field's count circle is the target.
       * MapLibre's own symbol hit box was ~40×97px, so the card opened well above a pin.
       */
      const hitMarker = (p: { x: number; y: number }): Marker | undefined => {
        if (pillsRef.current) return undefined;
        let best: Marker | undefined, bestD = Infinity;
        for (const mk of markersRef.current) {
          const q = map.project([mk.lon, mk.lat]);
          if (mk.kind === "group") {
            const d = Math.hypot(p.x - q.x, p.y - q.y);
            if (d <= GROUP_SIDE / 2 - 2 && d < bestD) { best = mk; bestD = d; }
            continue;
          }
          const hx = q.x + ((mk.slot ?? 3) - 3) * SLOT_STEP, hy = q.y - PIN_HEAD;
          const d = Math.hypot(p.x - hx, p.y - hy);
          const onTail = Math.abs(p.x - hx) <= 5 && p.y >= hy && p.y <= q.y;
          if ((d <= 16 || onTail) && d < bestD) { best = mk; bestD = d; }
        }
        return best;
      };
      // Hover a marker: its card. The card stays while the pointer moves onto it (to reach "Review photos").
      let shownKey: string | null = null;
      let hideTimer = 0;
      const hideCard = () => { window.clearTimeout(hideTimer); hideTimer = window.setTimeout(() => { hoverPopup.current?.popup.remove(); shownKey = null; }, 120); };
      hoverPopup.current!.el.addEventListener("mouseenter", () => window.clearTimeout(hideTimer));
      hoverPopup.current!.el.addEventListener("mouseleave", hideCard);
      map.on("mousemove", (e: MapMouseEvent) => {
        const mk = hitMarker(e.point);
        map.getCanvas().style.cursor = mk ? "pointer" : "";
        if (!mk) { if (shownKey) hideCard(); return; }
        window.clearTimeout(hideTimer);
        if (listPopup.current?.popup.isOpen()) return; // don't cover the list the user opened
        if (shownKey !== mk.key || !hoverPopup.current?.popup.isOpen()) { showCard(mk); shownKey = mk.key; }
      });
      map.getCanvas().addEventListener("mouseleave", () => { map.getCanvas().style.cursor = ""; if (shownKey) hideCard(); });
      // Click a mission marker: open it. Click a field's group: zoom into it.
      map.on("click", (e: MapMouseEvent) => {
        const mk = hitMarker(e.point);
        if (!mk) return;
        if (mk.kind === "group") zoomIntoField(mk.field);
        else { hoverPopup.current?.popup.remove(); shownKey = null; openRef.current(mk.missions[0].id); }
      });

      // Fields: hover tint; click opens the field's mission (or lists them).
      let hovered: string | number | undefined;
      map.on("mousemove", "parcel-fill", (e: MapLayerMouseEvent) => {
        const id = e.features?.[0]?.id;
        if (hovered !== undefined) map.setFeatureState({ source: "parcels", id: hovered }, { hover: false });
        hovered = id;
        if (id !== undefined) map.setFeatureState({ source: "parcels", id }, { hover: true });
      });
      map.on("mouseleave", "parcel-fill", () => {
        if (hovered !== undefined) map.setFeatureState({ source: "parcels", id: hovered }, { hover: false });
        hovered = undefined;
      });
      map.on("click", "parcel-fill", (e: MapLayerMouseEvent) => {
        if (pillsRef.current) return; // pills: clicking the map just closes the card
        if (hitMarker(e.point)) return; // the marker wins
        const name = (e.features?.[0]?.properties as { name?: string } | undefined)?.name;
        if (!name) return;
        const inField = markersRef.current.filter((x) => x.field === name);
        if (inField.length === 1 && inField[0].kind === "mission") { openRef.current(inField[0].missions[0].id); return; }
        if (inField.length) { showList(name, inField.flatMap((x) => x.missions), [e.lngLat.lng, e.lngLat.lat]); return; }
        // A field with no (visible) missions: just its name.
        const lp = listPopup.current!;
        lp.root.render(
          <div className="text-xs leading-4">
            <p className="m-0 text-sm font-semibold text-foreground">{fieldByParcel(name)?.name ?? name}</p>
            <p className="m-0 mt-0.5 text-muted-foreground">No missions shown in this field</p>
          </div>,
        );
        lp.popup.setLngLat(e.lngLat).addTo(map);
      });
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(container);
    return () => {
      stopRelaxing();
      ro.disconnect();
      const roots = [hoverPopup.current?.root, listPopup.current?.root];
      setMapObj(null);
      map.remove();
      mapRef.current = null;
      setTimeout(() => roots.forEach((r) => r?.unmount()));
    };
  }, []);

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
      const p = evPalette(nextBase, nextGrey);
      map.setPaintProperty("parcel-fill", "fill-color", p.fill);
      map.setPaintProperty("parcel-fill", "fill-opacity", ["case", ["boolean", ["feature-state", "hover"], false], p.fillOpacity[1], p.fillOpacity[0]]);
      map.setPaintProperty("parcel-outline", "line-color", p.outline);
      map.setPaintProperty("parcel-boundary", "line-color", p.outline);
      map.setPaintProperty("linear-features", "line-color", p.linear);
      map.setPaintProperty("parcel-selected", "line-color", p.selected);
      (map.getSource("ev-markers") as GeoJSONSource | undefined)?.setData(toFeatures(markersRef.current));
      if (edgesRef.current) (map.getSource("parcel-edges") as GeoJSONSource | undefined)?.setData(edgesRef.current);
    });
  };

  // Phones: when a sheet covers more or less of the map, fit the site into what's left above it.
  const lastInset = useRef(insetBottom);
  useEffect(() => {
    const map = mapRef.current;
    if (!fill || !map || lastInset.current === insetBottom) return;
    lastInset.current = insetBottom;
    const h = map.getContainer().clientHeight;
    if (insetBottom > h - 120) return; // the sheet covers (nearly) all of it: nothing to fit into
    map.fitBounds(SITE_BOUNDS, { padding: { top: 72, bottom: insetBottom + 16, left: 20, right: 68 }, duration: 450 });
  }, [insetBottom, fill]);
  const fitToSite = () => mapRef.current?.fitBounds(SITE_BOUNDS, {
    padding: fill ? { top: 72, bottom: insetBottom + 16, left: 20, right: 68 } : fitPadding(mapRef.current.getContainer().clientWidth, emptyState), duration: 600,
  });
  const downloadMap = () => {
    mapRef.current?.getCanvas().toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "evenlode-map.png";
      a.click();
      URL.revokeObjectURL(a.href);
    }, "image/png");
  };

  const groups = markers.filter((m) => m.kind === "group").length;

  return (
    <section aria-label="Mission map" className={fill ? "h-full" : "flex flex-col gap-2"}>
      <div
        ref={frameRef} style={{ "--ev-inset": `${insetBottom}px` } as React.CSSProperties}
        className={`ev-no-gesture-hint relative isolate overflow-hidden bg-[#c4c4c4] [&:fullscreen]:h-full [&:fullscreen]:rounded-none ${fill ? "h-full" : "h-[420px] rounded-xl max-md:h-[320px]"}`}
      >
        <div ref={containerRef} className="!absolute inset-0 h-full w-full" aria-label={`${baseMap === "satellite" ? "Satellite" : "Street"} map of Evenlode`} />
        {!pills && <MorphLayer map={mapObj} ghosts={ghosts} />}
        {pills && !emptyState && (
          <PillLayer
            map={mapObj} missions={onMap} selectedId={selectedPill} onSelect={setSelectedPill}
            hoverId={hoverMissionId} onHover={onHoverMission ?? (() => undefined)}
            onOpen={(id) => { setSelectedPill(null); onOpenMission(id); }}
            onReview={(id) => { setSelectedPill(null); (onReviewMission ?? onOpenMission)(id); }}
          />
        )}
        {pills && !emptyState && (
          <div className="absolute top-3 left-1/2 z-[3] -translate-x-1/2">
            {searchOnMove || !areaDirty ? (
              <label className="flex cursor-pointer items-center gap-2 rounded-full bg-background px-3.5 py-2 text-sm font-medium shadow-[0_2px_8px_rgba(0,0,0,0.18)]">
                <Checkbox
                  checked={searchOnMove}
                  onCheckedChange={(v: boolean | "indeterminate") => {
                    const on = v === true;
                    setSearchOnMove(on);
                    if (on) searchArea();
                  }}
                />
                Search as I move the map
              </label>
            ) : (
              <button
                type="button" onClick={searchArea}
                className={`air-search-area flex cursor-pointer items-center gap-2 rounded-full bg-[#222] px-4 py-2 text-sm font-semibold text-white shadow-[0_2px_8px_rgba(0,0,0,0.25)] hover:bg-black ${focusRing}`}
              >
                <Icons.Search className="size-4" />Search this area
              </button>
            )}
          </div>
        )}
        {!emptyState && statusLegend && !onOpenStatus && <StatusLegend control={statusLegend} />}
        {!emptyState && statusLegend && onOpenStatus && (
          <button
            type="button" onClick={onOpenStatus} aria-haspopup="dialog"
            aria-label={`Status filter, ${statusLegend.selected.filter((x) => EV_STATUS[x].onMap).length} of ${EV_STATUS_ORDER.filter((x) => EV_STATUS[x].onMap).length} shown`}
            className={`absolute top-4 left-4 z-[2] inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-background pr-4 pl-3.5 text-[15px] font-semibold text-foreground shadow-md active:scale-[0.98] ${focusRing}`}
          >
            <Icons.Filter className="size-4" />Status
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs leading-4 text-secondary-foreground tabular-nums">{statusLegend.selected.filter((x) => EV_STATUS[x].onMap).length}</span>
          </button>
        )}
        {!emptyState && !statusLegend && <Legend missions={onMap} showCompleted={showCompleted} palette={evPalette(baseMap, grey)} overdueOnly={overdueOnly} onToggleOverdue={onToggleOverdue} />}
        {children}
        <div className="absolute top-3 right-3 bottom-3.5 z-[2] flex flex-col justify-between max-md:top-4 max-md:right-4" style={insetBottom || controlsOffset ? { bottom: 14 + insetBottom + controlsOffset, transition: "bottom 380ms cubic-bezier(0.22, 1, 0.36, 1)" } : undefined}>
          <div className="flex flex-col gap-2">
            {!statusLegend && <MapControl label="Download map" icon={<Icons.Download />} onClick={downloadMap} />}
          </div>
          <div className="flex flex-col gap-2 max-md:gap-3">
            {baseMap === "satellite"
              ? <MapControl label="Map view" icon={<Icons.Map />} onClick={() => applyLook("map", false)} />
              : <MapControl label="Satellite view" icon={<Satellite />} onClick={() => applyLook("satellite", false)} />}
            <MapControl label="Fit to site" icon={<AssetIcon name="icon-locate-fixed.svg" />} onClick={fitToSite} />
            <div className="flex flex-col rounded-full shadow-md">
              <MapControl label="Zoom in" hint={zoomTip()} icon={<Icons.Plus />} onClick={() => mapRef.current?.zoomIn()} className="!rounded-b-none" />
              <MapControl label="Zoom out" hint={zoomTip()} icon={<Icons.Minus />} onClick={() => mapRef.current?.zoomOut()} className="-mt-px !rounded-t-none" />
            </div>
          </div>
        </div>
      </div>

      <div className={`flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-xs text-muted-foreground ${fill ? "hidden" : ""}`}>
        {!emptyState && (
          <p className="m-0 flex items-center gap-1" aria-live="polite">
            <span className="mr-3 inline-flex items-center gap-1"><Icons.Search className="size-3.5" aria-hidden />{zoomTip()}</span>
            {!statusLegend && (<>
              <Icons.MapPin className="size-3.5" aria-hidden />
              {onMap.length} {onMap.length === 1 ? "mission" : "missions"} on map
              {groups > 0 && ` · ${groups} ${groups === 1 ? "field" : "fields"} grouped`}
              {cancelled > 0 && ` · ${cancelled} cancelled (table only)`}
            </>)}
          </p>
        )}
      </div>
    </section>
  );
}
