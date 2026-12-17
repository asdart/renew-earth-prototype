// Missions of the "Ornithology House Daria" monitoring event (9ade82f1-973b-4c8f-a445-ee80b72f665b),
// a snapshot from Staging read on 15 Dec 2026: missions + sampling_events + parcels/sample_points, with
// status and overdue from derive_statuses_for_event() and task counts from its task rows.
// Replace with the API when the page is wired up.

export type MissionStatus = "notStarted" | "inProgress" | "photosUploaded" | "done";
export type Season = "year-round" | "spring" | "fall";
export type Metric = "Habitat" | "Plants" | "Birds" | "Invertebrates" | "Iconic";

export interface Mission {
  id: string;
  name: string;
  /** The field (parcel) the mission belongs to; empty for site-wide missions. */
  fieldId: string;
  /** Free text, editable after publishing. */
  poNumber: string;
  /** Free text such as "Fencing" or "Seeding", editable after publishing. */
  category: string;
  /** Set by the system when the mission is published; null while it's a draft. */
  publishDate: string | null;
  /** Set by the system when the mission is done; null until then. */
  completedDate: string | null;
  tasksDone: number;
  tasksTotal: number;
  metric: Metric;
  /** The member who owns the mission, or null when unassigned. */
  owner: string | null;
  status: MissionStatus;
  startDate: string;
  dueDate: string;
  season: Season;
  /** Photos are uploaded and waiting for review. */
  needsAction: boolean;
  overdue: boolean;
}

export const SITE_NAME = "Ornithology House Daria";

/** The monitoring event's members (Members (3) on Staging), who missions can be assigned to. */
export const MEMBERS = ["Dan", "Denys", "Super Admin"] as const;

/** Categories offered in the Category dropdown. It's free text, so anything else can be typed in too. */
export const CATEGORY_OPTIONS = [
  "Fencing", "Seeding", "Hedgerow planting", "Tree planting", "Scrub clearance", "Grazing management", "Pond restoration",
];

/*
 * Owners. Staging read access excludes personal data, so names come from the Staging page itself
 * (the screenshots of the current version): "Super A." is Super Admin, "Denys ." Denys, "Dan ." Dan.
 * Spring trap 38 is assigned on Staging but its owner wasn't in the screenshots: shown as Super Admin.
 */
const OWNER_BY_ID: Record<string, string> = {
  "4784b27b": "Super Admin", "81dfc567": "Super Admin", "f343e0b0": "Super Admin", "6dc217c4": "Super Admin",
  "e6d9da3c": "Super Admin", "23197c7d": "Super Admin", "e74a3657": "Super Admin", "cb714a16": "Super Admin",
  "a52c5232": "Denys", "8bae1fd1": "Dan", "e1936d39": "Super Admin",
}

export const STATUS: Record<MissionStatus, { label: string; color: string }> = {
  notStarted: { label: "Not started", color: "#a5b1c6" },
  inProgress: { label: "In progress", color: "#356ace" },
  photosUploaded: { label: "Photo uploaded", color: "#f97316" }, // matches the status tag
  done: { label: "Done", color: "#009966" }, // map pin colour, Figma 25:26346
};
export const OVERDUE_COLOR = "#f91616";

type DerivedStatus = "NotStarted" | "InProgress" | "PhotosUploaded" | "Done";
const TO_STATUS: Record<DerivedStatus, MissionStatus> = {
  NotStarted: "notStarted", InProgress: "inProgress", PhotosUploaded: "photosUploaded", Done: "done",
};
const SEASON_OF: Record<string, Season> = {
  "Year-Round Habitat Imagery Survey": "year-round",
  "Year-Round Iconic Capture": "year-round",
  "Spring Invertebrate Sampling": "spring",
  "Fall Invertebrate Sampling": "fall",
};
const METRIC_OF: Record<string, Metric> = {
  "Year-Round Habitat Imagery Survey": "Habitat",
  "Year-Round Iconic Capture": "Iconic",
  "Spring Invertebrate Sampling": "Invertebrates",
  "Fall Invertebrate Sampling": "Invertebrates",
};
/** ISO date → the table's DD/MM/YY (UK site). */
const ddmmyy = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : null);

// [id, name, sampling event, field (parcel), derived status, overdue, tasks done, tasks total, assigned, start, due, completed]
type Row = [string, string, string, string, DerivedStatus, boolean, number, number, boolean, string, string, string | null];
const ROWS: Row[] = [
  ["6201ab0e", "Habitat: Cereal crops", "Year-Round Habitat Imagery Survey", "oh-cereal-crops-pl-3", "NotStarted", false, 0, 3, false, "2026-01-01", "2026-12-31", null],
  ["4784b27b", "Habitat: Cereal crops", "Year-Round Habitat Imagery Survey", "oh-cereal-crops-pl-4", "Done", false, 1, 1, true, "2026-01-01", "2026-12-31", "2026-10-06"],
  ["81dfc567", "Habitat: Cereal crops", "Year-Round Habitat Imagery Survey", "oh-cereal-crops-pl-1", "PhotosUploaded", false, 0, 2, true, "2026-01-01", "2026-12-31", null],
  ["f343e0b0", "Habitat: Cereal crops", "Year-Round Habitat Imagery Survey", "oh-cereal-crops-pl-2", "Done", false, 1, 1, true, "2026-01-01", "2026-12-31", "2026-10-06"],
  ["a638e6b7", "Habitat: Modified grassland", "Year-Round Habitat Imagery Survey", "oh-modified-grassland-pl-4", "NotStarted", false, 0, 2, false, "2026-01-01", "2026-12-31", null],
  ["a52c5232", "Habitat: Modified grassland", "Year-Round Habitat Imagery Survey", "oh-modified-grassland-pl-1", "PhotosUploaded", false, 0, 3, true, "2026-01-01", "2026-12-31", null],
  ["6dc217c4", "Habitat: Non-cereal crops", "Year-Round Habitat Imagery Survey", "oh-non-cereal-crops-pl-2", "Done", false, 1, 1, true, "2026-01-01", "2026-12-31", "2026-10-06"],
  ["448a6e7c", "Habitat: Non-cereal crops", "Year-Round Habitat Imagery Survey", "oh-non-cereal-crops-pl-1", "NotStarted", false, 0, 4, false, "2026-01-01", "2026-12-31", null],
  ["e6d9da3c", "Habitat: Other coniferous woodland", "Year-Round Habitat Imagery Survey", "oh-other-coniferous-woo-pl-1", "PhotosUploaded", false, 0, 1, true, "2026-01-01", "2026-12-31", null],
  ["23197c7d", "Habitat: Other neutral grassland", "Year-Round Habitat Imagery Survey", "oh-other-neutral-grassl-pl-1", "PhotosUploaded", false, 0, 2, true, "2026-01-01", "2026-12-31", null],
  ["e74a3657", "Habitat: Other neutral grassland", "Year-Round Habitat Imagery Survey", "oh-other-neutral-grassl-pl-5", "PhotosUploaded", false, 0, 8, true, "2026-01-01", "2026-12-31", null],
  ["cb714a16", "Habitat: Other neutral grassland", "Year-Round Habitat Imagery Survey", "oh-other-neutral-grassl-pl-4", "PhotosUploaded", false, 0, 1, true, "2026-01-01", "2026-12-31", null],
  ["8bae1fd1", "Habitat: Other woodland; mixed", "Year-Round Habitat Imagery Survey", "oh-other-woodland-mixed-pl-2", "InProgress", false, 0, 3, true, "2026-01-01", "2026-12-31", null],
  ["9baecfe7", "Habitat: Other woodland; mixed", "Year-Round Habitat Imagery Survey", "oh-other-woodland-mixed-pl-1", "NotStarted", false, 0, 3, false, "2026-01-01", "2026-12-31", null],
  ["2f1a0d53", "Iconic Data Collection", "Year-Round Iconic Capture", "", "NotStarted", false, 0, 1, false, "2026-01-01", "2026-12-31", null],
  // Invertebrate traps sit at survey points; their field is the parcel the point is in.
  ["e1936d39", "Invertebrate Traps - 38", "Spring Invertebrate Sampling", "oh-non-cereal-crops-pl-1", "InProgress", true, 0, 3, true, "2026-03-01", "2026-05-31", null],
  ["d065c972", "Invertebrate Traps - 39", "Spring Invertebrate Sampling", "oh-other-woodland-mixed-pl-2", "NotStarted", true, 0, 3, false, "2026-03-01", "2026-05-31", null],
  ["54398867", "Invertebrate Traps - 40", "Spring Invertebrate Sampling", "oh-other-neutral-grassl-pl-5", "NotStarted", true, 0, 3, false, "2026-03-01", "2026-05-31", null],
  ["70906262", "Invertebrate Traps - 38", "Fall Invertebrate Sampling", "oh-non-cereal-crops-pl-1", "NotStarted", true, 0, 3, false, "2026-09-01", "2026-11-30", null],
  ["4d7609b7", "Invertebrate Traps - 39", "Fall Invertebrate Sampling", "oh-other-woodland-mixed-pl-2", "NotStarted", true, 0, 3, false, "2026-09-01", "2026-11-30", null],
  ["e092a805", "Invertebrate Traps - 40", "Fall Invertebrate Sampling", "oh-other-neutral-grassl-pl-5", "NotStarted", true, 0, 3, false, "2026-09-01", "2026-11-30", null],
];

export const missions: Mission[] = ROWS.map(
  ([id, name, event, fieldId, status, overdue, tasksDone, tasksTotal, assigned, start, due, completed]) => ({
    id,
    name,
    fieldId,
    // PO number, category and publish date are new columns with no Staging field yet.
    poNumber: "",
    category: "",
    publishDate: null,
    completedDate: ddmmyy(completed),
    tasksDone,
    tasksTotal,
    metric: METRIC_OF[event],
    owner: assigned ? OWNER_BY_ID[id] ?? null : null,
    status: TO_STATUS[status],
    startDate: ddmmyy(start)!,
    dueDate: ddmmyy(due)!,
    season: SEASON_OF[event],
    needsAction: status === "PhotosUploaded",
    overdue,
  }),
);

// Mission descriptions, read from Staging's missions.description on 16 Dec 2026 (they come from the
// mission's template, so missions of the same kind share one). Replace with the API.
const HABITAT_DESC = "Capture standardised habitat imagery for each parcel. Task type varies based on parcel characteristics (linear vs area, canopy vs open).";
const INVERTEBRATE_DESC = "Complete invertebrate monitoring at an invertebrate sampling point using pan traps for pollinators and pitfall traps for ground arthropods. Traps are deployed for 5 days before sample collection.";
const ICONIC_DESC = "Opportunistic capture of impressive flora, fauna, and landscapes while in the field";
const DESCRIPTIONS: Record<string, string> = {
  ...Object.fromEntries(["4d7609b7", "54398867", "70906262", "d065c972", "e092a805", "e1936d39"].map((id) => [id, INVERTEBRATE_DESC])),
  "2f1a0d53": ICONIC_DESC,
};
export const missionDescription = (id: string): string => DESCRIPTIONS[id] ?? HABITAT_DESC;
