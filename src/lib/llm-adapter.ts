type Provider = "groq" | "google" | "openai" | "anthropic";

const DEFAULT_MODELS: Record<Provider, string> = {
  groq: "llama-3.3-70b-versatile",
  google: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-haiku-20240307",
};

export interface LLMCallOptions {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
}

export interface LLMStructuredResult<T> {
  data: T;
  raw: string;
}

export class LLMAdapterError extends Error {
  constructor(message: string, public readonly provider: Provider, public readonly status?: number) {
    super(message);
    this.name = "LLMAdapterError";
  }
}

function resolveProvider(): Provider {
  const raw = (process.env.LLM_PROVIDER || "groq").toLowerCase().trim();
  switch (raw) {
    case "google":
      return "google";
    case "openai":
      return "openai";
    case "anthropic":
      return "anthropic";
    case "groq":
    default:
      return "groq";
  }
}

function resolveModel(provider: Provider): string {
  return process.env.LLM_MODEL || DEFAULT_MODELS[provider];
}

function requiredKey(provider: Provider): string | undefined {
  switch (provider) {
    case "groq":
      return process.env.GROQ_API_KEY;
    case "google":
      return process.env.GEMINI_API_KEY;
    case "openai":
      return process.env.OPENAI_API_KEY;
    case "anthropic":
      return process.env.ANTHROPIC_API_KEY;
  }
}

function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit, timeoutMs: number): Promise<Response> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const controller = new AbortController();
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new LLMAdapterError("LLM request timed out", "groq"));
    }, timeoutMs);
  });
  const race = Promise.race([
    fetch(input, { ...init, signal: controller.signal }),
    timeoutPromise,
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
  return race as Promise<Response>;
}

function stripMarkdownFences(raw: string): string {
  let cleaned = raw.trim();
  const fenceMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  } else {
    cleaned = cleaned.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
  }
  return cleaned;
}

function parseJson<T>(raw: string, provider: Provider): T {
  const cleaned = stripMarkdownFences(raw);
  try {
    return JSON.parse(cleaned) as T;
  } catch (err) {
    throw new LLMAdapterError(
      `Failed to parse LLM JSON response from ${provider}: ${err instanceof Error ? err.message : String(err)}`,
      provider,
    );
  }
}

async function callGroq<T>(opts: LLMCallOptions, timeoutMs: number): Promise<LLMStructuredResult<T>> {
  const key = requiredKey("groq");
  if (!key) throw new LLMAdapterError("GROQ_API_KEY is not set", "groq");

  const body = {
    model: resolveModel("groq"),
    messages: [
      { role: "system", content: opts.systemPrompt },
      { role: "user", content: opts.userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0,
  };

  const res = await fetchWithTimeout(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    timeoutMs,
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new LLMAdapterError(
      `Groq API error ${res.status}: ${text.slice(0, 500)}`,
      "groq",
      res.status,
    );
  }

  const json = await res.json();
  const raw = json.choices?.[0]?.message?.content ?? "";
  return { data: parseJson<T>(raw, "groq"), raw };
}

async function callOpenAI<T>(opts: LLMCallOptions, timeoutMs: number): Promise<LLMStructuredResult<T>> {
  const key = requiredKey("openai");
  if (!key) throw new LLMAdapterError("OPENAI_API_KEY is not set", "openai");

  const body = {
    model: resolveModel("openai"),
    messages: [
      { role: "system", content: opts.systemPrompt },
      { role: "user", content: opts.userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0,
  };

  const res = await fetchWithTimeout(
    "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    timeoutMs,
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new LLMAdapterError(
      `OpenAI API error ${res.status}: ${text.slice(0, 500)}`,
      "openai",
      res.status,
    );
  }

  const json = await res.json();
  const raw = json.choices?.[0]?.message?.content ?? "";
  return { data: parseJson<T>(raw, "openai"), raw };
}

async function callGoogle<T>(opts: LLMCallOptions, timeoutMs: number): Promise<LLMStructuredResult<T>> {
  const key = requiredKey("google");
  if (!key) throw new LLMAdapterError("GEMINI_API_KEY is not set", "google");

  const model = resolveModel("google");
  const body = {
    contents: [{ parts: [{ text: `${opts.systemPrompt}\n\nUSER REQUEST:\n${opts.userPrompt}` }] }],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0,
    },
  };

  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    timeoutMs,
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new LLMAdapterError(
      `Google Gemini API error ${res.status}: ${text.slice(0, 500)}`,
      "google",
      res.status,
    );
  }

  const json = await res.json();
  const raw = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  return { data: parseJson<T>(raw, "google"), raw };
}

async function callAnthropic<T>(opts: LLMCallOptions, timeoutMs: number): Promise<LLMStructuredResult<T>> {
  const key = requiredKey("anthropic");
  if (!key) throw new LLMAdapterError("ANTHROPIC_API_KEY is not set", "anthropic");

  const body = {
    model: resolveModel("anthropic"),
    system: opts.systemPrompt,
    messages: [{ role: "user", content: opts.userPrompt }],
    temperature: 0,
    max_tokens: 4096,
  };

  const res = await fetchWithTimeout(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    timeoutMs,
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new LLMAdapterError(
      `Anthropic API error ${res.status}: ${text.slice(0, 500)}`,
      "anthropic",
      res.status,
    );
  }

  const json = await res.json();
  const raw = json.content?.[0]?.text ?? "";
  return { data: parseJson<T>(raw, "anthropic"), raw };
}

export async function callStructuredJSON<T>(
  opts: LLMCallOptions,
): Promise<LLMStructuredResult<T>> {
  const provider = resolveProvider();
  const timeoutMs = opts.timeoutMs ?? 30_000;

  switch (provider) {
    case "groq":
      return callGroq<T>(opts, timeoutMs);
    case "openai":
      return callOpenAI<T>(opts, timeoutMs);
    case "google":
      return callGoogle<T>(opts, timeoutMs);
    case "anthropic":
      return callAnthropic<T>(opts, timeoutMs);
  }
}
