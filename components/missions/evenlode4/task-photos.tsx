"use client";
import { useState } from "react";
import {
  Button, Dialog, DialogContent, DialogDescription, DialogTitle, Icons, Popover, PopoverContent, PopoverTrigger, Progress, Textarea,
} from "@/components/ui/renew-earth";
import { Undo2 } from "../lucide-extra";
import type { Task } from "../tasks";

/*
 * Photo review inside the task panel. On Staging every habitat survey asks for 8 photos:
 * Ground 360 and Horizontal 360, each facing North, East, South and West (one action_result per
 * slot; verified = approved, rejected + rejectionReason = sent back to the field team).
 * The image files live in Staging's storage, which this prototype can't reach, so each tile is a
 * labelled placeholder. Replace PhotoImage's body with the attachment URL from the API.
 */

export type PhotoState = "pending" | "approved" | "rejected";
export interface PhotoReview { slot: string; group: string; direction: string; state: PhotoState; reason?: string }

const SLOTS = (["Ground 360", "Horizontal 360"] as const).flatMap((group) =>
  (["North", "East", "South", "West"] as const).map((direction) => ({ group, direction, slot: `${group} - ${direction}` })),
);

/** A task's photos as Staging has them: the first `photos` slots, the first `approved` of them verified. */
export function initialPhotos(task: Task): PhotoReview[] {
  return SLOTS.slice(0, task.photos).map((s, i) => ({ ...s, state: i < task.approved ? "approved" : "pending" }));
}

export function photoCounts(photos: PhotoReview[]) {
  const count = (s: PhotoState) => photos.filter((p) => p.state === s).length;
  return { total: photos.length, approved: count("approved"), pending: count("pending"), rejected: count("rejected") };
}

function PhotoImage({ p }: { p: PhotoReview }) {
  // Placeholder: ground shots read earthy, horizontal shots read sky-to-field.
  const bg = p.group === "Ground 360"
    ? "linear-gradient(160deg, #d8cfb6 0%, #b9c39b 55%, #8fa774 100%)"
    : "linear-gradient(180deg, #d5e3ee 0%, #c4d8e4 45%, #a6bf8c 46%, #84a46c 100%)";
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md" style={{ background: bg }} role="img" aria-label={`${p.slot} photo`}>
      <span className="absolute bottom-1.5 left-1.5 rounded bg-black/55 px-1.5 py-0.5 text-[11px] font-medium text-white">{p.direction}</span>
      {p.state !== "pending" && (
        <span
          className={`absolute top-1.5 right-1.5 inline-flex size-5 items-center justify-center rounded-full text-white shadow-sm ${p.state === "approved" ? "bg-[#16a34a]" : "bg-destructive"}`}
          aria-hidden
        >
          {p.state === "approved" ? <Icons.Check className="size-3.5" /> : <Icons.X className="size-3.5" />}
        </span>
      )}
      {p.state === "rejected" && <span className="absolute inset-0 bg-white/40" aria-hidden />}
    </div>
  );
}

/** Reject asks what the field team should fix (Staging's rejectionReason), optional. */
export function RejectButton({ slot, onReject }: { slot: string; onReject: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <Popover open={open} onOpenChange={(o: boolean) => { setOpen(o); if (!o) setReason(""); }} modal={false}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="!h-7 flex-1 !px-2" aria-label={`Reject ${slot}`}>
          <Icons.X />Reject
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <form
          onSubmit={(e) => { e.preventDefault(); onReject(reason.trim()); setOpen(false); setReason(""); }}
          className="flex flex-col gap-2"
        >
          <label htmlFor={`reason-${slot}`} className="text-sm font-medium text-foreground">What should the field team fix?</label>
          <Textarea
            id={`reason-${slot}`} value={reason} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReason(e.target.value)}
            placeholder="e.g. Photo is blurred, retake facing north" rows={3} autoFocus className="text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="destructive" size="sm">Reject photo</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

/** Sample contractor photo (from the Figma frame) until the real uploads are wired in. */
const SAMPLE_PHOTO = "/photos/field-sample.jpg";

/**
 * Review tile (Figma 40:29961 hover): on hover or keyboard focus a violet ring fades in, the photo eases in a
 * little, a dark gradient rises and the photo number and expand button slide in, staggered (transitions.dev timing).
 */
function ReviewTile({ p, onOpen }: { p: PhotoReview; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} aria-label={`Open ${p.direction} larger`} className="t-photo group/photo relative block aspect-[203/152] w-full cursor-zoom-in overflow-hidden rounded-2xl focus-visible:outline-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SAMPLE_PHOTO} alt="" className="t-photo-img absolute inset-0 size-full object-cover" />
        <span aria-hidden className="t-photo-shade absolute inset-0 bg-gradient-to-b from-transparent from-[47%] to-black" />
        <span aria-hidden className="t-photo-chip absolute bottom-[5px] left-[5px] rounded-full bg-black/55 px-2 py-0.5 text-[11px] leading-[16.5px] font-medium text-white backdrop-blur-[3.5px]">
          {p.direction}
        </span>
        <span aria-hidden className="t-photo-chip t-photo-chip-2 absolute top-[5px] right-[5px] inline-flex rounded-full bg-black/55 p-2 backdrop-blur-[3.5px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photos/maximize.svg" alt="" width={16} height={16} className="size-4" />
        </span>
        <span aria-hidden className="t-photo-ring pointer-events-none absolute inset-0 rounded-2xl" />
      </button>
    </li>
  );
}

function PhotoTile({ p, onChange, readOnly }: { p: PhotoReview; onChange: (next: Partial<PhotoReview>) => void; readOnly?: boolean }) {
  // Task-level review: the photos are looked at here, and approved or rejected together below them.
  if (readOnly) return <li><PhotoImage p={p} /></li>;
  return (
    <li className="flex flex-col gap-1.5">
      <PhotoImage p={p} />
      {p.state === "pending" ? (
        <div className="flex gap-1.5">
          <RejectButton slot={p.slot} onReject={(reason) => onChange({ state: "rejected", reason })} />
          <Button size="sm" className="!h-7 flex-1 !px-2" onClick={() => onChange({ state: "approved" })} aria-label={`Approve ${p.slot}`}>
            <Icons.Check />Approve
          </Button>
        </div>
      ) : (
        <div className="flex min-h-7 items-start justify-between gap-1 text-xs">
          <span className={`pt-1.5 ${p.state === "approved" ? "text-[#15803d]" : "text-destructive"}`}>
            <span className="font-medium">{p.state === "approved" ? "Approved" : "Rejected"}</span>
            {p.state === "rejected" && p.reason && <span className="block text-muted-foreground">“{p.reason}”</span>}
          </span>
          <Button
            variant="ghost" size="sm" className="!h-7 flex-none !px-1.5 !text-muted-foreground"
            onClick={() => onChange({ state: "pending", reason: undefined })} aria-label={`Undo review of ${p.slot}`}
          >
            <Undo2 />Undo
          </Button>
        </div>
      )}
    </li>
  );
}

export function TaskPhotos({ photos, onChange, minimal = false, readOnly = false }: {
  photos: PhotoReview[]; onChange: (photos: PhotoReview[]) => void;
  /** No per-photo Approve / Reject: the whole task is decided at once. */
  readOnly?: boolean;
  /** Just the photos (Evenlode photo panel): no heading, progress bar or "Approve all" strip. */
  minimal?: boolean;
}) {
  const { total, approved, pending, rejected } = photoCounts(photos);
  const update = (i: number, next: Partial<PhotoReview>) => onChange(photos.map((p, j) => (j === i ? { ...p, ...next } : p)));
  const groups = [...new Set(photos.map((p) => p.group))];
  const [zoom, setZoom] = useState<number | null>(null);

  return (
    <section aria-labelledby={minimal ? undefined : "task-photos-title"} aria-label={minimal ? "Photos" : undefined} className="px-5 py-4">
      {!minimal && <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id="task-photos-title" className="m-0 text-sm font-semibold text-foreground">Photos</h3>
        {total > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {approved} of {total} approved{rejected > 0 && <span className="text-destructive"> · {rejected} rejected</span>}
          </span>
        )}
      </div>}

      {total === 0 ? (
        <p className="m-0 text-sm text-muted-foreground">No photos uploaded yet.</p>
      ) : (
        <>
          {!minimal && <Progress value={(approved / total) * 100} className="mb-3 h-1.5" aria-label={`${approved} of ${total} photos approved`} />}
          {!minimal && pending > 0 && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-lg bg-background-muted px-3 py-2">
              <span className="text-sm text-foreground"><span className="font-medium tabular-nums">{pending}</span> waiting for review</span>
              <Button
                variant="outline" size="sm" className="!h-7"
                onClick={() => onChange(photos.map((p) => (p.state === "pending" ? { ...p, state: "approved" } : p)))}
              >
                <Icons.Check />Approve all {pending}
              </Button>
            </div>
          )}
          {groups.map((g) => (
            <div key={g} className="mb-4 last:mb-0">
              {/* One group in the minimal panel repeats the panel's title (the task name), so it's left out. */}
              {!(minimal && groups.length === 1) && <h4 className="m-0 mb-2 text-xs font-medium text-muted-foreground">{g}</h4>}
              <ul className="m-0 grid list-none grid-cols-2 gap-x-3 gap-y-4 p-0">
                {photos.map((p, i) => p.group === g && (readOnly
                  ? <ReviewTile key={p.slot} p={p} onOpen={() => setZoom(i)} />
                  : <PhotoTile key={p.slot} p={p} onChange={(next) => update(i, next)} />))}
              </ul>
            </div>
          ))}
        </>
      )}
      {/* Larger view of one photo (the tile's expand button). */}
      <Dialog open={zoom !== null} onOpenChange={(o: boolean) => { if (!o) setZoom(null); }}>
        <DialogContent className="!w-[min(880px,calc(100vw-4rem))] !max-w-none gap-3 !rounded-2xl !p-3">
          <DialogTitle className="sr-only">{zoom !== null ? photos[zoom]?.direction : "Photo"}</DialogTitle>
          <DialogDescription className="sr-only">Larger view of the photo</DialogDescription>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SAMPLE_PHOTO} alt={zoom !== null ? photos[zoom]?.direction ?? "" : ""} className="max-h-[75vh] w-full rounded-xl object-cover" />
          <div className="flex items-center justify-between px-1 pb-1 text-sm">
            <span className="font-medium text-foreground">{zoom !== null ? photos[zoom]?.direction : ""}</span>
            <span className="flex items-center gap-1">
              <Button variant="ghost" size="sm" disabled={zoom === null || zoom === 0} onClick={() => setZoom((z) => (z === null ? z : z - 1))}><Icons.ChevronLeft />Previous</Button>
              <span className="text-xs text-muted-foreground tabular-nums">{zoom !== null ? zoom + 1 : 0} of {photos.length}</span>
              <Button variant="ghost" size="sm" disabled={zoom === null || zoom >= photos.length - 1} onClick={() => setZoom((z) => (z === null ? z : z + 1))}>Next<Icons.ChevronRight /></Button>
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
