"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button, Dialog, DialogContent, DialogDescription, DialogTitle, Icons, Popover, PopoverContent, PopoverTrigger, Textarea,
} from "@/components/ui/renew-earth";
import CoverflowCarousel from "@/components/originkit/ui/coverflowcarousel";
import { fieldName, type EvMission, type EvTask } from "./data";
import type { TaskDecision } from "./ev-drawer";

/*
 * Evenlode v6: full-screen photo review with the coverflow carousel.
 * - The centred photo is the one under review; its details (number, when, who, where, note) sit under it.
 * - Top: mission and task, the task switcher (when both tasks have photos), "Photo 3 of 6", close (Esc).
 * - Bottom: Reject all / Approve all for the task (photos are decided per task, never one by one or in bulk).
 * Arrow keys, the arrows, or clicking a side photo move through them.
 */

/** Six crops of the sample field photo (from the Figma file) until real uploads are wired in. */
const SAMPLE = [1, 2, 3, 4, 5, 6].map((n) => `/photos/field-${n}.jpg`);
const NOTES: Record<string, string[]> = {
  Fencing: ["Posts set along the north line", "Corner strainer in, wire tensioned", "Gate post replaced", "Line looking east from the gate", "Netting pegged at the ditch", "Finished run, looking west"],
  Seeding: ["Seedbed rolled after drilling", "Mix sown at the headland", "Germination along the margin", "Looking north across the strip", "Edge of the sown area", "Overview from the gateway"],
  "Hedgerow planting": ["Whips in, guards fitted", "Double row, staggered", "Gap filled by the lane", "Canes and spirals checked", "Looking along the new line", "Overview from the corner"],
  "Tree planting": ["Tree staked and guarded", "Mulch mat laid", "Position 2 of 6", "Looking back to the field corner", "Guard checked for damage", "Overview of the planted corner"],
  "Scrub clearance": ["Scrub cut back to the bank", "Arisings stacked for removal", "Marked trees kept", "Cleared area looking south", "Stumps treated", "Overview of the cleared bank"],
};

export interface PhotoMeta { src: string; label: string; taken: string; by: string; coords: string; note: string }

/** Mock details for a task's photos: when, by whom, where (geotagged, per the PRD) and the contractor's note. */
export function photoMeta(m: EvMission, t: EvTask): PhotoMeta[] {
  const notes = NOTES[m.category] ?? NOTES.Fencing;
  const [dd, mm, yy] = (t.completed ?? t.due ?? "16/12/26").split("/");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = `${Number(dd)} ${months[Number(mm) - 1]} 20${yy}`;
  return Array.from({ length: t.photos }, (_, i) => {
    const mins = 9 * 60 + 12 + i * 7;
    return {
      src: SAMPLE[i % SAMPLE.length],
      label: `Photo ${i + 1}`,
      taken: `${day}, ${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`,
      by: m.owner ?? "Contractor",
      coords: `${(t.lat + i * 0.00011).toFixed(5)}, ${(t.lon - i * 0.00014).toFixed(5)}`,
      note: notes[i % notes.length],
    };
  });
}

const hasPhotos = (t: EvTask) => t.kind === "photos" && t.photos > 0 && (t.status === "photosUploaded" || t.status === "completed");

export function PhotoReview({ mission, taskId, onTaskChange, onClose, onDecide }: {
  mission: EvMission | null; taskId: string | null; onTaskChange: (id: string) => void;
  onClose: () => void; onDecide: TaskDecision;
}) {
  const tasks = mission?.tasks.filter(hasPhotos) ?? [];
  const task = tasks.find((t) => t.id === taskId) ?? tasks[0] ?? null;
  const photos = useMemo(() => (mission && task ? photoMeta(mission, task) : []), [mission, task]);
  const [index, setIndex] = useState(0);
  const control = useRef<{ next: () => void; prev: () => void; goTo: (i: number) => void } | null>(null);
  useEffect(() => setIndex(0), [task?.id]);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const open = !!mission && !!task;
  const p = photos[index];

  return (
    <Dialog open={open} onOpenChange={(o: boolean) => { if (!o) onClose(); }}>
      <DialogContent
        className="!fixed !inset-0 !top-0 !left-0 flex !h-screen !w-screen !max-w-none !translate-x-0 !translate-y-0 flex-col gap-0 !rounded-none !border-0 bg-[#0b1020] !p-0 text-white [&>button:last-child]:hidden"
        onOpenAutoFocus={(e: Event) => e.preventDefault()}
      >
        {mission && task && (
          <>
            {/* Top bar: what you're reviewing, the task switcher, the count, close. */}
            {/* Three columns so the task switcher sits exactly in the middle, above the centred photo. */}
            <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-white/10 px-6 py-4">
              <div className="min-w-0">
                <DialogTitle className="truncate text-base leading-6 font-semibold text-white">{mission.name}</DialogTitle>
                <DialogDescription className="sr-only">
                  {fieldName(mission.field)}{mission.poNumber ? `, ${mission.poNumber}` : ""}. Review {task.name}.
                </DialogDescription>
              </div>
              {tasks.length > 1 ? (
                <div role="tablist" aria-label="Task" className="flex rounded-full bg-white/10 p-1">
                  {tasks.map((t) => (
                    <button
                      key={t.id} type="button" role="tab" aria-selected={t.id === task.id} onClick={() => onTaskChange(t.id)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/60 ${t.id === task.id ? "bg-white text-[#0b1020]" : "text-white/70 hover:text-white"}`}
                    >
                      {t.name} <span className="tabular-nums opacity-60">{t.photos}</span>
                    </button>
                  ))}
                </div>
              ) : <span />}
              <div className="flex items-center justify-end gap-3">
                <span className="text-sm text-white/70 tabular-nums" aria-live="polite">Photo {index + 1} of {photos.length}</span>
                <button type="button" onClick={onClose} aria-label="Close review" className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white/60">
                  <Icons.X className="size-4" />
                </button>
              </div>
            </header>

            {/* The carousel: the centred photo is the one under review. */}
            <div className="relative min-h-0 flex-1" aria-roledescription="carousel" aria-label={`${task.name} photos`}>
              <CoverflowCarousel
                key={task.id}
                images={photos.map((ph) => ({ srcUrl: ph.src, alt: `${task.name}, ${ph.label}` }))}
                activeWidth={600} activeHeight={450} restWidth={130} restHeight={200} gap={18} radius={2}
                arrowBackground="rgba(255,255,255,0.14)" arrowColor="#ffffff" arrowSize={44} arrowPosition={96}
                transition={{ duration: 0.35, delay: 1 }}
                onIndexChange={setIndex} keyboardAlways controlRef={control}
              />
            </div>

            {/* Details of the centred photo. */}
            {p && (
              <section key={`${task.id}-${index}`} aria-label={`${p.label} details`} className="t-row-fade-in mx-auto mb-5 grid w-[600px] max-w-[calc(100vw-3rem)] grid-cols-[1fr_auto] gap-x-6 gap-y-2 rounded-2xl bg-white/[0.06] px-5 py-4 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{p.label}</span>
                  <span className="text-white/50">· {task.name}</span>
                </div>
                <span className="text-right text-white/60 tabular-nums">{p.taken}</span>
                <p className="m-0 text-white/85">“{p.note}”</p>
                <span className="text-right text-white/60">by {p.by}</span>
                <span className="col-span-2 flex items-center gap-1.5 text-xs text-white/50 tabular-nums">
                  <Icons.MapPin className="size-3.5" />{p.coords} · geotagged
                </span>
              </section>
            )}

            {/* Decision for the whole task. */}
            <footer className="flex items-center justify-between gap-4 border-t border-white/10 px-6 py-4">
              <span className="text-sm text-white/70">
                {task.status === "completed"
                  ? <span className="inline-flex items-center gap-1.5 text-[#86efac]"><Icons.Check className="size-4" />Photos approved</span>
                  : <><span className="font-medium text-white tabular-nums">{photos.length}</span> {photos.length === 1 ? "photo" : "photos"} to review · ← → to move</>}
              </span>
              {task.status === "photosUploaded" && (
                <div className="flex items-center gap-2">
                  <Popover open={rejecting} onOpenChange={(o: boolean) => { setRejecting(o); if (!o) setReason(""); }} modal={false}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="!h-9 !rounded-full !border-white/25 !bg-transparent !px-4 font-semibold !text-white hover:!bg-white/10">Reject all</Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" side="top" className="w-80 p-3">
                      <form onSubmit={(e) => { e.preventDefault(); onDecide(mission.id, task.id, "rejected", reason.trim()); setRejecting(false); }} className="flex flex-col gap-2">
                        <label htmlFor="carousel-reject" className="text-sm font-medium text-foreground">What should the contractor fix?</label>
                        <Textarea id="carousel-reject" value={reason} rows={3} autoFocus className="text-sm" placeholder="e.g. Photos are blurred, retake from the gate" onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReason(e.target.value)} />
                        <p className="m-0 text-xs text-muted-foreground">The task goes back to the contractor to take all its photos again.</p>
                        <div className="flex justify-end gap-2">
                          <Button type="button" variant="ghost" size="sm" onClick={() => setRejecting(false)}>Cancel</Button>
                          <Button type="submit" variant="destructive" size="sm">Reject photos</Button>
                        </div>
                      </form>
                    </PopoverContent>
                  </Popover>
                  <Button className="!h-9 !rounded-full !px-4 font-semibold" onClick={() => onDecide(mission.id, task.id, "approved", "")}>Approve all</Button>
                </div>
              )}
            </footer>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
