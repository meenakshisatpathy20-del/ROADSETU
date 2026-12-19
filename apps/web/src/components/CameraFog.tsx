import { useEffect, useRef, useState } from "react";
import { estimateVisibility, L, syntheticFogFrame, type Lang, type VisibilityEstimate } from "@roadsetu/brain";

const W = 160, H = 120;

/**
 * The phone camera as a fog sensor. Computer vision on the phone (dark-channel haze + flat-road
 * distance, see packages/brain/src/visibility.ts): no upload, no network, no extra hardware.
 * Five frames over about three seconds; the median of the confident ones is sent as one
 * medium-trust report, which a second sender must confirm.
 */
export function CameraFog({ lang, kind, onResult, onClose }: { lang: Lang; kind: string; onResult: (visM: number) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<string>(L(lang, { hi: "कैमरा खुल रहा है…", en: "Opening the camera…", pa: "ਕੈਮਰਾ ਖੁੱਲ੍ਹ ਰਿਹਾ ਹੈ…", bn: "ক্যামেরা খুলছে…" }));
  const [est, setEst] = useState<VisibilityEstimate | null>(null);
  const [noCam, setNoCam] = useState(false);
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
        setStatus(L(lang, { hi: "फ़ोन सीधा रखें, लाइन क्षितिज पर", en: "Hold the phone level, the line on the horizon", pa: "ਫ਼ੋਨ ਸਿੱਧਾ ਰੱਖੋ, ਲਾਈਨ ਦਿਸਹੱਦੇ 'ਤੇ", bn: "ফোন সোজা রাখুন, রেখাটি দিগন্তে" }));
      } catch {
        setNoCam(true);
        setStatus(L(lang, { hi: "कैमरा नहीं मिला", en: "No camera available", pa: "ਕੈਮਰਾ ਨਹੀਂ ਮਿਲਿਆ", bn: "ক্যামেরা পাওয়া যায়নি" }));
      }
    })();
    return () => s?.getTracks().forEach((t) => t.stop());
  }, [lang]);

  function finish(list: VisibilityEstimate[]) {
    const good = list.filter((e) => e.visM != null && e.confidence >= 0.5).map((e) => e.visM!).sort((a, b) => a - b);
    if (good.length < 3) {
      setEst({ visM: null, confidence: 0, note: list.find((e) => e.note)?.note ?? null });
      setStatus(L(lang, { hi: "साफ़ नहीं पढ़ पाया: बोलकर बताएँ", en: "Could not read it clearly: answer by voice", pa: "ਸਾਫ਼ ਨਹੀਂ ਪੜ੍ਹ ਸਕਿਆ: ਬੋਲ ਕੇ ਦੱਸੋ", bn: "পরিষ্কার পড়া গেল না: বলে জানান" }));
      return;
    }
    const visM = good[Math.floor(good.length / 2)];
    setEst({ visM, confidence: 1, note: null });
    setStatus(L(lang, { hi: `कैमरा: लगभग ${visM} m दिख रहा है`, en: `Camera: about ${visM} m visibility`, pa: `ਕੈਮਰਾ: ਲਗਭਗ ${visM} m ਦਿਸ ਰਿਹਾ ਹੈ`, bn: `ক্যামেরা: প্রায় ${visM} m দেখা যাচ্ছে` }));
  }

  async function measure() {
    const v = video.current, c = canvas.current;
    if (!v || !c) return;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const list: VisibilityEstimate[] = [];
    setStatus(L(lang, { hi: "नाप रहा है…", en: "Measuring…", pa: "ਮਾਪ ਰਿਹਾ ਹੈ…", bn: "মাপা হচ্ছে…" }));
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
    <div className="cam-fog" role="dialog" aria-label={L(lang, { hi: "कैमरे से दृश्यता", en: "Visibility from the camera", pa: "ਕੈਮਰੇ ਨਾਲ ਦਿੱਖ", bn: "ক্যামেরা দিয়ে দৃশ্যমানতা" })}>
      <div className="cam-view">
        <video ref={video} playsInline muted style={{ display: stream ? "block" : "none" }} />
        <canvas ref={canvas} width={W} height={H} style={{ display: stream ? "none" : "block" }} />
        <span className="cam-horizon" aria-hidden="true" />
      </div>
      <b className="deva">{status}</b>
      {est?.visM != null ? (
        <div className="chips">
          <button className="btn small" onClick={() => onResult(est.visM!)}>{L(lang, { hi: `भेजें: ${est.visM} m`, en: `Send: ${est.visM} m`, pa: `ਭੇਜੋ: ${est.visM} m`, bn: `পাঠান: ${est.visM} m` })}</button>
          <button className="btn small ghost" onClick={onClose}>{L(lang, { hi: "रद्द करें", en: "Cancel", pa: "ਰੱਦ ਕਰੋ", bn: "বাতিল" })}</button>
        </div>
      ) : (
        <div className="chips">
          {stream && <button className="btn small" onClick={measure}>📷 {L(lang, { hi: "नापें", en: "Measure", pa: "ਮਾਪੋ", bn: "মাপুন" })}</button>}
          {noCam && (
            <>
              <button className="btn small ghost" onClick={() => sample(60)}>{L(lang, { hi: "डेमो: 60 m धुंध की तस्वीर", en: "Demo: generated 60 m fog frame", pa: "ਡੈਮੋ: 60 m ਧੁੰਦ ਦੀ ਤਸਵੀਰ", bn: "ডেমো: 60 m কুয়াশার ছবি" })}</button>
              <button className="btn small ghost" onClick={() => sample(180)}>{L(lang, { hi: "डेमो: 180 m", en: "Demo: 180 m", pa: "ਡੈਮੋ: 180 m", bn: "ডেমো: 180 m" })}</button>
            </>
          )}
          <button className="btn small ghost" onClick={onClose}>{L(lang, { hi: "बंद करें", en: "Close", pa: "ਬੰਦ ਕਰੋ", bn: "বন্ধ করুন" })}</button>
        </div>
      )}
      <span className="note deva">
        {L(lang, {
          hi: "तस्वीर फ़ोन से बाहर नहीं जाती। यह एक अनुमान है: दूसरी गाड़ी की पुष्टि के बाद ही पीछे बताया जाता है।",
          en: "The image never leaves the phone. It is an estimate: vehicles behind are told only once a second sender agrees.",
          pa: "ਤਸਵੀਰ ਫ਼ੋਨ ਤੋਂ ਬਾਹਰ ਨਹੀਂ ਜਾਂਦੀ। ਇਹ ਇੱਕ ਅੰਦਾਜ਼ਾ ਹੈ: ਦੂਜੀ ਗੱਡੀ ਦੀ ਪੁਸ਼ਟੀ ਤੋਂ ਬਾਅਦ ਹੀ ਪਿੱਛੇ ਦੱਸਿਆ ਜਾਂਦਾ ਹੈ।",
          bn: "ছবি ফোনের বাইরে যায় না। এটি একটি অনুমান: আরেকটি গাড়ি নিশ্চিত করলে তবেই পিছনে জানানো হয়।",
        })}
      </span>
    </div>
  );
}
