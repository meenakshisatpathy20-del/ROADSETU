/**
 * Builds the real Yamuna Expressway road line for GPS mode, from Amazon Location Service
 * (Routes v2, CalculateRoutes). Run once on deploy, with AWS credentials:
 *
 *   AWS_REGION=ap-south-1 npx tsx scripts/build-road.ts
 *
 * Writes data/yamuna-road.json: the centreline from the Greater Noida end (km 0) to the Agra end.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CalculateRoutesCommand, GeoRoutesClient } from "@aws-sdk/client-geo-routes";
import { chainage, haversineM, type RoadLine } from "@roadsetu/brain";

// The expressway's two ends: Zero Point, Greater Noida, and the Kuberpur end, Agra.
const START: [number, number] = [77.4985, 28.448];
const END: [number, number] = [78.1208, 27.2239];
const OUT = process.env.ROAD_FILE ?? resolve(dirname(fileURLToPath(import.meta.url)), "../data/yamuna-road.json");

/** Douglas–Peucker in metres (flat projection is fine at this scale), to keep the file small. */
function simplify(pts: [number, number][], tolM: number): [number, number][] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const k = Math.cos((27.8 * Math.PI) / 180) * 111_195;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = [pts[a][0] * k, pts[a][1] * 111_195];
    const [bx, by] = [pts[b][0] * k, pts[b][1] * 111_195];
    let max = 0;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [pts[i][0] * k, pts[i][1] * 111_195];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tolM && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

const client = new GeoRoutesClient({ region: process.env.AWS_REGION ?? "ap-south-1" });
const out = await client.send(
  new CalculateRoutesCommand({ Origin: START, Destination: END, TravelMode: "Car", LegGeometryFormat: "Simple" }),
);
const coords: [number, number][] = [];
for (const leg of out.Routes?.[0]?.Legs ?? []) for (const p of leg.Geometry?.LineString ?? []) coords.push([p[0], p[1]]);
if (coords.length < 2) throw new Error("No route geometry returned");
const line: RoadLine = {
  id: "yamuna-expressway",
  kmAtStart: 0,
  coords: simplify(coords, 4).map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]),
  source: "Amazon Location Service (Routes v2), Zero Point Greater Noida to Agra",
};
const km = chainage(line).lengthM / 1000;
console.log(`Road line: ${coords.length} points → ${line.coords.length} after simplifying; ${km.toFixed(1)} km`);
if (km < 158 || km > 172) console.warn(`Warning: expected about 165 km; got ${km.toFixed(1)}. Check that the route stayed on the expressway.`);
console.log(`Ends ${(haversineM(line.coords[0], START)).toFixed(0)} m and ${(haversineM(line.coords[line.coords.length - 1], END)).toFixed(0)} m from the named points`);
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(line));
console.log(`Wrote ${OUT}`);
