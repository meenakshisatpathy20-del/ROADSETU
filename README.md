# RoadSetu

**जहाँ नज़र रुके, वहाँ सेतु देखे।** *Where your sight ends, Setu sees for you.*

**Trains and planes don't rely on what the driver can see. Roads do. RoadSetu gives highways the signals trains and planes have, and brings the road's signboard inside the cab, spoken in Hindi, so a driver in fog never has to look for a pole.**

**Who it's for this winter:** truck, bus and car drivers on India's highways at dawn in December and January, when fog is thickest. **Why they'd use it:** it tells them the safe speed for the next kilometre, and warns them of a stopped vehicle they cannot see yet.

**Live demo:** _link after AWS deploy_ · **Video (3 min):** _YouTube link_ · **Write-up:** _link_ · **Everything else:** [docs/DETAILS.md](docs/DETAILS.md)

> Research prototype built for Winter Hacks 2026 (WeMakeDevs × AWS). Advisory only: road signs and police instructions always come first.

![The foggy-morning replay: grey, then the distant warning in Hindi, then red, with a live driver's phone beside the road](docs/img/replay.gif)

## Two ideas, one system

**Idea 1: signals like trains and planes have, for roads. Idea 2: the signboard inside the cab.**

| The idea | How trains and planes do it | How RoadSetu does it on a road |
|---|---|---|
| 🚆 **Block signals, as on railways** | A train in fog doesn't need to see the train ahead. The track is cut into blocks; a red signal protects the block behind a stopped train. | Every carriageway is cut into **1 km blocks**, each with a live signal: 🟢 clear · 🟡 slow · 🔴 danger · 🟣 hold. A stopped vehicle turns its block and the two behind it red, and the safe speed steps down 40 → 30 → 20 km/h. |
| ✈️ **Reports and traffic warnings, as in aviation** | Pilots radio what they see to the tower (pilot reports), and every airliner warns of traffic the pilot cannot see (TCAS). | Drivers answer one spoken question, *"Kitni door tak dikh raha hai?"*. Each answer is a fog reading for that km. A **virtual tail-light** warns of a slow vehicle ahead before it is visible. |
| 🪧 **The signboard comes to you** | — | Today's fog signboards stand at a few points, and in fog you have to find the pole first. RoadSetu **speaks the signboard for your km** in the cab: a tone, then one Hindi sentence, no reading needed. The same signal drives the real roadside boards. |

These three meet in one loop: **reports → trusted signal → spoken in the cab → alert approved by a person → it expires.** Nothing here is a separate feature; each part feeds the next.

![Home: the two ideas, and what exists today](docs/img/ideas.png)

## Why

On **16 December 2025, at about 4:30 am**, at milestone 127 of the Yamuna Expressway near Mathura, cars and then buses drove one after another into a crash they could not see. Eight buses burned and 13 people died (as reported by PTI and others). Nobody behind the first crash was told. Nobody in the stopped queue was told to get out.

Fog and mist killed **17,015 people** on India's roads in 2025, up 12.6% in a year (MoRTH, *Road Accidents in India 2025*).

## Not another map app: what exists and what it misses

| What exists today | What it misses | RoadSetu |
|---|---|---|
| **NHAI fog signboards** (VMS) and loudspeakers advising 30 km/h, at project ends, blackspots and junctions | One fixed message at a few points; nothing between boards; the driver has to spot the board in fog | A live signal for **every kilometre**, spoken inside the cab; the same signal feeds the boards |
| **Google Maps fog alerts** (since Oct 2024) | Anyone can report; no one confirms; no speed; no warning about a stopped vehicle on your carriageway | Reports are graded by trust and need a second driver; each block has a speed and an expiry |
| **Mappls** speed, curve and blackspot alerts | Fixed points only; nothing about fog or a crash happening now | Live, verified, and about what is ahead of you now |
| **Europe's C-ITS in-vehicle signage** | Needs radios in new cars and on the roadside, which Indian roads don't have | The same idea on any phone, today; basic phones get the SMS |

## What the driver sees

| Approaching a crash | Stopped in the queue | A market zone ahead on a rural road |
|---|---|---|
| ![Cab: slow to 30, danger 3.3 km ahead](docs/img/cab-slow.png) | ![Cab: stopped, get out behind the barrier](docs/img/cab-stopped.png) | ![Cab on a rural road: Butrara market 400 m ahead, trucks keep to 30](docs/img/cab-village.png) |

- **One big symbol and one spoken sentence.** A tone comes first, so the driver knows how serious it is without looking.
- **The danger before you can see it.** Every phone up to 5 km back hears *"Danger 3.3 km ahead"*, then the speed steps down towards the hazard.
- **After the stop: get out.** Stopped for 10 s in fog, the cab says one thing: hazard lights on, everyone out by the left door, behind the crash barrier. On a bus, it says to get the passengers out.

**The roadside boards show the same speed.** Each gantry takes its numbers from the same rule as the cab, so drivers without the app see the step-down too: 60/50 in fog, then 40, then 30 before the stopped vehicle (Setu Feed).

![Three roadside gantries before a stopped vehicle: 60 and 50 km/h in fog, then 40, then 30, with danger ahead](docs/img/boards.png)

## The loop, step by step

| Step | What happens | Which idea | See it in |
|---|---|---|---|
| **1. Sense** | Toll staff, patrol and cameras report in two taps. Drivers answer the visibility question by voice. A phone that stops hard raises an auto-alert. | ✈️ pilot reports | Setu Reporter, Setu Cab |
| **2. Trust** | Staff count alone; drivers need a second driver; a phone counts only after it has really driven that stretch. Moving traffic never turns a block green in fog. | ✈️ / 🚆 | Setu Control (click a block for its evidence) |
| **3. Signal** | Each 1 km block gets a state and a speed from stopping-distance physics. Under 50 m there is no number, only *hold* and a convoy. | 🚆 block signals | Home, Setu Control |
| **4. Speak** | A tone, then one Hindi sentence. The virtual tail-light warns of slower traffic ahead. Stopped in the queue: *get out, behind the barrier.* | 🪧 signboard in the cab, ✈️ TCAS | Setu Cab |
| **5. Alert** | A person approves; the alert reaches every phone near the crash as CAP 1.2 and SMS (the format of India's SACHET), basic phones included. | 🪧 | Setu Control, Setu Feed |
| **6. Expire** | Each alert has a deadline that revisions never move. Only a person extends it; a withdrawal sends a CAP *Cancel*. | 🚆 a signal is never left stale | The alert page |
| **7. Learn** | Setu Control maps where drivers broke their limit, and drivers say after each trip whether it helped. | — | Setu Control |

## How it works

```mermaid
flowchart LR
  S[Toll staff · patrol · cameras<br/>drivers' voice · hard stops] --> B[Signal brain<br/>1 km blocks · trust · expiry]
  B -->|live| Cab[Setu Cab<br/>Hindi voice]
  B --> Q[Proposals<br/>public alert · convoy · fog watch]
  Q -->|a person approves| A[Alert page + CAP 1.2<br/>SMS · cell broadcast]
  B --> F[Setu Feed<br/>signboards · map apps]
```

**The code decides; AI only writes words.** Every signal comes from fixed, unit-tested rules in [`packages/brain`](packages/brain):

| Rule | What it does |
|---|---|
| Speed from physics | The advised maximum is the lowest of three: the speed at which you can stop within the visibility, the fog policy band, and the posted limit for the season. Under 50 m there is no number, only "hold" and a convoy. |
| Trust, not crowds | Toll staff, patrol and cameras count alone. Drivers' reports need two different drivers. Weather models never change a signal. |
| Never a stale green | Evidence expires after 20 minutes. A better state must hold for 10 minutes before it shows, so the signal doesn't flicker. |
| A person decides | Public alerts, convoys and fog watch are only proposed. Nothing reaches the public until an officer approves it. |

**Where AWS fits** (Mumbai, ap-south-1; one template, [`infra/roadsetu.yaml`](infra/roadsetu.yaml)):

| Resource | Why |
|---|---|
| Amazon EC2 + CloudFront | One small server, with HTTPS (phones allow GPS and the microphone only there) and live WebSocket updates. |
| Amazon Polly (Kajal, neural) | Natural Hindi and Indian English voice. Many low-cost phones have no usable Hindi voice of their own. |
| Amazon SNS | One approved alert goes out to SMS, email and alert gateways (CAP 1.2 XML). |
| Amazon Location Service | The expressway's road line for GPS. Without AWS, the OpenStreetMap lines in [`apps/server/road`](apps/server/road) do the same job. |
| Amazon Bedrock (Nova Lite) | Drafts for a person (fog-risk wording, shift handover). It never sets a signal. |

**Why one server, not functions and a database?** A block's signal depends on every report and phone on that stretch *together*, so the stretch is recomputed in memory within 150 ms. One small instance handled 1,500 phones, warning every driver behind a stop within 0.11 s. State is saved to disk every 10 s, so a restart keeps reports and issued alerts.

## Run it

```bash
git clone https://github.com/meenakshisatpathy20-del/ROADSETU-WINTER-HACKS.git
cd ROADSETU-WINTER-HACKS
npm install
npm run local
```

This needs Node 20 or later. Open <http://localhost:8080>. Each visitor gets a private sandbox. To run the tests:

```bash
npm test
```

**On AWS** ([`infra/DEPLOY.md`](infra/DEPLOY.md) has costs and every step):

```bash
aws cloudformation deploy --region ap-south-1 --stack-name roadsetu --template-file infra/roadsetu.yaml --capabilities CAPABILITY_IAM --parameter-overrides StaffCode=CHOOSE-A-CODE AlertEmail=you@example.com
```

**Tear it down**, then check that nothing is left (the second command should say the stack does not exist):

```bash
aws cloudformation delete-stack --region ap-south-1 --stack-name roadsetu
```

```bash
aws cloudformation describe-stacks --region ap-south-1 --stack-name roadsetu
```

## Walkthrough: one foggy morning in seven steps

1. **Start.** On Home, press **▶ Run the foggy morning**. Fog watch comes on and every block goes grey: nobody has said how far they can see.
2. **Answer as a driver.** Open **Setu Cab** (scan the QR code with a phone). It asks how far you can see; tap **50–100 m**. The block turns yellow, *"unconfirmed"*, until a second driver agrees.
3. **The crash.** At 04:30 a car stops at km 127. Phones behind hear the distant warning, then red, then 40 → 30 → 20. Stop as a bus driver: after 10 s the cab tells you to get the passengers out.
4. **Approve the alert.** In **Setu Control**, approve the 📣 proposal and open **alert page (forwardable)**: *"Valid until … IST · 20 min left"*.
5. **Watch the deadline hold:**

   | Time (example) | What happens | Deadline |
   |---|---|---|
   | 04:32 | Approved. CAP *Alert*, km 125–128 | 04:52 |
   | 04:39 | The zone grows. CAP *Update*, km 125–129 | **04:52, unchanged** |
   | 04:47 | Still red, 5 min left: Control asks *"Extend by 20 min?"* | 04:52 |
   | 04:48 | A person approves. CAP *Update* | 05:12 |
   | 05:05 | Patrol reports the road clear; the officer withdraws it. CAP *Cancel* | ended |

   Nobody answering means the alert simply expires. Silence never extends it.
6. **The rural road at night.** Choose **🚜 Rural road at night**: a tractor with no tail-lights on the real Shamli → Muzaffarnagar highway. 500 m before the market zone the cab says *"Aage bazaar, Butrara market. Speed tees tak rakhein."* Setu Control shows where drivers broke their limit, with a measure for each place.
7. **Everyone else.** **Setu Feed** shows the signboard, the open JSON feed and a basic phone receiving the SMS.

**On a real phone:** serve it over HTTPS, choose **📍 Real drive (GPS)** on the Yamuna Expressway or the rural road, and the cab finds your km and carriageway. [`apps/web/e2e/phone-gps.cjs`](apps/web/e2e/phone-gps.cjs) does the same with an emulated phone and fake GPS.

## What to show in your demo

- The grey road under fog watch, and one driver answering *"kitna dikh raha hai?"*.
- The crash turning the blocks behind it red, and the bus told to get out.
- An officer approving the alert, the alert page with its deadline, and the withdrawal turning that page grey.
- The rural road at night and its hotspot map.
- In Setu Control, the **Real use** panel: what people said after their trips, kept apart from the simulation.

## Results

- **103 automated tests**, all passing (67 on the rules, 36 on the server), plus a phone GPS end-to-end run. The full list is in [DETAILS](docs/DETAILS.md#5-results-tests-numbers-and-where-it-fails).
- **Impact model** (simulated, 20 runs each; 40 m fog, a vehicle stops suddenly, 900 vehicles an hour):

  | Share of vehicles with the app | Severe rear-end impacts (≥ 30 km/h) |
  |---|---|
  | none | 48 |
  | 25% | 18 (−63%) |
  | 50% | 11 (−77%) |

  The result holds when assumptions change (−45% to −72%), except when every driver reacts slowly (−19%). That is why one staff or patrol report, which turns a block red at once, matters as much as the phones.

## What it can't do yet

- **No field trial.** Every result above is simulated. The trip question and the Real use panel are there to measure the first pilot.
- **A web page sleeps with the screen locked.** The cab keeps the screen awake while driving; a native app or an existing app (such as Rajmargyatra) would be the next step.
- **Rural zones are examples.** The road and its km are real (OpenStreetMap), but no school or market is mapped on it yet.
- **SMS to Indian numbers needs DLT registration.** In a pilot, the road authority sends alerts under its own registration.

## Team and credits

**Meenakshi Satpathy**, solo: research, rules, server, web app, AWS and documents. Built during Winter Hacks, 17–20 December 2026.

Road lines © OpenStreetMap contributors (ODbL 1.0); the expressway line as published at github.com/Suyash2527/Fog-Crash_Shiled. Data: MoRTH, YEIDA, Iowa Environmental Mesonet. Alert format: OASIS CAP 1.2, as used by India's SACHET. Fonts: Noto (SIL OFL). 3D: three.js (MIT). MIT licence: see [LICENSE](LICENSE).
