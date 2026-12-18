import type { Map as MapLibreMap } from "maplibre-gl";
import { canvas, imageData, RATIO } from "../map-pins";
import type { EvStatus } from "./data";
import { EV_STATUS } from "./status";

/*
 * Evenlode map markers, in the style of the reference pin (a round badge with a white ring,
 * a small pointer underneath and a filled white icon), in our status colours:
 * - the badge is 26px of colour inside a 3px white ring, with a soft drop shadow;
 * - the pointer's tip is the mission's location, so pin images are anchored at the bottom (see ev-map);
 * - icons are filled shapes (cut-outs are painted in the badge's own colour);
 * - several missions in one field share a 34px round marker with their count.
 */

/** Canvas for one pin. Badge centre (20, 19), outer radius 16; the pointer's tip is at y = 40. */
export const PIN_W = 40;
export const PIN_H = 46;
export const PIN_TIP = 40;
/** How far the badge's centre sits above the tip, for the selection rings. */
export const PIN_HEAD = PIN_TIP - 19;

const CX = 20;
const CY = 19;
const RING = 16; // outer radius (white ring)
const BADGE = 13; // coloured disc
const ICON = 15; // icon size, drawn from a 24×24 design

type Fill = CanvasGradient | string;
interface PinStyle {
  /** Badge gradient, top to bottom. */
  fill: [string, string];
  /** Icon colour (white on colour, dark on the light draft badge). */
  ink: string;
  /** Ring: white, or dashed grey for drafts. */
  ring?: "dashed";
  /** A thin edge around the badge (pastel badges would otherwise melt into the white ring). */
  edge?: string;
  /** Draws the icon in a 24×24 box: `ink` for the shape, `cut` (the badge colour) for cut-outs. */
  icon: (ctx: CanvasRenderingContext2D, ink: string, cut: Fill) => void;
}

const fillPath = (ctx: CanvasRenderingContext2D, style: Fill, d: string) => { ctx.fillStyle = style; ctx.fill(new Path2D(d)); };
const strokePath = (ctx: CanvasRenderingContext2D, style: Fill, d: string, w: number) => {
  ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.stroke(new Path2D(d));
};

// Filled icons (24×24).
const PLAY: PinStyle["icon"] = (ctx, ink) => fillPath(ctx, ink, "M8 5.2v13.6a1.2 1.2 0 0 0 1.84 1.01l10.6-6.8a1.2 1.2 0 0 0 0-2.02L9.84 4.19A1.2 1.2 0 0 0 8 5.2z");
const CHECK: PinStyle["icon"] = (ctx, ink) => strokePath(ctx, ink, "M4.5 12.5l5 5L19.5 7", 3.6);
const CLOCK: PinStyle["icon"] = (ctx, ink, cut) => {
  fillPath(ctx, ink, "M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z");
  strokePath(ctx, cut, "M12 6.5v5.8l3.6 2.2", 2.4);
};
const CLOUD_UPLOAD: PinStyle["icon"] = (ctx, ink, cut) => {
  // A balanced cloud (three bumps on a flat base), centred in the box, with a bold upload arrow cut out.
  ctx.fillStyle = ink;
  for (const [x, y, r] of [[7.6, 14.3, 4.5], [12.4, 10.4, 5.6], [16.8, 14.6, 4.2]]) {
    const bump = new Path2D();
    bump.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill(bump);
  }
  ctx.fill(new Path2D("M7.6 14.3h9.2v4.5H7.6z"));
  strokePath(ctx, cut, "M12.2 18.2v-6.4M9.3 14.4l2.9-2.9 2.9 2.9", 2.3);
};
const IMAGE: PinStyle["icon"] = (ctx, ink, cut) => {
  fillPath(ctx, ink, "M5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13A2.5 2.5 0 0 1 5.5 3z");
  fillPath(ctx, cut, "M8.5 6.6a2 2 0 1 0 0 4a2 2 0 1 0 0-4z");
  fillPath(ctx, cut, "M5 18.5l4.8-5.6a1 1 0 0 1 1.5 0l2.2 2.5 2-2.2a1 1 0 0 1 1.5 0L19 15.5v3z");
};
const PENCIL: PinStyle["icon"] = (ctx, ink) => fillPath(ctx, ink, "M16.6 3.6a2.2 2.2 0 0 1 3.1 0l.7.7a2.2 2.2 0 0 1 0 3.1L9.2 18.6 4 20l1.4-5.2z");

const BLUE: [string, string] = ["#3B82F6", "#1D4ED8"];
const PINS: Partial<Record<EvStatus, PinStyle>> = {
  // Drafts need the admin (publish them): brand violet, the one colour no live status uses.
  draft: { fill: ["#8B70CF", "#5B3F9E"], ink: "#ffffff", icon: PENCIL },
  notStarted: { fill: ["#A3A3A3", "#737373"], ink: "#ffffff", icon: CLOCK },
  inProgress: { fill: BLUE, ink: "#ffffff", icon: PLAY },
  waitingUpload: { fill: BLUE, ink: "#ffffff", icon: CLOUD_UPLOAD },
  photosUploaded: { fill: BLUE, ink: "#ffffff", icon: IMAGE },
  completed: { fill: ["#00CD89", "#009966"], ink: "#ffffff", icon: CHECK },
};

/*
 * Pastel pins (Evenlode v5): the same colours as the table's status tags — light fill, dark icon —
 * so the map and the table match. A thin edge keeps the light badge distinct from its white ring.
 */
const PASTEL_BLUE = { fill: ["#DBEAFE", "#DBEAFE"] as [string, string], ink: "#172554", edge: "rgba(23,37,84,0.28)" };
const PINS_PASTEL: Partial<Record<EvStatus, PinStyle>> = {
  draft: { fill: ["#E4E2FF", "#E4E2FF"], ink: "#433468", edge: "rgba(67,52,104,0.3)", icon: PENCIL },
  notStarted: { fill: ["#F1F5F9", "#F1F5F9"], ink: "#334155", edge: "rgba(51,65,85,0.28)", icon: CLOCK },
  inProgress: { ...PASTEL_BLUE, icon: PLAY },
  waitingUpload: { ...PASTEL_BLUE, icon: CLOUD_UPLOAD },
  photosUploaded: { ...PASTEL_BLUE, icon: IMAGE },
  completed: { fill: ["#DCFCE7", "#DCFCE7"], ink: "#052E16", edge: "rgba(5,46,22,0.26)", icon: CHECK },
};
export type PinTone = "vivid" | "pastel";
let tone: PinTone = "vivid";
/** Which pin colours the next registered map and ghost images use (one map is on screen at a time). */
export const setPinTone = (t: PinTone) => { tone = t; };
const pins = () => (tone === "pastel" ? PINS_PASTEL : PINS);

/** Gradient stops of a status's pin, for the legend dot. */
export const pinGradient = (s: EvStatus): [string, string] | null => pins()[s]?.fill ?? null;

function statusCanvas(status: EvStatus) {
  const p = pins()[status]!;
  const { c, ctx } = canvas(PIN_W, PIN_H);
  // White ring + pointer as one shape, with the drop shadow (0 2px 4px, 25%).
  const outline = new Path2D();
  outline.arc(CX, CY, RING, 0, Math.PI * 2);
  const tail = new Path2D();
  tail.moveTo(CX - 6, CY + RING - 2.5);
  tail.lineTo(CX, PIN_TIP);
  tail.lineTo(CX + 6, CY + RING - 2.5);
  tail.closePath();
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowOffsetY = 2 * RATIO;
  ctx.shadowBlur = 4 * RATIO;
  ctx.fillStyle = "#ffffff";
  ctx.fill(outline);
  ctx.fill(tail);
  ctx.restore();
  // Coloured badge.
  const g = ctx.createLinearGradient(0, CY - BADGE, 0, CY + BADGE);
  g.addColorStop(0, p.fill[0]); g.addColorStop(1, p.fill[1]);
  const badge = new Path2D();
  badge.arc(CX, CY, BADGE, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill(badge);
  if (p.edge) {
    ctx.save();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = p.edge;
    const edge = new Path2D();
    edge.arc(CX, CY, BADGE - 0.6, 0, Math.PI * 2);
    ctx.stroke(edge);
    ctx.restore();
  }
  if (p.ring === "dashed") {
    // Drafts aren't live yet: a dashed grey edge on a light badge.
    ctx.save();
    ctx.setLineDash([3, 2.4]);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "#a3a3a3";
    const edge = new Path2D();
    edge.arc(CX, CY, BADGE - 0.7, 0, Math.PI * 2);
    ctx.stroke(edge);
    ctx.restore();
  }
  // Filled icon, centred in the badge.
  ctx.save();
  ctx.translate(CX - ICON / 2, CY - ICON / 2);
  ctx.scale(ICON / 24, ICON / 24);
  p.icon(ctx, p.ink, g);
  ctx.restore();
  return c;
}
const statusPin = (status: EvStatus) => imageData(statusCanvas(status));

/** Several missions in one field: a 34px round marker with the count (Figma "Frame 1171274920"). */
const GROUP = 34;
function groupCanvas(count: number) {
  const pad = 4;
  const side = GROUP + pad * 2;
  const { c, ctx } = canvas(side, side);
  const cx = side / 2;
  const circle = new Path2D();
  circle.arc(cx, cx, GROUP / 2, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(0, pad, 0, pad + GROUP);
  g.addColorStop(0, "#FAFAFA"); g.addColorStop(1, "#F5F5F5");
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.2)";
  ctx.shadowOffsetY = 1 * RATIO;
  ctx.shadowBlur = 3 * RATIO;
  ctx.fillStyle = g;
  ctx.fill(circle);
  ctx.restore();
  ctx.save();
  ctx.clip(circle);
  ctx.lineWidth = 2; // 1px border inside the edge
  ctx.strokeStyle = "rgba(0,0,0,0.1)";
  ctx.stroke(circle);
  ctx.restore();
  ctx.fillStyle = "#0f172a";
  ctx.font = "600 14px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(count), cx, cx + 0.5);
  return c;
}
const groupPin = (count: number) => imageData(groupCanvas(count));

/** The same marker images as data URLs, for the HTML "ghosts" that animate grouping and spreading. */
export const GROUP_SIDE = GROUP + 8;
const urlCache = new Map<string, string>();
const cached = (key: string, make: () => HTMLCanvasElement) => {
  if (!urlCache.has(key)) urlCache.set(key, make().toDataURL());
  return urlCache.get(key)!;
};
export const evPinUrl = (status: EvStatus) => cached(`pin-${tone}-${status}`, () => statusCanvas(status));
export const evGroupUrl = (count: number) => cached(`group-${Math.min(count, MAX_GROUP)}`, () => groupCanvas(Math.min(count, MAX_GROUP)));

const MAX_GROUP = 20;

/** Registers the markers now and after a base-map switch (which clears the style's images). */
export function registerEvMarkers(map: MapLibreMap) {
  const add = (id: string, make: () => ImageData) => {
    if (!map.hasImage(id)) map.addImage(id, make(), { pixelRatio: RATIO });
  };
  const addAll = () => {
    for (const s of Object.keys(PINS) as EvStatus[]) if (EV_STATUS[s].onMap) add(`ev-${s}`, () => statusPin(s));
    for (let n = 2; n <= MAX_GROUP; n++) add(`ev-group-${n}`, () => groupPin(n));
  };
  addAll();
  map.on("style.load", addAll);
}
