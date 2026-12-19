"use client";
import { useMemo, useState } from "react";
import { Toaster, TooltipProvider } from "@/components/ui/renew-earth";
import { AppSidebar } from "./app-sidebar";
import { CompareBar, useVersion, type FilterPlacement } from "./compare-bar";
import { CurrentVersionPage } from "./current/current-version-page";
import { EvenlodePage } from "./evenlode/evenlode-page";
import { Evenlode2Page } from "./evenlode/ev2-page";
import { Evenlode2Page as Evenlode4Page } from "./evenlode4/ev2-page";
import { missions, type Mission, type Season } from "./data";
import { EMPTY_FILTERS, matchesFilters, type MissionFilters } from "./filters";
import { MissionDrawer } from "./mission-drawer";
import { MissionMap, type MapFocus } from "./mission-map";
import { MissionsTable, type MissionPatch } from "./missions-table";
import { MissionsToolbar } from "./missions-toolbar";
import { PageHeader } from "./page-header";
import { tasksOf } from "./tasks";

/** The version switcher strip. Off while only Evenlode v7 is shown. */
const SHOW_COMPARE = false;

export default function MissionAdminPage() {
  const [version, setVersion] = useVersion();
  const [placement, setPlacement] = useState<FilterPlacement>("table");
  const [active, setActive] = useState("Monitoring Events");
  const [collapsed, setCollapsed] = useState(false);
  const [season, setSeason] = useState<Season>("year-round");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<MissionFilters>(EMPTY_FILTERS);
  const [allMissions, setAllMissions] = useState(missions);
  // "New design + mission tasks": each mission's tasks open in a dropdown under its row.
  // "New design + side panel": clicking a mission opens a side panel with its details and tasks.
  // Both highlight the mission (parcel + task points) on the map.
  const withTasks = version === "tasks";
  const withPanel = version === "new";
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [lastExpanded, setLastExpanded] = useState<string | null>(null);
  const [drawerId, setDrawerIdRaw] = useState<string | null>(null);
  // The task open in the side panel in place of its mission (null = showing the mission).
  const [drawerTaskId, setDrawerTaskId] = useState<string | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const setDrawerId = (id: string | null) => { setDrawerIdRaw(id); setDrawerTaskId(null); };
  // A click on the map opens the mission it belongs to: a pin is a task's point, a field is a parcel.
  // Missions in the current season come first (a point can be surveyed in more than one season).
  const openFromMap = (target: { point: string } | { parcel: string }): boolean => {
    const inSeason = (m: Mission) => m.season === season || m.season === "year-round";
    const matches = "point" in target
      ? allMissions.filter((m) => tasksOf(m.id).some((t) => t.point === target.point))
      : allMissions.filter((m) => m.fieldId === target.parcel);
    const mission = matches.find(inSeason) ?? matches[0];
    if (!mission) return false;
    setDrawerId(mission.id);
    setFitRequest((n) => n + 1); // zoom to it even if it's the mission already open
    return true;
  };
  const [hoverPoint, setHoverPoint] = useState<string | null>(null);
  const toggleExpanded = (id: string) => {
    setExpanded((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      setLastExpanded(n.has(id) ? id : [...n].pop() ?? null);
      return n;
    });
  };
  // The map follows the open side panel, or the last expanded mission: its parcel and its tasks' points.
  const focusId = withPanel ? drawerId : withTasks ? lastExpanded : null;
  const focusMission = allMissions.find((m) => m.id === focusId) ?? null;
  // With a task open in the side panel, the map narrows to that task's point.
  const focusTask = withPanel && drawerTaskId && focusMission
    ? tasksOf(focusMission.id).find((t) => t.id === drawerTaskId) ?? null
    : null;
  const mapFocus: MapFocus | null = focusMission
    ? {
        parcel: focusMission.fieldId || null,
        points: focusTask
          ? (focusTask.point ? [focusTask.point] : [])
          : [...new Set(tasksOf(focusMission.id).map((t) => t.point).filter((p): p is string => !!p))],
        coverRight: withPanel && drawerId ? 440 : 0, // the side panel's width
        fitRequest,
        pointsOnly: !!focusTask,
      }
    : null;

  const updateMission = (id: string, patch: MissionPatch) =>
    setAllMissions((all) => all.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allMissions.filter((m) =>
      m.season === season &&
      matchesFilters(m, filters) &&
      (!q || [m.name, m.metric, m.fieldId, m.poNumber, m.category, m.owner ?? ""].some((v) => v.toLowerCase().includes(q))));
  }, [allMissions, season, query, filters]);

  return (
    <TooltipProvider>
      {/* Compare bar hidden: only v7 is shown. Set SHOW_COMPARE to bring it back (and restore the 44px offsets). */}
      {SHOW_COMPARE && <CompareBar version={version} onVersionChange={setVersion} placement={placement} onPlacementChange={setPlacement} />}
      {version === "current" && <CurrentVersionPage />}
      {/* Evenlode: its own page and data. The key gives the empty state a fresh page. */}
      {version === "evenlode4" && <Evenlode4Page key={version} placement={placement} />}
      {version === "evenlode5" && <Evenlode4Page key={version} placement={placement} pinTone="pastel" />}
      {version === "evenlode6" && <Evenlode4Page key={version} placement={placement} reviewMode="carousel" />}
      {version === "evenlode7" && <Evenlode4Page key={version} placement={placement} mobileNav="layers" />}
      {version === "evenlode2" && <Evenlode2Page key={version} placement={placement} />}
      {version === "evenlode3" && <Evenlode2Page key={version} placement={placement} mapMode="pills" />}
      {(version === "evenlode" || version === "evenlode-empty") && <EvenlodePage key={version} empty={version === "evenlode-empty"} />}
      {/* The new design stays mounted while another version is shown, so the map and filters keep their state. */}
      <div className={`flex min-h-screen ${version === "current" || version.startsWith("evenlode") ? "hidden" : ""}`}>
        <AppSidebar active={active} onNavigate={setActive} collapsed={collapsed} onCollapsedChange={setCollapsed} />
        <main className="flex min-w-0 flex-1 flex-col">
          <PageHeader />
          <div className="mx-auto flex w-full max-w-[1152px] flex-col gap-4 p-6 pb-14 max-md:p-4">
            <MissionsToolbar season={season} onSeasonChange={setSeason} query={query} onQueryChange={setQuery} filters={filters} onFiltersChange={setFilters} />
            <div className="mb-4">
              <MissionMap
                season={season} focus={mapFocus} hoverPoint={withTasks || withPanel ? hoverPoint : null}
                onOpenMission={withPanel ? openFromMap : undefined}
              />
            </div>
            <MissionsTable
              rows={rows} selected={selected} onSelectedChange={setSelected} onUpdate={updateMission}
              tasks={withTasks ? { expanded, onToggle: toggleExpanded, onExpandAll: (all) => { setExpanded(all ? new Set(rows.map((r) => r.id)) : new Set()); setLastExpanded(null); }, onHoverPoint: setHoverPoint } : undefined}
              onOpenMission={withPanel ? setDrawerId : undefined}
              readOnly={withPanel}
              openMissionId={withPanel ? drawerId : null}
            />
          </div>
        </main>
      </div>
      {withPanel && (
        <MissionDrawer
          mission={allMissions.find((m) => m.id === drawerId) ?? null}
          taskId={drawerTaskId}
          onOpenTask={(id) => { setHoverPoint(null); setDrawerTaskId(id); }}
          onBack={() => { setHoverPoint(null); setDrawerTaskId(null); }}
          onClose={() => setDrawerId(null)} onUpdate={updateMission} onHoverPoint={setHoverPoint}
        />
      )}
      <Toaster />
    </TooltipProvider>
  );
}
