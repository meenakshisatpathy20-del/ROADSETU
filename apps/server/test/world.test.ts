import { describe, expect, it } from "vitest";
import { FleetSim, foggyMorning } from "../src/sim.js";
import { TRUST_BY_SOURCE, World } from "../src/world.js";

function fakeClock(start = Date.UTC(2026, 11, 18, 0, 0)) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("World (integration)", () => {
  it("the server, not the client, decides trust", () => {
    const w = new World("t", "yamuna-mathura");
    const r = w.addReading({ kind: "stopped", source: "driver_voice", senderId: "x", km: 141, dir: "up" });
    expect(r.trust).toBe(TRUST_BY_SOURCE.driver_voice);
    expect(r.trust).toBe("medium");
  });

  it("the scripted foggy morning turns the blocks behind the truck red and warns a phone behind", () => {
    const clock = fakeClock();
    const w = new World("t", "yamuna-mathura", clock.now);
    const sim = new FleetSim(w, 0);
    sim.add({ id: "phone-car-me", kind: "car", km: 137.4, dir: "up", speedKmh: 50, desiredKmh: 50, complies: true, stopped: false, manual: true });
    w.updateVehicle({ vehicleId: "phone-car-me", kind: "car", km: 137.4, dir: "up", speedKmh: 50, lang: "hi" });
    for (const step of foggyMorning(140.6).filter((s) => s.atS <= 14)) {
      step.run(w, sim);
      clock.advance(1000);
    }
    w.recompute();
    const red = w.snapshot.signals.filter((s) => s.dir === "up" && s.state === "danger").map((s) => s.kmStart);
    expect(red).toEqual([138, 139, 140]);
    const cab = w.cabState("phone-car-me")!;
    expect(cab.message.state).toBe("slow"); // km 137 is the yellow approach block
    w.updateVehicle({ vehicleId: "phone-car-me", kind: "car", km: 138.2, dir: "up", speedKmh: 40 });
    w.recompute();
    const cab2 = w.cabState("phone-car-me")!;
    expect(cab2.message.state).toBe("danger");
    expect(cab2.message.spoken).toMatch(/^Khatra aage/);
    expect(cab2.message.big).toBe("2200 m");
  });

  it("a phone 4 km behind the crash gets a distant warning even though its own block has no data", () => {
    const clock = fakeClock();
    const w = new World("t", "yamuna-mathura", clock.now);
    w.setFogWatch(true);
    w.updateVehicle({ vehicleId: "phone-truck-far", kind: "truck", km: 136.4, dir: "up", speedKmh: 50, lang: "en" });
    w.addReading({ kind: "stopped", source: "patrol", senderId: "p", km: 140.5, dir: "up" });
    w.recompute();
    const cab = w.cabState("phone-truck-far")!;
    expect(cab.message.state).toBe("nodata");
    expect(cab.ahead?.state).toBe("danger");
    expect(cab.ahead?.distanceM).toBe(4100);
    expect(cab.ahead?.text).toBe("Danger 4.1 km ahead · vehicle stopped");
    // Other carriageway: no warning.
    w.updateVehicle({ vehicleId: "phone-car-other", kind: "car", km: 136.4, dir: "down", speedKmh: 50 });
    expect(w.cabState("phone-car-other")!.ahead).toBeNull();
    // Beyond 5 km: no warning.
    w.updateVehicle({ vehicleId: "phone-car-far", kind: "car", km: 134.0, dir: "up", speedKmh: 50 });
    expect(w.cabState("phone-car-far")!.ahead).toBeNull();
  });

  it("acknowledgements are counted for drivers in danger blocks", () => {
    const w = new World("t", "yamuna-mathura");
    w.addReading({ kind: "stopped", source: "patrol", senderId: "p", km: 141.2, dir: "up" });
    w.updateVehicle({ vehicleId: "phone-car-1", kind: "car", km: 140.2, dir: "up", speedKmh: 30 });
    w.updateVehicle({ vehicleId: "phone-car-2", kind: "car", km: 139.6, dir: "up", speedKmh: 30 });
    w.recompute();
    w.acknowledge("phone-car-1");
    expect(w.ackSummary()).toEqual({ inDanger: 2, acknowledged: 1 });
  });

  it("reset clears readings and signal history", () => {
    const w = new World("t", "yamuna-mathura");
    w.addReading({ kind: "visibility", source: "patrol", senderId: "p", km: 150.4, dir: "up", visM: 40 });
    expect(w.snapshot.signals.some((s) => s.state === "hold")).toBe(true);
    w.reset();
    expect(w.snapshot.signals.some((s) => s.state === "hold")).toBe(false);
  });

  it("the virtual tail-light reaches a phone closing on a slow tractor", () => {
    const w = new World("t", "rural-sugar-belt");
    w.addReading({ kind: "visibility", source: "patrol", senderId: "p", km: 5.2, dir: "up", visM: 70 });
    w.updateVehicle({ vehicleId: "sim-tractor-1", kind: "tractor", km: 5.4, dir: "up", speedKmh: 18, simulated: true });
    w.updateVehicle({ vehicleId: "phone-bus-1", kind: "bus", km: 5.2, dir: "up", speedKmh: 50 });
    w.recompute();
    const cab = w.cabState("phone-bus-1")!;
    expect(cab.message.state).toBe("tail");
    expect(cab.message.big).toBe("200 m");
  });
});
