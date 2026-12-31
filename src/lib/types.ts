export type FieldStatus = "CONFIRMED" | "UNCLEAR" | "MISSING";

export type VerificationMode =
  | "FULL_2_PASS"
  | "DETERMINISTIC_FALLBACK"
  | "SINGLE_PASS_USER_TOGGLED";

export type BadgeLabel =
  | "Full 2-Pass Verified"
  | "Deterministic Fallback"
  | "1-Pass + Deterministic";

export interface ExtractedField {
  key:
    | "project_type"
    | "style"
    | "deliverables"
    | "design_references"
    | "timeline"
    | "budget"
    | "content_ownership"
    | "definition_of_done"
    | string;
  label: string;
  status: FieldStatus;
  value: string;
  exact_quote: string | null;
  offset: [number, number] | null;
  evidence_source: string;
  confidence_score: number;
  confidence_reasons: string[];
  flags: string[];
}

export interface EditableBriefSection {
  title: string;
  content: string;
  locked: boolean;
}

export interface EditableBrief {
  project_overview: EditableBriefSection;
  deliverables: EditableBriefSection;
  timeline: EditableBriefSection;
  budget: EditableBriefSection;
  content_ownership_dod: EditableBriefSection;
}

export interface ClientQuestion {
  id: string;
  priority: "P1" | "P2";
  question: string;
  linked_field: string;
  confidence_score: number;
}

export interface StageTimings {
  sanitizer_ms: number;
  stage1_ms: number;
  stage2_ms: number;
  stage3_ms: number;
  total_ms: number;
}

export interface AnalyzeResponse {
  sanitized_input: string;
  injection_detected: boolean;
  verification_mode: VerificationMode;
  badge_label: BadgeLabel;
  scope_readiness_score: number;
  fields: ExtractedField[];
  brief: EditableBrief;
  questions: ClientQuestion[];
  warnings: string[];
  timings_ms: StageTimings;
}

export interface AnalyzeRequestBody {
  rawRequest: string;
  enableGoldfish?: boolean;
}

export const CRITICAL_FIELD_KEYS: readonly string[] = [
  "project_type",
  "deliverables",
  "timeline",
  "budget",
  "content_ownership",
  "definition_of_done",
] as const;

export const TO_BE_CONFIRMED = "To be confirmed";
