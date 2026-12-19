/**
 * The AI around the signal, each part with a fixed job and a rule-based fallback. None of them sets a signal:
 *  1. Fog-risk briefing: airport weather → the fog-onset forecaster (machine learning, ml/train_fog.py)
 *     and the observations decide whether to propose fog watch; the language model only words it.
 *  2. Shift summary: the audit log → a short handover note for the next officer.
 *  3. Voice understanding: words the fixed phrase matcher did not catch → one fixed intent, or none.
 *  4. The Setu agent: gathers facts with read-only tools, the model words the answer, a fact check guards it.
 * The language model runs on our own server (src/llm.ts); with none reachable, the rules write everything.
 */
import { chat, draft } from "./llm.js";
import type { World } from "./world.js";
import { FOG_MODEL, fogOnsetProbability } from "./fogModel.js";
import { isVisibilityReport, visibilityFromWords } from "@roadsetu/brain";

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
  const p = w.proposeFogWatch(ai ? `Turn fog watch on? ${ai}` : `Turn fog watch on? ${rules}`, evidence, ai ? "model" : "rules");
  return { risk, evidence, proposed: !!p, raw: metars.map((m) => m.raw), forecast, model };
}

// ---------- 2. Shift summary ----------

export async function shiftSummary(w: World): Promise<{ text: string; by: "model" | "rules" }> {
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
  return ai ? { text: ai, by: "model" } : { text: rules, by: "rules" };
}

// ---------- 3. Voice fallback ----------

export const INTENTS = ["ack", "ahead", "report_stop", "confirm_crash", "help", "visibility"] as const;
export type Intent = (typeof INTENTS)[number];

/**
 * Words that must be in what the driver said before an intent is accepted. A small model can map
 * "gaana chalao" (play a song) to "vehicle stopped"; this list catches that. The model may paraphrase,
 * the lexicon decides. Hindi (Devanagari), Hinglish and English.
 */
export const INTENT_CUES: Record<Exclude<Intent, "visibility">, RegExp> = {
  ack: /\b(ok|okay|theek|thik|samajh|haan|ha|ji|sun|got it|understood|done)\b|ठीक|समझ|हाँ|हां|जी/i,
  ahead: /aage|aagey|ahead|road|rasta|raasta|sadak|kya hai|kaisa|status|आगे|रास्ता|सड़क|कैसा/i,
  report_stop: /ruk|khadi|khada|khari|band|kharab|breakdown|broke|stopped|stuck|jam|fasa|fansa|park|रुक|खड़ी|खड़ा|खराब|बंद|जाम|फंस/i,
  confirm_crash: /accident|crash|takkar|takraa|takra|tako|collision|hadsa|durghatna|ulat|palat|एक्सीडेंट|टक्कर|हादसा|दुर्घटना|पलट/i,
  help: /madad|help|bachao|emergency|ambulance|hurt|chot|ghayal|injur|sos|मदद|बचाओ|एम्बुलेंस|चोट|घायल/i,
};

/**
 * Free speech → one fixed intent (and, for visibility, the metres), or nothing.
 * 1. The rules first: a number of metres with "dikh / see" is a visibility report, no model needed.
 * 2. The model picks a label from a fixed list (with examples, temperature 0).
 * 3. The label stands only if the driver's words contain a cue for it; otherwise nothing, and the cab
 *    shows the buttons. A wrong "stopped" or "crash" would warn drivers behind, so this is strict.
 */
export async function understand(text: string): Promise<{ intent: Intent; visM?: number; by: "rules" | "model" } | null> {
  const t = text.slice(0, 200);
  const v = visibilityFromWords(t);
  if (v != null && isVisibilityReport(t)) return { intent: "visibility", visM: v, by: "rules" };
  const r = await chat(
    [
      {
        role: "system",
        content: `You label what a driver said to a road-safety app (Hindi, Hinglish or English). Reply with JSON only: {"intent": LABEL}.
LABEL is exactly one of: ack, ahead, report_stop, confirm_crash, help, none.
ack = okay / understood. ahead = asking what is on the road ahead. report_stop = a vehicle is stopped, broken down or stuck on the road.
confirm_crash = an accident or collision happened. help = the driver needs help or an emergency service. none = anything else.`,
      },
      { role: "user", content: "theek hai samajh gaya" },
      { role: "assistant", content: '{"intent": "ack"}' },
      { role: "user", content: "aage ek truck kharab khada hai" },
      { role: "assistant", content: '{"intent": "report_stop"}' },
      { role: "user", content: "gaana chalao" },
      { role: "assistant", content: '{"intent": "none"}' },
      { role: "user", content: "do gaadiyon ki takkar ho gayi" },
      { role: "assistant", content: '{"intent": "confirm_crash"}' },
      { role: "user", content: "bhai madad chahiye, chot lagi hai" },
      { role: "assistant", content: '{"intent": "help"}' },
      { role: "user", content: "aage rasta kaisa hai" },
      { role: "assistant", content: '{"intent": "ahead"}' },
      { role: "user", content: t },
    ],
    // A driver is waiting: 4 s, then the rules (cue words) or the buttons.
    { maxTokens: 20, temperature: 0, json: true, timeoutMs: 4000 },
  );
  const ai = r?.content;
  if (!ai) return onlyCue(t);
  try {
    const j = JSON.parse(ai.slice(ai.indexOf("{"), ai.lastIndexOf("}") + 1)) as { intent?: string };
    const label = String(j.intent ?? "").toLowerCase() as Exclude<Intent, "visibility">;
    if (label in INTENT_CUES && INTENT_CUES[label].test(t)) return { intent: label, by: "model" };
    return onlyCue(t); // the words do not back the label: one clear cue still counts, else nothing
  } catch {
    return onlyCue(t);
  }
}

/** The intent when exactly one cue family is in the words (ignoring "aage", which goes with everything). */
function onlyCue(t: string): { intent: Intent; by: "rules" } | null {
  const hits = (Object.keys(INTENT_CUES) as Exclude<Intent, "visibility">[]).filter((k) => INTENT_CUES[k].test(t));
  const strong = hits.length > 1 ? hits.filter((k) => k !== "ahead") : hits;
  return strong.length === 1 ? { intent: strong[0], by: "rules" } : null;
}

// ---------- 4. The Setu agent ----------


/** The tools run here, on the server's own data. Only propose_patrol changes anything, and only as a proposal. */
export async function runTool(w: World, name: string, args: Record<string, unknown>, metars?: Metar[]): Promise<unknown> {
  const st = w.publicState();
  switch (name) {
    case "road_status": {
      const counts: Record<string, number> = {};
      for (const s of st.snapshot.signals) counts[s.state] = (counts[s.state] ?? 0) + 1;
      const red = st.snapshot.signals.filter((s) => s.state === "danger" || s.state === "hold").map((s) => `km ${s.kmStart}-${s.kmEnd} ${s.dir}`);
      return { corridor: w.corridor.name, fogWatch: st.fogWatchActive, blocks: counts, redOrHold: red.slice(0, 12), openDecisions: st.proposals.filter((p) => p.status === "open").map((p) => p.text), activeAlerts: st.broadcasts.filter((b) => st.serverTime < b.expires).length };
    }
    case "block": {
      const km = Number(args.km), dir = args.dir === "down" ? "down" : "up";
      const s = st.snapshot.signals.find((x) => x.dir === dir && km >= x.kmStart && km < x.kmEnd);
      return s ? { km: `${s.kmStart}-${s.kmEnd}`, dir, state: s.state, reason: s.reason, visibilityM: s.visM, maxKmh: s.maxKmh } : { error: "No block at that km" };
    }
    case "speed_hotspots":
      return st.hotspots.top.map((h) => ({ km: `${h.kmStart}-${h.kmEnd}`, dir: h.dir, overPct: Math.round((100 * h.overSecs) / h.secs), limit: h.reason }));
    case "recent_reports":
      return st.readings.slice(-10).map((r) => ({ source: r.source, kind: r.kind, km: r.km, dir: r.dir, visM: r.visM ?? null, minutesAgo: Math.round((st.serverTime - r.at) / 60_000) }));
    case "fog_forecast": {
      const obs = metars ?? (await fetchMetars().catch(() => []));
      const r = fogRisk(obs, istHourNow());
      return { forecast: r.forecast, findings: r.evidence };
    }
    case "propose_patrol": {
      const p = w.proposePatrol(Number(args.km), args.dir === "down" ? "down" : "up", String(args.reason ?? "").slice(0, 240), ["Setu agent"]);
      return p ? { proposed: true, id: p.id, note: "Waiting for the officer" } : { proposed: false, note: "Not proposed: outside the corridor or already open" };
    }
    default:
      return { error: "Unknown tool" };
  }
}

export interface AgentAnswer {
  answer: string;
  by: "model" | "rules";
  /** Which tools the agent used, in order, so the officer can see what it looked at. */
  used: string[];
  /** Why the rules answered although a model replied. */
  note?: string;
}

/** Which language the officer asked in, so the answer comes back in the same one. */
export function questionLanguage(q: string): "hi" | "hinglish" | "en" {
  if (/[\u0900-\u097F]/.test(q)) return "hi";
  if (/\b(kahan|kya|kaise|kaisa|hai|hain|bhej|bhejun|kitne|kitna|kaun|abhi|aage|batao|kyon|kyun|lagaun|chahiye)\b/i.test(q)) return "hinglish";
  return "en";
}

/** Every "km N" the answer names must be within 1 km of a km in the facts; otherwise the answer is not used. */
export function kmClaimsSupported(answer: string, factKms: number[]): boolean {
  for (const m of answer.matchAll(/km\s*(\d{1,3}(?:\.\d)?)(?:\s*[-–]\s*(\d{1,3}(?:\.\d)?))?/gi)) {
    for (const g of [m[1], m[2]]) {
      if (g == null) continue;
      const k = Number(g);
      if (!factKms.some((f) => Math.abs(f - k) <= 1)) return false;
    }
  }
  return true;
}

/** The rules' choice of where a patrol should go: a stopped vehicle first, then the worst speeding stretch, then the longest gap in reports. */
function patrolPick(w: World): { km: number; dir: "up" | "down"; why: string } | null {
  const st = w.publicState();
  const red = st.snapshot.signals.find((x) => x.state === "danger" || x.state === "hold");
  if (red) return { km: (red.kmStart + red.kmEnd) / 2, dir: red.dir, why: `km ${red.kmStart}-${red.kmEnd} is ${red.state === "hold" ? "on hold" : "red"}: ${red.reason}. A patrol there confirms it and can clear it.` };
  const hot = st.hotspots.top.find((h) => h.secs > 0 && h.overSecs / h.secs >= 0.1);
  if (hot) return { km: (hot.kmStart + hot.kmEnd) / 2, dir: hot.dir, why: `Drivers break the limit most at km ${hot.kmStart}-${hot.kmEnd}: ${Math.round((100 * hot.overSecs) / hot.secs)}% of moving time over the ${hot.reason}.` };
  let gap: { dir: "up" | "down"; km: number; len: number } | null = null;
  for (const dir of ["up", "down"] as const) {
    let run = 0;
    for (const b of st.snapshot.signals.filter((x) => x.dir === dir)) {
      run = b.state === "nodata" ? run + 1 : 0;
      if (run > (gap?.len ?? 0)) gap = { dir, km: b.kmStart - (run - 1) / 2, len: run };
    }
  }
  if (gap && gap.len >= 3) return { km: gap.km, dir: gap.dir, why: `${gap.len} km in a row have no fresh report; one patrol report there turns them from grey into a real signal.` };
  return null;
}

/**
 * The officer asks in plain words ("Where should patrol go?", "Patrol kahan bhejun?"). A small model
 * that runs on a laptop is not reliable at choosing tools or at numbers, so the work is split:
 *  - the code gathers the facts with the same read-only tools, every time, and the rules choose any patrol;
 *  - the model writes two or three sentences from those facts, in the officer's language;
 *  - the answer is used only if every km it names is in the facts; otherwise the rules answer.
 */
export async function askAgent(w: World, question: string, opts: { metars?: Metar[]; maxSteps?: number } = {}): Promise<AgentAnswer> {
  const q = question.slice(0, 300);
  const lang = questionLanguage(q);
  const wantsPatrol = /patrol|गश्त|पेट्रोल|police|pcr|kahan bhej|where.*send/i.test(q);
  const wantsFog = /fog|dhund|धुंध|kohr|visib|mausam|weather|forecast/i.test(q);

  // 1. Facts, from the tools.
  const used = ["road_status", "speed_hotspots", "recent_reports"];
  const status = (await runTool(w, "road_status", {})) as { fogWatch: boolean; blocks: Record<string, number>; redOrHold: string[]; openDecisions: string[]; activeAlerts: number };
  const hotspots = (await runTool(w, "speed_hotspots", {})) as { km: string; dir: string; overPct: number; limit: string }[];
  const reports = (await runTool(w, "recent_reports", {})) as { source: string; kind: string; km: number; dir: string; visM: number | null; minutesAgo: number }[];
  const st = w.publicState();
  const redBlocks = st.snapshot.signals
    .filter((s) => s.state === "danger" || s.state === "hold")
    .slice(0, 6)
    .map((s) => ({ km: `${s.kmStart}-${s.kmEnd}`, towards: w.corridor.dirNames?.[s.dir] ?? s.dir, state: s.state === "hold" ? "hold" : "red", why: s.reason, maxKmh: s.maxKmh }));
  let forecast: unknown = undefined;
  if (wantsFog) {
    used.push("fog_forecast");
    forecast = await runTool(w, "fog_forecast", {}, opts.metars);
  }
  const pick = wantsPatrol ? patrolPick(w) : null;
  const facts = {
    road: w.corridor.name,
    fogWatch: status.fogWatch,
    blockCounts: status.blocks,
    redOrHoldBlocks: redBlocks,
    speedingHotspots: hotspots.slice(0, 3),
    latestReports: reports.slice(-5),
    openDecisions: status.openDecisions.slice(0, 3),
    activePublicAlerts: status.activeAlerts,
    ...(forecast ? { fogForecast: forecast } : {}),
    ...(pick ? { patrolChoiceByRules: { km: Math.round(pick.km * 10) / 10, towards: w.corridor.dirNames?.[pick.dir] ?? pick.dir, why: pick.why } } : {}),
  };
  const factKms = [
    ...st.snapshot.signals.flatMap((s) => [s.kmStart, s.kmEnd]).filter((k) => k >= 0),
    ...reports.map((r) => r.km),
    ...(pick ? [pick.km] : []),
  ];
  // Only kms that carry information: red blocks, hotspots, reports, the patrol choice.
  const infoKms = [
    ...st.snapshot.signals.filter((s) => s.state !== "nodata").flatMap((s) => [s.kmStart, s.kmEnd]),
    ...hotspots.flatMap((h) => h.km.split("-").map(Number)),
    ...reports.map((r) => r.km),
    ...(pick ? [pick.km] : []),
  ];

  // 2. Any patrol is the rules' choice, proposed for a person to approve.
  let proposed = false;
  if (pick) {
    proposed = !!w.proposePatrol(pick.km, pick.dir, pick.why, ["Rules: stopped vehicles first, then speeding hotspots, then gaps in reports"], "rules");
    used.push("propose_patrol");
  }

  // Small open models write poor Hindi in Devanagari (tested with Qwen 2.5 1.5B and 3B), so a question in
  // Devanagari gets the rules' answer in Hindi, from the same facts.
  if (lang === "hi") {
    const toward = (d: string) => (d === "up" ? "→" : "←");
    const hi = [
      `फ़ॉग वॉच ${status.fogWatch ? "चालू" : "बंद"}। ${status.blocks.danger ?? 0} लाल, ${status.blocks.slow ?? 0} धीमे, ${status.blocks.nodata ?? 0} ब्लॉक में ताज़ा जानकारी नहीं।`,
      redBlocks.length ? `लाल या होल्ड: ${redBlocks.slice(0, 3).map((b) => `km ${b.km} (${b.towards} की ओर)`).join(", ")}।` : "",
      hotspots.length ? `सबसे ज़्यादा ओवर-स्पीड: km ${hotspots[0].km} ${toward(hotspots[0].dir)}, ${hotspots[0].overPct}% समय सीमा से ऊपर।` : "",
      wantsPatrol ? (pick ? `पेट्रोल: km ${pick.km.toFixed(1)} ${toward(pick.dir)} भेजें।${proposed ? " प्रस्ताव ऊपर आपकी मंज़ूरी के लिए है।" : ""}` : "अभी किसी एक जगह पेट्रोल की ज़्यादा ज़रूरत नहीं।") : "",
    ];
    return { answer: hi.filter(Boolean).join(" "), by: "rules", used };
  }

  // 3. The model writes; the fact check decides whether its words are used.
  const langLine = lang === "hinglish" ? "Answer in Hinglish: simple Hindi written in English letters." : "Answer in English.";
  const r = await chat(
    [
      {
        role: "system",
        content: `You are the Setu agent in a highway control room in India. Answer the officer in two or three short sentences. ${langLine} Use only the FACTS below; copy km numbers exactly from them and never invent one. If the facts include patrolChoiceByRules, recommend exactly that place and say a proposal is waiting for approval. You cannot change a signal.\nFACTS: ${JSON.stringify(facts)}`,
      },
      { role: "user", content: q },
    ],
    { maxTokens: 160, temperature: 0.1 },
  );
  const text = r?.content?.trim();
  if (text && kmClaimsSupported(text, infoKms.length ? infoKms : factKms) && (!pick || text.includes(String(Math.round(pick.km))) || text.includes(pick.km.toFixed(1)))) {
    return { answer: text, by: "model", used };
  }

  // 4. The rules answer with the same facts.
  const hs = hotspots;
  const parts = [
    `Fog watch ${status.fogWatch ? "on" : "off"}; ${status.blocks.danger ?? 0} red, ${status.blocks.slow ?? 0} slow, ${status.blocks.nodata ?? 0} without a fresh report.`,
    redBlocks.length ? `Red or hold: ${redBlocks.slice(0, 3).map((b) => `km ${b.km} towards ${b.towards} (${b.why})`).join("; ")}.` : "",
    hs.length ? `Most speeding: km ${hs[0].km} ${hs[0].dir === "up" ? "→" : "←"}, ${hs[0].overPct}% of moving time over the ${hs[0].limit}.` : "",
    status.openDecisions.length ? `${status.openDecisions.length} decision${status.openDecisions.length > 1 ? "s" : ""} waiting.` : "",
    wantsPatrol ? (pick ? `Patrol: km ${pick.km.toFixed(1)} ${pick.dir === "up" ? "→" : "←"}. ${pick.why}${proposed ? " Proposal waiting above for you." : ""}` : "No place needs a patrol more than another right now.") : "",
  ];
  return { answer: parts.filter(Boolean).join(" "), by: "rules", used, ...(text ? { note: "The model's answer did not pass the fact check, so the rules answered." } : {}) };
}
