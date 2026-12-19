import { blockIndexAt, inSeason, postedNow, zoneKmh } from "./corridor.js";
import type { BlockSignal, Corridor, Dir, VehicleKind } from "./types.js";

/**
 * Speed hotspots for the road authority: where, in the last hour, moving vehicles drove above the
 * limit that applied to them at that spot. It answers "where do we send the patrol, or put the
 * next camera?" from the phones already on the road, with no new hardware.
 *
 * The limit for a vehicle is the lowest of: the posted (or fog-season) limit, the block's advised
 * maximum when the block is yellow or red, and the limit of a village, school, market or bend
 * the vehicle is inside. The reason kept is the limit that was lowest.
 */

/** Over the limit means more than this many km/h above it (as the live compliance count). */
export const HOTSPOT_TOLERANCE_KMH = 5;
/** A cell needs this much moving time before its share means anything. */
export const HOTSPOT_MIN_SECS = 120;

export type LimitWhy = "posted" | "season" | "fog" | "zone";

export interface LimitHere {
  kmh: number;
  why: LimitWhy;
  /** For a zone: its name and kind; for fog, the block state. */
  label: string;
}

/** The limit that applies to one vehicle at one spot, and why. */
export function limitHere(c: Corridor, signal: BlockSignal | null, km: number, kind: VehicleKind, now: number): LimitHere {
  const season = inSeason(c, now);
  let best: LimitHere = { kmh: postedNow(c, now)[kind], why: season ? "season" : "posted", label: season ? "fog-season limit" : "posted limit" };
  const adv = signal && (signal.state === "slow" || signal.state === "danger") ? signal.maxKmh?.[kind] : null;
  if (adv != null && adv < best.kmh) best = { kmh: adv, why: "fog", label: signal!.state === "danger" ? "red block advice" : "yellow block advice" };
  for (const z of c.zones ?? []) {
    if (km < z.kmStart || km > z.kmEnd) continue;
    const kmh = zoneKmh(z, kind, now);
    if (kmh < best.kmh) best = { kmh, why: "zone", label: `${z.name} (${z.kind})` };
  }
  return best;
}

export interface HotspotCell {
  dir: Dir;
  index: number;
  kmStart: number;
  kmEnd: number;
  /** Moving vehicle-seconds seen in this block. */
  secs: number;
  /** Of those, seconds above the limit plus tolerance. */
  overSecs: number;
  /** Highest speed above the limit seen, km/h. */
  worstOverKmh: number;
  /** The limit most often broken here (label as in LimitHere). */
  reason: string | null;
  why: LimitWhy | null;
}

interface Acc {
  secs: number;
  overSecs: number;
  worst: number;
  reasons: Map<string, { secs: number; why: LimitWhy }>;
}

/** A rolling record of moving time and over-limit time per block and direction. */
export class SpeedLog {
  private buckets: { t0: number; cells: Map<string, Acc> }[] = [];
  private lastAt = new Map<string, number>();

  constructor(readonly bucketMs = 5 * 60_000, readonly keepBuckets = 12) {}

  get windowMs() {
    return this.bucketMs * this.keepBuckets;
  }

  /** One position from one vehicle. Time between its posts is counted, capped at 5 s. */
  add(c: Corridor, vehicleId: string, km: number, dir: Dir, speedKmh: number, limit: LimitHere, at: number) {
    const prev = this.lastAt.get(vehicleId);
    this.lastAt.set(vehicleId, at);
    if (speedKmh < 3) return;
    const dt = prev == null ? 2 : Math.min(5, Math.max(0, (at - prev) / 1000));
    if (dt === 0) return;
    const t0 = at - (at % this.bucketMs);
    let b = this.buckets[this.buckets.length - 1];
    if (!b || b.t0 !== t0) {
      b = { t0, cells: new Map() };
      this.buckets.push(b);
      this.buckets = this.buckets.filter((x) => x.t0 > at - this.windowMs);
    }
    const key = `${dir}:${blockIndexAt(c, km)}`;
    const a = b.cells.get(key) ?? { secs: 0, overSecs: 0, worst: 0, reasons: new Map() };
    a.secs += dt;
    const over = speedKmh - limit.kmh;
    if (over > HOTSPOT_TOLERANCE_KMH) {
      a.overSecs += dt;
      a.worst = Math.max(a.worst, over);
      const r = a.reasons.get(limit.label) ?? { secs: 0, why: limit.why };
      r.secs += dt;
      a.reasons.set(limit.label, r);
    }
    b.cells.set(key, a);
    if (this.lastAt.size > 20_000) this.lastAt.clear();
  }

  clear() {
    this.buckets = [];
    this.lastAt.clear();
  }

  /** Every block with any moving time in the window, oldest data dropped. */
  summary(c: Corridor, now: number): HotspotCell[] {
    const sum = new Map<string, Acc>();
    for (const b of this.buckets) {
      if (b.t0 <= now - this.windowMs) continue;
      for (const [k, a] of b.cells) {
        const s = sum.get(k) ?? { secs: 0, overSecs: 0, worst: 0, reasons: new Map() };
        s.secs += a.secs;
        s.overSecs += a.overSecs;
        s.worst = Math.max(s.worst, a.worst);
        for (const [label, r] of a.reasons) {
          const t = s.reasons.get(label) ?? { secs: 0, why: r.why };
          t.secs += r.secs;
          s.reasons.set(label, t);
        }
        sum.set(k, s);
      }
    }
    const out: HotspotCell[] = [];
    for (const [k, a] of sum) {
      const [dir, i] = k.split(":");
      const index = Number(i);
      const kmStart = c.kmStart + index * c.blockKm;
      let top: [string, { secs: number; why: LimitWhy }] | null = null;
      for (const e of a.reasons) if (!top || e[1].secs > top[1].secs) top = e;
      out.push({
        dir: dir as Dir,
        index,
        kmStart,
        kmEnd: Math.min(c.kmEnd, kmStart + c.blockKm),
        secs: Math.round(a.secs),
        overSecs: Math.round(a.overSecs),
        worstOverKmh: Math.round(a.worst),
        reason: top ? top[0] : null,
        why: top ? top[1].why : null,
      });
    }
    return out.sort((x, y) => x.dir.localeCompare(y.dir) || x.index - y.index);
  }
}

/**
 * The stretches to act on first: blocks with enough data and at least 10% of their moving time over
 * the limit; neighbouring such blocks in one direction merge into one stretch. Ranked by over-limit
 * time (not share), so a busy place comes before a quiet one.
 */
export function topHotspots(cells: HotspotCell[], n = 3): HotspotCell[] {
  const hot = cells
    .filter((h) => h.secs >= HOTSPOT_MIN_SECS && h.overSecs > 0 && h.overSecs / h.secs >= 0.1)
    .sort((a, b) => a.dir.localeCompare(b.dir) || a.index - b.index);
  const runs: { cell: HotspotCell; lastIndex: number; topOver: number }[] = [];
  for (const h of hot) {
    const run = runs[runs.length - 1];
    if (run && run.cell.dir === h.dir && h.index === run.lastIndex + 1) {
      const c = run.cell;
      c.kmEnd = h.kmEnd;
      c.secs += h.secs;
      c.overSecs += h.overSecs;
      c.worstOverKmh = Math.max(c.worstOverKmh, h.worstOverKmh);
      if (h.overSecs > run.topOver) Object.assign(c, { reason: h.reason, why: h.why }), (run.topOver = h.overSecs);
      run.lastIndex = h.index;
    } else runs.push({ cell: { ...h }, lastIndex: h.index, topOver: h.overSecs });
  }
  return runs
    .map((r) => r.cell)
    .sort((a, b) => b.overSecs - a.overSecs)
    .slice(0, n);
}

export interface LowCostFix {
  /** What to do, in a few words. */
  measure: string;
  /** The Indian standard it follows. */
  standard: string;
  /** Rough one-time cost in rupees (state Schedule of Rates vary; an engineer prices it). */
  costInr: [number, number];
  /** Enforcement to pair with it while the work is done. */
  enforce: string;
}

/** A VMS gantry with its ATMS share, the usual alternative, per site (rupees, rough). */
export const GANTRY_COST_INR: [number, number] = [5_000_000, 10_000_000];

/**
 * The cheap engineering and enforcement step for a hotspot, by the limit that was broken.
 * Costs are rough ranges for one site, for comparison with a gantry, not a tender estimate.
 */
export function lowCostFix(why: LimitWhy | null, reason: string | null): LowCostFix {
  const r = reason ?? "";
  if (why === "zone" && /school/.test(r))
    return { measure: "Transverse bar markings and rumble strips on both approaches, school-zone signs", standard: "IRC:99 (calming), IRC:67 (signs)", costInr: [150_000, 300_000], enforce: "Interceptor at school opening and closing times" };
  if (why === "zone" && /market|village/.test(r))
    return { measure: "Rumble strips at both entries, raised zebra crossing, market-zone signs", standard: "IRC:99, IRC:103 (pedestrians)", costInr: [200_000, 400_000], enforce: "Interceptor on market days and after dark" };
  if (why === "zone" && /curve|bend/.test(r))
    return { measure: "Solar-blinking chevrons through the bend, advance curve sign, edge studs", standard: "IRC:67, IRC:SP:84 (studs)", costInr: [200_000, 400_000], enforce: "Speed gun before the bend for two weeks, then recheck" };
  if (why === "fog")
    return { measure: "Solar road studs on both edges of this km, fog-zone signs", standard: "IRC:SP:84, IRC:67", costInr: [250_000, 400_000], enforce: "Patrol vehicle with flashers, or a convoy, while the advice is up" };
  return { measure: "Speed-limit repeater signs and edge lines", standard: "IRC:67, IRC:35 (markings)", costInr: [50_000, 150_000], enforce: "Interceptor (speed gun) shift on this km" };
}
