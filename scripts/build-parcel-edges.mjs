// Builds public/missions/ornithology-house-edges.geojson from the site's parcels.
// Run: npm run build:edges
//
// Each parcel edge is classified as:
//   "boundary" — on the outside of the whole site (drawn solid)
//   "division" — inside the site, between parcels (drawn dashed)
// and drawn once, even where neighbouring parcels were digitised with slightly different points.
//
// 1. Site outline: grow every parcel by TOL, merge them, shrink back by TOL. This closes the sliver
//    gaps between parcels that touch without sharing points, leaving only the true outside edge.
// 2. An edge segment is "boundary" if its middle is within TOL of that outline, else "division".
// 3. A segment is skipped if its middle is within TOL of a segment already kept, so a border two
//    parcels both trace (exactly or nearly) is drawn once.
// 4. A segment is skipped where a hedgerow or line of trees runs along it (within HEDGE_TOL): the
//    hedgerow is drawn there and already marks that edge, so the two don't show side by side.
import { readFileSync, writeFileSync } from "node:fs";
import * as turf from "@turf/turf";

const IN = "public/missions/ornithology-house.geojson";
const OUT = "public/missions/ornithology-house-edges.geojson";
const TOL = 3; // metres
const HEDGE_TOL = 6; // metres: hedgerows are digitised a few metres off the parcel edges they follow

const site = JSON.parse(readFileSync(IN, "utf8"));
const parcels = site.features.filter((f) => !f.properties.linear);
const hedgerows = site.features.filter((f) => f.properties.linear);

// 1. Site outline (morphological closing).
let merged = null;
for (const p of parcels) {
  const grown = turf.buffer(p, TOL, { units: "meters" });
  merged = merged ? turf.union(turf.featureCollection([merged, grown])) : grown;
}
const outline = turf.buffer(merged, -TOL, { units: "meters" });
const outlineLines = turf.flatten(turf.polygonToLine(outline)).features;

const near = (pt, lines, tol) => lines.some((l) => turf.pointToLineDistance(pt, l, { units: "meters" }) < tol);

// 2–3. Classify and de-duplicate segments, walking each parcel ring.
const kept = [];
const lines = [];
let counts = { boundary: 0, division: 0, skipped: 0, underHedgerow: 0 };
for (const p of parcels) {
  const g = p.geometry;
  const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
  for (const ring of rings) {
    let chain = [], kind = null;
    const flush = () => {
      if (chain.length >= 2) lines.push(turf.lineString(chain, { kind }));
      chain = []; kind = null;
    };
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1];
      const seg = turf.lineString([a, b]);
      const mid = turf.midpoint(a, b);
      if (near(mid, kept, TOL * 0.6)) { counts.skipped++; flush(); continue; }
      // Both ends must be near the hedgerow, so an edge that only touches its end isn't hidden.
      if (near(turf.point(a), hedgerows, HEDGE_TOL) && near(turf.point(b), hedgerows, HEDGE_TOL) && near(mid, hedgerows, HEDGE_TOL)) {
        counts.underHedgerow++; kept.push(seg); flush(); continue;
      }
      kept.push(seg);
      const k = near(mid, outlineLines, TOL) ? "boundary" : "division";
      counts[k]++;
      if (k !== kind) { flush(); kind = k; chain.push(a); }
      chain.push(b);
    }
    flush();
  }
}

writeFileSync(OUT, JSON.stringify(turf.featureCollection(lines)));
console.log(`${OUT}: ${lines.length} lines (segments: ${counts.boundary} boundary, ${counts.division} division, ${counts.skipped} duplicates skipped, ${counts.underHedgerow} hidden under hedgerows)`);
