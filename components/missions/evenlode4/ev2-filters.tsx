"use client";
import { useState } from "react";
import { Button, Checkbox, Icons, Input, Popover, PopoverContent, PopoverTrigger } from "@/components/ui/renew-earth";
import { EV_STATUS_ORDER, fieldByParcel, fieldName, type EvMission, type EvStatus } from "./data";
import { matchesSearch, NONE } from "./filters";
import { EV_STATUS, StatusDot } from "./status";

/*
 * v2 filters: always visible (no drawer), as the meeting asked. Status, Field, Owner, Category; PO number
 * is found with the search box (there can be hundreds of POs and fields). Completed is just a status:
 * the default selection leaves out Completed (and Cancelled), like resolved comments in Figma.
 */

/**
 * Every filter starts with all its options ticked; the user unticks what they don't want.
 * statuses: the ticked statuses. fields / owners / categories: the UNticked values (empty = all ticked),
 * so a new field, owner or category shows up ticked without touching the filters.
 */
export interface V2Filters { statuses: EvStatus[]; fields: string[]; owners: string[]; categories: string[] }
type Group = keyof V2Filters;

export const V2_DEFAULT_STATUSES: EvStatus[] = EV_STATUS_ORDER.filter((s) => s !== "completed" && s !== "cancelled");
export const v2Default = (): V2Filters => ({ statuses: V2_DEFAULT_STATUSES, fields: [], owners: [], categories: [] });
export const isV2Default = (f: V2Filters) =>
  f.fields.length === 0 && f.owners.length === 0 && f.categories.length === 0
  && f.statuses.length === V2_DEFAULT_STATUSES.length && V2_DEFAULT_STATUSES.every((s) => f.statuses.includes(s));

const valueOf = (m: EvMission, g: Group): string => g === "statuses" ? m.status : g === "fields" ? m.field : g === "owners" ? (m.owner ?? NONE) : m.category;

/** Within a group options are OR'd, across groups AND'd. Status lists what's ticked; the others list what's unticked. */
export function matchesV2(m: EvMission, f: V2Filters, skip?: Group) {
  const ok = (g: Group) => g === skip || (g === "statuses" ? f.statuses.includes(m.status) : !f[g].includes(valueOf(m, g)));
  return (["statuses", "fields", "owners", "categories"] as Group[]).every(ok);
}
export const visibleV2 = (all: EvMission[], f: V2Filters, query: string) => all.filter((m) => matchesV2(m, f) && matchesSearch(m, query));

interface Option { value: string; label: string; count: number; icon?: React.ReactNode; muted?: boolean; hint?: string }

/*
 * A filter chip (or column-header icon) with a popover list of options:
 * - optional search that also matches each option's hint (e.g. a field's ID, "EV-01"); no heavy focus ring;
 * - whole rows are clickable, with hover; checkboxes keep a visible border;
 * - ticked options are listed first (ordered when the popover opens, so rows don't jump while you tick);
 * - counts have a "N missions" tooltip; a footer has Select all and Clear;
 * - the chip names a single choice ("Field · Mill Ground") or counts several ("Field · 2").
 */
function MultiFilter({ label, noun, options, selected, onChange, searchable, variant = "chip", showCountAlways, changed, note, onReset }: {
  label: string; options: Option[]; selected: string[]; onChange: (v: string[]) => void;
  /** Plural used in the search placeholder and empty state ("fields"). */
  noun?: string;
  searchable?: boolean; variant?: "chip" | "header"; showCountAlways?: boolean; changed?: boolean;
  /** A short note under the list (e.g. which options are left out). */
  note?: string;
  /** Status: "Reset" back to the default selection instead of clearing. */
  onReset?: () => void;
}) {
  const [q, setQ] = useState("");
  const [order, setOrder] = useState<string[]>([]);
  const plural = noun ?? `${label.toLowerCase()}s`;
  const needle = q.trim().toLowerCase();
  const rank = (v: string) => { const i = order.indexOf(v); return i === -1 ? Infinity : i; };
  const shown = options
    .filter((o) => !needle || o.label.toLowerCase().includes(needle) || o.hint?.toLowerCase().includes(needle))
    .sort((x, y) => rank(x.value) - rank(y.value));
  const toggle = (v: string, on: boolean) => onChange(on ? [...selected, v] : selected.filter((x) => x !== v));
  const active = changed ?? selected.length > 0;
  const single = active && !showCountAlways && selected.length === 1 ? options.find((o) => o.value === selected[0]) : undefined;
  const allSelected = options.length > 0 && options.every((o) => selected.includes(o.value));
  return (
    <Popover onOpenChange={(o: boolean) => {
      if (o) setOrder(options.filter((x) => selected.includes(x.value)).map((x) => x.value)); // ticked first, frozen while open
      else setQ("");
    }}>
      <PopoverTrigger asChild>
        {variant === "chip" ? (
          <Button
            variant="outline" size="sm" aria-label={`Filter by ${label}${active ? `, ${selected.length} selected` : ""}`}
            className={`!h-8 !max-w-[240px] !rounded-full ${active ? "!border-[color-mix(in_srgb,var(--primary)_30%,transparent)] !bg-secondary !text-secondary-foreground" : ""}`}
          >
            {label}
            {single ? (
              <span className="min-w-0 truncate font-normal">· {single.label}</span>
            ) : (active || showCountAlways) && (
              <span className="rounded-full bg-background px-1.5 text-xs tabular-nums text-foreground">{selected.length}</span>
            )}
            <Icons.ChevronDown className="size-3.5 flex-none opacity-60" />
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
      {/* Always below the chip: unticking can shrink the table (and the page), which would otherwise flip it above. */}
      <PopoverContent align="start" side="bottom" sideOffset={6} avoidCollisions={false} className="z-50 flex w-[264px] flex-col overflow-hidden !p-0">
        {searchable && (
          <div className="relative border-b border-border p-2">
            <Icons.Search className="pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={q} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)} placeholder={`Search ${plural}`}
              aria-label={`Search ${plural}`}
              className="!h-8 !border-transparent !bg-background-muted !pl-8 text-sm !shadow-none focus-visible:!border-ring focus-visible:!ring-0"
            />
          </div>
        )}
        <div role="group" aria-label={label} className="flex max-h-[264px] flex-col overflow-y-auto p-2">
          {shown.map((o) => {
            const id = `v2f-${label}-${o.value}`;
            return (
              <label key={o.value} htmlFor={id} className="flex h-9 flex-none cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm text-foreground hover:bg-background-muted">
                <Checkbox id={id} checked={selected.includes(o.value)} onCheckedChange={(v: boolean | "indeterminate") => toggle(o.value, v === true)} />
                {o.icon}
                <span className={`min-w-0 flex-1 truncate ${o.muted ? "text-muted-foreground" : ""}`}>
                  {o.label}{o.hint && <span className="ml-1.5 text-xs text-muted-foreground">{o.hint}</span>}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums" title={`${o.count} ${o.count === 1 ? "mission" : "missions"}`}>{o.count}</span>
              </label>
            );
          })}
          {shown.length === 0 && (
            <p className="m-0 px-2 py-4 text-center text-sm text-muted-foreground">No {plural} match “{q.trim()}”</p>
          )}
        </div>
        {note && <p className="m-0 px-4 pb-2 text-xs text-muted-foreground">{note}</p>}
        <div className="flex items-center justify-between border-t border-border px-2 py-1.5">
          <button
            type="button" disabled={allSelected} onClick={() => onChange(options.map((o) => o.value))}
            className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-foreground hover:bg-background-muted disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-transparent"
          >
            Select all
          </button>
          {onReset ? (
            <button type="button" disabled={!active} onClick={onReset} className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-background-muted disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-transparent">Reset</button>
          ) : (
            <button type="button" disabled={selected.length === 0} onClick={() => onChange([])} className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-background-muted disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-transparent">Deselect all</button>
          )}
        </div>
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

/** Field, Owner, Category store what's unticked: turn that into the ticked list the popover shows, and back. */
function tickedProps(options: Option[], excluded: string[], onExcludedChange: (v: string[]) => void) {
  const values = options.map((o) => o.value);
  return {
    selected: values.filter((v) => !excluded.includes(v)),
    onChange: (ticked: string[]) => onExcludedChange([...excluded.filter((x) => !values.includes(x)), ...values.filter((v) => !ticked.includes(v))]),
    changed: values.some((v) => excluded.includes(v)),
  };
}

export function EvFilterBar({ all, value, onChange, query, className = "", onStatusClick }: {
  all: EvMission[]; value: V2Filters; onChange: (f: V2Filters) => void; query: string; className?: string;
  /** Phones: the Status chip opens the status bottom sheet instead of a popover. */
  onStatusClick?: () => void;
}) {
  const o = useV2FilterOptions(all, value, query);
  const set = (g: Group) => (v: string[]) => onChange({ ...value, [g]: g === "statuses" ? (v as EvStatus[]) : v });
  return (
    <div role="group" aria-label="Filters" className={`flex flex-wrap items-center gap-2 ${className}`}>
      {onStatusClick ? (
        <Button variant="outline" size="sm" onClick={onStatusClick} aria-haspopup="dialog" aria-label={`Filter by Status, ${value.statuses.length} selected`} className="!h-8 flex-none !rounded-full">
          Status<span className="rounded-full bg-background px-1.5 text-xs tabular-nums text-foreground">{value.statuses.length}</span><Icons.ChevronDown className="size-3.5 flex-none opacity-60" />
        </Button>
      ) : <MultiFilter
        label="Status" noun="statuses" options={o.statusOptions} selected={value.statuses} onChange={set("statuses")} showCountAlways
        changed={value.statuses.length !== V2_DEFAULT_STATUSES.length || !V2_DEFAULT_STATUSES.every((x) => value.statuses.includes(x))}
        onReset={() => set("statuses")(V2_DEFAULT_STATUSES)}
      />}
      <MultiFilter label="Field" noun="fields" options={o.fieldOptions} searchable {...tickedProps(o.fieldOptions, value.fields, set("fields"))} />
      <MultiFilter label="Owner" noun="owners" options={o.ownerOptions} searchable {...tickedProps(o.ownerOptions, value.owners, set("owners"))} />
      <MultiFilter label="Category" noun="categories" options={o.categoryOptions} searchable {...tickedProps(o.categoryOptions, value.categories, set("categories"))} />
    </div>
  );
}

/** A filter icon for a table column header (the "filters on the table titles" option). */
export function HeaderFilter({ group, all, value, onChange, query }: {
  group: Group; all: EvMission[]; value: V2Filters; onChange: (f: V2Filters) => void; query: string;
}) {
  const o = useV2FilterOptions(all, value, query);
  const cfg = {
    statuses: { label: "Status", noun: "statuses", options: o.statusOptions },
    fields: { label: "Field", noun: "fields", options: o.fieldOptions, searchable: true },
    owners: { label: "Owner", noun: "owners", options: o.ownerOptions, searchable: true },
    categories: { label: "Category", noun: "categories", options: o.categoryOptions, searchable: true },
  }[group] as { label: string; noun: string; options: Option[]; searchable?: boolean; note?: string };
  return (
    <MultiFilter
      variant="header" label={cfg.label} noun={cfg.noun} note={cfg.note} options={cfg.options} searchable={cfg.searchable}
      {...(group === "statuses"
        ? { selected: value.statuses, onChange: (v: string[]) => onChange({ ...value, statuses: v as EvStatus[] }), changed: !isV2Default(value) }
        : tickedProps(cfg.options, value[group], (v) => onChange({ ...value, [group]: v })))}
      showCountAlways={group === "statuses"}
      onReset={group === "statuses" ? () => onChange({ ...value, statuses: V2_DEFAULT_STATUSES }) : undefined}
    />
  );
}
