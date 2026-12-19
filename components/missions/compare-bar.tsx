"use client";
import { useCallback, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/renew-earth";

/** The versions to compare, newest first. Each has a ?version= value so a link opens straight on it. */
export type Version = "evenlode7" | "evenlode6" | "evenlode5" | "evenlode4" | "evenlode3" | "evenlode2" | "evenlode" | "evenlode-empty" | "tasks" | "new" | "current";

const VERSIONS: { value: Version; label: string; hint: string }[] = [
  { value: "evenlode7", label: "Evenlode v7 (mobile layers test)", hint: "v4 with layered phone navigation: missions → mission → photos sheet (one photo per row)" },
  { value: "evenlode6", label: "Evenlode v6 (carousel review)", hint: "v4 with photos reviewed in a full-screen coverflow carousel: details per photo, task switcher, approve / reject" },
  { value: "evenlode5", label: "Evenlode v5 (pastel pins)", hint: "v4 with pastel map pins in the same colours as the table's status tags" },
  { value: "evenlode4", label: "Evenlode v4 (17 Dec feedback)", hint: "Dan's notes and the 17 Dec call: before-photos checkbox, filters all ticked, legend open, per-task photo review, mission dialog" },
  { value: "evenlode3", label: "Evenlode v3 (Airbnb-style map)", hint: "Pills that shrink to dots when crowded, a card on click, hover sync with the table, search as you move the map" },
  { value: "evenlode2", label: "Evenlode operations v2 (meeting changes)", hint: "Open filters, legend checkboxes, PRD table that fits 1440, visible row actions, create-mission form" },
  { value: "evenlode", label: "Evenlode operations (side panel)", hint: "Side-panel design for an Evenlode admin managing contractor work (mock data)" },
  { value: "evenlode-empty", label: "Evenlode operations: no missions", hint: "The same page before any mission exists (empty state)" },
  { value: "tasks", label: "New design + mission tasks", hint: "Each mission's tasks open in a dropdown under its row" },
  { value: "new", label: "New design + side panel", hint: "Clicking a mission opens a side panel with its details and tasks" },
  { value: "current", label: "Current version (Staging)", hint: "The current Staging page, rebuilt in code from screenshots" },
];
/** Evenlode v2 prototype switch: where the filters sit. */
export type FilterPlacement = "table" | "map" | "headers";
export const PLACEMENTS: { value: FilterPlacement; label: string }[] = [
  { value: "table", label: "Above table" },
  { value: "map", label: "On map" },
  { value: "headers", label: "Column headers" },
];
/** Only these show in the dropdown; the others stay in code but are hidden for now. */
const SHOWN: Version[] = ["evenlode7", "evenlode6", "evenlode5", "evenlode4"];
const OPTIONS = VERSIONS.filter((v) => SHOWN.includes(v.value));
const DEFAULT: Version = "evenlode4";

/** Keeps the chosen version in the URL (?version=…), so a comparison link can be shared. */
export function useVersion(): [Version, (v: Version) => void] {
  const [version, setVersion] = useState<Version>(() => {
    const v = new URLSearchParams(window.location.search).get("version");
    return OPTIONS.some((x) => x.value === v) ? (v as Version) : DEFAULT;
  });
  const change = useCallback((v: Version) => {
    setVersion(v);
    const url = new URL(window.location.href);
    if (v === DEFAULT) url.searchParams.delete("version");
    else url.searchParams.set("version", v);
    window.history.replaceState(null, "", url);
  }, []);
  return [version, change];
}

/** Sticky strip above the page (44px, so sticky things below it sit at top-11) for switching between versions. */
export function CompareBar({ version, onVersionChange, placement, onPlacementChange }: { version: Version; onVersionChange: (v: Version) => void; placement: FilterPlacement; onPlacementChange: (p: FilterPlacement) => void }) {
  return (
    <div
      role="region"
      aria-label="Version comparison"
      className="sticky top-0 z-40 flex h-11 min-w-0 items-center gap-3 border-b border-border bg-background-muted px-4 text-sm max-md:gap-2 max-md:px-3"
    >
      <span className="font-medium text-foreground">Compare</span>
      <Select value={version} onValueChange={(v: string) => onVersionChange(v as Version)}>
        <SelectTrigger size="sm" className="w-[300px] min-w-0 bg-background max-md:flex-1" aria-label="Version to show">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OPTIONS.map((v) => <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <span className="hidden min-w-0 flex-1 truncate text-xs text-muted-foreground lg:inline">
        {VERSIONS.find((v) => v.value === version)?.hint}
      </span>
      {(version === "evenlode7" || version === "evenlode6" || version === "evenlode5" || version === "evenlode4" || version === "evenlode2" || version === "evenlode3") && (
        <div className="ml-auto flex shrink-0 items-center gap-2 text-xs text-muted-foreground max-md:!hidden">
          <span>Filter placement</span>
          <div role="radiogroup" aria-label="Filter placement" className="inline-flex rounded-full border border-dashed border-border-strong bg-background p-0.5">
            {PLACEMENTS.map((p) => (
              <button
                key={p.value} type="button" role="radio" aria-checked={placement === p.value} onClick={() => onPlacementChange(p.value)}
                className={`cursor-pointer rounded-full px-2.5 py-0.5 font-medium transition-colors focus-visible:outline-3 focus-visible:outline-ring/50 ${placement === p.value ? "bg-secondary text-secondary-foreground" : "hover:bg-background-muted"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
