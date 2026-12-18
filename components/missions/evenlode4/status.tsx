"use client";
import { Badge } from "@/components/ui/renew-earth";
import type { EvStatus } from "./data";

/*
 * Evenlode statuses: one set of names, colours and icons for the map, legend, filters, table and
 * side panel. Every status has an icon, so none relies on colour alone.
 * Icons are lucide paths (24×24) so the same shapes draw in React and on the map's pin canvas.
 */

export interface StatusMeta {
  label: string;
  /** Pin / dot fill. Draft has none: it's drawn hollow with a dashed outline. */
  color: string;
  /** Icon paths (lucide, 24×24, stroked). `fill` paths are filled instead. */
  icon: { stroke: string[]; fill?: string[] };
  /** Where it shows: cancelled never appears on the map. */
  onMap: boolean;
  /** Status tag (design-system Badge, subtle) colours. */
  tag: { variant: string; className?: string };
}

const BLUE = "#356ace";
const BLUE_TAG = { variant: "verified", className: "!bg-[#dbeafe] !text-[#172554]" };

export const EV_STATUS: Record<EvStatus, StatusMeta> = {
  draft: {
    label: "Draft", color: "#6d55aa", onMap: true,
    // A pencil: a draft is still being written, and needs publishing. Violet so it stands out from live statuses.
    icon: { stroke: ["M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"] },
    tag: { variant: "neutral", className: "!bg-[var(--brand-100)] !text-[var(--brand-700)]" },
  },
  notStarted: {
    label: "Not started", color: "#a5b1c6", onMap: true,
    icon: { stroke: ["M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z"] },
    tag: { variant: "neutral", className: "!bg-muted !text-muted-foreground" },
  },
  inProgress: {
    label: "In progress", color: BLUE, onMap: true,
    // A half-filled circle: started, not finished.
    icon: { stroke: ["M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z"], fill: ["M12 2a10 10 0 0 1 0 20z"] },
    tag: BLUE_TAG,
  },
  waitingUpload: {
    label: "Photos waiting upload", color: BLUE, onMap: true,
    icon: { stroke: ["M12 3v12", "m17 8-5-5-5 5", "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"] },
    tag: BLUE_TAG,
  },
  photosUploaded: {
    label: "Photos uploaded", color: BLUE, onMap: true,
    icon: { stroke: ["M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z", "M9 7a2 2 0 1 0 0 4a2 2 0 1 0 0-4z", "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"] },
    tag: BLUE_TAG,
  },
  completed: {
    label: "Completed", color: "#009966", onMap: true,
    icon: { stroke: ["M20 6 9 17l-5-5"] },
    tag: { variant: "success", className: "!bg-[#dcfce7] !text-[#052e16]" },
  },
  cancelled: {
    label: "Cancelled", color: "#dc2626", onMap: false,
    icon: { stroke: ["M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z", "m4.9 4.9 14.2 14.2"] },
    tag: { variant: "destructive" },
  },
};

/** Overdue isn't a status: it's counted in the legend and flagged in the table and panel. */
export const OVERDUE = {
  label: "Overdue", color: "#dc2626",
  icon: { stroke: ["M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z", "M12 8v4", "M12 16h.01"] },
};

export function StatusIcon({ status, className = "size-3" }: { status: EvStatus; className?: string }) {
  const { icon } = EV_STATUS[status];
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`flex-none ${className}`}>
      {icon.stroke.map((d) => <path key={d} d={d} />)}
      {icon.fill?.map((d) => <path key={d} d={d} fill="currentColor" stroke="none" />)}
    </svg>
  );
}

/** Status tag with its icon. */
export function EvStatusTag({ status }: { status: EvStatus }) {
  const s = EV_STATUS[status];
  return (
    <Badge variant={s.tag.variant} type="subtle" className={`gap-1 ${s.tag.className ?? ""}`}>
      <StatusIcon status={status} />
      {s.label}
    </Badge>
  );
}

/** A small version of the map pin, for the legend and filters: same colour, same icon. */
/** The pin gradients from the Figma pins, for the small legend dots. */
const DOT_GRADIENT: Partial<Record<EvStatus, string>> = {
  draft: "linear-gradient(#8b70cf, #5b3f9e)",
  notStarted: "linear-gradient(#a3a3a3, #737373)",
  inProgress: "linear-gradient(#3b82f6, #1d4ed8)",
  waitingUpload: "linear-gradient(#3b82f6, #1d4ed8)",
  photosUploaded: "linear-gradient(#3b82f6, #1d4ed8)",
  completed: "linear-gradient(#00cd89, #009966)",
};

export function StatusDot({ status, size = 14 }: { status: EvStatus; size?: number }) {
  const s = EV_STATUS[status];
  return (
    <span
      aria-hidden
      className="inline-flex flex-none items-center justify-center rounded-full text-white"
      style={{
        width: size, height: size,
        background: DOT_GRADIENT[status] ?? s.color,
        border: "1.5px solid #ffffff",
        boxShadow: "0 0 0 0.5px rgba(0,0,0,0.15)",
      }}
    >
      {status !== "notStarted" && <StatusIcon status={status} className="size-[8px]" />}
    </span>
  );
}

export function OverdueIcon({ className = "size-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`flex-none ${className}`}>
      {OVERDUE.icon.stroke.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
