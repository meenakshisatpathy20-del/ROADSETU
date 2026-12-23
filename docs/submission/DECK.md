# Pitch deck outline (10 slides, novelty first)

1. **Novelty.** "Trains and planes don't depend on what the driver can see. Roads do." Block signals for the road, and the signboard inside the cab, in every season. The comparison table: NHAI boards, map-app alerts, Mappls (potholes and blackspots, but no fog, ice or speed per vehicle), C-ITS.
2. **The problem.** Over-speeding 70.4% of deaths; 71.5% of deaths are rural; 36.6% on national highways (MoRTH 2025). A speed sign is one number; the safe speed changes every km. Photo/scene: rural market at night, and the 16 Dec 2025 fog crash at milestone 127.
3. **The solution: what the driver gets.** Cab screenshot (40, धीरे, next signals). One Hindi sentence; warns only the driver above the speed; vibration for riders; roadside boards with the same numbers.
4. **How it works.** Architecture: sources with trust levels → 1 km blocks → cab, boards, control room, public alert. The rules decide; AI senses, forecasts, proposes.
5. **AI that can only slow a road down.** Setu Crew: 4 agents on Azure OpenAI (Conditions, Verifier, Dispatcher, Messenger) with a code guard; camera visibility (CV); fog forecaster (AUC 0.96); the braking ripple that finds an unlit tractor with no phone. Scorecard: 32/34 vs 19/34 rules alone, 3/3 real incidents, 0 unsafe. Screenshot of the Crew trace.
6. **Current stage.** Working PoC on five real roads (expressway, rural, hill, ghat, desert), real phone GPS, 202 automated tests, live on Azure. Screenshots: 3D season road, speed-sign poster, cab, control room.
7. **Road safety impact.** Simulation: −63% severe impacts at 25% adoption, −77% at 50%; robustness (night, rain, half compliance). What we measure in a pilot.
8. **Feasibility and adoption.** All four Theme 1 parts: speed management; road design (hotspot card → IRC fix, ₹0.5–4 lakh vs ₹50–100 lakh gantry); low-cost enforcement (interceptor at the peak minutes); night visibility (low-beam speed, virtual tail-light). Basic phones: SMS posts and SAFE. Who deploys (NHAI, state authority, Rajmargyatra); ≈ ₹120 per km per month (AI included) vs ₹23,720 ATMS O&M; no hardware, no login.
9. **Scalability.** Any road from an OpenStreetMap line (five already); one process per stretch; basic phones by CAP alert; more languages through the phrase table.
10. **Team and roadmap.** Meenakshi Satpathy (solo: research, rules, server, web, CV, ML, agent, Azure). Next: one-season pilot on a rural road with a PWD patrol vehicle and a control room; camera validation against a visibility meter; real SMS gateway (DLT); native app for locked screens. Support needed: a road authority partner and access to control-room data.

## Build notes

- 10 slides or fewer, opening with novelty; the 8 points of the idea submission (theme, problem definition, road users and place, proposed solution, novelty, road safety impact, evidence, feasibility) all appear.
- Real screenshots of the working app on every slide that shows the product.
- RoadSetu's own colours (navy, signal yellow, red, green, violet hold, grey "no data") and fonts; a story flow from the crash to the pilot ask.
- Plain words, no footnotes.
