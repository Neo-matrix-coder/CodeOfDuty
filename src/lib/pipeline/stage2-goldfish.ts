import { callStructuredJSON } from "../llm-adapter";

export interface GoldfishCritique {
  assumptions: string[];
  gapFilling: string[];
  vagueTerms: string[];
  contradictions: string[];
  agreedFieldKeys: string[];
  downgradeFieldKeys: string[];
}

export interface GoldfishResult {
  enabled: boolean;
  skipped: boolean;
  available: boolean;
  critique: GoldfishCritique;
  raw?: string;
  error?: string;
}

const SYSTEM_PROMPT = `You are a context-isolated critic auditing a draft field extraction.

You receive ONLY:
1. The original client request.
2. The draft JSON produced by an extraction pass (Stage 1).

You do NOT see the extraction reasoning chain. Judge the draft solely against the original request.

AUDIT FOR:
- Unstated assumptions: facts in the draft that are not in the request.
- Silent gap-filling: missing fields the draft invented values for.
- Vague / relative terms in quotes: modern, quickly, asap, fast, soon, next month, around, maybe, approx, cheaper, cheap, stuff, etc, kam, jaldi, sasta, basic, clean, nice.
- Contradictions: e.g. "launch Friday" vs "take 2 weeks".

Return STRICT JSON only:
{
  "assumptions": ["..."],
  "gapFilling": ["..."],
  "vagueTerms": ["..."],
  "contradictions": ["..."],
  "agreedFieldKeys": ["project_type", ...],
  "downgradeFieldKeys": ["timeline", ...]
}
`;

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

function isRetryable(err: unknown): boolean {
  if (err instanceof Error && err.message.includes("timed out")) return true;
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runStage2(
  originalRequest: string,
  draftJson: unknown,
  enableGoldfish: boolean,
  timeoutMs = 30_000,
): Promise<GoldfishResult> {
  if (!enableGoldfish) {
    return {
      enabled: false,
      skipped: true,
      available: false,
      critique: {
        assumptions: [],
        gapFilling: [],
        vagueTerms: [],
        contradictions: [],
        agreedFieldKeys: [],
        downgradeFieldKeys: [],
      },
    };
  }

  const userPrompt = `ORIGINAL REQUEST:\n${originalRequest}\n\nDRAFT JSON:\n${JSON.stringify(draftJson, null, 2)}`;

  let lastError: unknown = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { data, raw } = await callStructuredJSON<GoldfishCritique>({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt,
        timeoutMs,
      });
      return {
        enabled: true,
        skipped: false,
        available: true,
        critique: data,
        raw,
      };
    } catch (err) {
      lastError = err;
      const retryable =
        err instanceof Error &&
        (err.message.includes("429") ||
          err.message.includes("50") ||
          isRetryable(err));
      if (!retryable || attempt === MAX_RETRIES) break;
      await sleep(BASE_DELAY_MS * 2 ** attempt);
    }
  }

  // Graceful degradation: never fail the request.
  return {
    enabled: true,
    skipped: false,
    available: false,
    critique: {
      assumptions: [],
      gapFilling: [],
      vagueTerms: [],
      contradictions: [],
      agreedFieldKeys: [],
      downgradeFieldKeys: [],
    },
    error: lastError instanceof Error ? lastError.message : String(lastError),
  };
}
