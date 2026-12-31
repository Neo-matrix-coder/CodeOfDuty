import {
  CRITICAL_FIELD_KEYS,
  EditableBrief,
  EditableBriefSection,
  ExtractedField,
  FieldStatus,
  TO_BE_CONFIRMED,
} from "../types";
import type { GoldfishResult } from "./stage2-goldfish";
import type { RawExtractedField } from "./stage1-elephant";

export interface Stage3Input {
  sanitizedInput: string;
  stage1: RawExtractedField[];
  stage1Warnings: string[];
  stage1Questions: { id: string; priority: "P1" | "P2"; question: string; linked_field: string; confidence_score: number }[];
  goldfish: GoldfishResult;
  injectionDetected: boolean;
}

export interface Stage3Output {
  fields: ExtractedField[];
  brief: EditableBrief;
  questions: { id: string; priority: "P1" | "P2"; question: string; linked_field: string; confidence_score: number }[];
  warnings: string[];
  scopeReadinessScore: number;
}

const VAGUE_TERMS: RegExp[] = [
  /\bmodern\b/i,
  /\bquickly\b/i,
  /\basap\b/i,
  /\bfast\b/i,
  /\bsoon\b/i,
  /\bnext month\b/i,
  /\baround\b/i,
  /\bmaybe\b/i,
  /\bapprox\b/i,
  /\bcheaper\b/i,
  /\bcheap\b/i,
  /\bstuff\b/i,
  /\betc\b/i,
  /\bkam\b/i,
  /\bjaldi\b/i,
  /\bsasta\b/i,
  /\bbasic\b/i,
  /\bclean\b/i,
  /\bnice\b/i,
];

const WEEKDAY_RE = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
const DURATION_RE = /\b\d+\s*(weeks?|days?|months?)\b/i;

const HIGH_RISK_KEYS = new Set(["budget", "timeline", "deliverables"]);

function findOffset(
  input: string,
  quote: string,
  usedSpans: Set<string>,
): [number, number] | null {
  if (!quote) return null;

  const occurrences: [number, number][] = [];

  // 1. Exact (case-sensitive) match first.
  let idx = input.indexOf(quote);
  while (idx !== -1) {
    occurrences.push([idx, idx + quote.length]);
    idx = input.indexOf(quote, idx + 1);
  }

  // 2. Case-insensitive fallback.
  if (occurrences.length === 0) {
    const lowerInput = input.toLowerCase();
    const lowerQuote = quote.toLowerCase();
    let j = lowerInput.indexOf(lowerQuote);
    while (j !== -1) {
      occurrences.push([j, j + quote.length]);
      j = lowerInput.indexOf(lowerQuote, j + 1);
    }
  }

  // Disambiguate duplicates: first unmatched span.
  for (const [start, end] of occurrences) {
    const key = `${start}:${end}`;
    if (!usedSpans.has(key)) {
      usedSpans.add(key);
      return [start, end];
    }
  }

  return null;
}

function hasVagueTerm(text: string): boolean {
  return VAGUE_TERMS.some((re) => re.test(text));
}

function vagueTermDensity(quote: string): number {
  if (!quote) return 0;
  let hits = 0;
  for (const re of VAGUE_TERMS) {
    const matches = quote.match(re);
    if (matches) hits += matches.length;
  }
  const words = quote.split(/\s+/).filter(Boolean).length || 1;
  return hits / words;
}

function fieldKeyOf(raw: RawExtractedField): string {
  return (raw.key || "").toLowerCase().replace(/[^a-z0-9_]/g, "_") || "other";
}

function makeField(
  key: string,
  label: string,
  status: FieldStatus,
  value: string,
  exactQuote: string | null,
  offset: [number, number] | null,
  reasons: string[],
  flags: string[],
  score: number,
): ExtractedField {
  return {
    key,
    label,
    status,
    value,
    exact_quote: exactQuote,
    offset,
    evidence_source: offset ? "verbatim_substring_match" : "none",
    confidence_score: Math.min(100, Math.max(0, Math.round(score))),
    confidence_reasons: reasons,
    flags,
  };
}

export function runStage3(input: Stage3Input): Stage3Output {
  const { sanitizedInput, stage1, goldfish } = input;
  const warnings = [...input.stage1Warnings];
  const usedSpans = new Set<string>();

  const goldfishDowngrade = new Set(
    (goldfish.critique.downgradeFieldKeys ?? []).map((k) => k.toLowerCase()),
  );
  const goldfishAgreed = new Set(
    (goldfish.critique.agreedFieldKeys ?? []).map((k) => k.toLowerCase()),
  );

  const timelineContradiction =
    WEEKDAY_RE.test(sanitizedInput) && DURATION_RE.test(sanitizedInput);

  const processed: ExtractedField[] = [];

  for (const raw of stage1) {
    const key = fieldKeyOf(raw);
    const label = raw.label || key;
    const quote = raw.exact_quote ?? null;
    const stageStatus = raw.status ?? "UNCLEAR";
    const value = raw.value ?? (quote ?? TO_BE_CONFIRMED);

    const offset = quote ? findOffset(sanitizedInput, quote, usedSpans) : null;
    const exactMatch =
      offset && quote && sanitizedInput.slice(offset[0], offset[1]) === quote;
    const caseInsensitiveMatch =
      offset &&
      quote &&
      !exactMatch &&
      sanitizedInput
        .slice(offset[0], offset[1])
        .toLowerCase() === quote.toLowerCase();

    let status = stageStatus;
    const flags: string[] = [...(raw.flags ?? [])];
    const reasons: string[] = [...(raw.confidence_reasons ?? [])];

    // Hard anti-hallucination gate: CONFIRMED without a verbatim match.
    if (status === "CONFIRMED" && !offset) {
      status = "MISSING";
      flags.push("ungrounded_confirmed");
      warnings.push(
        `Field "${key}" was marked CONFIRMED but has no verbatim match in the input; downgraded to MISSING.`,
      );
    }

    // Vague-term downgrade.
    const quoteText = quote ?? "";
    const valueText = String(value ?? "");
    const hasVague = hasVagueTerm(quoteText) || hasVagueTerm(valueText);
    if (hasVague && status !== "MISSING") {
      status = "UNCLEAR";
      flags.push("vague_term");
      reasons.push("Quote contains vague/relative term");
    }

    // Goldfish critic downgrade.
    if (goldfishDowngrade.has(key) && status !== "MISSING") {
      status = "UNCLEAR";
      flags.push("goldfish_downgrade");
      reasons.push("Goldfish critic flagged gap/assumption");
    }

    // Contradiction handling for timeline.
    const isContradicted =
      timelineContradiction && key === "timeline";
    if (isContradicted && status !== "MISSING") {
      status = "UNCLEAR";
      flags.push("contradiction");
      reasons.push("Conflicting timeline signals detected");
    }

    // Confidence scoring (objective signals only).
    let score = 0;
    if (exactMatch) score += 60;
    else if (caseInsensitiveMatch) score += 35;
    else score += 0;

    if (status === "CONFIRMED") score += 25;
    else if (status === "UNCLEAR") score += 10;
    else score += 0;

    if (goldfishAgreed.has(key)) score += 10;
    if (goldfishDowngrade.has(key)) score -= 20;
    if (isContradicted) score -= 25;
    if (hasVague) score -= 20;

    const density = vagueTermDensity(quoteText);
    score -= Math.round(density * 20);

    // High-risk category gating.
    if (HIGH_RISK_KEYS.has(key) && score > 80) score = 80;

    processed.push(
      makeField(key, label, status, value, quote, offset, reasons, flags, score),
    );
  }

  // Critical slots rubric: every critical slot must exist.
  const presentKeys = new Set(processed.map((f) => f.key));
  for (const critical of CRITICAL_FIELD_KEYS) {
    if (!presentKeys.has(critical)) {
      processed.push(
        makeField(
          critical,
          critical.replace(/_/g, " "),
          "MISSING",
          TO_BE_CONFIRMED,
          null,
          null,
          ["Critical slot not present in request"],
          ["missing_critical"],
          0,
        ),
      );
    }
  }

  // Sort: critical fields first, then by key.
  const criticalOrder = [...CRITICAL_FIELD_KEYS];
  processed.sort((a, b) => {
    const ai = criticalOrder.indexOf(a.key);
    const bi = criticalOrder.indexOf(b.key);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.key.localeCompare(b.key);
  });

  // EditableBrief: any unconfirmed/missing value locked as "To be confirmed".
  const getSection = (key: string): EditableBriefSection => {
    const field = processed.find((f) => f.key === key);
    const confirmed = field?.status === "CONFIRMED";
    const content = confirmed ? (field?.value ?? TO_BE_CONFIRMED) : TO_BE_CONFIRMED;
    return { title: key, content, locked: !confirmed };
  };

  const brief: EditableBrief = {
    project_overview: getSection("project_type"),
    deliverables: getSection("deliverables"),
    timeline: getSection("timeline"),
    budget: getSection("budget"),
    content_ownership_dod: getSection("content_ownership"),
  };

  // Scope readiness score: confirmed critical slots / total critical slots.
  const confirmedCritical = processed.filter(
    (f) => criticalOrder.includes(f.key) && f.status === "CONFIRMED",
  ).length;
  const scopeReadinessScore = Math.round((confirmedCritical / criticalOrder.length) * 100);

  // Questions: stage1 questions + P1 for missing critical fields.
  const existingQuestionFields = new Set(input.stage1Questions.map((q) => q.linked_field));
  const questions = [...input.stage1Questions];
  for (const critical of criticalOrder) {
    const field = processed.find((f) => f.key === critical);
    if (field && field.status !== "CONFIRMED" && !existingQuestionFields.has(critical)) {
      questions.push({
        id: `q-${critical}`,
        priority: "P1",
        question: `Please confirm your ${critical.replace(/_/g, " ")}.`,
        linked_field: critical,
        confidence_score: 100,
      });
      existingQuestionFields.add(critical);
    }
  }

  return {
    fields: processed,
    brief,
    questions,
    warnings,
    scopeReadinessScore,
  };
}
