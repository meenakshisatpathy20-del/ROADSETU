# Demo video: the story, and how it is made

**Length:** 1:59 · 1920×1080 · one continuous walkthrough of the live site, https://roadsetu-iitm.indiasouthcentral.cloudapp.azure.com

One story in five acts: a truck driver's night trip on the real Shamli–Muzaffarnagar road, then the district officer in the control room. Every screen is the live site, clicked for real; the fleet on it is the labelled simulation. One act card (headline only) sits at the bottom left; the last card gives the live link. In the control room the camera moves close onto the one card being described. Nothing else covers the page.

**Voices.** An AI narrator (Microsoft's neural voice `en-IN-NeerjaNeural`, through `edge-tts`) reads the script below. The cab's own Hindi warning (`hi-IN-MadhurNeural`) plays in a pause the narration leaves for it, so the two voices never overlap. The recording browser has no speech voices, so the cab's sentence is generated with the distance the screen showed and laid in where the warning appears. Music sits about 32 dB under full scale; the mix is normalised to −16 LUFS.

## Act 1 of 5 · 9 PM on an unlit rural road

*Card:* A live safe speed for every km and every vehicle, spoken in the cab.

- Most of India's road deaths happen on rural roads, where a legal speed can kill a kilometre later. RoadSetu puts railway-style block signals inside the cab.
- Tonight, a truck driver on the Shamli to Muzaffarnagar road. OpenStreetMap maps no street lights here, so his speed is capped to what his low beams can stop within.

## Act 2 of 5 · Seeing beyond the headlights

*Card:* It finds an unlit tractor from the braking around it, and refuses to guess in glare.

- Ahead, an unlit tractor has no phone. The cars ahead brake to its speed, so RoadSetu finds it, and warns him in Hindi. *(pause: the cab says «आगे अंधेरे में धीमा वाहन, सात सौ मीटर आगे।»)*
- Then traffic stops. Drivers confirm it by voice, and everyone behind is told to slow to twenty.
- A passenger can measure fog with the phone camera. At night, in headlight glare, it refuses to guess.

## Act 3 of 5 · A control room with no cameras

*Card:* Basic-phone SMS and guarded AI agents: an agent can only lower a speed.

- In Setu Control, the officer sees every kilometre live, and how much to trust each signal, with no roadside camera.
- No smartphone? Text SAFE, and the live road comes back by SMS.
- Live airport weather gives the chance of dense fog in the next three hours.
- Four AI agents on Microsoft Azure read the road. A code guard checks every number, so an agent can only lower a speed, never raise it.

## Act 4 of 5 · A person decides, roads get fixed

*Card:* Every public alert approved under SOP; every hotspot gets a low-cost IRC fix.

- No public alert goes out until an officer ticks the S. O. P. checklist and approves it.
- Speeding hotspots get a low-cost road fix from IRC standards, and the exact hours to send a speed gun.

## Act 5 of 5 · Measured, and ready for a pilot

*Card:* 32 of 34 cases right, 0 unsafe speeds, about ₹120 per km a month, AI included.

- On thirty-four test cases, the agents got thirty-two right, against nineteen for rules alone, with zero unsafe speeds.
- About a hundred and twenty rupees per kilometre a month, AI included. RoadSetu: where your sight ends, Setu sees for you.

## How to rebuild it

```bash
pip install edge-tts
python3 tools/demo-video/narrate.py demo-out
node tools/demo-video/record-demo.mjs demo-out
python3 tools/demo-video/narrate.py demo-out --cab tractor "आगे अंधेरे में धीमा वाहन, सात सौ मीटर आगे।"
python3 tools/demo-video/compose.py demo-out
node tools/demo-video/build-video.mjs demo-out
```

`narrate.py` makes one clip per line and `beats.json`. The recorder records each scene at least as long as its line. `compose.py` eases the camera onto each highlight (never more than 1.22×, so the card or phone frame stays in view) and draws the act card. `build-video.mjs` fits each scene to its line and mixes the audio. Use the distance your recording showed in the `--cab` line (`scenes.json`, `tractorM`).
