// Records the live RoadSetu website as a 13-beat demo, in one continuous browser session.
// Real page, real clicks (real mouse), real server and AI replies. The script only adds a
// visible cursor, click ripples and a spotlight ring. compose.py then zooms onto each spotlight and
// draws the chapter card; build-video.mjs adds the progress bar.
//
//   node tools/demo-video/record-demo.mjs [outDir] [beats.json]
//
// Capture: Chromium's own screencast of the live tab (DevTools protocol), 1280x720 CSS pixels
// at device scale 1.5, i.e. true 1920x1080 frames. (Playwright's recordVideo records CSS pixels,
// so it would give either a 1280x720 picture in a grey frame or unreadably small text at 1920.)
// Output: outDir/frames/*.jpg + frames.txt (timed list) and outDir/scenes.json (when each scene
// started and ended in the recording). build-video.mjs then fits each scene to its voice beat.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com';
const OUT = path.resolve(process.argv[2] || 'demo-out');
const BEATS = JSON.parse(fs.readFileSync(process.argv[3] || path.join(OUT, 'beats.json'), 'utf8'));
// 1280x720 CSS pixels rendered at 1.5x = a sharp 1920x1080 frame with text large enough to read.
const VIEW = { width: 1280, height: 720 }, SCALE = 1.5;
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SCENES = [
  ['16 Dec 2025 · Yamuna Expressway fog pile-up', 'Real incident, rebuilt · live replay'],
  ['70% over-speeding · the safe speed changes every km', 'RoadSetu physics engine · Three.js 3D'],
  ['Setu Cab: a live speed for every vehicle', 'Per-vehicle stopping distance'],
  ['Unlit tractor found from the braking ripple', 'Braking-ripple inference · Hindi voice · OpenStreetMap road'],
  ['Camera fog meter, and it refuses at night', 'Computer vision in the browser · Koschmieder\'s law'],
  ['Setu Control: live road, no roadside cameras', 'Node.js on Azure · WebSocket · 20-min evidence expiry'],
  ['No smartphone? Text SAFE', 'SMS gateway · reply under 160 characters'],
  ['Fog forecast 3 hours ahead', 'Machine learning on live airport weather (METAR)'],
  ['4 AI agents can only lower a speed', 'Azure OpenAI GPT-4.1-mini · code guard checks every number'],
  ['A person approves every public alert', 'OASIS CAP 1.2 · India\'s SACHET format'],
  ['Hotspots: IRC fix, cost, speed-gun minutes', 'Speed log from phones · IRC standards'],
  ['Measured: 32/34 vs 19/34 · 0 unsafe', 'Each case run 3 times on Azure OpenAI'],
  ['RoadSetu · Team SYNTAXERROR25', 'IIT Madras CoERS Road Safety Challenge 2027 · Theme 1'],
];

// Drawn above the live page: cursor that follows the real mouse, ripple on each click,
// chapter pill bottom-left, thin progress bar on top. pointer-events:none on all of it.
const OVERLAY = () => {
  const mount = () => {
    if (document.getElementById('demo-pill') || !document.body) return;
    const css = document.createElement('style');
    css.textContent = `
#demo-bar{position:fixed;left:0;top:0;height:3px;width:0;background:#f59e0b;z-index:999999;transition:width .6s ease;pointer-events:none}
#demo-pill{position:fixed;left:16px;bottom:16px;z-index:999999;max-width:620px;pointer-events:none;padding:10px 16px 11px;border-radius:14px;
  background:rgba(10,16,34,.82);backdrop-filter:blur(8px);color:#fff;font:700 17px/1.25 system-ui,'Noto Sans',sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);
  border:1px solid rgba(255,255,255,.12);transition:opacity .3s;opacity:0}
#demo-pill b{color:#f59e0b;margin-right:8px}#demo-pill small{display:block;font:600 12.5px/1.3 system-ui;color:#cbd5e1;margin-top:3px;letter-spacing:.02em}
#demo-pill small:before{content:'TECH ';color:#f59e0b;font-weight:800}
#demo-cur{position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;z-index:1000000;pointer-events:none;
  background:rgba(255,255,255,.95);border:3px solid #f59e0b;box-shadow:0 0 14px rgba(245,158,11,.8),0 2px 6px rgba(0,0,0,.4)}
.demo-rip{position:fixed;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:3px solid #f59e0b;z-index:999999;pointer-events:none;animation:demo-rip .65s ease-out forwards}
@keyframes demo-rip{to{transform:scale(4);opacity:0}}
.demo-spot{outline:3px solid #f59e0b!important;outline-offset:4px;box-shadow:0 0 32px rgba(245,158,11,.35)!important;border-radius:12px;transition:outline-color .3s}
.reveal{opacity:1!important;transform:none!important}
.cab{padding-bottom:72px;box-sizing:border-box}
#demo-pill,#demo-bar{display:none!important}`; // compose.py draws the chapter card after zooming
    document.head.appendChild(css);
    for (const id of ['demo-bar', 'demo-pill', 'demo-cur']) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); }
    const s = JSON.parse(sessionStorage.getItem('demo') || 'null');
    const c = document.getElementById('demo-cur');
    const p = JSON.parse(sessionStorage.getItem('demo-cur') || '[640,400]'); c.style.left = p[0] + 'px'; c.style.top = p[1] + 'px';
    if (s) window.__demoPill(s);
  };
  window.__demoPill = (s) => {
    sessionStorage.setItem('demo', JSON.stringify(s));
    const p = document.getElementById('demo-pill'); if (!p) return;
    p.innerHTML = `<b>${String(s.n).padStart(2, '0')} / 13</b>${s.title}<small>${s.tech}</small>`; p.style.opacity = 1;
    document.getElementById('demo-bar').style.width = (s.n / 13) * 100 + '%';
  };
  addEventListener('mousemove', (e) => { const c = document.getElementById('demo-cur'); if (c) { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; } sessionStorage.setItem('demo-cur', JSON.stringify([e.clientX, e.clientY])); }, true);
  addEventListener('mousedown', (e) => { const r = document.createElement('div'); r.className = 'demo-rip'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700); }, true);
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount); else mount();
  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: false });
};

let page, t0, mouse = { x: 640, y: 400 };
const scenes = [];
const now = () => (Date.now() - t0) / 1000;

async function scene(n) {
  if (scenes.length) scenes[scenes.length - 1].end = now();
  scenes.push({ n, start: now(), marks: {} });
  const [title, tech] = SCENES[n - 1];
  await page.evaluate((s) => window.__demoPill?.(s), { n, title, tech });
  console.log(`scene ${n} at ${now().toFixed(1)} s`);
}
const mark = (k) => (scenes[scenes.length - 1].marks[k] = now());
// Key moments: the editor keeps a short window around each and jump-cuts between them.
const key = () => (scenes[scenes.length - 1].keys ||= []).push(now());
// Zoom plan for compose.py: where each highlighted element sits (CSS px) and when the next action starts.
const spots = [], acts = [];
// Step captions: who is doing what, drawn large at the top by compose.py.
const captions = []; const say = (text) => captions.push({ t: now(), text });
// From a navigating click until the new page has its content: compose.py shows the loaded page instead.
const covers = []; let navAt = 0; const nav = () => (navAt = now()); const ready = () => covers.push([navAt, now() + 0.1]);

async function center(loc) {
  await loc.waitFor({ state: 'visible', timeout: 20000 });
  acts.push(now()); // a scroll ends any zoom
  await loc.evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  // Wait until smooth scrolling has finished: the element must stop moving before we aim at it.
  let prev = null;
  for (let i = 0; i < 40; i++) {
    await sleep(120);
    const b = await loc.boundingBox();
    if (b && prev && Math.abs(b.y - prev.y) < 0.5 && Math.abs(b.x - prev.x) < 0.5) break;
    prev = b;
  }
  await sleep(150);
}
// A real mouse click: glide there in 25 steps, short pause, press, release.
async function click(loc, { after = 500, scroll = true } = {}) {
  if (scroll) await center(loc); else await loc.waitFor({ state: 'visible', timeout: 20000 });
  const b = await loc.boundingBox();
  const x = b.x + Math.min(b.width / 2, 80), y = b.y + b.height / 2;
  await page.mouse.move(x, y, { steps: 25 });
  const b2 = await loc.boundingBox();
  if (b2 && (Math.abs(b2.y - b.y) > 2 || Math.abs(b2.x - b.x) > 2)) await page.mouse.move(b2.x + Math.min(b2.width / 2, 80), b2.y + b2.height / 2, { steps: 8 });
  await sleep(180);
  await page.mouse.down(); await sleep(70); await page.mouse.up();
  key();
  await sleep(after);
}
async function type(loc, text, { scroll = true } = {}) { await click(loc, { after: 150, scroll }); await page.keyboard.type(text, { delay: 60 }); }
async function spotlight(loc, hold = 0) {
  await page.evaluate(() => document.querySelectorAll('.demo-spot').forEach((e) => e.classList.remove('demo-spot')));
  if (!loc) return;
  await center(loc);
  await loc.evaluate((e) => e.classList.add('demo-spot'));
  key();
  const b = await loc.boundingBox();
  if (b) spots.push({ t: now(), x: b.x, y: b.y, w: b.width, h: b.height });
  if (hold) await sleep(hold);
}
async function waitText(re, ms = 60000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (re.test(await page.locator('body').innerText().catch(() => ''))) return true; await sleep(250); }
  return false;
}
const navLink = (label) => page.locator('nav.site-nav a', { hasText: label }).first();
const beatLen = (n) => BEATS[n - 1].end - BEATS[n - 1].start;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });

// Warm-up (not recorded): wake the server, the model and the page cache.
{
  const warm = await browser.newContext({ viewport: VIEW });
  const p = await warm.newPage();
  await p.goto(SITE + '/api/health/ai').catch(() => {});
  await p.goto(SITE + '/', { waitUntil: 'networkidle' }).catch(() => {});
  await p.goto(SITE + '/scorecard', { waitUntil: 'networkidle' }).catch(() => {});
  await warm.close();
}

const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE });
await ctx.addInitScript(OVERLAY);
page = await ctx.newPage();
page.on('crash', () => console.log('PAGE CRASHED at', now().toFixed(1)));
const FR = path.join(OUT, 'frames'); fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR);
const cdp = await ctx.newCDPSession(page); const frames = [];
cdp.on('Page.screencastFrame', (f) => {
  const i = frames.length; fs.writeFileSync(path.join(FR, `f${String(i).padStart(6, '0')}.jpg`), Buffer.from(f.data, 'base64'));
  frames.push(f.metadata.timestamp); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080 });
t0 = Date.now();

// 01 · The crash that started it: the live foggy replay on Home.
await page.goto(SITE + '/', { waitUntil: 'networkidle' });
await page.locator('[data-path="fog"]').waitFor();
await scene(1);
await page.mouse.move(640, 400);
await spotlight(page.locator('.story').first(), 1600);
say('Anyone opens the website · replays the real fog crash');
await click(page.locator('[data-path="fog"]'), { after: 800 });
await spotlight(page.locator('.scene-wrap').first(), Math.max(2500, beatLen(1) * 1000 - 5200));

// 02 · The problem in numbers, then one road in every season.
await scene(2);
say('Why speed kills: the numbers');
await spotlight(page.locator('.stat-row').first(), 3200);
await spotlight(null);
await center(page.locator('.season-road').first());
say('One road, every season · the safe speed changes');
for (const i of [0, 2, 4, 6]) { await click(page.locator('.sr-pills button').nth(i), { after: 200, scroll: false }); await spotlight(page.locator('.season-road').first(), 1900); }

// 03 · Start the rural night from Home, open the cab, pick the vehicle.
await scene(3);
await spotlight(null);
const before = new URL(page.url()).searchParams.get('world');
say('Start a rural road at night');
await click(page.locator('[data-path="rural"]'), { after: 400 });
// wait for the new rural sandbox (scene 1 already put a Yamuna sandbox in the URL)
for (let i = 0; i < 75 && new URL(page.url()).searchParams.get('world') === before; i++) await sleep(200);
await page.locator('a[href*="/cab?world="]').filter({ hasText: 'Be the driver' }).first().waitFor();
await sleep(500);
say('The driver opens Setu Cab');
await click(page.locator('a', { hasText: 'Be the driver' }).first(), { after: 1200 });
await page.locator('.choice').first().waitFor();
await spotlight(page.locator('.choice').first());
say('Driver picks the vehicle · truck, school van, car');
for (const v of ['ट्रक', 'स्कूल वैन', 'कार']) {
  if (v === 'स्कूल वैन') say('School van: never above 40 · says "bachche saath hain"');
  if (v === 'कार') say('Each vehicle gets its own safe speed');
  await click(page.locator('.choice button', { hasText: v }).first(), { after: v === 'स्कूल वैन' ? 1400 : 550, scroll: false });
}

// 04 · Night drive: the unlit tractor, then stopped traffic.
await scene(4);
await spotlight(null);
await click(page.locator('button', { hasText: 'डेमो ड्राइव' }).first(), { after: 500 });
say('Driver taps Start trip · phone goes in the holder');
await spotlight(page.locator('button', { hasText: 'सफ़र शुरू करें' }).first(), 1300).catch(() => {});
await click(page.locator('button', { hasText: 'सफ़र शुरू करें' }).first(), { after: 300 });
// Restart the same rural replay that Setu Control's "Rural night replay" button runs, at the moment
// the trip starts, so the tractor gets no head start on the demo car.
const replay = () => page.evaluate(async () => {
  const world = new URL(location.href).searchParams.get('world');
  const staffCode = localStorage.getItem('staff:' + world);
  await fetch('/api/scenario', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ world, staffCode }) });
});
await replay();
mark('drive');
let seenTractor = await waitText(/अंधेरे में धीमा/, 34000);
if (!seenTractor) { await replay(); seenTractor = await waitText(/अंधेरे में धीमा/, 40000); }
if (seenTractor) { say('Warned of an unlit tractor 700 m ahead · spoken in Hindi'); mark('tractor'); key(); await sleep(2500); key(); }
if (await waitText(/गाड़ियाँ रुकी|खतरा/, 25000)) { say('Traffic stopped ahead · every driver behind is told'); mark('stopped'); key(); await sleep(2500); key(); }
if (await waitText(/खतरा आगे/, 20000)) { say('Two drivers confirm by voice · red, slow to 20'); mark('danger'); key(); await sleep(2800); key(); }
else await sleep(2000);

// 05 · Camera fog meter: a reading, then a refusal at night.
await scene(5);
const camBtn = page.locator('button', { hasText: 'कैमरे से धुंध नापें' }).first();
if (!(await camBtn.isVisible())) await click(page.locator('button', { hasText: 'सहयात्री के लिए बटन' }).first(), { after: 600 });
say('Co-passenger points the camera at the road');
await click(camBtn, { after: 250 });
await click(page.locator('button', { hasText: 'डेमो: 60 m' }).first(), { after: 700 });
say('Camera measures fog: about 60 m');
await sleep(1200);
await spotlight(page.getByText(/Koschmieder/).first(), 2800).catch(() => sleep(2800));
await spotlight(null);
await click(page.locator('button', { hasText: 'रद्द करें' }).first()).catch(() => {});
if (!(await page.locator('button', { hasText: 'डेमो: रात' }).count())) {
  if (!(await camBtn.isVisible())) await click(page.locator('button', { hasText: 'सहयात्री के लिए बटन' }).first(), { after: 600 });
  await click(camBtn, { after: 900 });
}
say('At night, against headlights…');
await click(page.locator('button', { hasText: 'डेमो: रात' }).first(), { after: 200 });
await page.getByText(/भरोसेमंद नहीं/).first().waitFor({ timeout: 5000 }).catch(() => {});
say('…it refuses to guess');
await spotlight(page.getByText(/भरोसेमंद नहीं/).first(), 3600).catch(() => sleep(3600));

// 06 · Setu Control: the same road, live, with no roadside camera.
await scene(6);
await spotlight(null);
const sandbox = new URL(page.url()).searchParams.get('world');
await page.goBack({ waitUntil: 'domcontentloaded' });  // the cab is full-screen: back to Home, as a user would
await sleep(600);
if (new URL(page.url()).searchParams.get('world') !== sandbox) await page.goto(`${SITE}/?world=${sandbox}`, { waitUntil: 'domcontentloaded' });
await page.locator('a', { hasText: 'Be the authority' }).first().waitFor();
await sleep(800);
say('The district officer opens Setu Control');
nav(); await click(page.locator('a', { hasText: 'Be the authority' }).first(), { after: 300 });
await page.locator('.strip-scroll').first().waitFor({ timeout: 20000 }); ready();
await sleep(1200);
say('Every 1 km block, live · red where traffic stopped');
await spotlight(page.locator('.strip-scroll').first(), 1800);
say('Each signal shows how much to trust it');
await spotlight(page.locator('.trust-pills').first(), 1800);

// 07 · SAFE by SMS from any basic phone.
await scene(7);
const posts = page.locator('.posts').first();
await spotlight(null);
say('A truck driver with a basic phone texts SAFE');
await click(posts.locator('button.chip-btn', { hasText: 'SAFE TRUCK' }));
await click(posts.locator('button', { hasText: 'Simulate the text' }), { after: 1400 });
await posts.getByText(/-RoadSetu/).first().waitFor({ timeout: 20000 });
say('The live road comes back by SMS');
await spotlight(posts.getByText(/-RoadSetu/).first(), 2500);

// 08 · Fog forecaster on live airport weather.
await scene(8);
await spotlight(null);
say('Officer checks the fog risk for the next 3 hours');
// Live airport weather (NOAA) can fail for a moment: press again, as an officer would.
for (let tries = 0; tries < 4 && !(await page.getByText(/Forecaster ·/).count()); tries++) {
  await click(page.locator('button', { hasText: 'Check fog risk' }).first(), { after: 300 });
  for (let i = 0; i < 48 && !(await page.getByText(/Forecaster ·/).count()); i++) await sleep(250);
}
say('Live airport weather → fog chance in the next 3 hours');
await spotlight(page.getByText(/Forecaster ·/).first(), 2500);
// The AI fusion card now carries the forecaster's reading (it showed "no data" until the check ran).
const fusion = page.locator('.card.fusion').first();
for (let i = 0; i < 24 && (await fusion.getByText(/not fetched yet/).count()); i++) await sleep(250);
say('The forecast joins the camera, phones and roadside posts');
await spotlight(fusion, 2200);

// 09 · Setu Crew: four agents on Azure OpenAI, the guard in code.
await scene(9);
await spotlight(null);
const crew = page.locator('[data-crew]').first();
await click(page.locator('[data-season="cold_ice"]'), { after: 300 });
say('A cold wave: four AI agents get to work');
await spotlight(page.locator('.model-badge').first());
await spotlight(crew);
for (let i = 0; i < 160 && (await crew.locator('[data-agent]').count()) < 4; i++) await sleep(250);
// The trace streams in step by step: wait until it stops growing, so the zoom stays on the Guard line.
for (let i = 0, last = -1, still = 0; i < 100 && still < 6; i++) { const n = await crew.locator('[data-agent]').count(); still = n === last ? still + 1 : 0; last = n; await sleep(250); }
mark('trace');
say('The code guard checks every number the AI wrote');
await spotlight(crew.locator('[data-agent]').filter({ hasText: /Guard/ }).first(), 3000);

// 10 · Officer approves under the SOP; the alert as CAP 1.2.
await scene(10);
await spotlight(null);
const sop = page.locator('[data-sop]').first();
for (let i = 0; i < 20 && !(await sop.count()); i++) await sleep(1500);
// The alert is proposed only while a stopped vehicle is confirmed; if the replay has already
// cleared, the officer replays the rural night and waits for the proposal (the editor cuts the wait).
if (!(await sop.count())) {
  await click(page.locator('button', { hasText: 'Rural night replay' }).first(), { after: 500 });
  for (let i = 0; i < 100 && !(await sop.count()); i++) await sleep(1500);
}
await spotlight(sop);
say('Officer ticks the SOP checks');
for (const cb of await sop.locator('input[type=checkbox]').all()) await click(cb, { after: 350, scroll: false });
await type(sop.locator('.sop-officer'), 'DM office', { scroll: false });
say('…and approves the public alert');
await click(sop.locator('button', { hasText: 'Approve under SOP' }), { after: 1300 });
const cap = page.getByText('CAP 1.2 XML').first();
await spotlight(cap, 1200);
// The CAP link is the XML feed (a download); show the public alert page the same approval publishes.
const alertHref = await page.locator('a[href^="/alert?"]').first().getAttribute('href');
say('The public alert page anyone can forward');
await page.goto(new URL(alertHref, SITE).href, { waitUntil: 'domcontentloaded' }); await sleep(2800);
nav(); await page.goBack({ waitUntil: 'domcontentloaded' });
await page.locator('.strip-scroll').first().waitFor({ timeout: 20000 }); ready();

// 11 · Speed hotspot decision card.
await scene(11);
const card = page.locator('.fix-card').first();
for (let i = 0; i < 90 && !(await card.count()); i++) await sleep(2000);
say('A speeding hotspot becomes a low-cost fix');
await spotlight(card, 2200);
await spotlight(card.getByText(/Cost/).first().locator('xpath=..'), 2200).catch(() => {});
say('…and the exact minutes to send the speed gun');
await spotlight(card.getByText(/peak in the last hour/).first(), 2500).catch(() => sleep(2500));

// 12 · The public AI Scorecard.
await scene(12);
await spotlight(null);
nav(); await click(navLink('AI Scorecard'), { after: 300 });
await page.getByText(/cases right/).first().waitFor({ timeout: 20000 }); ready();
say('Anyone can check how often the AI is right');
await sleep(800);
say('32 of 34 right with the agents · 0 unsafe speeds');
await spotlight(page.locator('.sc-tiles').first(), 3500);
await spotlight(page.getByText(/REAL INCIDENTS/).first().locator('xpath=ancestor::*[contains(@class,"card")][1]'), 3500);

// 13 · Back to Home, hold on the hero.
await scene(13);
await spotlight(null);
await click(page.locator('a.brand').first(), { after: 600 });
await page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }));
await sleep(800);
say('Where your sight ends, Setu sees for you');
await spotlight(page.locator('.hero h1').first(), 2600);
say('Try it live · roadsetu-iitm.indiasouthcentral.cloudapp.azure.com');
await sleep(2600);
scenes[scenes.length - 1].end = now();

await sleep(300); await cdp.send('Page.stopScreencast');
const endTs = frames[frames.length - 1] + 0.5, base = frames[0];
// scenes.json is in seconds from t0; the frame list starts at the first frame.
const off = base - t0 / 1000; for (const s of scenes) { s.start -= off; s.end -= off; for (const k in s.marks) s.marks[k] -= off; if (s.keys) s.keys = s.keys.map((k) => k - off); }
for (const z of spots) z.t -= off;
fs.writeFileSync(path.join(OUT, 'frames.txt'), frames.map((ts, i) => `file 'frames/f${String(i).padStart(6, '0')}.jpg'\nduration ${Math.max(0.001, (frames[i + 1] ?? endTs) - ts).toFixed(3)}`).join('\n') + `\nfile 'frames/f${String(frames.length - 1).padStart(6, '0')}.jpg'\n`);
await ctx.close();
fs.writeFileSync(path.join(OUT, 'scenes.json'), JSON.stringify(scenes, null, 1));
fs.writeFileSync(path.join(OUT, 'spots.json'), JSON.stringify({ scale: SCALE, spots, acts: acts.map((a) => a - off), captions: captions.map((c) => ({ ...c, t: c.t - off })), covers: covers.map(([a, b]) => [a - off, b - off]), titles: SCENES }, null, 1));
await browser.close();
console.log('done', frames.length, 'frames');
