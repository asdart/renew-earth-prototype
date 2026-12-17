// Ornithology House (Staging asset c3ca4205-…): parcel geometry is in /public/missions/ornithology-house.geojson.
// Survey (sample) points and their statuses are a snapshot from Staging, read on 15 Dec 2026:
// positions from sample_point_geometries, statuses from derive_statuses_for_event() on the
// "Ornithology House Daria" monitoring event (9ade82f1-973b-4c8f-a445-ee80b72f665b).
// Replace with a live call to that function when the page is wired to the API.
import type { MissionStatus, Season } from "./data";

export const SITE_GEOJSON_URL = "/missions/ornithology-house.geojson";
/** Parcel edges classified as site boundary / parcel division. Rebuild with `npm run build:edges`. */
export const SITE_EDGES_URL = "/missions/ornithology-house-edges.geojson";

/** [west, south, east, north] of the site's parcels. */
export const SITE_BOUNDS: [number, number, number, number] = [-1.717729, 55.088027, -1.690704, 55.099201];

export interface SurveyPoint {
  name: string;
  parcel: string;
  lon: number;
  lat: number;
  status: MissionStatus;
  overdue: boolean;
}

/** Staging's derived statuses, folded into the four the map legend shows. */
type DerivedStatus = "NotStarted" | "InProgress" | "LocationInReview" | "WaitingUpload" | "PhotosUploaded" | "Done";
const TO_LEGEND: Record<DerivedStatus, MissionStatus> = {
  NotStarted: "notStarted",
  InProgress: "inProgress",
  LocationInReview: "inProgress",
  WaitingUpload: "inProgress",
  PhotosUploaded: "photosUploaded",
  Done: "done",
};

const RAW: [string, string, number, number][] = [
  ["oh-sp-1", "oh-other-woodland-mixed-pl-1", -1.698893, 55.094351],
  ["oh-sp-2", "oh-other-woodland-mixed-pl-1", -1.699044, 55.094195],
  ["oh-sp-3", "oh-other-woodland-mixed-pl-1", -1.698732, 55.093971],
  ["oh-sp-4", "oh-non-cereal-crops-pl-1", -1.70868, 55.094868],
  ["oh-sp-5", "oh-non-cereal-crops-pl-1", -1.707183, 55.093467],
  ["oh-sp-6", "oh-non-cereal-crops-pl-1", -1.70728, 55.093883],
  ["oh-sp-7", "oh-non-cereal-crops-pl-1", -1.707257, 55.093215],
  ["oh-sp-8", "oh-cereal-crops-pl-1", -1.693833, 55.097658],
  ["oh-sp-9", "oh-cereal-crops-pl-1", -1.694123, 55.098293],
  ["oh-sp-10", "oh-arable-field-margins-pl-1", -1.693845, 55.097458],
  ["oh-sp-11", "oh-cereal-crops-pl-2", -1.692122, 55.091517],
  ["oh-sp-12", "oh-modified-grassland-pl-1", -1.701667, 55.090747],
  ["oh-sp-13", "oh-modified-grassland-pl-1", -1.701697, 55.091981],
  ["oh-sp-14", "oh-modified-grassland-pl-1", -1.699185, 55.090661],
  ["oh-sp-15", "oh-other-neutral-grassl-pl-1", -1.691627, 55.094782],
  ["oh-sp-16", "oh-other-neutral-grassl-pl-1", -1.691907, 55.095735],
  ["oh-sp-17", "oh-cereal-crops-pl-3", -1.69614, 55.094574],
  ["oh-sp-18", "oh-cereal-crops-pl-3", -1.70122, 55.094278],
  ["oh-sp-19", "oh-cereal-crops-pl-3", -1.697553, 55.093193],
  ["oh-sp-20", "oh-other-neutral-grassl-pl-4", -1.69703, 55.09174],
  ["oh-sp-21", "oh-modified-grassland-pl-2", -1.698572, 55.091418],
  ["oh-sp-22", "oh-other-woodland-mixed-pl-2", -1.695711, 55.091606],
  ["oh-sp-23", "oh-other-woodland-mixed-pl-2", -1.697494, 55.09088],
  ["oh-sp-24", "oh-other-woodland-mixed-pl-2", -1.695574, 55.092339],
  ["oh-sp-25", "oh-non-cereal-crops-pl-2", -1.714521, 55.094229],
  ["oh-sp-26", "oh-modified-grassland-pl-4", -1.708305, 55.091693],
  ["oh-sp-27", "oh-modified-grassland-pl-4", -1.705541, 55.093007],
  ["oh-sp-28", "oh-other-coniferous-woo-pl-1", -1.711985, 55.090916],
  ["oh-sp-29", "oh-cereal-crops-pl-4", -1.710418, 55.095613],
  ["oh-sp-30", "oh-other-neutral-grassl-pl-5", -1.715668, 55.092294],
  ["oh-sp-31", "oh-other-neutral-grassl-pl-5", -1.714731, 55.091246],
  ["oh-sp-32", "oh-other-neutral-grassl-pl-5", -1.715147, 55.090385],
  ["oh-sp-33", "oh-other-neutral-grassl-pl-5", -1.709168, 55.090349],
  ["oh-sp-34", "oh-other-neutral-grassl-pl-5", -1.710795, 55.090575],
  ["oh-sp-35", "oh-other-neutral-grassl-pl-5", -1.70985, 55.089545],
  ["oh-sp-36", "oh-other-neutral-grassl-pl-5", -1.715855, 55.0912],
  ["oh-sp-37", "oh-other-neutral-grassl-pl-5", -1.712353, 55.092987],
  ["oh-sp-38", "oh-non-cereal-crops-pl-1", -1.711293, 55.092569],
  ["oh-sp-39", "oh-other-woodland-mixed-pl-2", -1.69583, 55.091364],
  ["oh-sp-40", "oh-other-neutral-grassl-pl-5", -1.710606, 55.090689],
  ["oh-sp-41", "oh-other-neutral-grassl-pl-5", -1.712136, 55.089425],
];

/**
 * Status per survey point per season tab:
 * - Year-round: the "Year-Round Habitat Imagery Survey" task at that point (one task per point).
 * - Spring / Fall: the invertebrate sampling mission at that point (one mission per point).
 * Points that aren't part of a season's survey are left off the map for that season.
 */
const STATUSES: Record<Season, Record<string, [DerivedStatus, boolean]>> = {
  "year-round": {
    "oh-sp-1": ["NotStarted", true], "oh-sp-2": ["NotStarted", true], "oh-sp-3": ["NotStarted", true],
    "oh-sp-4": ["NotStarted", true], "oh-sp-5": ["NotStarted", true], "oh-sp-6": ["NotStarted", true],
    "oh-sp-7": ["NotStarted", true], "oh-sp-8": ["PhotosUploaded", true], "oh-sp-9": ["PhotosUploaded", true],
    "oh-sp-11": ["Done", false], "oh-sp-12": ["PhotosUploaded", true], "oh-sp-13": ["PhotosUploaded", true],
    "oh-sp-14": ["PhotosUploaded", true], "oh-sp-15": ["PhotosUploaded", true], "oh-sp-16": ["PhotosUploaded", true],
    "oh-sp-17": ["NotStarted", true], "oh-sp-18": ["NotStarted", true], "oh-sp-19": ["NotStarted", true],
    "oh-sp-20": ["PhotosUploaded", true], "oh-sp-22": ["PhotosUploaded", true], "oh-sp-23": ["PhotosUploaded", true],
    "oh-sp-24": ["NotStarted", true], "oh-sp-25": ["Done", false], "oh-sp-26": ["NotStarted", true],
    "oh-sp-27": ["NotStarted", true], "oh-sp-28": ["PhotosUploaded", true], "oh-sp-29": ["Done", false],
    "oh-sp-30": ["PhotosUploaded", true], "oh-sp-31": ["PhotosUploaded", true], "oh-sp-32": ["PhotosUploaded", true],
    "oh-sp-33": ["PhotosUploaded", true], "oh-sp-34": ["PhotosUploaded", true], "oh-sp-35": ["PhotosUploaded", true],
    "oh-sp-36": ["PhotosUploaded", true], "oh-sp-37": ["PhotosUploaded", true],
  },
  spring: {
    "oh-sp-38": ["InProgress", true], "oh-sp-39": ["NotStarted", true], "oh-sp-40": ["NotStarted", true],
  },
  fall: {
    "oh-sp-38": ["NotStarted", true], "oh-sp-39": ["NotStarted", true], "oh-sp-40": ["NotStarted", true],
  },
};

/** The survey points in a season's surveys, with their real status. */
export function surveyPointsFor(season: Season): SurveyPoint[] {
  const statuses = STATUSES[season];
  return RAW.flatMap(([name, parcel, lon, lat]) => {
    const s = statuses[name];
    return s ? [{ name, parcel, lon, lat, status: TO_LEGEND[s[0]], overdue: s[1] }] : [];
  });
}

/** Points with no recorded position (none on Staging for this site). */
export const POINTS_WITHOUT_LOCATION = 0;
