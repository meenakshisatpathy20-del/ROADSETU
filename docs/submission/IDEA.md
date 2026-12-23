# RoadSetu: idea submission

**जहाँ नज़र रुके, वहाँ सेतु देखे।** *Where your sight ends, Setu sees for you.*
Team SYNTAXERROR25 · Meenakshi Satpathy, BIT Mesra · live demo: https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com · code: github.com/meenakshisatpathy20-del/ROADSETU

## 1. Theme

**Theme 1: Safer Speeds on Rural Roads and Highways**, in every season: fog, rain, ice, snow, dust, night and broken roads. It covers all four parts of the theme: speed management, road design, low-cost enforcement, and signage and night visibility.

## 2. Problem definition

A speed sign is one fixed number, but the safe speed changes every kilometre: a village market, a school, a bend, a tractor-trolley with no tail-lights, a stopped truck, fog. Drivers have no way to know the safe speed for the next kilometre now, so a speed that was legal a minute ago becomes over-speeding, which is linked to 70.4% of road deaths in India. 71.5% of road deaths happen in rural areas and 36.6% on national highways (MoRTH, *Road Accidents in India 2025*).

## 3. Road users and place

- **Who:** car, bus and truck occupants in rear-end and run-into crashes; two-wheeler riders and tractor-trolleys on rural roads; people stopped in a queue after a crash.
- **Where:** national and state highways and expressways, and the two-lane rural roads that join them. Five real roads in the prototype: Yamuna Expressway (fog), Shamli–Muzaffarnagar rural highway (night, tractors, markets, schools), Manali → Atal Tunnel (snow, black ice), Khandala ghat (monsoon), Jaisalmer NH11 (dust storms).
- **When:** all year: fog and cold waves in winter, rain and landslides in the monsoon, dust storms in summer, unlit roads every night. On 16 December 2025 at milestone 127 of the Yamuna Expressway, buses and cars drove into a crash in dense fog; 13 people died (as reported).

## 4. Proposed solution

**Signals like trains and planes have, for the road, and the signboard inside the cab.**

- Every carriageway is cut into **1 km blocks**, as on a railway. Each block has a live signal (clear, slow, danger, hold, no data) and a **safe speed for each vehicle type**, from stopping-sight physics, the reported visibility, a stopped vehicle ahead (step-down 40 → 30 → 20 km/h), and school, market and bend zones.
- The phone in the cab **speaks the speed for this kilometre in Hindi** and warns only the driver who is above it. Riders feel it as vibration patterns. Roadside boards show the same numbers.
- **Every season and every vehicle.** The speed comes from stopping distance on a wet, snowy or icy surface, the IMD fog bands and Safe System limits (30 at schools and markets, 50 through villages, 70 on undivided roads), worked out separately for car, two-wheeler, truck, bus, tractor and school van. It only ever goes down.
- **An unlit tractor with no phone is still found.** When two or more cars with the app brake hard to the same crawl where nothing explains it, RoadSetu infers *"unlit slow tractor or cart, ~18 km/h"* from the braking ripple, slows that kilometre and warns the cars further back before they can see it.
- **Potholes are felt, not guessed:** three different phones feeling the same jolt mark potholes and lower the speed there; one driver's word alone never does.
- Like pilots reporting to the tower, drivers answer one spoken question, *"Kitni door tak dikh raha hai?"*, or point the **phone camera** at the road; computer vision turns the haze into metres of visibility.
- **Quiet rural roads** may see a few vehicles an hour, so fixed **roadside posts** (a petrol pump, dhaba, school gate, panchayat) text from any basic phone, *DHUND 50* or *GAADI RUKI*; two posts confirm a block without a single driver. Posts need not remember a code: when fog is forecast, RoadSetu texts each post *"dhund hai? 1 saaf, 2 halki, 3 ghani"* and a one-digit reply is enough; each post's monthly count goes to the panchayat as thanks. Until someone reports, a block under fog watch still says *not above 40* (30 for trucks). **Any driver with a basic phone can text SAFE** (or SAFE TRUCK) and gets the live road back in one SMS: *"Shamli-Muzaffarnagar LIVE: km 7-11 dhundh ~60m (max 30), km 9 dheema tractor (max 30). Surakshit chalein."*
- **School vans: the 7 am run is the foggiest hour.** A school van in the cab is never told more than **40 km/h** (the CBSE speed-governor rule, restated after the 2017 Etah school-bus crash in fog), gets 30 in dense fog, and hears *"bachche saath hain"* before every speed. School-gate zones drop to **25 km/h for every vehicle** in school hours. When the forecaster sees dense fog before the school run, each principal and van driver gets one SMS a day (*"van 30 se upar nahin, 30 min der se niklein; zila prashasan ka aadesh pehle"*), and the principal gets an opt-in weekly report per van (minutes over the safe speed, warnings heard; never per child, no live tracking).
- The cab stays quiet unless something changes (a quiet mode speaks only warnings), switches to a black audio-only screen on low battery, and keeps working offline from the saved road map. Apps drivers already use (a highway app, a map, a fleet tracker) can ask for the safe speed at any spot through an open lookup, so no new app is required.
- A **control room** sees where drivers break their limit. Each speed hotspot becomes a card with the cheap fix and its IRC code (rumble strips, solar studs, chevrons: ₹0.5–4 lakh against ₹50–100 lakh for one VMS gantry), the enforcement step, and the busiest minutes and vehicle type for the interceptor. It gets an **ML fog forecast** 3 hours ahead.
- **Setu Crew: four AI agents on Azure OpenAI (GPT-4.1-mini).** They read live weather and what drivers and roadside posts say (*"pul pe paala"*, *"gaddhe hain"*), place each hazard on the right kilometre, check each other, and propose patrols, school notices and alerts. They run on their own every 20 minutes and after each new report. Code checks every number, **an agent can only lower a speed, never raise one**, and a person approves anything public. Public alerts and convoys are proposed and a person approves them, following a checklist (SOP RS-ALERT-01: two independent sources agree; the alert is advisory and expires in 20 minutes) that is recorded with the approval.

## 5. Novelty

| Today | What it misses | RoadSetu |
|---|---|---|
| NHAI fog signboards and loudspeakers | One fixed speed at a few points | A live speed for every km, spoken in the cab |
| Map-app fog and crash alerts | Anyone can report, nobody confirms, no speed | Trust levels, a second sender, expiry, a speed |
| Mappls speed, blackspot and pothole alerts | Fixed points; no fog, ice or crash now; no speed per vehicle | Live, verified, every season, a speed for each vehicle |
| Europe's C-ITS in-vehicle signage | Needs radios in new cars and roads | Any phone today; basic phones get the alert |

New: railway block signalling applied to roads; drivers and phone cameras as trusted visibility sensors; one rule feeding the cab, the boards and the public alert; AI that senses, forecasts and proposes while fixed rules and a person decide.

## 6. Road safety impact

- **Target:** fewer severe rear-end and run-into crashes, and more vehicles at or under the safe speed in fog, at night and in village zones.
- **Measured by:** the share of moving time over the safe speed per km (computed live from the phones), the time from a stop to every driver behind being warned, and, in a pilot, severe crashes per million vehicle-km before and after.
- **Modelled result (simulation, 40 m fog, a sudden stop, 900 vehicles/h):** severe impacts fall 63% with 25% of vehicles on the app, 77% with 50%.
- **AI measured on a public scorecard:** each case run 3 times and counted right only if all 3 are: **32/34 with the agents against 19/34 for rules alone**, held-out cases 10/11, **3/3 real incidents rebuilt** from archived airport weather, 0 false alarms, **0 unsafe outputs reached drivers**, median 5.8 s per run.

## 7. Evidence

- MoRTH, *Road Accidents in India 2025* (published December 2026): 1,84,769 deaths, the highest on record; over-speeding linked to 70.4%; 71.5% in rural areas; 36.6% on national highways; rear-end crashes 44,114 deaths; fog and mist 17,015 deaths (+12.6%).
- Real incidents rebuilt: Yamuna Expressway fog pile-up, 16 Dec 2025; Atal Tunnel snow and black ice, 4–5 Dec 2026 (over 1,000 vehicles evacuated); Mumbai–Pune Missing Link landslide, 6 Jul 2026.
- Airport weather (Iowa Environmental Mesonet): on 16 Dec 2025 Lucknow visibility fell from 1,200 m to under 50 m while Delhi read 1.2–1.5 km; fog is local, so the signal must come from the road.
- Working proof of concept: five real roads from OpenStreetMap, real phone GPS matched to the road, 202 automated tests including abuse cases, live on Azure with Azure OpenAI and a backup model on our own server.
- Fog forecaster trained on 24,016 airport reports from seven winters: AUC 0.96 on two unseen winters, 85% of onsets caught with 62% fewer false alarms than the old rule.

## 8. Feasibility

- **Who deploys it:** NHAI or a state highway authority, through its existing control rooms, toll plazas and patrols (they become the high-trust senders), and Rajmargyatra or any map app through the open feed.
- **Reaching every phone:** public alerts go through NDMA's existing SACHET alert system (cell broadcast and SMS), which takes the CAP 1.2 alerts RoadSetu already produces, so no new government system is needed; the state disaster authority's approval is part of the pilot. Not connected yet.
- **Cost:** no roadside hardware. One Azure VM runs both pilot roads, with the backup language model on it: roughly US$130 a month for both pilot roads (100 km), plus Azure OpenAI calls (measured: ≈ ₹10 per km per month): about ₹120 per km per month in all, against NHAI's ₹23,720 per km per month benchmark for ATMS operations alone. Phones and drivers: ₹0 extra, no login.
- **Pilot:** one expressway stretch and one rural road for one fog season with a control room; measure speeding share, warning time and crashes.
