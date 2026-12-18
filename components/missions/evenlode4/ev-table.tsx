"use client";
import { useEffect, useRef, useState } from "react";
import {
  Button, Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuTrigger, Icons, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Tooltip, TooltipContent,
  TooltipTrigger,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "../asset-icon";
import { UserRound } from "../lucide-extra";
import { ProgressRing } from "../missions-table";
import { SystemDate } from "../table-cells";
import { daysLabel, daysOverdue, fieldByParcel, isOverdue, tasksDone, type EvMission } from "./data";
import { EvStatusTag } from "./status";

/*
 * Evenlode missions table: the side-panel design's read-only table (editing is in the panel), without
 * the Metric column. Same row styles, pinned checkbox + Name, pinned actions.
 */

const th = "h-10 px-4 text-sm font-medium text-foreground whitespace-nowrap";
const td = "h-[52px] px-4 py-2 text-sm whitespace-nowrap text-muted-foreground bg-[var(--row-bg)]";
const row =
  "group cursor-pointer [--row-bg:var(--background)] hover:not-data-[state=selected]:[--row-bg:color-mix(in_srgb,var(--muted)_50%,var(--background))] data-[state=selected]:[--row-bg:var(--brand-100)]";
const pinnedHead = "sticky z-[1] bg-background";
const pinnedCell = "sticky z-[1]";
const pinEdge = "transition-shadow motion-reduce:transition-none group-data-[scrolled=true]/table:shadow-[inset_-1px_0_0_var(--border)]";
const pinEdgeEnd = "transition-shadow motion-reduce:transition-none group-data-[at-end=false]/table:shadow-[inset_1px_0_0_var(--border)]";
const INTERACTIVE = "button, a, input, [role=checkbox], [role=menuitem]";

const empty = <span className="text-muted-foreground/60">—</span>;

export function EvTable({ rows, selected, onSelectedChange, onOpenMission, openMissionId, onHoverMission }: {
  rows: EvMission[];
  selected: Set<string>;
  onSelectedChange: (s: Set<string>) => void;
  onOpenMission: (id: string) => void;
  /** The mission open in the side panel (or clicked on the map): its row is highlighted. */
  openMissionId: string | null;
  onHoverMission: (id: string | null) => void;
}) {
  const [scrolled, setScrolled] = useState(false);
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

  return (
    <section aria-labelledby="missions-title" className="flex flex-col gap-2">
      <h2 id="missions-title" className="m-0 flex items-center gap-2 pl-2 text-sm font-medium text-accent-foreground">
        <AssetIcon name="icon-goal.svg" />
        Missions
        <span className="font-normal text-muted-foreground tabular-nums">{rows.length}</span>
      </h2>
      <div
        ref={wrapperRef} data-scrolled={scrolled} data-at-end={atEnd}
        onScrollCapture={(e) => measure(e.target as HTMLElement)}
        className="group/table overflow-hidden rounded-md border border-border bg-background [&_table]:bg-background"
      >
        <Table className="min-w-[2000px]">
          <TableHeader>
            <TableRow className="bg-background">
              <TableHead className={`${th} ${pinnedHead} left-0 w-10 min-w-10 max-w-10 !pr-0`}>
                <Checkbox
                  aria-label="Select all missions"
                  checked={allChecked ? true : someChecked ? "indeterminate" : false}
                  onCheckedChange={(v: boolean | "indeterminate") => onSelectedChange(v === true ? new Set(rows.map((r) => r.id)) : new Set())}
                />
              </TableHead>
              <TableHead className={`${th} ${pinnedHead} ${pinEdge} left-10 w-[264px]`}>Name</TableHead>
              <TableHead className={`${th} w-[190px]`}>Field</TableHead>
              <TableHead className={`${th} w-[180px]`}>Category</TableHead>
              <TableHead className={`${th} w-[150px]`}>PO Number</TableHead>
              <TableHead className={`${th} w-[114px]`}>Tasks</TableHead>
              <TableHead className={`${th} w-[170px]`}>Owner</TableHead>
              <TableHead className={`${th} w-[210px]`}>Status</TableHead>
              <TableHead className={`${th} w-[148px]`}>Publish Date</TableHead>
              <TableHead className={`${th} w-[148px]`}>Start Date</TableHead>
              <TableHead className={`${th} w-[180px]`}>Due Date</TableHead>
              <TableHead className={`${th} w-[164px]`}>Completed Date</TableHead>
              <TableHead className={`${th} ${pinnedHead} ${pinEdgeEnd} right-0 w-11 min-w-11`}><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="bg-background">
                <TableCell colSpan={13} className="h-24 text-center text-muted-foreground">No missions match these filters.</TableCell>
              </TableRow>
            ) : rows.map((m) => {
              const field = fieldByParcel(m.field);
              const done = tasksDone(m);
              const overdue = isOverdue(m);
              const days = daysOverdue(m);
              return (
                <TableRow
                  key={m.id}
                  data-mission-id={m.id}
                  data-state={selected.has(m.id) || openMissionId === m.id ? "selected" : undefined}
                  aria-current={openMissionId === m.id ? "true" : undefined}
                  className={row}
                  onMouseEnter={() => onHoverMission(m.id)} onMouseLeave={() => onHoverMission(null)}
                  onClick={(e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest(INTERACTIVE)) onOpenMission(m.id); }}
                >
                  <TableCell className={`${td} ${pinnedCell} left-0 w-10 min-w-10 max-w-10 !pr-0`}>
                    <Checkbox aria-label={`Select ${m.name}`} checked={selected.has(m.id)} onCheckedChange={(v: boolean | "indeterminate") => toggle(m.id, v === true)} />
                  </TableCell>
                  <TableCell className={`${td} ${pinnedCell} ${pinEdge} left-10 max-w-[264px] font-medium !text-foreground`}>
                    <button
                      type="button" onClick={() => onOpenMission(m.id)}
                      className="block max-w-full cursor-pointer truncate text-left font-medium focus-visible:rounded focus-visible:outline-3 focus-visible:outline-ring/50"
                    >
                      {m.name}
                    </button>
                  </TableCell>
                  <TableCell className={`${td} max-w-[190px] !text-foreground`}>
                    <span className="block truncate">{field?.name ?? m.field}</span>
                    <span className="block text-xs text-muted-foreground">{field?.id}</span>
                  </TableCell>
                  <TableCell className={`${td} !text-foreground`}>{m.category || empty}</TableCell>
                  <TableCell className={`${td} tabular-nums !text-foreground`}>{m.poNumber || empty}</TableCell>
                  <TableCell className={td}>
                    <span className="inline-flex items-center gap-1.5" aria-label={`${done} of ${m.tasks.length} tasks completed`}>
                      <span className="w-8 text-center tabular-nums">{done}/{m.tasks.length}</span>
                      <ProgressRing done={done} total={m.tasks.length} />
                    </span>
                  </TableCell>
                  <TableCell className={td}>
                    <span className="inline-flex items-center gap-1.5">
                      {m.owner ? <UserRound className="size-4 flex-none" /> : <Icons.UserPlus className="size-4 flex-none" />}
                      <span className={m.owner ? "text-foreground" : ""}>{m.owner ?? "Unassigned"}</span>
                    </span>
                  </TableCell>
                  <TableCell className={td}>
                    <span className="inline-flex items-center gap-1.5">
                      <EvStatusTag status={m.status} />
                    </span>
                  </TableCell>
                  <TableCell className={td}><SystemDate value={m.publishDate} label="Publish date" /></TableCell>
                  <TableCell className={td}><SystemDate value={m.startDate} label="Start date" /></TableCell>
                  <TableCell className={td}>
                    {overdue ? (
                      // Overdue: the info icon replaces the calendar icon and the date turns red; hover the icon for the days late.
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
                  <TableCell className={`${td} ${pinnedCell} ${pinEdgeEnd} right-0 w-11 min-w-11`}>
                    {/* Same menu as "New design + side panel" (not changed yet). */}
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="!size-7 !p-0" aria-label={`Actions for ${m.name}`}>
                          <Icons.MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onOpenMission(m.id)}><Icons.Eye />Open mission</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive"><Icons.Trash2 />Delete mission</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
