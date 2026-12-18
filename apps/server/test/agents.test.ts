import { describe, expect, it } from "vitest";
import { fogBriefing, fogRisk, parseMetar, shiftSummary, understand } from "../src/agents.js";
import { World } from "../src/world.js";

describe("fog-risk briefing from airport weather (rules decide; AI only writes)", () => {
  it("reads visibility in metres, wind, temperature and fog from an Indian METAR", () => {
    const m = parseMetar("VIAG 152330Z 00000KT 0050 FG VV/// 07/07 Q1019 NOSIG");
    expect(m).toMatchObject({ station: "VIAG", visM: 50, windKt: 0, tempC: 7, dewC: 7, fog: true });
    const d = parseMetar("METAR VIDP 160600Z 27006KT 240V300 9999 NSC 18/M02 Q1016");
    expect(d).toMatchObject({ station: "VIDP", visM: 10000, windKt: 6, tempC: 18, dewC: -2, fog: false });
  });

  it("proposes fog watch for low visibility, or saturated calm air at night, and not on a clear day", () => {
    const fog = parseMetar("VIAG 152330Z 00000KT 0400 BR 09/08 Q1019");
    expect(fogRisk([fog], 5).evidence).toEqual(["VIAG: visibility 400 m"]);
    const setup = parseMetar("VIDP 151630Z 00002KT 3000 HZ 10/09 Q1018");
    expect(fogRisk([setup], 22).risk).toBe(true); // 10/09 °C, 2 kt, 22:00 IST
    expect(fogRisk([setup], 13).risk).toBe(false); // same air at 1 pm: no
    const clear = parseMetar("VIDP 160600Z 27006KT 9999 NSC 18/M02 Q1016");
    expect(fogRisk([clear], 23).risk).toBe(false);
  });

  it("puts a proposal in front of a person (no AWS: rule-written text); approving it turns fog watch on", async () => {
    const w = new World("t", "yamuna-mathura");
    w.setFogWatch(false);
    const r = await fogBriefing(w, [parseMetar("VIAG 152330Z 00000KT 0050 FG VV/// 07/07 Q1019")]);
    expect(r.proposed).toBe(true);
    const p = w.proposals.find((x) => x.kind === "fogwatch")!;
    expect(p.writtenBy).toBe("rules");
    expect(p.text).toContain("VIAG: visibility 50 m");
    expect(w.fogWatchActive).toBe(false); // nothing changes until a person decides
    w.decide(p.id, true);
    expect(w.fogWatchActive).toBe(true);
  });

  it("shift summary and voice fallback work without AWS", async () => {
    const w = new World("t", "yamuna-mathura");
    const s = await shiftSummary(w);
    expect(s.by).toBe("rules");
    expect(s.text).toMatch(/^Fog watch ON\. Blocks:/);
    expect(await understand("bhai gaadi kharab ho gayi")).toBeNull(); // no model: no guess
  });
});
