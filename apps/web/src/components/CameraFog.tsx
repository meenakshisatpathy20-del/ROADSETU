import { useEffect, useRef, useState } from "react";
import { estimateVisibility, syntheticFogFrame, type VisibilityEstimate } from "@roadsetu/brain";

const W = 160, H = 120;

/**
 * The phone camera as a fog sensor. Computer vision on the phone (dark-channel haze + flat-road
 * distance, see packages/brain/src/visibility.ts): no upload, no network, no extra hardware.
 * Five frames over about three seconds; the median of the confident ones is sent as one
 * medium-trust report, which a second sender must confirm.
 */
export function CameraFog({ lang, kind, onResult, onClose }: { lang: "hi" | "en"; kind: string; onResult: (visM: number) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<string>(lang === "hi" ? "कैमरा खुल रहा है…" : "Opening the camera…");
  const [est, setEst] = useState<VisibilityEstimate | null>(null);
  const [noCam, setNoCam] = useState(false);
  const hi = lang === "hi";
  // Truck and bus cabs sit higher: the distance of each image row depends on it.
  const camH = kind === "truck" || kind === "bus" ? 2.2 : kind === "two_wheeler" ? 1.1 : 1.3;

  useEffect(() => {
    let s: MediaStream | null = null;
    (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 640 } }, audio: false });
        setStream(s);
        if (video.current) {
          video.current.srcObject = s;
          await video.current.play();
        }
        setStatus(hi ? "फ़ोन सीधा रखें, लाइन क्षितिज पर" : "Hold the phone level, the line on the horizon");
      } catch {
        setNoCam(true);
        setStatus(hi ? "कैमरा नहीं मिला" : "No camera available");
      }
    })();
    return () => s?.getTracks().forEach((t) => t.stop());
  }, [hi]);

  function finish(list: VisibilityEstimate[]) {
    const good = list.filter((e) => e.visM != null && e.confidence >= 0.5).map((e) => e.visM!).sort((a, b) => a - b);
    if (good.length < 3) {
      setEst({ visM: null, confidence: 0, note: list.find((e) => e.note)?.note ?? null });
      setStatus(hi ? "साफ़ नहीं पढ़ पाया: बोलकर बताएँ" : "Could not read it clearly: answer by voice");
      return;
    }
    const visM = good[Math.floor(good.length / 2)];
    setEst({ visM, confidence: 1, note: null });
    setStatus(hi ? `कैमरा: लगभग ${visM} m दिख रहा है` : `Camera: about ${visM} m visibility`);
  }

  async function measure() {
    const v = video.current, c = canvas.current;
    if (!v || !c) return;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const list: VisibilityEstimate[] = [];
    setStatus(hi ? "नाप रहा है…" : "Measuring…");
    for (let i = 0; i < 5; i++) {
      ctx.drawImage(v, 0, 0, W, H);
      list.push(estimateVisibility(ctx.getImageData(0, 0, W, H).data, W, H, { cameraHeightM: camH }));
      await new Promise((r) => setTimeout(r, 600));
    }
    finish(list);
  }

  /** For a laptop with no rear camera: a generated foggy road of known visibility, clearly labelled. */
  function sample(vis: number) {
    const c = canvas.current;
    if (!c) return;
    const frame = syntheticFogFrame(W, H, vis, { cameraHeightM: camH });
    c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(frame), W, H), 0, 0);
    const list = [0, 1, 2, 3, 4].map((k) => estimateVisibility(syntheticFogFrame(W, H, vis, { cameraHeightM: camH, seed: 7 + k }), W, H, { cameraHeightM: camH }));
    finish(list);
  }

  return (
    <div className="cam-fog" role="dialog" aria-label={hi ? "कैमरे से दृश्यता" : "Visibility from the camera"}>
      <div className="cam-view">
        <video ref={video} playsInline muted style={{ display: stream ? "block" : "none" }} />
        <canvas ref={canvas} width={W} height={H} style={{ display: stream ? "none" : "block" }} />
        <span className="cam-horizon" aria-hidden="true" />
      </div>
      <b className="deva">{status}</b>
      {est?.visM != null ? (
        <div className="chips">
          <button className="btn small" onClick={() => onResult(est.visM!)}>{hi ? `भेजें: ${est.visM} m` : `Send: ${est.visM} m`}</button>
          <button className="btn small ghost" onClick={onClose}>{hi ? "रद्द करें" : "Cancel"}</button>
        </div>
      ) : (
        <div className="chips">
          {stream && <button className="btn small" onClick={measure}>📷 {hi ? "नापें" : "Measure"}</button>}
          {noCam && (
            <>
              <button className="btn small ghost" onClick={() => sample(60)}>{hi ? "डेमो: 60 m धुंध की तस्वीर" : "Demo: generated 60 m fog frame"}</button>
              <button className="btn small ghost" onClick={() => sample(180)}>{hi ? "डेमो: 180 m" : "Demo: 180 m"}</button>
            </>
          )}
          <button className="btn small ghost" onClick={onClose}>{hi ? "बंद करें" : "Close"}</button>
        </div>
      )}
      <span className="note deva">
        {hi
          ? "तस्वीर फ़ोन से बाहर नहीं जाती। यह एक अनुमान है: दूसरी गाड़ी की पुष्टि के बाद ही पीछे बताया जाता है।"
          : "The image never leaves the phone. It is an estimate: vehicles behind are told only once a second sender agrees."}
      </span>
    </div>
  );
}
