/**
 * Fog-onset forecaster: the chance that dense fog (under 200 m) starts within 3 hours at an airport
 * next to the road. A logistic regression trained on seven winters of airport weather (ml/train_fog.py);
 * the coefficients live in ml/fog-model.json and run here with no library and no network.
 *
 * It only proposes fog watch to a person, with its reasons. It never changes a signal.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Metar } from "./agents.js";

export interface FogModel {
  features: string[];
  mean: number[];
  std: number[];
  coef: number[];
  intercept: number;
  threshold: number;
  evaluation: Record<string, unknown>;
}

export const FOG_MODEL: FogModel = JSON.parse(readFileSync(fileURLToPath(new URL("../ml/fog-model.json", import.meta.url)), "utf8"));

/** Relative humidity from temperature and dew point (Magnus formula), %. */
export function relHumidity(tC: number, dC: number): number {
  const g = (x: number) => (17.625 * x) / (243.04 + x);
  return Math.min(100, 100 * Math.exp(g(dC) - g(tC)));
}

/** Probability of dense-fog onset within 3 h, or null if the observation lacks what the model needs. */
export function fogOnsetProbability(now: Metar, istHour: number, earlier?: Metar | null): number | null {
  if (now.tempC == null || now.dewC == null || now.visM == null) return null;
  const spread = now.tempC - now.dewC;
  const logvis = Math.log10(Math.max(10, Math.min(10_000, now.visM)));
  const prevSpread = earlier?.tempC != null && earlier?.dewC != null ? earlier.tempC - earlier.dewC : spread;
  const prevLogvis = earlier?.visM != null ? Math.log10(Math.max(10, Math.min(10_000, earlier.visM))) : logvis;
  const f: Record<string, number> = {
    spread,
    rh: relHumidity(now.tempC, now.dewC),
    wind: now.windKt ?? 3,
    logvis,
    dspread3: spread - prevSpread,
    dlogvis3: logvis - prevLogvis,
    hsin: Math.sin((2 * Math.PI * istHour) / 24),
    hcos: Math.cos((2 * Math.PI * istHour) / 24),
  };
  let z = FOG_MODEL.intercept;
  FOG_MODEL.features.forEach((name, i) => (z += FOG_MODEL.coef[i] * ((f[name] - FOG_MODEL.mean[i]) / FOG_MODEL.std[i])));
  return 1 / (1 + Math.exp(-z));
}
