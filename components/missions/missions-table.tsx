"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  Badge, Button, Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuTrigger, Icons, Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "./asset-icon";
import type { Metric, Mission } from "./data";
import { EditableTextCell } from "./editable-text-cell";
import { CategoryCell, DateCell, MiddleTruncate, OwnerCell, SystemDate } from "./table-cells";
import { StatusTag } from "./status-tag";
import { Feather, Images, UserRound } from "./lucide-extra";
import { tasksOf, type Task } from "./tasks";

const th = "h-10 px-2 text-sm font-medium text-foreground whitespace-nowrap";
// Every body cell paints the row's fill itself (--row-bg, set on the row), so pinned and
// scrolling cells always show exactly the same colour: white, hover, or selected (brand-100).
const td = "h-[52px] p-2 text-sm whitespace-nowrap text-muted-foreground bg-[var(--row-bg)]";
const row =
  "group [--row-bg:var(--background)] hover:not-data-[state=selected]:[--row-bg:color-mix(in_srgb,var(--muted)_50%,var(--background))] data-[state=selected]:[--row-bg:var(--brand-100)]";

// The checkbox and Name stay pinned while the wide table scrolls sideways.
const pinnedHead = "sticky z-[1] bg-background";
const pinnedCell = "sticky z-[1]";
// Name's right edge only appears once the table has scrolled under it.
const pinEdge = "transition-shadow motion-reduce:transition-none group-data-[scrolled=true]/table:shadow-[inset_-1px_0_0_var(--border)]";
// The actions column is pinned right; its left edge shows while columns are hidden behind it.
const pinEdgeEnd = "transition-shadow motion-reduce:transition-none group-data-[at-end=false]/table:shadow-[inset_1px_0_0_var(--border)]";


export const METRIC_ICON: Record<Metric, React.ReactNode> = {
  Habitat: <AssetIcon name="icon-mountain.svg" size={12} />,
  Plants: <Icons.Leaf className="size-3" />,
  Birds: <Feather className="size-3" />,
  Invertebrates: <Icons.Bug className="size-3" />,
  Iconic: <Icons.Camera className="size-3" />,
};

/** Tasks done out of total, as a ring (replaces the static progress image from the design). */
export function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 6;
  const c = 2 * Math.PI * r;
  const frac = total ? done / total : 0;
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden className="-rotate-90">
      <circle cx={8} cy={8} r={r} fill="none" stroke="var(--muted)" strokeWidth={2.5} />
      {frac > 0 && (
        <circle
          cx={8} cy={8} r={r} fill="none" stroke="var(--primary)" strokeWidth={2.5} strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`}
        />
      )}
    </svg>
  );
}

/** "New design + mission tasks": each mission's tasks open in a dropdown under its row. */
export interface TaskView {
  expanded: Set<string>;
  onToggle: (missionId: string) => void;
  onExpandAll: (expand: boolean) => void;
  onHoverPoint: (point: string | null) => void;
}

/** Clicks on these (or inside them) are the control's own, not "open the mission". */
const INTERACTIVE = "button, a, input, textarea, [role=checkbox], [role=menuitem], [role=menuitemradio], [role=menuitemcheckbox], [data-slot=popover-content]";

// Task rows: shorter, on a faint tint, so they read as part of the mission above.
const taskRow =
  "group [--row-bg:color-mix(in_srgb,var(--muted)_40%,var(--background))] hover:[--row-bg:var(--muted)]";
const taskTd = "h-10 px-2 py-1 text-[13px] whitespace-nowrap text-muted-foreground bg-[var(--row-bg)]";
const TASKS_SHOWN = 3;

function TaskRow({ t, onHoverPoint }: { t: Task; onHoverPoint: (p: string | null) => void }) {
  const waiting = t.photos - t.approved;
  return (
    <TableRow className={taskRow} onMouseEnter={() => onHoverPoint(t.point)} onMouseLeave={() => onHoverPoint(null)}>
      <TableCell className={`${taskTd} ${pinnedCell} left-0 w-10 min-w-10 max-w-10`} />
      <TableCell className={`${taskTd} ${pinnedCell} ${pinEdge} left-10 !py-0`}>
        {/* Indented under the mission, with a guide line on the left. */}
        <span className="ml-3 flex h-10 items-center border-l-2 border-border pl-3 text-foreground">{t.name}</span>
      </TableCell>
      <TableCell className={`${taskTd} max-w-[140px]`}>
        {t.point
          ? <span className="flex min-w-0 items-center gap-1"><Icons.MapPin className="size-3.5 flex-none" /><MiddleTruncate text={t.point} /></span>
          : <span className="text-muted-foreground/60">No location</span>}
      </TableCell>
      <TableCell className={taskTd} />
      <TableCell className={taskTd} />
      <TableCell className={taskTd}>
        {t.photos > 0 ? (
          <span className="inline-flex items-center gap-1" title={`${t.photos} photos, ${t.approved} approved`}>
            <Images className="size-3.5" />{t.photos}
            {waiting > 0 && <span className="text-[#ea580c]">· {waiting} to review</span>}
          </span>
        ) : <span className="text-muted-foreground/60">No photos</span>}
      </TableCell>
      <TableCell className={taskTd} />
      <TableCell className={taskTd}>
        <span className="inline-flex items-center gap-1.5">
          <StatusTag status={t.status} />
          {t.overdue && <Badge variant="destructive" type="subtle" size="sm">Overdue</Badge>}
        </span>
        {t.detail && <span className="ml-1.5 text-xs">{t.detail}</span>}
      </TableCell>
      <TableCell className={taskTd} />
      <TableCell className={`${taskTd} tabular-nums`}>{t.start}</TableCell>
      <TableCell className={`${taskTd} tabular-nums ${t.overdue ? "font-medium !text-destructive" : ""}`}>{t.due}</TableCell>
      <TableCell className={`${taskTd} tabular-nums`}>{t.completed ?? <span className="text-muted-foreground/60">—</span>}</TableCell>
      <TableCell className={taskTd} />
      <TableCell className={`${taskTd} ${pinnedCell} ${pinEdgeEnd} right-0 w-11 min-w-11`}>
        {waiting > 0 && (
          <Button variant="ghost" size="icon" className="!size-7 !p-0" aria-label={`Review ${waiting} photos for ${t.name}`}>
            <Images />
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}

export type MissionPatch = Partial<Pick<Mission, "poNumber" | "category" | "owner" | "startDate" | "dueDate">>;

export function MissionsTable({ rows, selected, onSelectedChange, onUpdate, tasks, onOpenMission, openMissionId, readOnly = false }: {
  tasks?: TaskView;
  /** "New design + side panel": cells show values only; editing happens in the side panel. */
  readOnly?: boolean;
  /** "New design + side panel": clicking a mission's row opens its side panel. */
  onOpenMission?: (missionId: string) => void;
  /** The mission whose side panel is open, shown as the current row. */
  openMissionId?: string | null;
  rows: Mission[];
  selected: Set<string>;
  onSelectedChange: (selected: Set<string>) => void;
  onUpdate: (id: string, patch: MissionPatch) => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [atEnd, setAtEnd] = useState(true);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // The design-system Table scrolls inside its own container ([data-slot=table-container]).
  const measure = (el: HTMLElement) => {
    setScrolled(el.scrollLeft > 0);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
  };
  useEffect(() => {
    const el = wrapperRef.current?.querySelector<HTMLElement>("[data-slot=table-container]");
    if (!el) return;
    measure(el);
    const ro = new ResizeObserver(() => measure(el));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [showAll, setShowAll] = useState<Set<string>>(new Set());
  const allExpanded = !!tasks && rows.length > 0 && rows.every((r) => tasks.expanded.has(r.id));
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someChecked = rows.some((r) => selected.has(r.id));
  const toggle = (id: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(id); else next.delete(id);
    onSelectedChange(next);
  };

  return (
    <section aria-labelledby="missions-title" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 id="missions-title" className="m-0 flex items-center gap-2 pl-2 text-sm font-medium text-accent-foreground">
          <AssetIcon name="icon-goal.svg" />
          Missions
        </h2>
        {tasks && (
          <Button variant="ghost" size="sm" className="!h-7 !text-muted-foreground" onClick={() => tasks.onExpandAll(!allExpanded)}>
            <Icons.ChevronsUpDown />
            {allExpanded ? "Collapse all" : "Expand all"}
          </Button>
        )}
      </div>
      <div
        ref={wrapperRef}
        data-scrolled={scrolled}
        data-at-end={atEnd}
        // Scroll events don't bubble, so listen on capture.
        onScrollCapture={(e) => measure(e.target as HTMLElement)}
        className="group/table overflow-hidden rounded-md border border-border bg-background [&_table]:bg-background"
      >
        <Table className={tasks ? "min-w-[1860px]" : "min-w-[1800px]"}>
          <TableHeader>
            <TableRow className="bg-background">
              <TableHead className={`${th} ${pinnedHead} left-0 w-10 min-w-10 max-w-10 !pr-0`}>
                <Checkbox
                  aria-label="Select all missions"
                  checked={allChecked ? true : someChecked ? "indeterminate" : false}
                  onCheckedChange={(v: boolean | "indeterminate") =>
                    onSelectedChange(v === true ? new Set(rows.map((r) => r.id)) : new Set())}
                />
              </TableHead>
              {/* What and where */}
              <TableHead className={`${th} ${pinnedHead} ${pinEdge} left-10 ${tasks ? "w-[260px]" : "w-[202px]"}`}>Name</TableHead>
              <TableHead className={`${th} w-[140px] max-w-[140px]`}>Field ID</TableHead>
              <TableHead className={`${th} w-[140px]`}>Metric</TableHead>
              <TableHead className={`${th} w-[168px]`}>Category</TableHead>
              {/* Progress and who */}
              <TableHead className={`${th} w-[94px]`}>Tasks</TableHead>
              <TableHead className={`${th} w-[164px]`}>Owner</TableHead>
              <TableHead className={`${th} w-[200px]`}>Status</TableHead>
              {/* Timeline, in lifecycle order */}
              <TableHead className={`${th} w-[136px]`}>Publish Date</TableHead>
              <TableHead className={`${th} w-[136px]`}>Start Date</TableHead>
              <TableHead className={`${th} w-[136px]`}>Due Date</TableHead>
              <TableHead className={`${th} w-[148px]`}>Completed Date</TableHead>
              {/* Admin reference */}
              <TableHead className={`${th} w-[136px]`}>PO Number</TableHead>
              <TableHead className={`${th} ${pinnedHead} ${pinEdgeEnd} right-0 w-11 min-w-11`}><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="bg-background">
                <TableCell colSpan={14} className="h-24 text-center text-muted-foreground">
                  No missions match these filters.
                </TableCell>
              </TableRow>
            ) : rows.map((m) => {
              const open = !!tasks?.expanded.has(m.id);
              const list = tasks && open ? tasksOf(m.id) : [];
              const shown = showAll.has(m.id) ? list : list.slice(0, TASKS_SHOWN);
              return (
              <Fragment key={m.id}>
              <TableRow
                data-state={selected.has(m.id) || openMissionId === m.id ? "selected" : undefined}
                aria-current={openMissionId === m.id ? "true" : undefined}
                className={`${row} ${onOpenMission ? "cursor-pointer" : ""}`}
                onClick={onOpenMission ? (e: React.MouseEvent) => {
                  if (!(e.target as HTMLElement).closest(INTERACTIVE)) onOpenMission(m.id);
                } : undefined}
              >
                <TableCell className={`${td} ${pinnedCell} left-0 w-10 min-w-10 max-w-10 !pr-0`}>
                  <Checkbox
                    aria-label={`Select ${m.name}`}
                    checked={selected.has(m.id)}
                    onCheckedChange={(v: boolean | "indeterminate") => toggle(m.id, v === true)}
                  />
                </TableCell>
                <TableCell className={`${td} ${pinnedCell} ${pinEdge} left-10 font-medium !text-foreground`}>
                  {tasks ? (
                    <span className="flex items-center gap-1">
                      <Button
                        variant="ghost" size="icon" className="!size-6 flex-none !p-0" aria-expanded={open}
                        aria-label={`${open ? "Hide" : "Show"} tasks for ${m.name}`} onClick={() => tasks.onToggle(m.id)}
                      >
                        <Icons.ChevronRight className={`transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />
                      </Button>
                      <span className="truncate">{m.name}</span>
                    </span>
                  ) : onOpenMission ? (
                    // The whole row opens the panel; the name is the keyboard-reachable way to do it.
                    <button
                      type="button" onClick={() => onOpenMission(m.id)}
                      className="cursor-pointer truncate text-left font-medium focus-visible:rounded focus-visible:outline-3 focus-visible:outline-ring/50"
                    >
                      {m.name}
                    </button>
                  ) : m.name}
                </TableCell>
                <TableCell className={`${td} max-w-[140px] font-medium !text-foreground`}>
                  {/* Long IDs are cut in the middle, keeping the distinguishing end ("pl-3") visible. */}
                  {m.fieldId
                    ? <MiddleTruncate text={m.fieldId} />
                    : <span className="font-normal text-muted-foreground/60" aria-label="Site-wide, no field">—</span>}
                </TableCell>
                <TableCell className={td}>
                  <Badge variant="warning" type="subtle">
                    {METRIC_ICON[m.metric]}
                    {m.metric}
                  </Badge>
                </TableCell>
                <TableCell className={`${td} max-w-[168px] !text-foreground`}>
                  {readOnly
                    ? <span className="block truncate">{m.category || <span className="text-muted-foreground/60">—</span>}</span>
                    : <CategoryCell value={m.category} label={`Category for ${m.name}`} onChange={(v) => onUpdate(m.id, { category: v })} />}
                </TableCell>
                <TableCell className={td}>
                  <span className="inline-flex items-center gap-1.5" aria-label={`${m.tasksDone} of ${m.tasksTotal} tasks done`}>
                    <span className="w-8 text-center tabular-nums">{m.tasksDone}/{m.tasksTotal}</span>
                    <ProgressRing done={m.tasksDone} total={m.tasksTotal} />
                  </span>
                </TableCell>
                <TableCell className={td}>
                  {readOnly ? (
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      {m.owner ? <UserRound className="size-4 flex-none" /> : <Icons.UserPlus className="size-4 flex-none" />}
                      <span className={m.owner ? "text-foreground" : ""}>{m.owner ?? "Unassigned"}</span>
                    </span>
                  ) : <OwnerCell owner={m.owner} missionName={m.name} onChange={(owner) => onUpdate(m.id, { owner })} />}
                </TableCell>
                <TableCell className={td}>
                  <StatusTag status={m.status} />
                  {m.overdue && (
                    <Badge variant="destructive" type="subtle" size="sm" className="ml-1.5">Overdue</Badge>
                  )}
                </TableCell>
                <TableCell className={td}><SystemDate value={m.publishDate} label="Publish date" /></TableCell>
                <TableCell className={td}>
                  {readOnly ? <SystemDate value={m.startDate} label="Start date" />
                    : <DateCell value={m.startDate} label={`Start date of ${m.name}`} max={m.dueDate} onChange={(v) => onUpdate(m.id, { startDate: v })} />}
                </TableCell>
                <TableCell className={td}>
                  {readOnly ? <SystemDate value={m.dueDate} label="Due date" />
                    : <DateCell value={m.dueDate} label={`Due date of ${m.name}`} min={m.startDate} onChange={(v) => onUpdate(m.id, { dueDate: v })} />}
                </TableCell>
                <TableCell className={td}><SystemDate value={m.completedDate} label="Completed date" /></TableCell>
                <TableCell className={`${td} max-w-[136px] !text-foreground tabular-nums`}>
                  {readOnly
                    ? <span className="block truncate">{m.poNumber || <span className="text-muted-foreground/60">—</span>}</span>
                    : <EditableTextCell
                        value={m.poNumber} placeholder="Add PO" label={`PO number for ${m.name}`}
                        onSave={(v) => onUpdate(m.id, { poNumber: v })}
                      />}
                </TableCell>
                <TableCell className={`${td} ${pinnedCell} ${pinEdgeEnd} right-0 w-11 min-w-11`}>
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="!size-7 !p-0" aria-label={`Actions for ${m.name}`}>
                        <Icons.MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {onOpenMission && <DropdownMenuItem onSelect={() => onOpenMission(m.id)}><Icons.Eye />Open mission</DropdownMenuItem>}
                      {/* Read-only table: editing and assigning happen in the side panel. */}
                      {!readOnly && <DropdownMenuItem><Icons.SquarePen />Edit mission</DropdownMenuItem>}
                      {!readOnly && <DropdownMenuItem><Icons.UserPlus />Assign owner</DropdownMenuItem>}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive"><Icons.Trash2 />Delete mission</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
              {tasks && shown.map((t) => <TaskRow key={t.id} t={t} onHoverPoint={tasks.onHoverPoint} />)}
              {tasks && open && list.length > TASKS_SHOWN && (
                <TableRow className={taskRow}>
                  <TableCell className={`${taskTd} ${pinnedCell} left-0 w-10 min-w-10 max-w-10`} />
                  <TableCell className={`${taskTd} ${pinnedCell} ${pinEdge} left-10 !py-0`}>
                    <span className="ml-3 flex h-9 items-center border-l-2 border-border pl-1">
                      <Button variant="link" size="sm" className="!h-7 !px-2" onClick={() => setShowAll((s) => {
                        const n = new Set(s); if (n.has(m.id)) n.delete(m.id); else n.add(m.id); return n;
                      })}>
                        {showAll.has(m.id) ? "Show fewer" : `Show ${list.length - TASKS_SHOWN} more`}
                      </Button>
                    </span>
                  </TableCell>
                  <TableCell colSpan={11} className={taskTd} />
                  <TableCell className={`${taskTd} ${pinnedCell} ${pinEdgeEnd} right-0 w-11 min-w-11`} />
                </TableRow>
              )}
              </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
