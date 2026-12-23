// Fits each recorded scene to its voice beat and muxes the voiceover (and optional music).
//
//   node tools/demo-video/build-video.mjs <outDir>
//
// Reads outDir/frames.txt (screencast), scenes.json, beats.json, voiceover.m4a and, if present, music.wav.
// Each scene k becomes exactly (beat k+1 start − beat k start) seconds long, so every cut lands
// on the first word of its beat. A scene longer than its beat is played up to 1.6× and, if still
// too long, keeps its final part (where the result appears); a shorter one holds its last frame.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const D = path.resolve(process.argv[2] || 'demo-out');
const J = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const scenes = J('scenes.json'), beats = J('beats.json');
const ff = (...a) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });
const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const voice = path.join(D, 'voiceover.m4a');
const total = dur(voice);
const tmp = path.join(D, 'parts'); fs.mkdirSync(tmp, { recursive: true });

// One constant-frame-rate master from the timed screencast frames.
const raw = path.join(D, 'raw.mp4');
// compose.py's zoomed frames (framesz.txt) when present, else the plain screencast.
const list = fs.existsSync(path.join(D, 'framesz.txt')) ? 'framesz.txt' : 'frames.txt';
if (!fs.existsSync(raw)) ff('-f', 'concat', '-safe', '0', '-i', path.join(D, list), '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', raw);
// Where each recorded moment lands in the final video (for the cab's own voice lines).
const maps = [];
const parts = [];
scenes.forEach((s, i) => {
  const T0 = i ? beats[i].start : 0;
  const B = (i + 1 < beats.length ? beats[i + 1].start : total) - (i ? beats[i].start : 0);
  const out = path.join(tmp, `s${String(i + 1).padStart(2, '0')}.mp4`);
  let L = s.end - s.start, f = L / B, filter;
  if (f > 1.6 && s.keys?.length) {
    // Too long to play whole: keep a window around each key moment and jump-cut between them.
    let win = [];
    for (const k of s.keys) win.push([Math.max(s.start, k - 1.0), Math.min(s.end, k + 3.0)]);
    win.push([Math.max(s.start, s.end - 1.5), s.end]);
    win.sort((x, y) => x[0] - y[0]);
    const merged = [];
    for (const w of win) { const m = merged[merged.length - 1]; if (m && w[0] <= m[1] + 0.3) m[1] = Math.max(m[1], w[1]); else merged.push([...w]); }
    let kept = merged.reduce((t, w) => t + w[1] - w[0], 0);
    // still too long: shorten every window evenly (keep each window's middle-to-end, where results show)
    // A judge must be able to read each shot: no window under MINW of recording (≥ 2.5 s on screen
    // even at 1.6×). If it still does not fit, drop the shortest middle window rather than flash them all.
    const MINW = 4.0, sum = () => merged.reduce((t, w) => t + w[1] - w[0], 0);
    while (sum() / B > 1.6) {
      let moved = false;
      for (const w of merged) if (w[1] - w[0] > MINW) { w[0] = Math.min(w[1] - MINW, w[0] + 0.2); moved = true; }
      if (moved) continue;
      if (merged.length <= 2) break;
      const mid = merged.slice(1, -1).sort((x, y) => (x[1] - x[0]) - (y[1] - y[0]))[0];
      merged.splice(merged.indexOf(mid), 1);
    }
    kept = sum();
    f = Math.max(0.85, Math.min(1.6, kept / B));
    const sel = merged.map((w) => `between(t,${w[0].toFixed(3)},${w[1].toFixed(3)})`).join('+');
    filter = `select='${sel}',setpts=N/30/TB,setpts=PTS/${f.toFixed(4)}`;
    L = kept;
    const ff_ = f;
    maps[i] = (t) => { let acc = 0; for (const w of merged) { if (t < w[0]) return T0 + acc / ff_; if (t <= w[1]) return T0 + (acc + t - w[0]) / ff_; acc += w[1] - w[0]; } return T0 + acc / ff_; };
  } else {
    let a = s.start;
    if (f > 1.6) { a = s.end - 1.6 * B; L = 1.6 * B; f = 1.6; }
    if (f < 0.85) f = 0.85;
    filter = `trim=start=${a.toFixed(3)}:duration=${L.toFixed(3)},setpts=PTS-STARTPTS,setpts=PTS/${f.toFixed(4)}`;
    const a_ = a, f_ = f;
    maps[i] = (t) => T0 + Math.max(0, t - a_) / f_;
  }
  ff('-i', raw, '-vf', `${filter},scale=1920:1080:flags=lanczos,fps=30,tpad=stop_mode=clone:stop_duration=10,trim=duration=${B.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p`,
    '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', out);
  parts.push(out);
  console.log(`scene ${i + 1}: ${(s.end - s.start).toFixed(1)} s recorded, ${L.toFixed(1)} s kept → ${B.toFixed(2)} s (×${f.toFixed(2)})`);
});
fs.writeFileSync(path.join(tmp, 'list.txt'), parts.map((p) => `file '${p}'`).join('\n'));
const silent = path.join(tmp, 'video.mp4');
ff('-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c', 'copy', silent);

const music = path.join(D, 'music.wav');
const final = path.join(D, 'RoadSetu-demo.mp4');
// The cab's own Hindi voice (cabvoice.json: [{ "mark": "tractor", "wav": "tractor.wav" }]): the
// recording browser has no speech voices, so the same sentence is generated and laid in where the
// warning appears on screen; the narration dips under it.
const cab = fs.existsSync(path.join(D, 'cabvoice.json')) ? J('cabvoice.json') : [];
const cabAt = [];
for (const c of cab) {
  const i = scenes.findIndex((s) => s.marks?.[c.mark] != null);
  if (i < 0) continue;
  const end = i + 1 < beats.length ? beats[i + 1].start : total;
  const prev = cabAt[cabAt.length - 1];
  const wav = path.resolve(D, c.wav), len = dur(wav) / (c.tempo || 1.3);
  let at = maps[i](scenes[i].marks[c.mark]) + 0.25;
  if (prev) at = Math.max(at, prev.at + prev.len + 0.2); // never talk over the line before (the warning holds on screen)
  if (at + len > end - 0.1) { console.log(`cab voice "${c.mark}" skipped: no room before the next scene`); continue; }
  cabAt.push({ at, wav, len, tempo: c.tempo || 1.3 });
  console.log(`cab voice "${c.mark}" at ${at.toFixed(2)} s`);
}
const inputs = ['-i', silent, '-i', voice];
const hasMusic = fs.existsSync(music);
if (hasMusic) inputs.push('-i', music);
cabAt.forEach((c) => inputs.push('-i', c.wav));
const duck = cabAt.map((c) => `between(t,${(c.at - 0.1).toFixed(2)},${(c.at + c.len + 0.1).toFixed(2)})`).join('+') || '0';
let fc = `[1:a]volume='if(${duck},0.3,1)':eval=frame[nv];`;
const cabLabels = cabAt.map((c, k) => {
  const idx = (hasMusic ? 3 : 2) + k, ms = Math.round(c.at * 1000);
  fc += `[${idx}:a]aresample=48000,aformat=channel_layouts=mono,atempo=${c.tempo},highpass=f=250,lowpass=f=6000,volume=1.6,adelay=${ms}|${ms},apad[c${k}];`;
  return `[c${k}]`;
});
fc += `[nv]${cabLabels.join('')}amix=inputs=${1 + cabLabels.length}:duration=first:normalize=0[vc];`;
if (hasMusic) {
  fc += `[2:a]atrim=duration=${total.toFixed(2)},volume=0.18,afade=t=out:st=${(total - 3).toFixed(2)}:d=3[m];[vc]asplit[v][k];` +
    `[m][k]sidechaincompress=threshold=0.03:ratio=8:attack=15:release=350[md];[v][md]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]`;
} else fc += `[vc]alimiter=limit=0.95[a]`;
ff(...inputs, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', total.toFixed(3), '-movflags', '+faststart', final);
console.log('final', final, dur(final).toFixed(1), 's');
