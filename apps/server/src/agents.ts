/**
 * The AI around the signal, each part with a fixed job and a rule-based fallback. None of them sets a signal:
 *  1. Fog-risk briefing: airport weather → the fog-onset forecaster (machine learning, ml/train_fog.py)
 *     and the observations decide whether to propose fog watch; the language model only words it.
 *  2. Shift summary: the audit log → a short handover note for the next officer.
 *  3. Voice understanding: words the fixed phrase matcher did not catch → one fixed intent, or none.
 *  4. The Setu agent: answers the officer's question by calling read-only tools, and may only propose.
 * The language model runs on our own server (src/llm.ts); with none reachable, the rules write everything.
 */
import { chat, draft, type ChatMessage, type ToolSpec } from "./llm.js";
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
 * Free speech → one fixed intent (and, for visibility, the metres), checked against a fixed list.
 * "Lagta hai pachas meter tak hi dikh raha hai" → { intent: "visibility", visM: 50 }.
 */
export async function understand(text: string): Promise<{ intent: Intent; visM?: number } | null> {
  const t = text.slice(0, 200);
  const ai = await draft(
    `A driver spoke to a road-safety app in Hindi, Hinglish or English. Reply with JSON only: {"intent": LABEL, "visM": NUMBER or null}.
LABEL is exactly one of:
ack = okay / understood
ahead = asking what is ahead on the road
report_stop = a vehicle is stopped or broken down on the road
confirm_crash = there has been an accident or collision
help = asking for help / emergency
visibility = saying how far they can see (put the metres in visM; "pachas" = 50, "sau" = 100, "do sau" = 200)
none = anything else`,
    t,
    40,
  );
  if (!ai) return null;
  try {
    const j = JSON.parse(ai.slice(ai.indexOf("{"), ai.lastIndexOf("}") + 1)) as { intent?: string; visM?: number | null };
    const label = String(j.intent ?? "").toLowerCase();
    if (!(INTENTS as readonly string[]).includes(label)) return null;
    if (label === "visibility") {
      const v = Number(j.visM);
      return v >= 5 && v <= 2000 ? { intent: "visibility", visM: Math.round(v) } : null;
    }
    return { intent: label as Intent };
  } catch {
    return null;
  }
}

// ---------- 4. The Setu agent ----------

const AGENT_TOOLS: ToolSpec[] = [
  { type: "function", function: { name: "road_status", description: "Counts of block signals, red zones, open decisions and active public alerts on the corridor now.", parameters: { type: "object", properties: {} } } },
  {
    type: "function",
    function: {
      name: "block",
      description: "The signal, reason, visibility and advised speed for each vehicle type at one km and direction.",
      parameters: { type: "object", properties: { km: { type: "number" }, dir: { type: "string", enum: ["up", "down"] } }, required: ["km", "dir"] },
    },
  },
  { type: "function", function: { name: "speed_hotspots", description: "Where moving vehicles spent the most time above the limit in the last hour, with the limit that applied.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "recent_reports", description: "The latest reports from toll staff, patrol, cameras, drivers and phone cameras.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "fog_forecast", description: "Airport weather near the road and the fog-onset forecaster's chance of dense fog within 3 hours.", parameters: { type: "object", properties: {} } } },
  {
    type: "function",
    function: {
      name: "propose_patrol",
      description: "Put a proposal to send a patrol to one place in front of the officer, with the reason. The officer approves or rejects it. Use only when the data supports it.",
      parameters: { type: "object", properties: { km: { type: "number" }, dir: { type: "string", enum: ["up", "down"] }, reason: { type: "string" } }, required: ["km", "dir", "reason"] },
    },
  },
];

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
}

/**
 * The officer asks in plain words ("Where should patrol go?", "Fog watch lagaun?"); the agent looks
 * at the data through its tools and answers in two or three sentences. Without a model, the rules
 * answer with the same facts.
 */
export async function askAgent(w: World, question: string, opts: { metars?: Metar[]; maxSteps?: number } = {}): Promise<AgentAnswer> {
  const q = question.slice(0, 300);
  const used: string[] = [];
  const messages: ChatMessage[] = [
    {
      role: "system",
      content:
        "You are the Setu agent in a highway control room in India. Answer the officer in two or three short sentences, in the language of the question (Hindi, Hinglish or English). Use the tools to look at the data before answering; quote km and numbers from the tools only, never invent. You cannot change a signal or alert the public. You may propose a patrol with propose_patrol when hotspots, reports or red zones support it; the officer decides.",
    },
    { role: "user", content: q },
  ];
  for (let step = 0; step < (opts.maxSteps ?? 5); step++) {
    const r = await chat(messages, { tools: AGENT_TOOLS, maxTokens: 300 });
    if (!r) break;
    if (!r.toolCalls.length) {
      if (r.content) return { answer: r.content, by: "model", used };
      break;
    }
    messages.push({ role: "assistant", content: r.content, tool_calls: r.toolCalls });
    for (const call of r.toolCalls) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(call.function.arguments || "{}");
      } catch {
        /* the tool reports bad arguments */
      }
      used.push(call.function.name);
      const out = await runTool(w, call.function.name, args, opts.metars);
      messages.push({ role: "tool", tool_call_id: call.id, name: call.function.name, content: JSON.stringify(out).slice(0, 4000) });
    }
  }
  // Rules: the same facts, plainly.
  const s = (await runTool(w, "road_status", {})) as { fogWatch: boolean; blocks: Record<string, number>; redOrHold: string[]; openDecisions: string[] };
  const hs = (await runTool(w, "speed_hotspots", {})) as { km: string; dir: string; overPct: number; limit: string }[];
  const parts = [
    `Fog watch ${s.fogWatch ? "on" : "off"}; ${s.blocks.danger ?? 0} red, ${s.blocks.slow ?? 0} slow, ${s.blocks.nodata ?? 0} without a fresh report.`,
    s.redOrHold.length ? `Red or hold: ${s.redOrHold.slice(0, 4).join(", ")}.` : "",
    hs.length ? `Most speeding: km ${hs[0].km} ${hs[0].dir === "up" ? "→" : "←"}, ${hs[0].overPct}% of moving time over the ${hs[0].limit}.` : "",
    s.openDecisions.length ? `${s.openDecisions.length} decision${s.openDecisions.length > 1 ? "s" : ""} waiting.` : "",
  ];
  // Asked about a patrol: the rules pick the place the same way an officer would. A stopped vehicle first,
  // then the stretch where drivers most break their limit, then the longest stretch nobody has reported on.
  const ruleUsed = used.length ? used : ["road_status", "speed_hotspots"];
  if (/patrol|गश्त|police|pcr|kahan bhej|where.*send/i.test(q)) {
    const st = w.publicState();
    const red = st.snapshot.signals.find((x) => x.state === "danger" || x.state === "hold");
    const hot = st.hotspots.top.find((h) => h.secs > 0 && h.overSecs / h.secs >= 0.1);
    let gap: { dir: "up" | "down"; km: number; len: number } | null = null;
    for (const dir of ["up", "down"] as const) {
      let run = 0;
      for (const b of st.snapshot.signals.filter((x) => x.dir === dir)) {
        run = b.state === "nodata" ? run + 1 : 0;
        if (run > (gap?.len ?? 0)) gap = { dir, km: b.kmStart - (run - 1) / 2, len: run };
      }
    }
    const pick = red
      ? { km: (red.kmStart + red.kmEnd) / 2, dir: red.dir, why: `A stopped vehicle or dense fog: km ${red.kmStart}-${red.kmEnd} is ${red.state}. A patrol there confirms it and can clear it.` }
      : hot
        ? { km: (hot.kmStart + hot.kmEnd) / 2, dir: hot.dir, why: `Drivers break the limit here most: ${Math.round((100 * hot.overSecs) / hot.secs)}% of moving time over the ${hot.reason}.` }
        : gap && gap.len >= 3
          ? { km: gap.km, dir: gap.dir, why: `${gap.len} km in a row with no fresh report; one patrol report there turns them from grey into a real signal.` }
          : null;
    if (pick) {
      const p = w.proposePatrol(pick.km, pick.dir, pick.why, ["Rules: stopped vehicles first, then speeding hotspots, then gaps in reports"], "rules");
      parts.push(`Patrol: km ${pick.km.toFixed(1)} ${pick.dir === "up" ? "→" : "←"}. ${pick.why}${p ? " Proposal waiting above for you." : ""}`);
      ruleUsed.push("propose_patrol");
    } else parts.push("No place needs a patrol more than another right now.");
  }
  return { answer: parts.filter(Boolean).join(" "), by: "rules", used: ruleUsed };
}
