// The CURRENT Staging page, rebuilt for comparison from screenshots of
// staging.renewearth.app/admin/monitoring-events/9ade82f1-… (15 Dec 2026).
// Year-round rows are as the screenshot shows them (task counts, owners, order); each is matched
// to its Staging mission and parcel so its marker lands in the right place. Spring and Fall weren't
// in the screenshots, so they use the same Staging snapshot as the new design.
import type { Season } from "../data";

export type CurrentStatus = "notStarted" | "inProgress" | "photosUploaded" | "done";
export type CurrentMetric = "habitat" | "iconic" | "invertebrates";

export interface CurrentMission {
  id: string;
  name: string;
  tasksDone: number;
  tasksTotal: number;
  metric: CurrentMetric;
  owner: string | null;
  status: CurrentStatus;
  start: string;
  due: string;
  /** Parcel (polygon) the marker sits on, or a survey point name; null = no location. */
  parcel: string | null;
  point?: string;
}

export const SEASONS: { value: Season; label: string; range: string; events: number }[] = [
  { value: "year-round", label: "Year-Round", range: "Jan 1 - Dec 31", events: 2 },
  { value: "spring", label: "Northern Hemisphere - Spring", range: "Mar 1 - May 31", events: 1 },
  { value: "fall", label: "Northern Hemisphere - Fall", range: "Sep 1 - Nov 30", events: 1 },
];

const Y = (id: string, name: string, done: number, total: number, metric: CurrentMetric, owner: string | null,
  status: CurrentStatus, parcel: string | null): CurrentMission =>
  ({ id, name, tasksDone: done, tasksTotal: total, metric, owner, status, start: "01/01/26", due: "31/12/26", parcel });

export const CURRENT_MISSIONS: Record<Season, CurrentMission[]> = {
  "year-round": [
    Y("2f1a0d53", "Iconic Data Collection", 0, 1, "iconic", null, "notStarted", null),
    Y("6201ab0e", "Habitat: Cereal crops", 0, 3, "habitat", null, "notStarted", "oh-cereal-crops-pl-3"),
    Y("a638e6b7", "Habitat: Modified grassland", 0, 2, "habitat", null, "notStarted", "oh-modified-grassland-pl-4"),
    Y("4784b27b", "Habitat: Cereal crops", 1, 1, "habitat", "Super A.", "done", "oh-cereal-crops-pl-4"),
    Y("6dc217c4", "Habitat: Non-cereal crops", 1, 1, "habitat", "Super A.", "done", "oh-non-cereal-crops-pl-2"),
    Y("e6d9da3c", "Habitat: Other coniferous woodland", 1, 1, "habitat", "Super A.", "photosUploaded", "oh-other-coniferous-woo-pl-1"),
    Y("81dfc567", "Habitat: Cereal crops", 2, 2, "habitat", "Super A.", "photosUploaded", "oh-cereal-crops-pl-1"),
    Y("23197c7d", "Habitat: Other neutral grassland", 2, 2, "habitat", "Super A.", "photosUploaded", "oh-other-neutral-grassl-pl-1"),
    Y("a52c5232", "Habitat: Modified grassland", 3, 3, "habitat", "Denys .", "photosUploaded", "oh-modified-grassland-pl-1"),
    Y("e74a3657", "Habitat: Other neutral grassland", 8, 8, "habitat", "Super A.", "photosUploaded", "oh-other-neutral-grassl-pl-5"),
    Y("cb714a16", "Habitat: Other neutral grassland", 1, 1, "habitat", "Super A.", "photosUploaded", "oh-other-neutral-grassl-pl-4"),
    Y("f343e0b0", "Habitat: Cereal crops", 1, 1, "habitat", "Super A.", "done", "oh-cereal-crops-pl-2"),
    Y("9baecfe7", "Habitat: Other woodland; mixed", 0, 3, "habitat", null, "notStarted", "oh-other-woodland-mixed-pl-1"),
    Y("8bae1fd1", "Habitat: Other woodland; mixed", 2, 3, "habitat", "Dan .", "inProgress", "oh-other-woodland-mixed-pl-2"),
    Y("448a6e7c", "Habitat: Non-cereal crops", 0, 4, "habitat", null, "notStarted", "oh-non-cereal-crops-pl-1"),
  ],
  spring: [
    { id: "e1936d39", name: "Invertebrate Traps - 38", tasksDone: 0, tasksTotal: 3, metric: "invertebrates", owner: "Assigned", status: "inProgress", start: "01/03/26", due: "31/05/26", parcel: null, point: "oh-sp-38" },
    { id: "d065c972", name: "Invertebrate Traps - 39", tasksDone: 0, tasksTotal: 3, metric: "invertebrates", owner: null, status: "notStarted", start: "01/03/26", due: "31/05/26", parcel: null, point: "oh-sp-39" },
    { id: "54398867", name: "Invertebrate Traps - 40", tasksDone: 0, tasksTotal: 3, metric: "invertebrates", owner: null, status: "notStarted", start: "01/03/26", due: "31/05/26", parcel: null, point: "oh-sp-40" },
  ],
  fall: [
    { id: "70906262", name: "Invertebrate Traps - 38", tasksDone: 0, tasksTotal: 3, metric: "invertebrates", owner: null, status: "notStarted", start: "01/09/26", due: "30/11/26", parcel: null, point: "oh-sp-38" },
    { id: "4d7609b7", name: "Invertebrate Traps - 39", tasksDone: 0, tasksTotal: 3, metric: "invertebrates", owner: null, status: "notStarted", start: "01/09/26", due: "30/11/26", parcel: null, point: "oh-sp-39" },
    { id: "e092a805", name: "Invertebrate Traps - 40", tasksDone: 0, tasksTotal: 3, metric: "invertebrates", owner: null, status: "notStarted", start: "01/09/26", due: "30/11/26", parcel: null, point: "oh-sp-40" },
  ],
};

/** As the current page counts them: photos waiting review need action; anything located and not done is overdue. */
export const needsAction = (m: CurrentMission) => m.status === "photosUploaded";
export const isOverdue = (m: CurrentMission) => m.status !== "done" && (m.parcel !== null || !!m.point);
/** The orange "!" next to a name: photos are in and waiting. */
export const hasPhotosWaiting = (m: CurrentMission) =>
  m.status === "photosUploaded" || (m.status === "inProgress" && m.tasksDone > 0);

export const PHOTOS_AWAITING_REVIEW = 151;
export const MEMBERS = 3;
