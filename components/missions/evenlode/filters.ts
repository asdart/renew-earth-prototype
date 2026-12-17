import { fieldName, isOverdue, type EvMission, type EvStatus } from "./data";

/** "Unassigned" as an owner filter option. */
export const NONE = "__none";

export interface EvFilters {
  statuses: EvStatus[];
  fields: string[];
  owners: string[];
  categories: string[];
}
export const EV_EMPTY_FILTERS: EvFilters = { statuses: [], fields: [], owners: [], categories: [] };
export const countEvFilters = (f: EvFilters) =>
  f.statuses.length + f.fields.length + f.owners.length + f.categories.length;

/** Within a group, options are OR'd; across groups they're AND'd. An empty group doesn't filter. */
export function matchesEvFilters(m: EvMission, f: EvFilters) {
  const any = <T,>(list: T[], v: T) => list.length === 0 || list.includes(v);
  return any(f.statuses, m.status) && any(f.fields, m.field) && any(f.owners, m.owner ?? NONE)
    && any(f.categories, m.category);
}

export function matchesSearch(m: EvMission, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [m.name, fieldName(m.field), m.category, m.poNumber, m.owner ?? "", ...m.tasks.map((t) => t.name)]
    .some((v) => v.toLowerCase().includes(q));
}

/**
 * The one set of missions the whole page shows: table, map, legend and filter count all start here.
 * (The map then leaves out cancelled missions, which are never drawn; it says how many.)
 */
export function visibleMissions(all: EvMission[], filters: EvFilters, query: string, showCompleted: boolean, overdueOnly = false) {
  return all.filter((m) =>
    (showCompleted || m.status !== "completed") && (!overdueOnly || isOverdue(m)) && matchesEvFilters(m, filters) && matchesSearch(m, query));
}
