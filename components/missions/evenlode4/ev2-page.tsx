"use client";
import { useMemo, useState } from "react";
import { toast } from "@/components/ui/renew-earth";
import { BulkActionBar } from "./bulk-action-bar";
import { Button, Icons } from "@/components/ui/renew-earth";
import { EvSidebar } from "./ev-sidebar";
import { fieldName } from "./data";
import { PageHeader } from "../page-header";
import { EV_MISSIONS, EV_SITE_NAME, EV_TODAY, type EvMission } from "./data";
import { CancelMissionDialog, CreateMissionDialog, missingToPublish, OWNERS } from "./ev2-dialogs";
import { EvFilterBar, isV2Default, matchesV2, useV2FilterOptions, v2Default, visibleV2, type V2Filters } from "./ev2-filters";
import { Ev2Table, type RowActions } from "./ev2-table";
import { EvDrawer, type EvPatch, type TaskDecision } from "./ev-drawer";
import type { FilterPlacement } from "../compare-bar";
import { EvMap } from "./ev-map";
import { PhotoReview } from "./photo-review";
import { EV_STATUS } from "./status";
import type { EvStatus } from "./data";

/*
 * "Evenlode v4 (17 Dec feedback)": v2 with Dan's notes and the 17 Dec call.
 * - New mission is a centred dialog, with an "Include before photos" checkbox (after photos always required).
 * - Filters start all ticked; Field / Owner / Category have search; Reset (after the search) clears filters and search.
 * - Legend open by default, select / deselect all, no counts. Missions sit at their field's centre.
 * - Drafts in violet; a map pin highlights its row; toasts instead of a notice above the map.
 * - Photos are approved or rejected per task; no bulk approval.
 */


export function Evenlode2Page({ placement, mapMode = "pins", pinTone = "vivid", reviewMode = "panel" }: {
  /** v6: photos open in a full-screen coverflow carousel instead of the side panel. */
  reviewMode?: "panel" | "carousel";
  placement: FilterPlacement;
  /** v5: pastel pins that match the table's status tags. */
  pinTone?: "vivid" | "pastel";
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
  // v6: the carousel review (mission + task), instead of the photos side panel.
  const [review, setReview] = useState<{ missionId: string; taskId: string } | null>(null);
  const carousel = reviewMode === "carousel";
  // "Edit draft": the create form, filled in with the draft.
  const [editingId, setEditingIdRaw] = useState<string | null>(null);
  const [flagMissing, setFlagMissing] = useState(false);
  const setEditingId = (id: string | null, flag = false) => { setEditingIdRaw(id); setFlagMissing(flag); };
  const editing = all.find((m) => m.id === editingId) ?? null;
  const [cancelling, setCancelling] = useState<EvMission | null>(null);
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
    // Feedback in toasts, not a notice above the map (the map stays the top feature).
    if (ok.length) toast.success(`Published ${ok.length} ${ok.length === 1 ? "mission" : "missions"}`);
    if (blocked.length) {
      const first = blocked[0].m.id;
      toast.warning(`${blocked.length} ${blocked.length === 1 ? "draft needs" : "drafts need"} more details to publish`, {
        description: blocked.map(({ m, missing }) => `“${m.name}”: ${missing.join(", ")}`).join("; "),
        action: { label: "Edit draft", onClick: () => setEditingId(first, true) },
      });
    }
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
  // Photo review is per task, never in bulk: all of a task's photos are approved or rejected together.
  const decideTask: TaskDecision = (missionId, taskId, decision, reason) => {
    setAll((list) => list.map((m) => {
      if (m.id !== missionId) return m;
      const tasks = m.tasks.map((t) => {
        if (t.id !== taskId) return t;
        return decision === "approved"
          ? { ...t, status: "completed" as const, approved: t.photos, completed: EV_TODAY }
          // Rejected: back to the contractor to take the photos again.
          : { ...t, status: "notStarted" as const, photos: 0, approved: 0, completed: null };
      });
      const done = tasks.every((t) => t.status === "completed");
      const waiting = tasks.some((t) => t.status === "photosUploaded");
      const status: EvStatus = done ? "completed" : waiting ? "photosUploaded" : "inProgress";
      return { ...m, tasks, status, completedDate: done ? EV_TODAY : null };
    }));
    const t = all.find((m) => m.id === missionId)?.tasks.find((x) => x.id === taskId);
    if (carousel) {
      const next = all.find((m) => m.id === missionId)?.tasks.find((x) => x.id !== taskId && x.status === "photosUploaded");
      setReview(next ? { missionId, taskId: next.id } : null);
    }
    if (decision === "approved") toast.success(`Approved ${t?.name ?? "photos"}`, { description: `${plural(t?.photos ?? 0, "photo")} approved` });
    else { toast.success(`Rejected ${t?.name ?? "photos"}`, { description: reason ? `Sent back to the contractor: “${reason}”` : "Sent back to the contractor to retake." }); openMission(null); }
  };
  const bulkDelete = (ids: string[]) => {
    setAll((list) => list.filter((m) => !ids.includes(m.id)));
    toast.success(`Deleted ${plural(ids.length, "draft")}`);
    setSelected(new Set());
  };

  const actions: RowActions = {
    onOpen: openMission,
    onOpenTask: (id, task) => { if (carousel) setReview({ missionId: id, taskId: task }); else { openMission(id); setTaskId(task); } },
    onReview: (id) => {
      const m = all.find((x) => x.id === id);
      const task = m?.tasks.find((t) => t.kind === "photos" && t.status === "photosUploaded") ?? m?.tasks.find((t) => t.kind === "photos" && t.photos > 0);
      if (carousel) { if (task) setReview({ missionId: id, taskId: task.id }); return; }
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

  // "All data": the missions on screen (filters and search applied) as a CSV.
  const downloadAll = () => {
    const cols = ["Mission", "PO number", "Field", "Owner", "Category", "Status", "Tasks done", "Published", "Start date", "Due date", "Completed"];
    const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const rows = visible.map((m) => [m.name, m.poNumber, fieldName(m.field), m.owner ?? "Unassigned", m.category, EV_STATUS[m.status].label,
      `${m.tasks.filter((t) => t.status === "completed").length}/${m.tasks.length}`, m.publishDate ?? "", m.startDate, m.dueDate, m.completedDate ?? ""]);
    const csv = [cols, ...rows].map((r) => r.map((v) => esc(String(v))).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `evenlode-missions-${EV_TODAY.replace(/\//g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success(`Downloaded ${plural(visible.length, "mission")}`, { description: "As a CSV, with the current filters and search." });
  };

  const filterBar = <EvFilterBar all={all} value={filters} onChange={setFilters} query={query} />;
  const mapMatches = all.filter((m) => matchesV2(m, filters)).length;

  return (
    <>
      <div className="flex min-h-screen">
        <EvSidebar collapsed={collapsed} onCollapsedChange={setCollapsed} />
        {/* Platform layout (Dan's example, Remote sensing style): grey page, big title, map and table in one white card. */}
        <main className="flex min-w-0 flex-1 flex-col bg-background-muted">
          <PageHeader
            title={EV_SITE_NAME} back={false} muted onAddMission={() => setCreating(true)}
            actionsBefore={<Button variant="outline" size="sm" onClick={downloadAll}><Icons.Download />All data</Button>}
          />
          {/* Fills the screen up to ~2000px, then side whitespace. */}
          <div className="mx-auto flex w-full max-w-[1960px] flex-col gap-5 p-8 pb-14">
            <h1 className="m-0 text-[28px] leading-9 font-semibold tracking-[-0.5px] text-foreground">Operations evidencing</h1>
            <div className="flex flex-col gap-8 rounded-2xl border border-border bg-background p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <EvMap
              missions={visible} showCompleted openMissionId={openId ?? (focusRequest && all.find((m) => m.id === focusRequest.id)?.field ? focusRequest.id : null)} hoverMissionId={hoverId}
              onOpenMission={focusMission} coverRight={openId ? 440 : 0} fitRequest={fitRequest}
              markerStyle={mapMode} pinTone={pinTone} onHoverMission={setHoverId} onReviewMission={actions.onReview} onAreaChange={setAreaIds}
              statusLegend={{
                selected: filters.statuses, counts: statusCounts,
                onToggle: (s) => setFilters((f) => ({ ...f, statuses: f.statuses.includes(s) ? f.statuses.filter((x) => x !== s) : [...f.statuses, s] })),
                onSet: (statuses) => setFilters((f) => ({ ...f, statuses })),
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
              onReset={!isV2Default(filters) || query ? () => { setFilters(v2Default()); setQuery(""); } : undefined}
            />
            </div>
            <p className="sr-only" aria-live="polite">{visible.length} of {mapMatches} missions shown</p>
          </div>
        </main>
      </div>
      {carousel && (
        <PhotoReview
          mission={review ? all.find((m) => m.id === review.missionId) ?? null : null} taskId={review?.taskId ?? null}
          onTaskChange={(id) => setReview((r) => (r ? { ...r, taskId: id } : r))} onClose={() => setReview(null)} onDecide={decideTask}
        />
      )}
      <EvDrawer
        photosOnly mission={open} taskId={taskId} onOpenTask={setTaskId} onBack={() => setTaskId(null)}
        onClose={() => openMission(null)} onUpdate={update} onTaskDecision={decideTask}
      />
      <BulkActionBar
        selected={selectedMissions} owners={OWNERS}
        onAssign={bulkAssign} onPublish={(ids) => { publish(ids); }} onDelete={bulkDelete}
        onClear={() => setSelected(new Set())}
      />
      <CreateMissionDialog
        open={creating || !!editing} onOpenChange={(o) => { if (!o) { setCreating(false); setEditingId(null); } }} existing={all}
        editing={editing} flagMissing={flagMissing}
        onSave={(m) => {
          setAll((list) => list.map((x) => (x.id === m.id ? m : x)));
          // Published from the edit form: make sure the current filters still show it.
          if (!matchesV2(m, filters)) setFilters((f) => ({ ...f, statuses: f.statuses.includes(m.status) ? f.statuses : [...f.statuses, m.status], fields: [], owners: [], categories: [] }));
          focusMission(m.id);
          toast.success(m.status === "draft" ? `Saved “${m.name}”` : `Published “${m.name}”`);
        }}
        onCreate={(m) => {
          setAll((l) => [m, ...l]);
          // A new mission that the current filters would hide: make sure the user sees it.
          if (!matchesV2(m, filters)) setFilters((f) => ({ ...f, statuses: f.statuses.includes(m.status) ? f.statuses : [...f.statuses, m.status], fields: [], owners: [], categories: [] }));
          setQuery("");
          // Show it in the table (opened and highlighted) instead of a notice above the map.
          focusMission(m.id);
          toast.success(m.status === "draft" ? `Saved “${m.name}” as a draft` : `Published “${m.name}”`);
        }}
      />
      <CancelMissionDialog
        mission={cancelling} onClose={() => setCancelling(null)}
        onConfirm={(id) => { patchMission(id, { status: "cancelled" }); toast.success("Mission cancelled", { description: "It stays in the list as Cancelled." }); }}
      />
    </>
  );
}
