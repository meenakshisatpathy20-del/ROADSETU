import { useState } from "react";
import { KIND_LABEL, post, staffCode, STATE_LABEL, worldFromUrl, type BlockSignal, type VehicleKind, type RealUseMode, type WorldState, dirName } from "../api";
import { ensureSandbox, useTick, useWorld } from "../hooks";
import { Header } from "../components/Header";
import { Legend, Strip } from "../components/Strip";
import { WinterScene } from "../components/WinterScene";
import { Hotspots } from "../components/Hotspots";

const TRUST: Record<string, string> = { patrol: "high", toll: "high", camera: "high", driver_voice: "medium", phone_line: "medium", auto_flare: "medium", probe: "medium", nowcast: "low" };

function ago(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s}s ago` : `${Math.round(s / 60)} min ago`;
}

export function Control() {
  const [world, setWorld] = useState(worldFromUrl());
  const { state, lastBeat, error } = useWorld(world);
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useState<"strip" | "3d">("strip");
  useTick(1000);

  /** Control actions need this browser's staff code; without one, a private sandbox is made. */
  async function act(path: string, extra: Record<string, unknown> = {}) {
    const { world: id, code } = await ensureSandbox(world, setWorld);
    return post(path, { world: id, staffCode: code, ...extra });
  }

  if (error) return (<><Header /><div className="section">Could not load this world: {error}. <a href="/control">Open the public world</a>.</div></>);
  if (!state) return (<><Header /><div className="section note">Connecting to the control room…</div></>);

  const sig: BlockSignal | undefined = state.snapshot.signals.find((s) => s.blockId === picked);
  const counts = state.snapshot.signals.reduce<Record<string, number>>((a, s) => ((a[s.state] = (a[s.state] ?? 0) + 1), a), {});
  const offline = Date.now() - lastBeat > 20_000;
  const sim = state.vehicles.filter((v) => v.simulated).length;
  const phones = state.vehicles.filter((v) => v.id.startsWith("phone-")).length;

  return (
    <>
      <Header
        right={
          <>
            <span className="pill" style={offline ? { color: "var(--stop)" } : undefined}>{offline ? "⚠ offline" : "● live"} · {world}</span>
            {sim > 0 && <span className="pill sim">🎭 {sim} simulated</span>}
            {staffCode(world) && world !== "public" && (
              <span className="pill" title="Enter this code in Setu Reporter to report as toll staff or patrol">🔑 Staff code {staffCode(world)}</span>
            )}
          </>
        }
      />
      <div className="section">
        <div className="chips" style={{ justifyContent: "space-between", marginBottom: 14 }}>
          <div>
            <p className="eyebrow" style={{ margin: 0 }}>Setu Control</p>
            <h2 style={{ margin: "4px 0 0", color: "var(--navy)" }}>{state.corridor.name}</h2>
          </div>
          <div className="chips">
            <button className={`btn small ${state.fogWatchActive ? "" : "ghost"}`} onClick={() => act("/api/fogwatch", { on: !state.fogWatchActive })}>
              ❄ Fog watch {state.fogWatchActive ? "ON" : "OFF"}
            </button>
            <button className="btn small ghost" onClick={() => act("/api/scenario", { speed: 1 })}>▶ Foggy morning</button>
            <button className="btn small ghost" onClick={() => act("/api/reset")}>Reset</button>
          </div>
        </div>

        <div className="ctl-grid">
          <div className="card" style={{ padding: 18 }}>
            <div className="chips" style={{ justifyContent: "space-between", marginBottom: 10 }}>
              <div className="chips">
                <button className={`btn small ${view === "strip" ? "" : "ghost"}`} onClick={() => setView("strip")}>Block strip</button>
                <button className={`btn small ${view === "3d" ? "" : "ghost"}`} onClick={() => setView("3d")}>3D corridor</button>
              </div>
              <Legend />
            </div>
            {view === "strip" ? (
              <Strip state={state} kmFrom={state.corridor.kmStart} kmTo={state.corridor.kmEnd} onPick={(s) => setPicked(s.blockId)} highlight={picked ?? undefined} />
            ) : (
              <div className="scene-wrap" style={{ height: 420 }}>
                <WinterScene state={state} kmFrom={state.corridor.layout === "two_way" ? 2 : 120} kmTo={state.corridor.layout === "two_way" ? 18 : 138} dir={state.corridor.demoDir ?? "up"} />
              </div>
            )}
            <div className="chips" style={{ marginTop: 12, fontSize: 13 }}>
              {(["danger", "hold", "slow", "nodata", "clear"] as const).map((k) => (
                <span key={k} className="pill" style={{ background: "#fff" }}>
                  <span className={`blk ${k}`} style={{ display: "inline-block", width: 12, height: 12, verticalAlign: -1 }} /> {STATE_LABEL[k].en}: {counts[k] ?? 0}
                </span>
              ))}
            </div>

            <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
              <div className="action">
                <div className="k">Selected block</div>
                {sig ? (
                  <>
                    <h4>
                      km {sig.kmStart}–{sig.kmEnd} {sig.dir === "up" ? "→" : "←"} {dirName(state.corridor, sig.dir)} · {STATE_LABEL[sig.state].en}
                    </h4>
                    <p>{sig.reason}</p>
                    <p>
                      Visibility: {sig.visM ?? "—"} m · since {ago(state.serverTime - sig.since)} · evidence {sig.dataAt ? ago(state.serverTime - sig.dataAt) : "none"}
                    </p>
                    {sig.maxKmh && (
                      <p>
                        Max:{" "}
                        {(Object.keys(sig.maxKmh) as VehicleKind[]).map((k) => `${KIND_LABEL[k].icon} ${sig.maxKmh![k] ?? "—"}`).join("  ")}
                      </p>
                    )}
                  </>
                ) : (
                  <p>Click a block to see why it shows what it shows: the rule, the evidence and the max speed for each vehicle type.</p>
                )}
              </div>
              <div className="action">
                <div className="k">Speed compliance now</div>
                <h4>
                  {state.compliance.inScope ? `${Math.round((100 * state.compliance.within) / state.compliance.inScope)}%` : "—"} at or under the advised max
                </h4>
                <p>
                  {state.compliance.within} of {state.compliance.inScope} moving vehicles in yellow and red blocks (5 km/h tolerance).
                  {sim > 0 ? " 🎭 The simulated fleet obeys 60% of the time, so this shows the method, not a measured result." : ""}
                </p>
              </div>
              <div className="action">
                <div className="k">Drivers told about red</div>
                <h4>
                  {state.acks.acknowledged} of {state.acks.inDanger} acknowledged
                </h4>
                <p>
                  Drivers in red blocks who said “theek hai” in the last 10 minutes (readback, as in air traffic control). Phones connected: {phones}.
                </p>
              </div>
            </div>
            <Hotspots state={state} onPick={setPicked} />
            {state.realUse && <RealUse r={state.realUse} />}
          </div>

          <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
            {state.proposals.length > 0 && (
              <div className="card" style={{ padding: 16, borderColor: state.proposals.some((p) => p.status === "open") ? "var(--hold)" : undefined }}>
                <div className="k" style={{ fontSize: 11, fontWeight: 700, color: "var(--hold)", letterSpacing: 0.8 }}>DECISIONS FOR A PERSON</div>
                {[...state.proposals].reverse().slice(0, 4).map((p) => (
                  <div key={p.id} style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--line)" }}>
                    <p style={{ margin: "0 0 8px", fontSize: 14 }}>
                      {p.kind === "broadcast" ? "📣 " : p.kind === "fogwatch" ? "🌫️ " : p.kind === "extend" ? "⏱ " : "🚓 "}
                      {p.text}
                    </p>
                    {p.evidence && <p className="note" style={{ margin: "0 0 8px" }}>Evidence: {p.evidence.join("; ")}</p>}
                    {p.writtenBy === "bedrock" && <p className="note" style={{ margin: "0 0 8px" }}>✍️ Wording drafted by Amazon Bedrock; the rule above made the proposal.</p>}
                    {p.status === "open" ? (
                      <div className="chips">
                        <button className="btn small" onClick={() => act("/api/proposals", { id: p.id, approve: true })}>
                          {p.kind === "extend" ? "Extend 20 min" : "Approve and tell drivers"}
                        </button>
                        <button className="btn small ghost" onClick={() => act("/api/proposals", { id: p.id, approve: false })}>
                          {p.kind === "extend" ? "Let it expire" : "Reject"}
                        </button>
                      </div>
                    ) : (
                      <span className="pill" style={{ color: p.status === "approved" ? "var(--go)" : "var(--muted)" }}>
                        {p.status === "approved" ? "✓ Approved" : "Rejected"} · {ago(state.serverTime - (p.decidedAt ?? p.createdAt))}
                      </span>
                    )}
                  </div>
                ))}
                <p className="note" style={{ marginBottom: 0 }}>The rules only propose. Nothing reaches drivers until a person approves.</p>
                {state.broadcasts.length > 0 && (
                  <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--line)" }}>
                    <div className="k" style={{ fontSize: 11, fontWeight: 700, color: "var(--go)", letterSpacing: 0.8 }}>PUBLIC ALERTS ISSUED (EXERCISE)</div>
                    {state.broadcasts.map((b) => (
                      <p key={b.id} className="note" style={{ margin: "6px 0" }}>
                        SMS: “{b.sms}” ·{" "}
                        {b.delivered ? <b style={{ color: "var(--go)" }}>sent via {b.delivered.via} · </b> : null}
                        {state.serverTime < b.expires ? (
                          <b>valid until {new Date(b.expires).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false })}</b>
                        ) : (
                          <b style={{ color: "var(--muted)" }}>expired</b>
                        )}
                        {b.revision > 1 ? ` · revision ${b.revision}` : ""} ·{" "}
                        <a href={`/alert?world=${world}&id=${encodeURIComponent(b.id)}`} target="_blank" rel="noreferrer">
                          alert page (forwardable)
                        </a>{" "}
                        ·{" "}
                        <a href={`/api/cap?world=${world}&id=${encodeURIComponent(b.id)}`} target="_blank" rel="noreferrer">
                          CAP 1.2 XML
                        </a>
                        {state.serverTime < b.expires && (
                          <>
                            {" "}
                            <button className="linkish" onClick={() => act("/api/alert/withdraw", { id: b.id, reason: "road reported clear" })}>
                              withdraw (road clear)
                            </button>
                          </>
                        )}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
            <Assistant act={act} />
            <div className="card" style={{ padding: 16 }}>
              <div className="k" style={{ fontSize: 11, fontWeight: 700, color: "var(--blue)", letterSpacing: 0.8 }}>LATEST EVIDENCE</div>
              <div className="log" style={{ marginTop: 8 }}>
                {[...state.readings].reverse().slice(0, 10).map((r) => (
                  <div key={r.id}>
                    {ago(state.serverTime - r.at)} · {r.source} ({TRUST[r.source]}) · {r.kind}
                    {r.visM ? ` ${r.visM} m` : ""} · km {r.km.toFixed(1)} {r.dir === "up" ? "→" : "←"}
                  </div>
                ))}
                {!state.readings.length && <div>No readings yet.</div>}
              </div>
            </div>
            <div className="card" style={{ padding: 16 }}>
              <div className="k" style={{ fontSize: 11, fontWeight: 700, color: "var(--blue)", letterSpacing: 0.8 }}>AUDIT LOG</div>
              <div className="log" style={{ marginTop: 8 }}>
                {[...state.audit].reverse().slice(0, 30).map((a, i) => (
                  <div key={i}>
                    {new Date(a.at).toLocaleTimeString()} · {a.text}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <p className="note" style={{ marginTop: 14 }}>
          Trust is decided by the server from the source, never by the sender. A medium-trust report needs a second sender. Danger clears only on a toll or patrol “road clear”. Expired evidence turns a block grey, never green.
        </p>
      </div>
    </>
  );
}

/**
 * Helpers for the officer: a fog-risk check from airport weather (rules decide; Amazon Bedrock may
 * word it) and a shift handover draft. Both are read by a person; neither sets a signal.
 */
function Assistant({ act }: { act: (path: string, extra?: Record<string, unknown>) => Promise<unknown> }) {
  const [busy, setBusy] = useState("");
  const [out, setOut] = useState<{ title: string; text: string; by?: string } | null>(null);
  async function run(kind: "fog" | "summary") {
    setBusy(kind);
    try {
      if (kind === "fog") {
        const r = (await act("/api/fogcheck")) as { risk: boolean; evidence: string[]; proposed: boolean; raw: string[] };
        setOut({
          title: r.risk ? (r.proposed ? "Fog risk: a proposal is waiting above" : "Fog risk (fog watch already on, or proposed recently)") : "No fog risk in the latest airport weather",
          text: [...r.evidence, ...r.raw.map((m) => `METAR ${m}`)].join("\n"),
        });
      } else {
        const r = (await act("/api/summary")) as { text: string; by: string };
        setOut({ title: "Shift handover (draft)", text: r.text, by: r.by === "bedrock" ? "Drafted by Amazon Bedrock from the audit log: check it against the log." : "Written by the rules (AI not connected)." });
      }
    } catch (e) {
      setOut({ title: "Not available", text: (e as Error).message });
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="card" style={{ padding: 16 }}>
      <div className="k" style={{ fontSize: 11, fontWeight: 700, color: "var(--blue)", letterSpacing: 0.8 }}>ASSISTANT · DRAFTS FOR THE OFFICER</div>
      <div className="chips" style={{ marginTop: 8 }}>
        <button className="btn small ghost" disabled={!!busy} onClick={() => run("fog")}>{busy === "fog" ? "Checking…" : "🌫️ Check fog risk (Agra, Delhi airports)"}</button>
        <button className="btn small ghost" disabled={!!busy} onClick={() => run("summary")}>{busy === "summary" ? "Writing…" : "📝 Draft shift handover"}</button>
      </div>
      {out && (
        <div style={{ marginTop: 10 }}>
          <b style={{ fontSize: 14 }}>{out.title}</b>
          <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 13, margin: "6px 0" }}>{out.text}</pre>
          {out.by && <p className="note" style={{ margin: 0 }}>{out.by}</p>}
        </div>
      )}
    </div>
  );
}

const ISSUE_LABEL = { too_many: "too many alerts", wrong_place: "wrong place", could_not_hear: "couldn't hear", too_late: "too late" } as const;

/** What real people said after their trips: the pilot's evidence, never mixed with the simulated fleet. */
function RealUse({ r }: { r: NonNullable<WorldState["realUse"]> }) {
  const row = (label: string, m: RealUseMode) => {
    const issues = (Object.keys(ISSUE_LABEL) as (keyof typeof ISSUE_LABEL)[]).filter((k) => m.issues[k] > 0).map((k) => `${ISSUE_LABEL[k]} ${m.issues[k]}`);
    return (
      <tr>
        <th scope="row">{label}</th>
        <td>{m.trips}</td>
        <td>{m.trips ? `${Math.round((100 * m.useful) / m.trips)}%` : "–"}</td>
        <td>{m.medianWithinPct != null ? `${m.medianWithinPct}%` : "–"}</td>
        <td>{issues.join(" · ") || "–"}</td>
      </tr>
    );
  };
  return (
    <div className="card real-use" style={{ padding: 16, marginTop: 16 }}>
      <div className="k" style={{ fontSize: 11, fontWeight: 700, color: "var(--navy)", letterSpacing: 0.8 }}>REAL USE · PEOPLE, NOT THE SIMULATED FLEET</div>
      <p className="note" style={{ margin: "4px 0 8px" }}>
        {r.phonesNow} real phone{r.phonesNow === 1 ? "" : "s"} on the road now. After each trip the cab asks one question; the answers are the pilot's evidence.
      </p>
      <table>
        <thead><tr><th /><th>Trips</th><th>Useful</th><th>Median time within advice</th><th>What went wrong</th></tr></thead>
        <tbody>
          {row("Real GPS drives", r.gps)}
          {row("Demo drives", r.demo)}
        </tbody>
      </table>
    </div>
  );
}
