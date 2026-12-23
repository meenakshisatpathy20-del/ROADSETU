# Demo video: final script (1:59)

The video is **one live walk through the deployed website**, with no slides. It is recorded from https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com with real clicks by [`tools/demo-video/record-demo.mjs`](../../tools/demo-video/record-demo.mjs). The script adds only:
- a visible cursor with a click ripple;
- an amber highlight ring on the part being explained;
- a large step caption at the top ("Driver taps Start trip", "Officer approves under the SOP");
- a chapter card (bottom-left: `NN / 13 · headline` and `TECH · …`);
- a zoom onto each highlighted part, so small text is readable ([`compose.py`](../../tools/demo-video/compose.py) crops the real frame; nothing on the page is redrawn).

[`build-video.mjs`](../../tools/demo-video/build-video.mjs) fits each scene to its voice-over line, so every cut lands on the first word of the line.

| # | Live on the site | Chapter pill · TECH | Voice-over (as recorded) |
|---|---|---|---|
| 1 | Home → **Foggy crash replay**: the crash story, then the live fog scene | 16 Dec 2025 · Yamuna Expressway fog pile-up · *real incident, rebuilt* | Sixteenth of December, 2025. Yamuna Expressway. Dense fog. Buses drove into a crash they could not see. Thirteen people died. |
| 2 | The stats row, then the 3D road: Clear 100 → Snow 40 → Fog 60 → Black ice 30 | 70% over-speeding · the safe speed changes every km · *physics engine · Three.js 3D* | Over-speeding is linked to seventy percent of road deaths in India, and most of those deaths are on rural roads. A speed board shows one number, but the safe speed changes with every kilometre and every season. |
| 3 | **Rural road at night** → **Be the driver** → ट्रक / स्कूल वैन / कार | Setu Cab: a live speed for every vehicle · *per-vehicle stopping distance* | RoadSetu works out a live safe speed for every kilometre and for every vehicle. |
| 4 | डेमो ड्राइव → सफ़र शुरू करें → **आगे अंधेरे में धीमा वाहन** → गाड़ियाँ रुकी → खतरा आगे | Unlit tractor found from the braking ripple · *braking-ripple inference · Hindi voice · OpenStreetMap road* | It is night. Fog. A village road. A tractor ahead has no lights and no phone. The cars in front brake to its speed. RoadSetu works it out and warns me before I can see it. When it stops, everyone behind it is told. |
| 5 | 📷 कैमरे से धुंध नापें → 60 m frame → reading → night headlight frame → refused | Camera fog meter, and it refuses at night · *computer vision · Koschmieder's law* | Point the phone at the road, and the computer vision measures the fog in metres. At night, against headlights, it refuses to guess. |
| 6 | Back → **Be the authority** → block strip, trust pills, evidence timer | Setu Control: live road, no roadside cameras · *Node.js on Azure · WebSocket* | The control room sees it at once, with no camera on this road. |
| 7 | Roadside posts → **SAFE TRUCK** → Simulate the text → SMS reply | No smartphone? Text SAFE · *SMS gateway, under 160 characters* | No smartphone? Any basic phone texts SAFE and gets the live road back by SMS. |
| 8 | AI fusion card → **Check fog risk** → forecaster % | Fog forecast 3 hours ahead · *machine learning on live airport weather* | A machine-learning model reads live airport weather and forecasts dense fog three hours ahead. |
| 9 | Setu Crew → **Cold wave + ice** → GPT-4.1-mini badge → Guard step | 4 AI agents can only lower a speed · *Azure OpenAI GPT-4.1-mini · code guard* | Four AI agents on Azure read the weather and what people say, put the danger on the right kilometre, and propose patrols. Code checks every number. An agent can only lower a speed, never raise it. |
| 10 | SOP RS-ALERT-01 ticks → officer ID → **Approve under SOP** → CAP 1.2 link → public alert page | A person approves every public alert · *OASIS CAP 1.2 (SACHET format)* | A person approves every public alert, and it goes out in the format India's emergency alert system uses. |
| 11 | Speed hotspot card: fix, IRC code, cost, peak window | Hotspots: IRC fix, cost, speed-gun minutes · *speed log from phones · IRC* | Every speeding hotspot becomes a cheap fix, with its standard and cost, and the exact minutes to send the speed gun. |
| 12 | Menu → **AI Scorecard**: tiles, then real incidents | Measured: 32/34 vs 19/34 · 0 unsafe · *each case run 3 times* | We measured it. Thirty-two of thirty-four cases right, against nineteen for rules alone. Zero unsafe speeds reached a driver. |
| 13 | Logo → Home hero, hold | RoadSetu · Team SYNTAXERROR25 · *IIT Madras CoERS 2027 · Theme 1* | RoadSetu. Where your sight ends, Setu sees for you. Thank you, and this was Meenakshi Satpathy. |

## Notes
- **Voice:** recorded by the team. Noise removed, long pauses shortened, played at 1.24× speed. The repeated "and get" in line 7 was cut. Soft music dips under the voice.
- **Honesty:** the site's own 🎭 *simulated fleet* labels stay on screen. The tractor and the cars are a simulation on the real road line.
- **Hindi cab voice:** the recording browser has no speech voices, so the cab's exact sentences ("Aage andhere mein dheema vaahan, shaayad tractor, saat sau metre aage", "Aage gaadiyaan ruki hain…") are generated with an open Hindi voice (Piper) and laid in where each warning appears; the narration dips under them. On a real phone the cab speaks them itself.

## Re-record
```bash
node tools/demo-video/record-demo.mjs demo-out demo-out/beats.json
python3 tools/demo-video/compose.py demo-out
node tools/demo-video/build-video.mjs demo-out
```
`demo-out` needs `beats.json` (the start and end of each voice line), `voiceover.m4a` and, optionally, `music.wav`.
