import { useEffect, useRef, useState } from "react";
import { KIND_LABEL, liveSocket, post, worldFromUrl, type CabMessage, type CabState, type VehicleKind } from "../api";
import { useTick } from "../hooks";
import { Logo } from "../components/Header";
import { SignalIcon } from "../components/SignalIcon";

type Lang = "hi" | "en";
const LOST_AFTER_MS = 20_000; // 4 missed heartbeats

const T = {
  hi: {
    who: "आप क्या चला रहे हैं?",
    lang: "भाषा",
    start: "सफ़र शुरू करें",
    mount: "फ़ोन को होल्डर में लगाएँ। चलते समय स्क्रीन न छुएँ, बोलकर पूछें।",
    demo: "डेमो: आपकी गाड़ी यमुना एक्सप्रेसवे पर km 136 से आगरा की ओर चलेगी (सिम्युलेटेड)।",
    lost: "सिग्नल नहीं मिल रहा",
    lostLine: "जो दिखे उसी हिसाब से चलें · धुंध में धीरे चलें",
    ack: "ठीक है",
    ahead: "आगे क्या है?",
    stop: "गाड़ी रुकी है",
    help: "मदद",
    mic: "🎤 बोलें",
    data: "डेटा",
    old: "पुराना",
    advisory: "सलाह मात्र · सड़क के संकेत और पुलिस के निर्देश सबसे ऊपर",
  },
  en: {
    who: "What are you driving?",
    lang: "Language",
    start: "Start trip",
    mount: "Put the phone in a holder. Don't touch the screen while moving: ask by voice.",
    demo: "Demo: your vehicle drives on the Yamuna Expressway from km 136 towards Agra (simulated).",
    lost: "Lost the RoadSetu signal",
    lostLine: "Drive by what you can see · slow down in fog",
    ack: "Theek hai (OK)",
    ahead: "What's ahead?",
    stop: "Vehicle stopped",
    help: "Help",
    mic: "🎤 Speak",
    data: "Data",
    old: "old",
    advisory: "Advisory only · road signs and police instructions come first",
  },
};

/** Fixed voice intents, matched from what the driver says (Hindi, Hinglish or English). Never free text. */
export function matchIntent(text: string): "ack" | "ahead" | "report_stop" | "confirm_crash" | "help" | null {
  const t = text.toLowerCase();
  if (/accident|एक्सीडेंट|दुर्घटना|haan|हाँ|हां/.test(t)) return "confirm_crash";
  if (/madad|मदद|help|bachao|बचाओ/.test(t)) return "help";
  if (/ruk|रुक|stop|khada|खड़ा|band/.test(t)) return "report_stop";
  if (/aage|आगे|ahead|kya hai|क्या है/.test(t)) return "ahead";
  if (/theek|ठीक|ok|okay|samajh|समझ|haan ji/.test(t)) return "ack";
  return null;
}

function speak(text: string, lang: Lang, interrupt = true) {
  if (!text || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "hi" ? "hi-IN" : "en-IN";
  const voice = speechSynthesis.getVoices().find((v) => v.lang === u.lang) ?? speechSynthesis.getVoices().find((v) => v.lang.startsWith(lang));
  if (voice) u.voice = voice;
  u.rate = 0.95;
  if (interrupt) speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

export function Cab() {
  const world = worldFromUrl();
  const [kind, setKind] = useState<VehicleKind>("car");
  const [lang, setLang] = useState<Lang>("hi");
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [cab, setCab] = useState<CabState | null>(null);
  const [lastBeat, setLastBeat] = useState(0);
  const [reply, setReply] = useState("");
  const [night, setNight] = useState(() => {
    const h = new Date().getHours();
    return h >= 18 || h < 6;
  });
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState("");
  const spokenKey = useRef("");
  useTick(1000);
  const t = T[lang];

  async function start() {
    setErr("");
    speak(lang === "hi" ? "RoadSetu shuru. Surakshit safar." : "RoadSetu started. Safe journey.", lang); // also unlocks audio on iOS
    try {
      const r = await post<{ vehicleId: string; state: CabState }>("/api/cab/join", { world, kind, lang, mode: "demo" });
      setVehicleId(r.vehicleId);
      setCab(r.state);
      setLastBeat(Date.now());
      try {
        await (navigator as any).wakeLock?.request("screen");
      } catch {
        /* wake lock not available: fine */
      }
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  useEffect(() => {
    if (!vehicleId) return;
    return liveSocket({ world, role: "cab", vehicleId }, (m) => m.type === "cab" && m.state && setCab(m.state), setLastBeat);
  }, [vehicleId, world]);

  const lost = vehicleId != null && Date.now() - lastBeat > LOST_AFTER_MS;
  const msg: CabMessage | null = lost
    ? { state: "nodata", title: t.lost, line: t.lostLine, big: null, maxKmh: null, spoken: lang === "hi" ? "RoadSetu ka signal nahin mil raha. Dhyaan se chalein." : "RoadSetu signal lost. Drive carefully." }
    : cab?.message ?? null;

  // Speak each new instruction once (fixed templates from the server; never generated text).
  useEffect(() => {
    if (!msg) return;
    const key = `${msg.state}|${msg.title}|${msg.big}|${msg.maxKmh}`;
    if (key === spokenKey.current) return;
    spokenKey.current = key;
    if (msg.spoken) speak(msg.spoken, lang);
  });

  // Distant signal: spoken again at each new kilometre as the driver closes in.
  const ahead = lost ? null : cab?.ahead ?? null;
  const aheadKey = useRef("");
  useEffect(() => {
    const key = ahead ? `${ahead.state}|${Math.ceil(ahead.distanceM / 1000)}` : "";
    if (key === aheadKey.current) return;
    aheadKey.current = key;
    if (ahead) speak(ahead.spoken, lang, false);
  });

  async function intent(name: string) {
    if (!vehicleId) return;
    try {
      const r = await post<{ reply: string }>("/api/voice", { world, vehicleId, intent: name, lang });
      setReply(r.reply);
      speak(r.reply, lang);
    } catch (e) {
      setReply((e as Error).message);
    }
  }

  function listen() {
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) {
      setReply(lang === "hi" ? "इस ब्राउज़र में बोलकर पूछना उपलब्ध नहीं। बटन दबाएँ।" : "Voice input is not available in this browser. Use the buttons.");
      return;
    }
    const rec = new SR();
    rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    setListening(true);
    rec.onresult = (e: any) => {
      const texts: string[] = Array.from(e.results[0]).map((a: any) => a.transcript);
      const hit = texts.map(matchIntent).find(Boolean);
      if (hit) intent(hit);
      else setReply(lang === "hi" ? `समझ नहीं आया: “${texts[0]}”. कहें: “आगे क्या है?”` : `Didn't catch that: “${texts[0]}”. Say “what's ahead?”`);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  }

  if (!vehicleId)
    return (
      <div className="cab" style={{ padding: 20, gap: 18, maxWidth: 560, margin: "0 auto" }}>
        <div className="tri" style={{ margin: "-20px -20px 0" }} />
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <Logo size={44} />
          <div>
            <b style={{ fontSize: 22, color: "var(--navy)" }}>Setu Cab</b>
            <div className="note deva">जहाँ नज़र रुके, वहाँ सेतु देखे।</div>
          </div>
        </div>
        <div>
          <p style={{ fontWeight: 700, margin: "0 0 8px" }}>{t.lang}</p>
          <div className="choice">
            <button className={lang === "hi" ? "on" : ""} onClick={() => setLang("hi")}>हिंदी</button>
            <button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>English</button>
          </div>
        </div>
        <div>
          <p style={{ fontWeight: 700, margin: "0 0 8px" }}>{t.who}</p>
          <div className="choice">
            {(Object.keys(KIND_LABEL) as VehicleKind[]).map((k) => (
              <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)} aria-pressed={kind === k}>
                <span style={{ fontSize: 30 }}>{KIND_LABEL[k].icon}</span>
                {KIND_LABEL[k][lang]}
              </button>
            ))}
          </div>
        </div>
        <p className="note">{t.mount}</p>
        <p className="note" style={{ background: "#f3edff", color: "var(--hold)", padding: 10, borderRadius: 10 }}>🎭 {t.demo}</p>
        <button className="btn" style={{ fontSize: 20, padding: 18 }} onClick={start}>
          {t.start} →
        </button>
        {err && <p style={{ color: "var(--stop)" }}>{err}</p>}
        <p className="note">{t.advisory}</p>
      </div>
    );

  const age = cab?.dataAgeMs != null ? Math.round(cab.dataAgeMs / 60000) : null;
  const state = msg?.state ?? "nodata";
  return (
    <div className={`cab ${night ? "night" : ""}`}>
      <div className="cab-bar">
        <span>
          RoadSetu · {KIND_LABEL[cab?.kind ?? kind].icon} {cab ? `km ${cab.km.toFixed(1)} → ${cab.dir === "up" ? "Agra" : "Noida"}` : ""}
        </span>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {cab && <span aria-label="speed">{cab.speedKmh} km/h</span>}
          <button onClick={() => setNight(!night)} aria-label="Toggle night mode" style={{ background: "none", border: 0, fontSize: 18 }}>
            {night ? "☀️" : "🌙"}
          </button>
        </span>
      </div>
      {ahead && (
        <div className={`ahead-banner ${ahead.state}`} role="alert">
          <span aria-hidden="true">⚠</span> <span className="deva">{ahead.text}</span>
        </div>
      )}
      <div className={`cab-sig ${state}`} role="status" aria-live="assertive" data-state={state}>
        <SignalIcon state={state} maxKmh={msg?.maxKmh} />
        <div className="t deva">{msg?.title}</div>
        {msg?.big && <div className="b">{msg.big}</div>}
        <div className="l deva">{msg?.line}</div>
        {state === "clear" && msg?.maxKmh && <div className="l">max {msg.maxKmh} km/h</div>}
        {state === "slow" && <div className="l" style={{ fontSize: 14, opacity: 0.85 }}>{lang === "hi" ? "यह अधिकतम सीमा है, लक्ष्य नहीं" : "A maximum, not a target"}</div>}
      </div>
      {reply && (
        <div className="note deva" role="status" style={{ margin: "0 12px 8px", padding: 10, borderRadius: 10, background: night ? "#12203a" : "var(--ice)", color: night ? "#dbe6f7" : "var(--navy)", fontSize: 15 }}>
          🔊 {reply}
        </div>
      )}
      <div className="cab-voice">
        <button className="mic" onClick={listen} aria-pressed={listening}>{listening ? "…" : t.mic}</button>
        <button onClick={() => intent("ack")}>{t.ack}</button>
        <button onClick={() => intent("ahead")}>{t.ahead}</button>
        <button onClick={() => intent("report_stop")}>{t.stop}</button>
        <button onClick={() => intent("help")}>{t.help}</button>
      </div>
      <div className="cab-foot">
        <span>
          {lost ? "⚠ offline" : "● live"}
          {age != null && !lost ? ` · ${t.data} ${age < 1 ? "<1" : age} min ${t.old}` : ""}
          {cab?.simulatedFleet ? " · 🎭 simulated fleet" : ""}
        </span>
        <span className="deva">{t.advisory}</span>
      </div>
    </div>
  );
}
