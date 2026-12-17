"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  Button, Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuTrigger, Icons, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Tooltip, TooltipContent,
  TooltipTrigger,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "../asset-icon";
import { Images } from "../lucide-extra";
import { SystemDate } from "../table-cells";
import { OwnerAvatar } from "./owner-avatar";
import { EV_STATUS } from "./status";
import { daysLabel, daysOverdue, fieldName, isOverdue, tasksDone, type EvMission } from "./data";
import { HeaderFilter, type V2Filters } from "./ev2-filters";
import { EvStatusTag } from "./status";

/*
 * v2 table, per the PRD list: mission name, tasks completed, owner, field, status, PO number, categorisation,
 * publish date, due date, completed date, actions. No Metric, Start date or task donut (missions have 1–2 tasks).
 * Built to fit a 1440px screen without sideways scrolling: Publish and Completed dates appear from 1536px
 * (they're in the side panel too). If it does overflow, an edge fade shows there's more.
 * Row actions are visible: one contextual button (Publish / Review photos / View) plus a menu with a caret.
 */

const th = "h-10 px-2 text-sm font-medium text-foreground whitespace-nowrap";
const td = "h-[52px] px-2 py-2 text-sm whitespace-nowrap text-muted-foreground bg-[var(--row-bg)]";
const row =
  "group cursor-pointer [--row-bg:var(--background)] hover:not-data-[state=selected]:[--row-bg:color-mix(in_srgb,var(--muted)_50%,var(--background))] data-[state=selected]:[--row-bg:var(--brand-100)] data-[highlight=true]:not-data-[state=selected]:[--row-bg:color-mix(in_srgb,var(--muted)_50%,var(--background))]";
const pinnedHead = "sticky z-[1] bg-background";
const pinnedCell = "sticky z-[1]";
const pinEdge = "transition-shadow motion-reduce:transition-none group-data-[scrolled=true]/table:shadow-[inset_-1px_0_0_var(--border)]";
const pinEdgeEnd = "transition-shadow motion-reduce:transition-none group-data-[at-end=false]/table:shadow-[inset_1px_0_0_var(--border)]";
const INTERACTIVE = "button, a, input, [role=checkbox], [role=menuitem]";
const wide = "max-[1699px]:hidden";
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
const canCancel = (m: EvMission) => m.status !== "draft" && m.status !== "completed" && m.status !== "cancelled";

function RowActionsCell({ m, actions }: { m: EvMission; actions: RowActions }) {
  // No mission panel: the button is Publish (drafts) or Review (photos waiting); otherwise just the menu.
  const primary =
    m.status === "draft" ? { label: "Publish", icon: <Icons.Upload />, run: () => actions.onPublish(m.id), variant: "default" as const }
    : m.status === "photosUploaded" ? { label: "Review", icon: <Images />, run: () => actions.onReview(m.id), variant: "default" as const }
    : null;
  const items = (
    <>
      {m.status === "draft" && <DropdownMenuItem onSelect={() => actions.onEdit(m.id)}><Icons.SquarePen />Edit draft</DropdownMenuItem>}
      {m.status === "draft" && <DropdownMenuItem onSelect={() => actions.onPublish(m.id)}><Icons.Upload />Publish</DropdownMenuItem>}
      {hasPhotosToReview(m) && <DropdownMenuItem onSelect={() => actions.onReview(m.id)}><Images />{m.status === "photosUploaded" ? "Review photos" : "View photos"}</DropdownMenuItem>}
      {(m.status === "draft" || hasPhotosToReview(m)) && (m.status === "draft" || canCancel(m)) && <DropdownMenuSeparator />}
      {canCancel(m) && <DropdownMenuItem variant="destructive" onSelect={() => actions.onCancel(m.id)}><Icons.X />Cancel mission</DropdownMenuItem>}
      {m.status === "draft" && <DropdownMenuItem variant="destructive" onSelect={() => actions.onDelete(m.id)}><Icons.Trash2 />Delete draft</DropdownMenuItem>}
    </>
  );
  const hasItems = m.status === "draft" || hasPhotosToReview(m) || canCancel(m);
  if (!primary) {
    if (!hasItems) return null;
    return (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="outline" aria-label={`Actions for ${m.name}`} className="!size-8 !border-border-strong !p-0">
            <Icons.MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">{items}</DropdownMenuContent>
      </DropdownMenu>
    );
  }
  return (
    <div className="inline-flex items-center">
      <Button
        size="sm" variant={primary.variant} onClick={primary.run} aria-label={`${primary.label} ${m.name}`}
        className="!h-8 !gap-1.5 !rounded-r-none !px-2.5"
      >
        {primary.icon}{primary.label}
      </Button>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon" variant={primary.variant} aria-label={`More actions for ${m.name}`}
            className="!h-8 !w-7 !rounded-l-none !p-0 border-l border-l-white/30"
          >
            <Icons.ChevronDown className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">{items}</DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function Ev2Table({
  rows, all, selected, onSelectedChange, openMissionId, onHoverMission, actions, onBulkPublish,
  query, onQueryChange, filters, onFiltersChange, headerFilters, toolbarFilters, highlightId = null, areaNote, focusRequest,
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
    <section aria-labelledby="missions-title" className="flex flex-col gap-4">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h2 id="missions-title" className="m-0 flex items-center gap-2 pl-2 text-sm font-medium text-accent-foreground">
            <AssetIcon name="icon-goal.svg" />
            Missions
            <span className="font-normal text-muted-foreground tabular-nums">{rows.length}</span>
            {areaNote && <span className="font-normal text-muted-foreground">{areaNote}</span>}
          </h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {toolbarFilters}
          <div className="relative w-[260px]">
            <Icons.Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search" placeholder="Search name, field or PO number" aria-label="Search missions" value={query}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => onQueryChange(e.target.value)}
              className="!h-8 !rounded-full !border-border-strong !pl-8 text-sm"
            />
          </div>
        </div>
      </div>
      <div
        ref={wrapperRef} data-scrolled={scrolled} data-at-end={atEnd}
        onScrollCapture={(e) => measure(e.target as HTMLElement)}
        className="group/table relative isolate overflow-hidden rounded-md border border-border bg-background [&_table]:bg-background"
      >
        <Table className="w-full min-w-[980px] table-fixed">
          <TableHeader>
            <TableRow className="bg-background">
              <TableHead className={`${th} ${pinnedHead} left-0 w-9 min-w-9 max-w-9 !pr-0`}>
                <Checkbox
                  aria-label="Select all missions"
                  checked={allChecked ? true : someChecked ? "indeterminate" : false}
                  onCheckedChange={(v: boolean | "indeterminate") => onSelectedChange(v === true ? new Set(rows.map((r) => r.id)) : new Set())}
                />
              </TableHead>
              <TableHead className={`${th} ${pinnedHead} ${pinEdge} left-9 min-[1700px]:w-[16%]`}>Name</TableHead>
              <TableHead className={`${th} w-[140px] min-[1700px]:w-[10%]`}>{head("Owner", "owners")}</TableHead>
              <TableHead className={`${th} w-[112px] min-[1700px]:w-[8.5%]`}>{head("Field", "fields")}</TableHead>
              <TableHead className={`${th} w-[164px] min-[1700px]:w-[12%]`}>{head("Status", "statuses")}</TableHead>
              <TableHead className={`${th} w-[48px] min-[1700px]:w-[4.5%]`}>Tasks</TableHead>
              <TableHead className={`${th} w-[116px] min-[1700px]:w-[8.5%]`}>PO Number</TableHead>
              <TableHead className={`${th} w-[112px] min-[1700px]:w-[8%]`}>{head("Category", "categories")}</TableHead>
              <TableHead className={`${th} ${wide} w-[96px] min-[1700px]:w-[6%]`}>Published</TableHead>
              <TableHead className={`${th} w-[112px] min-[1700px]:w-[8%]`}>Due Date</TableHead>
              <TableHead className={`${th} ${wide} w-[104px] min-[1700px]:w-[6%]`}>Completed</TableHead>
              <TableHead className={`${th} ${pinnedHead} ${pinEdgeEnd} right-0 w-[132px] min-w-[132px]`}><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="bg-background">
                <TableCell colSpan={12} className="h-24 text-center text-muted-foreground">No missions match these filters.</TableCell>
              </TableRow>
            ) : rows.map((m) => {
              const done = tasksDone(m);
              const overdue = isOverdue(m);
              const days = daysOverdue(m);
              const isOpen = expanded.has(m.id);
              const showTasks = mounted.has(m.id) || isOpen;
              return (
                <Fragment key={m.id}>
                <TableRow
                  data-mission-id={m.id}
                  data-state={selected.has(m.id) || openMissionId === m.id ? "selected" : undefined}
                  data-highlight={highlightId === m.id ? "true" : undefined}
                  aria-current={openMissionId === m.id ? "true" : undefined}
                  className={row}
                  onMouseEnter={() => onHoverMission(m.id)} onMouseLeave={() => onHoverMission(null)}
                  onClick={(e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest(INTERACTIVE)) toggleExpanded(m.id); }}
                >
                  <TableCell className={`${td} ${pinnedCell} left-0 w-9 min-w-9 max-w-9 !pr-0`}>
                    <Checkbox aria-label={`Select ${m.name}`} checked={selected.has(m.id)} onCheckedChange={(v: boolean | "indeterminate") => toggle(m.id, v === true)} />
                  </TableCell>
                  <TableCell className={`${td} ${pinnedCell} ${pinEdge} left-9 font-medium !text-foreground`}>
                    <div className="flex items-center gap-1">
                      <button
                        type="button" aria-expanded={isOpen} aria-label={`${isOpen ? "Hide" : "Show"} tasks of ${m.name}`}
                        onClick={() => toggleExpanded(m.id)}
                        className="-ml-1 inline-flex size-6 flex-none cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50"
                      >
                        <span className="t-acc" data-open={isOpen}><span className="t-acc-chevron"><Icons.ChevronDown className="size-4" /></span></span>
                      </button>
                      <button
                        type="button" onClick={() => toggleExpanded(m.id)} title={m.name} aria-expanded={isOpen}
                        className="block min-w-0 cursor-pointer truncate text-left font-medium focus-visible:rounded focus-visible:outline-3 focus-visible:outline-ring/50"
                      >
                        {m.name}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className={td}>
                    <span className="inline-flex max-w-full items-center gap-1.5">
                      <OwnerAvatar owner={m.owner} />
                      <span className={`truncate ${m.owner ? "text-foreground" : ""}`}>{m.owner ?? "Unassigned"}</span>
                    </span>
                  </TableCell>
                  <TableCell className={`${td} !text-foreground`}><span className="block truncate" title={fieldName(m.field)}>{fieldName(m.field)}</span></TableCell>
                  <TableCell className={td}><EvStatusTag status={m.status} /></TableCell>
                  <TableCell className={`${td} tabular-nums`}>
                    <span aria-label={`${done} of ${m.tasks.length} tasks completed`}>{done}/{m.tasks.length}</span>
                  </TableCell>
                  <TableCell className={`${td} tabular-nums !text-foreground`}>{m.poNumber ? <span className="block truncate" title={m.poNumber}>{m.poNumber}</span> : empty}</TableCell>
                  <TableCell className={`${td} !text-foreground`}>{m.category ? <span className="block truncate" title={m.category}>{m.category}</span> : empty}</TableCell>
                  <TableCell className={`${td} ${wide}`}><SystemDate value={m.publishDate} label="Publish date" /></TableCell>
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
                  <TableCell className={`${td} ${wide}`}><SystemDate value={m.completedDate} label="Completed date" /></TableCell>
                  <TableCell className={`${td} ${pinnedCell} ${pinEdgeEnd} right-0 w-[132px] min-w-[132px]`}>
                    <RowActionsCell m={m} actions={actions} />
                  </TableCell>
                </TableRow>
                {showTasks && m.tasks.map((t) => {
                  const hasPhotos = t.kind === "photos" && t.photos > 0;
                  const review = hasPhotos && t.approved < t.photos;
                  const sub = `${td} !h-auto !p-0 bg-[color-mix(in_srgb,var(--muted)_40%,var(--background))]`;
                  // Each cell's content sits in an accordion panel (grid 0fr → 1fr), so the row grows and shrinks smoothly.
                  const cell = (node?: React.ReactNode, cls = "") => <div className="t-acc-panel"><div className="t-acc-panel-inner"><div className={`flex h-11 items-center px-2 ${cls}`}>{node}</div></div></div>;
                  return (
                    <TableRow key={t.id} data-task-id={t.id} data-open={isOpen} className={`t-acc group [--row-bg:var(--background)] ${isOpen ? "" : "border-b-0"}`}>
                      <TableCell className={`${sub} ${pinnedCell} left-0 w-9 min-w-9 max-w-9`}>{cell()}</TableCell>
                      <TableCell colSpan={3} className={`${sub} ${pinnedCell} ${pinEdge} left-9 !text-foreground`}>
                        {cell(
                          <span title={t.name} className="flex max-w-full items-center gap-2 pl-7">
                            {t.kind === "photos" ? <Icons.Camera className="size-3.5 flex-none text-muted-foreground" /> : <Icons.SquarePen className="size-3.5 flex-none text-muted-foreground" />}
                            <span className="truncate">{t.name}</span>
                          </span>,
                        )}
                      </TableCell>
                      <TableCell className={sub}>{cell(<EvStatusTag status={t.status} />)}</TableCell>
                      <TableCell className={sub}>{cell()}</TableCell>
                      <TableCell className={sub}>{cell()}</TableCell>
                      <TableCell className={`${sub} !text-foreground`}>
                        {cell(t.kind === "photos" ? <span className="block truncate" title={`${t.photos} photos, ${t.approved} approved`}>{t.photos > 0 ? `${t.photos} photos` : "No photos"}</span> : <span className="text-muted-foreground">Work</span>)}
                      </TableCell>
                      <TableCell className={`${sub} ${wide}`}>{cell()}</TableCell>
                      <TableCell className={sub}>
                        {cell(t.completed ? (
                          <span className="inline-flex items-center gap-1.5 tabular-nums"><Icons.Check className="size-3.5 text-[#009966]" aria-hidden /><span className="sr-only">Completed </span>{t.completed}</span>
                        ) : <span className="tabular-nums">{t.due}</span>)}
                      </TableCell>
                      <TableCell className={`${sub} ${wide}`}>{cell()}</TableCell>
                      <TableCell className={`${sub} ${pinnedCell} ${pinEdgeEnd} right-0 w-[132px] min-w-[132px]`}>
                        {cell(hasPhotos ? (
                          // Only the photo view opens a panel: Review while photos wait for a decision, View photos after.
                          <Button
                            size="sm" variant={review ? "default" : "ghost"} onClick={() => actions.onOpenTask(m.id, t.id)}
                            className="!h-7 !gap-1.5 !rounded-full !px-2.5"
                          >
                            <Images />{review ? "Review" : "Photos"}
                          </Button>
                        ) : null)}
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
          className="pointer-events-none absolute inset-y-0 right-[132px] z-[2] w-10 bg-gradient-to-l from-background to-transparent opacity-0 transition-opacity group-data-[at-end=false]/table:opacity-100 motion-reduce:transition-none"
        />
      </div>
    </section>
  );
}
