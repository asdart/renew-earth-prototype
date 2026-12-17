import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

/*
 * Greyscale versions of the base maps, leaving the site's own layers in colour.
 * A CSS filter would grey out the parcels and survey points too, so instead the base style's
 * colours are converted: raster imagery is desaturated, and every colour in the vector style's
 * paint properties (including inside expressions) is replaced with its grey equivalent.
 */

const clamp = (n: number) => Math.max(0, Math.min(255, n));

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** Parses the colour formats the street style uses (hex, rgb/rgba, hsl/hsla); null if it isn't a colour. */
function parseColor(value: string): [number, number, number, number] | null {
  const v = value.trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(v);
  if (m) {
    let hex = m[1];
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join("");
    if (hex.length !== 6 && hex.length !== 8) return null;
    const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), hex.length === 8 ? n(6) / 255 : 1];
  }
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(v);
  if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  m = /^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(v);
  if (m) return [...hslToRgb(+m[1], +m[2], +m[3]), m[4] === undefined ? 1 : +m[4]];
  return null;
}

/** The colour's luminance as a grey, keeping its transparency. */
function toGrey(value: string): string {
  const c = parseColor(value);
  if (!c) return value;
  const y = Math.round(clamp(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]));
  return c[3] === 1 ? `rgb(${y},${y},${y})` : `rgba(${y},${y},${y},${c[3]})`;
}

/** Greys every colour string in a paint value, walking into expressions. */
function greyValue(value: unknown): unknown {
  if (typeof value === "string") return toGrey(value);
  if (Array.isArray(value)) return value.map(greyValue);
  return value;
}

/**
 * A greyscale copy of a base style's layers. `keep` names layers to leave untouched (the site's).
 * Point-of-interest icons are coloured bitmaps that can't be recoloured, so their layers are dropped.
 */
export function greyscaleLayers(layers: LayerSpecification[], keep: string[]): LayerSpecification[] {
  return layers
    .filter((l) => keep.includes(l.id) || !/^poi/.test(l.id))
    .map((l) => {
      if (keep.includes(l.id)) return l;
      if (l.type === "raster") {
        return { ...l, paint: { ...l.paint, "raster-saturation": -1, "raster-contrast": 0.05 } } as LayerSpecification;
      }
      if (!("paint" in l) || !l.paint) return l;
      const paint = Object.fromEntries(Object.entries(l.paint).map(([k, v]) => [k, /color/.test(k) ? greyValue(v) : v]));
      return { ...l, paint } as LayerSpecification;
    });
}

/** Applies greyscale (or not) to a style object, keeping the named layers as they are. */
export function withGreyscale(style: StyleSpecification, grey: boolean, keep: string[]): StyleSpecification {
  return grey ? { ...style, layers: greyscaleLayers(style.layers, keep) } : style;
}
