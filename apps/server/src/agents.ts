/**
 * Small AI helpers, each with a fixed job and a rule-based fallback. None of them sets a signal:
 *  1. Fog-risk briefing: airport weather → rules decide whether to propose fog watch; the model
 *     only writes the two sentences a person reads before approving.
 *  2. Shift summary: the audit log → a short handover note for the next officer.
 *  3. Voice fallback: words the fixed phrase matcher did not catch → one of the fixed intents, or none.
 */
import { draft } from "./aws.js";
import type { World } from "./world.js";
import { FOG_MODEL, fogOnsetProbability } from "./fogModel.js";

// ---------- 1. Fog-risk briefing ----------

export interface Metar {
  station: string;
  raw: string;
  visM: number | null;
  tempC: number | null;
  dewC: number | null;
  windKt: number | null;
  fog: boolean;
  /** Day and time of the observation, "DDHHMM" UTC, when the report carries it. */
  timeZ?: string;
  /** The same station about 3 hours earlier, for the forecaster's trends. */
  earlier?: Metar | null;
}

/** Parse an Indian METAR (visibility in metres, 4 digits after the wind group). */
export function parseMetar(raw: string): Metar {
  const t = raw.trim().split(/\s+/);
  const station = t[0] === "METAR" || t[0] === "SPECI" ? t[1] : t[0];
  let visM: number | null = null;
  let windKt: number | null = null;
  let tempC: number | null = null;
  let dewC: number | null = null;
  const wi = t.findIndex((x) => /^(\d{3}|VRB)\d{2,3}(G\d{2,3})?(KT|MPS)$/.test(x));
  if (wi >= 0) {
    const m = /^(?:\d{3}|VRB)(\d{2,3})(?:G\d{2,3})?(KT|MPS)$/.exec(t[wi])!;
    windKt = m[2] === "MPS" ? Math.round(Number(m[1]) * 1.944) : Number(m[1]);
    for (let i = wi + 1; i < Math.min(t.length, wi + 4); i++) {
      if (/^\d{3}V\d{3}$/.test(t[i])) continue;
      if (/^\d{4}$/.test(t[i])) { visM = Number(t[i]) === 9999 ? 10_000 : Number(t[i]); break; }
      if (t[i] === "CAVOK") { visM = 10_000; break; }
    }
  }
  const td = t.find((x) => /^M?\d{2}\/M?\d{2}$/.test(x));
  if (td) {
    const [a, b] = td.split("/").map((x) => (x.startsWith("M") ? -Number(x.slice(1)) : Number(x)));
    tempC = a;
    dewC = b;
  }
  const fog = t.some((x) => /^(\+|-)?(MI|BC|PR|FZ)?FG$/.test(x));
  const tz = t.find((x) => /^\d{6}Z$/.test(x));
  return { station, raw, visM, tempC, dewC, windKt, fog, timeZ: tz ? tz.slice(0, 6) : undefined };
}

/**
 * Fog now (observed at the airport), or fog coming: the forecaster trained on seven winters of airport
 * weather gives the chance of dense fog within 3 hours. Either puts a proposal in front of a person.
 */
export function fogRisk(obs: Metar[], istHour: number): { risk: boolean; evidence: string[]; forecast: { station: string; p: number }[] } {
  const evidence: string[] = [];
  const forecast: { station: string; p: number }[] = [];
  for (const o of obs) {
    const p = fogOnsetProbability(o, istHour, o.earlier);
    if (p != null) forecast.push({ station: o.station, p: Math.round(p * 100) / 100 });
    if (o.visM != null && o.visM < 1000) evidence.push(`${o.station}: visibility ${o.visM} m`);
    else if (o.fog) evidence.push(`${o.station}: fog reported`);
    else if (p != null && p >= FOG_MODEL.threshold)
      evidence.push(`${o.station}: dense fog likely within 3 h (forecaster ${Math.round(p * 100)}%; air ${o.tempC}/${o.dewC} °C, wind ${o.windKt ?? "?"} kt)`);
  }
  return { risk: evidence.length > 0, evidence, forecast };
}

/** Airports either side of the corridor: Agra (VIAG) and Delhi (VIDP). */
export const FOG_STATIONS = ["VIAG", "VIDP"];

/** Latest METAR per station: aviationweather.gov (NOAA), else the Iowa Environmental Mesonet archive. */
export async function fetchMetars(): Promise<Metar[]> {
  const latest = new Map<string, Metar>();
  const all: Metar[] = [];
  try {
    const r = await fetch(`https://aviationweather.gov/api/data/metar?ids=${FOG_STATIONS.join(",")}&format=raw&hours=4`, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "roadsetu-prototype" } });
    if (!r.ok) throw new Error(`NOAA ${r.status}`);
    for (const line of (await r.text()).split("\n").map((l) => l.trim()).filter(Boolean)) {
      const m = parseMetar(line);
      all.push(m);
      if (!latest.has(m.station)) latest.set(m.station, m); // newest first
    }
  } catch {
    /* fall through to the Mesonet archive */
  }
  if (latest.size) return withEarlier([...latest.values()], all);
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16) + "Z";
  const q = FOG_STATIONS.map((s) => `station=${s}`).join("&");
  const r = await fetch(`https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?${q}&data=metar&tz=Etc/UTC&format=onlycomma&sts=${iso(Date.now() - 4 * 3600_000)}&ets=${iso(Date.now())}&report_type=3&report_type=4`, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Mesonet ${r.status}`);
  for (const row of (await r.text()).split("\n").slice(1)) {
    const raw = row.split(",").slice(2).join(",").trim();
    if (!raw) continue;
    const m = parseMetar(raw);
    all.push(m);
    latest.set(m.station, m); // oldest first: last wins
  }
  if (!latest.size) throw new Error("no recent METAR");
  return withEarlier([...latest.values()], all);
}

/** Minutes since the start of the month for a "DDHHMM" time group. */
const zMinutes = (z?: string) => (z ? Number(z.slice(0, 2)) * 1440 + Number(z.slice(2, 4)) * 60 + Number(z.slice(4, 6)) : NaN);

/** Attach to each latest report the same station's report closest to 3 hours before it. */
export function withEarlier(latest: Metar[], all: Metar[]): Metar[] {
  return latest.map((m) => {
    const t = zMinutes(m.timeZ);
    let best: Metar | null = null, gap = Infinity;
    for (const o of all) {
      if (o.station !== m.station || o === m) continue;
      const g = Math.abs(t - zMinutes(o.timeZ) - 180);
      if (g < gap && g <= 60) { gap = g; best = o; }
    }
    return { ...m, earlier: best };
  });
}

const istHourNow = () => new Date(Date.now() + 5.5 * 3600_000).getUTCHours();

/** Check the weather and, if the rule says so, put a fog-watch proposal in front of a person. */
export async function fogBriefing(w: World, obs?: Metar[]): Promise<{ risk: boolean; evidence: string[]; proposed: boolean; raw: string[]; forecast: { station: string; p: number }[]; model: { auc: unknown; recall: unknown; fewerAlarmsPct: number } }> {
  const metars = obs ?? (await fetchMetars());
  const { risk, evidence, forecast } = fogRisk(metars, istHourNow());
  const ev = FOG_MODEL.evaluation as { auc: number; model: { recall: number }; alertsPer100Hours: { model: number; oldRule: number } };
  const model = { auc: ev.auc, recall: ev.model.recall, fewerAlarmsPct: Math.round(100 * (1 - ev.alertsPer100Hours.model / ev.alertsPer100Hours.oldRule)) };
  if (!risk || w.fogWatchActive) return { risk, evidence, proposed: false, raw: metars.map((m) => m.raw), forecast, model };
  const rules = `Fog risk on the corridor: ${evidence.join("; ")}. Turn fog watch on so no block shows green without fresh evidence.`;
  const ai = await draft(
    "You write a fog-risk briefing for a highway control-room officer in India. Two short sentences, plain English. Use only the observations given; never invent numbers or places. Say what was observed and why fog watch would help. Do not decide for the officer.",
    `Corridor: ${w.corridor.name}.\nObservations (METAR):\n${metars.map((m) => m.raw).join("\n")}\nRule findings: ${evidence.join("; ")}`,
    160,
  );
  const p = w.proposeFogWatch(ai ? `Turn fog watch on? ${ai}` : `Turn fog watch on? ${rules}`, evidence, ai ? "bedrock" : "rules");
  return { risk, evidence, proposed: !!p, raw: metars.map((m) => m.raw), forecast, model };
}

// ---------- 2. Shift summary ----------

export async function shiftSummary(w: World): Promise<{ text: string; by: "bedrock" | "rules" }> {
  const st = w.publicState();
  const counts: Record<string, number> = {};
  for (const s of st.snapshot.signals) counts[s.state] = (counts[s.state] ?? 0) + 1;
  const open = st.proposals.filter((p) => p.status === "open").length;
  const rules = [
    `Fog watch ${st.fogWatchActive ? "ON" : "off"}.`,
    `Blocks: ${counts.danger ?? 0} red, ${counts.hold ?? 0} hold, ${counts.slow ?? 0} yellow, ${counts.nodata ?? 0} no data, ${counts.clear ?? 0} green.`,
    `${open} decision${open === 1 ? "" : "s"} waiting; ${st.broadcasts.length} public alert${st.broadcasts.length === 1 ? "" : "s"} issued.`,
    `Speed compliance in yellow and red: ${st.compliance.inScope ? Math.round((100 * st.compliance.within) / st.compliance.inScope) + "%" : "no vehicles"}.`,
    st.hotspots.top.length
      ? `Speeding hotspots, last ${st.hotspots.windowMin} min: ${st.hotspots.top
          .map((h) => `km ${h.kmStart}–${h.kmEnd} ${h.dir === "up" ? "→" : "←"} ${Math.round((100 * h.overSecs) / h.secs)}% over the ${h.reason}`)
          .join("; ")}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  const log = st.audit.slice(-40).map((l) => `${new Date(l.at).toISOString().slice(11, 19)} ${l.kind}: ${l.text}`).join("\n");
  const ai = await draft(
    "You write a handover note for the next highway control-room officer. At most 5 short bullet lines, plain English. Use only facts in the log and counts; never invent. Start with anything that needs a decision now.",
    `Counts: ${rules}\nAudit log (UTC):\n${log}`,
    300,
  );
  return ai ? { text: ai, by: "bedrock" } : { text: rules, by: "rules" };
}

// ---------- 3. Voice fallback ----------

export const INTENTS = ["ack", "ahead", "report_stop", "confirm_crash", "help"] as const;
export type Intent = (typeof INTENTS)[number];

export async function understand(text: string): Promise<Intent | null> {
  const t = text.slice(0, 200);
  const ai = await draft(
    `A driver spoke to a road-safety app in Hindi, Hinglish or English. Map the words to exactly one label, or NONE:
ack = okay / understood
ahead = asking what is ahead on the road
report_stop = a vehicle is stopped or broken down on the road
confirm_crash = there has been an accident or collision
help = asking for help / emergency
Reply with the label only.`,
    t,
    5,
  );
  const label = ai?.trim().toLowerCase().replace(/[^a-z_]/g, "");
  return (INTENTS as readonly string[]).includes(label ?? "") ? (label as Intent) : null;
}
