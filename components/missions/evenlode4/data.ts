/*
 * Evenlode: an estate admin managing contractor work (fencing, seeding, planting) on their one site.
 * MOCK DATA. Staging's "Evenlode" asset (29c3eab1-…) has no fields, events or missions yet, so:
 * - field shapes are the Ornithology House parcels, standing in for Evenlode's fields;
 * - field names, missions, PO numbers and tasks are made up to look like a real operational event.
 * Owners reuse the event members the other views use (Dan, Denys, Super Admin).
 * Replace with the API once Evenlode's fields and missions exist.
 */
import { FIELD_POINTS } from "./field-points";

export const EV_SITE_NAME = "Evenlode";
/** "Today" for overdue, so the mock data reads the same whenever it's opened. */
export const EV_TODAY = "16/12/26";

export type EvStatus = "draft" | "notStarted" | "inProgress" | "waitingUpload" | "photosUploaded" | "completed" | "cancelled";
/** Order used in the legend, filters and sorting. */
export const EV_STATUS_ORDER: EvStatus[] = ["draft", "notStarted", "inProgress", "waitingUpload", "photosUploaded", "completed", "cancelled"];

export interface EvField { parcel: string; id: string; name: string }

/** Stand-in fields: each Ornithology House parcel gets an Evenlode-style field name and ID. */
const FIELD_NAMES: [string, string][] = [
  ["oh-cereal-crops-pl-3", "Mill Ground"],
  ["oh-other-neutral-grassl-pl-5", "Brook Meadow"],
  ["oh-modified-grassland-pl-1", "Church Piece"],
  ["oh-other-woodland-mixed-pl-2", "Copse Field"],
  ["oh-other-neutral-grassl-pl-3", "Upper Leys"],
  ["oh-other-neutral-grassl-pl-4", "Rough Ground"],
  ["oh-modified-grassland-pl-2", "Home Close"],
  ["oh-non-cereal-crops-pl-1", "Long Furlong"],
  ["oh-ponds-non-priority-h-pl-1", "Pond Close"],
  ["oh-cereal-crops-pl-2", "Great Ground"],
  ["oh-cereal-crops-pl-1", "Barn Field"],
  ["oh-other-coniferous-woo-pl-1", "Oak Piece"],
  ["oh-modified-grassland-pl-4", "Cow Pasture"],
  ["oh-other-neutral-grassl-pl-1", "Spring Meadow"],
  ["oh-cereal-crops-pl-4", "Hill Ground"],
  ["oh-modified-grassland-pl-3", "Kiln Close"],
  ["oh-non-cereal-crops-pl-2", "Little Ground"],
  ["oh-other-woodland-mixed-pl-1", "Withy Bed"],
  ["oh-other-neutral-grassl-pl-2", "Stone Furlong"],
  ["oh-other-woodland-broad-pl-1", "Gorse Field"],
  ["oh-arable-field-margins-pl-1", "Picked Close"],
  ["oh-arable-field-margins-pl-2", "Headland Strip"],
];
export const EV_FIELDS: EvField[] = FIELD_NAMES.map(([parcel, name], i) => ({ parcel, name, id: `EV-${String(i + 1).padStart(2, "0")}` }));
export const fieldByParcel = (parcel: string) => EV_FIELDS.find((f) => f.parcel === parcel);

export interface EvTask {
  id: string;
  name: string;
  status: Exclude<EvStatus, "draft" | "cancelled">;
  /** A photo task asks the contractor for photos; a work task is the job itself. */
  kind: "photos" | "work";
  lon: number;
  lat: number;
  due: string;
  completed: string | null;
  photos: number;
  approved: number;
}

export interface EvMission {
  id: string;
  name: string;
  /** Field (parcel) the work is on. */
  field: string;
  category: string;
  poNumber: string;
  owner: string | null;
  status: EvStatus;
  publishDate: string | null;
  startDate: string;
  dueDate: string;
  completedDate: string | null;
  description: string;
  tasks: EvTask[];
}

type TaskSpec = [name: string, kind: EvTask["kind"], status: EvTask["status"], due: string, completed: string | null, photos?: number, approved?: number];
type MissionSpec = Omit<EvMission, "tasks" | "id"> & { tasks: TaskSpec[] };

const DESC: Record<string, string> = {
  Fencing: "Supply and install stock-proof fencing (post and 4-strand wire) along the marked line. Photos before work starts and after it's finished.",
  Seeding: "Prepare the seedbed and sow the agreed seed mix at the specified rate. Photos of the prepared ground and of the field once sown.",
  "Hedgerow planting": "Plant whips in a double staggered row with spiral guards and canes. Photos before and after planting.",
  "Tree planting": "Plant and guard standard trees at the marked positions. Photos of each position once planted.",
  "Scrub clearance": "Cut and remove scrub from the marked area, leaving any marked trees. Photos before and after clearance.",
};

const SPECS: MissionSpec[] = [
  { name: "Stock fencing – north boundary", field: "oh-cereal-crops-pl-3", category: "Fencing", poNumber: "PO-EV-2041", owner: "Dan", status: "inProgress",
    publishDate: "28/10/26", startDate: "03/11/26", dueDate: "19/12/26", completedDate: null, description: DESC.Fencing,
    tasks: [["Before photos", "photos", "completed", "06/11/26", "05/11/26", 4, 4], ["After photos", "photos", "notStarted", "19/12/26", null]] },
  { name: "Wildflower margin seeding", field: "oh-cereal-crops-pl-3", category: "Seeding", poNumber: "PO-EV-2043", owner: "Denys", status: "photosUploaded",
    publishDate: "28/10/26", startDate: "10/11/26", dueDate: "11/12/26", completedDate: null, description: DESC.Seeding,
    tasks: [["Before photos", "photos", "completed", "20/11/26", "19/11/26", 3, 3], ["After photos", "photos", "photosUploaded", "11/12/26", null, 6, 0]] },
  { name: "Riverside wildflower seeding", field: "oh-other-neutral-grassl-pl-5", category: "Seeding", poNumber: "PO-EV-2038", owner: "Denys", status: "photosUploaded",
    publishDate: "14/10/26", startDate: "20/10/26", dueDate: "12/12/26", completedDate: null, description: DESC.Seeding,
    tasks: [["Before photos", "photos", "completed", "30/10/26", "29/10/26", 4, 4], ["After photos", "photos", "photosUploaded", "12/12/26", null, 8, 2]] },
  { name: "Riparian fencing", field: "oh-other-neutral-grassl-pl-5", category: "Fencing", poNumber: "PO-EV-2040", owner: "Dan", status: "notStarted",
    publishDate: "14/10/26", startDate: "01/12/26", dueDate: "10/12/26", completedDate: null, description: DESC.Fencing,
    tasks: [["Before photos", "photos", "notStarted", "03/12/26", null], ["After photos", "photos", "notStarted", "10/12/26", null]] },
  { name: "Hedgerow gapping-up", field: "oh-modified-grassland-pl-1", category: "Hedgerow planting", poNumber: "PO-EV-2044", owner: "Super Admin", status: "notStarted",
    publishDate: "02/12/26", startDate: "05/01/27", dueDate: "27/02/27", completedDate: null, description: DESC["Hedgerow planting"],
    tasks: [["Before photos", "photos", "notStarted", "09/01/27", null], ["After photos", "photos", "notStarted", "27/02/27", null]] },
  { name: "Rabbit fencing – plantation", field: "oh-other-woodland-mixed-pl-2", category: "Fencing", poNumber: "PO-EV-2039", owner: "Dan", status: "completed",
    publishDate: "01/10/26", startDate: "05/10/26", dueDate: "30/11/26", completedDate: "28/11/26", description: DESC.Fencing,
    tasks: [["Before photos", "photos", "completed", "09/10/26", "08/10/26", 4, 4], ["After photos", "photos", "completed", "30/11/26", "28/11/26", 4, 4]] },
  { name: "Tree guard check", field: "oh-other-woodland-mixed-pl-2", category: "Tree planting", poNumber: "PO-EV-2049", owner: "Denys", status: "waitingUpload",
    publishDate: "04/12/26", startDate: "07/12/26", dueDate: "15/12/26", completedDate: null, description: DESC["Tree planting"],
    tasks: [["After photos", "photos", "waitingUpload", "15/12/26", null, 5, 0]] },
  { name: "Tree planting – field corners", field: "oh-other-neutral-grassl-pl-3", category: "Tree planting", poNumber: "PO-EV-2045", owner: null, status: "draft",
    publishDate: null, startDate: "01/02/27", dueDate: "31/03/27", completedDate: null, description: DESC["Tree planting"],
    tasks: [["After photos", "photos", "notStarted", "31/03/27", null]] },
  { name: "Scrub clearance", field: "oh-other-neutral-grassl-pl-4", category: "Scrub clearance", poNumber: "PO-EV-2031", owner: "Denys", status: "waitingUpload",
    publishDate: "15/09/26", startDate: "01/10/26", dueDate: "30/11/26", completedDate: null, description: DESC["Scrub clearance"],
    tasks: [["Before photos", "photos", "completed", "05/10/26", "03/10/26", 4, 4], ["After photos", "photos", "waitingUpload", "30/11/26", null, 4, 0]] },
  { name: "Gate and fence repair", field: "oh-modified-grassland-pl-2", category: "Fencing", poNumber: "PO-EV-2047", owner: "Super Admin", status: "notStarted",
    publishDate: "09/12/26", startDate: "14/12/26", dueDate: "20/12/26", completedDate: null, description: DESC.Fencing,
    tasks: [["Before photos", "photos", "notStarted", "15/12/26", null], ["After photos", "photos", "notStarted", "20/12/26", null]] },
  { name: "Cover crop seeding", field: "oh-non-cereal-crops-pl-1", category: "Seeding", poNumber: "PO-EV-2033", owner: "Dan", status: "completed",
    publishDate: "10/09/26", startDate: "15/09/26", dueDate: "15/10/26", completedDate: "14/10/26", description: DESC.Seeding,
    tasks: [["Before photos", "photos", "completed", "20/09/26", "19/09/26", 3, 3], ["After photos", "photos", "completed", "15/10/26", "14/10/26", 6, 6]] },
  { name: "Pond margin fencing", field: "oh-ponds-non-priority-h-pl-1", category: "Fencing", poNumber: "", owner: "Denys", status: "cancelled",
    publishDate: "01/11/26", startDate: "15/11/26", dueDate: "15/12/26", completedDate: null, description: DESC.Fencing,
    tasks: [["Before photos", "photos", "notStarted", "18/11/26", null]] },
  { name: "Grass ley seeding", field: "oh-cereal-crops-pl-2", category: "Seeding", poNumber: "PO-EV-2042", owner: "Super Admin", status: "inProgress",
    publishDate: "20/11/26", startDate: "25/11/26", dueDate: "15/01/27", completedDate: null, description: DESC.Seeding,
    tasks: [["Before photos", "photos", "completed", "02/12/26", "01/12/26", 3, 3], ["After photos", "photos", "notStarted", "15/01/27", null]] },
  { name: "New hedge line", field: "oh-cereal-crops-pl-1", category: "Hedgerow planting", poNumber: "PO-EV-2046", owner: "Dan", status: "draft",
    publishDate: null, startDate: "10/01/27", dueDate: "28/02/27", completedDate: null, description: DESC["Hedgerow planting"],
    tasks: [["Before photos", "photos", "notStarted", "14/01/27", null], ["After photos", "photos", "notStarted", "28/02/27", null]] },
  { name: "Bramble clearance", field: "oh-other-coniferous-woo-pl-1", category: "Scrub clearance", poNumber: "PO-EV-2036", owner: "Super Admin", status: "completed",
    publishDate: "20/10/26", startDate: "26/10/26", dueDate: "05/12/26", completedDate: "02/12/26", description: DESC["Scrub clearance"],
    tasks: [["Before photos", "photos", "completed", "28/10/26", "27/10/26", 4, 4], ["After photos", "photos", "completed", "05/12/26", "02/12/26", 4, 4]] },
  { name: "Water trough fencing", field: "oh-modified-grassland-pl-4", category: "Fencing", poNumber: "PO-EV-2048", owner: null, status: "notStarted",
    publishDate: "11/12/26", startDate: "11/01/27", dueDate: "30/01/27", completedDate: null, description: DESC.Fencing,
    tasks: [["Before photos", "photos", "notStarted", "13/01/27", null], ["After photos", "photos", "notStarted", "30/01/27", null]] },
  { name: "Overseeding", field: "oh-other-neutral-grassl-pl-1", category: "Seeding", poNumber: "PO-EV-2035", owner: "Dan", status: "waitingUpload",
    publishDate: "05/11/26", startDate: "10/11/26", dueDate: "20/12/26", completedDate: null, description: DESC.Seeding,
    tasks: [["After photos", "photos", "waitingUpload", "20/12/26", null, 6, 0]] },
  { name: "Hedge laying – south boundary", field: "oh-non-cereal-crops-pl-1", category: "Hedgerow planting", poNumber: "PO-EV-2037", owner: "Denys", status: "photosUploaded",
    publishDate: "12/11/26", startDate: "18/11/26", dueDate: "14/12/26", completedDate: null, description: DESC["Hedgerow planting"],
    tasks: [["Before photos", "photos", "photosUploaded", "20/11/26", null, 4, 0], ["After photos", "photos", "photosUploaded", "14/12/26", null, 5, 0]] },
  // Five more missions waiting on photo review (17 Dec), across different fields, owners and task states.
  { name: "Deer fencing – woodland edge", field: "oh-other-woodland-broad-pl-1", category: "Fencing", poNumber: "PO-EV-2050", owner: "Dan", status: "photosUploaded",
    publishDate: "16/11/26", startDate: "23/11/26", dueDate: "13/12/26", completedDate: null, description: DESC.Fencing,
    tasks: [["Before photos", "photos", "completed", "25/11/26", "24/11/26", 4, 4], ["After photos", "photos", "photosUploaded", "13/12/26", null, 6, 0]] },
  { name: "Pollen and nectar mix", field: "oh-arable-field-margins-pl-1", category: "Seeding", poNumber: "PO-EV-2051", owner: "Super Admin", status: "photosUploaded",
    publishDate: "18/11/26", startDate: "24/11/26", dueDate: "15/12/26", completedDate: null, description: DESC.Seeding,
    tasks: [["Before photos", "photos", "completed", "26/11/26", "26/11/26", 3, 3], ["After photos", "photos", "photosUploaded", "15/12/26", null, 4, 0]] },
  { name: "Hedgerow planting – lane side", field: "oh-modified-grassland-pl-3", category: "Hedgerow planting", poNumber: "PO-EV-2052", owner: "Denys", status: "photosUploaded",
    publishDate: "20/11/26", startDate: "30/11/26", dueDate: "18/12/26", completedDate: null, description: DESC["Hedgerow planting"],
    tasks: [["Before photos", "photos", "photosUploaded", "02/12/26", null, 5, 0], ["After photos", "photos", "notStarted", "18/12/26", null]] },
  { name: "Scrub clearance – pond bank", field: "oh-other-neutral-grassl-pl-2", category: "Scrub clearance", poNumber: "PO-EV-2053", owner: "Dan", status: "photosUploaded",
    publishDate: "25/11/26", startDate: "01/12/26", dueDate: "16/12/26", completedDate: null, description: DESC["Scrub clearance"],
    tasks: [["After photos", "photos", "photosUploaded", "16/12/26", null, 3, 0]] },
  { name: "Orchard trees – north corner", field: "oh-cereal-crops-pl-4", category: "Tree planting", poNumber: "PO-EV-2054", owner: "Super Admin", status: "photosUploaded",
    publishDate: "27/11/26", startDate: "03/12/26", dueDate: "17/12/26", completedDate: null, description: DESC["Tree planting"],
    tasks: [["Before photos", "photos", "photosUploaded", "05/12/26", null, 2, 0], ["After photos", "photos", "photosUploaded", "17/12/26", null, 6, 0]] },
];

export const EV_MISSIONS: EvMission[] = SPECS.map((m, i) => {
  const id = `ev-m${String(i + 1).padStart(2, "0")}`;
  // Missions are at field level: every task sits at the field's centre (pins sharing it fan out side by side).
  const [lon, lat] = FIELD_POINTS[m.field].label;
  return {
    ...m,
    id,
    tasks: m.tasks.map(([name, kind, status, due, completed, photos = 0, approved = 0], j) => {
      return { id: `${id}-t${j + 1}`, name, kind, status, due, completed, photos, approved, lon, lat };
    }),
  };
});

/* ── Derived values, shared by the map, legend, filters, table and side panel ── */

const dateKey = (d: string) => { const [dd, mm, yy] = d.split("/"); return `${yy}${mm}${dd}`; };
/**
 * Overdue = the contractor still owes something and the due date has passed. Not overdue:
 * - Draft (not live yet), Completed and Cancelled;
 * - Photos uploaded: the contractor has delivered, so it's waiting on the admin's review, not late.
 */
export const isOverdue = (m: EvMission) =>
  !["draft", "completed", "cancelled", "photosUploaded"].includes(m.status) && dateKey(m.dueDate) < dateKey(EV_TODAY);

const toUtc = (d: string) => { const [dd, mm, yy] = d.split("/").map(Number); return Date.UTC(2000 + yy, mm - 1, dd); };
/** Whole days past the due date (0 when not overdue). */
export const daysOverdue = (m: EvMission) =>
  isOverdue(m) ? Math.round((toUtc(EV_TODAY) - toUtc(m.dueDate)) / 86_400_000) : 0;
export const daysLabel = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** The next task to do: the first not completed; for finished missions, the last one. */
export const nextTask = (m: EvMission): EvTask =>
  m.tasks.find((t) => t.status !== "completed") ?? m.tasks[m.tasks.length - 1];

export const tasksDone = (m: EvMission) => m.tasks.filter((t) => t.status === "completed").length;

export const fieldName = (parcel: string) => fieldByParcel(parcel)?.name ?? parcel;
