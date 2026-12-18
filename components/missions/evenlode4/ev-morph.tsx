"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";

/*
 * Grouping ↔ spreading animation for the Evenlode pins, built on transitions.dev's "Plus to menu morph"
 * (the trigger becomes what it opens): when you zoom past the spread level, a field's count marker
 * shrinks away (scale 0.25, 2px blur, fade) while its missions' pins fly out from it to their own spots
 * with the morph's bouncy open ease; zooming back out runs it in reverse with the calm close ease.
 *
 * The map draws markers with WebGL, which CSS can't animate, so for the length of the morph the marker
 * layer is hidden and these HTML "ghosts" (the same marker images) play the animation on top of it.
 * Each ghost stays pinned to its map location while the map keeps zooming; only its offset animates.
 */

export interface Ghost {
  key: string;
  src: string;
  w: number;
  h: number;
  /** Map location the ghost is pinned to. */
  at: [number, number];
  /** Image's top-left relative to that point (anchor + any fan-out offset), px. */
  left: number;
  top: number;
  /** Start and end of the animation: offset from its place (px), scale, opacity, blur. */
  from: { x: number; y: number; s: number; o: number; blur: boolean };
  to: { x: number; y: number; s: number; o: number; blur: boolean };
  /** "open": spreading out (bouncy, 350ms); "close": grouping (calm, 250ms); "still": unchanged marker. */
  motion: "open" | "close" | "still";
  delay: number;
  /** Where it scales from: a pin's round head, a count marker's centre. */
  origin: string;
}

/** Longest morph: open duration + the most stagger, plus a little slack before the real markers return. */
export const MORPH_MS = 350 + 6 * 30 + 60;

export function MorphLayer({ map, ghosts }: { map: MapLibreMap | null; ghosts: Ghost[] }) {
  const refs = useRef(new Map<string, HTMLDivElement>());
  const [run, setRun] = useState(false);

  // Keep every ghost on its map location while the map moves (the zoom usually continues during the morph).
  const place = useRef(() => {});
  place.current = () => {
    if (!map) return;
    for (const g of ghosts) {
      const el = refs.current.get(g.key);
      if (!el) continue;
      const p = map.project(g.at);
      el.style.transform = `translate(${p.x + g.left}px, ${p.y + g.top}px)`;
    }
  };
  useLayoutEffect(() => { place.current(); });
  useEffect(() => {
    if (!map) return;
    const f = () => place.current();
    map.on("move", f);
    return () => { map.off("move", f); };
  }, [map]);

  // Start state on mount, then flip to the end state on the next frames so the transition runs.
  useEffect(() => {
    setRun(false);
    if (!ghosts.length) return;
    let a = 0;
    const b = requestAnimationFrame(() => { a = requestAnimationFrame(() => setRun(true)); });
    return () => { cancelAnimationFrame(b); cancelAnimationFrame(a); };
  }, [ghosts]);

  if (!ghosts.length) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
      {ghosts.map((g) => {
        const st = run ? g.to : g.from;
        return (
          <div
            key={g.key} ref={(el) => { if (el) refs.current.set(g.key, el); else refs.current.delete(g.key); }}
            className="absolute top-0 left-0"
          >
            <img
              src={g.src} alt="" width={g.w} height={g.h} draggable={false}
              className="t-pin-morph block max-w-none"
              data-motion={g.motion}
              style={{
                transform: `translate(${st.x}px, ${st.y}px) scale(${st.s})`,
                opacity: st.o,
                filter: st.blur ? "blur(var(--morph-blur))" : "blur(0)",
                transitionDelay: run ? `${g.delay}ms` : "0ms",
                transformOrigin: g.origin,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
