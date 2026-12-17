"use client";
import { Badge } from "@/components/ui/renew-earth";
import type { MissionStatus } from "./data";

/*
 * Mission status tags for the NEW design, from the Figma "New" status column (node 13:17381).
 * Design-system Badge, subtle type: pill, Inter 12/16 semibold, 2px × 8px padding, no icon.
 * Where the design's colours differ from the Badge variant's defaults, they're set here.
 */
export type StatusTagKey = MissionStatus | "cancelled";

const TAGS: Record<StatusTagKey, { label: string; variant: string; className?: string }> = {
  // muted / muted-foreground
  notStarted: { label: "Not started", variant: "neutral", className: "!bg-muted !text-muted-foreground" },
  // blue-100 / blue-950
  inProgress: { label: "In progress", variant: "verified", className: "!bg-[#dbeafe] !text-[#172554]" },
  // warning subtle, as the Badge variant (#FFEDD5 / #EA580C)
  photosUploaded: { label: "Photo uploaded", variant: "warning" },
  // green-100 / green-950
  done: { label: "Done", variant: "success", className: "!bg-[#dcfce7] !text-[#052e16]" },
  // destructive subtle, as the Badge variant (#FEF2F2 / #DC2626)
  cancelled: { label: "Cancelled", variant: "destructive" },
};

export function StatusTag({ status }: { status: StatusTagKey }) {
  const t = TAGS[status];
  return <Badge variant={t.variant} type="subtle" className={t.className}>{t.label}</Badge>;
}
