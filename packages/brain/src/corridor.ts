import { RURAL_OSM_ZONES } from "./zones-rural.js";
import type { SpeedZone, VehicleKind, Block, Corridor, Dir } from "./types.js";
import { SCHOOL_VEHICLE_KMH } from "./speed.js";

/** All blocks of a corridor, for both directions. Block index 0 starts at kmStart. */
export function buildBlocks(c: Corridor): Block[] {
  const n = Math.ceil((c.kmEnd - c.kmStart) / c.blockKm);
  const out: Block[] = [];
  for (const dir of ["up", "down"] as Dir[]) {
    for (let i = 0; i < n; i++) {
      const kmStart = c.kmStart + i * c.blockKm;
      out.push({ id: `${dir}-${i}`, dir, index: i, kmStart, kmEnd: Math.min(c.kmEnd, kmStart + c.blockKm) });
    }
  }
  return out;
}

export function blockIndexAt(c: Corridor, km: number): number {
  const n = Math.ceil((c.kmEnd - c.kmStart) / c.blockKm);
  return Math.min(n - 1, Math.max(0, Math.floor((km - c.kmStart) / c.blockKm)));
}

export function blockCount(c: Corridor): number {
  return Math.ceil((c.kmEnd - c.kmStart) / c.blockKm);
}

/** +1 when km grows in the direction of travel, −1 otherwise. */
export function sign(dir: Dir): 1 | -1 {
  return dir === "up" ? 1 : -1;
}

/**
 * Index of the block that is `n` blocks *behind* block i (upstream, where the traffic that
 * will reach block i is now). Returns null outside the corridor.
 */
export function upstreamIndex(c: Corridor, dir: Dir, i: number, n: number): number | null {
  const j = i - sign(dir) * n;
  return j >= 0 && j < blockCount(c) ? j : null;
}

/** Metres from position km (travelling in dir) to a point at hazardKm ahead. Negative if behind. */
export function distanceAheadM(dir: Dir, km: number, hazardKm: number): number {
  return (hazardKm - km) * sign(dir) * 1000;
}

/** The km at which a vehicle travelling in dir enters the block. */
export function blockEntryKm(b: { dir: Dir; kmStart: number; kmEnd: number }): number {
  return b.dir === "up" ? b.kmStart : b.kmEnd;
}

export function inStopZone(c: Corridor, km: number, radiusM = 300): boolean {
  return c.stopZonesKm.some((z) => Math.abs(z - km) * 1000 <= radiusM);
}

/**
 * Demo corridor: km 95–155 of the Yamuna Expressway (165.5 km, Greater Noida to Agra), from the
 * Mathura toll plaza (km stone 95) to past the Agra toll plaza (km stone 150), as listed by YEIDA.
 * Normal limits 100 km/h light and 80 km/h heavy. Fog-season limits 75 / 60: the YEIDA order of
 * 24 Nov 2026 cut the limit to 75 km/h from 25 Nov 2026 to 15 Feb 2027 (it was 15 Dec – 15 Feb in 2025–26).
 */
export const YAMUNA_MATHURA: Corridor = {
  id: "yamuna-mathura",
  name: "Yamuna Expressway · km 95–155 (Mathura toll to Agra toll)",
  kmStart: 95,
  kmEnd: 155,
  blockKm: 1,
  postedKmh: { car: 100, two_wheeler: 60, truck: 80, bus: 80, tractor: 25, school_van: 40 },
  season: { label: "Fog-season limit (25 Nov – 15 Feb)", from: "11-25", to: "02-15", postedKmh: { car: 75, two_wheeler: 60, truck: 60, bus: 60, tractor: 25, school_van: 40 } },
  layout: "divided",
  stopZonesKm: [95, 150],
  stopZoneNames: ["Mathura toll plaza", "Agra toll plaza"],
  // The 16 Dec 2025 crash was on the Agra → Noida carriageway: the demo drives that way.
  demoStartKm: 131.4,
  demoDir: "down",
  dirNames: { up: "Agra", down: "Noida" },
  shortName: "Yamuna Expwy",
};

/**
 * Rural corridor: the first 20 km of the Shamli → Muzaffarnagar highway, a two-way road
 * through the sugar belt. Road line and km are real (OpenStreetMap, km 0 at Shamli); OSM maps
 * no school or market on it, so the zones below are examples the road authority would replace.
 */
export const RURAL_SUGAR_BELT: Corridor = {
  id: "rural-sugar-belt",
  name: "Rural road · Shamli → Muzaffarnagar highway, 40 km (real road)",
  kmStart: 0,
  kmEnd: 40,
  blockKm: 1,
  postedKmh: { car: 60, two_wheeler: 50, truck: 50, bus: 50, tractor: 25, school_van: 40 },
  layout: "two_way",
  stopZonesKm: [],
  // Real zones come from OpenStreetMap (apps/server/scripts/osm-zones.ts → zones-rural.ts): the aloo and
  // daal mandis at km 39.1–39.8 and two bends whose radius on the OSM line is under 230 m. OpenStreetMap maps
  // no school or market on the first 20 km, so two examples sit at real villages (Banat, Butrara), marked
  // "example" in every screen; the road authority enters the real ones once.
  zones: [
    { kmStart: 3.2, kmEnd: 4.0, kind: "school", name: "school near Banat", kmh: 30, heavyKmh: 25, source: "example" },
    { kmStart: 9.6, kmEnd: 10.8, kind: "market", name: "Butrara market", kmh: 40, heavyKmh: 30, nightKmh: 30, source: "example" },
    ...RURAL_OSM_ZONES,
  ],
  demoStartKm: 6.5,
  dirNames: { up: "Muzaffarnagar", down: "Shamli" },
  shortName: "Rural road",
};

export const CORRIDORS: Record<string, Corridor> = {
  [YAMUNA_MATHURA.id]: YAMUNA_MATHURA,
  [RURAL_SUGAR_BELT.id]: RURAL_SUGAR_BELT,
};

/** India-time month-day "MM-DD" for an epoch ms. */
function istMonthDay(now: number): string {
  const d = new Date(now + 5.5 * 3600_000);
  return `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** True when the seasonal limits apply (the window may wrap the new year). */
export function inSeason(c: Corridor, now: number): boolean {
  if (!c.season) return false;
  const md = istMonthDay(now);
  const { from, to } = c.season;
  return from <= to ? md >= from && md <= to : md >= from || md <= to;
}

/** The posted limits in force at this moment. */
export function postedNow(c: Corridor, now: number): Record<VehicleKind, number> {
  const p = inSeason(c, now) ? c.season!.postedKmh : c.postedKmh;
  // A school vehicle is never above its governed speed, whatever the road's own limit.
  return { ...p, school_van: Math.min(p.school_van ?? SCHOOL_VEHICLE_KMH, SCHOOL_VEHICLE_KMH) };
}

/** Announce a speed zone this far before it starts. */
export const ZONE_WARN_M = 500;

function istHour(now: number): number {
  return new Date(now + 5.5 * 3600_000).getUTCHours();
}

/**
 * School hours (India time, Monday to Saturday): when children walk to the gate and vans stop at it.
 * Defaults the district replaces with each school's real timings (fog orders often move them to 10:00–15:00).
 */
export const SCHOOL_HOURS: [number, number][] = [[7, 9], [13, 15]];
/** Every vehicle, in a school zone during school hours (the school-zone limit in UP's draft context-based speed policy). */
export const SCHOOL_HOURS_KMH = 25;

export function schoolHours(now: number, hours: [number, number][] = SCHOOL_HOURS): boolean {
  const d = new Date(now + 5.5 * 3600_000);
  if (d.getUTCDay() === 0) return false;
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  return hours.some(([a, b]) => h >= a && h < b);
}

/** The zone limit for one vehicle kind at this moment (night limits apply 18:00–06:00 IST; school zones drop in school hours). */
export function zoneKmh(z: SpeedZone, kind: VehicleKind, now: number): number {
  const heavy = kind === "truck" || kind === "bus" || kind === "tractor" || kind === "school_van";
  const h = istHour(now);
  const night = h >= 18 || h < 6;
  const school = z.kind === "school" && schoolHours(now) ? SCHOOL_HOURS_KMH : z.kmh;
  return Math.min(z.kmh, school, heavy ? z.heavyKmh ?? z.kmh : z.kmh, night ? z.nightKmh ?? z.kmh : z.kmh);
}

/** The zone the vehicle is in, or the next one within ZONE_WARN_M ahead in its direction. */
export function zoneNear(c: Corridor, km: number, dir: Dir, kind: VehicleKind, now: number): { zone: SpeedZone; distanceM: number; kmh: number } | null {
  let best: { zone: SpeedZone; distanceM: number; kmh: number } | null = null;
  for (const z of c.zones ?? []) {
    const inside = km >= z.kmStart && km <= z.kmEnd;
    const d = inside ? 0 : distanceAheadM(dir, km, dir === "up" ? z.kmStart : z.kmEnd);
    if (!inside && (d <= 0 || d > ZONE_WARN_M)) continue;
    const kmh = zoneKmh(z, kind, now);
    if (!best || d < best.distanceM) best = { zone: z, distanceM: d, kmh };
  }
  return best;
}
