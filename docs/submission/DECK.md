# Pitch deck outline (10 slides, novelty first)

1. **Novelty.** "Trains and planes don't depend on what the driver can see. Roads do." Block signals for the road, and the signboard inside the cab. The comparison table: NHAI boards, map-app alerts, Mappls, C-ITS.
2. **The problem.** Over-speeding 70.4% of deaths. A speed sign is one number; the safe speed changes every km. Photo/scene: rural market at night, and the 16 Dec 2025 fog crash at milestone 127.
3. **The solution: what the driver gets.** Cab screenshot (40, धीरे, next signals). One Hindi sentence; warns only the driver above the speed; vibration for riders; roadside boards with the same numbers.
4. **How it works.** Architecture: sources with trust levels → 1 km blocks → cab, boards, control room, public alert. The rules decide; AI senses, forecasts, proposes.
5. **AI on our own server.** Camera visibility (CV), fog forecaster (AUC 0.96, 85% caught, 62% fewer alarms), Setu agent (open LLM with tools). Screenshot of the agent.
6. **Current stage.** Working PoC on two real roads (OpenStreetMap), real phone GPS, 173 automated tests, Azure deploy. Screenshots of control room and gantries.
7. **Road safety impact.** Simulation: −63% severe impacts at 25% adoption, −77% at 50%; robustness (night, rain, half compliance). What we measure in a pilot.
8. **Feasibility and adoption.** Who deploys (NHAI, state authority, Rajmargyatra); ≈ ₹111 per km per month vs ₹23,720 ATMS O&M; no hardware, no login.
9. **Scalability.** Any road from an OpenStreetMap line; one process per stretch; basic phones by CAP alert; more languages through the phrase table.
10. **Team and roadmap.** Meenakshi Satpathy (solo: research, rules, server, web, CV, ML, agent, Azure). Next: one-season pilot with a control room, camera validation against a visibility meter, native app for locked screens, Punjabi and Bengali. Support needed: a road authority partner and access to control-room data.

## Build notes

- 10 slides or fewer, opening with novelty; the 8 points of the idea submission (theme, problem definition, road users and place, proposed solution, novelty, road safety impact, evidence, feasibility) all appear.
- Real screenshots of the working app on every slide that shows the product.
- RoadSetu's own colours (navy, signal yellow, red, green, violet hold, grey "no data") and fonts; a story flow from the crash to the pilot ask.
- Plain words, no footnotes.
