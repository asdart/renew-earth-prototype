"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Badge, Button, Icons, Separator, Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "./asset-icon";
import { missionDescription, type Mission } from "./data";
import { EditableTextCell } from "./editable-text-cell";
import { Images } from "./lucide-extra";
import { METRIC_ICON, ProgressRing, type MissionPatch } from "./missions-table";
import { StatusTag } from "./status-tag";
import { CategoryCell, DateCell, OwnerCell, SystemDate } from "./table-cells";
import { initialPhotos, photoCounts, TaskPhotos, type PhotoReview } from "./task-photos";
import { tasksOf, type Task } from "./tasks";

/*
 * The side panel ("New design + side panel"), opened by clicking a mission's row.
 * It shows the MISSION (details + its tasks); clicking a task replaces it with the TASK panel,
 * which has "Back to mission" (and Esc) to return. Previous / next step through the mission's tasks.
 * The task panel shows its photos for approval; review decisions are kept here, so the mission's
 * counts and the task's status follow them.
 * It's non-modal (no dark overlay), so the map's highlight stays visible beside it.
 */

export const showOnMap = () =>
  document.querySelector('section[aria-label="Mission map"]')?.scrollIntoView({ behavior: "smooth", block: "center" });

export function CloseButton({ label }: { label: string }) {
  return (
    <SheetClose asChild>
      <Button variant="ghost" size="icon" className="!size-7 flex-none !p-0" aria-label={label}>
        <AssetIcon name="icon-x.svg" size={20} />
      </Button>
    </SheetClose>
  );
}

type PhotosOf = (t: Task) => PhotoReview[];

/** A task's status once its photos are reviewed: all approved = Done. */
function reviewedStatus(t: Task, photos: PhotoReview[]): Task["status"] {
  const c = photoCounts(photos);
  return c.total > 0 && c.approved === c.total ? "done" : t.status;
}

/** One task in the mission panel's list (Figma 24:26261): name, status, chevron; the card opens the task. */
function TaskCard({ t, photos, onOpen, onHoverPoint }: { t: Task; photos: PhotoReview[]; onOpen: () => void; onHoverPoint: (p: string | null) => void }) {
  return (
    <li>
      <button
        type="button" onClick={onOpen}
        onMouseEnter={() => onHoverPoint(t.point)} onMouseLeave={() => onHoverPoint(null)}
        onFocus={() => onHoverPoint(t.point)} onBlur={() => onHoverPoint(null)}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-border py-4 pr-3 pl-4 text-left transition-colors hover:border-border-strong hover:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50"
      >
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{t.name}</span>
        <StatusTag status={reviewedStatus(t, photos)} />
        <Icons.ChevronRight className="size-4 flex-none text-foreground" aria-hidden />
      </button>
    </li>
  );
}

/** A row of the details list (Figma 23:24828): 96px label, 48px gap, value. Rows are 32px so editable triggers fit. */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-8 items-center gap-12">
      <dt className="w-24 flex-none text-sm whitespace-nowrap text-muted-foreground">{label}</dt>
      <dd className="m-0 min-w-0 flex-1 text-sm text-foreground">{children}</dd>
    </div>
  );
}

/** The mission panel (Figma 23:24792). Everything that's editable is edited here; the table is read-only. */
function MissionView({ mission, photosOf, onUpdate, onOpenTask, onHoverPoint, titleRef }: {
  mission: Mission;
  photosOf: PhotosOf;
  onUpdate: (id: string, patch: MissionPatch) => void;
  onOpenTask: (taskId: string) => void;
  onHoverPoint: (point: string | null) => void;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const tasks = tasksOf(mission.id);
  const photos = tasks.reduce((n, t) => n + photoCounts(photosOf(t)).total, 0);
  const done = tasks.filter((t) => reviewedStatus(t, photosOf(t)) === "done").length;
  const update = (patch: MissionPatch) => onUpdate(mission.id, patch);
  return (
    <>
      <SheetHeader className="border-b border-border !px-5 !py-4">
        <div className="flex items-start justify-between gap-3">
          <SheetTitle ref={titleRef} tabIndex={-1} className="text-base leading-6 font-semibold text-foreground outline-none">{mission.name}</SheetTitle>
          <CloseButton label="Close mission" />
        </div>
        <SheetDescription className="sr-only">Mission details and tasks</SheetDescription>
      </SheetHeader>

      <div data-panel-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <dl className="m-0 flex flex-col gap-1 px-5 py-6">
          <Field label="Owner">
            <OwnerCell avatar owner={mission.owner} missionName={mission.name} onChange={(owner) => update({ owner })} />
          </Field>
          <Field label="Status">
            <span className="inline-flex items-center gap-1.5">
              <StatusTag status={mission.status} />
              {mission.overdue && <Badge variant="destructive" type="subtle" size="sm">Overdue</Badge>}
            </span>
          </Field>
          <Field label="Metric">
            <Badge variant="warning" type="subtle">{METRIC_ICON[mission.metric]}{mission.metric}</Badge>
          </Field>
          <Field label="Category">
            <CategoryCell value={mission.category} label="Category" onChange={(category) => update({ category })} />
          </Field>
          <Field label="Location">
            {mission.fieldId || <span className="text-muted-foreground/60">Site-wide</span>}
          </Field>
          {/* Publish and completion dates are set by the system, so they're shown, not edited. */}
          <Field label="Publish date"><SystemDate value={mission.publishDate} label="Publish date" /></Field>
          <Field label="Start date">
            <DateCell value={mission.startDate} label="Start date" max={mission.dueDate} onChange={(startDate) => update({ startDate })} />
          </Field>
          <Field label="Due date">
            <DateCell value={mission.dueDate} label="Due date" min={mission.startDate} onChange={(dueDate) => update({ dueDate })} />
          </Field>
          <Field label="Completion date"><SystemDate value={mission.completedDate} label="Completion date" /></Field>
          <Field label="PO number">
            <EditableTextCell value={mission.poNumber} label="PO number" placeholder="None" onSave={(poNumber) => update({ poNumber })} />
          </Field>
          <Field label="Photos">{photos} uploaded</Field>
        </dl>

        <Separator />

        <section className="px-5 py-6" aria-labelledby="mission-description-title">
          <h3 id="mission-description-title" className="m-0 text-sm font-semibold text-foreground">Mission description</h3>
          <p className="m-0 pt-3 text-sm text-foreground">{missionDescription(mission.id)}</p>
        </section>

        <Separator />

        <section className="px-5 py-6" aria-labelledby="mission-tasks-title">
          <div className="flex items-center justify-between">
            <h3 id="mission-tasks-title" className="m-0 text-sm font-semibold text-foreground">Tasks</h3>
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
              {done} of {tasks.length} done
              <ProgressRing done={done} total={tasks.length} />
            </span>
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 pt-3">
            {tasks.map((t) => <TaskCard key={t.id} t={t} photos={photosOf(t)} onOpen={() => onOpenTask(t.id)} onHoverPoint={onHoverPoint} />)}
          </ul>
        </section>
      </div>
    </>
  );
}

function TaskView({ mission, task, photos, onPhotosChange, onBack, onOpenTask, titleRef }: {
  mission: Mission;
  task: Task;
  photos: PhotoReview[];
  onPhotosChange: (photos: PhotoReview[]) => void;
  onBack: () => void;
  onOpenTask: (taskId: string) => void;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const siblings = tasksOf(mission.id);
  const i = siblings.findIndex((t) => t.id === task.id);
  const prev = siblings[i - 1], next = siblings[i + 1];
  const status = reviewedStatus(task, photos);
  return (
    <>
      <SheetHeader className="gap-3 border-b border-border !px-5 !py-4">
        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" className="!h-7 -ml-2 !px-2 !text-muted-foreground" onClick={onBack}>
            <Icons.ChevronLeft />
            <span className="max-w-[260px] truncate">Back to {mission.name}</span>
          </Button>
          <CloseButton label="Close task" />
        </div>
        <SheetTitle ref={titleRef} tabIndex={-1} className="text-base leading-6 font-semibold text-foreground outline-none">{task.name}</SheetTitle>
        <SheetDescription asChild>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Icons.MapPin className="size-3.5" />{task.point ?? "No location"}</span>
            <StatusTag status={status} />
            {task.overdue && <Badge variant="destructive" type="subtle">Overdue</Badge>}
          </div>
        </SheetDescription>
        {task.point && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={showOnMap}><Icons.Map />Show on map</Button>
          </div>
        )}
      </SheetHeader>

      <div data-panel-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <dl className="m-0 grid grid-cols-[96px_1fr] items-baseline gap-x-3 gap-y-3 px-5 py-4 text-sm">
          <dt className="text-muted-foreground">Mission</dt>
          <dd className="m-0 text-foreground">{mission.name}</dd>
          <dt className="text-muted-foreground">Location</dt>
          <dd className="m-0 text-foreground">
            {task.point ?? "No location"}
            {mission.fieldId && <span className="block text-xs text-muted-foreground">in {mission.fieldId}</span>}
          </dd>
          <dt className="text-muted-foreground">Status</dt>
          <dd className="m-0 text-foreground">
            <StatusTag status={status} />
            {task.detail && status === task.status && <span className="ml-2 text-xs text-muted-foreground">{task.detail}</span>}
          </dd>
          <dt className="text-muted-foreground">Start date</dt>
          <dd className="m-0 tabular-nums text-foreground">{task.start}</dd>
          <dt className="text-muted-foreground">Due date</dt>
          <dd className={`m-0 tabular-nums ${task.overdue ? "font-medium text-destructive" : "text-foreground"}`}>
            {task.due}{task.overdue && <Badge variant="destructive" type="subtle" size="sm" className="ml-2">Overdue</Badge>}
          </dd>
          <dt className="text-muted-foreground">Completed</dt>
          <dd className="m-0 tabular-nums text-foreground">{task.completed ?? <span className="text-muted-foreground/60">Not yet</span>}</dd>
        </dl>

        <Separator />

        <TaskPhotos photos={photos} onChange={onPhotosChange} />
      </div>

      {/* Step through the mission's tasks without going back. */}
      {siblings.length > 1 && (
        <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
          <Button variant="ghost" size="sm" className="!h-7 !px-2" disabled={!prev} onClick={() => prev && onOpenTask(prev.id)}>
            <Icons.ChevronLeft />Previous
          </Button>
          <span className="tabular-nums">Task {i + 1} of {siblings.length}</span>
          <Button variant="ghost" size="sm" className="!h-7 !px-2" disabled={!next} onClick={() => next && onOpenTask(next.id)}>
            Next<Icons.ChevronRight />
          </Button>
        </div>
      )}
    </>
  );
}

/**
 * Scrolling over the panel never scrolls the page behind it. The panel's body scrolls on its own;
 * at its top or bottom (or over the header and footer, which don't scroll) the wheel stops there
 * instead of passing to the page. Touch is covered by overscroll-contain on the scroll area.
 * The page itself stays scrollable with the pointer outside the panel, since the panel is non-modal.
 */
export function useScrollContainment() {
  // A callback ref: the panel mounts in a portal after its open animation starts, so attach when it appears.
  const cleanup = useRef<(() => void) | null>(null);
  return useCallback((el: HTMLDivElement | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const scroller = (e.target as HTMLElement).closest<HTMLElement>("[data-panel-scroll]");
      if (scroller && el.contains(scroller)) {
        const { scrollTop, scrollHeight, clientHeight } = scroller;
        const canScroll = e.deltaY < 0 ? scrollTop > 0 : scrollTop + clientHeight < scrollHeight - 1;
        if (canScroll) return; // let the panel scroll
      }
      e.preventDefault(); // nothing left to scroll here: don't hand it to the page
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    cleanup.current = () => el.removeEventListener("wheel", onWheel);
  }, []);
}

export function MissionDrawer({ mission, taskId, onOpenTask, onBack, onClose, onUpdate, onHoverPoint }: {
  mission: Mission | null;
  /** The task open in place of the mission, if any. */
  taskId: string | null;
  onOpenTask: (taskId: string) => void;
  onBack: () => void;
  onClose: () => void;
  onUpdate: (id: string, patch: MissionPatch) => void;
  onHoverPoint: (point: string | null) => void;
}) {
  const task = mission && taskId ? tasksOf(mission.id).find((t) => t.id === taskId) ?? null : null;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const containRef = useScrollContainment();
  // Photo review decisions, per task, for this visit (the API would save them).
  const [reviews, setReviews] = useState<Record<string, PhotoReview[]>>({});
  const photosOf: PhotosOf = (t) => reviews[t.id] ?? initialPhotos(t);

  // Moving between the mission and a task: put focus on the new panel's title, so keyboard and
  // screen-reader users land at the top of what just replaced the old panel.
  useEffect(() => {
    if (mission) titleRef.current?.focus({ preventScroll: true });
  }, [mission?.id, taskId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet open={!!mission} onOpenChange={(o: boolean) => !o && onClose()} modal={false}>
      <SheetContent
        side="right"
        onInteractOutside={(e: Event) => e.preventDefault()} // clicks on the page and map don't close it
        // Start on the title, not the close button, so opening a mission doesn't light up the ✕.
        onOpenAutoFocus={(e: Event) => { e.preventDefault(); titleRef.current?.focus({ preventScroll: true }); }}
        // In a task, Esc goes back to the mission first; from the mission it closes the panel.
        onEscapeKeyDown={(e: KeyboardEvent) => { if (task) { e.preventDefault(); onBack(); } }}
        className="!top-11 !h-[calc(100vh-2.75rem)] !w-[440px] !max-w-full gap-0 border-l border-sidebar-border bg-background p-0 shadow-lg [&>button:last-child]:hidden"
      >
        <div ref={containRef} className="flex min-h-0 flex-1 flex-col">
        {mission && task && (
          <TaskView
            key={task.id} mission={mission} task={task}
            photos={photosOf(task)} onPhotosChange={(p) => setReviews((r) => ({ ...r, [task.id]: p }))}
            onBack={onBack} onOpenTask={onOpenTask} titleRef={titleRef} />
        )}
        {mission && !task && (
          <MissionView mission={mission} photosOf={photosOf} onUpdate={onUpdate} onOpenTask={onOpenTask} onHoverPoint={onHoverPoint} titleRef={titleRef} />
        )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
