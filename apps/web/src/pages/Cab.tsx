import { useEffect, useRef, useState } from "react";
import { KIND_LABEL, liveSocket, post, worldFromUrl, type CabMessage, type CabState, type VehicleKind, dirName } from "../api";
import type { Corridor } from "@roadsetu/brain";
import { deadReckon, haversineM, isVisibilityReport, nudgeDue, nudgePhrase, visibilityFromWords, zoneInWindow, zoneMessage, type SpeedSample } from "@roadsetu/brain";
import { useTick, useWorld } from "../hooks";
import { CameraFog } from "../components/CameraFog";
import { Logo } from "../components/Header";
import { CabScreen } from "../components/CabScreen";

type Lang = "hi" | "en";
const LOST_AFTER_MS = 20_000; // 4 missed heartbeats

const T = {
  hi: {
    who: "आप क्या चला रहे हैं?",
    lang: "भाषा",
    start: "सफ़र शुरू करें",
    mount: "फ़ोन को होल्डर में लगाएँ। चलते समय स्क्रीन न छुएँ, बोलकर पूछें।",
    demo: "डेमो ड्राइव (सिम्युलेटेड): गाड़ी घटना से कुछ km पहले से चलेगी, असली समय से 4 गुना तेज़।",
    demoBtn: "डेमो ड्राइव",
    gpsBtn: "असली ड्राइव (GPS)",
    gps: "असली ड्राइव: आपके फ़ोन का GPS आपकी km और दिशा बताता है (OpenStreetMap की असली सड़क रेखा पर)। लोकेशन की अनुमति दें।",
    lost: "सिग्नल नहीं मिल रहा",
    lostLine: "जो दिखे उसी हिसाब से चलें · धुंध में धीरे चलें",
    ack: "ठीक है",
    ahead: "आगे क्या है?",
    stop: "गाड़ी रुकी है",
    help: "मदद",
    mic: "🎤 बोलें",
    listening: "🎤 सुन रहा है…",
    notHeard: "Sunai nahin diya. Neeche ka button dabaiye.",
    notHeardLine: "सुनाई नहीं दिया · नीचे का बटन दबाएँ",
    install: "📲 होम स्क्रीन पर जोड़ें",
    askVis: "कितनी दूर तक दिख रहा है?",
    askVisSay: "Kitni door tak dikh raha hai? Boliye: pachaas, sau, ya do sau.",
    askVisHint: "बोलें: “पचास”, “सौ”, “दो सौ” · या साथी बटन दबाएँ",
    visGiven: "बार दृश्यता बताई",
    data: "डेटा",
    old: "पुराना",
    advisory: "सलाह मात्र · सड़क के संकेत और पुलिस के निर्देश सबसे ऊपर",
    route: "निकलने से पहले: अभी रास्ता कैसा है",
    co: "सहयात्री के लिए बटन",
    camera: "कैमरे से धुंध नापें",
    end: "सफ़र खत्म",
    report: "सफ़र रिपोर्ट",
    useful: "क्या इस सफ़र में RoadSetu काम आया?",
    yes: "👍 हाँ",
    no: "👎 नहीं",
    whatWrong: "क्या गड़बड़ हुई?",
    issues: { too_many: "बहुत ज़्यादा चेतावनी", wrong_place: "गलत जगह बताया", could_not_hear: "सुनाई नहीं दिया", too_late: "देर से बताया" },
    thanks: "धन्यवाद! आपका जवाब पायलट की असली रिपोर्ट में गिना जाएगा।",
    warnings: "चेतावनियाँ मिलीं",
    within: "समय सलाह की गति के अंदर",
    nudges: "बार गति याद दिलाई",
    again: "नया सफ़र",
  },
  en: {
    who: "What are you driving?",
    lang: "Language",
    start: "Start trip",
    mount: "Put the phone in a holder. Don't touch the screen while moving: ask by voice.",
    demo: "Demo drive (simulated): your vehicle starts a few km before the incident and moves at 4× real time.",
    demoBtn: "Demo drive",
    gpsBtn: "Real drive (GPS)",
    gps: "Real drive: your phone's GPS gives your km and carriageway, on the real road line (OpenStreetMap; Amazon Location when deployed on AWS). Allow location access.",
    lost: "Lost the RoadSetu signal",
    lostLine: "Drive by what you can see · slow down in fog",
    ack: "Theek hai (OK)",
    ahead: "What's ahead?",
    stop: "Vehicle stopped",
    help: "Help",
    mic: "🎤 Speak",
    listening: "🎤 Listening…",
    notHeard: "I didn't catch that. Please tap a button below.",
    notHeardLine: "Didn't catch that · tap a button below",
    install: "📲 Add to home screen",
    askVis: "How far can you see?",
    askVisSay: "How far can you see? Say fifty, a hundred, or two hundred.",
    askVisHint: "Say “fifty”, “a hundred”, “two hundred” · or a co-passenger taps",
    visGiven: "visibility reports given",
    data: "Data",
    old: "old",
    advisory: "Advisory only · road signs and police instructions come first",
    route: "Before you leave: the road right now",
    co: "Buttons for a co-passenger",
    camera: "Measure fog with the camera",
    end: "End trip",
    report: "Trip report",
    useful: "Was RoadSetu useful on this trip?",
    yes: "👍 Yes",
    no: "👎 No",
    whatWrong: "What went wrong?",
    issues: { too_many: "Too many alerts", wrong_place: "Wrong place", could_not_hear: "Couldn't hear it", too_late: "Came too late" },
    thanks: "Thank you! Your answer counts in the pilot's real-use report.",
    warnings: "warnings received",
    within: "of the time within the advised max",
    nudges: "speed reminders",
    again: "New trip",
  },
};

/** Fixed voice intents, matched from what the driver says (Hindi, Hinglish or English). Never free text. */
export function matchIntent(text: string): "ack" | "ahead" | "report_stop" | "confirm_crash" | "help" | "visibility" | null {
  const t = text.toLowerCase();
  if (isVisibilityReport(t)) return "visibility";
  if (/accident|एक्सीडेंट|दुर्घटना|haan|हाँ|हां/.test(t)) return "confirm_crash";
  if (/madad|मदद|help|bachao|बचाओ/.test(t)) return "help";
  if (/ruk|रुक|stop|khada|खड़ा|band/.test(t)) return "report_stop";
  if (/aage|आगे|ahead|kya hai|क्या है/.test(t)) return "ahead";
  if (/theek|ठीक|ok|okay|samajh|समझ|haan ji/.test(t)) return "ack";
  return null;
}

/** What the server's AWS layer offers (Polly voice, GPS road line, Bedrock), from /api/aws. */
let aws: { polly: boolean; location: boolean; bedrock: boolean; gps?: boolean } = { polly: false, location: false, bedrock: false };
fetch("/api/aws")
  .then((r) => r.json())
  .then((a) => (aws = a))
  .catch(() => {});

/**
 * Speak a fixed sentence. With AWS: Amazon Polly's neural Hindi voice (many cheap Android phones
 * have no good Hindi voice of their own). Without it, or if it fails: the phone's own voice.
 */
const player = typeof Audio !== "undefined" ? new Audio() : null;
function speak(text: string, lang: Lang, interrupt = true) {
  if (!text) return;
  if (aws.polly && player) {
    if (!interrupt && !player.paused && !player.ended) {
      player.addEventListener("ended", () => speak(text, lang, true), { once: true });
      return;
    }
    let fellBack = false;
    const fallback = () => {
      if (fellBack) return;
      fellBack = true;
      speakLocal(text, lang, interrupt);
    };
    player.onerror = fallback;
    player.src = `/api/tts?lang=${lang}&text=${encodeURIComponent(text)}`;
    player.play().catch(fallback);
    return;
  }
  speakLocal(text, lang, interrupt);
}

function speakLocal(text: string, lang: Lang, interrupt = true) {
  if (!text || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "hi" ? "hi-IN" : "en-IN";
  const voice = speechSynthesis.getVoices().find((v) => v.lang === u.lang) ?? speechSynthesis.getVoices().find((v) => v.lang.startsWith(lang));
  if (voice) u.voice = voice;
  u.rate = 0.95;
  if (interrupt) speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/**
 * Earcons: a distinct tone pattern before each spoken instruction, as cockpit alerts do, so the
 * driver knows how serious it is before the words arrive, without looking at the screen.
 */
let audioCtx: AudioContext | null = null;
function earcon(kind: "danger" | "caution" | "info") {
  try {
    audioCtx ??= new AudioContext();
    const pattern = kind === "danger" ? [880, 660, 880, 660] : kind === "caution" ? [660, 880] : [740];
    pattern.forEach((f, i) => {
      const o = audioCtx!.createOscillator();
      const g = audioCtx!.createGain();
      o.frequency.value = f;
      o.type = "sine";
      const t0 = audioCtx!.currentTime + i * 0.16;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
      o.connect(g).connect(audioCtx!.destination);
      o.start(t0);
      o.stop(t0 + 0.15);
    });
  } catch {
    /* no audio: speech still works */
  }
}

function announce(kind: "danger" | "caution" | "info", text: string, lang: Lang, interrupt = true) {
  earcon(kind);
  setTimeout(() => speak(text, lang, interrupt), kind === "danger" ? 700 : 400);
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
  const [showCo, setShowCo] = useState(false);
  const [audioOnly, setAudioOnly] = useState(false);
  const [mode, setMode] = useState<"demo" | "gps">("demo");
  const [gpsNote, setGpsNote] = useState("");
  /** Off the road in GPS mode: the last signal is not about where you are, so it is not shown. */
  const [offRoad, setOffRoad] = useState(false);
  const gpsWatch = useRef<number | null>(null);
  const motion = useRef<{ t: number; speedKmh: number; accelG?: number }[]>([]);
  /** Live GPS speed (still known in a dead zone) and when the last cab state arrived. */
  const gpsSpeed = useRef<number | null>(null);
  const cabAt = useRef(0);
  const [ended, setEnded] = useState<null | { warnings: number; withinPct: number | null; minutes: number; nudges: number; vis: number; mode: "demo" | "gps"; kind: VehicleKind }>(null);
  /** After the trip: null = not asked yet, "no" = waiting for what went wrong, "sent" = done. */
  const [fb, setFb] = useState<null | "no" | "sent">(null);
  async function sendFeedback(useful: boolean, issue: string | null = null) {
    if (!ended) return;
    setFb("sent");
    try { await post("/api/feedback", { world, mode: ended.mode, kind: ended.kind, useful, issue, warnings: ended.warnings, withinPct: ended.withinPct, minutes: ended.minutes }); } catch { /* best effort */ }
  }
  const trip = useRef({ warnings: 0, tracked: 0, within: 0, started: 0, lastSec: 0, nudges: 0, vis: 0 });
  const { state: road } = useWorld(world);
  useTick(1000);
  const t = T[lang];

  async function start() {
    setErr("");
    earcon("info"); // unlocks audio on mobile browsers (needs a tap)
    speak(lang === "hi" ? "RoadSetu shuru. Surakshit safar." : "RoadSetu started. Safe journey.", lang);
    try {
      const r = await post<{ vehicleId: string; state: CabState }>("/api/cab/join", { world, kind, lang, mode, hurry: new URLSearchParams(location.search).has("hurry") });
      setVehicleId(r.vehicleId);
      if (mode === "gps") startGps(r.vehicleId);
      setEnded(null);
      trip.current = { warnings: 0, tracked: 0, within: 0, started: Date.now(), lastSec: 0, nudges: 0, vis: 0 };
      setCab(r.state);
      setLastBeat(Date.now());
      await keepAwake();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  /**
   * Real drive: the phone's GPS (and its accelerometer, for the auto-flare) go to the server,
   * which finds the km and carriageway on the real road line (OpenStreetMap, or Amazon Location when deployed).
   */
  function startGps(id: string) {
    if (!("geolocation" in navigator)) {
      setGpsNote(lang === "hi" ? "इस फ़ोन में GPS नहीं मिला।" : "No GPS on this device.");
      return;
    }
    let speedNow = 0;
    const onMotion = (ev: DeviceMotionEvent) => {
      const a = ev.acceleration;
      if (!a || a.x == null) return;
      const g = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) / 9.81;
      const last = motion.current[motion.current.length - 1];
      if (!last || g > (last.accelG ?? 0) || Date.now() - last.t > 250) motion.current.push({ t: Date.now(), speedKmh: speedNow, accelG: Math.round(g * 100) / 100 });
      if (motion.current.length > 40) motion.current.splice(0, motion.current.length - 40);
    };
    try {
      (DeviceMotionEvent as any).requestPermission?.().catch(() => {});
    } catch {
      /* not iOS */
    }
    window.addEventListener("devicemotion", onMotion);
    let lastSent = 0;
    let lastFix: { t: number; lat: number; lon: number } | null = null;
    gpsWatch.current = navigator.geolocation.watchPosition(
      async (p) => {
        // Some phones give no speed: work it out from the last fix (ignoring jitter under 5 m).
        if (p.coords.speed != null) speedNow = Math.max(0, p.coords.speed * 3.6);
        else if (lastFix) {
          const dt = (p.timestamp - lastFix.t) / 1000;
          const d = haversineM([lastFix.lon, lastFix.lat], [p.coords.longitude, p.coords.latitude]);
          if (dt >= 1) speedNow = d < 5 ? 0 : Math.min(200, (d / dt) * 3.6);
        }
        lastFix = { t: p.timestamp, lat: p.coords.latitude, lon: p.coords.longitude };
        gpsSpeed.current = speedNow;
        motion.current.push({ t: Date.now(), speedKmh: Math.round(speedNow) });
        if (Date.now() - lastSent < 1500) return;
        lastSent = Date.now();
        try {
          const r = await post<{ onRoad: boolean; inPilot?: boolean; state?: CabState; offsetM?: number | null }>("/api/cab/gps", {
            world,
            vehicleId: id,
            kind,
            lat: p.coords.latitude,
            lon: p.coords.longitude,
            speedKmh: Math.round(speedNow),
            heading: p.coords.heading ?? undefined,
            samples: motion.current.slice(-20),
          });
          const roadName = road?.corridor.shortName ?? road?.corridor.name ?? "";
          const span = road ? `km ${road.corridor.kmStart}–${road.corridor.kmEnd}` : "";
          setOffRoad(!r.onRoad);
          if (!r.onRoad) setGpsNote(lang === "hi" ? `आप ${roadName} पर नहीं हैं। सड़क पर आते ही संकेत शुरू होंगे।` : `You are not on ${roadName}. Signals start once you are on it.`);
          else if (!r.inPilot) setGpsNote(lang === "hi" ? `पायलट हिस्सा ${span} है। अभी आपके लिए डेटा नहीं।` : `The pilot stretch is ${span}. No data for your km yet.`);
          else setGpsNote("");
          if (r.state) {
            cabAt.current = Date.now();
            setCab(r.state);
            setLastBeat(Date.now());
          }
        } catch (e) {
          setGpsNote((e as Error).message);
        }
      },
      (e) => setGpsNote(lang === "hi" ? `GPS चालू करें (${e.message})` : `Turn on location (${e.message})`),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 },
    );
  }

  useEffect(
    () => () => {
      if (gpsWatch.current != null) navigator.geolocation.clearWatch(gpsWatch.current);
    },
    [],
  );

  useEffect(() => {
    if (!vehicleId) return;
    return liveSocket({ world, role: "cab", vehicleId }, (m) => { if (m.type === "cab" && m.state) { cabAt.current = Date.now(); setCab(m.state); } }, setLastBeat);
  }, [vehicleId, world]);

  const lost = vehicleId != null && Date.now() - lastBeat > LOST_AFTER_MS;
  const offline = lost && cab ? offlineView(cab, road?.corridor ?? savedCorridor(world), gpsSpeed.current, cabAt.current, lang) : null;
  const msg: CabMessage | null = offRoad
    ? { state: "nodata", title: lang === "hi" ? "इस सड़क पर नहीं" : "Not on this road", line: gpsNote, big: null, maxKmh: null, spoken: "" }
    : lost
      ? offline?.msg ?? { state: "nodata", title: t.lost, line: t.lostLine, big: null, maxKmh: null, spoken: "" }
      : cab?.message ?? null;

  // Keep the road's fixed zones for dead zones and reloads without network.
  useEffect(() => {
    if (road?.corridor) try { localStorage.setItem(`roadsetu:corridor:${world}`, JSON.stringify(road.corridor)); } catch { /* storage full or blocked */ }
  }, [road?.corridor, world]);

  // Losing the signal is said once, plainly: silence must never sound like "all clear".
  const lostSpoken = useRef(false);
  useEffect(() => {
    if (!lost) { lostSpoken.current = false; return; }
    if (lostSpoken.current || !vehicleId) return;
    lostSpoken.current = true;
    announce("caution", lang === "hi" ? "RoadSetu ka signal nahin mil raha. Live chetavani band hai. Dhyaan se chalein." : "RoadSetu signal lost. Live warnings are off. Drive carefully.", lang, false);
  });

  // Speak each new instruction once (fixed templates from the server; never generated text).
  useEffect(() => {
    if (!msg) return;
    const key = `${msg.state}|${msg.title}|${msg.big}|${msg.maxKmh}`;
    if (key === spokenKey.current) return;
    spokenKey.current = key;
    if (msg.state !== "clear" && msg.state !== "nodata") trip.current.warnings++;
    if (msg.spoken) announce(msg.state === "danger" || msg.state === "hold" ? "danger" : msg.state === "slow" || msg.state === "tail" ? "caution" : "info", msg.spoken, lang);
  });

  // Distant signal: spoken again at each new kilometre as the driver closes in.
  const ahead = lost ? null : cab?.ahead ?? null;
  const aheadKey = useRef("");
  useEffect(() => {
    const key = ahead ? `${ahead.state}|${Math.ceil(ahead.distanceM / 1000)}` : "";
    if (key === aheadKey.current) return;
    aheadKey.current = key;
    if (ahead) {
      trip.current.warnings++;
      announce("caution", ahead.spoken, lang, false);
    }
  });

  // Control-room notices (approved by a person) are spoken once.
  const noticeKey = useRef("");
  useEffect(() => {
    const n = lost ? "" : cab?.notice ?? "";
    if (n === noticeKey.current) return;
    noticeKey.current = n;
    if (n) announce("info", n.replace(/^[^:]+: /, ""), lang, false);
  });

  // Stopped in fog: the next danger is the vehicle behind. Spoken once per stop, with the danger tone.
  const stopSpoken = useRef(false);
  useEffect(() => {
    const s = lost ? null : cab?.stopped ?? null;
    if (!s) { stopSpoken.current = false; return; }
    if (stopSpoken.current) return;
    stopSpoken.current = true;
    announce("danger", s.speak, lang);
  });

  // Over-speed nudge: above the advised max for 4 s → one short sentence, at most every 30 s.
  const speedHist = useRef<SpeedSample[]>([]);
  const lastNudge = useRef<number | null>(null);
  const [nudging, setNudging] = useState(false);
  useEffect(() => {
    if (!cab || lost || ended || cab.stopped) { speedHist.current = []; return; }
    const max = msg && (msg.state === "slow" || msg.state === "danger" || msg.state === "clear") && msg.maxKmh ? msg.maxKmh : cab.limit?.kmh;
    if (!max) return;
    const now = Date.now();
    const h = speedHist.current;
    if (h.length && now - h[h.length - 1].t < 900) return; // one sample a second is enough
    h.push({ t: now, kmh: cab.speedKmh, maxKmh: max });
    while (h.length && h[0].t < now - 10_000) h.shift();
    const due = nudgeDue(h, lastNudge.current, now);
    if (!due) return;
    lastNudge.current = now;
    trip.current.nudges++;
    setNudging(true);
    setTimeout(() => setNudging(false), 4000);
    announce("caution", nudgePhrase(due.maxKmh, lang), lang, false);
  });

  // Pilot-report style: on a grey block in fog the server asks this driver, rarely, how far they
  // can see. The question is spoken, the phone listens for one word, and big buttons serve a co-passenger.
  const [asking, setAsking] = useState(false);
  const askOpen = !!cab?.askVisibility && !lost && !ended && !cab?.stopped && !offRoad;
  useEffect(() => {
    if (!askOpen) { setAsking(false); return; }
    if (asking) return;
    setAsking(true);
    announce("info", t.askVisSay, lang, false);
    const id = setTimeout(() => listen(true), 4200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askOpen]);

  // Trip report: each second, is the driver at or under the advised max (5 km/h tolerance)?
  useEffect(() => {
    if (!cab || lost || ended) return;
    const max = msg && (msg.state === "slow" || msg.state === "danger") && msg.maxKmh ? msg.maxKmh : cab.limit?.kmh;
    if (!max || cab.speedKmh < 3) return;
    const sec = Math.floor(Date.now() / 1000);
    if (sec === trip.current.lastSec) return; // count each second once, however often we re-render
    trip.current.lastSec = sec;
    trip.current.tracked++;
    if (cab.speedKmh <= max + 5) trip.current.within++;
  });

  function endTrip() {
    const t0 = trip.current;
    setFb(null);
    setEnded({ mode, kind, warnings: t0.warnings, nudges: t0.nudges, vis: t0.vis, withinPct: t0.tracked ? Math.round((100 * t0.within) / t0.tracked) : null, minutes: Math.max(1, Math.round((Date.now() - t0.started) / 60000)) });
    setVehicleId(null);
    window.speechSynthesis?.cancel();
    player?.pause();
    if (gpsWatch.current != null) navigator.geolocation.clearWatch(gpsWatch.current);
    gpsWatch.current = null;
    setGpsNote("");
    setOffRoad(false);
  }

  async function intent(name: string, extra: Record<string, unknown> = {}) {
    if (!vehicleId) return;
    try {
      const r = await post<{ reply: string }>("/api/voice", { world, vehicleId, intent: name, lang, ...extra });
      if (name === "visibility") trip.current.vis++;
      setReply(r.reply);
      speak(r.reply, lang);
    } catch (e) {
      setReply((e as Error).message);
    }
  }

  /** A visibility answer, spoken or tapped: one medium-trust reading at this phone's position. */
  function answerVisibility(visM: number, camera = false) {
    setAsking(false);
    setCam(false);
    intent("visibility", camera ? { visM, camera: true } : { visM });
  }
  const [cam, setCam] = useState(false);

  /** The screen must stay on while driving; the browser drops the lock whenever the page is hidden. */
  const wake = useRef<any>(null);
  async function keepAwake() {
    try {
      if (!wake.current || wake.current.released) wake.current = await (navigator as any).wakeLock?.request("screen");
    } catch {
      /* wake lock not available (old browser, battery saver): audio still works */
    }
  }
  useEffect(() => {
    if (!vehicleId) { wake.current?.release?.(); wake.current = null; return; }
    const back = () => { if (document.visibilityState === "visible") keepAwake(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [vehicleId]);

  /** Install as an app (Android Chrome offers this once the page qualifies). */
  const [installEvt, setInstallEvt] = useState<any>(null);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setInstallEvt(e); };
    window.addEventListener("beforeinstallprompt", on);
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, []);

  function listen(answerMode = false) {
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
    let heard = false;
    // Road noise often beats the microphone: say so once, out loud, and point to the big buttons.
    const notHeard = () => {
      announce("info", t.notHeard, lang, false);
      setReply(t.notHeardLine);
    };
    rec.onresult = (e: any) => {
      heard = true;
      const texts: string[] = Array.from(e.results[0]).map((a: any) => a.transcript);
      const vis = texts.map((x) => (answerMode || isVisibilityReport(x) ? visibilityFromWords(x) : null)).find((x) => x != null);
      if (vis != null) return answerVisibility(vis);
      if (answerMode) return notHeard();
      const hit = texts.map(matchIntent).find(Boolean);
      if (hit) intent(hit);
      else if (aws.bedrock)
        post<{ intent: string | null }>("/api/voice/understand", { world, text: texts[0] })
          .then((r) => (r.intent ? intent(r.intent) : setReply(lang === "hi" ? `समझ नहीं आया: “${texts[0]}”. कहें: “आगे क्या है?”` : `Didn't catch that: “${texts[0]}”. Say “what's ahead?”`)))
          .catch(() => setReply(texts[0]));
      else setReply(lang === "hi" ? `समझ नहीं आया: “${texts[0]}”. कहें: “आगे क्या है?”` : `Didn't catch that: “${texts[0]}”. Say “what's ahead?”`);
    };
    rec.onend = () => {
      setListening(false);
      if (!heard && answerMode) notHeard();
    };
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
              <button
                key={k}
                className={kind === k ? "on" : ""}
                onClick={() => setKind(k)}
                aria-pressed={kind === k}
                disabled={k === "tractor" && road?.corridor.layout === "divided"}
                title={k === "tractor" && road?.corridor.layout === "divided" ? "Tractors are not allowed on expressways" : undefined}
              >
                <span style={{ fontSize: 30 }}>{KIND_LABEL[k].icon}</span>
                {KIND_LABEL[k][lang]}
              </button>
            ))}
          </div>
        </div>
        {road?.corridor.layout === "divided" && (
          <p className="note" style={{ marginTop: -8 }}>
            🚜 {lang === "hi" ? "एक्सप्रेसवे पर ट्रैक्टर की अनुमति नहीं।" : "Tractors are not allowed on expressways."}{" "}
            <a href="/?road=rural">{lang === "hi" ? "गाँव की सड़क आज़माएँ →" : "Try the rural road →"}</a>
          </p>
        )}
        <p className="note" style={{ margin: 0 }}>{road?.corridor.name}</p>
        {ended && (
          <div className="card" style={{ padding: 14 }}>
            <b style={{ color: "var(--navy)" }}>{t.report}</b>
            <div style={{ display: "flex", gap: 18, marginTop: 8, flexWrap: "wrap" }}>
              <span><b style={{ fontSize: 26 }}>{ended.warnings}</b> {t.warnings}</span>
              {ended.withinPct != null && <span><b style={{ fontSize: 26 }}>{ended.withinPct}%</b> {t.within}</span>}
              <span><b style={{ fontSize: 26 }}>{ended.nudges}</b> {t.nudges}</span>
              {ended.vis > 0 && <span><b style={{ fontSize: 26 }}>{ended.vis}</b> {t.visGiven}</span>}
              <span><b style={{ fontSize: 26 }}>{ended.minutes}</b> min</span>
            </div>
            <div className="trip-fb" aria-live="polite">
              {fb === null && (
                <>
                  <p>{t.useful}</p>
                  <div className="chips">
                    <button className="btn small" onClick={() => sendFeedback(true)}>{t.yes}</button>
                    <button className="btn small ghost" onClick={() => setFb("no")}>{t.no}</button>
                  </div>
                </>
              )}
              {fb === "no" && (
                <>
                  <p>{t.whatWrong}</p>
                  <div className="chips">
                    {(Object.keys(t.issues) as (keyof typeof t.issues)[]).map((k) => (
                      <button key={k} className="btn small ghost" onClick={() => sendFeedback(false, k)}>{t.issues[k]}</button>
                    ))}
                  </div>
                </>
              )}
              {fb === "sent" && <p>✓ {t.thanks}</p>}
            </div>
          </div>
        )}
        {road && <RouteCheck road={road} lang={lang} t={t} />}
        <p className="note">{t.mount}</p>
        {aws.gps && (
          <div className="chips" role="radiogroup" aria-label="Drive mode">
            <button className={`btn small ${mode === "demo" ? "" : "ghost"}`} aria-pressed={mode === "demo"} onClick={() => setMode("demo")}>🎭 {t.demoBtn}</button>
            <button className={`btn small ${mode === "gps" ? "" : "ghost"}`} aria-pressed={mode === "gps"} onClick={() => setMode("gps")}>📍 {t.gpsBtn}</button>
          </div>
        )}
        {mode === "demo" ? (
          <p className="note" style={{ background: "#f3edff", color: "var(--hold)", padding: 10, borderRadius: 10 }}>🎭 {t.demo}</p>
        ) : (
          <p className="note" style={{ background: "var(--ice)", color: "var(--navy)", padding: 10, borderRadius: 10 }}>📍 {t.gps}</p>
        )}
        <button className="btn" style={{ fontSize: 20, padding: 18 }} onClick={start}>
          {ended ? t.again : t.start} →
        </button>
        {installEvt && (
          <button className="btn ghost small" onClick={async () => { installEvt.prompt(); await installEvt.userChoice.catch(() => null); setInstallEvt(null); }}>
            {t.install}
          </button>
        )}
        {err && <p style={{ color: "var(--stop)" }}>{err}</p>}
        <p className="note">{t.advisory}</p>
      </div>
    );

  // Moving: speak, don't touch (MV Act: hands-free only). Extra buttons are for a co-passenger.
  const moving = (cab?.speedKmh ?? 0) > 10;
  const age = cab?.dataAgeMs != null ? Math.round(cab.dataAgeMs / 60000) : null;
  const state = msg?.state ?? "nodata";
  return (
    <div className={`cab ${night ? "night" : ""}`}>
      {audioOnly && (
        <button className="audio-only" onClick={() => setAudioOnly(false)} aria-label="Show the screen">
          <span className={`edge ${state}`} />
          <span>🔊 {lang === "hi" ? "सिर्फ़ आवाज़ · RoadSetu बोलकर बताएगा" : "Audio only · RoadSetu will speak"}</span>
          <small>{lang === "hi" ? "स्क्रीन देखने के लिए छुएँ" : "Tap to show the screen"}</small>
        </button>
      )}
      <div className="cab-bar">
        <span>
          RoadSetu · {KIND_LABEL[cab?.kind ?? kind].icon} {cab && !offRoad ? `km ${cab.km.toFixed(1)} → ${dirName(road?.corridor, cab.dir)}` : ""}
        </span>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {cab && <span aria-label="speed">{cab.speedKmh} km/h</span>}
          <button onClick={() => setAudioOnly(true)} aria-label="Audio only" style={{ background: "none", border: 0, fontSize: 18 }}>
            🔊
          </button>
          <button onClick={endTrip} style={{ background: "none", border: "1px solid currentColor", borderRadius: 8, padding: "2px 8px", color: "inherit", fontSize: 12, fontWeight: 700 }}>
            {t.end}
          </button>
          <button onClick={() => setNight(!night)} aria-label="Toggle night mode" style={{ background: "none", border: 0, fontSize: 18 }}>
            {night ? "☀️" : "🌙"}
          </button>
        </span>
      </div>
      {gpsNote && !offRoad && (
        <div className="ahead-banner nodata" role="status" style={{ animation: "none", background: "#5b6575" }}>
          📍 <span className="deva">{gpsNote}</span>
        </div>
      )}
      <CabScreen msg={msg} cab={cab} lang={lang} lost={lost} nudging={nudging} offlineNote={offline?.note ?? null} signals={offRoad ? [] : road?.snapshot.signals ?? []} />
      {asking && (
        <div className="ask-vis" role="dialog" aria-label={t.askVis} data-asking="visibility">
          <b className="deva">👁 {t.askVis}</b>
          <div className="ask-vis-opts">
            {[
              [30, "< 50 m"],
              [75, "50–100 m"],
              [150, "100–200 m"],
              [250, "200 m +"],
            ].map(([v, label]) => (
              <button key={label} onClick={() => answerVisibility(v as number)}>{label}</button>
            ))}
          </div>
          <button className="cam-btn deva" onClick={() => setCam(true)}>📷 {t.camera}</button>
          <span className="note deva">{t.askVisHint}</span>
        </div>
      )}
      {cam && <CameraFog lang={lang} kind={kind} onResult={(v) => answerVisibility(v, true)} onClose={() => setCam(false)} />}
      {reply && (
        <div className="note deva" role="status" style={{ margin: "0 12px 8px", padding: 10, borderRadius: 10, background: night ? "#12203a" : "var(--ice)", color: night ? "#dbe6f7" : "var(--navy)", fontSize: 15 }}>
          🔊 {reply}
        </div>
      )}
      <div className="cab-voice">
        <button className="mic" onClick={() => listen()} aria-pressed={listening}>{listening ? t.listening : t.mic}</button>
        <button onClick={() => intent("ack")}>{t.ack}</button>
        {moving && !showCo ? (
          <button onClick={() => setShowCo(true)} style={{ flexBasis: "100%", fontWeight: 600, fontSize: 13 }}>
            {t.co} ▾
          </button>
        ) : (
          <>
            <button onClick={() => intent("ahead")}>{t.ahead}</button>
            <button onClick={() => intent("report_stop")}>{t.stop}</button>
            <button onClick={() => intent("help")}>{t.help}</button>
            <button onClick={() => setCam(true)}>📷 {t.camera}</button>
          </>
        )}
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

/** Pre-trip check: what each carriageway looks like right now, in one line each. */
function RouteCheck({ road, lang, t }: { road: import("../api").WorldState; lang: Lang; t: (typeof T)["hi"] }) {
  const line = (dir: "up" | "down") => {
    const sig = road.snapshot.signals.filter((s) => s.dir === dir);
    const red = sig.filter((s) => s.state === "danger");
    const hold = sig.filter((s) => s.state === "hold");
    const slow = sig.filter((s) => s.state === "slow");
    const span = (xs: typeof sig) => `km ${Math.min(...xs.map((x) => x.kmStart))}–${Math.max(...xs.map((x) => x.kmEnd))}`;
    const parts: string[] = [];
    if (red.length) parts.push(lang === "hi" ? `🔴 खतरा ${span(red)}` : `🔴 danger ${span(red)}`);
    if (hold.length) parts.push(lang === "hi" ? `🟣 बहुत कम दृश्यता ${span(hold)}` : `🟣 very low visibility ${span(hold)}`);
    if (slow.length) parts.push(lang === "hi" ? `🟡 ${slow.length} km धीमे` : `🟡 ${slow.length} km slow`);
    if (!parts.length) parts.push(sig.some((s) => s.state === "clear") ? (lang === "hi" ? "🟢 सामान्य" : "🟢 normal") : lang === "hi" ? "⚪ ताज़ा जानकारी नहीं" : "⚪ no fresh data");
    return parts.join(" · ");
  };
  return (
    <div className="card" style={{ padding: 14 }}>
      <b className="deva" style={{ color: "var(--navy)" }}>{t.route}</b>
      <div className="note deva" style={{ marginTop: 6, fontSize: 14, color: "var(--ink)" }}>
        <div>→ {dirName(road.corridor, "up")}: {line("up")}</div>
        <div>← {dirName(road.corridor, "down")}: {line("down")}</div>
      </div>
    </div>
  );
}

function savedCorridor(world: string): Corridor | null {
  try {
    const raw = localStorage.getItem(`roadsetu:corridor:${world}`);
    return raw ? (JSON.parse(raw) as Corridor) : null;
  } catch {
    return null;
  }
}

/**
 * In a dead zone: the live signals are gone, but the road is not. From the last known km and the
 * speed (live from GPS, or the last one known), keep the fixed village, school and bend limits,
 * and keep a danger that was reported before the signal dropped, with its age. Never a stale green.
 */
function offlineView(cab: CabState, corridor: Corridor | null, gpsKmh: number | null, at: number, lang: Lang): { msg: CabMessage | null; note: string } {
  const hi = lang === "hi";
  const minutes = Math.max(1, Math.round((Date.now() - at) / 60000));
  const elapsedS = (Date.now() - at) / 1000;
  const r = deadReckon({ km: cab.km, dir: cab.dir, lastKmh: cab.speedKmh, gpsKmh, elapsedS });
  const travelledM = r ? Math.abs(r.km - cab.km) * 1000 : 0;
  const notes: string[] = [hi ? `सिग्नल नहीं · ${minutes} मिनट` : `No signal · ${minutes} min`];
  if (r) {
    const pos = `km ${r.km.toFixed(1)} ± ${r.errM >= 1000 ? `${(r.errM / 1000).toFixed(1)} km` : `${Math.round(r.errM / 50) * 50} m`}`;
    notes.push(r.unsure ? (hi ? `जगह पक्की नहीं (${pos}) · बोर्ड देखकर चलें` : `Position uncertain (${pos}) · go by the road signs`) : hi ? `अनुमान: ${pos}` : `Estimated ${pos}`);
  }
  if (cab.ahead && cab.ahead.distanceM - travelledM > 0)
    notes.push(hi ? `पिछली ख़बर: लगभग ${Math.round((cab.ahead.distanceM - travelledM) / 100) / 10} km आगे खतरा` : `Last known: danger about ${Math.round((cab.ahead.distanceM - travelledM) / 100) / 10} km ahead`);
  const note = notes.join(" · ");
  const was = cab.message;
  // A red or hold from before the dropout stays until we know better.
  if (was.state === "danger" || was.state === "hold") return { msg: { ...was, line: `${was.line} · ${hi ? "पिछली ख़बर" : "last known"}`, spoken: "" }, note };
  if (!r || !corridor) return { msg: null, note };
  // Any zone inside the error window counts, so the warning comes early, never late.
  const z = zoneInWindow(corridor, r, cab.dir, cab.kind, Date.now());
  if (!z) return { msg: null, note };
  const m = zoneMessage(z.zone, z.kmh, z.distanceM, lang);
  const line = r.unsure ? `${z.zone.name} · ${hi ? "आसपास हो सकता है" : "may be near"}` : m.line;
  return { msg: { ...m, line: `${line} · ${hi ? "सहेजा नक्शा" : "saved map"}` }, note };
}
