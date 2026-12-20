import { blockEntryKm, blockIndexAt, buildBlocks, distanceAheadM, postedNow, upstreamIndex } from "./corridor.js";
import { advisedMaxKmh, policyBand } from "./speed.js";
import type {
  Block,
  BlockSignal,
  Corridor,
  Dir,
  EngineOptions,
  Reading,
  SignalState,
  VehicleKind,
} from "./types.js";
import { DEFAULT_OPTIONS } from "./types.js";

const KINDS: VehicleKind[] = ["car", "truck", "bus", "two_wheeler", "tractor", "school_van"];

/** Higher = more severe. "nodata" is above "clear": unknown is never shown as safe. */
export const SEVERITY: Record<SignalState, number> = { clear: 0, nodata: 1, slow: 2, hold: 3, danger: 4 };

/** Speed cap (km/h) inside danger blocks: pass the hazard very slowly. */
export const DANGER_MAX_KMH = 20;

/**
 * Inside a red zone the speed steps down towards the hazard (as in work-zone practice, IRC:SP:55):
 * 40 km/h from 2 km out, 30 from 1 km, 20 in the last kilometre. A flat 20 for 2–3 km would be
 * ignored by drivers and would invite rear-end crashes from vehicles without the app.
 */
export function dangerCapKmh(hazardDistM: number | null): number {
  if (hazardDistM == null || hazardDistM < 1000) return DANGER_MAX_KMH;
  return hazardDistM < 2000 ? 30 : 40;
}

const HOLDING_RE = / \(holding: better conditions must last [\d.]+ min\)/g;

/** Radius within which two reports are treated as the same hazard. */
const SAME_SPOT_M = 300;

interface Hazard {
  km: number;
  dir: Dir;
  evidence: string[];
  at: number;
  confirmed: boolean;
}

export interface SignalSnapshot {
  corridorId: string;
  computedAt: number;
  signals: BlockSignal[];
  /** Per block id, since when a better state has been waiting (hysteresis). */
  improving: Record<string, number>;
}

function freshReadings(readings: Reading[], now: number, ttlMs: number): Reading[] {
  return readings.filter((r) => now - r.at <= ttlMs && r.at <= now + 5_000);
}

function sameSpot(a: number, b: number): boolean {
  return Math.abs(a - b) * 1000 <= SAME_SPOT_M;
}

/** Applies to both carriageways? Visibility does; a stopped vehicle only blocks its own (on divided roads). */
function dirMatches(c: Corridor, r: Reading, dir: Dir): boolean {
  if (r.kind === "visibility") return true;
  return c.layout === "two_way" ? true : r.dir === dir;
}

/**
 * Confirmed hazards. A hazard is confirmed by one high-trust report, by two medium-trust
 * reports from different senders at the same spot, or by an auto-flare that its own driver
 * confirms by voice. A single medium-trust report is a *possible* hazard (slow, not danger).
 * A high-trust "clear" newer than all the evidence cancels it.
 */
export function findHazards(c: Corridor, fresh: Reading[], dir: Dir, fogWatch = false): Hazard[] {
  const stops = fresh
    .filter((r) => r.kind === "stopped" && r.dir === dir)
    .sort((a, b) => a.at - b.at);
  const clears = fresh.filter((r) => r.kind === "clear" && r.trust === "high" && (c.layout === "two_way" || r.dir === dir));
  const slowdownBlocks = fresh.filter((r) => r.kind === "slowdown" && r.source === "probe");

  // Cluster reports that are at the same spot.
  const clusters: Reading[][] = [];
  for (const r of stops) {
    const cl = clusters.find((g) => sameSpot(g[0].km, r.km));
    if (cl) cl.push(r);
    else clusters.push([r]);
  }

  const out: Hazard[] = [];
  for (const g of clusters) {
    const latest = Math.max(...g.map((r) => r.at));
    if (clears.some((cr) => sameSpot(cr.km, g[0].km) && cr.at > latest)) continue;

    const high = g.some((r) => r.trust === "high");
    const mediumSenders = new Set(g.filter((r) => r.trust === "medium").map((r) => r.senderId));
    const flareConfirmedByOwnDriver = g.some(
      (f) => f.source === "auto_flare" && g.some((v) => v.source === "driver_voice" && v.senderId === f.senderId && v.at >= f.at),
    );
    // In a traffic jam many vehicles stop together: an auto-flare there is a slowdown, not a crash.
    // Not in fog: a queue whose tail makes two vehicles stop hard from 40+ km/h is itself the hazard
    // that causes rear-end pile-ups (found with the impact simulation, scripts/impact.ts).
    const onlyFlares = g.every((r) => r.source === "auto_flare");
    const inJam = !fogWatch && onlyFlares && slowdownBlocks.some((s) => sameSpot(s.km, g[0].km));

    const confirmed = !inJam && (high || mediumSenders.size >= 2 || flareConfirmedByOwnDriver);
    const kmAvg = g.reduce((s, r) => s + r.km, 0) / g.length;
    out.push({ km: kmAvg, dir, evidence: g.map((r) => r.id), at: latest, confirmed });
  }
  return out;
}

/**
 * Worst accepted visibility for a block. A reading describes its own block and the next block
 * on each side. High trust counts alone; medium trust needs two different senders that agree on
 * the band; low trust is context only.
 */
export function blockVisibility(
  c: Corridor,
  fresh: Reading[],
  b: Block,
  now: number,
  visWindowMs: number,
): { visM: number | null; evidence: string[]; lone: { visM: number; id: string } | null } {
  const near = fresh.filter(
    (r) =>
      r.kind === "visibility" &&
      r.visM != null &&
      now - r.at <= visWindowMs &&
      r.km >= b.kmStart - c.blockKm &&
      r.km < b.kmEnd + c.blockKm,
  );
  const accepted: { visM: number; ids: string[] }[] = [];
  for (const r of near.filter((x) => x.trust === "high")) accepted.push({ visM: r.visM!, ids: [r.id] });
  const med = near.filter((x) => x.trust === "medium");
  for (let i = 0; i < med.length; i++) {
    for (let j = i + 1; j < med.length; j++) {
      const a = med[i];
      const z = med[j];
      if (a.senderId === z.senderId) continue;
      if (policyBand(a.visM!) !== policyBand(z.visM!)) continue;
      // Both agree it is at least this bad: use the less severe of the two.
      accepted.push({ visM: Math.max(a.visM!, z.visM!), ids: [a.id, z.id] });
    }
  }
  // One medium-trust report of poor visibility (a single driver who cannot see): not accepted as
  // a reading, but enough for caution. A single report of good visibility is never enough for green.
  const poor = med.filter((x) => x.visM! < 200).sort((a, z) => a.visM! - z.visM!)[0];
  const lone = poor ? { visM: poor.visM!, id: poor.id } : null;
  if (!accepted.length) return { visM: null, evidence: [], lone };
  const worst = accepted.reduce((m, x) => (x.visM < m.visM ? x : m));
  return { visM: worst.visM, evidence: worst.ids, lone };
}

function maxKmhFor(c: Corridor, state: SignalState, visM: number | null, now: number, hazardDistM: number | null = null): Record<VehicleKind, number | null> | null {
  if (state === "nodata") return null;
  const posted = postedNow(c, now);
  const out = {} as Record<VehicleKind, number | null>;
  for (const k of KINDS) {
    if (state === "hold") out[k] = null;
    else if (state === "danger") {
      const adv = advisedMaxKmh(visM, k, posted[k]);
      out[k] = adv == null ? null : Math.min(adv, dangerCapKmh(hazardDistM));
    } else out[k] = advisedMaxKmh(visM, k, posted[k]);
  }
  return out;
}

/**
 * Computes the signal of every block from fresh readings, applying asymmetric hysteresis:
 * worse states apply at once; better states only after `improveAfterMs`; a danger block only
 * clears when its hazard is confirmed cleared, or becomes "nodata" once its evidence expires.
 */
export function computeSignals(
  c: Corridor,
  readings: Reading[],
  now: number,
  prev?: SignalSnapshot,
  options: Partial<EngineOptions> = {},
): SignalSnapshot {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const fresh = freshReadings(readings, now, opts.ttlMs);
  const blocks = buildBlocks(c);
  const prevById = new Map(prev?.signals.map((s) => [s.blockId, s]) ?? []);
  const improving: Record<string, number> = {};

  // Hazard-driven states, per direction.
  type Mark = { state: SignalState; hazardKm: number; evidence: string[]; reason: string; at: number };
  const marks = new Map<string, Mark>();
  const mark = (dir: Dir, i: number | null, m: Mark) => {
    if (i == null) return;
    const id = `${dir}-${i}`;
    const cur = marks.get(id);
    if (!cur || SEVERITY[m.state] > SEVERITY[cur.state]) marks.set(id, m);
  };
  for (const dir of ["up", "down"] as Dir[]) {
    for (const h of findHazards(c, fresh, dir, opts.fogWatchActive)) {
      const hi = blockIndexAt(c, h.km);
      if (h.confirmed) {
        const base = { hazardKm: h.km, evidence: h.evidence, at: h.at };
        mark(dir, hi, { ...base, state: "danger", reason: "Stopped vehicle in this block" });
        for (let k = 1; k <= opts.protectBlocks; k++)
          mark(dir, upstreamIndex(c, dir, hi, k), { ...base, state: "danger", reason: "Protecting a stopped vehicle ahead" });
        mark(dir, upstreamIndex(c, dir, hi, opts.protectBlocks + 1), {
          ...base,
          state: "slow",
          reason: "Approach: danger signal ahead",
        });
      } else {
        const base = { hazardKm: h.km, evidence: h.evidence, at: h.at };
        mark(dir, hi, { ...base, state: "slow", reason: "Possible stopped vehicle (one report, unconfirmed)" });
        mark(dir, upstreamIndex(c, dir, hi, 1), { ...base, state: "slow", reason: "Possible stopped vehicle ahead (unconfirmed)" });
      }
    }
  }
  // On a two-way road, a confirmed hazard in one lane also slows the other lane at that spot.
  if (c.layout === "two_way") {
    for (const [id, m] of [...marks]) {
      if (m.state !== "danger" || m.reason !== "Stopped vehicle in this block") continue;
      const [dir, idx] = id.split("-");
      const other: Dir = dir === "up" ? "down" : "up";
      mark(other, Number(idx), { ...m, state: "slow", reason: "Stopped vehicle on the other side of the road" });
    }
  }

  const signals: BlockSignal[] = [];
  for (const b of blocks) {
    const vis = blockVisibility(c, fresh, b, now, opts.visWindowMs);
    const inBlock = fresh.filter((r) => r.km >= b.kmStart && r.km < b.kmEnd && dirMatches(c, r, b.dir));
    const slowdown = inBlock.filter((r) => r.kind === "slowdown");
    const flowing = inBlock.filter((r) => r.kind === "flowing");
    const m = marks.get(b.id);

    let state: SignalState;
    let reason: string;
    let evidence: string[] = [...vis.evidence];
    const band = policyBand(vis.visM);
    const hasEvidence = vis.visM != null || flowing.length > 0 || slowdown.length > 0 || inBlock.some((r) => r.kind === "clear");
    // Moving traffic proves there is no stopped vehicle; it says nothing about how far drivers can
    // see (on 16 Dec 2025 traffic was moving fast into the fog). In fog watch, green needs someone
    // who can see: an accepted visibility of 200 m or more, or a toll or patrol "road clear".
    const canSee = (vis.visM != null && vis.visM >= 200) || inBlock.some((r) => r.kind === "clear" && r.trust === "high");

    if (band === "very_dense") {
      state = "hold";
      reason = `Visibility under 50 m (${vis.visM} m): no speed number, hold and convoy at entry points`;
    } else if (band === "dense" || band === "moderate") {
      state = "slow";
      reason = `Visibility about ${vis.visM} m`;
    } else if (vis.lone && (vis.visM == null || vis.visM >= 200)) {
      state = "slow";
      reason = `One report of about ${vis.lone.visM} m visibility (unconfirmed; a second report confirms it)`;
      evidence.push(vis.lone.id);
    } else if (slowdown.length) {
      state = "slow";
      reason = "Traffic slowing sharply here (probe vehicles)";
      evidence.push(...slowdown.map((r) => r.id));
    } else if (!opts.fogWatchActive) {
      state = "clear";
      reason = hasEvidence ? "Fresh evidence of normal traffic" : "Fog watch off: normal conditions";
      evidence.push(...flowing.slice(-3).map((r) => r.id));
    } else if (canSee) {
      state = "clear";
      reason = `Visibility reported ${vis.visM != null ? `about ${vis.visM} m` : "clear by toll or patrol"}`;
    } else {
      state = "nodata";
      reason = flowing.length
        ? "Traffic is moving, but nobody has reported how far they can see (fog watch on)"
        : "No fresh data while fog watch is active";
      evidence.push(...flowing.slice(-3).map((r) => r.id));
    }
    if (m && SEVERITY[m.state] >= SEVERITY[state]) {
      state = m.state;
      reason = m.reason;
      evidence = [...m.evidence, ...evidence];
    }

    // Hysteresis.
    const p = prevById.get(b.id);
    if (p && SEVERITY[state] < SEVERITY[p.state] && state !== "nodata") {
      const hazardCleared =
        p.state === "danger" &&
        !m &&
        p.hazardKm != null &&
        fresh.some((r) => r.kind === "clear" && r.trust === "high" && sameSpot(r.km, p.hazardKm!) && r.at > (p.dataAt ?? 0));
      if (p.state === "danger" && !hazardCleared) {
        // Danger only clears on a confirmed clear. If its evidence has expired, it becomes unknown.
        const stillBacked = p.evidence.some((id) => fresh.some((r) => r.id === id));
        if (stillBacked) {
          state = p.state;
          reason = p.reason;
          evidence = p.evidence;
        } else {
          state = "nodata";
          reason = "Hazard reports expired without a confirmed clear";
        }
      } else if (p.state !== "danger") {
        const since = prev!.improving[b.id] ?? now;
        if (now - since < opts.improveAfterMs) {
          improving[b.id] = since;
          state = p.state;
          reason =
            p.state === "nodata"
              ? `No fresh data yet: green needs ${opts.improveAfterMs / 60_000} min of steady evidence`
              : `${p.reason.replace(HOLDING_RE, "")} (holding: better conditions must last ${opts.improveAfterMs / 60_000} min)`;
          evidence = p.evidence;
        }
      }
    } else if (p && p.state === "danger" && state === "nodata") {
      const stillBacked = p.evidence.some((id) => fresh.some((r) => r.id === id));
      if (stillBacked) {
        state = "danger";
        reason = p.reason;
        evidence = p.evidence;
      }
    }

    const hazardKm = state === "danger" || (state === "slow" && m) ? (m?.hazardKm ?? p?.hazardKm ?? null) : null;
    const entry = blockEntryKm(b);
    const hazardDistM = hazardKm == null ? null : Math.max(0, Math.round(distanceAheadM(b.dir, entry, hazardKm)));
    const evidenceTimes = evidence.map((id) => fresh.find((r) => r.id === id)?.at).filter((t): t is number => t != null);
    signals.push({
      blockId: b.id,
      dir: b.dir,
      index: b.index,
      kmStart: b.kmStart,
      kmEnd: b.kmEnd,
      state,
      maxKmh: maxKmhFor(c, state, vis.visM ?? (state === "slow" && vis.lone ? Math.max(50, vis.lone.visM) : null), now, hazardDistM),
      visM: vis.visM,
      hazardKm,
      hazardDistM,
      reason,
      evidence: [...new Set(evidence)],
      dataAt: evidenceTimes.length ? Math.max(...evidenceTimes) : null,
      since: p && p.state === state ? p.since : now,
    });
  }
  return { corridorId: c.id, computedAt: now, signals, improving };
}
