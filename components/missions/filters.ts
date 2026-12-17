import type { Metric, Mission, MissionStatus } from "./data";

export type Attention = "needsAction" | "overdue";

export interface MissionFilters {
  metrics: Metric[];
  statuses: MissionStatus[];
  attention: Attention[];
}

export const EMPTY_FILTERS: MissionFilters = { metrics: [], statuses: [], attention: [] };

export const countFilters = (f: MissionFilters) => f.metrics.length + f.statuses.length + f.attention.length;

/** Within a group, options are OR'd; across groups they are AND'd. An empty group doesn't filter. */
export function matchesFilters(m: Mission, f: MissionFilters) {
  return (
    (f.metrics.length === 0 || f.metrics.includes(m.metric)) &&
    (f.statuses.length === 0 || f.statuses.includes(m.status)) &&
    (f.attention.length === 0 || f.attention.some((a) => m[a]))
  );
}
