import type { CabMessage, CabState } from "../api";
import { SignalIcon } from "./SignalIcon";

/** The driver's signal area: distant warning, control-room notice, and the one big signal. */
export function CabScreen({ msg, cab, lang, lost, nudging = false, offlineNote = null }: { msg: CabMessage | null; cab: CabState | null; lang: "hi" | "en"; lost: boolean; nudging?: boolean; offlineNote?: string | null }) {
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
            max {msg.maxKmh} km/h{cab?.limit.label ? ` · ${lang === "hi" ? "धुंध के मौसम की सीमा" : cab.limit.label}` : ""}
          </div>
        )}
        {state === "slow" && <div className="l" style={{ fontSize: 14, opacity: 0.85 }}>{lang === "hi" ? "यह अधिकतम सीमा है, लक्ष्य नहीं" : "A maximum, not a target"}</div>}
      </div>
    </>
  );
}
