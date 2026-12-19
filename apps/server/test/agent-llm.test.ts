import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { askAgent, understand } from "../src/agents.js";
import { llmConfig, resetLlmState } from "../src/llm.js";
import { World } from "../src/world.js";

/** A stand-in for Ollama / llama.cpp / Azure OpenAI: the same chat-completions shape, scripted replies. */
let replies: unknown[] = [];
const seen: { messages: { role: string; content: string | null }[]; tools?: unknown[] }[] = [];
let server: Server;
const original = { ...llmConfig };

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      seen.push(JSON.parse(body));
      const message = replies.shift() ?? { role: "assistant", content: "ok" };
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  llmConfig.on = true;
  llmConfig.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
});
afterAll(() => {
  Object.assign(llmConfig, original);
  resetLlmState();
  server.close();
});
beforeEach(() => {
  replies = [];
  seen.length = 0;
  resetLlmState();
});

describe("Setu agent with a language model (OpenAI-compatible endpoint on our own server)", () => {
  it("looks at the data through tools, proposes a patrol for a person to approve, then answers", async () => {
    const w = new World("t", "yamuna-mathura");
    replies = [
      { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "road_status", arguments: "{}" } }] },
      { role: "assistant", content: null, tool_calls: [{ id: "c2", type: "function", function: { name: "propose_patrol", arguments: JSON.stringify({ km: 112, dir: "up", reason: "Most speeding near km 112" }) } }] },
      { role: "assistant", content: "Patrol ko km 112 bhejiye; maine proposal rakha hai, aap approve karein." },
    ];
    const r = await askAgent(w, "Patrol kahan bhejun?");
    expect(r.by).toBe("model");
    expect(r.used).toEqual(["road_status", "propose_patrol"]);
    expect(r.answer).toMatch(/km 112/);
    // The model gets the tool list and sees each tool's result before it answers.
    expect(seen[0].tools?.length).toBeGreaterThan(3);
    expect(seen[1].messages.at(-1)).toMatchObject({ role: "tool" });
    // Only a proposal: nothing changes until the officer approves.
    const p = w.proposals.find((x) => x.kind === "patrol");
    expect(p).toMatchObject({ status: "open", atKm: 112, dir: "up" });
  });

  it("falls back to the rules when the model is unreachable", async () => {
    const w = new World("t", "yamuna-mathura");
    llmConfig.url = "http://127.0.0.1:9/v1";
    try {
      const r = await askAgent(w, "What is happening on the road?");
      expect(r.by).toBe("rules");
      expect(r.answer).toMatch(/Fog watch (on|off)/);
      // Asked where to send a patrol, the rules still name a place and put a proposal in front of the officer.
      const p = await askAgent(w, "Where should the patrol go now?");
      expect(p.answer).toMatch(/Patrol: km \d+/);
      expect(w.proposals.some((x) => x.kind === "patrol" && x.status === "open")).toBe(true);
    } finally {
      llmConfig.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
      resetLlmState();
    }
  });

  it("maps a driver's free words to a fixed command, and drops anything outside the list", async () => {
    replies = [{ role: "assistant", content: JSON.stringify({ intent: "visibility", visM: 40 }) }];
    expect(await understand("bhai aage kuch nahi dikh raha, chalis meter bas")).toEqual({ intent: "visibility", visM: 40 });
    replies = [{ role: "assistant", content: JSON.stringify({ intent: "open_the_toll_gate" }) }];
    expect(await understand("toll khol do")).toBeNull();
  });
});

describe("a driver's help request reaches the control room as a decision", () => {
  it("puts a patrol proposal in front of the officer, written by the rules; approving it tells drivers a patrol is coming", async () => {
    const { World } = await import("../src/world.js");
    const w = new World("t", "yamuna-mathura");
    const p = w.proposePatrol(120.4, "down", "A driver asked for help.", ["phone-x at km 120.4"], "rules", "Driver's help request");
    expect(p).toMatchObject({ kind: "patrol", writtenBy: "rules", status: "open" });
    w.decide(p!.id, true);
    expect(w.notices.at(-1)?.en).toMatch(/patrol is on its way to km 120.4/);
  });
});
