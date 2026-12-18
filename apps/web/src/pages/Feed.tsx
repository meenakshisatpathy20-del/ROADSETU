import { useEffect, useState } from "react";
import { get, worldFromUrl, type BlockSignal, type Dir, dirName } from "../api";
import { useWorld } from "../hooks";
import { Header } from "../components/Header";
import { Snowflake } from "../components/WinterArt";

/** What a roadside digital signboard (VMS gantry) at this block would show, from the same signal. */
function vmsText(s: BlockSignal | undefined): [string, string, string] {
  if (!s) return ["", "", "#98a2b3"];
  const truck = s.maxKmh?.truck;
  const car = s.maxKmh?.car;
  switch (s.state) {
    case "danger":
      return ["खतरा आगे · DANGER AHEAD", s.hazardDistM != null ? `${(Math.floor(s.hazardDistM / 100) / 10).toFixed(1)} KM · MAX 20` : "MAX 20", "#ff4d3d"];
    case "hold":
      return ["बहुत कम दृश्यता", "HAZARD LIGHTS · CONVOY", "#c9a7ff"];
    case "slow":
      return [`धुंध · FOG ${s.visM ? s.visM + " M" : ""}`, `CAR ${car ?? "-"} · TRUCK ${truck ?? "-"}`, "#ffc21a"];
    case "nodata":
      return ["सावधानी से चलें", "DRIVE WITH CARE", "#ffc21a"];
    default:
      return ["", "", "#36d16b"];
  }
}

function Vms({ s }: { s: BlockSignal | undefined }) {
  const [a, b, color] = vmsText(s);
  return (
    <div style={{ background: "#0b1220", borderRadius: 12, padding: "18px 22px", border: "6px solid #8b97a8", boxShadow: "inset 0 0 30px #000", position: "relative" }}>
      {/* snow on top of the sign */}
      <svg viewBox="0 0 400 18" preserveAspectRatio="none" style={{ position: "absolute", left: -6, right: -6, top: -14, width: "calc(100% + 12px)", height: 18 }} aria-hidden="true">
        <path d="M0 18 Q20 2 50 10 T110 8 T170 11 T240 6 T310 10 T400 8 V18Z" fill="#fff" stroke="#dce3ed" />
      </svg>
      <div style={{ fontFamily: "ui-monospace, Menlo, monospace", color, textShadow: `0 0 8px ${color}`, fontWeight: 700, letterSpacing: 2, minHeight: 64, display: "grid", alignContent: "center", gap: 6 }}>
        <div className="deva" style={{ fontSize: 22 }}>{a || "—"}</div>
        <div style={{ fontSize: 20 }}>{b}</div>
      </div>
    </div>
  );
}

/** A basic (feature) phone showing the alert as a cell broadcast would. */
function BasicPhone({ sms }: { sms?: string }) {
  return (
    <div style={{ width: 220, margin: "8px 0 10px", background: "#1f2937", borderRadius: "28px 28px 22px 22px", padding: "18px 14px 20px", boxShadow: "var(--shadow)" }}>
      <div style={{ background: sms ? "#d6f0c8" : "#a9b8a0", borderRadius: 6, minHeight: 170, padding: 10, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12, color: "#132013", lineHeight: 1.45 }}>
        <div style={{ fontWeight: 700, borderBottom: "1px solid #6a8a5e", marginBottom: 6 }}>{sms ? "⚠ Emergency alert" : "Airtel 4G   12:00"}</div>
        {sms ?? "…"}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginTop: 14 }}>
        {"123456789*0#".split("").map((k) => (
          <span key={k} style={{ background: "#374151", color: "#e5e7eb", borderRadius: 8, textAlign: "center", fontSize: 12, padding: "4px 0" }}>{k}</span>
        ))}
      </div>
    </div>
  );
}

export function Feed() {
  const world = worldFromUrl();
  const { state } = useWorld(world);
  const [feed, setFeed] = useState<any>(null);
  const [km, setKm] = useState(129);
  const [dir, setDir] = useState<Dir>("down");
  useEffect(() => {
    get(`/api/feed?world=${world}`).then(setFeed);
  }, [world, state?.snapshot.computedAt]);
  const sig = state?.snapshot.signals.find((s) => s.dir === dir && Math.round(s.kmStart) === km);
  const url = `${location.origin}/api/feed?world=${world}`;
  const latest = state?.broadcasts[state.broadcasts.length - 1];
  return (
    <>
      <Header right={<span className="pill">Setu Feed · open data</span>} />
      <div className="section feed-grid">
        <div>
          <p className="eyebrow" style={{ display: "flex", gap: 8 }}>
            <Snowflake size={16} /> The same signal, everywhere
          </p>
          <h2 style={{ color: "var(--navy)", marginTop: 0 }}>Digital signboards and map apps read one feed</h2>
          <p className="note">
            India already has variable message signs on expressways and apps such as Rajmargyatra, Mappls and Google Maps. They need one trusted source
            that says, block by block, what is true now. RoadSetu publishes it. This is what the gantry at the chosen km would show, live:
          </p>
          <div className="chips" style={{ margin: "12px 0 22px" }}>
            <label>
              km{" "}
              <input type="number" value={km} min={95} max={154} onChange={(e) => setKm(Number(e.target.value))} style={{ width: 70, padding: 6, borderRadius: 8, border: "1px solid var(--line)" }} />
            </label>
            <button className={`btn small ${dir === "up" ? "" : "ghost"}`} onClick={() => setDir("up")}>→ {dirName(state?.corridor, "up")}</button>
            <button className={`btn small ${dir === "down" ? "" : "ghost"}`} onClick={() => setDir("down")}>← {dirName(state?.corridor, "down")}</button>
          </div>
          <Vms s={sig} />
          <p className="note">A green block shows a blank sign: drivers learn that a lit sign always means something.</p>
          <h3 style={{ color: "var(--navy)", marginTop: 28 }}>Phones without RoadSetu</h3>
          <p className="note">
            Many drivers carry basic phones, or have another app open, or a locked screen. When the control room approves, each red zone
            becomes a standard public alert (CAP 1.2, the format of India's SACHET alert system) that cell broadcast and SMS can deliver to
            every phone near the crash. No app, no data connection, no touching the phone.
          </p>
          <p className="note">
            Every alert also has a page that is safe to forward on WhatsApp. It shows the deadline. An update never moves the deadline;
            only a person in the control room can extend it. After the deadline the page says “expired” and shows the same stretch as it
            is right now, so an old forward cannot keep scaring people, or keep them calm, after the road has changed.
          </p>
          <BasicPhone sms={latest?.sms} />
          {latest ? (
            <p className="note">
              Issued {new Date(latest.sentAt).toLocaleTimeString()} ·{" "}
              <a href={`/alert?world=${world}&id=${encodeURIComponent(latest.id)}`}>open the forwardable alert page</a> ·{" "}
              <a href={`/api/cap?world=${world}&id=${encodeURIComponent(latest.id)}`} target="_blank" rel="noreferrer">
                open the CAP 1.2 XML
              </a>{" "}
              · status “Exercise”: this prototype is not connected to SACHET.
            </p>
          ) : (
            <p className="note">No public alert yet. Run the foggy morning, then approve “Send a public alert” in Setu Control.</p>
          )}
        </div>
        <div className="card" style={{ padding: 16 }}>
          <div className="chips" style={{ justifyContent: "space-between" }}>
            <b>GET /api/feed</b>
            <a href={url} target="_blank" rel="noreferrer" className="note">open raw JSON</a>
          </div>
          <pre style={{ fontSize: 11.5, maxHeight: 520, overflow: "auto", background: "var(--frost)", padding: 12, borderRadius: 10 }}>
            {feed ? JSON.stringify({ ...feed, blocks: feed.blocks.filter((b: any) => b.state !== "nodata").slice(0, 8) }, null, 2) : "loading…"}
          </pre>
          <p className="note">Shown: the first 8 blocks that have data. The raw feed has all {feed?.blocks.length ?? 120} blocks.</p>
        </div>
      </div>
    </>
  );
}
