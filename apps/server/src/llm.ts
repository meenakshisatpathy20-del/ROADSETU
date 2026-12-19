/**
 * The language model, on our own server. Any OpenAI-compatible chat endpoint works:
 *  - Ollama or llama.cpp on the same machine (default: http://127.0.0.1:11434/v1, model qwen2.5:3b)
 *  - Azure OpenAI or any hosted endpoint, with LLM_URL, LLM_MODEL and LLM_KEY.
 *
 *   LLM_URL    base URL ending in /v1
 *   LLM_MODEL  model name
 *   LLM_KEY    API key, if the endpoint needs one (never in the repository)
 *   LLM=off    turn the model off; the rules write every text
 *
 * The model never sets a signal. It reads words, writes words, and can only *propose* actions
 * that a person approves. When it is unreachable, every feature falls back to the rules.
 */

export const llmConfig = {
  on: process.env.LLM !== "off",
  url: (process.env.LLM_URL ?? "http://127.0.0.1:11434/v1").replace(/\/$/, ""),
  model: process.env.LLM_MODEL ?? "qwen2.5:3b",
  key: process.env.LLM_KEY ?? "",
  /** Control-room answers (agent, drafts). Driver-facing calls pass their own, shorter limit. */
  timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 15_000),
};

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
}
export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}
export interface ToolSpec {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

let downUntil = 0;
let lastOk = 0;
let inflight = 0;

/** Is the model working on a request now? Ollama runs one at a time here, so a new one would queue. */
export const llmBusy = () => inflight > 0;

/** Is a model answering right now (for the status badge)? */
export const llmStatus = () => ({ on: llmConfig.on, model: llmConfig.model, reachable: llmConfig.on && Date.now() - lastOk < 10 * 60_000 });

/** One chat completion, or null when no model is reachable (then the caller uses its rules). */
export async function chat(
  messages: ChatMessage[],
  opts: { tools?: ToolSpec[]; maxTokens?: number; temperature?: number; json?: boolean; timeoutMs?: number } = {},
): Promise<{ content: string | null; toolCalls: ToolCall[] } | null> {
  if (!llmConfig.on || Date.now() < downUntil) return null;
  inflight++;
  try {
    const r = await fetch(`${llmConfig.url}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(llmConfig.key ? { authorization: `Bearer ${llmConfig.key}`, "api-key": llmConfig.key } : {}) },
      body: JSON.stringify({
        model: llmConfig.model,
        messages,
        max_tokens: opts.maxTokens ?? 400,
        temperature: opts.temperature ?? 0.2,
        ...(opts.tools ? { tools: opts.tools, tool_choice: "auto" } : {}),
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? llmConfig.timeoutMs),
    });
    if (!r.ok) throw new Error(`model ${r.status}`);
    const data = (await r.json()) as { choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] } }[] };
    const m = data.choices?.[0]?.message;
    lastOk = Date.now();
    return { content: m?.content?.trim() || null, toolCalls: m?.tool_calls ?? [] };
  } catch (e) {
    // A slow answer only fails this call (the caller uses its rules). A model that is not there at
    // all is skipped for a minute, so no request keeps waiting on it.
    if ((e as Error).name === "TimeoutError") return null;
    downUntil = Date.now() + 60_000;
    if (!warned) console.warn(`[model] not reachable at ${llmConfig.url} (${(e as Error).message}); the rules write the text`);
    warned = true;
    return null;
  } finally {
    inflight--;
  }
}
let warned = false;

/** A short text for a person to read, or null (then the rules' text is used). */
export async function draft(system: string, prompt: string, maxTokens = 400): Promise<string | null> {
  const r = await chat(
    [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
    { maxTokens },
  );
  return r?.content ?? null;
}

/** For tests: forget that the model was down. */
export function resetLlmState() {
  downUntil = 0;
  warned = false;
}

/**
 * A live check for the status badge: does the model server answer within the limit, and does it have
 * the configured model? It lists models (no generation), so it costs the model nothing.
 */
export async function aiHealth(timeoutMs = 1500): Promise<{ online: boolean; model: string; latencyMs: number }> {
  const t0 = Date.now();
  if (!llmConfig.on) return { online: false, model: llmConfig.model, latencyMs: 0 };
  try {
    const r = await fetch(`${llmConfig.url}/models`, {
      headers: llmConfig.key ? { authorization: `Bearer ${llmConfig.key}`, "api-key": llmConfig.key } : {},
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latencyMs = Date.now() - t0;
    if (!r.ok) return { online: false, model: llmConfig.model, latencyMs };
    const data = (await r.json().catch(() => ({}))) as { data?: { id?: string }[] };
    const ids = (data.data ?? []).map((m) => m.id ?? "");
    // Online only if the configured model is there: Ollama answers with an empty list before a pull finishes.
    const online = ids.some((id) => id === llmConfig.model || id === `${llmConfig.model}:latest`);
    if (online) lastOk = Date.now();
    return { online, model: llmConfig.model, latencyMs };
  } catch {
    return { online: false, model: llmConfig.model, latencyMs: Date.now() - t0 };
  }
}
