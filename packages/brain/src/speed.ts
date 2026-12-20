import type { VehicleKind } from "./types.js";

/**
 * Advised speed = min(physics, authority policy table, posted limit).
 *
 * Physics: stopping distance d = v·t + v² / (2·g·f), solved for v so that d fits inside
 * the usable sight distance. Usable sight = 0.7 × measured visibility (our assumption; see
 * docs/method.md for the sensitivity table).
 */
export const REACTION_S = 2.5;
export const G = 9.81;
export const SIGHT_FACTOR = 0.7;

/** Tyre–road friction used for stopping. Trucks and buses brake worse than cars. */
export const FRICTION: Record<VehicleKind, number> = {
  car: 0.35,
  two_wheeler: 0.3,
  truck: 0.25,
  bus: 0.25,
  tractor: 0.25,
  school_van: 0.3,
};

/** Stopping distance in metres at speed kmh. */
export function stoppingDistanceM(kmh: number, kind: VehicleKind): number {
  const v = kmh / 3.6;
  return v * REACTION_S + (v * v) / (2 * G * FRICTION[kind]);
}

/** Highest speed (km/h) that lets the vehicle stop within the given sight distance. */
export function physicsMaxKmh(sightM: number, kind: VehicleKind): number {
  if (sightM <= 0) return 0;
  const a = 1 / (2 * G * FRICTION[kind]);
  const b = REACTION_S;
  // a·v² + b·v − d = 0  →  v = (−b + √(b² + 4ad)) / 2a
  const v = (-b + Math.sqrt(b * b + 4 * a * sightM)) / (2 * a);
  return v * 3.6;
}

export type PolicyBand = "normal" | "moderate" | "dense" | "very_dense";

/** The authority's policy bands. Below 50 m no number is given (the A16 lesson): hold and convoy. */
export function policyBand(visM: number | null): PolicyBand {
  if (visM == null || visM >= 200) return "normal";
  if (visM >= 100) return "moderate";
  if (visM >= 50) return "dense";
  return "very_dense";
}

const POLICY: Record<Exclude<PolicyBand, "normal" | "very_dense">, { light: number; heavy: number }> = {
  moderate: { light: 60, heavy: 50 },
  dense: { light: 40, heavy: 30 },
};

/** School vans step down with the heavy vehicles in fog: children on board, so the stricter band. */
const HEAVY: VehicleKind[] = ["truck", "bus", "tractor", "school_van"];

/**
 * School vehicles never above 40 km/h: CBSE school-bus guidelines (2012 circular, revised 2017 after the
 * Etah crash in fog) require speed governors set to 40 km/h; Supreme Court and state rules say the same.
 */
export const SCHOOL_VEHICLE_KMH = 40;

/** Round down to a multiple of 10, so advice is easy to read and never rounds up. */
function floor10(x: number): number {
  return Math.max(0, Math.floor(x / 10) * 10);
}

/**
 * The maximum advised speed for one vehicle kind, or null where no number must be shown.
 * Returned speeds are upper limits, never targets.
 */
export function advisedMaxKmh(visM: number | null, kind: VehicleKind, postedKmh: number): number | null {
  const band = policyBand(visM);
  if (band === "very_dense") return null;
  if (band === "normal") {
    if (visM == null) return postedKmh;
    return Math.min(postedKmh, floor10(physicsMaxKmh(visM * SIGHT_FACTOR, kind)));
  }
  const policy = HEAVY.includes(kind) ? POLICY[band].heavy : POLICY[band].light;
  const physics = floor10(physicsMaxKmh(visM! * SIGHT_FACTOR, kind));
  return Math.min(policy, physics, postedKmh);
}

/**
 * Night on an unlit road: dipped headlights light about this far (UNECE R112 low-beam pattern
 * on a flat road; less with oncoming glare). The usable sight is the whole beam, no 0.7 factor:
 * the driver sees the edge of it.
 */
export const LOW_BEAM_M = 60;

/** Highest speed that stops inside the low beam, rounded down to 5 km/h. */
export function lowBeamKmh(kind: VehicleKind): number {
  return Math.floor(physicsMaxKmh(LOW_BEAM_M, kind) / 5) * 5;
}

/**
 * Fog watch is on, but nobody has reported this kilometre yet. Grey stays grey (never green), but
 * the driver gets a number: the speed for 75 m of fog, the middle of the "dense" band. A road with
 * few reporters still gets a safe default, and any real report replaces it.
 */
export const PRECAUTION_VIS_M = 75;

export function precautionKmh(kind: VehicleKind, postedKmh: number): number {
  return advisedMaxKmh(PRECAUTION_VIS_M, kind, postedKmh) ?? 20;
}
