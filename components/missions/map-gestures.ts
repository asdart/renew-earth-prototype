import type { Map as MapLibreMap } from "maplibre-gl";

/*
 * Scroll vs zoom for the NEW design's map (the rebuilt current Staging page keeps plain scroll-zoom, as Staging does).
 * - A plain scroll over the map scrolls the page; the map shows a short hint instead of zooming.
 * - ⌘ + scroll (Ctrl + scroll on Windows/Linux) zooms. Trackpad pinch always zooms: browsers report it
 *   as a Ctrl-scroll, which MapLibre lets through.
 * - On touch screens, one finger scrolls the page and two fingers move the map.
 * - In full screen there's no page to scroll, so plain scroll-zoom comes back.
 */

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

/** "⌘" on Apple devices, "Ctrl" elsewhere. */
export const zoomKey = () => (isMac() ? "⌘" : "Ctrl");

/** One-line instruction for the map's zoom tip and tooltips. */
export const zoomTip = () => `Pinch or ${zoomKey()} + scroll to zoom`;

/** Options to spread into `new Map({...})`. */
export const cooperativeGestureOptions = {
  cooperativeGestures: true,
  locale: {
    "CooperativeGesturesHandler.MacHelpText": "Pinch or hold ⌘ while scrolling to zoom the map",
    "CooperativeGesturesHandler.WindowsHelpText": "Pinch or hold Ctrl while scrolling to zoom the map",
    "CooperativeGesturesHandler.MobileHelpText": "Use two fingers to move the map",
  },
} as const;

/** Turns the scroll protection off while `frame` is full screen, and back on after. Returns a cleanup. */
export function relaxGesturesInFullScreen(map: MapLibreMap, frame: HTMLElement): () => void {
  const onChange = () => {
    if (document.fullscreenElement === frame) map.cooperativeGestures.disable();
    else map.cooperativeGestures.enable();
  };
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}
