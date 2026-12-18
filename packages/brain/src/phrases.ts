import { distanceAheadM } from "./corridor.js";
import type { BlockSignal, SpeedZone, VehicleKind } from "./types.js";
import type { TailLightAlert } from "./vehicles.js";

export type Lang = "hi" | "en";

export interface CabMessage {
  state: BlockSignal["state"] | "tail";
  /** Large word on the cab screen. */
  title: string;
  /** One short line under it. */
  line: string;
  /** Big number: a distance ("600 m") or a speed limit ("40"). */
  big: string | null;
  /** Speed limit for the round sign, if any. */
  maxKmh: number | null;
  /** What is spoken. Fixed templates only: never generated text. */
  spoken: string;
}

const HINDI_NUM: Record<number, string> = {
  20: "bees",
  25: "pachchees",
  30: "tees",
  40: "chaalis",
  50: "pachaas",
  60: "saath",
  70: "sattar",
  80: "assi",
  90: "nabbe",
  100: "sau",
};

function hiNumber(n: number): string {
  return HINDI_NUM[n] ?? String(n);
}

function hiMetres(m: number): string {
  const r = roundDist(m);
  if (r >= 1000) return `${(r / 1000).toFixed(1).replace(".0", "")} kilometre`;
  const hundreds: Record<number, string> = { 100: "sau", 200: "do sau", 300: "teen sau", 400: "chaar sau", 500: "paanch sau", 600: "chhah sau", 700: "saat sau", 800: "aath sau", 900: "nau sau" };
  return `${hundreds[r] ?? r} metre`;
}

/** Distances are rounded to 100 m and never rounded up (a driver should never think it's farther). */
export function roundDist(m: number): number {
  const x = Math.round(m); // remove floating-point noise first (1799.9999 → 1800)
  if (x < 100) return 50;
  return Math.floor(x / 100) * 100;
}

const KIND_HI: Record<VehicleKind, string> = { car: "gaadi", truck: "truck", bus: "bus", two_wheeler: "do-pahiya", tractor: "tractor" };
const KIND_EN: Record<VehicleKind, string> = { car: "car", truck: "truck", bus: "bus", two_wheeler: "two-wheeler", tractor: "tractor" };

/** The message for one vehicle in one block. `myKm` is where the vehicle is now. */
export function cabMessage(sig: BlockSignal, kind: VehicleKind, myKm: number, lang: Lang): CabMessage {
  const max = sig.maxKmh?.[kind] ?? null;
  const hi = lang === "hi";
  switch (sig.state) {
    case "danger": {
      const d = sig.hazardKm == null ? null : Math.max(0, distanceAheadM(sig.dir, myKm, sig.hazardKm));
      const dist = d == null ? null : roundDist(d);
      return {
        state: "danger",
        title: hi ? "खतरा आगे" : "Danger ahead",
        line: hi ? `वाहन रुका है · ${max ?? 20} तक धीमे` : `Vehicle stopped · slow to ${max ?? 20}`,
        big: dist == null ? null : `${dist} m`,
        maxKmh: max,
        spoken: hi
          ? `Khatra aage. Vaahan ruka hai${d == null ? "" : `, ${hiMetres(d)}`}. Speed ${hiNumber(max ?? 20)} tak kam karein.`
          : `Danger ahead. A vehicle has stopped${dist == null ? "" : `, ${dist} metres ahead`}. Slow down to ${max ?? 20}.`,
      };
    }
    case "hold":
      return {
        state: "hold",
        title: hi ? "बहुत कम दृश्यता" : "Very low visibility",
        line: hi ? "हैज़र्ड लाइट जलाएँ · कॉन्वॉय का पालन करें" : "Hazard lights on · follow the convoy",
        big: null,
        maxKmh: null,
        spoken: hi
          ? "Dekhne ki doori pachaas metre se kam hai. Hazard light jalaayein, beech sadak par na rukein, convoy ke saath chalein."
          : "Visibility is under fifty metres. Hazard lights on. Do not stop in the carriageway. Follow the convoy.",
      };
    case "slow":
      return {
        state: "slow",
        title: hi ? "धीरे" : "Slow",
        line: sig.visM != null ? (hi ? `दृश्यता लगभग ${sig.visM} m` : `Visibility about ${sig.visM} m`) : hi ? "आगे धीमा यातायात" : "Traffic slowing ahead",
        big: null,
        maxKmh: max,
        spoken: hi
          ? `Dheere chalein. ${max ? `${hiNumber(max)} se zyada nahin.` : ""}`
          : `Slow down. ${max ? `Not more than ${max}.` : ""}`,
      };
    case "nodata":
      return {
        state: "nodata",
        title: hi ? "ताज़ा जानकारी नहीं" : "No fresh data",
        line: hi ? "जो दिखे उसी हिसाब से चलें · धीरे चलें" : "Drive by what you can see · go slow",
        big: null,
        maxKmh: null,
        spoken: hi ? "Taaza jaankari nahin hai. Dhyaan se chalein." : "No fresh information. Drive carefully.",
      };
    default:
      return {
        state: "clear",
        title: hi ? "साफ़" : "Clear",
        line: hi ? "आगे सामान्य यातायात" : "Normal traffic ahead",
        big: null,
        maxKmh: max,
        spoken: "",
      };
  }
}

const ZONE_WORD: Record<SpeedZone["kind"], { hi: string; hiSpoken: string; en: string }> = {
  village: { hi: "गाँव", hiSpoken: "gaon", en: "Village" },
  market: { hi: "बाज़ार", hiSpoken: "bazaar", en: "Market" },
  school: { hi: "स्कूल", hiSpoken: "school", en: "School" },
  curve: { hi: "तीखा मोड़", hiSpoken: "tez mod", en: "Sharp bend" },
};

/**
 * A village, school, market or bend set by the road authority. Spoken once, 500 m before it:
 * the moment a rural driver must come down from highway speed.
 */
export function zoneMessage(z: SpeedZone, kmh: number, distanceM: number, lang: Lang): CabMessage {
  const w = ZONE_WORD[z.kind];
  const hi = lang === "hi";
  const where = distanceM > 0 ? (hi ? `${roundDist(distanceM)} m आगे` : `in ${roundDist(distanceM)} m`) : hi ? "आप इसमें हैं" : "you are in it";
  const people = z.kind === "curve" ? "" : hi ? " Log aur jaanwar sadak par ho sakte hain." : " People and animals may be on the road.";
  return {
    state: "slow",
    title: hi ? w.hi : w.en,
    line: `${z.name} · ${where}`,
    big: null,
    maxKmh: kmh,
    spoken: hi
      ? `Aage ${w.hiSpoken}, ${z.name}. Speed ${hiNumber(kmh)} tak rakhein.${people}`
      : `${w.en} ahead, ${z.name}. Keep to ${kmh}.${people}`,
  };
}

export function tailLightMessage(a: TailLightAlert, lang: Lang): CabMessage {
  const d = roundDist(a.distanceM);
  const hi = lang === "hi";
  return {
    state: "tail",
    title: hi ? "धीमा वाहन" : "Slow vehicle",
    line: hi ? `आगे ${KIND_HI[a.otherKind]} · इसी तरफ़` : `${KIND_EN[a.otherKind]} ahead · same side`,
    big: `${d} m`,
    maxKmh: null,
    spoken: hi ? `Dheema vaahan, ${hiMetres(a.distanceM)} aage.` : `Slow ${KIND_EN[a.otherKind]}, ${d} metres ahead.`,
  };
}

/** Upcoming danger or hold beyond the driver's own block (like a railway distant signal). */
export interface AheadNote {
  state: "danger" | "hold";
  distanceM: number;
  text: string;
  spoken: string;
}

/** Look this far ahead for a distant warning. */
export const DISTANT_SIGNAL_M = 5000;

export function aheadNote(state: "danger" | "hold", distanceM: number, lang: Lang): AheadNote {
  const d = roundDist(distanceM);
  const km = d >= 1000 ? `${(d / 1000).toFixed(1).replace(".0", "")} km` : `${d} m`;
  const hi = lang === "hi";
  if (state === "danger")
    return {
      state,
      distanceM: d,
      text: hi ? `आगे ${km} पर खतरा · वाहन रुका है` : `Danger ${km} ahead · vehicle stopped`,
      spoken: hi ? `Saavdhaan. ${hiMetres(distanceM)} aage vaahan ruka hai. Abhi se dheere ho jaayein.` : `Caution. A vehicle has stopped ${km} ahead. Start slowing down now.`,
    };
  return {
    state,
    distanceM: d,
    text: hi ? `आगे ${km} पर बहुत कम दृश्यता` : `Very low visibility ${km} ahead`,
    spoken: hi ? `Saavdhaan. ${hiMetres(distanceM)} aage dekhne ki doori bahut kam hai.` : `Caution. Very low visibility ${km} ahead.`,
  };
}

/**
 * After the vehicle has stopped in fog. In a pile-up the stopped queue is what the next vehicle
 * hits, and people die inside or standing behind their vehicles. Standard advice (MoRTH/NHAI fog
 * advisories, UK Highway Code rule 275, US FHWA): hazard lights on, get everyone out on the side
 * away from traffic, behind the crash barrier, never stand behind the vehicle or in the lane.
 */
export interface StopAdvice {
  title: string;
  steps: string[];
  /** What is spoken once, in one breath. */
  speak: string;
}

export function stopAdvice(kind: VehicleKind, lang: Lang): StopAdvice {
  const bus = kind === "bus";
  const two = kind === "two_wheeler";
  if (lang === "hi") {
    const out = bus
      ? "यात्रियों को बाएँ दरवाज़े से उतारें"
      : two
        ? "बाइक किनारे लगाएँ, सड़क से हटें"
        : "सब लोग बाएँ दरवाज़े से उतरें";
    const steps = ["हैज़र्ड लाइट जलाएँ", out, "रेलिंग के पीछे जाएँ, गाड़ी के पीछे खड़े न हों", "मदद: 112 · हाईवे: 1033"];
    return { title: "रुके हैं? पहले बाहर, सुरक्षित जगह", steps, speak: `रुके हैं तो ${steps[0]}। ${out}। रेलिंग के पीछे जाएँ। गाड़ी के पीछे खड़े न हों।` };
  }
  const out = bus ? "Get passengers out by the left door" : two ? "Move the bike to the edge, step off the road" : "Everyone out by the left door";
  const steps = ["Hazard lights on", out, "Go behind the crash barrier; never stand behind a vehicle", "Help: 112 · Highway: 1033"];
  return { title: "Stopped? Get out to safety first", steps, speak: `If you are stopped: ${steps[0]}. ${out}. Go behind the crash barrier. Do not stand behind the vehicle.` };
}

/** The over-speed nudge, spoken after a short caution tone. */
export function nudgePhrase(maxKmh: number, lang: Lang): string {
  return lang === "hi" ? `Speed zyada hai. Yahan ${hiNumber(maxKmh)} tak.` : `Too fast. ${maxKmh} here.`;
}
