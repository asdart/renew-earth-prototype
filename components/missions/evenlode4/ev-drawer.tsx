"use client";
import { useEffect, useRef, useState } from "react";
import {
  Badge, Button, Icons, Popover, PopoverContent, PopoverTrigger, Separator, Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, Textarea,
} from "@/components/ui/renew-earth";
import { EditableTextCell } from "../editable-text-cell";
import { CloseButton, Field, useScrollContainment } from "../mission-drawer";
import { floatingPanel, PanelOverlay } from "../floating-panel";
import { ProgressRing } from "../missions-table";
import { CategoryCell, DateCell, OwnerCell, SystemDate } from "../table-cells";
import { TaskPhotos, type PhotoReview } from "./task-photos";
import { fieldByParcel, isOverdue, tasksDone, type EvMission, type EvTask } from "./data";
import { EvStatusTag, OverdueIcon } from "./status";

/*
 * Evenlode side panel: the "New design + side panel" mission panel (Figma 23:24792) without the
 * Metric row, with Evenlode's statuses. Clicking a task replaces it with the task panel (Back / Esc).
 */

export type EvPatch = Partial<Pick<EvMission, "owner" | "category" | "startDate" | "dueDate" | "poNumber">>;
export type TaskDecision = (missionId: string, taskId: string, decision: "approved" | "rejected", reason: string) => void;

/**
 * One decision for all of a task's photos: rejecting any photo means the task is redone anyway.
 * Reject asks what the contractor should fix (optional).
 */
function TaskDecisionBar({ t, onDecide }: { t: EvTask; onDecide: (decision: "approved" | "rejected", reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (t.status === "completed") {
    return (
      <div className="flex items-center gap-2 border-t border-border px-5 py-3 text-sm text-[#15803d]">
        <Icons.Check className="size-4" /><span className="font-medium">Photos approved</span>
        {t.completed && <span className="text-muted-foreground">· {t.completed}</span>}
      </div>
    );
  }
  if (t.status !== "photosUploaded") return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
      <span className="text-sm text-muted-foreground"><span className="font-medium text-[#020617] tabular-nums">{t.photos}</span> {t.photos === 1 ? "photo" : "photos"} to review</span>
      <div className="flex items-center gap-2">
        <Popover open={open} onOpenChange={(o: boolean) => { setOpen(o); if (!o) setReason(""); }} modal={false}>
          <PopoverTrigger asChild><Button variant="outline" className="!h-9 !rounded-full !px-4 font-semibold">Reject all</Button></PopoverTrigger>
          <PopoverContent align="end" side="top" className="w-80 p-3">
            <form onSubmit={(e) => { e.preventDefault(); onDecide("rejected", reason.trim()); setOpen(false); }} className="flex flex-col gap-2">
              <label htmlFor={`reject-${t.id}`} className="text-sm font-medium text-foreground">What should the contractor fix?</label>
              <Textarea
                id={`reject-${t.id}`} value={reason} rows={3} autoFocus className="text-sm" placeholder="e.g. Photos are blurred, retake from the gate"
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReason(e.target.value)}
              />
              <p className="m-0 text-xs text-muted-foreground">The task goes back to the contractor to take all its photos again.</p>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" variant="destructive" size="sm">Reject photos</Button>
              </div>
            </form>
          </PopoverContent>
        </Popover>
        <Button className="!h-9 !rounded-full !px-4 font-semibold" onClick={() => onDecide("approved", "")}>Approve all</Button>
      </div>
    </div>
  );
}

/** A photo task's photos for review (contractor photos: numbered, grouped under the task's name). */
const initialPhotos = (t: EvTask): PhotoReview[] =>
  Array.from({ length: t.photos }, (_, i) => ({
    slot: `${t.name} ${i + 1}`, group: t.name, direction: `Photo ${i + 1}`, state: i < t.approved ? "approved" : "pending",
  }));

function TaskCard({ t, onOpen }: { t: EvTask; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button" onClick={onOpen}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-border py-4 pr-3 pl-4 text-left transition-colors hover:border-border-strong hover:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">{t.name}</span>
          <span className="block text-xs text-muted-foreground tabular-nums">{t.completed ? `Completed ${t.completed}` : `Due ${t.due}`}</span>
        </span>
        <EvStatusTag status={t.status} />
        <Icons.ChevronRight className="size-4 flex-none text-foreground" aria-hidden />
      </button>
    </li>
  );
}

function MissionView({ m, photosOf, onUpdate, onOpenTask, titleRef }: {
  m: EvMission;
  photosOf: (t: EvTask) => PhotoReview[];
  onUpdate: (id: string, patch: EvPatch) => void;
  onOpenTask: (id: string) => void;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const update = (patch: EvPatch) => onUpdate(m.id, patch);
  const done = tasksDone(m);
  const field = fieldByParcel(m.field);
  const photos = m.tasks.reduce((n, t) => n + photosOf(t).length, 0);
  const toReview = m.tasks.reduce((n, t) => n + photosOf(t).filter((p) => p.state === "pending").length, 0);
  return (
    <>
      <SheetHeader className="border-b border-border !px-5 !py-4">
        <div className="flex items-start justify-between gap-3">
          <SheetTitle ref={titleRef} tabIndex={-1} className="text-base leading-6 font-semibold text-foreground outline-none">{m.name}</SheetTitle>
          <CloseButton label="Close mission" />
        </div>
        <SheetDescription className="sr-only">Mission details and tasks</SheetDescription>
      </SheetHeader>
      <div data-panel-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <dl className="m-0 flex flex-col gap-1 px-5 py-6">
          <Field label="Owner"><OwnerCell avatar owner={m.owner} missionName={m.name} onChange={(owner) => update({ owner })} /></Field>
          <Field label="Status">
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <EvStatusTag status={m.status} />
              {isOverdue(m) && <Badge variant="destructive" type="subtle" size="sm" className="gap-1"><OverdueIcon />Overdue</Badge>}
            </span>
          </Field>
          <Field label="Category"><CategoryCell value={m.category} label="Category" onChange={(category) => update({ category })} /></Field>
          <Field label="Field">{field ? <>{field.name} <span className="text-muted-foreground">· {field.id}</span></> : m.field}</Field>
          <Field label="Publish date">
            {m.publishDate ? <SystemDate value={m.publishDate} label="Publish date" /> : <span className="text-muted-foreground">Not published (draft)</span>}
          </Field>
          <Field label="Start date"><DateCell value={m.startDate} label="Start date" max={m.dueDate} onChange={(startDate) => update({ startDate })} /></Field>
          <Field label="Due date"><DateCell value={m.dueDate} label="Due date" min={m.startDate} onChange={(dueDate) => update({ dueDate })} /></Field>
          <Field label="Completion date"><SystemDate value={m.completedDate} label="Completion date" /></Field>
          <Field label="PO number"><EditableTextCell value={m.poNumber} label="PO number" placeholder="None" onSave={(poNumber) => update({ poNumber })} /></Field>
          <Field label="Photos">
            {photos} uploaded{toReview > 0 && <span className="text-muted-foreground"> · {toReview} to review</span>}
          </Field>
        </dl>
        <Separator />
        <section className="px-5 py-6" aria-labelledby="ev-description-title">
          <h3 id="ev-description-title" className="m-0 text-sm font-semibold text-foreground">Mission description</h3>
          <p className="m-0 pt-3 text-sm text-foreground">{m.description}</p>
        </section>
        <Separator />
        <section className="px-5 py-6" aria-labelledby="ev-tasks-title">
          <div className="flex items-center justify-between">
            <h3 id="ev-tasks-title" className="m-0 text-sm font-semibold text-foreground">Tasks</h3>
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
              {done} of {m.tasks.length} completed
              <ProgressRing done={done} total={m.tasks.length} />
            </span>
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 pt-3">
            {m.tasks.map((t) => <TaskCard key={t.id} t={t} onOpen={() => onOpenTask(t.id)} />)}
          </ul>
        </section>
      </div>
    </>
  );
}

function TaskView({ m, t, photos, onPhotosChange, onBack, onOpenTask, titleRef, onDecide }: {
  m: EvMission; t: EvTask; photos: PhotoReview[]; onPhotosChange: (p: PhotoReview[]) => void;
  onDecide?: TaskDecision;
  /** null: there's no mission view to go back to (photos-only panel). */
  onBack: (() => void) | null; onOpenTask: (id: string) => void; titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const i = m.tasks.findIndex((x) => x.id === t.id);
  const prev = m.tasks[i - 1], next = m.tasks[i + 1];
  const pager = m.tasks.length > 1 && (
    <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
      <Button variant="ghost" size="sm" className="!h-7 !px-2" disabled={!prev} onClick={() => prev && onOpenTask(prev.id)}><Icons.ChevronLeft />Previous</Button>
      <span className="tabular-nums">Task {i + 1} of {m.tasks.length}</span>
      <Button variant="ghost" size="sm" className="!h-7 !px-2" disabled={!next} onClick={() => next && onOpenTask(next.id)}>Next<Icons.ChevronRight /></Button>
    </div>
  );
  // Photos-only panel (Evenlode v2/v3): the task's name as the title, then just its photos.
  if (!onBack) {
    return (
      <>
        <SheetHeader className="flex flex-row items-center justify-between gap-3 border-b border-border !px-5 !py-4">
          <SheetTitle ref={titleRef} tabIndex={-1} className="truncate text-base leading-6 font-semibold text-foreground outline-none">{t.name}</SheetTitle>
          <SheetDescription className="sr-only">Photos for {t.name} in {m.name}</SheetDescription>
          <CloseButton label="Close photos" />
        </SheetHeader>
        <div data-panel-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <TaskPhotos photos={photos} onChange={onPhotosChange} minimal readOnly={!!onDecide} />
        </div>
        {onDecide && <TaskDecisionBar t={t} onDecide={(d, reason) => onDecide(m.id, t.id, d, reason)} />}
        {!onDecide && pager}
      </>
    );
  }
  return (
    <>
      <SheetHeader className="gap-3 border-b border-border !px-5 !py-4">
        <div className="flex items-center justify-between gap-3">
          {onBack ? (
            <Button variant="ghost" size="sm" className="!h-7 -ml-2 !px-2 !text-muted-foreground" onClick={onBack}>
              <Icons.ChevronLeft /><span className="max-w-[260px] truncate">Back to {m.name}</span>
            </Button>
          ) : <span className="truncate text-sm text-muted-foreground">{m.name}</span>}
          <div className="flex items-center gap-2">
            <CloseButton label="Close task" />
          </div>
        </div>
        <SheetTitle ref={titleRef} tabIndex={-1} className="text-base leading-6 font-semibold text-foreground outline-none">{t.name}</SheetTitle>
        <SheetDescription asChild>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><EvStatusTag status={t.status} /></div>
        </SheetDescription>
      </SheetHeader>
      <div data-panel-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <dl className="m-0 flex flex-col gap-1 px-5 py-6">
          <Field label="Mission">{m.name}</Field>
          <Field label="Field">{fieldByParcel(m.field)?.name}</Field>
          <Field label="Type">{t.kind === "photos" ? "Photos" : "Work"}</Field>
          <Field label="Due date"><span className="tabular-nums">{t.due}</span></Field>
          <Field label="Completed">{t.completed ?? <span className="text-muted-foreground/60">Not yet</span>}</Field>
        </dl>
        <Separator />
        {t.kind === "photos"
          ? <TaskPhotos photos={photos} onChange={onPhotosChange} />
          : <p className="m-0 px-5 py-4 text-sm text-muted-foreground">This is a work task: the contractor marks it done in the app. Photos are asked for in the mission's photo tasks.</p>}
      </div>
      {m.tasks.length > 1 && (
        <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
          <Button variant="ghost" size="sm" className="!h-7 !px-2" disabled={!prev} onClick={() => prev && onOpenTask(prev.id)}><Icons.ChevronLeft />Previous</Button>
          <span className="tabular-nums">Task {i + 1} of {m.tasks.length}</span>
          <Button variant="ghost" size="sm" className="!h-7 !px-2" disabled={!next} onClick={() => next && onOpenTask(next.id)}>Next<Icons.ChevronRight /></Button>
        </div>
      )}
    </>
  );
}

export function EvDrawer({ mission, taskId, onOpenTask, onBack, onClose, onUpdate, onTaskDecision, photosOnly = false }: {
  /** Only the photo review: the panel opens on a task and never shows the mission view. */
  photosOnly?: boolean;
  mission: EvMission | null;
  taskId: string | null;
  onOpenTask: (id: string) => void;
  onBack: () => void;
  onClose: () => void;
  onUpdate: (id: string, patch: EvPatch) => void;
  /** Photos-only panel: approve or reject a task's photos together. */
  onTaskDecision?: TaskDecision;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const containRef = useScrollContainment();
  const [reviews, setReviews] = useState<Record<string, PhotoReview[]>>({});
  const photosOf = (t: EvTask) => reviews[t.id] ?? initialPhotos(t);
  const task = mission && taskId ? mission.tasks.find((t) => t.id === taskId) ?? null : null;
  // Switching between the mission and a task: focus the new title, so keyboard users start at the top.
  useEffect(() => { if (mission) titleRef.current?.focus({ preventScroll: true }); }, [mission?.id, taskId]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = !!mission && (!photosOnly || !!task);
  return (
    <>
    {/* Photos-only panel: a subtle overlay dims the page (click it to close), like a dialog. */}
    {photosOnly && open && (
      <PanelOverlay open onClose={onClose} />
    )}
    <Sheet open={open} onOpenChange={(o: boolean) => !o && onClose()} modal={false}>
      <SheetContent
        side="right"
        onInteractOutside={(e: Event) => e.preventDefault()}
        onOpenAutoFocus={(e: Event) => { e.preventDefault(); titleRef.current?.focus({ preventScroll: true }); }}
        onEscapeKeyDown={(e: KeyboardEvent) => { if (task && !photosOnly) { e.preventDefault(); onBack(); } }}
        className={photosOnly
          // Floating: inset from the window edges with rounded corners, so it doesn't touch them.
          ? floatingPanel("!w-[460px]")
          : "!top-0 !h-screen !w-[440px] !max-w-full gap-0 border-l border-sidebar-border bg-background p-0 shadow-lg [&>button:last-child]:hidden"}
      >
        <div ref={containRef} className="flex min-h-0 flex-1 flex-col">
          {mission && task && (
            <TaskView
              key={task.id} m={mission} t={task} photos={photosOf(task)}
              onPhotosChange={(p) => setReviews((r) => ({ ...r, [task.id]: p }))}
              onBack={photosOnly ? null : onBack} onOpenTask={onOpenTask} titleRef={titleRef} onDecide={onTaskDecision}
            />
          )}
          {mission && !task && !photosOnly && <MissionView m={mission} photosOf={photosOf} onUpdate={onUpdate} onOpenTask={onOpenTask} titleRef={titleRef} />}
        </div>
      </SheetContent>
    </Sheet>
    </>
  );
}
