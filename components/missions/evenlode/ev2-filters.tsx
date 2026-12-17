"use client";
import { useState } from "react";
import { Button, Checkbox, Icons, Input, Popover, PopoverContent, PopoverTrigger } from "@/components/ui/renew-earth";
import { EV_STATUS_ORDER, fieldName, type EvMission, type EvStatus } from "./data";
import { matchesSearch, NONE } from "./filters";
import { EV_STATUS, StatusDot } from "./status";

/*
 * v2 filters: always visible (no drawer), as the meeting asked. Status, Field, Owner, Category; PO number
 * is found with the search box (there can be hundreds of POs and fields). Completed is just a status:
 * the default selection leaves out Completed (and Cancelled), like resolved comments in Figma.
 */

export interface V2Filters { statuses: EvStatus[]; fields: string[]; owners: string[]; categories: string[] }
type Group = keyof V2Filters;

export const V2_DEFAULT_STATUSES: EvStatus[] = [...EV_STATUS_ORDER];
export const v2Default = (): V2Filters => ({ statuses: V2_DEFAULT_STATUSES, fields: [], owners: [], categories: [] });
export const isV2Default = (f: V2Filters) =>
  f.fields.length === 0 && f.owners.length === 0 && f.categories.length === 0
  && f.statuses.length === V2_DEFAULT_STATUSES.length && V2_DEFAULT_STATUSES.every((s) => f.statuses.includes(s));

const valueOf = (m: EvMission, g: Group): string => g === "statuses" ? m.status : g === "fields" ? m.field : g === "owners" ? (m.owner ?? NONE) : m.category;

/** Within a group options are OR'd, across groups AND'd. Status is explicit (none selected = none shown); the others are empty = all. */
export function matchesV2(m: EvMission, f: V2Filters, skip?: Group) {
  const ok = (g: Group) => g === skip || (g === "statuses" ? f.statuses.includes(m.status) : f[g].length === 0 || f[g].includes(valueOf(m, g)));
  return (["statuses", "fields", "owners", "categories"] as Group[]).every(ok);
}
export const visibleV2 = (all: EvMission[], f: V2Filters, query: string) => all.filter((m) => matchesV2(m, f) && matchesSearch(m, query));

interface Option { value: string; label: string; count: number; icon?: React.ReactNode; muted?: boolean }

function MultiFilter({ label, options, selected, onChange, searchable, variant = "chip", showCountAlways, changed }: {
  label: string; options: Option[]; selected: string[]; onChange: (v: string[]) => void;
  searchable?: boolean; variant?: "chip" | "header"; showCountAlways?: boolean; changed?: boolean;
}) {
  const [q, setQ] = useState("");
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));
  const toggle = (v: string, on: boolean) => onChange(on ? [...selected, v] : selected.filter((x) => x !== v));
  const active = changed ?? selected.length > 0;
  return (
    <Popover onOpenChange={(o: boolean) => { if (!o) setQ(""); }}>
      <PopoverTrigger asChild>
        {variant === "chip" ? (
          <Button
            variant="outline" size="sm" aria-label={`Filter by ${label}${active ? `, ${selected.length} selected` : ""}`}
            className={`!h-8 !rounded-full !border-border-strong ${active ? "!bg-secondary !text-secondary-foreground" : ""}`}
          >
            {label}
            {(active || showCountAlways) && <span className="rounded-full bg-background px-1.5 text-xs tabular-nums text-foreground">{selected.length}</span>}
            <Icons.ChevronDown className="size-3.5 opacity-60" />
          </Button>
        ) : (
          <button
            type="button" aria-label={`Filter by ${label}${active ? `, ${selected.length} selected` : ""}`}
            className={`relative inline-flex size-6 cursor-pointer items-center justify-center rounded hover:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50 ${active ? "text-primary" : "text-muted-foreground"}`}
          >
            <Icons.Filter className="size-3.5" />
            {active && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary" />}
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="z-50 w-[248px] p-2">
        {searchable && (
          <div className="relative mb-1">
            <Icons.Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={q} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)} placeholder={`Search ${label.toLowerCase()}`}
              aria-label={`Search ${label.toLowerCase()}`} className="!h-8 !pl-8 text-sm"
            />
          </div>
        )}
        <div role="group" aria-label={label} className="flex max-h-[280px] flex-col overflow-y-auto">
          {shown.map((o) => {
            const id = `v2f-${label}-${o.value}`;
            return (
              <div key={o.value} className="flex h-8 items-center gap-2.5 rounded-md px-2 hover:bg-background-muted">
                <Checkbox id={id} checked={selected.includes(o.value)} onCheckedChange={(v: boolean | "indeterminate") => toggle(o.value, v === true)} />
                <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm text-foreground">
                  {o.icon}
                  <span className={`flex-1 truncate ${o.muted ? "text-muted-foreground" : ""}`}>{o.label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{o.count}</span>
                </label>
              </div>
            );
          })}
          {shown.length === 0 && <p className="m-0 px-2 py-3 text-sm text-muted-foreground">No matches</p>}
        </div>
        {selected.length > 0 && !showCountAlways && (
          <button type="button" onClick={() => onChange([])} className="mt-1 w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-xs font-medium text-primary hover:bg-background-muted">
            Clear {label.toLowerCase()}
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

const uniq = (values: string[]) => [...new Set(values)];

/** The four filters, as chips or (variant "header") small filter icons for the table's column headers. */
export function useV2FilterOptions(all: EvMission[], value: V2Filters, query: string) {
  // Counts: missions matching search and the other groups, so every option shows what picking it would add.
  const scope = (g: Group) => all.filter((m) => matchesSearch(m, query) && matchesV2(m, value, g));
  const count = (g: Group, v: string) => scope(g).filter((m) => valueOf(m, g) === v).length;
  const statusOptions: Option[] = EV_STATUS_ORDER.map((s) => ({
    value: s, label: EV_STATUS[s].label, count: count("statuses", s), icon: <StatusDot status={s} size={12} />,
  }));
  const fieldOptions: Option[] = uniq(all.map((m) => m.field)).sort((a, b) => fieldName(a).localeCompare(fieldName(b)))
    .map((f) => ({ value: f, label: fieldName(f), count: count("fields", f) }));
  const owners = uniq(all.map((m) => m.owner).filter((o): o is string => !!o)).sort();
  const ownerOptions: Option[] = [...owners.map((o) => ({ value: o, label: o, count: count("owners", o) })),
    { value: NONE, label: "Unassigned", count: count("owners", NONE), muted: true }];
  const categoryOptions: Option[] = uniq(all.map((m) => m.category).filter(Boolean)).sort()
    .map((c) => ({ value: c, label: c, count: count("categories", c) }));
  return { statusOptions, fieldOptions, ownerOptions, categoryOptions, statusCounts: Object.fromEntries(EV_STATUS_ORDER.map((s) => [s, count("statuses", s)])) as Record<EvStatus, number> };
}

export function EvFilterBar({ all, value, onChange, query, className = "" }: {
  all: EvMission[]; value: V2Filters; onChange: (f: V2Filters) => void; query: string; className?: string;
}) {
  const o = useV2FilterOptions(all, value, query);
  const set = (g: Group) => (v: string[]) => onChange({ ...value, [g]: g === "statuses" ? (v as EvStatus[]) : v });
  return (
    <div role="group" aria-label="Filters" className={`flex flex-wrap items-center gap-2 ${className}`}>
      <MultiFilter label="Status" options={o.statusOptions} selected={value.statuses} onChange={set("statuses")} showCountAlways changed={value.statuses.length !== V2_DEFAULT_STATUSES.length || !V2_DEFAULT_STATUSES.every((x) => value.statuses.includes(x))} />
      <MultiFilter label="Field" options={o.fieldOptions} selected={value.fields} onChange={set("fields")} searchable />
      <MultiFilter label="Owner" options={o.ownerOptions} selected={value.owners} onChange={set("owners")} />
      <MultiFilter label="Category" options={o.categoryOptions} selected={value.categories} onChange={set("categories")} />
      {!isV2Default(value) && (
        <button type="button" onClick={() => onChange(v2Default())} className="cursor-pointer rounded px-1 text-sm font-medium text-primary hover:underline focus-visible:outline-3 focus-visible:outline-ring/50">
          Reset
        </button>
      )}
    </div>
  );
}

/** A filter icon for a table column header (the "filters on the table titles" option). */
export function HeaderFilter({ group, all, value, onChange, query }: {
  group: Group; all: EvMission[]; value: V2Filters; onChange: (f: V2Filters) => void; query: string;
}) {
  const o = useV2FilterOptions(all, value, query);
  const cfg = {
    statuses: { label: "Status", options: o.statusOptions }, fields: { label: "Field", options: o.fieldOptions, searchable: true },
    owners: { label: "Owner", options: o.ownerOptions }, categories: { label: "Category", options: o.categoryOptions },
  }[group] as { label: string; options: Option[]; searchable?: boolean };
  return (
    <MultiFilter
      variant="header" label={cfg.label} options={cfg.options} searchable={cfg.searchable} selected={value[group]}
      onChange={(v) => onChange({ ...value, [group]: group === "statuses" ? (v as EvStatus[]) : v })}
      showCountAlways={group === "statuses"} changed={group === "statuses" ? !isV2Default(value) : undefined}
    />
  );
}
