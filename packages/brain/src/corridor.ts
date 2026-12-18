import type { Block, Corridor, Dir } from "./types.js";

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
 * Demo corridor: a 60 km stretch of the Yamuna Expressway near Mathura (km 120–180).
 * Chainage is approximate and labelled as such in the UI; toll plaza position is approximate.
 */
export const YAMUNA_MATHURA: Corridor = {
  id: "yamuna-mathura",
  name: "Yamuna Expressway · Mathura stretch (km 120–180)",
  kmStart: 120,
  kmEnd: 180,
  blockKm: 1,
  postedKmh: { car: 100, two_wheeler: 60, truck: 60, bus: 80, tractor: 25 },
  layout: "divided",
  stopZonesKm: [126.5],
};

/** Demo corridor: a two-way rural road in the sugar belt (illustrative chainage). */
export const RURAL_SUGAR_BELT: Corridor = {
  id: "rural-sugar-belt",
  name: "Rural road · sugar belt near Muzaffarnagar (illustrative, 20 km)",
  kmStart: 0,
  kmEnd: 20,
  blockKm: 1,
  postedKmh: { car: 60, two_wheeler: 50, truck: 50, bus: 50, tractor: 25 },
  layout: "two_way",
  stopZonesKm: [],
};

export const CORRIDORS: Record<string, Corridor> = {
  [YAMUNA_MATHURA.id]: YAMUNA_MATHURA,
  [RURAL_SUGAR_BELT.id]: RURAL_SUGAR_BELT,
};
