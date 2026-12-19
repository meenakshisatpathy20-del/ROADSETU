import type { BlockSignal, CabMessage, CabState } from "../api";
import { SignalIcon } from "./SignalIcon";
import { L, type Lang } from "@roadsetu/brain";

/** The driver's signal area: distant warning, control-room notice, and the one big signal. */
export function CabScreen({ msg, cab, lang, lost, nudging = false, offlineNote = null, signals = [] }: { msg: CabMessage | null; cab: CabState | null; lang: Lang; lost: boolean; nudging?: boolean; offlineNote?: string | null; signals?: BlockSignal[] }) {
  const state = msg?.state ?? "nodata";
  const ahead = lost ? null : cab?.ahead ?? null;
  const notice = lost ? null : cab?.notice ?? null;
  const stopped = lost ? null : cab?.stopped ?? null;
  if (stopped)
    return (
      <div className="cab-sig stop-advice" role="alert" aria-live="assertive" data-state="stopped">
        <div className="t deva">{stopped.title}</div>
        <ol className="deva">
          {stopped.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
        <a className="call-112" href="tel:112">📞 112</a>
        {msg?.state === "danger" && <div className="l deva" style={{ opacity: 0.85 }}>{msg.title}</div>}
      </div>
    );
  return (
    <>
      {ahead && (
        <div className={`ahead-banner ${ahead.state}`} role="alert">
          <span aria-hidden="true">⚠</span> <span className="deva">{ahead.text}</span>
        </div>
      )}
      {offlineNote && (
        <div className="ahead-banner nodata" role="status" style={{ animation: "none", background: "#5b6575" }}>
          <span aria-hidden="true">📵</span> <span className="deva">{offlineNote}</span>
        </div>
      )}
      {notice && (
        <div className="ahead-banner hold" role="alert" style={{ animation: "none" }}>
          <span aria-hidden="true">📣</span> <span className="deva">{notice}</span>
        </div>
      )}
      <div className={`cab-sig ${state}${nudging ? " nudging" : ""}`} role="status" aria-live="assertive" data-state={state} data-nudging={nudging || undefined}>
        <SignalIcon state={state} maxKmh={msg?.maxKmh} />
        <div className="t deva">{msg?.title}</div>
        {msg?.big && <div className="b">{msg.big}</div>}
        <div className="l deva">{msg?.line}</div>
        {state === "clear" && msg?.maxKmh && (
          <div className="l">
            max {msg.maxKmh} km/h{cab?.limit.label ? ` · ${L(lang, { hi: "धुंध के मौसम की सीमा", en: cab.limit.label, pa: "ਧੁੰਦ ਦੇ ਮੌਸਮ ਦੀ ਸੀਮਾ", bn: "কুয়াশার মরসুমের সীমা" })}` : ""}
          </div>
        )}
        {state === "slow" && <div className="l" style={{ fontSize: 14, opacity: 0.85 }}>{L(lang, { hi: "यह अधिकतम सीमा है, लक्ष्य नहीं", en: "A maximum, not a target", pa: "ਇਹ ਵੱਧ ਤੋਂ ਵੱਧ ਸੀਮਾ ਹੈ, ਟੀਚਾ ਨਹੀਂ", bn: "এটি সর্বোচ্চ সীমা, লক্ষ্য নয়" })}</div>}
      </div>
      {cab && !lost && <SignalsAhead signals={signals} cab={cab} lang={lang} />}
    </>
  );
}

const LAMP_SAY: Record<string, Record<Lang, string>> = {
  clear: { hi: "साफ़", en: "clear", pa: "ਸਾਫ਼", bn: "পরিষ্কার" },
  slow: { hi: "धीरे", en: "slow", pa: "ਹੌਲੀ", bn: "ধীরে" },
  danger: { hi: "खतरा", en: "danger", pa: "ਖ਼ਤਰਾ", bn: "বিপদ" },
  hold: { hi: "रुकें", en: "hold", pa: "ਰੁਕੋ", bn: "থামুন" },
  nodata: { hi: "पता नहीं", en: "no data", pa: "ਪਤਾ ਨਹੀਂ", bn: "জানা নেই" },
};

/**
 * The next four block signals in the direction of travel, drawn like railway signal posts: the driver
 * sees what is coming kilometres before the road shows it.
 */
function SignalsAhead({ signals, cab, lang }: { signals: BlockSignal[]; cab: CabState; lang: Lang }) {
  const mine = signals.filter((s) => s.dir === cab.dir).sort((a, b) => (cab.dir === "up" ? a.kmStart - b.kmStart : b.kmStart - a.kmStart));
  const i = mine.findIndex((s) => cab.km >= Math.min(s.kmStart, s.kmEnd) && cab.km < Math.max(s.kmStart, s.kmEnd));
  if (i < 0) return null;
  const next = mine.slice(i, i + 4);
  return (
    <div className="sig-ahead" aria-label={L(lang, { hi: "आगे के सिग्नल", en: "Signals ahead", pa: "ਅੱਗੇ ਦੇ ਸਿਗਨਲ", bn: "সামনের সংকেত" })}>
      <span className="sig-ahead-k deva">{L(lang, { hi: "आगे के सिग्नल", en: "Signals ahead", pa: "ਅੱਗੇ ਦੇ ਸਿਗਨਲ", bn: "সামনের সংকেত" })}</span>
      <div className="sig-posts">
        {next.map((s, j) => {
          const v = s.maxKmh?.[cab.kind];
          return (
            <div key={s.blockId} className={`sig-post ${s.state}`}>
              <span className="lamp" aria-hidden="true" />
              <b>{v ?? (s.state === "hold" ? "—" : "")}</b>
              <span className="deva">{j === 0 ? (L(lang, { hi: "अभी", en: "now", pa: "ਹੁਣ", bn: "এখন" })) : `+${j} km`} · {LAMP_SAY[s.state][lang]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
