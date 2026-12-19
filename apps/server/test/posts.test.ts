import { describe, expect, it } from "vitest";
import { World } from "../src/world.js";

const stateAt = (w: World, km: number, dir: "up" | "down") => w.snapshot.signals.find((s) => s.dir === dir && km >= s.kmStart && km < s.kmEnd)!;

describe("roadside posts: reporters who are always there on a quiet road", () => {
  function rural() {
    const w = new World("t", "rural-sugar-belt");
    w.setFogWatch(true);
    w.registerPost({ name: "Petrol pump", km: 18.1, phone: "+91 90000 00103" });
    w.registerPost({ name: "Dhaba", km: 18.6, phone: "9000000104" });
    return w;
  }

  it("a text from a post makes its block yellow (unconfirmed); a second post confirms it", () => {
    const w = rural();
    const r = w.postSms("9000000103", "DHUND 60")!;
    expect(r.reading?.source).toBe("roadside_post");
    expect(r.reply).toMatch(/km 18.1/);
    expect(stateAt(w, 18.1, "up").state).toBe("slow");
    expect(stateAt(w, 18.1, "up").visM).toBeNull(); // one sender: not confirmed yet
    w.postSms("+919000000104", "fog 70");
    expect(stateAt(w, 18.1, "up").visM).not.toBeNull(); // two posts agree
    expect(stateAt(w, 18.1, "down").state).toBe("slow"); // visibility holds for both directions
  });

  it("one post texting again and again is still one sender", () => {
    const w = rural();
    for (let i = 0; i < 5; i++) w.postSms("9000000103", "GAADI RUKI");
    expect(stateAt(w, 18.1, "up").state).not.toBe("danger");
  });

  it("an unknown number is refused, and a text it cannot read gets the help line", () => {
    const w = rural();
    expect(w.postSms("9999999999", "DHUND 50")).toBeNull();
    expect(w.postSms("9000000103", "namaste")!.reading).toBeNull();
  });

  it("in fog watch a phone on a block nobody has reported gets a precautionary number, not just 'drive carefully'", () => {
    const w = new World("t", "rural-sugar-belt");
    w.setFogWatch(true);
    w.updateVehicle({ vehicleId: "c", kind: "car", km: 24.5, dir: "up", speedKmh: 50, lang: "en" });
    w.updateVehicle({ vehicleId: "t", kind: "truck", km: 24.5, dir: "up", speedKmh: 40, lang: "en" });
    const car = w.cabState("c")!.message, truck = w.cabState("t")!.message;
    expect(car.state).toBe("nodata");
    expect(car.maxKmh).toBe(40);
    expect(truck.maxKmh).toBe(30);
    expect(car.line).toMatch(/until someone reports/);
  });
});
