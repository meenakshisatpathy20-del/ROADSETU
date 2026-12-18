/**
 * Small AI helpers, each with a fixed job and a rule-based fallback. None of them sets a signal:
 *  1. Fog-risk briefing: airport weather → rules decide whether to propose fog watch; the model
 *     only writes the two sentences a person reads before approving.
 *  2. Shift summary: the audit log → a short handover note for the next officer.
 *  3. Voice fallback: words the fixed phrase matcher did not catch → one of the fixed intents, or none.
 */
import { draft } from "./aws.js";
import type { World } from "./world.js";

// ---------- 1. Fog-risk briefing ----------

export interface Metar {
  station: string;
  raw: string;
  visM: number | null;
  tempC: number | null;
  dewC: number | null;
  windKt: number | null;
  fog: boolean;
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
  return { station, raw, visM, tempC, dewC, windKt, fog };
}

/** The rule: fog now, or the classic set-up for radiation fog at night (saturated air, light wind). */
export function fogRisk(obs: Metar[], istHour: number): { risk: boolean; evidence: string[] } {
  const evidence: string[] = [];
  const night = istHour >= 18 || istHour < 9;
  for (const o of obs) {
    if (o.visM != null && o.visM < 1000) evidence.push(`${o.station}: visibility ${o.visM} m`);
    else if (o.fog) evidence.push(`${o.station}: fog reported`);
    else if (night && o.tempC != null && o.dewC != null && o.tempC - o.dewC <= 2 && (o.windKt ?? 99) <= 5)
      evidence.push(`${o.station}: air near saturation (${o.tempC}/${o.dewC} °C) with ${o.windKt} kt wind at night`);
  }
  return { risk: evidence.length > 0, evidence };
}

/** Airports either side of the corridor: Agra (VIAG) and Delhi (VIDP). */
export const FOG_STATIONS = ["VIAG", "VIDP"];

/** Latest METAR per station: aviationweather.gov (NOAA), else the Iowa Environmental Mesonet archive. */
export async function fetchMetars(): Promise<Metar[]> {
  const latest = new Map<string, Metar>();
  try {
    const r = await fetch(`https://aviationweather.gov/api/data/metar?ids=${FOG_STATIONS.join(",")}&format=raw&hours=2`, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "roadsetu-prototype" } });
    if (!r.ok) throw new Error(`NOAA ${r.status}`);
    for (const line of (await r.text()).split("\n").map((l) => l.trim()).filter(Boolean)) {
      const m = parseMetar(line);
      if (!latest.has(m.station)) latest.set(m.station, m); // newest first
    }
  } catch {
    /* fall through to the Mesonet archive */
  }
  if (latest.size) return [...latest.values()];
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16) + "Z";
  const q = FOG_STATIONS.map((s) => `station=${s}`).join("&");
  const r = await fetch(`https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?${q}&data=metar&tz=Etc/UTC&format=onlycomma&sts=${iso(Date.now() - 3 * 3600_000)}&ets=${iso(Date.now())}&report_type=3&report_type=4`, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Mesonet ${r.status}`);
  for (const row of (await r.text()).split("\n").slice(1)) {
    const raw = row.split(",").slice(2).join(",").trim();
    if (raw) latest.set(parseMetar(raw).station, parseMetar(raw)); // oldest first: last wins
  }
  if (!latest.size) throw new Error("no recent METAR");
  return [...latest.values()];
}

const istHourNow = () => new Date(Date.now() + 5.5 * 3600_000).getUTCHours();

/** Check the weather and, if the rule says so, put a fog-watch proposal in front of a person. */
export async function fogBriefing(w: World, obs?: Metar[]): Promise<{ risk: boolean; evidence: string[]; proposed: boolean; raw: string[] }> {
  const metars = obs ?? (await fetchMetars());
  const { risk, evidence } = fogRisk(metars, istHourNow());
  if (!risk || w.fogWatchActive) return { risk, evidence, proposed: false, raw: metars.map((m) => m.raw) };
  const rules = `Fog risk on the corridor: ${evidence.join("; ")}. Turn fog watch on so no block shows green without fresh evidence.`;
  const ai = await draft(
    "You write a fog-risk briefing for a highway control-room officer in India. Two short sentences, plain English. Use only the observations given; never invent numbers or places. Say what was observed and why fog watch would help. Do not decide for the officer.",
    `Corridor: ${w.corridor.name}.\nObservations (METAR):\n${metars.map((m) => m.raw).join("\n")}\nRule findings: ${evidence.join("; ")}`,
    160,
  );
  const p = w.proposeFogWatch(ai ? `Turn fog watch on? ${ai}` : `Turn fog watch on? ${rules}`, evidence, ai ? "bedrock" : "rules");
  return { risk, evidence, proposed: !!p, raw: metars.map((m) => m.raw) };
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
