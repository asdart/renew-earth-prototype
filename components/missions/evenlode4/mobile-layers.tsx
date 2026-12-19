"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Icons, Sheet, SheetContent, SheetDescription, SheetTitle, Textarea } from "@/components/ui/renew-earth";
import type { EvMission } from "./data";
import type { TaskDecision } from "./ev-drawer";
import type { RowActions } from "./ev2-table";
import { MissionCards, ReviewBadge, shortDate, taskHasPhotos } from "./mobile";
import { photoMeta } from "./photo-review";
import { EvStatusTag } from "./status";

/*
 * Evenlode v7 (phone test): navigation in layers.
 * Missions list → tap a card → the mission slides in from the right (Back returns) with its tasks →
 * tap a task → a bottom sheet with its photos, one per row, and Approve all / Reject all fixed at the bottom.
 */

export function MissionLayers({ missions, all, detailId, onOpen, onBack, actions, focusId }: {
  missions: EvMission[]; all: EvMission[]; detailId: string | null;
  onOpen: (id: string) => void; onBack: () => void; actions: RowActions; focusId: string | null;
}) {
  // Keep the last mission on screen while its layer slides out.
  const last = useRef<EvMission | null>(null);
  const current = detailId ? all.find((m) => m.id === detailId) ?? null : null;
  if (current) last.current = current;
  const m = current ?? last.current;
  // After the slide, the hidden layer collapses so the sheet only scrolls the visible one.
  const [settled, setSettled] = useState(true);
  useEffect(() => { setSettled(false); const t = window.setTimeout(() => setSettled(true), 380); return () => window.clearTimeout(t); }, [detailId]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.closest(".overflow-y-auto")?.scrollTo({ top: 0 }); }, [detailId]);
  const showDetail = !!detailId;

  return (
    <div ref={ref} className="-mx-4 overflow-hidden">
      <div className="t-layers flex w-[200%] items-start" data-detail={showDetail}>
        <div className={`w-1/2 px-4 ${showDetail && settled ? "h-0 overflow-hidden" : ""}`} aria-hidden={showDetail} inert={showDetail}>
          <MissionCards missions={missions} actions={actions} focusId={focusId} open={null} onToggle={() => undefined} onOpen={onOpen} />
        </div>
        <div className={`w-1/2 px-6 ${!showDetail && settled ? "h-0 overflow-hidden" : ""}`} aria-hidden={!showDetail} inert={!showDetail}>
          {m && (
            // Figma 43:35746: the mission's tasks only (the sheet header carries "‹ Mission name" and ✕).
            <section aria-label={`${m.name} tasks`}>
              <ul className="m-0 flex list-none flex-col gap-3 p-0 pt-1">
                {m.tasks.map((t) => {
                  const photos = taskHasPhotos(t);
                  const Row = photos ? "button" : "div";
                  const when = t.status === "completed" && t.completed ? `Complete ${shortDate(t.completed)}`
                    : t.status === "photosUploaded" ? `Uploaded ${shortDate(t.due)}`
                    : t.due ? `Due ${shortDate(t.due)}` : "";
                  return (
                    <li key={t.id}>
                      <Row
                        {...(photos ? { type: "button" as const, onClick: () => actions.onOpenTask(m.id, t.id), "aria-label": `${t.status === "photosUploaded" ? "Review" : "View"} ${t.name}` } : {})}
                        className={`flex w-full flex-col items-start gap-2 rounded-2xl border border-border bg-background p-4 text-left ${photos ? "cursor-pointer active:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50" : ""}`}
                      >
                        <span className="flex items-center gap-2">
                          <Icons.Camera className="size-5 flex-none text-foreground" />
                          <span className="text-base leading-6 font-medium text-foreground">{t.name}</span>
                        </span>
                        <span className="text-[15px] leading-5 text-muted-foreground tabular-nums">{when}{t.photos > 0 ? ` · ${t.photos} photos` : ""}</span>
                        {t.status === "photosUploaded" && <ReviewBadge />}
                        <EvStatusTag status={t.status} />
                      </Row>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/** A task's photos as a bottom sheet: each photo its own full-width row with its details; decide for the whole task. */
export function PhotoRowsSheet({ mission, taskId, onClose, onDecide }: {
  mission: EvMission | null; taskId: string | null; onClose: () => void; onDecide: TaskDecision;
}) {
  const t = mission?.tasks.find((x) => x.id === taskId) ?? null;
  const photos = useMemo(() => (mission && t ? photoMeta(mission, t) : []), [mission, t]);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  useEffect(() => { setRejecting(false); setReason(""); }, [taskId]);
  const open = !!mission && !!t;
  return (
    <Sheet open={open} onOpenChange={(o: boolean) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" onOpenAutoFocus={(e: Event) => e.preventDefault()} className="flex !h-[94dvh] flex-col gap-0 !rounded-t-3xl !p-0 [&>button:last-child]:hidden">
        <div className="flex justify-center pt-2"><span aria-hidden className="h-1.5 w-10 rounded-full bg-[#cbd5e1]" /></div>
        {mission && t && (<>
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 pt-3 pb-4">
            <div className="min-w-0">
              <SheetTitle className="text-lg leading-7 font-semibold">{t.name}</SheetTitle>
              <SheetDescription className="truncate text-[15px] leading-5 text-muted-foreground">{mission.name} · {photos.length} photos</SheetDescription>
            </div>
            <button type="button" onClick={onClose} aria-label="Close photos" className="-mr-2 inline-flex size-11 flex-none cursor-pointer items-center justify-center rounded-full active:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50">
              <Icons.X className="size-5" />
            </button>
          </div>
          <ol className="m-0 min-h-0 flex-1 list-none overflow-y-auto overscroll-contain px-5 py-4">
            {photos.map((p) => (
              <li key={p.label} className="border-b border-border py-4 first:pt-0 last:border-b-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt={`${t.name}, ${p.label}`} className="aspect-[4/3] w-full rounded-2xl object-cover" />
                <div className="mt-3 flex items-baseline justify-between gap-3">
                  <span className="text-base leading-6 font-semibold text-foreground">{p.label}</span>
                  <span className="text-[15px] text-muted-foreground tabular-nums">{p.taken}</span>
                </div>
                <p className="m-0 mt-1 text-base leading-6 text-foreground">“{p.note}”</p>
                <p className="m-0 mt-1 flex items-center gap-1.5 text-[13px] text-muted-foreground tabular-nums">
                  <Icons.MapPin className="size-3.5" />{p.coords} · by {p.by}
                </p>
              </li>
            ))}
          </ol>
          {/* Sticky decision bar for the whole task. */}
          <div className="flex-none border-t border-border bg-background px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
            {t.status === "completed" ? (
              <p className="m-0 flex h-12 items-center justify-center gap-2 text-base font-medium text-[#15803d]"><Icons.Check className="size-5" />Photos approved</p>
            ) : t.status !== "photosUploaded" ? null : rejecting ? (
              <form onSubmit={(e) => { e.preventDefault(); onDecide(mission.id, t.id, "rejected", reason.trim()); }} className="flex flex-col gap-3">
                <label htmlFor="rows-reject" className="text-[15px] font-medium text-foreground">What should the contractor fix?</label>
                <Textarea id="rows-reject" value={reason} rows={3} autoFocus className="!text-base" placeholder="e.g. Photos are blurred, retake from the gate" onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReason(e.target.value)} />
                <div className="grid grid-cols-2 gap-3">
                  <Button type="button" variant="outline" className="!h-12 !rounded-full !text-base" onClick={() => setRejecting(false)}>Back</Button>
                  <Button type="submit" variant="destructive" className="!h-12 !rounded-full !text-base">Reject photos</Button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" className="!h-12 !rounded-full !text-base font-semibold" onClick={() => setRejecting(true)}>Reject all</Button>
                <Button className="!h-12 !rounded-full !text-base font-semibold" onClick={() => onDecide(mission.id, t.id, "approved", "")}>Approve all</Button>
              </div>
            )}
          </div>
        </>)}
      </SheetContent>
    </Sheet>
  );
}
