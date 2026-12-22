# Demo video: script and shot list (2:00 maximum)

The judges score from this video. It is a **live screen recording of the real website**, used as a user from start to end, with no slides. Like a smart-board lecture, every shot has:

- a **heading** in the empty part of the frame saying what to look at;
- a **yellow box or arrow** on the exact thing that changes;
- a **TECH tag** (small, bottom-left) naming the technology working at that moment.

Phone screens for the driver, desktop for the control room. Problem 20 s, product working 70 s, impact and proof 30 s.

## Before recording (10 minutes)

1. Open https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com
2. **Tab A (desktop):** *Be the authority · Setu Control* → under *Other kinds of road* pick **Rural road**.
3. **Tab B (phone):** Chrome DevTools (Ctrl+Shift+M) → **Pixel 7** → open *Setu Cab* from tab A (same sandbox) → **कार** → **डेमो ड्राइव**. Don't start yet.
4. For shot 4: press **▶ Rural night replay** in tab A, then at once **सफ़र शुरू करें** in tab B. Record tab B for 45 s; the tractor warning comes about 30 s in. Do two takes.
5. Record each shot as its own clip at 1080p with system audio, so the product's Hindi voice is captured. Record each voice line as its own audio file (`01.m4a` …).

## Shot list

| # | Time | Do this on the live site | Heading (big, in the empty space) | TECH tag | Voice-over |
|---|---|---|---|---|---|
| 1 | 0:00–0:08 | Home: the red story card *16 Dec 2025 · Yamuna Expressway km 127*, then the stat row | **A speed that was safe 1 km ago** | MoRTH 2025 data | "Sixteenth of December, 2025. Yamuna Expressway. Dense fog. Buses drove into a crash they could not see. Thirteen people died." |
| 2 | 0:08–0:20 | Home 3D road: click ☀️ Clear (100) → 🌫️ Fog (60) → 🧊 Black ice (30) → 🌙 Night (30). Box the roadside sign each time | **One road, every season: a different safe speed** | Three.js 3D · RoadSetu physics engine (stopping distance + IMD fog bands) | "Over-speeding is linked to seventy percent of road deaths in India, most of them on rural roads. A speed board shows one number, but the safe speed changes with every kilometre and every season." |
| 3 | 0:20–0:26 | Scroll to the speed-sign poster; box the Black ice row | **Every vehicle gets its own speed. It only goes down.** | Same engine, computed live in the browser | "RoadSetu works out a live safe speed for every kilometre and every vehicle." |
| 4 | 0:26–0:48 | Phone, rural night drive: 30 in fog → yellow **आगे अंधेरे में धीमा वाहन** (voice: *"Aage andhere mein dheema vaahan, shaayad tractor"*) → **आगे गाड़ियाँ रुकी हैं** → red **खतरा आगे**. Zoom 1.3× on the phone; arrow to *"गाड़ियों की ब्रेकिंग से पता चला"* | **A tractor with no lights and no phone, found from how the cars ahead braked** | Braking-ripple inference · 1 km block signals · OpenStreetMap road line · Hindi voice (Web Speech) | (let the Hindi voice play first) "Night, fog, a village road. A tractor ahead has no lights and no phone. The cars in front brake to its speed, and RoadSetu works it out and warns me before I can see it. When it stops, everyone behind is told." |
| 5 | 0:48–0:58 | Phone: tap **📷 कैमरे से धुंध नापें** → **डेमो: 60 m धुंध की तस्वीर** → the reading appears → **भेजें**. Then tap **डेमो: रात, सामने की हेडलाइट**: it refuses | **The phone camera measures the fog, and refuses when it can't be sure** | Computer vision in the browser (Koschmieder's law) · image never leaves the phone | "Point the phone at the road and computer vision measures the fog in metres. At night, against headlights, it refuses to guess." |
| 6 | 0:58–1:04 | Tab A, Control: the log line **Braking ripple: 3 vehicles held up** and the yellow and red blocks | **The control room sees it live** | Node.js server on Azure · WebSocket live updates | "The control room sees the same thing at once, with no camera on this road." |
| 7 | 1:04–1:10 | Control: Roadside posts → chip **SAFE TRUCK** → **📩 Simulate the text** → reply appears; box it | **No smartphone? Text SAFE.** | SMS gateway endpoint · reply under 160 characters | "No smartphone? Any basic phone texts SAFE and gets the live road back by SMS." |
| 8 | 1:10–1:17 | Control: **🌫️ Check fog risk (Agra, Delhi airports)** → the forecaster line *"…% chance of dense fog within 3 h"* | **Fog forecast 3 hours ahead** | Machine learning: logistic regression on 7 winters of airport weather · live METAR feed | "A machine-learning model reads live airport weather and forecasts dense fog three hours ahead." |
| 9 | 1:17–1:32 | Control: Setu Crew → **🧊 Cold wave + ice**. The trace fills in: Conditions → Verifier → 🛡️ Guard → Dispatcher → Messenger. Arrow to the Guard line and to *GPT-4.1-mini* in the header badge | **4 AI agents. They can slow a road, never speed it up.** | Azure OpenAI GPT-4.1-mini · 4 agents · code guard checks every number | "Four AI agents on Azure read the weather and what people say, put the danger on the right kilometre and propose patrols. Code checks every number: an agent can only lower a speed, never raise it." |
| 10 | 1:32–1:40 | Control: the public-alert proposal → **Approve under SOP** → **CAP 1.2 XML** link appears | **A person approves. The alert goes out in the national format.** | OASIS CAP 1.2 (the format of India's SACHET alerts) · SMS | "A person approves every public alert, and it comes out in the format India's emergency alert system uses." |
| 11 | 1:40–1:48 | Control: Speed hotspots → a decision card; box *Cost* and *peak in the last hour* | **Road design + enforcement: ₹2.5 lakh, not ₹50 lakh** | Speed log from phones · IRC standards | "Every speeding hotspot becomes a cheap fix with its standard and cost, and the exact minutes to send the speed gun." |
| 12 | 1:48–1:55 | **AI Scorecard** page: the tiles, then *REAL INCIDENTS, REBUILT* | **Measured, not claimed: 32/34 vs 19/34 · 3/3 real incidents · 0 unsafe** | Each case run 3 times on Azure OpenAI | "We measured it: thirty-two of thirty-four right, against nineteen for rules alone, and zero unsafe speeds reached a driver." |
| 13 | 1:55–2:00 | Home hero with the tagline; URL at the bottom | **जहाँ नज़र रुके, वहाँ सेतु देखे।** · Team SYNTAXERROR25 | Live on Microsoft Azure | "RoadSetu. Where your sight ends, Setu sees for you." |

## Editing notes

- **Heading:** big, bold, white on a dark rounded box, in the empty side of the frame, appearing 0.3 s before the thing it points at. One heading at a time.
- **TECH tag:** small pill, bottom-left, the same place in every shot, so judges learn to look there.
- **Boxes and arrows:** signal yellow (#F4B400); red only for danger moments.
- **Proof it is live:** the address bar stays visible in desktop shots; the 🧠 *GPT-4.1-mini live* badge is visible in shot 9.
- **Honesty:** keep the 🎭 *simulated* and *demo* labels the site shows; never claim a real-road drive.
- **Sound:** soft, low music, ducked under every voice line and under the product's Hindi voice.
- **Export:** 1080p MP4, under 2:00. Check it once on a phone with the sound off: the headings and tags alone must tell the story.
