import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";
import { OVERDUE_COLOR, STATUS, type MissionStatus } from "./data";

/*
 * Map pins, from Figma 25:26448:
 * - A 16px dot in the status colour with a 1.5px white border and a soft layered shadow.
 *   Done carries a white check. Overdue (not done) is red.
 * - Zoomed out, nearby pins group into a white pin with the number of pins in it.
 * - A selected pin sits in two rings of its colour: 36px at 20% and 88px at 10% (drawn as map layers).
 * Pins are drawn on a canvas and registered as map images (MapLibre circles can't do the shadow or check).
 */

export type PinKind = MissionStatus | "overdue";

/** Which pin a point gets: done wins (it's finished), then overdue, then its status. */
export const pinKind = (status: MissionStatus, overdue: boolean): PinKind =>
  status !== "done" && overdue ? "overdue" : status;

export const PIN_COLOR: Record<PinKind, string> = {
  notStarted: STATUS.notStarted.color,
  inProgress: STATUS.inProgress.color,
  photosUploaded: STATUS.photosUploaded.color,
  done: STATUS.done.color,
  overdue: OVERDUE_COLOR,
};

/** MapLibre expression: a point's pin colour, for the selection rings. */
export const pinColorExpression = [
  "match", ["get", "pin"],
  ...Object.entries(PIN_COLOR).flat(),
  "#999999",
] as unknown as ExpressionSpecification;

export const RATIO = 2; // draw at 2x for sharp pins on retina screens
export const PAD = 6; // room around the pin for its shadow
export const SIZE = 16;
export const BORDER = 1.5;

/** The design's shadow: four stacked drop shadows (offset y, blur, opacity). */
const SHADOWS: [number, number, number][] = [[0, 1, 0.24], [1, 1, 0.21], [2, 1, 0.12], [4, 2, 0.04]];

export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w * RATIO;
  c.height = h * RATIO;
  const ctx = c.getContext("2d")!;
  ctx.scale(RATIO, RATIO);
  return { c, ctx };
}

/** A rounded pill (a circle when w === h) with the design's shadow, white border and fill. */
export function drawBody(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  const path = new Path2D();
  path.roundRect(x, y, w, h, h / 2);
  for (const [dy, blur, alpha] of SHADOWS) {
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${alpha})`;
    ctx.shadowOffsetY = dy;
    ctx.shadowBlur = blur * 2; // canvas blur ≈ 2× a CSS/Figma blur radius
    ctx.fillStyle = "#ffffff";
    ctx.fill(path);
    ctx.restore();
  }
  ctx.fillStyle = "#ffffff"; // the border
  ctx.fill(path);
  const inner = new Path2D();
  inner.roundRect(x + BORDER, y + BORDER, w - 2 * BORDER, h - 2 * BORDER, (h - 2 * BORDER) / 2);
  ctx.fillStyle = fill;
  ctx.fill(inner);
}

export function imageData(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!;
  return ctx.getImageData(0, 0, c.width, c.height);
}

function statusPin(kind: PinKind) {
  const side = SIZE + PAD * 2;
  const { c, ctx } = canvas(side, side);
  drawBody(ctx, PAD, PAD, SIZE, SIZE, PIN_COLOR[kind]);
  if (kind === "done") {
    // Icon / Check (lucide), 10px, white, 1.5 stroke, inset 1.5px inside the border as in the design.
    ctx.save();
    ctx.translate(PAD + BORDER + 1.5, PAD + BORDER + 1.5);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(8.333, 2.5);
    ctx.lineTo(3.75, 7.083);
    ctx.lineTo(1.667, 5);
    ctx.stroke();
    ctx.restore();
  }
  return imageData(c);
}

/** The white group pin: grows into a pill for 2+ digit counts. */
export function clusterPin(count: number) {
  const label = String(count);
  const font = "600 10px Inter, ui-sans-serif, system-ui, sans-serif";
  const measure = canvas(1, 1).ctx;
  measure.font = font;
  const w = Math.max(SIZE, Math.ceil(measure.measureText(label).width) + 8);
  const { c, ctx } = canvas(w + PAD * 2, SIZE + PAD * 2);
  drawBody(ctx, PAD, PAD, w, SIZE, "#ffffff");
  ctx.font = font;
  ctx.fillStyle = "#3f3f3f";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, PAD + w / 2, PAD + SIZE / 2 + 0.5);
  return imageData(c);
}

const MAX_GROUP = 99;

/**
 * Registers every pin and group image up front, and again after a base-map switch (which clears the
 * style's images); anything else is drawn on demand. Up-front avoids pins missing from tiles that were
 * laid out before an on-demand image arrived.
 */
export function registerPinImages(map: MapLibreMap) {
  const add = (id: string, make: () => ImageData) => {
    if (!map.hasImage(id)) map.addImage(id, make(), { pixelRatio: RATIO });
  };
  const addAll = () => {
    for (const kind of Object.keys(PIN_COLOR) as PinKind[]) add(`pin-${kind}`, () => statusPin(kind));
    for (let n = 2; n <= MAX_GROUP; n++) add(`cluster-${n}`, () => clusterPin(n));
  };
  addAll();
  map.on("style.load", addAll);
  map.on("styleimagemissing", (e: { id: string }) => {
    const group = /^cluster-(\d+)$/.exec(e.id);
    if (group) add(e.id, () => clusterPin(Number(group[1])));
  });
}
