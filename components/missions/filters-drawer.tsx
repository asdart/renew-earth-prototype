"use client";
import { useState } from "react";
import {
  Badge, Button, Checkbox, Icons, Label, Separator, Sheet, SheetClose, SheetContent, SheetDescription,
  SheetFooter, SheetHeader, SheetTitle, SheetTrigger,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "./asset-icon";
import { STATUS, type Metric, type Mission, type MissionStatus } from "./data";
import { countFilters, EMPTY_FILTERS, matchesFilters, type Attention, type MissionFilters } from "./filters";
import { Feather, Mountain } from "./lucide-extra";

const METRICS: { value: Metric; icon: React.ReactNode }[] = [
  { value: "Habitat", icon: <Mountain /> },
  { value: "Plants", icon: <Icons.Leaf className="size-4" /> },
  { value: "Birds", icon: <Feather /> },
  { value: "Invertebrates", icon: <Icons.Bug className="size-4" /> },
  { value: "Iconic", icon: <Icons.Camera className="size-4" /> },
];

const ATTENTION: { value: Attention; label: string; badge: "warning" | "destructive" }[] = [
  { value: "needsAction", label: "Needs action", badge: "warning" },
  { value: "overdue", label: "Overdue", badge: "destructive" },
];

function toggle<T>(list: T[], value: T, on: boolean) {
  return on ? [...list, value] : list.filter((v) => v !== value);
}

function FilterGroup({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-0.5 px-2 py-3">
      <p id={id} className="m-0 mb-1 px-2 text-xs font-medium text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

function FilterOption({ id, label, icon, count, countBadge, checked, onCheckedChange }: {
  id: string;
  label: string;
  icon?: React.ReactNode;
  count: number;
  countBadge?: "warning" | "destructive";
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex h-9 items-center gap-3 rounded-md px-2 hover:bg-background-muted">
      <Checkbox id={id} checked={checked} onCheckedChange={(v: boolean | "indeterminate") => onCheckedChange(v === true)} />
      <Label htmlFor={id} className="flex flex-1 cursor-pointer items-center gap-2 text-sm font-normal text-foreground">
        {icon && <span className="flex text-foreground" aria-hidden>{icon}</span>}
        <span className="flex-1">{label}</span>
        {countBadge
          ? <Badge variant={countBadge} type="subtle" size="sm" className="tabular-nums">{count}</Badge>
          : <span className="text-xs text-muted-foreground tabular-nums">{count}</span>}
      </Label>
    </div>
  );
}

/** "Filter by" in the toolbar, opening the filters drawer from the right. */
/** `missions` are the ones in scope (the selected season); counts and the result total come from them. */
export function FiltersDrawer({ value, onApply, missions }: {
  value: MissionFilters;
  onApply: (f: MissionFilters) => void;
  missions: Mission[];
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<MissionFilters>(value);
  const applied = countFilters(value);
  const resultCount = missions.filter((m) => matchesFilters(m, draft)).length;

  const onOpenChange = (o: boolean) => {
    if (o) setDraft(value); // start from what's applied; closing without applying discards changes
    setOpen(o);
  };
  const apply = () => {
    onApply(draft);
    setOpen(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <Button variant="outline" className="!h-9 !border-border-strong" aria-label={applied ? `Filter by, ${applied} applied` : "Filter by"}>
          <AssetIcon name="icon-list-filter.svg" />
          Filter by
          {applied > 0 && <Badge size="sm" className="tabular-nums">{applied}</Badge>}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="!w-[400px] !max-w-full gap-0 border-l border-sidebar-border bg-background p-0 [&>button:last-child]:hidden"
      >
        <SheetHeader className="flex h-12 flex-row items-center justify-between gap-2 border-b border-border bg-background !px-4 !py-2">
          <SheetTitle className="text-sm leading-5 font-semibold text-sidebar-foreground">Filters</SheetTitle>
          <SheetDescription className="sr-only">Choose which missions to show</SheetDescription>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" className="!size-7 !p-0" aria-label="Close filters">
              <AssetIcon name="icon-x.svg" size={20} />
            </Button>
          </SheetClose>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          <FilterGroup id="filter-group-metric" title="Metric">
            {METRICS.map((m) => (
              <FilterOption
                key={m.value} id={`filter-metric-${m.value}`} label={m.value} icon={m.icon}
                count={missions.filter((x) => x.metric === m.value).length}
                checked={draft.metrics.includes(m.value)}
                onCheckedChange={(on) => setDraft((d) => ({ ...d, metrics: toggle(d.metrics, m.value, on) }))}
              />
            ))}
          </FilterGroup>
          <Separator />
          <FilterGroup id="filter-group-status" title="Status">
            {(Object.keys(STATUS) as MissionStatus[]).map((s) => (
              <FilterOption
                key={s} id={`filter-status-${s}`} label={STATUS[s].label}
                icon={<span className="m-1 size-2 rounded-full" style={{ background: STATUS[s].color }} />}
                count={missions.filter((x) => x.status === s).length}
                checked={draft.statuses.includes(s)}
                onCheckedChange={(on) => setDraft((d) => ({ ...d, statuses: toggle(d.statuses, s, on) }))}
              />
            ))}
          </FilterGroup>
          <Separator />
          <FilterGroup id="filter-group-attention" title="Attention">
            {ATTENTION.map((a) => (
              <FilterOption
                key={a.value} id={`filter-attention-${a.value}`} label={a.label}
                count={missions.filter((x) => x[a.value]).length} countBadge={a.badge}
                checked={draft.attention.includes(a.value)}
                onCheckedChange={(on) => setDraft((d) => ({ ...d, attention: toggle(d.attention, a.value, on) }))}
              />
            ))}
          </FilterGroup>
        </div>

        <SheetFooter className="flex flex-row items-center justify-between gap-2 border-t border-border !p-4">
          <Button variant="ghost" disabled={countFilters(draft) === 0} onClick={() => setDraft(EMPTY_FILTERS)}>
            Clear all
          </Button>
          <Button onClick={apply}>
            {resultCount === 1 ? "Show 1 mission" : `Show ${resultCount} missions`}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
