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

  /** Each visitor gets a private sandbox, so one judge's clicks never change another's screen. */
  const sandbox = () => ensureSandbox(world, setWorld);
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

  async function dropTruck() {
    setErr("");
    try {
      const { world: id, code } = await sandbox();
      await post("/api/reports", { world: id, source: "patrol", kind: "stopped", km: 123.2, dir: "down", senderId: "patrol-judge", staffCode: code });
    } catch (e) {
      setErr((e as Error).message);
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
            <p className="eyebrow" style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Snowflake size={18} /> Fog Watch · Winter 2026
            </p>
            <h1 className="deva">जहाँ नज़र रुके, वहाँ सेतु देखे।</h1>
            <p className="en">Trusted signals when you can't see the road.</p>
            <div className="story">
              <b>16 Dec 2025, about 4:30 am · Yamuna Expressway, milestone 127, near Mathura, towards Noida.</b> In dense fog, buses and cars drove one after
              another into a crash they could not see. Eight buses burned; 13 people died (as reported). Nobody behind the first crash was told, and nobody stopped in the queue was told to get out.
            </div>
            <p className="sub">
              Fog killed <b>17,015 people</b> on Indian roads in 2025 (MoRTH). Trains in fog have block signals; drivers have nothing.
              RoadSetu gives every 1 km a <b>trusted</b> signal, speaks it in Hindi, and, once a person approves, alerts <b>every phone near the crash</b>,
              even phones without the app.
            </p>
            <div className="cta">
              <button className="btn" onClick={run} disabled={busy}>
                ▶ {rural ? "Run the expressway morning" : "Run the foggy morning"}
              </button>
              {!rural && (
                <button className="btn ghost" onClick={dropTruck}>
                  Report a second stop at km 123.2
                </button>
              )}
              <button className="btn ghost" onClick={runRural} disabled={busy}>
                🚜 Rural road at night
              </button>
            </div>
            {err && <p style={{ color: "var(--stop)", fontSize: 13 }}>{err}</p>}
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
        <div className="card" style={{ padding: 20 }}>
          <div className="chips" style={{ justifyContent: "space-between", marginBottom: 10 }}>
            <b style={{ color: "var(--navy)" }}>Block signals, km {state?.corridor.kmStart ?? 95}–{state?.corridor.kmEnd ?? 155}, both carriageways</b>
            <Legend />
          </div>
          {state ? <Strip state={state} kmFrom={state.corridor.kmStart} kmTo={state.corridor.kmEnd} /> : <p className="note">Connecting…</p>}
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
        <p className="eyebrow">Not a map app: three things that need trust, not just location</p>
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
        <nav className="screen-links" aria-label="The four screens">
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
        <p className="eyebrow">What is real here</p>
        <div className="truth">
          <div><b style={{ color: "var(--go)" }}>Real</b>Signal rules, trust checks, stopping-distance physics, the road lines and GPS (OpenStreetMap), live updates, alerts that survive a restart. All tested.</div>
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
