import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chainage, locate, type RoadLine } from "@roadsetu/brain";

const line = JSON.parse(readFileSync(new URL("../road/yamuna-osm.json", import.meta.url), "utf8")) as RoadLine;
const ch = chainage(line);

describe("OpenStreetMap road line (GPS mode without AWS)", () => {
  it("is the whole expressway and credits OpenStreetMap", () => {
    expect(ch.lengthM / 1000).toBeGreaterThan(160);
    expect(ch.lengthM / 1000).toBeLessThan(170);
    expect(line.source).toMatch(/OpenStreetMap/);
  });

  it("puts a fix at Baldeo, Mathura near km 127, on the road", () => {
    const loc = locate(line, ch, 27.394141, 77.816949)!;
    expect(loc.km).toBeGreaterThan(125);
    expect(loc.km).toBeLessThan(129);
    expect(loc.offsetM).toBeLessThan(50);
  });

  it("knows a point far away is not on this road", () => {
    const loc = locate(line, ch, 23.41, 85.44);
    expect(loc == null || loc.offsetM > 1000).toBe(true);
  });
});
