// Tasks of the "Ornithology House Daria" missions: a Staging snapshot read on 15 Dec 2026 from
// tasks + sample_points + action_results, with status and overdue from derive_statuses_for_event().
// photos = uploaded, not rejected; approved = of those, verified. Replace with the API.
import type { MissionStatus } from "./data";

export interface Task {
  id: string;
  missionId: string;
  name: string;
  status: MissionStatus;
  /** Staging's own status where it's more specific than the tag (e.g. "Location in review"). */
  detail?: string;
  overdue: boolean;
  point: string | null;
  start: string;
  due: string;
  completed: string | null;
  photos: number;
  approved: number;
}

type Derived = "NotStarted" | "InProgress" | "LocationInReview" | "PhotosUploaded" | "Done";
const TO_STATUS: Record<Derived, MissionStatus> = {
  NotStarted: "notStarted", InProgress: "inProgress", LocationInReview: "inProgress", PhotosUploaded: "photosUploaded", Done: "done",
};
const ddmmyy = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : null);

// [mission, task, derived status, overdue, point, start, due, completed, photos, approved]
type Row = [string, string, Derived, boolean, string | null, string, string, string | null, number, number];
const ROWS: Row[] = [
  ["23197c7d", "Habitat Survey (Default) - 15", "PhotosUploaded", true, "oh-sp-15", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["23197c7d", "Habitat Survey (Default) - 16", "PhotosUploaded", true, "oh-sp-16", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["2f1a0d53", "Capture Iconic Content", "NotStarted", false, null, "2026-01-01", "2026-12-31", null, 0, 0],
  ["448a6e7c", "Habitat Survey (Default) - 4", "NotStarted", true, "oh-sp-4", "2026-01-01", "2026-03-26", null, 0, 0],
  ["448a6e7c", "Habitat Survey (Default) - 5", "NotStarted", true, "oh-sp-5", "2026-01-01", "2026-03-26", null, 0, 0],
  ["448a6e7c", "Habitat Survey (Default) - 6", "NotStarted", true, "oh-sp-6", "2026-01-01", "2026-03-26", null, 0, 0],
  ["448a6e7c", "Habitat Survey (Default) - 7", "NotStarted", true, "oh-sp-7", "2026-01-01", "2026-03-26", null, 0, 0],
  ["4784b27b", "Habitat Survey (Default) - 29", "Done", false, "oh-sp-29", "2026-01-01", "2026-03-26", "2026-10-06", 8, 8],
  ["4d7609b7", "Deploy Traps - 39", "NotStarted", true, "oh-sp-39", "2026-09-01", "2026-09-29", null, 0, 0],
  ["4d7609b7", "Collect Samples - 39", "NotStarted", true, "oh-sp-39", "2026-10-04", "2026-10-04", null, 0, 0],
  ["4d7609b7", "Remove Traps - 39", "NotStarted", true, "oh-sp-39", "2026-10-04", "2026-10-04", null, 0, 0],
  ["54398867", "Deploy Traps - 40", "NotStarted", true, "oh-sp-40", "2026-03-01", "2026-03-29", null, 0, 0],
  ["54398867", "Collect Samples - 40", "NotStarted", true, "oh-sp-40", "2026-04-03", "2026-04-03", null, 0, 0],
  ["54398867", "Remove Traps - 40", "NotStarted", true, "oh-sp-40", "2026-04-03", "2026-04-03", null, 0, 0],
  ["6201ab0e", "Habitat Survey (Default) - 17", "NotStarted", true, "oh-sp-17", "2026-01-01", "2026-03-26", null, 0, 0],
  ["6201ab0e", "Habitat Survey (Default) - 18", "NotStarted", true, "oh-sp-18", "2026-01-01", "2026-03-26", null, 0, 0],
  ["6201ab0e", "Habitat Survey (Default) - 19", "NotStarted", true, "oh-sp-19", "2026-01-01", "2026-03-26", null, 0, 0],
  ["6dc217c4", "Habitat Survey (Default) - 25", "Done", false, "oh-sp-25", "2026-01-01", "2026-03-26", "2026-10-06", 8, 8],
  ["70906262", "Deploy Traps - 38", "NotStarted", true, "oh-sp-38", "2026-09-01", "2026-09-29", null, 0, 0],
  ["70906262", "Collect Samples - 38", "NotStarted", true, "oh-sp-38", "2026-10-04", "2026-10-04", null, 0, 0],
  ["70906262", "Remove Traps - 38", "NotStarted", true, "oh-sp-38", "2026-10-04", "2026-10-04", null, 0, 0],
  ["81dfc567", "Habitat Survey (Default) - 8", "PhotosUploaded", true, "oh-sp-8", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["81dfc567", "Habitat Survey (Default) - 9", "PhotosUploaded", true, "oh-sp-9", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["8bae1fd1", "Habitat Survey (Default) - 22", "PhotosUploaded", true, "oh-sp-22", "2026-01-01", "2026-03-26", "2026-11-04", 8, 0],
  ["8bae1fd1", "Habitat Survey (Default) - 23", "PhotosUploaded", true, "oh-sp-23", "2026-01-01", "2026-03-26", "2026-11-04", 8, 0],
  ["8bae1fd1", "Habitat Survey (Default) - 24", "NotStarted", true, "oh-sp-24", "2026-01-01", "2026-03-26", null, 0, 0],
  ["9baecfe7", "Habitat Survey (Default) - 1", "NotStarted", true, "oh-sp-1", "2026-01-01", "2026-03-26", null, 0, 0],
  ["9baecfe7", "Habitat Survey (Default) - 2", "NotStarted", true, "oh-sp-2", "2026-01-01", "2026-03-26", null, 0, 0],
  ["9baecfe7", "Habitat Survey (Default) - 3", "NotStarted", true, "oh-sp-3", "2026-01-01", "2026-03-26", null, 0, 0],
  ["a52c5232", "Habitat Survey (Default) - 12", "PhotosUploaded", true, "oh-sp-12", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["a52c5232", "Habitat Survey (Default) - 13", "PhotosUploaded", true, "oh-sp-13", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["a52c5232", "Habitat Survey (Default) - 14", "PhotosUploaded", true, "oh-sp-14", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["a638e6b7", "Habitat Survey (Default) - 26", "NotStarted", true, "oh-sp-26", "2026-01-01", "2026-03-26", null, 0, 0],
  ["a638e6b7", "Habitat Survey (Default) - 27", "NotStarted", true, "oh-sp-27", "2026-01-01", "2026-03-26", null, 0, 0],
  ["cb714a16", "Habitat Survey (Default) - 20", "PhotosUploaded", true, "oh-sp-20", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["d065c972", "Deploy Traps - 39", "NotStarted", true, "oh-sp-39", "2026-03-01", "2026-03-29", null, 0, 0],
  ["d065c972", "Collect Samples - 39", "NotStarted", true, "oh-sp-39", "2026-04-03", "2026-04-03", null, 0, 0],
  ["d065c972", "Remove Traps - 39", "NotStarted", true, "oh-sp-39", "2026-04-03", "2026-04-03", null, 0, 0],
  ["e092a805", "Deploy Traps - 40", "NotStarted", true, "oh-sp-40", "2026-09-01", "2026-09-29", null, 0, 0],
  ["e092a805", "Collect Samples - 40", "NotStarted", true, "oh-sp-40", "2026-10-04", "2026-10-04", null, 0, 0],
  ["e092a805", "Remove Traps - 40", "NotStarted", true, "oh-sp-40", "2026-10-04", "2026-10-04", null, 0, 0],
  ["e1936d39", "Deploy Traps - 38", "LocationInReview", true, "oh-sp-38", "2026-03-01", "2026-03-29", "2026-11-04", 2, 1],
  ["e1936d39", "Collect Samples - 38", "NotStarted", true, "oh-sp-38", "2026-11-09", "2026-11-09", null, 0, 0],
  ["e1936d39", "Remove Traps - 38", "NotStarted", true, "oh-sp-38", "2026-11-09", "2026-11-09", null, 0, 0],
  ["e6d9da3c", "Habitat Survey (Default) - 28", "PhotosUploaded", true, "oh-sp-28", "2026-01-01", "2026-03-26", "2026-10-06", 8, 2],
  ["e74a3657", "Habitat Survey (Default) - 30", "PhotosUploaded", true, "oh-sp-30", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["e74a3657", "Habitat Survey (Default) - 31", "PhotosUploaded", true, "oh-sp-31", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["e74a3657", "Habitat Survey (Default) - 32", "PhotosUploaded", true, "oh-sp-32", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["e74a3657", "Habitat Survey (Default) - 33", "PhotosUploaded", true, "oh-sp-33", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["e74a3657", "Habitat Survey (Default) - 34", "PhotosUploaded", true, "oh-sp-34", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["e74a3657", "Habitat Survey (Default) - 35", "PhotosUploaded", true, "oh-sp-35", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["e74a3657", "Habitat Survey (Default) - 36", "PhotosUploaded", true, "oh-sp-36", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["e74a3657", "Habitat Survey (Default) - 37", "PhotosUploaded", true, "oh-sp-37", "2026-01-01", "2026-03-26", "2026-10-06", 8, 0],
  ["f343e0b0", "Habitat Survey (Default) - 11", "Done", false, "oh-sp-11", "2026-01-01", "2026-03-26", "2026-10-06", 8, 8],
];

export const TASKS: Task[] = ROWS.map(([missionId, name, derived, overdue, point, start, due, completed, photos, approved], i) => ({
  id: `${missionId}-t${i}`,
  missionId,
  name,
  status: TO_STATUS[derived],
  detail: derived === "LocationInReview" ? "Location in review" : undefined,
  overdue,
  point,
  start: ddmmyy(start)!,
  due: ddmmyy(due)!,
  completed: ddmmyy(completed),
  photos,
  approved,
}));

const BY_MISSION = new Map<string, Task[]>();
for (const t of TASKS) BY_MISSION.set(t.missionId, [...(BY_MISSION.get(t.missionId) ?? []), t]);
export const tasksOf = (missionId: string) => BY_MISSION.get(missionId) ?? [];
