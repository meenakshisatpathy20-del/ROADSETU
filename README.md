# RoadSetu

**जहाँ नज़र रुके, वहाँ सेतु देखे।** *Where your sight ends, Setu sees for you.*

**Trusted signals for India's foggy highways.** Trains in fog run on block signals. Pilots have air traffic control. Drivers in fog have nothing. RoadSetu gives every kilometre of highway a trusted signal. It speaks that signal in Hindi on the driver's phone, without the driver looking at the screen. And once a person approves, it alerts every phone near the crash, even phones without the app.

**Live demo:** _link after AWS deploy_ · **Video (2 min):** _link_ · **Pitch deck:** _link_

> Research prototype for the IIT Madras Road Safety Hackathon 2027, **Theme 1: Safer Speeds on Rural Roads and Highways**. It protects drivers of trucks, buses, cars, two-wheelers and tractors on high-speed rural roads and expressways, and the people in vehicles stopped on them. Advisory only: road signs and police instructions always come first.

![The foggy-morning replay: grey, then the distant warning in Hindi, then red, with a live driver's phone beside the road](docs/img/replay.gif)

<sub>The 16 Dec 2025 replay at 4× speed. The phone on the right is a real client of the live server.</sub>

---

## 1. Theme and problem: the morning this is built for

**16 December 2025, about 4:30 am. Yamuna Expressway, milestone 127, near Mathura, on the carriageway towards Noida.**

In dense fog, three cars collided. Then buses drove into them, one after another, unable to see what was in front of them. Eight buses caught fire. Thirteen people died, most of them of burns (as reported by PTI and others).

Two failures killed people that morning:

1. **Nobody behind the first crash was told.** Each driver found the wreck only when they were already too close to stop.
2. **Nobody in the stopped queue was told to get out.** The people in stopped vehicles are the next ones to be hit, and a bus full of sleeping passengers is a trap.

This is not rare. According to MoRTH, *Road Accidents in India 2025*, published December 2026:

| Figure | 2025 |
|---|---|
| Deaths in fog and mist | **17,015**, up 12.6% from 2024 |
| Deaths in rear-end crashes | **44,114**, the largest collision type, up 17.9% |
| Deaths in crashes into parked vehicles | **4,716** |
| Share of road deaths linked to over-speeding | **70.4%** |

**Fog turns a legal speed into over-speeding.** At 50 m visibility, even 60 km/h is faster than a driver can stop within what they can see.

**Why this theme.** In 2024 rural areas had 70.8% of India's road deaths, and over-speeding was linked to about 70% of crashes. A rural road or highway is deadliest where the safe speed changes and the driver cannot see it change: a fog bank, a queue stopped beyond a bend, an unlit tractor-trolley, a village where the highway becomes a street. RoadSetu tells the driver the safe speed for the kilometre ahead before they can see why.

## 2. Solution overview: what RoadSetu does

**One loop, not a list of features.** Someone sees trouble: a toll clerk, a patrol, a camera, a driver's voice, a phone that stops hard. RoadSetu decides how far to trust it. The 1 km block signal changes. Every driver behind hears it in time, in Hindi, without looking. The next report, or the absence of one, keeps the signal honest. Everything below is one part of that loop.

RoadSetu has four screens, all live on the same signals:

| Screen | For | What it does |
|---|---|---|
| **Setu Cab** | Drivers of a truck, bus, car, two-wheeler or tractor | One big signal and a spoken sentence. A tone comes before every instruction, so the driver knows how serious it is without looking. Voice-first while moving. |
| **Setu Control** | Highway control room (NHAI, UP police, 1033) | Block signals for both carriageways. Proposals that wait for a person's decision. Live speed compliance and a **speed-hotspot map**: where to send the patrol or put the next camera. A full audit log. |
| **Setu Reporter** | Toll staff, patrol, citizens | A report in two taps. Staff reports need a code; citizens' reports are medium trust. |
| **Setu Feed** | Signboards, map apps, alert systems | An open JSON feed, a variable-message-sign preview, and the public alert as CAP 1.2 XML plus SMS. |

**The three things that matter most:**

1. **The truck you can't see, announced before you see it.** A stopped vehicle turns its own 1 km block and the two blocks behind it red, and the block before that yellow. Every phone behind hears *"खतरा आगे"* ("danger ahead"). It also hears a distant warning up to 5 km out: *"Danger 3.3 km ahead · vehicle stopped"*. Inside the red zone, the speed steps down 40 → 30 → 20 km/h towards the hazard, as in work-zone practice (IRC:SP:55), instead of one sudden drop.
2. **After the stop: get out, behind the barrier.** If a phone has been stopped for 10 s in fog, or creeping in a stop-and-go queue, the cab drops everything else and says one thing. Hazard lights on. Everyone out by the left door. Go behind the crash barrier, never stand behind the vehicle. For a bus: get the passengers out. 112 is one tap. Almost every fog project warns the vehicle that is still moving. This one also protects the people who have already stopped.
3. **Every phone near the crash, not only app users.** A confirmed red zone becomes a **proposed** public alert in the format of India's SACHET alert system (CAP 1.2). SACHET can send it by cell broadcast and SMS to every phone in the area, including basic phones and locked screens. A person approves it first. Example SMS, 157 characters, one message:
   > RoadSetu ALERT: Yamuna Expwy km 127-130 Noida ki taraf: KHATRA, vahan ruka hai. Uske paas 20 km/h, doori rakhein. Rukna pade to sab railing ke peeche jayein.

   (Roughly: "Danger towards Noida at km 127–130: a vehicle has stopped. Near it, keep to 20; keep your distance. If you have to stop, everyone behind the railing.")

| Driver, approaching | Driver, stopped in the queue | Rural road: a bazaar ahead | Control room |
|---|---|---|---|
| ![Cab: slow to 30, danger 3.3 km ahead](docs/img/cab-slow.png) | ![Cab: stopped, get out behind the barrier](docs/img/cab-stopped.png) | ![Cab on a rural road: a bazaar 400 m ahead, trucks keep to 30](docs/img/cab-village.png) | ![Control: block strip, decisions for a person, public alert issued](docs/img/control.png) |

**Three things a map app cannot do, because they need trust, not just location:**

- **Green needs someone who can see.** On 16 Dec 2025 traffic was moving fast right up to the wreck, so "traffic is flowing" proved nothing. With fog watch on, moving phones alone can never turn a block green. Green needs a visibility of 200 m or more, reported by people, or a toll or patrol clear. Until then the block stays grey, *"nobody has reported how far they can see"*.
- **Every driver is a fog sensor.** Pilots report what they see to the tower (a PIREP). RoadSetu does the same on the road. On a grey or yellow block it asks once, out loud: *"Kitni door tak dikh raha hai? Boliye: pachaas, sau, ya do sau."* ("How far can you see? Say fifty, a hundred or two hundred.") The driver answers by voice or with one of four big buttons. One answer makes the block yellow and unconfirmed. A second driver's answer confirms it. It asks at most once every 5 km and 5 minutes, and never while the block is red.
- **An alert that expires on time.** A forwarded WhatsApp message about fog lives for days and keeps scaring people after the road has cleared. Every public alert has its own page with a deadline: *"Valid until 05:02 IST"*. When the zone grows, the alert is revised but **the deadline does not move**. Five minutes before it, if the road is still red, the control room is asked whether to extend it by 20 minutes; nobody answering means it expires. When the road is reported clear, the alert is withdrawn with a CAP *Cancel*, and the same link now says *"This alert has ended. Please do not forward it."*

**It is also for every day, not only for fog.** The same red protects against a truck broken down in the lane at night, all year round. On rural roads the road authority also enters its villages, schools, markets and sharp bends once. Their lower limits (lower still for trucks, and after dark) reach the cab 500 m before each one. That is the moment a driver must come down from highway speed.

**It watches your speed, not your screen.** If the driver stays above the advised maximum for 4 seconds (block, village, fog or posted limit, with a small margin), the cab says one short sentence: *"Speed zyada hai. Yahan tees tak."* It speaks at most once every 30 seconds, and never while the driver is already braking. **In a dead zone it keeps working.** The app opens without network. Villages and bends still come from the saved map, using the last known position and speed. A danger heard before the signal dropped stays on screen with its age. Silence never means "all clear".

**It tells the road authority where to act.** The same phones show where drivers break the limit that applied to them: the posted or fog-season limit, the fog advice, or a village, school or bend. Setu Control maps the share of moving time over the limit for each kilometre and direction over the last hour. It lists the stretches to act on first, each with a measure to match: rumble strips and a camera at a school, chevrons before a bend, a patrol where fog advice is ignored. An authority learns where its next camera should go **before buying it**. Only per-kilometre totals are kept, for one hour. Only app users are counted, so it guides patrols and engineering; it is not evidence for a fine.

![Setu Control speed hotspots on the rural road: the school zone near Banat and a stretch where fog advice is ignored stand out, each with a measure to match](docs/img/hotspots.png)

Before a trip, the cab shows the road ahead. After it, a trip report shows the warnings received and the share of time spent within the advised maximum. The fog-season limits are built in: on the Yamuna Expressway, from 25 Nov to 15 Feb (the 2026–27 order), light vehicles drop from 100 to 75 km/h and heavy vehicles from 80 to 60. A green block in January therefore says 75, not 100.

### How it compares to what exists today

| What exists | What it does well | What it misses | RoadSetu |
|---|---|---|---|
| **Fixed signs, VMS gantries, toll-plaza announcements, the fog-season speed cut** (NHAI, YEIDA) | Official, seen by everyone | Fixed places (a gantry about every 20 km), one message for the whole road, nothing between plazas | Gives every kilometre its own live signal, and feeds the same signal to the gantries (Setu Feed) |
| **Highway traffic management systems** (cameras about every km on equipped corridors) | Sees incidents | The picture goes to a control room, not into the vehicles behind | Cameras and patrols are its high-trust senders; their report reaches the cab in under a second |
| **Map apps** (fog warnings on some routes, accident-prone-spot alerts in some cities) | Huge reach | No confirmed, carriageway-level "vehicle stopped 2 km ahead"; nothing for people already stopped; no human approval; smartphones only | Trust rules, step-down speeds, after-stop advice, approved public alerts to every phone |
| **Phone-to-phone hard-brake warning apps** (several student and research projects) | Very fast relay between app users | Anyone can trigger them; only app users benefit; no human approval; nothing after the stop; mostly expressways | Same speed of relay, plus trust, plus a person, plus alerts to phones without the app, plus village and bend limits on rural roads |
| **Collision-warning sensors in new cars** (radar, automatic braking) | Works in fog for that one car | Rare on India's trucks, buses, two-wheelers and older cars | Works on any phone, today |
| **Roadside fog sensors and warning lights** | Measures fog on the spot | Cost and upkeep at every site, so few sites | Uses those readings where they exist; phones and staff cover the rest |

## 3. How it works

### The rules (code decides, AI only words)

Every signal comes from fixed, unit-tested rules in [`packages/brain`](packages/brain). No AI model ever sets a signal or a speed.

| Rule | What it does |
|---|---|
| **Blocks, like a railway** | Each carriageway is cut into 1 km blocks. Each block has one state: 🟢 clear, 🟡 slow, 🔴 danger, 🟣 hold, or ⚪ no data. |
| **Speed from physics and policy** | Max speed = the lowest of three: (a) the speed at which you can stop within 70% of the visibility (reaction time 2.5 s; road friction 0.35 for cars, 0.30 for two-wheelers, 0.25 for heavy vehicles); (b) the fog policy band (100–200 m: 60 light / 50 heavy; 50–100 m: 40 / 30); (c) the posted limit for the season. |
| **Under 50 m, no number** | No safe speed exists, so the block goes to 🟣 hold. A convoy at the nearest toll plaza upstream is proposed, and a person approves it. |
| **Trust, not crowds** | Toll staff, patrol and cameras are high trust. Driver voice, helpline calls, auto-flare (a phone's hard stop) and slowdowns from probe phones are medium trust: they need two different senders. Weather models are low trust and never change a signal on their own. |
| **Never a stale green** | Evidence expires after 20 minutes. In fog watch, a block with no fresh evidence is grey, never green. Danger clears only when toll staff or patrol report the spot clear. |
| **Green needs visibility evidence** | In fog watch, moving traffic is not proof that the road is safe. A block turns green only with a reported visibility of 200 m or more (two drivers, or one high-trust sender) or a staff clear. |
| **Drivers report visibility** | Spoken or tapped answers to *"how far can you see?"* are medium-trust visibility readings: one makes a block 🟡 unconfirmed, two from different drivers confirm the number. Each phone can report at most once every 2 minutes. |
| **Alerts expire on time** | A public alert lives 20 minutes. Revisions never move the deadline. Extending needs a person's approval, asked 5 minutes before the deadline; an unanswered request lapses. A withdrawal is a CAP *Cancel* and the alert page turns grey. |
| **Slow to relax** | A worse state applies at once. A better state must hold for 10 minutes first, so the signal does not flicker. |
| **Virtual tail-light** | If a slower vehicle ahead in your lane is too close to stop for in this fog, your phone warns you, even if no one has reported anything. The idea comes from aircraft collision avoidance (TCAS). |
| **A person decides** | Convoys, public alerts and fog watch are only proposed by the rules. Nothing reaches drivers until an officer approves it. |

### Architecture

```mermaid
flowchart LR
  subgraph Sources
    T[Toll staff / patrol<br/>staff code]:::hi
    C[Cameras]:::hi
    V[Driver voice<br/>auto-flare · probes]:::mid
    P[Citizen / helpline]:::mid
    W[Airport weather<br/>METAR]:::lo
  end
  T & C & V & P --> B[Signal brain<br/>blocks · trust · expiry]
  W -->|rule: fog risk| Q
  B --> Q[Proposals<br/>convoy · public alert · fog watch]
  Q -->|officer approves| O((Setu Control))
  B -->|WebSocket| Cab[Setu Cab<br/>tone + Polly voice]
  O -->|approved| SNS[Amazon SNS] --> SMS[SMS · email · CAP 1.2<br/>to SACHET gateway]
  O -->|approved| AP[Alert page<br/>expires on time]
  B --> F[Setu Feed<br/>JSON · VMS · CAP]
  GPS[Phone GPS] -->|road line: Amazon Location<br/>or OpenStreetMap| B
  Bed[Amazon Bedrock] -.drafts only.-> O
  classDef hi fill:#e6f4ea,stroke:#1e7e34;
  classDef mid fill:#fff4d6,stroke:#b8860b;
  classDef lo fill:#eee,stroke:#888;
```

### Where AWS fits (Mumbai, ap-south-1)

Every AWS piece is optional. The same code runs on a laptop with no AWS account, using the phone's own voice and rule-written text. One CloudFormation template, [`infra/roadsetu.yaml`](infra/roadsetu.yaml), deploys everything; see [`infra/DEPLOY.md`](infra/DEPLOY.md).

| Service | Why it is here |
|---|---|
| **Amazon Polly** (Kajal, neural) | Speaks every fixed instruction in natural Hindi and Indian English. Many low-cost Android phones have no usable Hindi voice of their own. If Polly fails, the phone's voice takes over. |
| **Amazon Location Service** (Routes v2) | Gives the real centreline of the expressway. A phone's GPS fix is placed on it to find its km and carriageway, so a real drive works, not only the demo. Without AWS, the OpenStreetMap centrelines in [`apps/server/road`](apps/server/road) do the same job. |
| **Amazon SNS** | When an officer approves a public alert, it is published once to every subscriber type. SMS subscribers get the 160-character text, email subscribers get the text and a CAP link, and HTTPS or SQS subscribers (an alert gateway, a state control room) get the CAP 1.2 XML. |
| **Amazon Bedrock** (Nova Lite) | Writes drafts for a person, never a signal: (1) the wording of a fog-risk proposal, where the rule, using Agra and Delhi airport weather, decides whether to propose; (2) a shift handover from the audit log; (3) mapping a driver's unmatched words to one of five fixed voice commands, or to none. |
| **Amazon EC2 + CloudFront** | One small server in Mumbai behind CloudFront. CloudFront gives HTTPS (phones allow GPS and the microphone only on HTTPS) and carries the live WebSocket updates. |

**Why one server and not Lambda functions and a database?** A block's signal depends on every report and every phone on that stretch *together*. That includes the trust rules (two senders), hysteresis and the protected blocks behind a hazard. So the whole stretch is recomputed in one place, in memory, within 150 ms of a change. Splitting it into functions would put a database round-trip between each phone and its warning. The load test shows one small instance is enough: 1,500 phones with every driver behind a stop warned within 0.11 s. When a state goes live, the scale-out is one process per stretch of road, not a redesign. **Why AI only for words:** a language model can be wrong, so it never sets a speed or a signal. Bedrock writes drafts that a person approves, and the rules in `packages/brain` decide everything a driver hears.

## 4. Setup and run

### On your laptop (no AWS account needed, about 2 minutes)

```bash
git clone https://github.com/meenakshisatpathy20-del/ROADSETU-IIT-MADRAS.git
cd ROADSETU-IIT-MADRAS
npm install
npm run local
```

This needs Node 20 or later. Open <http://localhost:8080> and press **▶ Run the foggy morning**. To be a driver, scan the QR code with a phone on the same Wi-Fi, or open <http://localhost:8080/cab>. Each visitor gets a private sandbox with its own staff code.

To run the tests:

```bash
npm test
```

### On AWS

```bash
aws cloudformation deploy --region ap-south-1 --stack-name roadsetu \
  --template-file infra/roadsetu.yaml --capabilities CAPABILITY_IAM \
  --parameter-overrides StaffCode=CHOOSE-A-CODE AlertEmail=you@example.com
```

Full steps, including costs and how to remove everything: [`infra/DEPLOY.md`](infra/DEPLOY.md).

### Walkthrough: one foggy morning, step by step (about 5 minutes)

**Step 1. Start the morning.** On **Home**, press **▶ Run the foggy morning**. It is 04:10 on 16 Dec 2025 at milestone 127. The control room switches on fog watch, so every block goes grey: nobody has said how far they can see yet.

**Step 2. Let the drivers answer.** Open **Setu Cab** (a phone on the same Wi-Fi can scan the QR code). On a grey block the cab asks *"Kitni door tak dikh raha hai?"*. Tap **50–100 m**. The cab thanks you, and the block turns 🟡 with *"one report, unconfirmed"*. The simulated drivers answer too, so the stretch fills in: yellow where they see 70 m, still not green anywhere.

**Step 3. The crash.** At 04:30 a car stops at km 127. Phones behind it hear the distant warning (*"Danger 3.3 km ahead"*), then red, then 40 → 30 → 20 km/h. Drive into the queue as a bus: after 10 s stopped, the cab says to get the passengers out, behind the barrier.

**Step 4. A person approves the public alert.** In **Setu Control**, the 📣 proposal waits. Approve it. Open **alert page (forwardable)**: a red card says *"Valid until 04:52 IST · 20 min left"*. Open **CAP 1.2 XML** to see the same alert with `<expires>` and the page link in `<web>`.

**Step 5. Watch the deadline hold.** The alert follows the road, but it never quietly stretches its own life:

| Time (example) | What happens | Deadline |
|---|---|---|
| 04:32 | Officer approves. CAP *Alert*, revision 1, km 125–128 | 04:52 |
| 04:39 | A second hazard grows the zone. CAP *Update*, revision 2, km 125–129 | **04:52 (unchanged)** |
| 04:47 | 5 min before the deadline, road still red: Control is asked *"Extend it by 20 min?"* | 04:52 |
| 04:48 | The officer approves the extension. CAP *Update*, revision 3 | 05:12 |
| 05:05 | Toll staff report km 127 clear; the officer presses **withdraw**. CAP *Cancel* | ended 05:05 |
| 05:06 | Anyone opening the forwarded link sees a grey card: *"This alert has ended. Please do not forward it."* | – |

If nobody answers the extension question, the alert simply expires at the deadline. Silence never extends an alert.

**Step 6. The rural road at night.** On **Home**, choose **🚜 Rural road at night**: a tractor-trolley with no tail-lights on the Shamli → Muzaffarnagar highway, a two-way road with no cameras. Drive it as a truck: 500 m before the Butrara market zone the cab says *"Aage bazaar. Speed tees tak rakhein"*. That is 30 km/h for trucks and, after dark, for everyone. Then open **Setu Control** and scroll to the speed hotspots: the kilometres where drivers broke their limit, and a measure for each.

**Step 7. Everyone else.** Open **Setu Feed** for the signboard, the JSON feed and a basic phone receiving the SMS. Open **Setu Reporter** to report as a citizen (medium trust) or, with the staff code, as toll staff.

**Tear down.** Locally, stop `npm run local`. On AWS, delete the stack, then check that nothing is left:

```bash
aws cloudformation delete-stack --region ap-south-1 --stack-name roadsetu
```

```bash
aws cloudformation describe-stacks --region ap-south-1 --stack-name roadsetu
```

The second command should say the stack does not exist. [`infra/DEPLOY.md`](infra/DEPLOY.md) lists what the stack creates.

### Try it on a real phone (GPS)

GPS mode works without AWS, on both roads, using OpenStreetMap centrelines.

1. Serve over HTTPS (phones allow GPS and the microphone only there): the AWS deploy, or a tunnel to your laptop.
2. Open **Setu Cab** and choose **📍 Real drive (GPS)**. Allow location.
3. On the Yamuna Expressway or the first 20 km of the Shamli → Muzaffarnagar highway, the cab shows your km and carriageway within a few seconds. Anywhere else it says you are off the road, and nothing is sent.
4. Say *"aage kya hai"* ("what's ahead?") and *"sau meter"* ("a hundred metres") to test voice.
5. Turn on airplane mode for 30 s: the cab says *"signal lost"* once and keeps the last known danger with its age.

## 5. Data and components (with costs)

Every number in this project is one of four kinds, and is labelled as such.

| Kind | Examples | Source |
|---|---|---|
| ✅ **Official** | Fog deaths 17,015 (2025); rear-end deaths 44,114; over-speeding 70.4%; expressway 165.5 km with toll plazas at km 38, 95 and 150; fog-season limits 75/60 | MoRTH, *Road Accidents in India 2025* (Tables 1.5, 3.8); YEIDA; Gautam Buddh Nagar traffic police (as reported) |
| ✅ **Measured from public data** | Lucknow airport (VILK) visibility fell from 1,200 m to under 50 m between 00:00 and 03:30 on 16 Dec 2025, while Delhi airport read 1.2–1.5 km. **Airport weather misses road fog**, so RoadSetu signals from the road itself. | METAR archive, Iowa Environmental Mesonet |
| 🧮 **Calculated** | Stopping-sight speeds and step-down speeds | Formulas in [`packages/brain/src/speed.ts`](packages/brain/src/speed.ts), unit-tested |
| ✅ **Open map data** | The Yamuna Expressway centreline (165.2 km) and the Shamli → Muzaffarnagar highway centreline, and the villages along it (Banat, Butrara) | OpenStreetMap contributors (ODbL), checked by reverse geocoding every kilometre. The school, market and bend zones on the rural road are **examples**: OpenStreetMap maps none on this road, and a road authority would enter its own. |
| 🎭 **Simulated** | The 70-vehicle fleet, the replay, the compliance percentage | [`apps/server/src/sim.ts`](apps/server/src/sim.ts). Simulated vehicles obey the advice 60% of the time. Always labelled **simulated** on screen. |

**What it costs to run.** RoadSetu adds no hardware to the road. It uses the phones already in vehicles, the reports that toll staff and patrols already make, and the public-alert channels that already exist.

| Item | Cost | Note |
|---|---|---|
| One server for the 60 km pilot (EC2 t3.small, Mumbai) | about $16 a month (≈ ₹1,400), **≈ ₹23 per km per month** | Handles 1,500 phones at once (load test below). CloudFront, Polly and Bedrock add cents at pilot volume. |
| Existing highway ATMS (cameras every km, sign gantries every 20 km) | NHAI's benchmark for operations and maintenance alone: **₹23,720 per km per month** | NHAI ATMS circular. RoadSetu does not replace ATMS: its cameras and patrols are RoadSetu's high-trust senders. |
| SMS and cell broadcast to phones without the app | the partner's existing rates | Sent under the road authority's own DLT registration, or through SACHET. |
| Phones, drivers, toll staff | ₹0 extra | No device to buy, no account, no login. |

**Standards it follows, rather than inventing its own:**
- The step-down speeds inside a red zone (40 → 30 → 20 km/h) follow work-zone practice in IRC:SP:55.
- Public alerts are CAP 1.2, the format of NDMA's SACHET system.
- Stopping-sight speeds use the reaction-time and friction approach of the IRC geometric design codes.
- Under 50 m visibility no number is given, only "hold and convoy". Any number there would invite false confidence.

**The replay is a reconstruction, not a recording.** It asks: *what if RoadSetu had been running that morning?* The crash time, place, carriageway and sequence follow the press reports. The cameras, patrol and phones in the replay are simulated.

## 6. Results: tests, conditions, numbers and where it fails

**Tests:** 95 automated tests, all passing:
- **65** on the signal rules: speed physics, trust, expiry, hysteresis, step-down speeds, the distant signal, seasonal limits, village and school zones, the over-speed reminder, speed hotspots, hard stops for heavy vehicles, CAP and SMS format, GPS-to-km, the fog rule that traffic speeding into fog never turns a block green, and visibility words in Hindi, Hinglish and English, and the public alert's speed always matching what the cab says near the stopped vehicle.
- **30** on the server: the 16 Dec replay, the convoy and public-alert approvals, the alert deadline (revisions keep it, extensions need approval, withdrawal sends a CAP *Cancel*), driver visibility reports, the after-stop advice, the rural night, the hotspot map, GPS on both OpenStreetMap road lines, the fog-risk rule on real Indian METARs, and the impact simulation.

A browser run also drives every screen end to end: Home, Cab (in Hindi and English, demo and GPS), Control approvals, Reporter (with and without a staff code), Feed, and the trip report.

**What the replay shows** (simulated):
- A phone 4 km behind the crash is warned at once, from a grey block: *"Danger 4.1 km ahead"*.
- In the red zone it is told 40 → 30 → 20 km/h.
- In the queue it is told to get out.
- Every phone near km 127–130 is sent the public alert seconds after the officer approves it.

**Impact simulation: the same foggy traffic, with and without RoadSetu** (`npm run impact -w @roadsetu/server`)

A vehicle stops suddenly at km 125 on one carriageway, as the first car did on 16 Dec 2025. Traffic keeps arriving at 900 vehicles an hour (65% cars, 25% trucks, 10% buses). Drivers see only as far as the fog allows. They react 1.5 s late and brake as hard as their vehicle can, using a delayed car-following model (the Human Driver Model, Treiber et al., 2006). The phones of app users post to the **real RoadSetu server code**, every 2 s, and 80% of those drivers follow what their cab says. Nothing tells the phones that a crash happened: the signal turns red only through the product's own rules, from hard stops and drivers' voice reports. Each row is the mean of 20 runs over 15 minutes, with identical traffic in every row.

| Visibility | Share of vehicles with the app | Rear-end impacts | **Severe impacts (≥ 30 km/h)** | Trucks and buses hit | First warning after the stop |
|---|---|---|---|---|---|
| 40 m | none | 72 | **48** | 46 | – |
| 40 m | 10% | 79 | **38** (−22%) | 51 | 7 min |
| 40 m | 25% | 53 | **18** (−63%) | 33 | 5.6 min |
| 40 m | 50% | 36 | **11** (−77%) | 24 | 3.8 min |
| 80 m | none | 62 | **42** | 38 | – |
| 80 m | 25% | 46 | **14** (−66%) | 28 | 6.7 min |

What it found, and what changed because of it:
- **A gap in the trust rule.** Hard stops inside slow traffic were treated as an ordinary jam, so a forming pile-up was never confirmed. In fog, two hard stops at a queue tail now confirm danger; in clear weather the jam rule still filters false alarms.
- **A gap in the auto-alert.** It needed a 0.6 g jolt, but a loaded truck or bus cannot brake past about 0.45 g, so a truck's emergency stop never raised it. Thresholds are now 0.5 g for light vehicles and 0.35 g for heavy ones.
- **Advice we tested and dropped.** Also telling app drivers, at the moment of the red warning, to open a 2-second gap at once and flash their hazard lights made things worse: severe impacts rose from 18 to 24 at 25% of vehicles with the app. Drivers who brake to open a gap get hit from behind. The cab does not say it.
- **It holds when the assumptions change** (`npm run impact -w @roadsetu/server -- --robust`; severe impacts, no app → a quarter of vehicles with it):

  | Condition | No app | 25% with app | Change |
  |---|---|---|---|
  | Base case, 40 m fog | 48 | 18 | **−63%** |
  | Only half of app drivers follow the advice | 48 | 27 | **−45%** |
  | Heavy traffic, 1,200 vehicles/h | 64 | 22 | **−65%** |
  | Light traffic, 500 vehicles/h | 29 | 10 | **−66%** |
  | Night, no fog, unlit road | 39 | 11 | **−72%** |
  | Heavy rain, wet road | 71 | 33 | **−54%** |
  | Slow reactions, 2.5 s for every driver | 129 | 105 | **−19%** |

  The weakest case teaches the most. When every driver reacts slowly, the pile-up grows before any app phone reaches the queue. That is why a single staff, patrol or helpline report, which turns the block red at once, matters as much as the phones.
- **The honest limits.** At 10% of vehicles with the app, minor bumps rise (79 against 72), because slowed app cars bunch the traffic behind them, even as severe impacts fall. With phones alone, the first warning waits until an app user reaches the queue, which took 4–7 minutes here. A toll or patrol report, or a helpline call entered in Reporter, turns the block red at once. This is a model, not a field trial: speeds, reaction times and braking are assumptions in `scripts/impact.ts`, and every one can be changed and re-run.

**Load test** (one Node process; a script plays phones that each send a position every 2 s and listen on their own socket; a patrol then reports a stopped vehicle):

| Phones on the corridor | Position replies: 99% within | Time until every phone behind the stop hears it |
|---|---|---|
| 400 | 5 ms | 0.06 s |
| 1,500 | 50 ms | 0.11 s |
| 3,000 | 3.8 s (saturated) | 0.55 s |

The first version recomputed every signal and pushed to every phone on each position. At 1,500 phones, 1 in 100 replies took up to 12 s. Now positions only mark the road "changed", one recompute runs within 150 ms for all of them, and a phone is sent a message only when its own picture changes. Messages fell from 5.5 to 0.2 per phone per second. At 60 km/h, 1,500 phones is one phone every 80 m on both carriageways of the 60 km pilot, all at the same moment. Past that, one process per stretch of road is the next step.

**Security checked:**
- A patrol report without the staff code is refused (403).
- A citizen cannot report a road "clear".
- Two fake citizen ids from one network count as one sender, so they produce only 🟡, never 🔴.

**Where it fails (honestly):**

| Situation | What works | What doesn't, yet |
|---|---|---|
| Night | The cab turns dark after sunset, and every instruction is spoken. Village and school limits drop after dark. In the impact model (unlit road, headlights about 70 m), severe impacts fall 72% with a quarter of vehicles using the app. | Fewer people report at night, so more blocks show grey. Grey is honest, but it is not help. |
| Rain and dust | Low visibility from any cause uses the same rules. Advised speeds already assume a wet road: 0.35 g braking with a 2.5 s reaction, the AASHTO design value that 90% of drivers exceed on wet pavement (Fambro et al., 2000). In the impact model with heavy rain (about 150 m visibility, wet braking), severe impacts fall 54%. | Waterlogging and aquaplaning are not reported as their own hazard yet; staff report them as a stopped-traffic hazard. |
| Rural two-lane roads | Runs on a real two-way road (Shamli → Muzaffarnagar, from OpenStreetMap) with a tractor (max 25 km/h). GPS works there. | Few cameras or patrols there; it depends on phones, and weak data slows updates. Its school and market zones are examples until a road authority enters the real ones. |
| No network | The app opens offline. It says "signal lost" once, within 20 s. It keeps a danger heard before the drop, with its age, and still gives village and bend limits from the saved map using the last speed. Tested by cutting the network mid-drive. An approved public alert still reaches phones by cell broadcast and SMS. | New hazards cannot reach a phone with no data; dead reckoning drifts after a few minutes. |
| Wrong reports | Medium-trust reports need two senders; the server decides trust. | A determined group with several phones could fake a slowdown. Patrol confirmation limits the damage. |
| Driver distraction | One big symbol, no map, tone first, no typing while moving. | **Not yet tested with real drivers in a moving vehicle.** That is the first pilot step. |
| Locked screen | Audio-only mode keeps the page alive with a black screen; public alerts reach locked phones. | A web page cannot run with the screen locked on most phones; a native app is needed. |
| SMS in India | SNS publishes the approved SMS. | Business SMS to Indian numbers needs DLT registration. In a pilot, the partner (NHAI, a state transport body) sends it under their registration. |

## 7. Demo and pitch links

**What the demo video shows, in order:** the grey road under fog watch, a driver answering *"kitna dikh raha hai?"*, the crash turning blocks red behind it, the bus told to get out, the officer approving the alert, the alert page with its deadline, the withdrawal turning the page grey, and the rural road at night with its hotspot map.

- Live demo: _link after AWS deploy_
- Demo video (≤ 2 min): _link_
- Pitch deck (≤ 10 slides): _link_

## 8. Team: who built what

**Meenakshi Satpathy**, solo: research, rules, server, web app, AWS and documents.

Built in December 2026; see the commit history.

## Credits and licence

- Fonts: Noto Sans and Noto Sans Devanagari (SIL OFL). 3D: three.js (MIT). QR codes: qrcode (MIT).
- Data: MoRTH, YEIDA, Iowa Environmental Mesonet (METAR archive), aviationweather.gov.
- Road lines: © OpenStreetMap contributors, ODbL 1.0. The expressway centreline was taken as published in the open repository github.com/Suyash2527/Fog-Crash_Shiled and checked against OpenStreetMap; the rural road was assembled from OpenStreetMap through Nominatim.
- Alert format: OASIS CAP 1.2, as used by India's SACHET integrated alert system (NDMA, C-DOT).

MIT licence: see [LICENSE](LICENSE).
