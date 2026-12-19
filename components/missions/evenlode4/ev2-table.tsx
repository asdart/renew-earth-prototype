"use client";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Button, Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuTrigger, Icons, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Tooltip, TooltipContent,
  TooltipTrigger,
} from "@/components/ui/renew-earth";
import { Images } from "../lucide-extra";
import { SystemDate } from "../table-cells";
import { EV_STATUS } from "./status";
import { daysLabel, daysOverdue, fieldName, isOverdue, tasksDone, type EvMission } from "./data";
import { HeaderFilter, type V2Filters } from "./ev2-filters";
import { EvStatusTag } from "./status";

/*
 * v2 table, in the PRD order: mission name, tasks completed, owner, field, status, PO number, categorisation,
 * publish date, due date, completed date, actions. No Metric, Start date or task donut (missions have 1–2 tasks).
 * Built to fit a 1440px screen without sideways scrolling: Publish and Completed dates appear from 1536px
 * (they're in the side panel too). If it does overflow, an edge fade shows there's more.
 * Row actions are visible: one contextual button (Publish / Review photos / View) plus a menu with a caret.
 */

const th = "h-10 px-4 text-sm font-medium text-foreground whitespace-nowrap";
const td = "h-[52px] px-4 py-2 text-sm whitespace-nowrap text-muted-foreground bg-[var(--row-bg)]";
const row =
  "group cursor-pointer [--row-bg:var(--background)] hover:not-data-[state=selected]:[--row-bg:color-mix(in_srgb,var(--muted)_50%,var(--background))] data-[state=selected]:[--row-bg:var(--brand-100)] data-[highlight=true]:not-data-[state=selected]:[--row-bg:color-mix(in_srgb,var(--muted)_50%,var(--background))] data-[focus=true]:[--row-bg:var(--brand-100)] data-[focus=true]:[&>td:first-child]:shadow-[inset_3px_0_0_var(--primary)]";
// Pinned on desktop; on phones nothing is pinned, so the whole row can scroll sideways.
const pinnedHead = "sticky z-[1] bg-background max-md:!static";
const pinnedCell = "sticky z-[1] max-md:!static";
const pinEdge = "transition-shadow motion-reduce:transition-none group-data-[scrolled=true]/table:shadow-[inset_-1px_0_0_var(--border)]";
const pinEdgeEnd = "transition-shadow motion-reduce:transition-none group-data-[at-end=false]/table:shadow-[inset_1px_0_0_var(--border)]";
const INTERACTIVE = "button, a, input, [role=checkbox], [role=menuitem]";
const empty = <span className="text-muted-foreground/60">—</span>;

export interface RowActions {
  /** Kept for other callers; the v2 table no longer opens a mission panel. */
  onOpen: (id: string) => void;
  onOpenTask: (missionId: string, taskId: string) => void;
  onReview: (id: string) => void;
  onPublish: (id: string) => void;
  onCancel: (id: string) => void;
  onDelete: (id: string) => void;
  /** Drafts: reopen the create form, filled in, to complete them. */
  onEdit: (id: string) => void;
}

const hasPhotosToReview = (m: EvMission) => m.tasks.some((t) => t.kind === "photos" && t.photos > 0);
/** Uploaded photos waiting for a decision: the "photos uploaded" notification on the row. */
/** "Action needed" marker from the existing platform UI: an orange circle with "!". */
function ActionNeeded({ show, className = "" }: { show: boolean; className?: string }) {
  return (
    <span aria-hidden data-show={show} className={`t-dot-fade inline-flex size-4 items-center justify-center rounded-full bg-[#f97316] text-[11px] leading-none font-bold text-white ${className}`}>!</span>
  );
}
const needsReview = (m: EvMission) => m.tasks.some((t) => t.kind === "photos" && t.status === "photosUploaded");
const canCancel = (m: EvMission) => m.status !== "draft" && m.status !== "completed" && m.status !== "cancelled";

export function RowActionsCell({ m, actions }: { m: EvMission; actions: RowActions }) {
  // Every action lives in the ⋯ menu, the main one first. A small dot on the button flags rows that need
  // the admin (a draft to publish, photos to review), so those actions aren't hidden away unnoticed.
  const hasItems = m.status === "draft" || hasPhotosToReview(m) || canCancel(m);
  if (!hasItems) return null;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon" variant="outline" className="relative !size-8 !overflow-visible !p-0"
          aria-label={`Actions for ${m.name}${m.status === "draft" ? " (draft to publish)" : m.status === "photosUploaded" ? " (photos to review)" : ""}`}
        >
          <Icons.MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {m.status === "draft" && <DropdownMenuItem onSelect={() => actions.onPublish(m.id)}><Icons.Upload />Publish</DropdownMenuItem>}
        {m.status === "draft" && <DropdownMenuItem onSelect={() => actions.onEdit(m.id)}><Icons.SquarePen />Edit draft</DropdownMenuItem>}
        {canCancel(m) && <DropdownMenuItem onSelect={() => actions.onEdit(m.id)}><Icons.SquarePen />Edit mission</DropdownMenuItem>}
        {hasPhotosToReview(m) && <DropdownMenuItem onSelect={() => actions.onReview(m.id)}><Images />{m.status === "photosUploaded" ? "Review photos" : "View photos"}</DropdownMenuItem>}
        {(m.status === "draft" || canCancel(m)) && <DropdownMenuSeparator />}
        {canCancel(m) && <DropdownMenuItem variant="destructive" onSelect={() => actions.onCancel(m.id)}><Icons.X />Cancel mission</DropdownMenuItem>}
        {m.status === "draft" && <DropdownMenuItem variant="destructive" onSelect={() => actions.onDelete(m.id)}><Icons.Trash2 />Delete draft</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Ev2Table({
  rows, all, selected, onSelectedChange, openMissionId, onHoverMission, actions, onBulkPublish,
  query, onQueryChange, filters, onFiltersChange, headerFilters, toolbarFilters, onReset, highlightId = null, areaNote, focusRequest,
}: {
  rows: EvMission[];
  /** Every mission, for the header filters' option lists and counts. */
  all: EvMission[];
  selected: Set<string>;
  onSelectedChange: (s: Set<string>) => void;
  openMissionId: string | null;
  onHoverMission: (id: string | null) => void;
  actions: RowActions;
  onBulkPublish: (ids: string[]) => void;
  query: string;
  onQueryChange: (q: string) => void;
  filters: V2Filters;
  onFiltersChange: (f: V2Filters) => void;
  /** The "filters in the column headers" option. */
  headerFilters: boolean;
  /** Filter chips shown left of the search box (the "above table" placement). */
  toolbarFilters?: React.ReactNode;
  /** Shown after the search when filters or search differ from the default: clears both. */
  onReset?: () => void;
  /** A mission hovered on the map: its row is highlighted. */
  highlightId?: string | null;
  /** Shown after the count, e.g. "in map area". */
  areaNote?: string;
  /** A mission picked on the map: its tasks open and its row scrolls into view. */
  focusRequest?: { id: string; n: number } | null;
}) {
  const [scrolled, setScrolled] = useState(false);
  // Task rows stay mounted while they animate: `mounted` has them in the DOM, `expanded` drives the open state.
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [mounted, setMounted] = useState<Set<string>>(new Set());
  const edit = (set: React.Dispatch<React.SetStateAction<Set<string>>>, id: string, add: boolean) =>
    set((cur) => { const n = new Set(cur); if (add) n.add(id); else n.delete(id); return n; });
  // One mission open at a time: opening one closes the one that was open (both animate).
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  const collapse = (id: string) => {
    edit(setExpanded, id, false);
    window.setTimeout(() => setMounted((m) => {
      if (!m.has(id) || expandedRef.current.has(id)) return m; // reopened meanwhile
      const n = new Set(m); n.delete(id); return n;
    }), 260);
  };
  const expand = (id: string) => {
    for (const other of expanded) if (other !== id) collapse(other);
    edit(setMounted, id, true);
    // Next frame: the rows are in the DOM closed, so the open state can transition.
    requestAnimationFrame(() => requestAnimationFrame(() => setExpanded(new Set([id]))));
  };
  // A mission picked on the map: open its tasks and bring its row into view.
  useEffect(() => {
    if (!focusRequest) return;
    const { id } = focusRequest;
    if (!expanded.has(id)) expand(id);
    requestAnimationFrame(() => document.querySelector(`[data-mission-id="${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest]);
  const toggleExpanded = (id: string) => (expanded.has(id) ? collapse(id) : expand(id));
  const [atEnd, setAtEnd] = useState(true);
  const wrapperRef = useRef<HTMLDivElement>(null);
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
  /*
   * Filtering animates (transitions.dev): rows that drop out fade and blur away (accordion timing), then the
   * table's height tweens to its new size (card resize) instead of jumping; rows that come back fade in.
   */
  type Phase = "in" | "enter" | "leave";
  const [display, setDisplay] = useState<{ m: EvMission; phase: Phase }[]>(() => rows.map((m) => ({ m, phase: "in" })));
  const displayRef = useRef(display);
  displayRef.current = display;
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map(rows.map((m) => [m.id, m]));
    const prev = new Map(displayRef.current.map((d) => [d.m.id, d]));
    if (reduce) { setDisplay(rows.map((m) => ({ m, phase: "in" }))); return; }
    // Keep the table's order; missions deleted outright just go.
    const list = all.filter((m) => next.has(m.id) || (prev.has(m.id) && prev.get(m.id)!.phase !== "leave")).map((m) => {
      const was = prev.get(m.id);
      const phase: Phase = !next.has(m.id) ? "leave" : was && was.phase !== "leave" ? "in" : "enter";
      return { m: next.get(m.id) ?? was!.m, phase };
    });
    setDisplay(list);
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setDisplay((d) => d.map((x) => (x.phase === "enter" ? { ...x, phase: "in" } : x)))));
    const t = window.setTimeout(() => setDisplay((d) => d.filter((x) => x.phase !== "leave")), 250);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);
  // Height tween: remember the settled height, and when rows are added or removed animate from it to the new one.
  /*
   * While searching, the section keeps the height it had when the search started, so fewer results leave
   * empty space below instead of shortening the page (which would make the browser jump the scroll up).
   * Released once the search is cleared.
   */
  const sectionRef = useRef<HTMLElement>(null);
  const [holdH, setHoldH] = useState(0);
  const search = (q: string) => {
    if (q && sectionRef.current) setHoldH((h) => Math.max(h, sectionRef.current!.offsetHeight));
    onQueryChange(q);
  };
  useEffect(() => { if (!query) setHoldH(0); }, [query]);
  const settledH = useRef<number | null>(null);
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { if (!el.style.height) settledH.current = el.offsetHeight; });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const rowCount = display.length;
  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const from = settledH.current;
    el.style.transition = "";
    el.style.height = "";
    const to = el.offsetHeight;
    settledH.current = to;
    if (from == null || Math.abs(from - to) < 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.style.height = `${from}px`;
    void el.offsetHeight; // commit the start height before transitioning
    el.style.transition = "height var(--resize-dur) var(--resize-ease)";
    el.style.height = `${to}px`;
    const t = window.setTimeout(() => { el.style.height = ""; el.style.transition = ""; }, 320);
    return () => window.clearTimeout(t);
  }, [rowCount]);

  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someChecked = rows.some((r) => selected.has(r.id));
  const toggle = (id: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id); else next.delete(id);
    onSelectedChange(next);
  };
  const HF = (group: "statuses" | "fields" | "owners" | "categories") =>
    headerFilters ? <HeaderFilter group={group} all={all} value={filters} onChange={onFiltersChange} query={query} /> : null;
  const head = (label: string, group?: "statuses" | "fields" | "owners" | "categories") => (
    <span className="inline-flex items-center gap-1">{label}{group && HF(group)}</span>
  );

  return (
    <section ref={sectionRef} aria-labelledby="missions-title" className="flex flex-col gap-4" style={holdH ? { minHeight: holdH } : undefined}>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h2 id="missions-title" className="m-0 flex items-center gap-2 text-sm font-medium text-accent-foreground">
            Missions
            {areaNote && <span className="font-normal text-muted-foreground">{areaNote}</span>}
          </h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {/* Reset is always there, left of the filters, and greyed out until there's something to reset: nothing ever moves. */}
          <Button
            variant="ghost" size="sm" onClick={onReset} disabled={!onReset}
            title={onReset ? "Clear the filters and search" : "Nothing to reset"}
            className="!h-8 !px-2.5 text-primary hover:text-primary disabled:!text-muted-foreground disabled:!opacity-60"
          >
            <Icons.X />Reset
          </Button>
          {toolbarFilters}
          <div className="relative w-[260px]">
            <Icons.Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search" placeholder="Search name, field or PO number" aria-label="Search missions" value={query}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => search(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Escape" && query) onQueryChange(""); }}
              // The browser's own clear button only shows on hover/focus: hide it and use ours, which stays while there's text.
              className="!h-8 !rounded-full !pr-8 !pl-8 text-sm [&::-webkit-search-cancel-button]:appearance-none"
            />
            <button
              type="button" aria-label="Clear search" tabIndex={query ? 0 : -1} aria-hidden={!query} onClick={() => onQueryChange("")}
              data-show={!!query}
              className="t-clear-x absolute top-1/2 right-1.5 inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-background-muted hover:text-foreground focus-visible:outline-3 focus-visible:outline-ring/50"
            >
              <Icons.X className="size-4" />
            </button>
          </div>
        </div>
      </div>
      <div
        ref={wrapperRef} data-scrolled={scrolled} data-at-end={atEnd}
        onScrollCapture={(e) => measure(e.target as HTMLElement)}
        className="group/table relative isolate overflow-hidden rounded-md border border-border bg-background [&_table]:bg-background"
      >
        <Table className="w-full min-w-[1712px] table-fixed">
          <TableHeader>
            <TableRow className="bg-background">
              <TableHead className={`${th} ${pinnedHead} left-0 w-9 min-w-9 max-w-9 !pr-0`}>
                <Checkbox
                  aria-label="Select all missions"
                  checked={allChecked ? true : someChecked ? "indeterminate" : false}
                  onCheckedChange={(v: boolean | "indeterminate") => onSelectedChange(v === true ? new Set(rows.map((r) => r.id)) : new Set())}
                />
              </TableHead>
              {/* PRD columns plus Start date, all visible; px widths that stretch with the screen, and scroll sideways when narrow. */}
              <TableHead className={`${th} ${pinnedHead} ${pinEdge} left-9 !pl-[48px] w-[284px]`}>Name</TableHead>
              <TableHead className={`${th} w-[64px]`}>Tasks</TableHead>
              <TableHead className={`${th} w-[124px]`}>{head("Owner", "owners")}</TableHead>
              <TableHead className={`${th} w-[128px]`}>{head("Field", "fields")}</TableHead>
              <TableHead className={`${th} w-[192px]`}>{head("Status", "statuses")}</TableHead>
              <TableHead className={`${th} w-[132px]`}>PO Number</TableHead>
              <TableHead className={`${th} w-[148px]`}>{head("Category", "categories")}</TableHead>
              <TableHead className={`${th} w-[136px]`}>Published</TableHead>
              <TableHead className={`${th} w-[136px]`}>Start Date</TableHead>
              <TableHead className={`${th} w-[140px]`}>Due Date</TableHead>
              <TableHead className={`${th} w-[136px]`}>Completed</TableHead>
              <TableHead className={`${th} ${pinnedHead} ${pinEdgeEnd} right-0 w-14 min-w-14`}><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {display.length === 0 ? (
              <TableRow className="t-row-fade-in bg-background">
                <TableCell colSpan={13} className="h-72 text-center text-muted-foreground">No missions match these filters.</TableCell>
              </TableRow>
            ) : display.map(({ m, phase }) => {
              const done = tasksDone(m);
              const overdue = isOverdue(m);
              const days = daysOverdue(m);
              const isOpen = expanded.has(m.id);
              const showTasks = mounted.has(m.id) || isOpen;
              return (
                <Fragment key={m.id}>
                <TableRow
                  data-phase={phase} inert={phase === "leave"}
                  data-mission-id={m.id}
                  data-state={selected.has(m.id) || openMissionId === m.id ? "selected" : undefined}
                  data-highlight={highlightId === m.id ? "true" : undefined}
                  // Picked on the map: stays highlighted while its tasks are open.
                  data-focus={focusRequest?.id === m.id && isOpen ? "true" : undefined}
                  aria-current={openMissionId === m.id ? "true" : undefined}
                  className={`t-row ${row}`}
                  onMouseEnter={() => onHoverMission(m.id)} onMouseLeave={() => onHoverMission(null)}
                  onClick={(e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest(INTERACTIVE)) toggleExpanded(m.id); }}
                >
                  <TableCell className={`${td} ${pinnedCell} left-0 w-9 min-w-9 max-w-9 !pr-0`}>
                    <Checkbox aria-label={`Select ${m.name}`} checked={selected.has(m.id)} onCheckedChange={(v: boolean | "indeterminate") => toggle(m.id, v === true)} />
                  </TableCell>
                  <TableCell className={`${td} ${pinnedCell} ${pinEdge} left-9 !pl-1 font-medium !text-foreground`}>
                    <div className="flex items-center gap-1">
                      <button
                        type="button" aria-expanded={isOpen} aria-label={`${isOpen ? "Hide" : "Show"} tasks of ${m.name}`}
                        onClick={() => toggleExpanded(m.id)}
                        className="-ml-1 inline-flex size-6 flex-none cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50"
                      >
                        <span className="t-acc flex size-4 items-center justify-center" data-open={isOpen}><span className="t-acc-chevron"><Icons.ChevronDown className="size-4" /></span></span>
                      </button>
                      {/* Photos to review: a violet dot in a fixed slot before the name, so every name lines up. It fades out once reviewed. */}
                      <span className="flex w-4 flex-none items-center justify-center" title={needsReview(m) ? "Action needed: photos to review" : undefined}>
                        <ActionNeeded show={needsReview(m)} />
                        {needsReview(m) && <span className="sr-only">Action needed, photos to review: </span>}
                      </span>
                      <button
                        type="button" onClick={() => toggleExpanded(m.id)} title={m.name} aria-expanded={isOpen}
                        className="block min-w-0 cursor-pointer truncate text-left font-medium focus-visible:rounded focus-visible:outline-3 focus-visible:outline-ring/50"
                      >
                        {m.name}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className={`${td} tabular-nums`}>
                    <span aria-label={`${done} of ${m.tasks.length} tasks completed`}>{done}/{m.tasks.length}</span>
                  </TableCell>
                  <TableCell className={td}>
                    <span className={`block truncate ${m.owner ? "text-foreground" : ""}`}>{m.owner ?? "Unassigned"}</span>
                  </TableCell>
                  <TableCell className={`${td} !text-foreground`}><span className="block truncate" title={fieldName(m.field)}>{fieldName(m.field)}</span></TableCell>
                  <TableCell className={td}><EvStatusTag status={m.status} /></TableCell>
                  <TableCell className={`${td} tabular-nums !text-foreground`}>{m.poNumber ? <span className="block truncate" title={m.poNumber}>{m.poNumber}</span> : empty}</TableCell>
                  <TableCell className={`${td} !text-foreground`}>{m.category ? <span className="block truncate" title={m.category}>{m.category}</span> : empty}</TableCell>
                  <TableCell className={td}><SystemDate value={m.publishDate} label="Publish date" /></TableCell>
                  <TableCell className={td}><SystemDate value={m.startDate} label="Start date" /></TableCell>
                  <TableCell className={td}>
                    {overdue ? (
                      <span className="inline-flex items-center gap-2 font-medium text-destructive">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button" aria-label={`Due ${m.dueDate}, ${daysLabel(days)} overdue`}
                              className="inline-flex cursor-help rounded-full focus-visible:outline-3 focus-visible:outline-ring/50"
                            >
                              <Icons.Info className="size-3.5" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>{daysLabel(days)} overdue</TooltipContent>
                        </Tooltip>
                        <span className="tabular-nums">{m.dueDate}</span>
                      </span>
                    ) : <SystemDate value={m.dueDate} label="Due date" />}
                  </TableCell>
                  <TableCell className={td}><SystemDate value={m.completedDate} label="Completed date" /></TableCell>
                  <TableCell className={`${td} ${pinnedCell} ${pinEdgeEnd} right-0 w-14 min-w-14 text-center`}>
                    <RowActionsCell m={m} actions={actions} />
                  </TableCell>
                </TableRow>
                {showTasks && m.tasks.map((t) => {
                  // "View photos" only once photos are uploaded (not while they wait to upload); one style throughout.
                  const hasPhotos = t.kind === "photos" && t.photos > 0 && (t.status === "photosUploaded" || t.status === "completed");
                  const review = t.status === "photosUploaded";
                  const sub = `${td} !h-auto !p-0 bg-[color-mix(in_srgb,var(--muted)_40%,var(--background))] ${hasPhotos ? "group-hover:!bg-[color-mix(in_srgb,var(--muted)_80%,var(--background))]" : ""}`;
                  // Each cell's content sits in an accordion panel (grid 0fr → 1fr), so the row grows and shrinks smoothly.
                  const cell = (node?: React.ReactNode, cls = "") => <div className="t-acc-panel"><div className="t-acc-panel-inner"><div className={`flex h-11 items-center px-4 ${cls}`}>{node}</div></div></div>;
                  return (
                    <TableRow
                      key={t.id} data-task-id={t.id} data-open={isOpen} data-phase={phase}
                      // The whole row opens the task's photos (review or view) once there are photos to look at.
                      onClick={hasPhotos ? (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest(INTERACTIVE)) actions.onOpenTask(m.id, t.id); } : undefined}
                      title={hasPhotos ? (review ? "Review photos" : "View photos") : undefined}
                      className={`t-row t-acc group [--row-bg:var(--background)] ${hasPhotos ? "cursor-pointer" : ""} ${isOpen ? "" : "border-b-0"}`}
                    >
                      <TableCell className={`${sub} ${pinnedCell} left-0 w-9 min-w-9 max-w-9`}>{cell()}</TableCell>
                      {/* Only the Name column is pinned (and its divider sits where the mission's does); Tasks, Owner, Field stay empty. */}
                      <TableCell className={`${sub} ${pinnedCell} ${pinEdge} left-9 !text-foreground`}>
                        {cell(
                          <span title={t.name} className="relative flex max-w-full items-center gap-2 pl-[32px]">
                            {/* Violet dot (same size and slot as the mission's): this task's photos wait for review; fades out once decided. */}
                            <span className="absolute top-1/2 left-[12px] flex -translate-y-1/2"><ActionNeeded show={review} /></span>
                            {review && <span className="sr-only">Action needed, photos to review: </span>}
                            <Icons.Camera className="size-3.5 flex-none text-muted-foreground" />
                            <span className="truncate">{t.name}</span>
                            {t.photos > 0 && <span className="flex-none text-muted-foreground">· {t.photos} {t.photos === 1 ? "photo" : "photos"}</span>}
                          </span>,
                        )}
                      </TableCell>
                      <TableCell className={sub}>{cell()}</TableCell>
                      <TableCell className={sub}>{cell()}</TableCell>
                      <TableCell className={sub}>{cell()}</TableCell>
                      <TableCell className={sub}>{cell(<EvStatusTag status={t.status} />)}</TableCell>
                      {/* PO, Category, Published, Start: mission-level only. */}
                      <TableCell className={sub}>{cell()}</TableCell>
                      <TableCell className={sub}>{cell()}</TableCell>
                      <TableCell className={sub}>{cell()}</TableCell>
                      <TableCell className={sub}>{cell()}</TableCell>
                      <TableCell className={sub}>{cell(<SystemDate value={t.due || null} label="Task due date" />)}</TableCell>
                      <TableCell className={sub}>{cell(<SystemDate value={t.completed} label="Task completed date" />)}</TableCell>
                      <TableCell className={`${sub} ${pinnedCell} ${pinEdgeEnd} right-0 w-14 min-w-14`}>
                        {cell(hasPhotos ? (
                          // Only the photo view opens a panel. Icon button, to fit the narrow actions column.
                          <Button
                            size="icon" variant="outline" onClick={() => actions.onOpenTask(m.id, t.id)}
                            aria-label={`${review ? "Review" : "View"} photos: ${t.name}`} title={review ? "Review photos" : "View photos"}
                            className="!size-8 !rounded-full !p-0"
                          >
                            <Images className="size-4" />
                          </Button>
                        ) : null, "justify-center")}
                      </TableCell>
                    </TableRow>
                  );
                })}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
        {/* There's more to the right: a fade (only while it overflows and isn't scrolled to the end). */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-14 z-[2] w-10 bg-gradient-to-l from-background to-transparent opacity-0 transition-opacity group-data-[at-end=false]/table:opacity-100 motion-reduce:transition-none"
        />
      </div>
    </section>
  );
}
