"use client";
import { Icons, Input, Tabs, TabsList, TabsTrigger } from "@/components/ui/renew-earth";
import { missions, type Season } from "./data";
import type { MissionFilters } from "./filters";
import { FiltersDrawer } from "./filters-drawer";

const SEASONS: { value: Season; label: string }[] = [
  { value: "year-round", label: "Year-round" },
  { value: "spring", label: "Spring" },
  { value: "fall", label: "Fall" },
];

export function MissionsToolbar({ season, onSeasonChange, query, onQueryChange, filters, onFiltersChange }: {
  season: Season;
  onSeasonChange: (season: Season) => void;
  query: string;
  onQueryChange: (query: string) => void;
  filters: MissionFilters;
  onFiltersChange: (filters: MissionFilters) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <Tabs value={season} onValueChange={(v: string) => onSeasonChange(v as Season)}>
        <TabsList className="h-9 gap-1 rounded-full bg-muted p-1">
          {SEASONS.map((s) => (
            <TabsTrigger key={s.value} value={s.value} className="rounded-full px-5 py-1.5 text-sm font-medium">
              {s.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex items-center gap-2">
        <FiltersDrawer value={filters} onApply={onFiltersChange} missions={missions.filter((m) => m.season === season)} />
        <div className="relative w-[232px]">
          <Icons.Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            placeholder="Search mission or task"
            aria-label="Search mission or task"
            value={query}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onQueryChange(e.target.value)}
            className="!h-9 !rounded-full !border-border-strong !pl-8"
          />
        </div>
      </div>
    </div>
  );
}
