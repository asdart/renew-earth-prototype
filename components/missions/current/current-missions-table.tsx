"use client";
import { Fragment, useState } from "react";
import {
  Badge, Button, Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Icons,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/renew-earth";
import { CircleAlert, Images, Mountain, Sparkles, UserRound } from "../lucide-extra";
import { hasPhotosWaiting, type CurrentMetric, type CurrentMission, type CurrentStatus } from "./current-data";

// Status tags as the current page shows them: the Figma "Current" column (node 13:17381) —
// 10px corners, 1px border, Inter 12/16 medium. Labels are as on Staging ("Done", not "Complete").
const STATUS_BADGE: Record<CurrentStatus, { label: string; className: string }> = {
  notStarted: { label: "Not started", className: "!border-[#bedbff] !bg-[#dbeafe] !text-[#1447e6]" },
  inProgress: { label: "In progress", className: "!border-[#bedbff] !bg-[#dbeafe] !text-[#1447e6]" },
  photosUploaded: { label: "Photos uploaded", className: "!border-[#e9d4ff] !bg-[#f3e8ff] !text-[#8200db]" },
  done: { label: "Done", className: "!border-[#b9f8cf] !bg-[#dcfce7] !text-[#008235]" },
};
const CURRENT_TAG = "!h-[26px] !rounded-[10px] !border !border-solid !px-2 !py-1 !font-medium";
const METRIC_BADGE: Record<CurrentMetric, { icon: React.ReactNode; className: string }> = {
  habitat: { icon: <Mountain className="size-3" />, className: "!bg-[#ffedd5] !text-[#ea580c]" },
  iconic: { icon: <Sparkles className="size-3" />, className: "!bg-[#f3e8ff] !text-[#9333ea]" },
  invertebrates: { icon: <Icons.Bug className="size-3" />, className: "!bg-[#ffedd5] !text-[#ea580c]" },
};

const th = "h-10 px-2 text-sm font-medium text-foreground";
const td = "h-[50px] px-2 text-sm text-foreground whitespace-nowrap";

export function CurrentMissionsTable({ rows, expandAll }: { rows: CurrentMission[]; expandAll: boolean }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const isOpen = (id: string) => expandAll || open.has(id);
  const flip = (set: Set<string>, id: string) => { const n = new Set(set); if (n.has(id)) n.delete(id); else n.add(id); return n; };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background">
      <Table>
        <TableHeader>
          <TableRow className="bg-background">
            <TableHead className={`${th} w-12`}><span className="sr-only">Select</span></TableHead>
            <TableHead className={`${th} w-10`}><span className="sr-only">Expand</span></TableHead>
            <TableHead className={th}>Missions <span className="font-normal text-muted-foreground">({rows.length})</span></TableHead>
            <TableHead className={`${th} w-[92px]`}>Tasks</TableHead>
            <TableHead className={`${th} w-[116px]`}>Metric</TableHead>
            <TableHead className={`${th} w-[160px]`}>Owner</TableHead>
            <TableHead className={`${th} w-[162px]`}>Status</TableHead>
            <TableHead className={`${th} w-[150px]`}>Start Date</TableHead>
            <TableHead className={`${th} w-[150px]`}>Due Date</TableHead>
            <TableHead className={`${th} w-[56px]`}><span className="sr-only">Review</span></TableHead>
            <TableHead className={`${th} w-[56px]`}><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow><TableCell colSpan={11} className="h-24 text-center text-muted-foreground">No missions found.</TableCell></TableRow>
          )}
          {rows.map((m) => (
            <Fragment key={m.id}>
              <TableRow data-state={selected.has(m.id) ? "selected" : undefined}>
                <TableCell className={td}>
                  <Checkbox aria-label={`Select ${m.name}`} checked={selected.has(m.id)} onCheckedChange={() => setSelected((s) => flip(s, m.id))} />
                </TableCell>
                <TableCell className={td}>
                  <Button variant="ghost" size="icon" className="!size-7 !p-0" aria-expanded={isOpen(m.id)} aria-label={`Show tasks for ${m.name}`}
                    onClick={() => setOpen((s) => flip(s, m.id))}>
                    <Icons.ChevronRight className={`transition-transform ${isOpen(m.id) ? "rotate-90" : ""}`} />
                  </Button>
                </TableCell>
                <TableCell className={`${td} font-medium`}>
                  <span className="inline-flex items-center gap-2">
                    {m.name}
                    {hasPhotosWaiting(m) && <CircleAlert className="size-4 text-[#f59e0b]" aria-label="Photos waiting for review" />}
                  </span>
                </TableCell>
                <TableCell className={`${td} tabular-nums`}>{m.tasksDone}/{m.tasksTotal}</TableCell>
                <TableCell className={td}>
                  <Badge type="subtle" className={`gap-1 lowercase ${METRIC_BADGE[m.metric].className}`}>
                    {METRIC_BADGE[m.metric].icon}{m.metric}
                  </Badge>
                </TableCell>
                <TableCell className={`${td} text-muted-foreground`}>
                  <span className="inline-flex items-center gap-2">
                    {m.owner ? <UserRound className="size-4" /> : <Icons.UserPlus className="size-4" />}
                    <span className={m.owner ? "text-foreground" : ""}>{m.owner ?? "Unassigned"}</span>
                  </span>
                </TableCell>
                <TableCell className={td}>
                  <Badge type="subtle" className={`${CURRENT_TAG} ${STATUS_BADGE[m.status].className}`}>{STATUS_BADGE[m.status].label}</Badge>
                </TableCell>
                <TableCell className={td}><span className="inline-flex items-center gap-2 tabular-nums"><Icons.Calendar className="size-4 text-muted-foreground" />{m.start}</span></TableCell>
                <TableCell className={td}><span className="inline-flex items-center gap-2 tabular-nums"><Icons.Calendar className="size-4 text-muted-foreground" />{m.due}</span></TableCell>
                <TableCell className={td}>
                  {hasPhotosWaiting(m) && (
                    <Button variant="ghost" size="icon" className="!size-8 !p-0" aria-label={`Review photos for ${m.name}`}><Images /></Button>
                  )}
                </TableCell>
                <TableCell className={td}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="!size-8 !p-0" aria-label={`Actions for ${m.name}`}><Icons.MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem><Icons.SquarePen />Edit mission</DropdownMenuItem>
                      <DropdownMenuItem><Icons.UserPlus />Assign owner</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
              {isOpen(m.id) && (
                <TableRow className="bg-background-muted hover:bg-background-muted">
                  <TableCell />
                  <TableCell />
                  <TableCell colSpan={9} className="py-3 text-sm text-muted-foreground">
                    {m.tasksDone} of {m.tasksTotal} task{m.tasksTotal === 1 ? "" : "s"} complete
                    {m.parcel ? ` · ${m.parcel}` : m.point ? ` · ${m.point}` : " · No location"}
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
