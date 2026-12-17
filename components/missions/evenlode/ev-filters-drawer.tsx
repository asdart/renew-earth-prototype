"use client";
import { useState } from "react";
import {
  Badge, Button, Checkbox, Label, Separator, Sheet, SheetClose, SheetContent, SheetDescription,
  SheetFooter, SheetHeader, SheetTitle, SheetTrigger,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "../asset-icon";
import { EV_STATUS_ORDER, fieldName, type EvMission } from "./data";
import { countEvFilters, EV_EMPTY_FILTERS, matchesEvFilters, NONE, type EvFilters } from "./filters";
import { EV_STATUS, StatusDot } from "./status";

/* The filters drawer, as in the other new-design views, with Evenlode's groups:
   status, field, owner, category. (No Metric, no "Needs action".) */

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

function FilterOption({ id, label, icon, count, checked, onCheckedChange, muted }: {
  id: string; label: string; icon?: React.ReactNode; count: number; checked: boolean;
  onCheckedChange: (checked: boolean) => void; muted?: boolean;
}) {
  return (
    <div className="flex h-9 items-center gap-3 rounded-md px-2 hover:bg-background-muted">
      <Checkbox id={id} checked={checked} onCheckedChange={(v: boolean | "indeterminate") => onCheckedChange(v === true)} />
      <Label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm font-normal text-foreground">
        {icon}
        <span className={`flex-1 truncate ${muted ? "text-muted-foreground" : ""}`}>{label}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
      </Label>
    </div>
  );
}

const uniq = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));

/** `missions` are the ones in scope (search and "Show completed" applied); counts come from them. */
export function EvFiltersDrawer({ value, onApply, missions }: {
  value: EvFilters;
  onApply: (f: EvFilters) => void;
  missions: EvMission[];
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<EvFilters>(value);
  const applied = countEvFilters(value);
  const resultCount = missions.filter((m) => matchesEvFilters(m, draft)).length;
  const set = <K extends keyof EvFilters>(key: K, v: EvFilters[K][number], on: boolean) =>
    setDraft((d) => ({ ...d, [key]: toggle(d[key] as string[], v as string, on) }));

  const fields = uniq(missions.map((m) => m.field)).sort((a, b) => fieldName(a).localeCompare(fieldName(b)));
  const owners = uniq(missions.map((m) => m.owner ?? NONE).filter((o) => o !== NONE));
  const categories = uniq(missions.map((m) => m.category));
  const n = (pred: (m: EvMission) => boolean) => missions.filter(pred).length;

  return (
    <Sheet open={open} onOpenChange={(o: boolean) => { if (o) setDraft(value); setOpen(o); }}>
      <SheetTrigger asChild>
        <Button variant="outline" className="!h-9 !border-border-strong" aria-label={applied ? `Filter by, ${applied} applied` : "Filter by"}>
          <AssetIcon name="icon-list-filter.svg" />
          Filter by
          {applied > 0 && <Badge size="sm" className="tabular-nums">{applied}</Badge>}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="!w-[400px] !max-w-full gap-0 border-l border-sidebar-border bg-background p-0 [&>button:last-child]:hidden">
        <SheetHeader className="flex h-12 flex-row items-center justify-between gap-2 border-b border-border bg-background !px-4 !py-2">
          <SheetTitle className="text-sm leading-5 font-semibold text-sidebar-foreground">Filters</SheetTitle>
          <SheetDescription className="sr-only">Choose which missions to show on the map and in the table</SheetDescription>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" className="!size-7 !p-0" aria-label="Close filters">
              <AssetIcon name="icon-x.svg" size={20} />
            </Button>
          </SheetClose>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          <FilterGroup id="ev-filter-status" title="Status">
            {EV_STATUS_ORDER.map((s) => (
              <FilterOption
                key={s} id={`ev-filter-status-${s}`} label={EV_STATUS[s].label}
                icon={<StatusDot status={s} />}
                count={n((m) => m.status === s)} checked={draft.statuses.includes(s)}
                onCheckedChange={(on) => set("statuses", s, on)}
              />
            ))}
          </FilterGroup>
          <Separator />
          <FilterGroup id="ev-filter-field" title="Field">
            {fields.map((f) => (
              <FilterOption key={f} id={`ev-filter-field-${f}`} label={fieldName(f)} count={n((m) => m.field === f)}
                checked={draft.fields.includes(f)} onCheckedChange={(on) => set("fields", f, on)} />
            ))}
          </FilterGroup>
          <Separator />
          <FilterGroup id="ev-filter-owner" title="Owner">
            {owners.map((o) => (
              <FilterOption key={o} id={`ev-filter-owner-${o}`} label={o} count={n((m) => m.owner === o)}
                checked={draft.owners.includes(o)} onCheckedChange={(on) => set("owners", o, on)} />
            ))}
            <FilterOption id="ev-filter-owner-none" label="Unassigned" muted count={n((m) => !m.owner)}
              checked={draft.owners.includes(NONE)} onCheckedChange={(on) => set("owners", NONE, on)} />
          </FilterGroup>
          <Separator />
          <FilterGroup id="ev-filter-category" title="Category">
            {categories.map((c) => (
              <FilterOption key={c} id={`ev-filter-category-${c}`} label={c} count={n((m) => m.category === c)}
                checked={draft.categories.includes(c)} onCheckedChange={(on) => set("categories", c, on)} />
            ))}
          </FilterGroup>
        </div>

        <SheetFooter className="flex flex-row items-center justify-between gap-2 border-t border-border !p-4">
          <Button variant="ghost" disabled={countEvFilters(draft) === 0} onClick={() => setDraft(EV_EMPTY_FILTERS)}>Clear all</Button>
          <Button onClick={() => { onApply(draft); setOpen(false); }}>
            {resultCount === 1 ? "Show 1 mission" : `Show ${resultCount} missions`}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
