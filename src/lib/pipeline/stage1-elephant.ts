import { callStructuredJSON } from "../llm-adapter";
import type { FieldStatus, ClientQuestion } from "../types";

export interface RawExtractedField {
  key?: string;
  label?: string;
  status?: FieldStatus;
  value?: string;
  exact_quote?: string | null;
  confidence_score?: number;
  confidence_reasons?: string[];
  flags?: string[];
}

export interface RawStage1Output {
  fields: RawExtractedField[];
  warnings: string[];
  questions: ClientQuestion[];
}

export interface Stage1Result {
  fields: RawExtractedField[];
  warnings: string[];
  questions: ClientQuestion[];
  raw: string;
}

const SYSTEM_PROMPT = `You are a meticulous brief-extraction assistant for a project-scoping tool.

TASK
Extract structured fields from the client request below. Return STRICT JSON only, no markdown fences, no prose outside the JSON.

OUTPUT SCHEMA
{
  "fields": [
    {
      "key": "project_type | style | deliverables | design_references | timeline | budget | content_ownership | definition_of_done | other",
      "label": "human readable label",
      "status": "CONFIRMED | UNCLEAR | MISSING",
      "value": "short extracted value or 'To be confirmed'",
      "exact_quote": "verbatim substring from the request, or null if none",
      "confidence_score": 0-100,
      "confidence_reasons": ["..."],
      "flags": ["..."]
    }
  ],
  "warnings": ["..."],
  "questions": [
    {"id": "q1", "priority": "P1", "question": "...", "linked_field": "...", "confidence_score": 0-100}
  ]
}

RULES (hard constraints):
1. exact_quote MUST be a verbatim substring of the client request. Copy character-for-character. Do not paraphrase.
2. Do NOT generate character indices, offsets, or positions. Do not invent [start:end] ranges.
3. Do NOT invent facts that are not stated in the request. If unknown, status = "MISSING", value = "To be confirmed", exact_quote = null.
4. Prefer CONFIRMED only when a clear verbatim statement exists; otherwise UNCLEAR or MISSING.
5. Return valid JSON only.
`;

export async function runStage1(
  sanitizedInput: string,
  timeoutMs = 30_000,
): Promise<Stage1Result> {
  const userPrompt = `CLIENT REQUEST:\n<<>>\n${sanitizedInput}\n<<>>\n\nExtract fields per the schema.`;

  const { data, raw } = await callStructuredJSON<RawStage1Output>({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    timeoutMs,
  });

  return {
    fields: data.fields ?? [],
    warnings: data.warnings ?? [],
    questions: data.questions ?? [],
    raw,
  };
}
