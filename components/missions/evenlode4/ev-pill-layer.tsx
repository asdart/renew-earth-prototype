"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { Button, Icons } from "@/components/ui/renew-earth";
import { Images } from "../lucide-extra";
import { isOverdue, nextTask, type EvMission, type EvStatus } from "./data";
import { MissionCard } from "./ev-map";
import { StatusIcon } from "./status";

/*
 * Airbnb-style markers for the Evenlode map (the "pills" version):
 * - every mission is its own marker (no count markers). Where markers would overlap, the most
 *   important ones stay full pills (status icon + name) and the rest shrink to small dots;
 *   zooming in turns dots back into pills, with a cross-fade;
 * - hovering a pill grows it slightly; hovering a dot grows it into its pill;
 * - clicking selects it (dark pill) and opens a card next to it; the map doesn't move;
 *   clicking the map or pressing Escape closes the card. Pills you've opened stay muted ("visited");
 * - hovering a row in the table raises and grows its pill, and hovering a pill highlights its row.
 * Markers are HTML over the map, repositioned on every map move, so they can animate with CSS.
 */

/** Which pills win when they would overlap: work that needs the admin first. */
const PRIORITY: Record<EvStatus, number> = { photosUploaded: 0, waitingUpload: 1, inProgress: 2, notStarted: 3, draft: 4, completed: 5, cancelled: 6 };
const GAP = 4; // px kept free around a pill
const CARD_W = 300;

export function PillLayer({ map, missions, selectedId, onSelect, hoverId, onHover, onOpen, onReview }: {
  map: MapLibreMap | null;
  /** Missions drawn on the map (no cancelled, all with a field). */
  missions: EvMission[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Hovered in the table or on the map. */
  hoverId: string | null;
  onHover: (id: string | null) => void;
  onOpen: (id: string) => void;
  onReview: (id: string) => void;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const markerRefs = useRef(new Map<string, HTMLDivElement>());
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const state = useRef({ missions, selectedId, hoverId });
  state.current = { missions, selectedId, hoverId };

  const positions = useMemo(() => new Map(missions.map((m) => { const t = nextTask(m); return [m.id, [t.lon, t.lat] as [number, number]]; })), [missions]);
  const positionsRef = useRef(positions);
  positionsRef.current = positions;

  // Place every marker and decide pill or dot. Runs on every map move, so it touches the DOM directly.
  const layout = useRef(() => {});
  layout.current = () => {
    if (!map) return;
    const { missions: list, selectedId: sel, hoverId: hov } = state.current;
    const placed: [number, number, number, number][] = [];
    const rank = (m: EvMission) =>
      (m.id === sel ? -20 : 0) + (m.id === hov ? -10 : 0) + PRIORITY[m.status] - (isOverdue(m) ? 0.5 : 0);
    const ordered = [...list].sort((a, b) => rank(a) - rank(b));
    ordered.forEach((m, i) => {
      const el = markerRefs.current.get(m.id);
      const at = positionsRef.current.get(m.id);
      if (!el || !at) return;
      const p = map.project(at);
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      const pill = el.querySelector<HTMLElement>("[data-pill]");
      const w = (pill?.offsetWidth ?? 120) / 2 + GAP;
      const h = (pill?.offsetHeight ?? 28) / 2 + GAP;
      const box: [number, number, number, number] = [p.x - w, p.y - h, p.x + w, p.y + h];
      const forced = m.id === sel || m.id === hov;
      const clash = placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
      const asPill = forced || !clash;
      if (asPill) placed.push(box);
      el.dataset.mode = asPill ? "pill" : "dot";
      // Higher priority on top: selected, then hovered, then pills, then dots.
      el.style.zIndex = String(m.id === sel ? 1000 : m.id === hov ? 900 : asPill ? 500 - i : 100 - i);
    });
    // The card goes below or above the selected pill if it fits there, otherwise beside it; always inside the map.
    const card = cardRef.current;
    const at = sel ? positionsRef.current.get(sel) : null;
    if (card && at) {
      const p = map.project(at);
      const { clientWidth: W, clientHeight: H } = map.getContainer();
      const ch = card.offsetHeight;
      const clampX = (x: number) => Math.max(8, Math.min(W - CARD_W - 8, x));
      const clampY = (y: number) => Math.max(8, Math.min(H - ch - 8, y));
      let side: "below" | "above" | "right" | "left";
      let left: number;
      let top: number;
      if (H - p.y - 24 >= ch + 8) { side = "below"; left = clampX(p.x - CARD_W / 2); top = p.y + 24; }
      else if (p.y - 24 >= ch + 8) { side = "above"; left = clampX(p.x - CARD_W / 2); top = p.y - 24 - ch; }
      else {
        const pillHalf = (markerRefs.current.get(sel!)?.querySelector<HTMLElement>("[data-pill]")?.offsetWidth ?? 120) / 2;
        side = p.x + pillHalf + 12 + CARD_W <= W - 8 ? "right" : "left";
        left = side === "right" ? p.x + pillHalf + 12 : p.x - pillHalf - 12 - CARD_W;
        top = clampY(p.y - ch / 2);
      }
      card.style.transform = `translate(${left}px, ${top}px)`;
      card.dataset.side = side;
    }
  };

  useEffect(() => {
    if (!map) return;
    const run = () => layout.current();
    map.on("move", run);
    map.on("resize", run);
    run();
    return () => { map.off("move", run); map.off("resize", run); };
  }, [map]);
  // Re-layout when the missions, selection or hover change (after the DOM has the new markers).
  useLayoutEffect(() => { layout.current(); });

  // Clicking the map (not a marker) or pressing Escape closes the card.
  useEffect(() => {
    if (!map) return;
    const close = () => onSelect(null);
    map.on("click", close);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onSelect(null); };
    window.addEventListener("keydown", key);
    return () => { map.off("click", close); window.removeEventListener("keydown", key); };
  }, [map, onSelect]);

  const selected = missions.find((m) => m.id === selectedId) ?? null;
  const select = (id: string) => {
    onSelect(id === selectedId ? null : id);
    setVisited((v) => new Set(v).add(id));
  };

  return (
    <div ref={layerRef} className={`pointer-events-none absolute inset-0 overflow-hidden ${selectedId ? "z-[4]" : "z-[1]"}`} aria-label="Missions on the map" role="group">
      {missions.map((m) => {
        const isSel = m.id === selectedId;
        const isHov = m.id === hoverId;
        return (
          <div
            key={m.id}
            ref={(el) => { if (el) markerRefs.current.set(m.id, el); else markerRefs.current.delete(m.id); }}
            className="air-marker absolute top-0 left-0"
            data-mode="pill" data-selected={isSel} data-hovered={isHov} data-visited={visited.has(m.id) && !isSel}
          >
            <button
              type="button"
              aria-label={`${m.name}, ${m.status}`} aria-pressed={isSel}
              onClick={(e) => { e.stopPropagation(); select(m.id); }}
              onMouseEnter={() => onHover(m.id)} onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(m.id)} onBlur={() => onHover(null)}
              className="air-hit pointer-events-auto focus-visible:outline-none"
            >
              <span data-pill className="air-pill" data-status={m.status}>
                <span className="air-pill-icon" data-status={m.status}><StatusIcon status={m.status} className="size-[9px]" /></span>
                <span className="max-w-[132px] truncate">{m.name}</span>
                {isOverdue(m) && <span className="air-pill-flag" aria-label="Overdue" />}
              </span>
              <span className="air-dot" data-status={m.status} aria-hidden />
            </button>
          </div>
        );
      })}

      {selected && (
        <div
          ref={cardRef} key={selected.id} role="dialog" aria-label={selected.name}
          className="air-card pointer-events-auto absolute top-0 left-0 z-[2000] rounded-xl border border-border bg-background p-3 shadow-[0_6px_20px_rgba(0,0,0,0.2)]"
          style={{ width: CARD_W }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button" aria-label="Close" onClick={() => onSelect(null)}
            className="absolute top-2 right-2 inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-background hover:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50"
          >
            <Icons.X className="size-4" />
          </button>
          <MissionCard m={selected} />
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="outline" className="flex-1 !border-border-strong" onClick={() => onOpen(selected.id)}>Show tasks</Button>
            {selected.status === "photosUploaded" && (
              <Button size="sm" className="flex-1" onClick={() => onReview(selected.id)}><Images />Review photos</Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Mission ids whose marker lies inside the map's current view ("search as I move the map"). */
export function idsInView(map: MapLibreMap, missions: EvMission[]) {
  const b = map.getBounds();
  return new Set(missions.filter((m) => { const t = nextTask(m); return b.contains([t.lon, t.lat]); }).map((m) => m.id));
}
