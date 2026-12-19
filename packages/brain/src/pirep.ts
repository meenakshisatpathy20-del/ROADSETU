/**
 * Drivers as visibility sensors, as pilots give weather reports ("pilot reports") to air traffic
 * control. A phone cannot measure fog, but its driver can say in one word how far they can see.
 * Two drivers who agree count as one medium-trust visibility reading (as for stops); one driver
 * who cannot see is enough for a cautious, unconfirmed yellow; one driver saying it is clear is
 * never enough for green.
 */

/** Ask a driver at most once per this many km travelled... */
export const ASK_EVERY_KM = 5;
/** ...and at most once per this long. */
export const ASK_MIN_GAP_MS = 5 * 60_000;
/** The question stays open this long for an answer. */
export const ASK_OPEN_MS = 30_000;
/** One driver's visibility counts at most once per this long. */
export const VIS_REPORT_GAP_MS = 2 * 60_000;

const WORDS: [RegExp, number][] = [
  // Longer phrases first, so "do sau" is not read as "sau".
  [/(dhai|ढाई)\s*(sau|सौ)|250/, 250],
  [/(dedh|डेढ़|डेढ)\s*(sau|सौ)|150/, 150],
  [/(teen|तीन)\s*(sau|सौ)|300|three hundred/, 300],
  [/(do|दो)\s*(sau|सौ)|200|two hundred/, 200],
  [/\bsau\b|सौ|100|hundred/, 100],
  [/nabbe|नब्बे|\b90\b|ninety/, 90],
  [/assi|अस्सी|\b80\b|eighty/, 80],
  [/sattar|सत्तर|\b70\b|seventy/, 70],
  [/saath|साठ|\b60\b|sixty/, 60],
  [/pachaas|pachas|पचास|\b50\b|fifty/, 50],
  [/chaalis|chalis|चालीस|\b40\b|forty/, 40],
  [/\btees\b|तीस|\b30\b|thirty/, 30],
  [/\bbees\b|बीस|\b20\b|twenty/, 20],
  [/\bdas\b|दस|\b10\b|\bten\b/, 10],
];

/** The visibility in metres in a driver's short answer ("sau", "दो सौ मीटर", "kuch nahi dikh raha"), or null. */
export function visibilityFromWords(text: string): number | null {
  const t = text.toLowerCase().replace(/[.,!?।]/g, " ");
  // A number the driver says wins over "kuch nahi dikh raha": "kuch nahi dikh raha, bas chalis meter" is 40 m.
  for (const [re, m] of WORDS) if (re.test(t)) return m;
  const n = t.match(/\b(\d{1,4})\s*(m|meter|metre|मीटर)?\b/);
  if (n) {
    const v = Number(n[1]);
    if (v >= 5 && v <= 2000) return v;
  }
  if (NOTHING.test(t)) return 20;
  // "Saaf dikh raha" is clear; "saaf nahi dikh raha" (not clearly) is not.
  if (CLEAR.test(t) && !/nahi|nahin|नहीं|not|n't/.test(t)) return 300;
  return null;
}
const NOTHING = /(kuch|कुछ)\s*(bhi\s*)?(nahi|nahin|नहीं)|nothing|zero|शून्य/;
const CLEAR = /(saaf|साफ़|साफ)|clear|bahut door|बहुत दूर|sab dikh/;

/** True when a driver's words are a visibility report (a number of metres, or "can/can't see"). */
export function isVisibilityReport(text: string): boolean {
  const t = text.toLowerCase();
  return visibilityFromWords(t) != null && /dikh|दिख|meter|metre|मीटर|\bm\b|visib|see|nazar|नज़र/.test(t);
}

/**
 * Should the cab ask this driver how far they can see? Only in fog watch, only on a block with no
 * fresh visibility (grey), only while moving, and rarely: once per ASK_EVERY_KM and ASK_MIN_GAP_MS,
 * and never soon after the driver last answered.
 */
export function askVisibilityDue(o: {
  fogWatch: boolean;
  blockState: string | null;
  speedKmh: number;
  km: number;
  now: number;
  lastAsk: { km: number; at: number } | null;
  lastAnswerAt: number | null;
}): boolean {
  if (!o.fogWatch || o.speedKmh < 5) return false;
  if (o.blockState != null && o.blockState !== "nodata") return false;
  if (o.lastAnswerAt != null && o.now - o.lastAnswerAt < 2 * ASK_MIN_GAP_MS) return false;
  if (!o.lastAsk) return true;
  return o.now - o.lastAsk.at >= ASK_MIN_GAP_MS && Math.abs(o.km - o.lastAsk.km) >= ASK_EVERY_KM;
}
