import { createHash } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { CORRIDORS, distanceAheadM, postedNow, roundDist, type Dir, type Lang, type VehicleKind } from "@roadsetu/brain";
import { FleetSim, foggyMorning, ruralNight, ScenarioRunner } from "./sim.js";
import { World } from "./world.js";

const PORT = Number(process.env.PORT ?? 8080);
const WEB_DIST = resolve(fileURLToPath(new URL("../../web/dist", import.meta.url)));
const MAX_WORLDS = 60;
const IDLE_MS = 30 * 60_000;

interface Entry {
  /** Code that toll staff, patrol and camera operators must send. Citizens report without it, as medium trust. */
  staffCode: string;
  world: World;
  sim: FleetSim;
  runner: ScenarioRunner;
}
const worlds = new Map<string, Entry>();

function createWorld(id: string, corridorId = "yamuna-mathura"): Entry {
  const world = new World(id, corridorId);
  const sim = new FleetSim(world, corridorId === "yamuna-mathura" ? 70 : 30);
  sim.start(1000);
  const staffCode = id === "public" ? process.env.STAFF_CODE ?? "setu-1033" : String(Math.floor(1000 + Math.random() * 9000));
  const e = { staffCode, world, sim, runner: new ScenarioRunner() };
  worlds.set(id, e);
  return e;
}

function getWorld(id: string | null | undefined): Entry | null {
  const e = worlds.get(id || "public");
  if (e) e.world.lastTouched = Date.now();
  return e ?? null;
}

const pub = createWorld("public");
/** The public world replays the foggy morning every 2 minutes, so a visitor never lands on an empty road. */
function replayPublic() {
  pub.sim.vehicles = pub.sim.vehicles.filter((v) => !v.id.includes("HERO"));
  pub.world.positions.delete("sim-truck-HERO");
  pub.world.reset();
  pub.runner.run(pub.world, pub.sim, foggyMorning(), 1);
}
if (process.env.PUBLIC_REPLAY !== "off") {
  replayPublic();
  setInterval(replayPublic, 120_000);
}
setInterval(() => {
  for (const [id, e] of worlds) {
    if (id !== "public" && Date.now() - e.world.lastTouched > IDLE_MS) {
      e.sim.stop();
      e.runner.cancel();
      worlds.delete(id);
    }
  }
}, 60_000);

/** A judge's demo drive runs at 4× real time so it reaches the hazard within a short video. */
const DEMO_TIME_SCALE = Number(process.env.DEMO_TIME_SCALE ?? 4);
const KINDS: VehicleKind[] = ["car", "truck", "bus", "two_wheeler", "tractor"];
const REPORT_SOURCES = ["toll", "patrol", "camera", "phone_line"] as const;
/** High-trust sources: only staff with the code may use them. Driver voice reports go through /api/voice. */
const STAFF_SOURCES = ["toll", "patrol", "camera"];

/** One sender per network address for citizen reports, so one person cannot pose as two by changing an id. */
function citizenId(req: IncomingMessage): string {
  const fwd = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
  const ip = fwd || req.socket.remoteAddress || "unknown";
  return `citizen:${createHash("sha256").update(ip).digest("hex").slice(0, 12)}`;
}
const REPORT_KINDS = ["visibility", "stopped", "clear"] as const;

function json(res: ServerResponse, code: number, body: unknown) {
  res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 64_000) throw new Error("Body too large");
    chunks.push(c as Buffer);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const num = (x: unknown, lo: number, hi: number) => typeof x === "number" && Number.isFinite(x) && x >= lo && x <= hi;
const isDir = (x: unknown): x is Dir => x === "up" || x === "down";

/** Spoken answer to "aage kya hai?" (what's ahead?): the next 3 km, from the block states only. */
function aheadSummary(e: Entry, vehicleId: string, lang: Lang): string {
  const me = e.world.positions.get(vehicleId);
  if (!me) return lang === "hi" ? "Aapki location nahin mili." : "Your location is not known.";
  const ahead = e.world.snapshot.signals
    .filter((s) => s.dir === me.dir)
    .map((s) => ({ s, d: distanceAheadM(me.dir, me.km, me.dir === "up" ? s.kmStart : s.kmEnd) }))
    .filter((x) => x.d > -1000 && x.d <= 3000)
    .sort((a, b) => a.d - b.d);
  const danger = ahead.find((x) => x.s.state === "danger" && x.s.hazardKm != null);
  if (danger) {
    const d = roundDist(distanceAheadM(me.dir, me.km, danger.s.hazardKm!));
    const mine = e.world.signalAt(me.km, me.dir);
    const max = mine?.state === "danger" ? mine.maxKmh?.[me.kind] : null;
    if (!max)
      return lang === "hi" ? `Aage ${d} metre par vaahan ruka hai. Abhi se dheere ho jaayein.` : `A vehicle has stopped ${d} metres ahead. Start slowing down now.`;
    const hiNum: Record<number, string> = { 20: "bees", 30: "tees", 40: "chaalis" };
    return lang === "hi" ? `Aage ${d} metre par vaahan ruka hai. Speed ${hiNum[max] ?? max} tak rakhein.` : `A vehicle has stopped ${d} metres ahead. Keep to ${max}.`;
  }
  const hold = ahead.find((x) => x.s.state === "hold");
  if (hold) return lang === "hi" ? "Aage dekhne ki doori pachaas metre se kam hai. Convoy ke saath chalein." : "Visibility under fifty metres ahead. Follow the convoy.";
  const slow = ahead.find((x) => x.s.state === "slow");
  if (slow) {
    const max = slow.s.maxKmh?.[me.kind];
    return lang === "hi" ? `Aage dheema chalna hai${max ? `, ${max} se zyada nahin` : ""}.` : `Slow ahead${max ? `, not more than ${max}` : ""}.`;
  }
  const nodata = ahead.find((x) => x.s.state === "nodata");
  if (nodata) return lang === "hi" ? "Aage ki taaza jaankari nahin hai. Dhyaan se chalein." : "No fresh information ahead. Drive carefully.";
  return lang === "hi" ? "Agle teen kilometre saaf hain." : "The next three kilometres are clear.";
}

async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
  const path = url.pathname;
  if (req.method === "GET" && path === "/api/health") return json(res, 200, { ok: true, worlds: worlds.size });
  if (req.method === "GET" && path === "/api/corridors") return json(res, 200, Object.values(CORRIDORS));

  if (req.method === "GET" && path === "/api/state") {
    const e = getWorld(url.searchParams.get("world"));
    if (!e) return json(res, 404, { error: "Unknown world" });
    return json(res, 200, { ...e.world.publicState(), scenario: e.runner.done });
  }

  if (req.method === "GET" && path === "/api/feed") {
    const e = getWorld(url.searchParams.get("world"));
    if (!e) return json(res, 404, { error: "Unknown world" });
    const w = e.world;
    return json(res, 200, {
      feed: "roadsetu-block-signals",
      version: 1,
      corridor: w.corridor.id,
      generatedAt: new Date(w.clock()).toISOString(),
      advisory: "Advisory only. Never show a block as clear unless state is clear.",
      blocks: w.snapshot.signals.map((s) => ({
        id: s.blockId,
        dir: s.dir,
        kmFrom: s.kmStart,
        kmTo: s.kmEnd,
        state: s.state,
        maxKmh: s.maxKmh,
        visibilityM: s.visM,
        hazardKm: s.hazardKm,
        evidenceAt: s.dataAt ? new Date(s.dataAt).toISOString() : null,
      })),
    });
  }

  // Approved public alerts as CAP 1.2 XML (the format of India's SACHET integrated alert system).
  if (req.method === "GET" && path === "/api/cap") {
    const e = getWorld(url.searchParams.get("world"));
    if (!e) return json(res, 404, { error: "Unknown world" });
    const id = url.searchParams.get("id");
    const b = id ? e.world.broadcasts.find((x) => x.id === id) : e.world.broadcasts[e.world.broadcasts.length - 1];
    if (!b) return json(res, 404, { error: "No public alert issued yet" });
    res.writeHead(200, { "content-type": "application/cap+xml; charset=utf-8", "cache-control": "no-store" });
    return res.end(b.xml);
  }

  if (req.method === "GET" && path === "/api/cab") {
    const e = getWorld(url.searchParams.get("world"));
    const st = e?.world.cabState(String(url.searchParams.get("vehicleId") ?? ""));
    return st ? json(res, 200, st) : json(res, 404, { error: "Unknown vehicle" });
  }

  if (req.method !== "POST") return json(res, 404, { error: "Not found" });
  const body = await readBody(req);

  if (path === "/api/worlds") {
    if (worlds.size >= MAX_WORLDS) return json(res, 503, { error: "Too many demo sandboxes right now. Please use the public world." });
    const corridor = typeof body.corridor === "string" && CORRIDORS[body.corridor] ? body.corridor : "yamuna-mathura";
    const id = `j-${Math.random().toString(36).slice(2, 8)}`;
    const created = createWorld(id, corridor);
    // The sandbox's staff code goes only to the visitor who created it.
    return json(res, 201, { world: id, staffCode: created.staffCode });
  }

  const e = getWorld(body.world);
  if (!e) return json(res, 404, { error: "Unknown world" });
  const c = e.world.corridor;

  if (path === "/api/reports") {
    if (!REPORT_SOURCES.includes(body.source)) return json(res, 400, { error: "Bad source" });
    if (!REPORT_KINDS.includes(body.kind)) return json(res, 400, { error: "Bad kind" });
    if (!num(body.km, c.kmStart, c.kmEnd) || !isDir(body.dir)) return json(res, 400, { error: "Bad location" });
    if (body.kind === "visibility" && !num(body.visM, 1, 5000)) return json(res, 400, { error: "Bad visibility" });
    const staff = STAFF_SOURCES.includes(body.source);
    if (staff && body.staffCode !== e.staffCode) return json(res, 403, { error: "Staff code needed for toll, patrol and camera reports" });
    if (!staff && body.kind === "clear") return json(res, 403, { error: "Only toll staff or patrol can report a road clear" });
    const r = e.world.addReading({
      kind: body.kind,
      source: body.source,
      senderId: staff ? `${body.source}:${String(body.senderId ?? "staff").slice(0, 40)}` : citizenId(req),
      km: body.km,
      dir: body.dir,
      visM: body.visM,
    });
    return json(res, 201, r);
  }

  if (path === "/api/cab/join") {
    const kind: VehicleKind = KINDS.includes(body.kind) ? body.kind : "car";
    if (kind === "tractor" && c.layout === "divided") return json(res, 400, { error: "Tractors are not allowed on expressways. Try the rural road." });
    const lang: Lang = body.lang === "en" ? "en" : "hi";
    const vehicleId = `phone-${kind}-${Math.random().toString(36).slice(2, 7)}`;
    const km = num(body.km, c.kmStart, c.kmEnd) ? body.km : c.demoStartKm ?? c.kmStart + (c.kmEnd - c.kmStart) * 0.5;
    const dir: Dir = isDir(body.dir) ? body.dir : c.demoDir ?? "up";
    // Demo mode: the phone's drive is simulated along the corridor. GPS mode: the phone posts its own positions.
    const demo = body.mode !== "gps";
    e.sim.add({ id: vehicleId, kind, km, dir, speedKmh: 50, desiredKmh: postedNow(c, Date.now())[kind] * 0.8, complies: true, stopped: false, manual: !demo, timeScale: demo ? DEMO_TIME_SCALE : 1 });
    e.world.updateVehicle({ vehicleId, kind, km, dir, speedKmh: 50, lang });
    e.world.recompute();
    return json(res, 201, { vehicleId, demo, timeScale: demo ? DEMO_TIME_SCALE : 1, state: e.world.cabState(vehicleId) });
  }

  if (path === "/api/vehicles") {
    const id = String(body.vehicleId ?? "");
    if (!id.startsWith("phone-")) return json(res, 400, { error: "Unknown vehicle" });
    if (!num(body.km, c.kmStart, c.kmEnd) || !isDir(body.dir) || !num(body.speedKmh, 0, 250)) return json(res, 400, { error: "Bad position" });
    const kind: VehicleKind = KINDS.includes(body.kind) ? body.kind : "car";
    const v = e.sim.get(id);
    if (v) Object.assign(v, { km: body.km, dir: body.dir, speedKmh: body.speedKmh });
    e.world.updateVehicle({ vehicleId: id, kind, km: body.km, dir: body.dir, speedKmh: body.speedKmh, samples: Array.isArray(body.samples) ? body.samples.slice(-20) : undefined });
    e.world.recompute();
    return json(res, 200, e.world.cabState(id));
  }

  if (path === "/api/voice") {
    const id = String(body.vehicleId ?? "");
    const lang: Lang = body.lang === "en" ? "en" : "hi";
    const me = e.world.positions.get(id);
    if (!me) return json(res, 404, { error: "Unknown vehicle" });
    switch (body.intent) {
      case "ack":
        e.world.acknowledge(id);
        return json(res, 200, { reply: lang === "hi" ? "Theek hai, dhyaan se." : "Acknowledged. Drive carefully." });
      case "ahead":
        e.world.log("voice", `"Aage kya hai?" from ${id}`);
        return json(res, 200, { reply: aheadSummary(e, id, lang) });
      case "report_stop":
        e.world.addReading({ kind: "stopped", source: "driver_voice", senderId: id, km: Math.round((me.km + (me.dir === "up" ? 0.1 : -0.1)) * 10) / 10, dir: me.dir });
        return json(res, 200, { reply: lang === "hi" ? "Dhanyavaad. Peeche ki gaadiyon ko bata diya jaayega. Aap ruke hain to hazard light jalayen aur railing ke peeche jaayein." : "Thank you. Vehicles behind will be warned. If you stop, hazard lights on and get behind the barrier." });
      case "confirm_crash":
        e.world.addReading({ kind: "stopped", source: "driver_voice", senderId: id, km: me.km, dir: me.dir });
        // First the warning behind, then what keeps this driver alive: out of the vehicle, behind the barrier.
        return json(res, 200, {
          reply:
            lang === "hi"
              ? `Peeche ki gaadiyon ko khatra bataya ja raha hai. ${me.kind === "bus" ? "Yatriyon ko" : "Sab log"} baayein darwaze se utar kar railing ke peeche jaayein. Gaadi ke peeche khade na hon. 112 par call karein.`
              : `Warning vehicles behind you. ${me.kind === "bus" ? "Get passengers" : "Everyone"} out by the left door and behind the crash barrier. Do not stand behind the vehicle. Call 112.`,
        });
      case "help":
        e.world.log("voice", `"Madad" from ${id} at km ${me.km.toFixed(1)}: control room alerted`);
        return json(res, 200, { reply: lang === "hi" ? "Control room ko bata diya hai. Emergency ke liye 112 par call karein." : "The control room has been told. For an emergency call 112." });
      default:
        return json(res, 400, { error: "Unknown intent" });
    }
  }

  // Control-room actions need the staff code too.
  if (["/api/fogwatch", "/api/reset", "/api/proposals", "/api/scenario"].includes(path) && body.staffCode !== e.staffCode)
    return json(res, 403, { error: "Staff code needed for control-room actions" });

  if (path === "/api/scenario") {
    e.sim.vehicles = e.sim.vehicles.filter((v) => !v.id.includes("HERO"));
    e.world.positions.delete("sim-truck-HERO");
    e.world.positions.delete("sim-tractor-HERO");
    e.world.reset();
    e.runner.run(e.world, e.sim, c.layout === "two_way" ? ruralNight() : foggyMorning(), Number(body.speed) > 0 ? Math.min(4, Number(body.speed)) : 1);
    return json(res, 202, { steps: e.runner.steps.map((s) => ({ atS: s.atS, label: s.label })) });
  }

  if (path === "/api/proposals") {
    const p = e.world.decide(String(body.id ?? ""), body.approve === true);
    if (!p) return json(res, 404, { error: "No open proposal with that id" });
    return json(res, 200, p);
  }

  if (path === "/api/fogwatch") {
    e.world.setFogWatch(!!body.on);
    return json(res, 200, { fogWatchActive: e.world.fogWatchActive });
  }

  if (path === "/api/reset") {
    e.runner.cancel();
    e.sim.vehicles = e.sim.vehicles.filter((v) => !v.id.includes("HERO"));
    e.world.positions.delete("sim-truck-HERO");
    e.world.positions.delete("sim-tractor-HERO");
    e.world.reset();
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: "Not found" });
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".ico": "image/x-icon",
};

function serveStatic(res: ServerResponse, pathname: string) {
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  let file = join(WEB_DIST, safe);
  if (!file.startsWith(WEB_DIST)) return json(res, 403, { error: "Forbidden" });
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(WEB_DIST, "index.html");
  if (!existsSync(file)) {
    res.writeHead(200, { "content-type": "text/plain" });
    return res.end("RoadSetu API is running. Build the web app with: npm run build -w @roadsetu/web");
  }
  res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  try {
    if (url.pathname.startsWith("/api/")) await api(req, res, url);
    else serveStatic(res, url.pathname);
  } catch (err) {
    json(res, 400, { error: (err as Error).message });
  }
});

const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (ws: WebSocket, req) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const e = getWorld(url.searchParams.get("world"));
  if (!e) return ws.close(4004, "Unknown world");
  const role = url.searchParams.get("role");
  const vehicleId = url.searchParams.get("vehicleId") ?? "";
  let pending = false;
  const push = () => {
    if (pending || ws.readyState !== ws.OPEN) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      if (ws.readyState !== ws.OPEN) return;
      if (role === "cab") ws.send(JSON.stringify({ type: "cab", state: e.world.cabState(vehicleId), serverTime: Date.now() }));
      else ws.send(JSON.stringify({ type: "state", state: { ...e.world.publicState(), scenario: e.runner.done } }));
    }, role === "cab" ? 50 : 400);
  };
  const off = e.world.onChange(push);
  // Heartbeat: the cab shows "signal lost" if beats stop.
  const beat = setInterval(() => ws.readyState === ws.OPEN && ws.send(JSON.stringify({ type: "beat", serverTime: Date.now() })), 5000);
  ws.on("close", () => {
    off();
    clearInterval(beat);
  });
  push();
});

server.listen(PORT, () => {
  console.log(`RoadSetu local server on http://localhost:${PORT}  (public world + judge sandboxes, simulated fleet 🎭)`);
});
