# Give every kilometre of road a safe speed, spoken inside the cab

**RoadSetu · जहाँ नज़र रुके, वहाँ सेतु देखे।** *Where your sight ends, Setu sees for you.*

*Railway-style 1 km block signals and a live safe speed for highways and rural roads, in every season: fog, rain, ice, snow, dust, night and broken roads. Hindi, English, Punjabi and Bengali. Physics sets every speed; AI agents sense, forecast and propose; a person approves anything public.*

**Live demo:** [https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com](https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com) · **Video (2 min):** [watch on Google Drive](https://drive.google.com/file/d/1Ndm3FkXX-ODBZiSan5U9vSYYUZz9jPog/view?usp=sharing) · **Pitch deck:** [open on Google Drive](https://drive.google.com/file/d/1kHdOkBu-O4Drg9mp4wBMBlMiplMswqrz/view?usp=sharing) · **Evidence and pilot plan:** [docs/EVIDENCE.md](docs/EVIDENCE.md) · **Deep dive:** [docs/DETAILS.md](docs/DETAILS.md)

> Research prototype for the IIT Madras Road Safety Hackathon 2027, **Theme 1: Safer Speeds on Rural Roads and Highways**, by Team SYNTAXERROR25. Advisory only: road signs and police instructions always come first. Every fleet number on screen is simulated and labelled 🎭.

---

It is 9 pm on the Shamli → Muzaffarnagar highway. Ramesh drives a loaded truck at the posted 50 km/h. Ahead, beyond his low beams, a tractor-trolley with no tail-lights crawls along, and near Muzaffarnagar the aloo and daal mandi spills onto the road. There is a speed board somewhere, on a pole he will not see in the dark.

His phone, in its holder, speaks first: *"Dheema vaahan, do sau meter aage."* Then, 500 m before the mandi: *"Aage bazaar. Speed bees tak rakhein."* The screen shows a road sign counting **500 m → 200 m → in zone**, with two limits: **🚗 30 · 🚚 20**. He never touched the screen.

In December the same road fills with fog. A train in fog never needs to see the train ahead, because a **block signal** tells it. A pilot never needs to see the aircraft ahead, because the tower and TCAS do. Roads have neither. **RoadSetu brings both to the road, and brings the signboard inside the cab.**

This post walks through what the driver and the road authority see, how it is built, how to run it in two minutes, what it costs, how well it works, and where it fails.

![The foggy-morning replay: grey, then the distant warning in Hindi, then red, with a live driver's phone beside the road](docs/img/replay.gif)
*The public replay on Home: blocks go grey, a distant warning is spoken in Hindi, then red blocks protect a stopped vehicle. Simulated fleet.*

## 1. The problem: a speed that was safe a kilometre ago

**Theme 1: Safer Speeds on Rural Roads and Highways.** Over-speeding is linked to **70.4% of road deaths** in India, **71.5% of deaths happen in rural areas** and **36.6% on national highways** (MoRTH, [*Road Accidents in India 2025*](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%202025.pdf), data year 2025, published December 2026: 1,84,769 deaths, the highest on record). Much of it is not reckless driving. It is a speed that was legal a kilometre ago.

- **Rural roads change speed every few kilometres**: a school, a mandi, a sharp bend, an unlit tractor-trolley. The posted limit is one number for all of it, on a board that is easy to miss at night.
- **A stopped vehicle turns every speed into over-speeding.** Rear-end crashes killed **44,114 people** in 2025, the largest collision type.
- **Winter fog turns a legal speed into over-speeding.** At 50 m visibility even 60 km/h is faster than a driver can stop within what they can see. Fog and mist killed **17,015 people** in 2025, up 12.6%. On **16 December 2025**, at milestone 127 of the Yamuna Expressway, cars and then buses drove into a crash they could not see; 13 people died (as reported).

**Theme 1, all four parts:**

| Theme 1 asks for | RoadSetu gives |
|---|---|
| 🚦 **Speed management** | A live safe speed for every 1 km and every vehicle (car, two-wheeler, truck, bus, tractor, school van), from stopping distance on wet, snow or ice, the IMD fog bands and Safe System limits (30 at schools and markets, 50 through villages, 70 on undivided roads). Spoken in the cab; it only ever goes down. |
| 🛠️ **Road design** | **Speed hotspots**: each kilometre where phones show most moving time over the limit becomes a decision card with the matching low-cost fix and its IRC code: rumble strips and transverse bars (IRC:99), solar road studs, solar-blinking chevrons on bends (IRC:67), solar edge studs (IRC:SP:84), school and market zone signs. Rough cost **₹0.5–4 lakh per site, against ₹50–100 lakh for one VMS gantry**. |
| 👮 **Low-cost enforcement** | Each hotspot card also names the enforcement step and its timing, so a district's few interceptor vehicles go where they count: at school opening and closing times, on market days and after dark, a speed gun before a bend for two weeks then a recheck. It also names the busiest 5 minutes of over-speeding in the last hour and who did it (e.g. *peak 22:40–22:45 IST · mostly cars, avg 48 in a 40 limit*). When most of it is after dark, the fix adds solar road studs and retro-reflective chevrons. Patrols are proposed to an officer, never sent automatically. No new cameras: toll staff, panchayat roadside posts (one-digit SMS) and phones already on the road are the sensors. |
| 🌙 **Signage and night visibility** | The signboard is spoken inside the cab for each kilometre, so no pole has to be found at night or in fog. Unlit roads get a lower speed from low-beam stopping distance (car 45, truck 40 km/h). We checked OpenStreetMap on 22 Dec 2026: none of the 225 road segments of the Shamli–Muzaffarnagar road carries a `lit` tag, so the cab assumes no street lights at night and says so ([`osm-lit.ts`](apps/server/scripts/osm-lit.ts)). A slow tractor-trolley shows as a "virtual tail-light" to the vehicles behind it, **even with no phone on it**: when two or more cars with the app brake hard to the same crawl with no zone to explain it, RoadSetu infers *"Unlit slow tractor or cart (~18 km/h) · inferred from braking ripple"*, slows that block and warns cars further back. If the held-up cars come to a stand, it reads as stopped traffic (0 km/h) instead. The same signal drives roadside digital boards. |

**What about a road with no smartphones?** Protection here is one-sided on purpose. The tractor-trolley needs no app. One registered roadside post at a dhaba or panchayat sends an SMS (`DHUND 50`, or `1` for a stopped vehicle), or one truck driver with the app sees the slow vehicle. That turns the block red, and every fast car, bus and truck coming from behind is warned: the vehicles that cause fatal rear-end crashes. Basic phones get the warning by SMS, and any driver can text **SAFE** (or `SAFE TRUCK`) to the same number and get the live road back in one SMS, e.g. *"Shamli-Muzaffarnagar LIVE: km 7-11 dhundh ~60m (max 30), km 9 dheema tractor (max 30). Surakshit chalein."* Roadside boards show it to everyone.

![Setu Control, roadside posts: the text SAFE TRUCK sent from a basic phone, and the reply "Shamli-Muzaffarnagar LIVE: km 7 dheere (max 30), km 7-11 dhundh ~60m (max 30). Surakshit chalein. -RoadSetu"](docs/img/sms-safe.png)
*Any basic phone texts **SAFE** (or SAFE TRUCK) and gets the live road back in one SMS, under 160 characters.*

**Who it protects:** drivers of cars, trucks and buses; two-wheeler riders (by vibration, when a helmet blocks the voice); tractor crews on rural roads; and people who carry no app at all: **schoolchildren and market crowds** (zone limits), **the crew of a stalled vehicle** (red blocks behind it, and "get out behind the barrier" advice), and **every phone near a crash**, through a public alert that a person approves.

## 2. What it shows: one number for this kilometre, said out loud

**Two ideas, one system.**

| The idea | From | What RoadSetu does with it |
|---|---|---|
| 🚆 **Block signals** | Railways: a red signal protects the block behind a stopped train | Each carriageway is cut into **1 km blocks**, each with a live signal and a speed. A stopped vehicle turns its block and the two behind it red; the speed steps down **40 → 30 → 20**. |
| ✈️ **Reports and traffic warnings** | Aviation: pilot reports to the tower; TCAS | Drivers answer *"Kitni door tak dikh raha hai?"*; two drivers who agree set the stopping-sight speed for that km. A **virtual tail-light** warns of a slow vehicle before it is visible. |
| 🪧 **The signboard comes to you** | — | No pole to find. The cab **speaks the speed for your km**, shows it as a road sign, and nudges only the driver who is above it. |

### Who uses it, and when

| Who | When | How | What they need |
|---|---|---|---|
| 🚚 **Truck, bus and car drivers** | Every trip, mostly night drives and winter mornings; it matters most when fog rolls in or something stops ahead | Open the link once, tap **Start trip**, put the phone in its holder. After that it is hands-free: it speaks the speed for each km, counts down zones, and asks *"Kitni door tak dikh raha hai?"* in fog. The driver answers by voice: *"pachaas"*, *"gaadi ruki hai"*. | Any smartphone with a browser; it can be installed like an app. No sign-up. |
| 🏍️ **Two-wheeler riders** | Same as drivers | The phone vibrates through the pocket or mount when the speed drops; there are no words to hear under a helmet. | A phone with vibration |
| 🧑‍🤝‍🧑 **Co-passenger** | While the vehicle moves | Taps the large buttons (visibility, stopped vehicle, camera fog reading), so the driver never touches the screen. | The same phone |
| 🏪 **Roadside posts: panchayat office, school gate, dhaba, petrol pump, PHC** | When fog starts, or a vehicle breaks down in front of them, at any hour | Sends one SMS from a basic phone, e.g. `DHUND 50` or *"truck kharab khada hai"*. It gets a Hindi reply. Each post is registered once to its km. | A basic phone, no internet |
| 🚐 **School van driver** | The 7 am school run, which is the foggiest hour of a north Indian winter, and the 1–3 pm run home | Picks **🚐 School van** once. The cab never goes above **40 km/h** (the CBSE school-bus speed-governor rule), steps down to 30 in fog where a car may do 40, and says *"bachche saath hain"* before every speed. | The same phone link |
| 🏫 **School principal** | The evening before and early on a foggy morning; once a week | Gets the **dawn fog notice** by SMS when the forecaster sees dense fog before the school run (vans under 30, leave 30 min late, the district's order comes first). Gets a **weekly report per van**: minutes over the safe speed, warnings heard. Opt-in; never per child, no live tracking. | A basic phone |
| 🖥️ **Control-room officer (NHAI, state PWD, highway police)** | A shift desk, all year; busiest on fog nights and after a crash | Watches the block strip in **Setu Control**, approves or rejects each proposal (patrol, public alert, fog watch), asks the Setu agent *"Assess corridor risk"*, and sends the patrol. Nothing public goes out without this person. | A browser and the staff code |
| 🪧 **Digital signboards, map and fleet apps** | All the time, automatically | Read the open feed (`/api/feed`, CAP alerts) and show the same speed for that km as the cab does. | The feed URL |
| 🚶 **People with no app: schoolchildren, market crowds, a stalled vehicle's crew** | When drivers pass their school, mandi, or stopped vehicle | Nothing to do. Drivers slow down because of zone limits (a school gate drops to **25 km/h for every vehicle in school hours**) and red blocks behind the stopped vehicle; the crew hears "get out behind the barrier". | Nothing |

### Will they keep using it? Three honest objections

| Who | Why they might stop | What the build does about it |
|---|---|---|
| 🚚 **Ramesh, truck driver** | **Too many voices.** A voice every km for 200 km gets muted in 15 minutes. | It speaks only when something changes: a new speed, a hazard ahead, a zone 500 m away, or over-speeding for 4 s (at most once every 30 s). A steady green road stays silent. **🔕 Quiet mode** goes further: routine updates only flash on screen; warnings and hazards are still spoken. |
| | **Battery, and phone calls.** A screen kept awake drains the battery, and a call hides the page. | **🔋 Audio-only** switches to a black screen while the voice keeps going. It turns on by itself when the battery falls to 20% and the phone is not charging. After a call, RoadSetu takes the screen lock back and repeats the current instruction once. |
| | **He won't install an app for one road.** He already runs maps, FASTag and music. | **He doesn't have to.** Any app he already opens can ask for the safe speed at his spot: `GET /api/speed?km=127.4&dir=down&kind=truck`, or `?lat=…&lon=…` (matched to the road line). Digital signboards and gantries read `/api/feed`. Public alerts are CAP 1.2, the format SACHET cell broadcast takes (India's cell broadcast went live nationwide on 2 May 2026). Integration with NHAI's Rajmargyatra, Mappls or a fleet tracker is a pilot conversation; it has **not** been done. |
| 🏪 **Dhaba owner, roadside post** | **No reason to text after day 3.** They won't remember `DHUND 50` every foggy morning. | **RoadSetu asks them.** When the fog forecaster sees dense fog likely, or fog watch is turned on, each post gets one SMS: *"…ke paas dhund hai? 1 = saaf, 2 = halki, 3 = ghani"*. A one-digit reply is enough. Posts are asked at most once every 6 hours. Each post's monthly count ("12 reports · 9 confirmed by another source") is shown in Setu Control as thanks for the panchayat and the district road safety committee. Real texts need an SMS gateway (`SMS_OUTBOUND_URL`); the demo shows them in an outbox. Paid incentives are a pilot decision. |
| 🖥️ **Control-room officer** | **Fear of blame.** They won't approve a public alert if a false alarm lands on them. | **[SOP RS-ALERT-01](docs/SOP.md)** is on the approval screen. They tick two required checks (two independent sources agree; the alert is advisory, expires in 20 min and will be withdrawn), plus an optional "patrol asked to verify", and can add their officer ID. The checklist is written into the audit log with the approval. The server refuses a public alert without it. The SOP is a draft for the authority to adopt; it is not a legal protection by itself. |

### School vans: the 7 am run is the foggiest hour

On 19 January 2017 a school bus in Etah, Uttar Pradesh, was hit head-on by a speeding sand truck in dense fog. At least 15 children were killed, and the school had opened despite the district magistrate's order to close for the weather. CBSE then restated its rule that every school bus carries a speed governor set to **40 km/h**. Winter school runs start at about 7 am, the hour when north Indian fog is densest. RoadSetu treats a school van as its own kind of vehicle, with four pieces built on what the cab and the control room already do:

| | What it does | Built on |
|---|---|---|
| 🚐 **School van in the cab** | Never above **40 km/h**, even on a 100 km/h expressway. In fog it steps down with the heavy vehicles: **30** where a car gets 40. Every spoken speed starts with *"Bachche saath hain"* (children on board), and a slim banner says so on screen. Stopped in fog, it says *"get the children out by the left door, holding hands"*. | The per-vehicle speed rules |
| 🏫 **School-hours zones** | A school-gate zone drops to **25 km/h for every vehicle** from 7 to 9 and 1 to 3, Monday to Saturday, and relaxes after. The cab says *"school time: children at the gate"*. The hours are defaults; the district enters each school's real timings (fog orders often move them to 10–3). | Zone limits |
| 🌫️ **Dawn fog notice** | When the fog forecaster sees dense fog likely before the school run (03:00–07:30) or the evening before (18:00–22:00), each principal and van driver gets one SMS a day: *"Kal subah aapke raaste par ghani dhund ki sambhavna. School van 30 km/h se upar na chalein, 30 min der se niklein. Zila prashasan ka aadesh aaye to wahi maanein."* It never closes a school; the district's order comes first. | The forecaster and the roadside-post SMS |
| 📋 **Principal's weekly report** | Per van: driving minutes, minutes over the safe speed (and by how much), warnings heard, last 7 days. Opt-in by the school; per van, never per child; no live location for anyone. | The over-limit log behind the hotspots |

| The cab of a school van | Setu Control: schools, the notice, the weekly report |
|---|---|
| ![School van cab: children on board, never above 40; fog watch, not above 30](docs/img/cab-schoolvan.png) | ![School vans panel: five schools (four from OpenStreetMap, one example), the dawn fog notice texts, and a van's weekly report](docs/img/control-schools.png) |

**Which schools.** [`osm-schools.ts`](apps/server/scripts/osm-schools.ts) finds the schools within 1 km of the rural road in OpenStreetMap. It maps 11 within 2 km, all in the two towns at the road's ends: Kisan Inter College at Shamli (km 0), and Jain Boys Inter College, Holy Angels Convent School and Mahamana Malviya Inter College in Muzaffarnagar (km 39.6). The village schools in between are not mapped yet, so one example ("Primary school, Banat") stands for them. Principals' and van drivers' numbers are placeholders until the district registers them. The Yamuna Expressway is access-controlled, with no school gates on it, but the 40 km/h cap still holds for any school bus on it.

### In the cab

| A market on a rural road, for a truck | Approaching a crash in fog | Stopped in the queue |
|---|---|---|
| ![Cab at night, fog watch on: Butrara market 100 m ahead, the 500 m, 200 m, in-zone countdown, car 30 and truck 30](docs/img/cab-zone.png) | ![Cab: slow to 40, a stopped vehicle 3.3 km ahead, red blocks after it](docs/img/cab-slow.png) | ![Cab: stopped, get out behind the barrier](docs/img/cab-stopped.png) |
| *The road sign counts down **500 m → 200 m → in zone** with **both limits**; the line under the speed says **why** ("Fixed zone limit").* | *The distant warning comes kilometres early; the four "signals ahead" lamps show what is coming.* | *Stopped for 10 s in fog: hazard lights, out by the left door, behind the crash barrier, 112.* |

**Two numbers, the same size.** The advised speed is the road sign on the left; your own speed is the dark dial beside it, just as large, and it turns red when you are more than 5 km/h over. One glance compares them. On a laptop half-screen or a phone on its side, the words move to the right:

![Cab in a wide window: the 40 sign and your speed 40 side by side, then "slow, visibility about 67 m" and why](docs/img/cab-wide.png)

**The tractor nobody can see.** At night on the rural road a tractor-trolley has no tail-lights and no phone, and no camera watches the road. The cars ahead of it brake to its speed; when two or more phones in the same place drop to the same low speed, the server infers a slow vehicle there and warns every driver behind it, 700 m early, in Hindi. If it stops, the warning becomes *"aage gaadiyaan ruki hain"* and then red blocks.

![Cab at night: "आगे अंधेरे में धीमा वाहन, 700 m · tractor or cart, ~18 km/h · inferred from the braking of the cars ahead", with the next four blocks at 30 and 40](docs/img/cab-tractor.png)
*Live on the rural road: the warning comes from the braking ripple of the cars ahead, not from the tractor. Simulated fleet.*

Every speed on the cab says what it rests on, in one line:

| What sets the speed | What the cab says under the number |
|---|---|
| Two drivers report 80 m of fog | *Visibility ≈ 80 m (2 reports) → you can stop within sight*: 40 for cars, 30 for trucks |
| A stopped vehicle ahead | *Stopped vehicle ahead (3 reports)*: steps 40 → 30 → 20 (IRC:SP:55 practice) |
| Under 50 m | No number: **hold**, and a convoy from the nearest toll plaza once a person approves |
| A school, mandi or bend | *Fixed zone limit · night limit*, lower for trucks, announced 500 m before; a school gate is 25 for everyone in school hours |
| A school van | Never above 40 (CBSE speed-governor rule); 30 in dense fog; *"Bachche saath hain"* before every number |
| Night on an unlit road | *🌙 Unlit road: low beams ≈ 60 m; to stop inside them ≤ 45 km/h* (40 for a truck) |
| Nothing live for this km | *No live data for this km: posted limit and zone rules only*. Grey, never a fake green. |
| Nothing live, and fog is forecast | *No report here yet · fog watch · not above 40 until someone reports* (30 for trucks): the speed that stops within 75 m |

**Eyes-free, and calm.** Each alert starts with a tone pattern, then one fixed sentence. While moving, only **🎤 Speak** and **Theek hai** stay on screen; the rest fold into "buttons for a co-passenger". The over-speed nudge waits for **4 s above the limit + 5 km/h**, speaks once, then stays quiet for **30 s**, so a driver hovering at 41 in a 40 is not nagged. Entering a zone gives one soft tone and no words: the words came 500 m before. The whole cab fits one phone screen with no scrolling, and turns near-black at night.

| Test the alert patterns before you ride | Every alert is also drawn on screen |
|---|---|
| ![Start screen: three long pulses for danger, two short for slow down, one tap for information, with a Play all three button](docs/img/cab-patterns.png) | The black pill at the top shows the sentence and the vibration pattern as it fires, so a judge on a **muted laptop**, or a phone with no vibration motor, still sees each alert. |

**When the signal drops** (rural roads have dead zones), the cab says so once, out loud, and shows **"📵 Offline mode: saved road map and zone limits, voice still on · last sync 3 min ago"**. It keeps counting kilometres by dead reckoning with a growing error bar, still announces the saved school, mandi and bend zones from the stored road map, keeps a red it knew about with its age, and never shows a stale green. The voice is the phone's own speech engine, so it needs no network.

### In the control room

| Trust and timers on the most urgent block | What it takes to run after the pilot |
|---|---|
| ![Most urgent block: 1 report unconfirmed, evidence expires in 19:35, clear-hold 9:35](docs/img/control-trust.png) | ![Pilot readiness: coverage, about 111 rupees per km per month, CAP feed, webhook, SMS DLT, model status, roles](docs/img/pilot.png) |
| *Pills show what the signal rests on (**verified by patrol**, **2 drivers agree**, **1 report, unconfirmed**, or **no live data**), when the evidence **expires** (20-minute rule), and the **10-minute clear-hold** that stops a block flickering.* | *Coverage, running cost per km, CAP 1.2 feed, alert webhook, SMS (DLT) status, model status, and who does what: engineer, control room, patrol, toll staff.* |

**Roadside posts: reporters who are always there.** A quiet rural road may carry a few vehicles an hour, so waiting for two drivers is not enough. The authority registers fixed reporters once: a petrol pump, a dhaba, a school gate, a panchayat office, a health centre. Each texts from any basic phone, no app and no data pack: **DHUND 50** (fog, 50 m) or **GAADI RUKI** (vehicle stopped). The text arrives through an SMS gateway at `/api/sms/inbound`, is matched to the post's registered number and kilometre, and counts as one trusted sender. One post makes the block yellow; a second post or one driver confirms it. The post gets a reply in Hinglish. The rural road comes with five example posts, and the control room can simulate a text from any of them.

**Speed hotspots** show the share of moving time over the limit for each kilometre, from the phones already on the road. Each flagged kilometre becomes a decision card: **% over → cause → low-cost fix with its IRC standard → rough cost → enforcement**. A school zone, for example, gets *"Transverse bar markings and rumble strips on both approaches (IRC:99, IRC:67) · ≈ ₹1.5–3 lakh · interceptor at school times"*, against ₹50–100 lakh for one VMS gantry.

![Setu Control speed hotspots on the rural road](docs/img/hotspots.png)
*Hotspots on the rural road. Zones from OpenStreetMap are marked OSM; the two not yet mapped are marked example.*

**Roadside boards show the same speed** for drivers without the app: each gantry takes its numbers from the same rule as the cab, for cars and trucks separately.

![Three roadside gantries before a stopped vehicle: 60 and 50 in fog, then 40, then 30](docs/img/boards.png)


### Every season, every road: Setu Crew (new)

| | |
|---|---|
| 🤖 **Four AI agents** on Azure OpenAI (GPT-4.1-mini) | **Conditions** reads live weather and people's words (*"pul pe paala"*, *"gaddhe hain"*) and places wet, snow, ice, fog, dust and road damage on kilometres · **Verifier** may only remove · **Dispatcher** proposes patrols, school notices, roadside questions · **Messenger** drafts Hindi and English; any number not from the engine falls back to a template |
| 🛡️ **Code decides** | A guard blocks anything outside the road, any number not in the facts, anything less cautious than the weather rules. One anonymous voice cannot mark potholes: it needs a second driver, a roadside post or **3 phones that felt the jolt**. The engine turns what passes into a speed per vehicle (stopping distance with that surface's grip, Safe System limits, IMD fog bands): **an agent can lower a speed, never raise one** |
| ⏱ **Runs on its own** | Live weather every 20 min, and about 2 min after a new road report, without an officer pressing a button. It only proposes. |
| 🛣️ **Five road types** | Yamuna Expressway, Shamli rural highway, Manali → Atal Tunnel (hill), Khandala (ghat), Jaisalmer (desert) |
| 📊 **Measured, not claimed** ([AI Scorecard](https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com/scorecard)) | Every case run 3 times and counted right only if all 3 are: **32/34 with the agents vs 19/34 rules alone**; held-out cases **10/11**; **3/3 real incidents rebuilt** from archived airport weather (METAR) of that hour: Yamuna Expressway fog pile-up, 16 Dec 2025 ([The Statesman](https://www.thestatesman.com/india/yamuna-expressway-mathura-accident-bus-car-fire-fog-1503526362.html)); Atal Tunnel snow and black ice, 4–5 Dec 2026 ([ThePrint](https://theprint.in/india/more-than-200-vehicles-stranded-near-atal-tunnel-guided-out-after-heavy-snow-several-roads-shut/3118293/)); Mumbai–Pune Missing Link landslide, 6 Jul 2026 ([Business Today](https://www.businesstoday.in/india/story/mumbai-pune-expressways-missing-link-shut-after-landslide-traffic-diverted-via-lonavala-541151-2026-07-06)). Real dates and news reports; the road state in each case is rebuilt from the weather and the reports, not measured; **0 false alarms, 0 unsafe outputs reached drivers**; median 5.8 s per run. 31 of 34 cases are written by us; every earlier, worse run stays on the page. |

| Every season on one road | The four agents at work (cold wave + black ice) |
|---|---|
| ![Home, 3D road on black ice: the roadside sign and the speed card both show 30 km/h for a car on a road posted 100](docs/img/season-road.png) *Click a season and the 3D road and its sign change: clear 100, rain 70, fog 60, snow 40, black ice 30. The number comes from the stopping-distance engine, not from the picture.* | ![Setu Crew trace: Engine, Conditions reading weather, reports and notes, Verifier removing what it cannot back, Guard re-anchoring to the evidence km, Dispatcher proposing a patrol and a public alert, Messenger drafting Hindi and English](docs/img/crew-trace.png) |

![AI Scorecard: 32/34 cases right with the agents vs 19/34 rules alone, 3/3 real incidents rebuilt, 0 unsafe outputs reached drivers](docs/img/scorecard.png)
*The public [AI Scorecard](https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com/scorecard): every case run 3 times on Azure OpenAI.*

### The AI: three models fused, the rules locked

| | What it does | How well |
|---|---|---|
| 📷 **The phone camera as a fog sensor** | Point the phone at the road: a dark-channel haze estimate per image row, flat-road distance and Koschmieder's law give metres, and the speed you can stop within. The image never leaves the phone. **At night or in headlight glare it refuses** instead of guessing. | Synthetic fog 30–400 m; medium trust, so it needs a second sender |
| 🌫️ **Fog forecaster** | Logistic regression on seven winters of Delhi, Lucknow and Agra airport weather predicts dense fog within 3 h and proposes a fog watch | Two unseen winters: **AUC 0.96, 85% caught, 62% fewer false alarms** than the old rule |
| 🧠 **Setu agent** | GPT-4.1-mini on Azure OpenAI (backup: Qwen 2.5 3B on our own VM). The code gathers the facts and the rules pick any patrol; the model only words a 2–3 sentence answer, and a fact check rejects any kilometre not in the facts. It also maps a driver's free words to a fixed command, but only if the words contain a cue for it. | 10/10 voice phrases; answers in 3–10 s on CPU; Hindi questions get a rules answer |

**Neuro-symbolic by design.** The learned parts sense, forecast and word; fixed rules in [`packages/brain`](packages/brain) set every speed (stopping-sight physics, step-down 40 → 30 → 20); a person approves anything public. Three things join them up:

- **Multi-modal fusion.** Setu Control fuses four kinds of evidence: the **fog forecaster** (weather ML), **phone-camera readings** and frames refused for night or glare (computer vision), **closing speeds and hard stops** (vehicle physics: the virtual tail-light's seconds to impact), and **roadside posts and drivers** (human sensors, with trust). The rules count which inputs see rising risk (*"2/3 inputs agree: Weather ML + SMS/driver sensors"*) and write a two-sentence brief. Qwen may reword it as JSON, and its words are used only if they name no speed, use no vague counts, call no live input missing, and every km and number in them is in the facts. Otherwise the rules' brief stands.
- **Explainable AI.** Each fog forecast lists the readings that pushed it, for example *"Dew-point spread 0.8 °C (+1.9 log-odds)"*. For a logistic regression this is exact, not an approximation: its log-odds are a sum. Each camera reading shows its extinction coefficient **β** (visibility = 3/β), its confidence, and whether glare was refused.
- **Hinglish triage.** *"Bhai aage truck kharab khada hai aur kuch dikh nahi raha"* becomes `{ intent: "STOPPED_VEHICLE_AND_FOG", visibilityEst: 20, confidence: 0.92 }`: a stopped vehicle and a visibility, from one sentence, by voice or SMS. The rules answer first, in about 1 ms, and *DHUND 50* or *GAADI RUKI* still work word for word. Only an ambiguous message goes to the model, never while it is busy, and its label stands only if the message's own words back it.

![Multi-modal AI fusion card in Setu Control: live airport weather, camera, vehicles and a roadside post, 1 of 2 inputs agreeing, and a fact-checked brief](docs/img/fusion.png)
*The fusion card on the rural road: live Delhi airport weather (normal), no camera or vehicles yet, and Butrara panchayat office's DHUND 50 (risk rising). The brief was worded by Qwen 2.5 3B and passed the fact check.*

The header badge says live which model answered (**🧠 GPT-4.1-mini live (1.6 s) · physics sets every speed**, or **⚡ Rules only right now · AI agents not answering**), and **⚡ 1-Click AI Scenario Test** in Setu Control runs it all at once: a post texts DHUND 50, the inputs are fused, and the agent assesses the corridor and proposes a patrol for you to approve. All three steps show in under a second from the rules; on the CPU-only Azure VM, Qwen's fact-checked wording replaces the agent's answer about 10–15 s later.

| The camera refuses glare | The agent puts a proposal in front of the officer |
|---|---|
| ![Camera: night and glare detected, camera visibility unreliable, answer by voice](docs/img/cam-glare.png) | ![Setu agent: asked where the patrol should go, it proposes a patrol from the rules](docs/img/agent.png) |

### What exists today, and what it misses

| What exists | What it misses | RoadSetu |
|---|---|---|
| **NHAI fog signboards** and loudspeakers at a few points | One fixed speed at a few points; nothing between them | A live speed for **every kilometre**, inside the cab |
| **Map-app fog alerts** (Google Maps, since Oct 2024) | Anyone can report; no one confirms; no speed | Trust levels, a second driver, a speed and an expiry per km |
| **Mappls** speed, curve, blackspot and (in Bengaluru, 2025) pothole alerts | Mapped points; nothing about fog, ice or a crash now, and no speed per vehicle | Live, verified, about what is ahead of you now |
| **Europe's C-ITS in-vehicle signage** | Radios in new cars and on the roadside | The same idea on any phone today; basic phones get the SMS |

## 3. How it works

```mermaid
flowchart LR
  S[Toll staff · patrol · cameras<br/>roadside posts by SMS<br/>drivers' voice · phone camera · hard stops] --> B[Signal brain<br/>1 km blocks · trust · expiry · hysteresis]
  Z[OpenStreetMap road line<br/>mandis · bends] --> B
  B -->|live| Cab[Setu Cab<br/>speed + voice in 4 languages]
  B --> H[Hotspots + IRC fixes<br/>for the authority]
  B --> Q[Proposals<br/>public alert · convoy · patrol · fog watch]
  F[Fog forecaster] --> Q
  G[Setu agent, open LLM] -.words only.-> Q
  Q -->|a person approves| A[Alert page + CAP 1.2<br/>SMS · cell broadcast]
```

**The rules decide; AI senses, forecasts and proposes.** Every speed comes from fixed, unit-tested rules in [`packages/brain`](packages/brain):

1. **Trust, not crowds.** Toll staff, patrol and cameras count alone. A registered roadside post counts as one trusted sender, so two posts agree without any driver. A driver's report needs a **second, independent sender**. A phone counts only after it has really driven that stretch, two phones in one car count once, and one address can send 6 reports a minute.
2. **Green needs someone who can see.** In fog watch, moving traffic never turns a block green: on 16 Dec traffic was moving fast right up to the crash.
3. **Evidence expires after 20 minutes**, and a better state must hold for **10 minutes** before it shows.
4. **Parked is not queued.** A phone standing still for 10 minutes at a dhaba is parked, and does not turn its block into a slowdown.
5. **Carriageways are separate.** On the divided expressway a truck stopped on the Noida side does not slow the Agra side.
6. **Grey still gives a number when fog is forecast.** With fog watch on, a block nobody has reported shows the speed that stops within 75 m (40 for cars, 30 for trucks), *until someone reports*. It is never shown as green.

| Part | Technique | Where |
|---|---|---|
| Signal brain | 1 km blocks, trust, expiry, hysteresis, stopping-sight physics, low-beam night rule | [`packages/brain`](packages/brain) |
| Real rural zones | Overpass API query for schools, markets, mandis and shops within 150 m of the road; bends from the road line's own curvature (radius under 230 m) | [`osm-zones.ts`](apps/server/scripts/osm-zones.ts) → [`zones-rural.ts`](packages/brain/src/zones-rural.ts) |
| Camera visibility | Dark-channel haze, flat-road geometry, Koschmieder (3/β); refuses night and glare | [`visibility.ts`](packages/brain/src/visibility.ts) |
| Fog forecaster | Logistic regression on 24,016 airport METARs; script, data and model in the repo | [`apps/server/ml`](apps/server/ml) |
| Setu agent | Grounded LLM (GPT-4.1-mini on Azure OpenAI; Qwen 2.5 3B via Ollama as backup); kilometre fact check; cue-word guard; 4 s limit for drivers | [`agents.ts`](apps/server/src/agents.ts) |
| GPS | Map matching to the OSM road line; carriageway from heading or motion; accelerometer hard stops; dead reckoning | [`road.ts`](packages/brain/src/road.ts), [`reckon.ts`](packages/brain/src/reckon.ts) |
| Public alerts | CAP 1.2 with fixed deadlines, to any webhook (e.g. SACHET's gateway) | [`cap.ts`](packages/brain/src/cap.ts) |

One Node server keeps each stretch in memory and recomputes it within 150 ms. On Azure it is one VM running Node, Ollama, and Caddy for HTTPS (phones only allow GPS, camera and microphone on HTTPS). Ollama is capped at one request at a time and 6 GB, at a lower CPU priority than Node, so the model can never starve the signal server.

## 4. Run it yourself

### Step 1: Run locally

```bash
git clone https://github.com/meenakshisatpathy20-del/ROADSETU.git
cd ROADSETU
npm install
npm run local
```

Open <http://localhost:8080>. You need Node 20 or later. Each visitor gets a private sandbox.

### Step 2: Check it

```bash
npm test
```

You should see **202 tests pass**: 112 on the rules, zones, school vans, seasons, triage and camera estimator, and 90 on the server, the agents, the fusion, roadside posts, schools and abuse cases.

### Step 3: Add the language model (optional)

```bash
ollama pull qwen2.5:3b
```

```bash
npm run eval-llm -w @roadsetu/server
```

The 🧠 badge appears once the model answers. Any OpenAI-compatible endpoint works with `LLM_URL`, `LLM_MODEL` and `LLM_KEY`. Without a model, every feature uses its rules.

> **Watch out:** on a laptop CPU the model takes 3–10 s per answer. Drivers never wait for it: voice commands give it 4 s, then fall back to cue words or the buttons.

### Step 4: Rebuild the real zones from OpenStreetMap

```bash
npm run osm-zones -w @roadsetu/server -- --dry
```

It prints every school, mandi and shop within 150 m of the first 40 km, and every bend under 230 m radius, with its kilometre. Drop `--dry` to rewrite `packages/brain/src/zones-rural.ts`.

```bash
npm run osm-schools -w @roadsetu/server
```

It finds the schools whose vans use each road (within 1 km of the rural road, 2 km of the expressway) and writes `apps/server/road/schools.json`, which the dawn fog notice reads.

### Step 5: Talk to it like a control room would

```bash
curl -s -X POST localhost:8080/api/worlds -H 'content-type: application/json' -d '{"corridor":"rural-sugar-belt"}'
```

```bash
curl -s localhost:8080/api/cap
```

Send a text as a roadside post, the way an SMS gateway would (use the `world` and `staffCode` from the first call):

```bash
curl -s -X POST localhost:8080/api/sms/inbound -H 'content-type: application/json' -d '{"world":"<world>","staffCode":"<code>","from":"9000000102","text":"DHUND 50"}'
```

The first gives you a sandbox and its staff code; the second is the live CAP 1.2 feed of approved alerts; the third is Butrara panchayat office reporting 50 m of fog at km 10.2. In production the gateway signs with the `x-sms-key` header instead of a staff code.

Then see the AI layers on their own:

```bash
curl -s localhost:8080/api/health/ai
```

```bash
curl -s -X POST localhost:8080/api/triage -H 'content-type: application/json' -d '{"text":"bhai aage truck kharab khada hai aur kuch dikh nahi raha"}'
```

```bash
curl -s "localhost:8080/api/fusion?world=<world>"
```

The first says whether the model answers (1.5 s limit), the second turns a Hinglish sentence into a structured intent, and the third is the four-input fusion with its brief.

### Step 6: Deploy on Azure

```bash
az login
```

```bash
./infra/azure/deploy.sh <your-dns-label>
```

About ten minutes later the site is at `https://<label>.<region>.cloudapp.azure.com`, with HTTPS; ours is [roadsetu-iitm.indiasouthcentral.cloudapp.azure.com](https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com). Details and teardown: [`infra/azure/DEPLOY.md`](infra/azure/DEPLOY.md).

### Try it in six clicks

1. **Home → 🚜 Rural road at night.** Then **📱 Be the driver**, choose **Truck** and start a demo drive: the market sign counts down with both limits.
2. **📳 Test the alert patterns** on the cab start screen: three long, two short, one tap.
3. **🖥 Be the authority.** Read the trust pills and timers on the most urgent block, the hotspot cards and the pilot panel. Under **Roadside posts**, simulate *DHUND 50* from two posts and watch the block go yellow, then confirmed.
4. **Home → ❄ Foggy crash replay.** Answer *"how far can you see?"*, then watch the blocks turn red and the speed step down 40 → 30 → 20.
5. **📷 Measure fog with the camera** in the cab. On a laptop, use the demo frames, including **night, oncoming headlights**, to see it refuse.
6. **Approve the public alert** in Setu Control and open its page: the deadline holds until a person extends or withdraws it.

## 5. Data, components and costs

| Kind | Examples | Source |
|---|---|---|
| ✅ Official | Over-speeding 70.4%; fog deaths 17,015; rear-end deaths 44,114; fog-season limits 75/60 | MoRTH 2025; YEIDA |
| ✅ Measured | Lucknow airport visibility fell from 1,200 m to under 50 m on 16 Dec 2025 while Delhi read 1.2–1.5 km: **airport weather misses road fog** | METAR archive, Iowa Environmental Mesonet |
| 🤖 Training data | 24,016 half-hourly airport reports, Delhi, Lucknow, Agra, 15 Nov–15 Feb, 2019–2026, in the repo | Iowa Environmental Mesonet |
| ✅ Open map data | Both road lines; on the rural road, the **aloo and daal mandis** (km 39.1–39.8) and **two bends** (radius ≈ 214 m and 227 m) | OpenStreetMap (ODbL), via [`osm-zones.ts`](apps/server/scripts/osm-zones.ts) |
| ⚠️ Example | A school near Banat and a market at Butrara: OpenStreetMap maps no school or market on the first 20 km. Marked **example** on every screen | To be entered by the road authority |
| 🧮 Calculated | Stopping-sight, step-down and low-beam speeds | [`speed.ts`](packages/brain/src/speed.ts), unit-tested |
| 🎭 Simulated | The fleet, the replays, compliance figures, demo hotspots | Labelled **simulated** on screen |

| Item | Cost |
|---|---|
| One Azure VM with the model on it (B4ms, 16 GB, Central India, with disk and IP) for both pilot roads, 100 km | roughly **$130 a month ≈ ₹111 per km per month**. Check the Azure calculator for today's price. |
| The four AI agents on Azure OpenAI (GPT-4.1-mini), a Crew run every 15 minutes on both roads | **≈ ₹10 per km per month**: 2,845 input + 424 output tokens per run, measured with [`crew-tokens.ts`](apps/server/scripts/crew-tokens.ts). **Total ≈ ₹120 per km per month.** |
| Existing highway ATMS operations and maintenance alone | **₹23,720 per km per month** (NHAI benchmark); its cameras become RoadSetu's high-trust senders |
| Fixes RoadSetu points to | ≈ ₹0.5–4 lakh per site (signs, studs, rumble strips, chevrons), against ₹50–100 lakh per VMS gantry. Rough ranges, not tenders. |
| Phones, drivers, toll staff | ₹0 extra: no device, no account, no login |

## 6. Results, and where it fails

- **202 automated tests**, all passing, including abuse cases: a school van is never told more than 40, even on a 100 km/h road; a school gets one dawn fog notice a day, not one per forecast; a model brief with an invented number, a vague count, a copied code key or a wrongly "missing" input is thrown away; one roadside post texting ten times still counts once; a stray digit from a post is ignored unless RoadSetu asked; a public alert without the SOP checklist is refused; one phone spamming crash reports cannot turn a block red; phones parked at a dhaba do not create a slowdown; a phone that has not driven the road cannot be the second witness; the opposite carriageway is not slowed; the camera refuses night and glare frames.
- **Fog forecaster**, on two winters it never saw (4,895 reports, 149 dense-fog onsets): AUC 0.96. It catches 85% of onsets with 11.3 alerts per 100 hours, against 97% with 29.6 for the old dew-point-and-wind rule: **62% fewer false alarms** for 12 points less recall.
- **Backup language model**, a real run with Qwen 2.5 3B on CPU ([`eval-llm.ts`](apps/server/scripts/eval-llm.ts)): 10/10 driver phrases labelled correctly, including "gaana chalao" → nothing rather than a false "stopped". Officer answers were correct in English and Hinglish, in 3–10 s. The 1.5B model failed (wrong kilometres, invented Hindi), which is why the answer is now grounded and fact-checked, and Hindi questions get the rules' answer.
- **Impact model** (simulated, 20 runs each; a vehicle stops suddenly in 40 m fog, 900 vehicles an hour):

  | Share of vehicles with the app | Severe rear-end impacts (≥ 30 km/h) |
  |---|---|
  | none | 48 |
  | 25% | 18 (−63%) |
  | 50% | 11 (−77%) |

  It holds when conditions change: −45% if only half of app drivers follow the advice, −72% at night on an unlit road, −54% in heavy rain. It is weakest (−19%) when every driver reacts slowly, which is why one patrol or helpline report, which turns a block red at once, matters as much as the phones.

- **Evidence from real roads elsewhere** (full table, the cost-benefit and the pilot plan: [docs/EVIDENCE.md](docs/EVIDENCE.md)). Fog speed advice on the A16 in the Netherlands cut speeds in fog by 8–10 km/h. On I-77 in Virginia, crash rates in low visibility fell to less than half once fog speed limits went live. Fatal crashes move with about the 4th power of mean speed, so even the A16's 8 km/h, from 60 to 52, means about 44% lower fatal-crash risk in fog. That is an estimate from published effects, not a RoadSetu measurement. Those systems needed gantries on every km; RoadSetu gives the same advice through phones and SMS.
- **Cost against benefit:** a 40 km road costs about ₹58,000 a year to run, AI included. India loses about ₹91 lakh for each road death (IIT Delhi study), so preventing one death pays for about 150 years of running.

**Where it fails, honestly:**

- **Rural roads have few cameras, patrols or drivers.** Roadside posts texting by SMS fill the gap, and a grey block under fog watch still gives a cautious 40 (30 for trucks). But a post reports only its own spot, people must keep texting, and between posts a block stays grey. The five posts on screen are examples; a real one needs the panchayat to sign people up.
- **OpenStreetMap is thin on rural India.** It maps the mandis and the road line, and schools only in the two towns at the road's ends; the village schools between them, and two zones, stay examples until the district enters the real ones.
- **The camera estimator assumes a flat road and a level phone.** Rain on the windscreen is not handled.
- **Voice recognition depends on the phone.** Hindi and English recognition work in Chrome on Android. Punjabi and Bengali speech output is reliable, but recognition varies by phone, so the big buttons stay.
- **A small language model can be wrong.** It never sets a speed or a signal; its kilometres and numbers are fact-checked; it can only propose. A wrong sentence with no number in it can still slip through, so the rules' facts sit beside every brief.

**Honest gaps and the path to production** (the same table is in Setu Control's pilot panel and on the How it works page):

| # | Gap | Level | Path |
|---|---|---|---|
| 1 | Impact numbers are simulated | High | The demo fleet is simulated (marked 🎭). The cab already keeps real GPS trips' "Did it help?" answers apart from the simulation; The demo fleet and the impact runs use an agent-based simulator over real OpenStreetMap road geometry (Shamli–Muzaffarnagar and Yamuna Expressway). Real-phone GPS matching to the road line and the spoken voice are live in Setu Cab today. Checking on a real road with a PWD patrol vehicle is phase 1 of the pilot. |
| 2 | SMS posts work in the demo only | Medium | Real carrier SMS needs Indian DLT sender registration and a telecom gateway. Production plugs any gateway into `POST /api/sms/inbound`, signed with the `x-sms-key` header. |
| 3 | No NHAI or state partner yet | Medium | Designed for a 40 km UP PWD pilot on the Shamli–Muzaffarnagar road, or the Yamuna Expressway with its authority, using existing toll plazas and panchayat roadside posts. |
| 4 | Camera fog meter tested on synthetic fog | Medium | Validated on synthetic fog frames, with night and glare refused. Real photos can now be read in the cab; calibration on real foggy mornings is phase 1 of a pilot. |
| 5 | Language model needs its server | Low | One model setting, two places: **Azure OpenAI GPT-4.1-mini is the main model** (Setu Crew and every agent), and **Qwen 2.5 3B on our own VM is the backup** used only when Azure does not answer. The header badge shows live which one answered. With neither, the rules answer everything. |
| 6 | Village schools are not mapped | Low | OpenStreetMap maps schools only in the two towns at the road's ends, so the Banat school and Butrara market zones are badged "example", and schools' phone numbers are placeholders, until the district registers each school and its van drivers. |
| 7 | Field validation is phase 1 | Medium | Driving in dense fog or on black ice to test is dangerous and cannot be repeated. So the demo runs the live production site with real OpenStreetMap coordinates, archived airport weather of real incidents, and a real phone browser's GPS, voice and vibration. On-road checks with a patrol vehicle are phase 1 of the pilot. |
| 8 | A web page sleeps when the phone locks | Low | The cab holds the Screen Wake Lock so the display stays on. A native Android app, or Rajmargyatra integration, is the next step for background audio. |

Full results, the load test and every condition: [docs/DETAILS.md](docs/DETAILS.md).

## 7. Demo and pitch

**The 2-minute demo video is one story in 5 acts, told on the deployed site:** (1) 9 pm on an unlit rural road, a truck driver picks his vehicle; (2) the cab finds an unlit tractor from the braking ripple and speaks the warning in Hindi, then the camera fog meter and its night refusal; (3) Setu Control with no roadside camera, SAFE by SMS and the 3-hour fog forecast; (4) Setu Crew on Azure OpenAI, an officer approving a public alert under the SOP, and a speed-hotspot fix; (5) the AI Scorecard and the cost of about ₹120 per km a month, AI included.

It is recorded from the live website with real clicks, by [`tools/demo-video/record-demo.mjs`](tools/demo-video/record-demo.mjs) (Playwright). An AI narrator reads the script in [`story.json`](tools/demo-video/story.json) and the cab speaks its own Hindi warning in a pause; one act card sits at the bottom left. [`build-video.mjs`](tools/demo-video/build-video.mjs) fits each scene to its narration. Anyone can re-run it against the live site.

Links:
- Live demo: [https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com](https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com)
- Demo video (≤ 2 min): [watch on Google Drive](https://drive.google.com/file/d/1Ndm3FkXX-ODBZiSan5U9vSYYUZz9jPog/view?usp=sharing)
- Pitch deck (≤ 10 slides): [open on Google Drive](https://drive.google.com/file/d/1kHdOkBu-O4Drg9mp4wBMBlMiplMswqrz/view?usp=sharing)
- Drafts: [idea submission](docs/submission/IDEA.md) · [deck outline](docs/submission/DECK.md) · [video script](docs/submission/VIDEO.md) · [guidelines checklist](docs/submission/CHECKLIST.md)

## 8. Team

**Team SYNTAXERROR25** · **Meenakshi Satpathy** (BIT Mesra), solo: research, signal rules, server, web app, OpenStreetMap zones, camera computer vision, fog forecaster, Setu agent, Azure deploy and documents. Built in December 2026; see the commit history.

## Credits and licence

- **Road lines and zones:** © OpenStreetMap contributors (ODbL 1.0), via Nominatim and the Overpass API. The expressway line as published at github.com/Suyash2527/Fog-Crash_Shiled.
- **Data:** MoRTH, YEIDA, Iowa Environmental Mesonet, aviationweather.gov.
- **Models:** GPT-4.1-mini on Azure OpenAI (main); Qwen 2.5 (Apache 2.0) with Ollama (MIT) as backup.
- **Method:** dark-channel prior (He, Sun and Tang, 2009); Koschmieder's law.
- **Standards:** OASIS CAP 1.2, as used by India's SACHET; IRC:SP:55, IRC:67, IRC:35, IRC:99, IRC:103, IRC:SP:84, IRC:73; UNECE R112.
- **Software:** Node.js, TypeScript, React, Vite, three.js, ws, vitest, Playwright, scikit-learn, Caddy.
- **Fonts:** Noto (SIL OFL). **Hosting:** Microsoft Azure.

The same list is on the app's **How it works** page. MIT licence: see [LICENSE](LICENSE).
