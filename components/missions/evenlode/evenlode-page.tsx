"use client";
import { useMemo, useState } from "react";
import { Button, Icons, Input, Label, Switch } from "@/components/ui/renew-earth";
import { AppSidebar } from "../app-sidebar";
import { PageHeader } from "../page-header";
import { EV_MISSIONS, EV_SITE_NAME, isOverdue, type EvMission } from "./data";
import { EvDrawer, type EvPatch } from "./ev-drawer";
import { EvFiltersDrawer } from "./ev-filters-drawer";
import { EvMap } from "./ev-map";
import { EvTable } from "./ev-table";
import { EV_EMPTY_FILTERS, matchesSearch, visibleMissions, type EvFilters } from "./filters";
import { OverdueIcon } from "./status";

/*
 * "Evenlode operations": the landing page for an Evenlode admin managing contractor work on their
 * one site. A copy of "New design + side panel", reworked: no seasons, no Metric, Evenlode's statuses,
 * one map marker per mission, and the same mission set everywhere (map, legend, table, filter count).
 */

/** No missions yet: the site's fields, a short message and "+ Mission". */
function EmptyState() {
  // Sits where the legend usually is, so the site's fields stay visible to its right.
  return (
    <div className="absolute top-1/2 left-4 z-[2] flex w-[300px] -translate-y-1/2 flex-col items-start gap-3 rounded-xl border border-border bg-background p-5 shadow-lg">
      <span className="inline-flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
        <Icons.MapPin className="size-5" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-base font-semibold text-foreground">No missions yet</h2>
        <p className="m-0 text-sm text-muted-foreground">
          Create a mission for work on one of your fields, like fencing or seeding, and assign it to a contractor.
          It will show here on the map and in the mission list.
        </p>
      </div>
      <Button size="sm"><Icons.Plus />Mission</Button>
    </div>
  );
}

export function EvenlodePage({ empty = false }: { empty?: boolean }) {
  const [active, setActive] = useState("Monitoring Events");
  const [collapsed, setCollapsed] = useState(false);
  const [all, setAll] = useState<EvMission[]>(empty ? [] : EV_MISSIONS);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<EvFilters>(EV_EMPTY_FILTERS);
  const [showCompleted, setShowCompleted] = useState(true);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenIdRaw] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const openMission = (id: string | null) => { setOpenIdRaw(id); setTaskId(null); if (id) setFitRequest((n) => n + 1); };

  // The one visible set: table, map, legend and the filter drawer's count all use it.
  const visible = useMemo(() => visibleMissions(all, filters, query, showCompleted, overdueOnly), [all, filters, query, showCompleted, overdueOnly]);
  // The Overdue chip counts the overdue missions among what the other filters and search leave.
  const overdueCount = useMemo(() => visibleMissions(all, filters, query, showCompleted, false).filter(isOverdue).length, [all, filters, query, showCompleted]);
  // The filter drawer counts within search, "Show completed" and Overdue, before its own filters.
  const inScope = useMemo(
    () => all.filter((m) => (showCompleted || m.status !== "completed") && (!overdueOnly || isOverdue(m)) && matchesSearch(m, query)),
    [all, query, showCompleted, overdueOnly],
  );
  const open = all.find((m) => m.id === openId) ?? null;
  const update = (id: string, patch: EvPatch) => setAll((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  return (
    <>
      <div className="flex min-h-screen">
        <AppSidebar customerAdmin active={active} onNavigate={setActive} collapsed={collapsed} onCollapsedChange={setCollapsed} />
        <main className="flex min-w-0 flex-1 flex-col">
          <PageHeader title={EV_SITE_NAME} back={false} />
          <div className="mx-auto flex w-full max-w-[1152px] flex-col gap-4 p-6 pb-14 max-md:p-4">
            {!empty && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Switch id="ev-show-completed" checked={showCompleted} onCheckedChange={(v: boolean) => setShowCompleted(v)} />
                    <Label htmlFor="ev-show-completed" className="cursor-pointer text-sm font-normal text-foreground">Show completed</Label>
                  </div>
                  <Button
                    variant="outline" size="sm" aria-pressed={overdueOnly} onClick={() => setOverdueOnly((v) => !v)}
                    disabled={!overdueOnly && overdueCount === 0}
                    className={`!h-8 !rounded-full !border-border-strong ${overdueOnly ? "!bg-secondary !text-secondary-foreground" : ""}`}
                  >
                    <OverdueIcon className="size-3.5 text-destructive" />
                    Overdue
                    <span className="tabular-nums text-muted-foreground">{overdueCount}</span>
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <EvFiltersDrawer value={filters} onApply={setFilters} missions={inScope} />
                  <div className="relative w-[232px]">
                    <Icons.Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input
                      type="search" placeholder="Search missions" aria-label="Search missions" value={query}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
                      className="!h-9 !rounded-full !border-border-strong !pl-8"
                    />
                  </div>
                </div>
              </div>
            )}
            <div className="mb-4">
              <EvMap
                missions={visible} showCompleted={showCompleted} openMissionId={openId} hoverMissionId={hoverId}
                onOpenMission={openMission} coverRight={openId ? 440 : 0} fitRequest={fitRequest} emptyState={empty}
                overdueOnly={overdueOnly} onToggleOverdue={() => setOverdueOnly((v) => !v)}
              >
                {empty && <EmptyState />}
              </EvMap>
            </div>
            {!empty && (
              <EvTable
                rows={visible} selected={selected} onSelectedChange={setSelected}
                onOpenMission={openMission} openMissionId={openId} onHoverMission={setHoverId}
              />
            )}
          </div>
        </main>
      </div>
      <EvDrawer
        mission={open} taskId={taskId} onOpenTask={setTaskId} onBack={() => setTaskId(null)}
        onClose={() => openMission(null)} onUpdate={update}
      />
    </>
  );
}
