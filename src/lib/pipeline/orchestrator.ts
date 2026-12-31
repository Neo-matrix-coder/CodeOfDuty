import { sanitizeInput, wrapForLLM } from "../sanitizer";
import { runStage1 } from "./stage1-elephant";
import { runStage2 } from "./stage2-goldfish";
import { runStage3 } from "./stage3-verifier";
import type { AnalyzeResponse, StageTimings, VerificationMode, BadgeLabel } from "../types";

export interface OrchestratorInput {
  rawRequest: string;
  enableGoldfish?: boolean;
}

export async function orchestrate(
  input: OrchestratorInput,
): Promise<AnalyzeResponse> {
  const t0 = Date.now();

  // Sanitizer
  const tSan = Date.now();
  const sanitized = sanitizeInput(input.rawRequest);
  const sanitizerMs = Date.now() - tSan;

  // Stage 1 — Elephant extraction (delimiter-wrapped sanitized input)
  const t1 = Date.now();
  const stage1 = await runStage1(wrapForLLM(sanitized.sanitized_input));
  const stage1Ms = Date.now() - t1;

  // Stage 2 — Goldfish critic (graceful degradation)
  const t2 = Date.now();
  const enableGoldfish = input.enableGoldfish !== false;
  const goldfish = await runStage2(
    input.rawRequest,
    { fields: stage1.fields, warnings: stage1.warnings, questions: stage1.questions },
    enableGoldfish,
  );
  const stage2Ms = Date.now() - t2;

  // Verification mode / badge
  let verificationMode: VerificationMode;
  let badgeLabel: BadgeLabel;
  if (!enableGoldfish) {
    verificationMode = "SINGLE_PASS_USER_TOGGLED";
    badgeLabel = "1-Pass + Deterministic";
  } else if (goldfish.available) {
    verificationMode = "FULL_2_PASS";
    badgeLabel = "Full 2-Pass Verified";
  } else {
    verificationMode = "DETERMINISTIC_FALLBACK";
    badgeLabel = "Deterministic Fallback";
  }

  // Stage 3 — Deterministic verifier + TBC compiler + confidence scorer
  const t3 = Date.now();
  const stage3 = runStage3({
    sanitizedInput: sanitized.sanitized_input,
    stage1: stage1.fields,
    stage1Warnings: stage1.warnings,
    stage1Questions: stage1.questions,
    goldfish,
    injectionDetected: sanitized.injection_detected,
  });
  const stage3Ms = Date.now() - t3;

  const totalMs = Date.now() - t0;

  const timings_ms: StageTimings = {
    sanitizer_ms: sanitizerMs,
    stage1_ms: stage1Ms,
    stage2_ms: stage2Ms,
    stage3_ms: stage3Ms,
    total_ms: totalMs,
  };

  const allWarnings = [
    ...sanitized.warnings,
    ...(goldfish.error ? [`Goldfish critic unavailable: ${goldfish.error}`] : []),
    ...stage3.warnings,
  ];

  return {
    sanitized_input: sanitized.sanitized_input,
    injection_detected: sanitized.injection_detected,
    verification_mode: verificationMode,
    badge_label: badgeLabel,
    scope_readiness_score: stage3.scopeReadinessScore,
    fields: stage3.fields,
    brief: stage3.brief,
    questions: stage3.questions,
    warnings: allWarnings,
    timings_ms: timings_ms,
  };
}
