# RoadSetu

**जहाँ नज़र रुके, वहाँ सेतु देखे।** *Where your sight ends, Setu sees for you.*

**The safe speed for the next kilometre, spoken in Hindi, from what people on the road can actually see.** A speed sign is fixed; fog, night, a stopped truck and a village market are not. RoadSetu gives every 1 km of a highway or rural road a live, trusted speed, warns the driver who is above it, and shows the road authority where drivers break their limit.

**Live demo:** _link after Azure deploy_ · **Video (2 min):** _link_ · **Pitch deck:** _link_ · **Everything else:** [docs/DETAILS.md](docs/DETAILS.md)

> Research prototype for the IIT Madras Road Safety Hackathon 2027, **Theme 1: Safer Speeds on Rural Roads and Highways**. Advisory only: road signs and police instructions always come first.

![The foggy-morning replay: grey, then the distant warning in Hindi, then red, with a live driver's phone beside the road](docs/img/replay.gif)

## 1. Theme and problem

**Theme 1: Safer Speeds on Rural Roads and Highways**, all year, with a **winter fog mode** on top.

**Over-speeding is linked to 70.4% of road deaths in India** (MoRTH, *Road Accidents in India 2025*). Much of it is not reckless driving: it is a speed that was safe a kilometre ago. A speed sign is one fixed number; the safe speed changes with the road and the moment.

- **Rural roads change speed every few kilometres:** a school, a market, a bend, a tractor-trolley with no tail-lights at night. The posted limit is one number for all of it, and the board is easy to miss.
- **A stopped vehicle turns every speed into over-speeding.** Rear-end crashes killed **44,114 people**, the largest collision type.
- **Winter fog turns a legal speed into over-speeding.** At 50 m visibility even 60 km/h is faster than a driver can stop within what they can see. Fog and mist killed **17,015 people** in 2025, up 12.6%. On **16 December 2025**, at milestone 127 of the Yamuna Expressway, cars and then buses drove into a crash they could not see; 13 people died (as reported).

## 2. Solution overview

**Two ideas, one system.** Trains and planes don't depend on what the driver can see. Roads do. RoadSetu brings their signals to roads, and brings the speed signboard inside the cab.

| The idea | How trains and planes do it | How RoadSetu sets a safe speed with it |
|---|---|---|
| 🚆 **Block signals, as on railways** | A train in fog doesn't need to see the train ahead: the track is cut into blocks, and a red signal protects the block behind a stopped train. | Every carriageway is cut into **1 km blocks**, each with a live signal and a speed. A stopped vehicle turns its block and the two behind it red, and the speed steps down 40 → 30 → 20 km/h. |
| ✈️ **Reports and traffic warnings, as in aviation** | Pilots report what they see to the tower; every airliner warns of traffic the pilot cannot see (TCAS). | Drivers answer *"Kitni door tak dikh raha hai?"*; each answer sets the stopping-sight speed for that km. A **virtual tail-light** warns of a slow vehicle, such as a tractor-trolley at night, before it is visible. |
| 🪧 **The speed signboard comes to you** | — | A fixed board shows one number at one point, and in fog you have to find the pole. RoadSetu **speaks the speed for your km** in Hindi, and warns only the driver who is above it. |

![Home: the two ideas, and what exists today](docs/img/ideas.png)

**The cab gives one number for this kilometre, and says it out loud.**

| What sets the speed here | Example |
|---|---|
| Stopping-sight physics in the reported visibility | 80 m of fog: 40 for cars, 30 for trucks |
| A stopped vehicle ahead | Steps down 40 → 30 → 20 km/h towards it (IRC:SP:55 work-zone practice) |
| Under 50 m visibility | No number at all: "hold", and a convoy from the nearest toll plaza once a person approves |
| A school, market or bend | Lower for trucks, lower again after dark, announced 500 m before |
| The fog season | The Yamuna Expressway's 75/60 km/h winter limits, built in |

| Approaching a crash | Stopped in the queue | A market zone on a rural road |
|---|---|---|
| ![Cab: slow to 30, danger 3.3 km ahead](docs/img/cab-slow.png) | ![Cab: stopped, get out behind the barrier](docs/img/cab-stopped.png) | ![Cab on a rural road: Butrara market 400 m ahead, trucks keep to 30](docs/img/cab-village.png) |

- **It watches the speed, not the screen.** Above the advised maximum for 4 s, the cab says one sentence: *"Speed zyada hai. Yahan tees tak."* At most once every 30 s, never while braking.
- **It tells the authority where to act.** Setu Control maps the share of moving time over the limit for each kilometre, with a measure for each place: rumble strips at a school, chevrons before a bend, a patrol where fog advice is ignored.
- **After a stop, it gets people out.** Stopped 10 s in fog: hazard lights on, everyone out by the left door, behind the crash barrier.
- **Riders feel it.** On a two-wheeler the phone in a pocket says it by touch: three long pulses for danger, two short for slow down, the same every time.

**Winter mode: the extra season.** From November to February fog is the biggest change in safe speed. Three AI parts, all on our own server, feed the same signals:

| | What it does | How well |
|---|---|---|
| 📷 **The phone camera is a fog sensor** | Point the phone at the road; computer vision (haze per image row, flat-road distance, Koschmieder's law) reads the visibility in metres. The image never leaves the phone. | Tested on synthetic fog from 30 to 400 m |
| 🌫️ **Fog forecaster** | Machine learning on seven winters of Delhi, Lucknow and Agra airport weather predicts dense fog within 3 h and proposes a fog watch | On 2 unseen winters: **AUC 0.96, 85% caught, 62% fewer false alarms** than the old rule |
| 🧠 **Setu agent** | An open language model on our server answers the officer (*"patrol kahan bhejun?"*) by calling tools over the live signals, and can only propose | Falls back to the rules when the model is down |

<img src="docs/img/agent.png" width="420" alt="Setu agent in the control room: asked where the patrol should go, it looked at road status and hotspots and put a patrol proposal in front of the officer">

**Roadside boards show the same speed.** Each gantry takes its numbers from the same rule as the cab, for cars and trucks separately, so drivers without the app see the step-down too: 60/50 in fog, then 40, then 30 before the stopped vehicle.

![Three roadside gantries before a stopped vehicle: 60 and 50 km/h in fog, then 40, then 30, with danger ahead](docs/img/boards.png)

![Setu Control speed hotspots on the rural road: the school zone near Banat and a stretch where fog advice is ignored stand out, each with a measure to match](docs/img/hotspots.png)

**What exists today, and what it misses.**

| What exists | What it misses | RoadSetu |
|---|---|---|
| **NHAI fog signboards** (VMS) and loudspeakers advising 30 km/h, at project ends, blackspots and junctions | One fixed speed at a few points; nothing between boards | A live speed for **every kilometre**, spoken inside the cab |
| **Map-app fog alerts** (Google Maps, since Oct 2024) | Anyone can report; no one confirms; no speed | Trust levels, a second driver, a speed and an expiry for each km |
| **Mappls** speed, curve and blackspot alerts | Fixed points only; nothing about fog or a crash now | Live, verified, about what is ahead of you now |
| **Europe's C-ITS in-vehicle signage** | Needs radios in new cars and on the roadside | The same idea on any phone today; basic phones get the SMS |

**Why drivers can trust the speed.**

1. **Green needs someone who can see.** With fog watch on, moving phones never turn a block green; only a reported visibility of 200 m or more does, or a toll or patrol clear.
2. **Every driver is a fog sensor.** One answer makes a block yellow and unconfirmed; a second driver confirms. A phone counts only after it has really driven that stretch; two phones in one car count once.
3. **An alert that expires on time.** An approved public alert reaches every phone near the crash (CAP 1.2, the format of India's SACHET), and has a deadline that revisions never move.

## 3. How it works

```mermaid
flowchart LR
  S[Toll staff · patrol · cameras<br/>drivers' voice · hard stops] --> B[Signal brain<br/>1 km blocks · trust · expiry]
  B -->|live| Cab[Setu Cab<br/>speed + Hindi voice]
  B --> H[Speed hotspots<br/>for the authority]
  B --> Q[Proposals<br/>public alert · convoy · fog watch]
  Q -->|a person approves| A[Alert page + CAP 1.2<br/>SMS · cell broadcast]
```

**The rules decide; AI senses, forecasts and proposes.** Every speed comes from fixed, unit-tested rules in [`packages/brain`](packages/brain). Toll staff, patrol and cameras count alone; drivers' reports need two different drivers. Evidence expires after 20 minutes, and a better state must hold for 10 minutes before it shows. Public alerts and convoys are only proposed, and a person approves them.

| Part | Technique | Where |
|---|---|---|
| Signal brain | Railway-style 1 km blocks, trust levels, expiry, hysteresis, stopping-sight physics | [`packages/brain`](packages/brain) |
| Camera visibility | Computer vision in the browser: dark-channel haze, flat-road geometry, Koschmieder (visibility = 3/β) | [`visibility.ts`](packages/brain/src/visibility.ts) |
| Fog forecaster | Logistic regression on 7 winters of airport METARs; script, data and model in the repo | [`apps/server/ml`](apps/server/ml) |
| Setu agent | Open LLM (Qwen 2.5 via Ollama or llama.cpp, or Azure OpenAI) with tools over the live state; free Hindi words → fixed commands | [`agents.ts`](apps/server/src/agents.ts) |
| GPS | Map matching to the OpenStreetMap road line; carriageway from heading or motion; accelerometer hard-stop detection; dead reckoning with a growing error bar when the signal drops | [`road.ts`](packages/brain/src/road.ts), [`reckon.ts`](packages/brain/src/reckon.ts) |
| Public alerts | CAP 1.2 with fixed deadlines, sent to any webhook (an alert gateway such as SACHET's) | [`cap.ts`](packages/brain/src/cap.ts) |

One small server keeps each stretch in memory and recomputes it within 150 ms. It handled 1,500 phones in a load test and saves its state every 10 s, so a restart keeps reports and issued alerts. It runs on a laptop, or on one Azure VM with the model beside it ([`infra/azure`](infra/azure/DEPLOY.md)). No cloud AI service is needed.

## 4. Setup and run

```bash
git clone https://github.com/meenakshisatpathy20-del/ROADSETU-IIT-MADRAS.git
cd ROADSETU-IIT-MADRAS
npm install
npm run local
```

This needs Node 20 or later. Open <http://localhost:8080>. Each visitor gets a private sandbox. Tests: `npm test`.

- **The language model (optional):** install [Ollama](https://ollama.com), run `ollama pull qwen2.5:1.5b`, and start the server as above; the 🧠 badge appears. Any OpenAI-compatible endpoint works with `LLM_URL`, `LLM_MODEL`, `LLM_KEY`. Without it the rules answer.
- **Retrain the fog forecaster:** `pip install numpy pandas scikit-learn && python3 apps/server/ml/train_fog.py` (data in `apps/server/ml/data`).
- **Deploy on Azure:** `az login`, then `./infra/azure/deploy.sh <your-dns-label>`; see [`infra/azure/DEPLOY.md`](infra/azure/DEPLOY.md).

**Try it in six steps:**

1. **The rural road at night.** On Home, choose **🚜 Rural road at night**: the real Shamli → Muzaffarnagar highway, with a tractor-trolley that has no tail-lights. Open **Setu Cab** as a truck: 500 m before the market zone it says *"Aage bazaar, Butrara market. Speed tees tak rakhein."*
2. **The hotspots.** Open **Setu Control** and scroll to the speed hotspots: where drivers broke their limit, and what to do there.
3. **The foggy morning.** On Home, press **▶ Run the foggy morning**. Answer *"how far can you see?"* in the cab, then watch the crash turn blocks red and the speed step down 40 → 30 → 20.
4. **The public alert.** In Setu Control, approve it and open its page: the deadline holds until a person extends or withdraws it.
5. **The AI.** In the cab, answer *"how far can you see?"* with **📷 Measure fog with the camera** (on a laptop, the demo fog frames). In Setu Control, press **🌫️ Check fog risk** for the forecaster, and ask the Setu agent *"Where should the patrol go now?"*.
6. **A real phone.** Over HTTPS, choose **📍 Real drive (GPS)** on either road; the cab finds your km and carriageway. [`apps/web/e2e/phone-gps.cjs`](apps/web/e2e/phone-gps.cjs) does the same with an emulated phone.

## 5. Data and components (with costs)

| Kind | Examples | Source |
|---|---|---|
| ✅ Official | Over-speeding 70.4%; fog deaths 17,015; rear-end deaths 44,114; fog-season limits 75/60 | MoRTH 2025 (Tables 1.5, 3.8); YEIDA |
| ✅ Measured | Lucknow airport visibility fell from 1,200 m to under 50 m on 16 Dec 2025 while Delhi read 1.2–1.5 km: **airport weather misses road fog** | METAR archive, Iowa Environmental Mesonet |
| 🤖 Training data | 24,016 half-hourly airport reports, Delhi, Lucknow, Agra, 15 Nov–15 Feb, 2019–2026, in the repo | Iowa Environmental Mesonet ASOS archive |
| ✅ Open map data | Both road lines and the villages on the rural road (Banat, Butrara). The rural school, market and bend zones are **examples**: none is mapped there yet | OpenStreetMap (ODbL), checked every kilometre |
| 🧮 Calculated | Stopping-sight and step-down speeds | [`packages/brain/src/speed.ts`](packages/brain/src/speed.ts), unit-tested |
| 🎭 Simulated | The fleet, the replay, compliance figures | Always labelled **simulated** on screen |

| Item | Cost |
|---|---|
| One Azure VM for the 60 km pilot, with the language model on it (B2ms, Central India) | roughly $60–70 a month, **≈ ₹95 per km per month**, for 1,500 phones at once; no per-request AI fees |
| Existing highway ATMS, operations and maintenance alone | **₹23,720 per km per month** (NHAI benchmark); its cameras become RoadSetu's high-trust senders |
| Phones, drivers, toll staff | ₹0 extra: no device, no account, no login |

## 6. Results: tests, conditions, numbers and where it fails

- **116 automated tests**, all passing (75 on the rules and the camera estimator, 41 on the server and the agent), plus a phone GPS end-to-end run.
- **Fog forecaster**, on two winters it never saw (4,895 reports, 149 dense-fog onsets): AUC 0.96; it catches 85% of onsets with 11.3 alerts per 100 hours, against 97% with 29.6 for the old dew-point-and-wind rule: **62% fewer false alarms** for 12 points less recall. On the crash night it stayed below its threshold at Delhi (peak 47%), and Delhi had no dense fog: the crash fog was local, which is why road reports decide each block.
- **Impact model** (simulated, 20 runs each; a vehicle stops suddenly in 40 m fog, 900 vehicles an hour):

  | Share of vehicles with the app | Severe rear-end impacts (≥ 30 km/h) |
  |---|---|
  | none | 48 |
  | 25% | 18 (−63%) |
  | 50% | 11 (−77%) |

  It holds when conditions change: −45% if only half of app drivers follow the advice, −72% at night on an unlit road, −54% in heavy rain. It is weakest (−19%) when every driver reacts slowly, which is why one patrol or helpline report, which turns a block red at once, matters as much as the phones.

**Where it fails, honestly:**
- **No field trial yet.** Every result is simulated. After each trip the cab asks whether RoadSetu was useful; Setu Control counts those answers apart from the simulation, ready for a pilot.
- **Rural roads have few cameras or patrols**, so they depend on phones, and weak data means more grey blocks. Grey is honest, but it is not help.
- **A web page sleeps with the screen locked.** The cab keeps the screen awake; a native app, or Rajmargyatra, is the next step.
- **SMS to Indian numbers needs DLT registration.** In a pilot, the road authority sends alerts under its own registration.
- **The camera estimator is tested on synthetic fog only.** It assumes a flat road and a level phone; night, headlights and rain on the windscreen are not handled yet. Its readings count as medium trust, so one camera alone never turns a block green.
- **Hindi and English only.** Punjabi and Bengali, for the rest of the fog belt, are next; every spoken line comes from one phrase table, so a language is a translation, not new code.
- **A small language model can be wrong.** It never sets a speed or a signal; it answers from tools and can only propose.

The full results, the load test and every condition: [docs/DETAILS.md](docs/DETAILS.md#5-results-tests-numbers-and-where-it-fails).

## 7. Demo and pitch links

**The 2-minute video shows:** the rural road at night and its speed warning, the hotspot map, the foggy morning with a driver answering *"kitna dikh raha hai?"*, the speed stepping down to the crash, and the public alert with its deadline.

- Live demo: _link after Azure deploy_
- Demo video (≤ 2 min): _link_
- Pitch deck (≤ 10 slides): _link_
- Drafts: [idea submission](docs/submission/IDEA.md) · [deck outline](docs/submission/DECK.md) · [video script](docs/submission/VIDEO.md) · [guidelines checklist](docs/submission/CHECKLIST.md)

## 8. Team: who built what

**Meenakshi Satpathy**, solo: research, signal rules, server, web app, camera computer vision, fog forecaster, Setu agent, Azure deploy and documents. Built in December 2026; see the commit history.

## Credits and licence

Road lines © OpenStreetMap contributors (ODbL 1.0); the expressway line as published at github.com/Suyash2527/Fog-Crash_Shiled. Data: MoRTH, YEIDA, Iowa Environmental Mesonet. Model: Qwen 2.5 (Apache 2.0), run with Ollama. Alert format: OASIS CAP 1.2, as used by India's SACHET. Fonts: Noto (SIL OFL). 3D: three.js (MIT). MIT licence: see [LICENSE](LICENSE).
