import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { dirName, post, worldFromUrl } from "../api";
import { ensureSandbox, useTick, useWorld } from "../hooks";
import { Header, Link } from "../components/Header";
import { Snow } from "../components/Snow";
import { SnowHills, Snowflake } from "../components/WinterArt";
import { WinterScene } from "../components/WinterScene";
import { LivePhone } from "../components/LivePhone";
import { Legend, Strip } from "../components/Strip";
import { Loading } from "../components/Loading";


export function Landing() {
  const [world, setWorld] = useState(worldFromUrl());
  const { state } = useWorld(world);
  useTick(1000);
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [steps, setSteps] = useState<{ atS: number; label: string }[]>([]);

  const cabUrl = `${location.origin}/cab?world=${world}`;
  useEffect(() => {
    QRCode.toDataURL(cabUrl, { margin: 1, width: 168, color: { dark: "#0B3D91" } }).then(setQr);
  }, [cabUrl]);

  const rural = state?.corridor.layout === "two_way";
  const SCENE_FROM = rural ? 4 : 122;
  const SCENE_TO = rural ? 16 : 134;

  async function runRural() {
    setBusy(true);
    setErr("");
    try {
      const { world: id, code } = await ensureSandbox(world, setWorld, "rural-sugar-belt");
      const r = await post<{ steps: { atS: number; label: string }[] }>("/api/scenario", { world: id, speed: 1, staffCode: code });
      setSteps(r.steps);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // /?road=rural (linked from the cab when a tractor is chosen) starts the rural night directly.
  useEffect(() => {
    if (new URLSearchParams(location.search).get("road") === "rural") runRural();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run() {
    setBusy(true);
    setErr("");
    try {
      const { world: id, code } = await ensureSandbox(world, setWorld, rural ? "yamuna-mathura" : undefined);
      const r = await post<{ steps: { atS: number; label: string }[] }>("/api/scenario", { world: id, speed: 1, staffCode: code });
      setSteps(r.steps);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const done = state?.scenario ?? [];
  const latest = done[done.length - 1];
  const simCount = state?.vehicles.filter((v) => v.simulated).length ?? 0;

  return (
    <>
      <Header
        right={
          <>
            <span className="pill">
              ● Live ·{" "}
              {world === "public"
                ? state?.replay
                  ? `public world · next replay in ${Math.max(0, Math.ceil((state.replay.startedAt + state.replay.everyMs - Date.now()) / 1000))} s`
                  : "public world"
                : `your sandbox ${world}`}
            </span>
            {simCount > 0 && <span className="pill sim">🎭 {simCount} simulated vehicles</span>}
          </>
        }
      />
      <section className="hero">
        <Snow density={60} />
        <SnowHills />
        <div className="hero-grid">
          <div>
            <p className="eyebrow">
              <span aria-hidden="true">🛣️ </span>Safer speeds on rural roads and highways · winter fog mode{" "}
              <span style={{ verticalAlign: "-2px" }}><Snowflake size={15} /></span>
            </p>
            <h1 className="deva">जहाँ नज़र रुके, वहाँ सेतु देखे।</h1>
            <p className="en">Signals like trains and planes have, for the road. The signboard speaks inside your cab: the safe speed for this kilometre, now.</p>
            <p className="mission">
              Protects <b>drivers, two-wheeler riders, truck and tractor crews, school vans</b>, and the people they cannot see: <b>schoolchildren, market crowds, a stalled vehicle</b>. Every visitor gets their own live sandbox.
            </p>
            <div className="paths" role="group" aria-label="Choose a scenario">
              <button className="path rural" onClick={runRural} disabled={busy} data-path="rural">
                <span className="path-k">🚜 Every night, all year</span>
                <b>Rural road at night</b>
                <span>Shamli → Muzaffarnagar · unlit tractor, mandi zone, bends</span>
              </button>
              <button className="path fog" onClick={run} disabled={busy} data-path="fog">
                <span className="path-k">❄ Winter fog mode</span>
                <b>Foggy crash replay</b>
                <span>Yamuna Expressway · 16 Dec 2025, km 127</span>
              </button>
            </div>
            <div className="roles-cta">
              <Link to={`/cab?world=${world}`} className="btn small">📱 Be the driver · Setu Cab</Link>
              <Link to={`/control?world=${world}`} className="btn small ghost">🖥 Be the authority · Setu Control</Link>
            </div>
            {err && <p style={{ color: "var(--stop)", fontSize: 13 }}>{err}</p>}
            <div className="story">
              <b>16 Dec 2025, about 4:30 am · Yamuna Expressway, milestone 127, near Mathura, towards Noida.</b> In dense fog, buses and cars drove one after
              another into a crash they could not see. Eight buses burned; 13 people died (as reported). Nobody behind the first crash was told, and nobody stopped in the queue was told to get out.
            </div>
            <p className="sub">
              Over-speeding is linked to <b>70.4% of road deaths</b> in India (MoRTH 2025), and in winter fog killed <b>17,015 people</b>. A train never needs to see the train ahead: a block signal tells it.
              RoadSetu gives every <b>1 km of highway or rural road</b> that signal and a safe speed, all year, and speaks it in Hindi, so the driver never has to find a signboard pole.
            </p>
            <div className="qr">
              {qr && <img src={qr} width={84} height={84} alt="QR code to open the cab screen on your phone" />}
              <span>
                <b style={{ color: "var(--ink)" }}>Scan to be a driver in this sandbox.</b>
                <br />
                Your phone becomes the cab screen, on the same live signals.
                <br />
                <Link to={`/cab?world=${world}`}>or open the cab here →</Link>
              </span>
            </div>
          </div>
          <div className="scene-wrap">
            <WinterScene key={state?.corridor.id} state={state} kmFrom={SCENE_FROM} kmTo={SCENE_TO} dir={state?.corridor.demoDir ?? "up"} />
            <LivePhone world={world} />
            <div className="scene-legend" style={{ right: "auto", left: 12 }} aria-hidden="true">
              <b style={{ fontSize: 12 }}>Live · km {SCENE_FROM}–{SCENE_TO} towards {dirName(state?.corridor, state?.corridor.demoDir ?? "up")}</b>
              <span><span className="dot" style={{ background: "var(--go)" }} />Clear</span>
              <span><span className="dot" style={{ background: "var(--slow)" }} />Slow</span>
              <span><span className="dot" style={{ background: "var(--stop)" }} />Danger ahead</span>
              <span><span className="dot" style={{ background: "var(--hold)" }} />Hold</span>
              <span><span className="dot" style={{ background: "#98a2b3" }} />No fresh data</span>
              <span><span className="dot" style={{ background: "#ff9933" }} />Your phone</span>
            </div>
            <div className="scene-caption with-phone">
              {latest ? <span className="step">{latest}</span> : <span className="step">Each gantry lamp is a live block signal. Press ▶ to replay a foggy morning.</span>}
              <span className="pill sim">{rural ? "Simulated replay · Shamli–Muzaffarnagar highway (real road, example zones)" : "Simulated replay · Lucknow airport fog curve, 16 Dec 2025"}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <p className="eyebrow">Two ideas, one system: signals like trains and planes have, and the signboard inside your cab</p>
        <div className="screens three" style={{ marginBottom: 22 }}>
          {[
            ["🚆", "Block signals, as on railways", "Trains in fog are kept apart by block signals, not eyesight. Every carriageway here is cut into 1 km blocks, each green, yellow, red or purple, with a safe speed. A stopped vehicle turns its block and the two behind it red."],
            ["✈️", "Reports and warnings, as in aviation", "Pilots report what they see to the tower, and every airliner warns of traffic the pilot cannot see. Drivers here answer one spoken question, “Kitni door tak dikh raha hai?”, and a virtual tail-light warns of a slow vehicle ahead before it is visible."],
            ["🪧", "The signboard comes to you", "Fog signboards stand at a few points, and in fog you have to find the pole first. RoadSetu speaks the signboard for your kilometre inside the cab: a tone, then one Hindi sentence. The same signal drives the roadside boards."],
          ].map(([icon, h, p]) => (
            <div key={h} className="card screen-card idea-card">
              <div style={{ fontSize: 34 }} aria-hidden="true">{icon}</div>
              <h3>{h}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
        <div className="compare card">
          <b>What exists today, and what it misses</b>
          <ul>
            <li><b>Fog signboards (NHAI):</b> one fixed message at a few points; nothing between them. <span>RoadSetu: a live signal for every km, spoken in the cab.</span></li>
            <li><b>Map-app fog alerts:</b> anyone can report, no one confirms, no speed. <span>RoadSetu: trust levels, a second driver, a speed and an expiry for each km.</span></li>
            <li><b>In-car signage (Europe):</b> needs radios in new cars and on the road. <span>RoadSetu: any phone today; basic phones get the SMS.</span></li>
          </ul>
        </div>
        <p className="eyebrow" style={{ marginTop: 26 }}>AI on our own server: it senses, forecasts and proposes; the rules and a person decide</p>
        <div className="screens three ai-row">
          {[
            ["📷", "The phone camera is a fog sensor", "Point the phone at the road. Computer vision reads the haze row by row, knows how far each row is on a flat road, and turns it into metres of visibility (Koschmieder's law). The image never leaves the phone.", "Computer vision · in the browser"],
            ["🌫️", "Fog forecast, 3 hours ahead", "Trained on seven winters of Delhi, Lucknow and Agra airport weather. On two winters it never saw it caught 85% of dense-fog onsets with 62% fewer false alarms than the old rule (AUC 0.96). It proposes fog watch; an officer approves.", "Machine learning · logistic regression"],
            ["🧠", "Setu agent for the control room", "Ask it “Patrol kahan bhejun?”. An open language model on our server looks at the live blocks, hotspots, reports and forecast through tools, answers in two sentences, and can only propose. Free Hindi words from drivers become fixed commands.", "Language model · tools · Ollama or Azure OpenAI"],
          ].map(([icon, h, p, tag]) => (
            <div key={h} className="card screen-card idea-card ai-card">
              <div className="ai-icon" aria-hidden="true">{icon}</div>
              <h3>{h}</h3>
              <p>{p}</p>
              <span className="ai-tag">{tag}</span>
            </div>
          ))}
        </div>
        <p className="eyebrow" style={{ marginTop: 26 }}>Why drivers can trust the signal</p>
        <div className="screens three">
          {[
            ["🌫️", "Green needs someone who can see", "On 16 Dec traffic was moving fast right up to the wreck. With fog watch on, moving phones never turn a block green: only a reported visibility of 200 m or more, or a toll or patrol clear."],
            ["👁", "Every driver is a fog sensor", "On a grey block the cab asks once, out loud: “Kitni door tak dikh raha hai?” One answer makes it yellow; a second driver confirms. Phones must have driven the road to count."],
            ["⏱", "An alert that expires on time", "Each public alert has a page with a deadline that revisions never move. Only a person extends it. When the road clears, the same forwarded link says: do not forward."],
          ].map(([icon, h, p]) => (
            <div key={h} className="card screen-card">
              <div style={{ fontSize: 30 }} aria-hidden="true">{icon}</div>
              <h3>{h}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
        <nav className="screen-links" aria-label="Screens for road staff and the control room">
          {[
            ["/control", "Setu Control", "control room"],
            ["/cab", "Setu Cab", "driver"],
            ["/reporter", "Setu Reporter", "toll staff, patrol"],
            ["/feed", "Setu Feed", "signboards, map apps, alerts"],
          ].map(([to, h, who]) => (
            <Link key={to} to={`${to}?world=${world}`} className="screen-link">
              <b>{h}</b> <span>{who}</span> →
            </Link>
          ))}
        </nav>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="card" style={{ padding: 20 }}>
          <div className="chips" style={{ justifyContent: "space-between", marginBottom: 10 }}>
            <b style={{ color: "var(--navy)" }}>Block signals, km {state?.corridor.kmStart ?? 95}–{state?.corridor.kmEnd ?? 155}, both carriageways</b>
            <Legend />
          </div>
          {state ? <Strip state={state} kmFrom={state.corridor.kmStart} kmTo={state.corridor.kmEnd} /> : <Loading label="Connecting to the live road…" />}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 8, marginTop: 14 }}>
            {(steps.length ? steps : []).map((s) => {
              const ok = done.includes(s.label);
              return (
                <div key={s.label} className="note" style={{ opacity: ok ? 1 : 0.45 }}>
                  {ok ? "✅" : "⏳"} {s.label}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <p className="eyebrow">What is real here</p>
        <div className="truth">
          <div><b style={{ color: "var(--go)" }}>Real</b>Signal rules, trust checks, stopping-distance physics, the road lines and GPS (OpenStreetMap), the camera estimator, the fog forecaster on real airport data, the agent's tools, live updates, alerts that survive a restart. All tested.</div>
          <div><b style={{ color: "var(--hold)" }}>Simulated 🎭</b>The fleet of vehicles and the foggy morning. The fog curve is the real Lucknow airport record of 16 Dec 2025, placed on this stretch.</div>
          <div><b style={{ color: "var(--blue)" }}>Evidence</b>MoRTH 2025: 17,015 fog deaths (+12.6%); rear-end crashes 44,114 deaths (+17.9%); over-speeding in 70.4% of deaths.</div>
          <div><b style={{ color: "var(--muted)" }}>Not yet</b>A pilot with NHAI or a state police control room. Real drivers' trip answers are counted apart from the simulation in Setu Control, ready for that pilot.</div>
        </div>
        <p className="note" style={{ marginTop: 18 }}>
          Research prototype. Advisory only: RoadSetu never replaces road signs, police instructions or the driver's judgement. Built by Meenakshi Satpathy.{" "}
          <Link to="/method">How it works and where it fails →</Link>
        </p>
      </section>
    </>
  );
}
