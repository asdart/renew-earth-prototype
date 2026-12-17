"use client";
import { useMemo, useState } from "react";
import {
  Alert, AlertDescription, Badge, Button, Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, Icons, Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarHeader, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem, SidebarProvider, Tabs, TabsList, TabsTrigger,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "../asset-icon";
import type { Season } from "../data";
import { Feather, ListChecks, Mountain } from "../lucide-extra";
import { CURRENT_MISSIONS, MEMBERS, PHOTOS_AWAITING_REVIEW, SEASONS, isOverdue, needsAction } from "./current-data";
import { CurrentMap } from "./current-map";
import { CurrentMissionsTable } from "./current-missions-table";

/* The current Staging page, rebuilt in code from screenshots so it can be compared with the new design. */

const NAV = [
  { label: "Customers", icon: <Icons.Users />, chevron: true },
  { label: "Monitoring Events", icon: <AssetIcon name="icon-calendar-days.svg" /> },
  { label: "Monitoring Events Analysis", icon: <AssetIcon name="icon-file-search.svg" /> },
  { label: "Registry", icon: <AssetIcon name="icon-badge-check.svg" /> },
  { label: "Taxonomies", icon: <Icons.TreePine />, chevron: true },
];

/** The current page's sidebar. Collapsed, it's a 72px icon rail with the Renew mark, like Staging. */
function CurrentSidebar({ collapsed, onCollapsedChange }: { collapsed: boolean; onCollapsedChange: (c: boolean) => void }) {
  const toggle = (
    <Button
      variant="ghost" size="icon" className="!size-8 !p-0"
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}
      onClick={() => onCollapsedChange(!collapsed)}
    >
      <AssetIcon name="icon-panel-left.svg" />
    </Button>
  );
  return (
    <aside
      className={`sticky top-11 z-20 h-[calc(100vh-2.75rem)] flex-none transition-[width] duration-200 motion-reduce:transition-none max-md:hidden ${
        collapsed ? "w-[72px]" : "w-64"
      }`}
    >
      <SidebarProvider className="h-full !min-h-0">
        <Sidebar collapsible="none" className="h-full !w-full border-r border-sidebar-border bg-sidebar">
          <SidebarHeader className={`relative border-b border-sidebar-border py-4 ${collapsed ? "mx-3 px-0" : "px-4"}`}>
            {collapsed ? (
              <div className="flex justify-center">
                <AssetIcon name="renew-mark.svg" size={32} className="block" />
                {/* As on Staging: the expand button sits just outside the rail. */}
                <div className="absolute top-1/2 left-[calc(100%+20px)] -translate-y-1/2">{toggle}</div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <AssetIcon name="renew-logo.svg" width={94.6667} height={20} className="block" />
                {toggle}
              </div>
            )}
          </SidebarHeader>
          <SidebarContent className={`gap-4 pt-4 ${collapsed ? "items-center px-0" : "p-2"}`}>
            <button
              aria-label={collapsed ? "All Customers, 8 customers" : undefined}
              className={`flex cursor-pointer items-center gap-3 rounded-md text-left hover:bg-hover-neutral ${collapsed ? "p-0" : "w-full p-2"}`}
            >
              <span className={`flex items-center justify-center rounded-lg bg-primary text-primary-foreground ${collapsed ? "size-10" : "size-9"}`}>
                <Icons.Users className="size-4" />
              </span>
              {!collapsed && (
                <>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-medium text-sidebar-foreground">All Customers</span>
                    <span className="text-xs text-muted-foreground">8 customers</span>
                  </span>
                  <Icons.ChevronsUpDown className="size-4" />
                </>
              )}
            </button>
            <SidebarGroup className={collapsed ? "!w-auto !p-0" : "!px-0"}>
              <SidebarMenu className={collapsed ? "items-center gap-1" : ""}>
                {NAV.map((n) => (
                  <SidebarMenuItem key={n.label}>
                    <SidebarMenuButton
                      isActive={n.label === "Monitoring Events"}
                      tooltip={collapsed ? n.label : undefined}
                      aria-label={collapsed ? n.label : undefined}
                      className={`text-sm data-[active=true]:bg-secondary data-[active=true]:font-normal ${
                        collapsed ? "!size-10 justify-center rounded-lg !p-0" : "h-10 data-[active=true]:rounded-lg"
                      }`}
                    >
                      {n.icon}
                      {!collapsed && <span className="flex-1">{n.label}</span>}
                      {!collapsed && n.chevron && <Icons.ChevronRight className="size-4" />}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className={`mt-auto ${collapsed ? "items-center px-0 py-3" : "p-2"}`}>
            <SidebarMenuButton
              size="lg" aria-label={collapsed ? "Andre Admin" : undefined}
              className={collapsed ? "!size-10 justify-center !p-0" : "h-auto gap-3 p-2"}
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-sm font-medium">AA</span>
              {!collapsed && <span className="flex-1 text-sm font-medium">Andre Admin</span>}
              {!collapsed && <Icons.ChevronsUpDown className="size-4" />}
            </SidebarMenuButton>
          </SidebarFooter>
        </Sidebar>
      </SidebarProvider>
    </aside>
  );
}

const METRIC_FILTERS = [
  { label: "Habitat", icon: <Mountain /> },
  { label: "Plants", icon: <Icons.Leaf className="size-4" /> },
  { label: "Birds", icon: <Feather /> },
  { label: "Invertebrates", icon: <Icons.Bug className="size-4" /> },
];

/** The filter chips: outline pills; Needs action / Overdue carry a count. */
function FilterChip({ children, pressed, onClick }: { children: React.ReactNode; pressed?: boolean; onClick?: () => void }) {
  return (
    <Button
      variant="outline" aria-pressed={pressed} onClick={onClick}
      className={`!h-9 !border-border-strong !px-3 !text-sm ${pressed ? "!bg-secondary" : ""}`}
    >
      {children}
    </Button>
  );
}

export function CurrentVersionPage() {
  const [season, setSeason] = useState<Season>("year-round");
  const [query, setQuery] = useState("");
  const [onlyNeedsAction, setOnlyNeedsAction] = useState(false);
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [baseMap, setBaseMap] = useState<"satellite" | "map">("satellite");
  const [expandAll, setExpandAll] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const seasonInfo = SEASONS.find((s) => s.value === season)!;
  const all = CURRENT_MISSIONS[season];
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((m) =>
      (!onlyNeedsAction || needsAction(m)) && (!onlyOverdue || isOverdue(m)) && (!q || m.name.toLowerCase().includes(q)));
  }, [all, query, onlyNeedsAction, onlyOverdue]);

  return (
    <div className="flex min-h-screen bg-background-muted">
      <CurrentSidebar collapsed={collapsed} onCollapsedChange={setCollapsed} />
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Breadcrumb bar */}
        <div className={`flex h-16 items-center justify-between pr-5 text-sm ${collapsed ? "pl-16" : "pl-5"}`}>
          <nav aria-label="Breadcrumb" className="flex items-center gap-3 text-muted-foreground">
            <a href="#" className="hover:text-foreground">All customers</a>
            <Icons.ChevronRight className="size-4" />
            <a href="#" className="hover:text-foreground">Monitoring Events</a>
            <Icons.ChevronRight className="size-4" />
            <span className="text-foreground" aria-current="page">Ornithology House Daria</span>
          </nav>
          <Button variant="ghost" size="icon" className="!size-8 !p-0" aria-label="Task list"><ListChecks /></Button>
        </div>

        <div className="flex flex-col bg-background px-10 pb-10 max-md:px-4">
          {/* Title row */}
          <div className="flex items-center gap-4 border-b border-border py-8">
            <Button variant="ghost" size="icon" className="!size-8 !p-0" aria-label="Back"><Icons.ChevronLeft /></Button>
            <h1 className="m-0 text-[30px] leading-9 font-bold tracking-tight text-foreground">Ornithology House Daria</h1>
            <Badge variant="success" type="subtle">Active</Badge>
            <div className="ml-auto flex items-center gap-2">
              <Button variant="outline" className="!h-10 !border-border-strong"><Icons.Users />Members ({MEMBERS})</Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="!size-10 !border-border-strong" aria-label="More options">
                    <Icons.MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end"><DropdownMenuItem>Edit monitoring event</DropdownMenuItem></DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Photos awaiting review */}
          <Alert variant="warning" className="mt-7 flex items-center gap-3 !border-[#fde68a] !bg-[#fefce8] !py-4 !text-[#a16207]">
            <Icons.Camera className="size-5" />
            <AlertDescription className="flex-1 text-sm font-medium !text-[#a16207]">
              {PHOTOS_AWAITING_REVIEW} photos awaiting review
            </AlertDescription>
            <Button variant="outline" size="sm" className="!border-[#f5c96b] !text-[#b45309]">
              Start review <Icons.ArrowRight />
            </Button>
          </Alert>

          {/* Season tabs */}
          <Tabs value={season} onValueChange={(v: string) => setSeason(v as Season)} className="mt-7">
            <TabsList className="h-11 gap-2 bg-transparent p-0">
              {SEASONS.map((s) => (
                <TabsTrigger key={s.value} value={s.value} className="rounded-md px-7 py-2 text-sm font-medium">
                  {s.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="mt-5 flex items-center gap-3">
            <h2 className="m-0 text-xl font-semibold text-foreground">{seasonInfo.label}</h2>
            <span className="rounded-md border border-border px-2.5 py-1 text-sm text-foreground">{seasonInfo.range}</span>
            <span className="text-sm text-muted-foreground">
              {seasonInfo.events} sampling event{seasonInfo.events === 1 ? "" : "s"}
            </span>
          </div>

          <div className="mt-4 flex items-center gap-1">
            <Checkbox aria-label="Select all missions" />
            <Icons.ChevronDown className="size-4" aria-hidden />
          </div>

          {/* Filters */}
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            {METRIC_FILTERS.map((f) => <FilterChip key={f.label}>{f.icon}{f.label}</FilterChip>)}
            <FilterChip><Icons.Filter className="size-4" />Status</FilterChip>
            <FilterChip pressed={onlyNeedsAction} onClick={() => setOnlyNeedsAction((v) => !v)}>
              Needs action <Badge variant="warning" type="subtle" size="sm">{all.filter(needsAction).length}</Badge>
            </FilterChip>
            <FilterChip pressed={onlyOverdue} onClick={() => setOnlyOverdue((v) => !v)}>
              Overdue <Badge variant="destructive" type="subtle" size="sm">{all.filter(isOverdue).length}</Badge>
            </FilterChip>
            <div className="relative w-[300px]">
              <input
                type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search missions, tasks" aria-label="Search missions, tasks"
                className="h-9 w-full rounded-full border border-border-strong bg-background pr-9 pl-4 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              />
              <Icons.Search className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-foreground" />
            </div>
          </div>

          <div className="mt-5">
            <CurrentMap missions={all} season={season} baseMap={baseMap} onBaseMapChange={setBaseMap} />
          </div>

          <div className="mt-5 flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => setExpandAll((v) => !v)} className="!text-muted-foreground">
              <Icons.ChevronsUpDown />
              {expandAll ? "Collapse all" : "Expand all"}
            </Button>
          </div>

          <CurrentMissionsTable rows={rows} expandAll={expandAll} />
        </div>
      </main>
    </div>
  );
}
