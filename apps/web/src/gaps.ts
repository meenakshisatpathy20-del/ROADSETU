/** The honest gaps between this prototype and a pilot, and the path for each. Shown in Setu Control and the README. */
export const GAPS: { gap: string; level: "High" | "Medium" | "Low"; path: string }[] = [
  { gap: "Impact numbers are simulated", level: "High", path: "The demo fleet is simulated (marked 🎭). The cab already keeps real GPS trips' “Did it help?” answers apart from the simulation; a real-road GPS clip is planned for the demo video." },
  { gap: "SMS posts work in the demo only", level: "Medium", path: "Real carrier SMS needs Indian DLT sender registration and a telecom gateway. Production plugs any gateway into POST /api/sms/inbound, signed with the x-sms-key header." },
  { gap: "No NHAI or state partner yet", level: "Medium", path: "Designed for a 40 km UP PWD pilot on the Shamli–Muzaffarnagar road, or the Yamuna Expressway with its authority, using existing toll plazas and panchayat roadside posts." },
  { gap: "Camera fog meter tested on synthetic fog", level: "Medium", path: "Validated on synthetic fog frames, with night and glare refused. Real photos can now be read in the cab; calibration on real foggy mornings is phase 1 of a pilot." },
  { gap: "Language model needs its server", level: "Low", path: "Qwen 2.5 3B via Ollama is installed and started by ./infra/azure/deploy.sh; the header badge shows live whether it answers. To be checked on the Azure VM after deploy. Without it, the rules answer everything." },
  { gap: "Two rural zones are examples", level: "Low", path: "OpenStreetMap maps no school on the first 20 km; the Banat and Butrara zones are badged “example” until the road authority uploads its own GIS." },
  { gap: "No real-road drive recorded yet", level: "Medium", path: "Every drive shown is the simulator, or test GPS positions matched to the real road line. A short clip of the cab on a real road, speaking the speed, is planned before submission." },
  { gap: "A web page sleeps when the phone locks", level: "Low", path: "The cab holds the Screen Wake Lock so the display stays on. A native Android app, or Rajmargyatra integration, is the next step for background audio." },
];
