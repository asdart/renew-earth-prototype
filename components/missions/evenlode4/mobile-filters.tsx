"use client";
import { useState } from "react";
import { Button, Checkbox, Icons, Input, Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/renew-earth";
import { EV_STATUS_ORDER, type EvMission, type EvStatus } from "./data";
import { LEGEND_ICON } from "./ev-map";
import { isV2Default, useV2FilterOptions, v2Default, type V2Filters } from "./ev2-filters";
import { EV_STATUS } from "./status";

/*
 * Phones: all the mission filters in one bottom sheet (opened from "Filter" in the missions sheet header).
 * Sections for Status, Field, Owner and Category with 52px rows; the map and list update live; the footer
 * resets everything or closes with the number of missions it will show.
 */

type Group = "fields" | "owners" | "categories";

/** How many filters differ from the default (for the badge on the Filter link). */
export function activeFilterCount(f: V2Filters) {
  const d = v2Default();
  const statusChanged = f.statuses.length !== d.statuses.length || !d.statuses.every((s) => f.statuses.includes(s));
  return (statusChanged ? 1 : 0) + (f.fields.length ? 1 : 0) + (f.owners.length ? 1 : 0) + (f.categories.length ? 1 : 0);
}

export function FilterLink({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button
      type="button" onClick={onClick} aria-haspopup="dialog" aria-label={count ? `Filter, ${count} active` : "Filter"}
      className="-mr-2 inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-base font-semibold text-primary active:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50"
    >
      <Icons.Filter className="size-4" />Filter
      {count > 0 && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">{count}</span>}
    </button>
  );
}

function Row({ id, label, icon, count, checked, onToggle, muted }: {
  id: string; label: string; icon?: React.ReactNode; count?: number; checked: boolean; onToggle: () => void; muted?: boolean;
}) {
  return (
    <label htmlFor={id} className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl px-3 active:bg-background-muted">
      {icon}
      <span className={`min-w-0 flex-1 truncate text-base ${muted ? "text-muted-foreground" : "text-foreground"}`}>{label}</span>
      {count !== undefined && <span className="text-sm text-muted-foreground tabular-nums">{count}</span>}
      <Checkbox id={id} checked={checked} onCheckedChange={onToggle} className="!size-6 [&_svg]:!size-4" />
    </label>
  );
}

export function FiltersSheet({ open, onOpenChange, all, value, onChange, query, shown }: {
  open: boolean; onOpenChange: (o: boolean) => void; all: EvMission[]; value: V2Filters; onChange: (f: V2Filters) => void;
  query: string; shown: number;
}) {
  const o = useV2FilterOptions(all, value, query);
  const [fieldQuery, setFieldQuery] = useState("");
  const onMap = EV_STATUS_ORDER.filter((x) => EV_STATUS[x].onMap);
  const toggleStatus = (s: EvStatus) => onChange({ ...value, statuses: value.statuses.includes(s) ? value.statuses.filter((x) => x !== s) : [...value.statuses, s] });
  // Field / Owner / Category store what's unticked.
  const toggle = (g: Group, v: string) => onChange({ ...value, [g]: value[g].includes(v) ? value[g].filter((x) => x !== v) : [...value[g], v] });
  const section = "px-2 pt-5 pb-1";
  const heading = "m-0 mb-1 px-3 text-sm font-semibold tracking-[0.01em] text-muted-foreground uppercase";
  const fields = o.fieldOptions.filter((x) => !fieldQuery || x.label.toLowerCase().includes(fieldQuery.toLowerCase()));

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" onOpenAutoFocus={(e: Event) => e.preventDefault()} className="flex !h-[90dvh] flex-col gap-0 !rounded-t-3xl !p-0 [&>button:last-child]:hidden">
        <div className="flex justify-center pt-2"><span aria-hidden className="h-1.5 w-10 rounded-full bg-[#cbd5e1]" /></div>
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 pt-3 pb-3">
          <SheetTitle className="text-lg leading-7 font-semibold">Filter missions</SheetTitle>
          <SheetDescription className="sr-only">Status, field, owner and category</SheetDescription>
          <button type="button" onClick={() => onOpenChange(false)} aria-label="Close filters" className="-mr-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-full active:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50">
            <Icons.X className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
          <section className={section} aria-labelledby="mf-status">
            <h3 id="mf-status" className={heading}>Status</h3>
            {onMap.map((s) => (
              <Row
                key={s} id={`mf-s-${s}`} label={EV_STATUS[s].label} count={o.statusCounts[s]} checked={value.statuses.includes(s)} onToggle={() => toggleStatus(s)}
                // eslint-disable-next-line @next/next/no-img-element
                icon={<img src={LEGEND_ICON[s]} alt="" width={20} height={20} className="size-5 flex-none" />}
              />
            ))}
          </section>
          <section className={section} aria-labelledby="mf-field">
            <h3 id="mf-field" className={heading}>Field</h3>
            <div className="relative px-1 pb-1">
              <Icons.Search className="pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" value={fieldQuery} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFieldQuery(e.target.value)} placeholder="Search fields" aria-label="Search fields" className="!h-11 !rounded-full !pl-10 !text-base" />
            </div>
            {fields.map((x) => <Row key={x.value} id={`mf-f-${x.value}`} label={x.label} count={x.count} checked={!value.fields.includes(x.value)} onToggle={() => toggle("fields", x.value)} />)}
            {!fields.length && <p className="m-0 px-3 py-3 text-base text-muted-foreground">No fields match “{fieldQuery}”</p>}
          </section>
          <section className={section} aria-labelledby="mf-owner">
            <h3 id="mf-owner" className={heading}>Owner</h3>
            {o.ownerOptions.map((x) => <Row key={x.value} id={`mf-o-${x.value}`} label={x.label} count={x.count} muted={x.muted} checked={!value.owners.includes(x.value)} onToggle={() => toggle("owners", x.value)} />)}
          </section>
          <section className={section} aria-labelledby="mf-category">
            <h3 id="mf-category" className={heading}>Category</h3>
            {o.categoryOptions.map((x) => <Row key={x.value} id={`mf-c-${x.value}`} label={x.label} count={x.count} checked={!value.categories.includes(x.value)} onToggle={() => toggle("categories", x.value)} />)}
          </section>
        </div>
        {/* Sticky footer: reset, or close showing how many missions the filters leave. */}
        {/* "Reset all" only appears once a filter has been changed; until then the button takes the full width. */}
        <div className={`grid flex-none gap-3 border-t border-border bg-background px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] ${isV2Default(value) ? "grid-cols-1" : "grid-cols-[auto_1fr]"}`}>
          {!isV2Default(value) && <Button variant="ghost" className="t-row-fade-in !h-12 !px-4 !text-base font-semibold text-primary" onClick={() => onChange(v2Default())}>Reset all</Button>}
          <Button className="!h-12 !rounded-full !text-base font-semibold" onClick={() => onOpenChange(false)}>Show {shown} {shown === 1 ? "mission" : "missions"}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
