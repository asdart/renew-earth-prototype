"use client";
import { useMemo, useState } from "react";
import { Alert, AlertDescription, Button, Icons, toast } from "@/components/ui/renew-earth";
import { BulkActionBar } from "./bulk-action-bar";
import { AppSidebar } from "../app-sidebar";
import { PageHeader } from "../page-header";
import { EV_MISSIONS, EV_SITE_NAME, EV_TODAY, type EvMission } from "./data";
import { CancelMissionDialog, CreateMissionSheet, missingToPublish, OWNERS } from "./ev2-dialogs";
import { EvFilterBar, matchesV2, useV2FilterOptions, v2Default, visibleV2, type V2Filters } from "./ev2-filters";
import { Ev2Table, type RowActions } from "./ev2-table";
import { EvDrawer, type EvPatch } from "./ev-drawer";
import type { FilterPlacement } from "../compare-bar";
import { EvMap } from "./ev-map";
import { EV_STATUS } from "./status";
import type { EvStatus } from "./data";

/*
 * "Evenlode operations v2": the Evenlode side-panel page with the 16 Dec meeting changes.
 * - Filters are open (no drawer). Prototype switch: above the table, on the map, or in the table's column headers.
 * - "Show completed" and the Overdue chip are gone. Completed is a status; the default status filter leaves it out.
 * - The map legend is the status filter: a checkbox per status, synced with the filter and the table.
 * - PRD table, visible row actions (Publish / Review / View + menu), bulk publish, create-mission form.
 */


export function Evenlode2Page({ placement, mapMode = "pins" }: {
  placement: FilterPlacement;
  /** "pills": Airbnb-style map — pills and dots, a card on click, the table follows the map's view. */
  mapMode?: "pins" | "pills";
}) {
  const [active, setActive] = useState("Monitoring Events");
  const [collapsed, setCollapsed] = useState(false);
  const [all, setAll] = useState<EvMission[]>(EV_MISSIONS);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<V2Filters>(v2Default);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenIdRaw] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  // No mission panel: picking a mission on the map opens its tasks in the table instead.
  const [focusRequest, setFocusRequest] = useState<{ id: string; n: number } | null>(null);
  const focusMission = (id: string | null) => { if (id) setFocusRequest((f) => ({ id, n: (f?.n ?? 0) + 1 })); };
  // Pills map: the missions inside the map's view ("search as I move the map"); null = no area filter.
  const [areaIds, setAreaIds] = useState<Set<string> | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const [creating, setCreating] = useState(false);
  // "Edit draft": the create form, filled in with the draft.
  const [editingId, setEditingIdRaw] = useState<string | null>(null);
  const [flagMissing, setFlagMissing] = useState(false);
  const setEditingId = (id: string | null, flag = false) => { setEditingIdRaw(id); setFlagMissing(flag); };
  const editing = all.find((m) => m.id === editingId) ?? null;
  const [cancelling, setCancelling] = useState<EvMission | null>(null);
  const [notice, setNotice] = useState<{ text: string; openId?: string } | null>(null);
  const openMission = (id: string | null) => { setOpenIdRaw(id); setTaskId(null); if (id) setFitRequest((n) => n + 1); };

  // One visible set: map, legend counts, table and the filter chips all come from it.
  const visible = useMemo(() => visibleV2(all, filters, query), [all, filters, query]);
  const pills = mapMode === "pills";
  const inArea = useMemo(() => (pills && areaIds ? visible.filter((m) => areaIds.has(m.id)) : visible), [pills, areaIds, visible]);
  const { statusCounts } = useV2FilterOptions(all, filters, query);
  const open = all.find((m) => m.id === openId) ?? null;
  const update = (id: string, patch: EvPatch) => setAll((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const patchMission = (id: string, patch: Partial<EvMission>) => setAll((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const publish = (ids: string[]) => {
    const ok: string[] = [];
    const blocked: { m: EvMission; missing: string[] }[] = [];
    for (const id of ids) {
      const m = all.find((x) => x.id === id);
      if (!m || m.status !== "draft") continue;
      const missing = missingToPublish(m);
      if (missing.length) blocked.push({ m, missing }); else ok.push(id);
    }
    if (ok.length) setAll((list) => list.map((m) => (ok.includes(m.id) ? { ...m, status: "notStarted" as EvStatus, publishDate: EV_TODAY } : m)));
    const parts: string[] = [];
    if (ok.length) parts.push(`Published ${ok.length} ${ok.length === 1 ? "mission" : "missions"}.`);
    if (blocked.length) parts.push(`${blocked.map(({ m, missing }) => `“${m.name}” needs ${missing.join(", ")}`).join("; ")} before it can be published.`);
    setNotice(parts.length ? { text: parts.join(" "), openId: blocked[0]?.m.id } : null);
    if (ok.length) setSelected((s) => new Set([...s].filter((id) => !ok.includes(id))));
  };

  // Bulk actions (floating bar). Each one reports what it did in a toast and clears the selection.
  const selectedMissions = all.filter((m) => selected.has(m.id));
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const bulkAssign = (ids: string[], owner: string | null) => {
    setAll((list) => list.map((m) => (ids.includes(m.id) ? { ...m, owner } : m)));
    toast.success(owner ? `Assigned ${plural(ids.length, "mission")} to ${owner}` : `Unassigned ${plural(ids.length, "mission")}`);
    setSelected(new Set());
  };
  const bulkApprove = (ids: string[]) => {
    let photos = 0;
    setAll((list) => list.map((m) => {
      if (!ids.includes(m.id)) return m;
      const tasks = m.tasks.map((t) => {
        if (t.kind !== "photos" || t.status !== "photosUploaded") return t;
        photos += Math.max(0, t.photos - t.approved);
        return { ...t, status: "completed" as const, approved: t.photos, completed: EV_TODAY };
      });
      const done = tasks.every((t) => t.status === "completed");
      return { ...m, tasks, status: done ? ("completed" as EvStatus) : ("inProgress" as EvStatus), completedDate: done ? EV_TODAY : m.completedDate };
    }));
    toast.success(`Approved photos on ${plural(ids.length, "mission")}`, { description: photos ? `${plural(photos, "photo")} approved` : undefined });
    setSelected(new Set());
  };
  const bulkDelete = (ids: string[]) => {
    setAll((list) => list.filter((m) => !ids.includes(m.id)));
    toast.success(`Deleted ${plural(ids.length, "draft")}`);
    setSelected(new Set());
  };

  const actions: RowActions = {
    onOpen: openMission,
    onOpenTask: (id, task) => { openMission(id); setTaskId(task); },
    onReview: (id) => {
      const m = all.find((x) => x.id === id);
      const task = m?.tasks.find((t) => t.kind === "photos" && t.status === "photosUploaded") ?? m?.tasks.find((t) => t.kind === "photos" && t.photos > 0);
      openMission(id);
      if (task) setTaskId(task.id);
    },
    // An incomplete draft opens in the edit form with what's missing flagged, instead of a notice.
    onPublish: (id) => {
      const m = all.find((x) => x.id === id);
      if (m && m.status === "draft" && missingToPublish(m).length) setEditingId(id, true);
      else publish([id]);
    },
    onCancel: (id) => setCancelling(all.find((m) => m.id === id) ?? null),
    onEdit: (id) => setEditingId(id),
    onDelete: (id) => { setAll((l) => l.filter((m) => m.id !== id)); setSelected((s) => { const n = new Set(s); n.delete(id); return n; }); if (openId === id) openMission(null); },
  };

  const filterBar = <EvFilterBar all={all} value={filters} onChange={setFilters} query={query} />;
  const mapMatches = all.filter((m) => matchesV2(m, filters)).length;

  return (
    <>
      <div className="flex min-h-screen">
        <AppSidebar customerAdmin active={active} onNavigate={setActive} collapsed={collapsed} onCollapsedChange={setCollapsed} />
        <main className="flex min-w-0 flex-1 flex-col">
          <PageHeader title={EV_SITE_NAME} back={false} onAddMission={() => setCreating(true)} />
          {/* Fills the screen up to ~2000px, then side whitespace. */}
          <div className="mx-auto flex w-full max-w-[1960px] flex-col gap-8 p-8 pb-14">
            {notice && (
              <Alert className="flex items-center justify-between gap-3">
                <AlertDescription className="flex-1">{notice.text}</AlertDescription>
                <div className="flex items-center gap-2">
                  {notice.openId && (all.find((m) => m.id === notice.openId)?.status === "draft"
                    ? <Button size="sm" variant="outline" onClick={() => setEditingId(notice.openId!, true)}><Icons.SquarePen />Edit draft</Button>
                    : <Button size="sm" variant="outline" onClick={() => { focusMission(notice.openId!); setNotice(null); }}>Show mission</Button>)}
                  <Button size="icon" variant="ghost" className="!size-7 !p-0" aria-label="Dismiss" onClick={() => setNotice(null)}><Icons.X /></Button>
                </div>
              </Alert>
            )}

            <EvMap
              missions={visible} showCompleted openMissionId={openId ?? focusRequest?.id ?? null} hoverMissionId={hoverId}
              onOpenMission={focusMission} coverRight={openId ? 440 : 0} fitRequest={fitRequest}
              markerStyle={mapMode} onHoverMission={setHoverId} onReviewMission={actions.onReview} onAreaChange={setAreaIds}
              statusLegend={{
                selected: filters.statuses, counts: statusCounts,
                onToggle: (s) => setFilters((f) => ({ ...f, statuses: f.statuses.includes(s) ? f.statuses.filter((x) => x !== s) : [...f.statuses, s] })),
              }}
            >
              {placement === "map" && (
                <div className="absolute top-3 left-3 z-[3] max-w-[calc(100%-80px)] rounded-2xl bg-background/95 p-1.5 shadow-md backdrop-blur">
                  {filterBar}
                </div>
              )}
            </EvMap>


            <Ev2Table
              rows={inArea} all={all} focusRequest={focusRequest} highlightId={pills ? hoverId : null}
              areaNote={pills && inArea.length < visible.length ? `in map area · ${visible.length - inArea.length} outside` : undefined} selected={selected} onSelectedChange={setSelected}
              openMissionId={openId} onHoverMission={setHoverId} actions={actions} onBulkPublish={publish}
              query={query} onQueryChange={setQuery} filters={filters} onFiltersChange={setFilters}
              headerFilters={placement === "headers"} toolbarFilters={placement === "table" ? filterBar : undefined}
            />
            <p className="sr-only" aria-live="polite">{visible.length} of {mapMatches} missions shown</p>
          </div>
        </main>
      </div>
      <EvDrawer
        photosOnly mission={open} taskId={taskId} onOpenTask={setTaskId} onBack={() => setTaskId(null)}
        onClose={() => openMission(null)} onUpdate={update}
      />
      <BulkActionBar
        selected={selectedMissions} owners={OWNERS}
        onAssign={bulkAssign} onPublish={(ids) => { publish(ids); }} onApprove={bulkApprove} onDelete={bulkDelete}
        onClear={() => setSelected(new Set())}
      />
      <CreateMissionSheet
        open={creating || !!editing} onOpenChange={(o) => { if (!o) { setCreating(false); setEditingId(null); } }} existing={all}
        editing={editing} flagMissing={flagMissing}
        onSave={(m) => {
          setAll((list) => list.map((x) => (x.id === m.id ? m : x)));
          // Published from the edit form: make sure the current filters still show it.
          if (!matchesV2(m, filters)) setFilters((f) => ({ ...f, statuses: f.statuses.includes(m.status) ? f.statuses : [...f.statuses, m.status], fields: [], owners: [], categories: [] }));
          setNotice(null);
          toast.success(m.status === "draft" ? `Saved “${m.name}”` : `Published “${m.name}”`);
        }}
        onCreate={(m) => {
          setAll((l) => [m, ...l]);
          // A new mission that the current filters would hide: make sure the user sees it.
          if (!matchesV2(m, filters)) setFilters((f) => ({ ...f, statuses: f.statuses.includes(m.status) ? f.statuses : [...f.statuses, m.status], fields: [], owners: [], categories: [] }));
          setQuery("");
          setNotice({ text: m.status === "draft" ? `Saved “${m.name}” as a draft.` : `Published “${m.name}”.`, openId: m.id });
        }}
      />
      <CancelMissionDialog
        mission={cancelling} onClose={() => setCancelling(null)}
        onConfirm={(id) => { patchMission(id, { status: "cancelled" }); setNotice({ text: "Mission cancelled. It stays in the list as Cancelled." }); }}
      />
    </>
  );
}
