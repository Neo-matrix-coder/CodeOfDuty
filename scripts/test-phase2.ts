import { redactPII, previewItems } from "../src/lib/pii-redactor";
import {
  captureOriginal,
  appendVersion,
  restoreVersion,
  diffVersions,
  changeSummary,
} from "../src/lib/version-history";
import { segmentText } from "../src/lib/span-segmenter";
import type { AnalyzeResponse, EditableBrief, ExtractedField, ClientQuestion } from "../src/lib/types";

interface Assertion {
  name: string;
  pass: boolean;
  detail?: string;
}

const results: Assertion[] = [];

function assert(name: string, condition: boolean, detail?: string): void {
  results.push({ name, pass: condition, detail });
  console.log(`${condition ? "PASS" : "FAIL"} — ${name}${detail ? ` | ${detail}` : ""}`);
}

function eq(name: string, actual: unknown, expected: unknown): void {
  assert(name, JSON.stringify(actual) === JSON.stringify(expected), `actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}

// ---------- Test 1: PII Redactor ----------
{
  const input = "Contact john.doe@example.com at +1-555-123-4567. API key: api_key=sk-1234567890abcdef. Visit https://example.com or 123 Main Street, Springfield.";
  const result = redactPII(input);

  assert("PII redact count >= 4", result.count >= 4, `count=${result.count}`);
  assert("PII redacted no email", !result.redacted.includes("@"), "email still present");
  assert("PII redacted no phone digits", !/\d{3}-\d{3}-\d{4}/.test(result.redacted), "phone still present");
  assert("PII redacted no api key", !result.redacted.includes("sk-1234567890"), "secret still present");
  assert("PII redacted no URL", !result.redacted.includes("https://"), "URL still present");
  assert("PII redacted no street", !result.redacted.includes("123 Main Street"), "address still present");

  const items = previewItems(result);
  assert("PII preview items length matches count", items.length === result.count);
  const emailItem = items.find((i) => i.type === "email");
  assert("PII email replacement", emailItem?.replacement === "[EMAIL_REDACTED]");
  const phoneItem = items.find((i) => i.type === "phone");
  assert("PII phone replacement", phoneItem?.replacement === "[PHONE_REDACTED]");
  const secretItem = items.find((i) => i.type === "secret");
  assert("PII secret replacement", secretItem?.replacement === "[SECRET_REDACTED]");

  // No overlapping redactions: redacted string should still contain non-redacted text
  assert("PII redacted keeps surrounding text", result.redacted.includes("Contact") && result.redacted.includes("at") && result.redacted.includes("Visit"));
}

// ---------- Test 2: Version History ----------
{
  const fields: ExtractedField[] = [
    {
      key: "project_type",
      label: "Project Type",
      status: "CONFIRMED",
      value: "website",
      exact_quote: "website",
      offset: [15, 22],
      evidence_source: "verbatim",
      confidence_score: 90,
      confidence_reasons: [],
      flags: [],
    },
    {
      key: "budget",
      label: "Budget",
      status: "UNCLEAR",
      value: "To be confirmed",
      exact_quote: null,
      offset: null,
      evidence_source: "none",
      confidence_score: 30,
      confidence_reasons: [],
      flags: [],
    },
  ];
  const brief: EditableBrief = {
    project_overview: { title: "project_type", content: "website", locked: false },
    deliverables: { title: "deliverables", content: "To be confirmed", locked: true },
    timeline: { title: "timeline", content: "", locked: true },
    budget: { title: "budget", content: "To be confirmed", locked: true },
    content_ownership_dod: { title: "content_ownership_dod", content: "", locked: true },
  };
  const questions: ClientQuestion[] = [];

  const v0State = captureOriginal(
    {
      scope_readiness_score: 50,
      fields,
      brief,
      questions,
    } as AnalyzeResponse,
    fields,
  );
  const v0 = v0State.versions[0];
  assert("VH v0 version is 0", v0.version === 0);
  assert("VH v0 label Original AI Draft", v0.label === "Original AI Draft");
  assert("VH v0 has timestamp", typeof v0.timestamp === "string" && v0.timestamp.length > 0);
  assert("VH v0 immutable copy", JSON.stringify(v0.fields) === JSON.stringify(fields));

  // Mutate original after capture - snapshot should be unaffected
  fields[0].status = "MISSING";
  assert("VH snapshot unaffected by mutation", v0.fields[0].status === "CONFIRMED");

  const state1 = appendVersion(
    v0State,
    fields,
    brief,
    questions,
    75,
    "Override budget → CONFIRMED",
  );
  assert("VH append creates v1", state1.versions.length === 2);
  assert("VH v1 label", state1.versions[1].label === "Override budget → CONFIRMED");
  assert("VH v1 score 75", state1.versions[1].scopeReadinessScore === 75);

  // Mutate budget to CONFIRMED then diff should detect change
  const fields2 = fields.map((f) => (f.key === "budget" ? { ...f, status: "CONFIRMED" as const } : f)) as ExtractedField[];
  const state1b = appendVersion(
    state1,
    fields2,
    brief,
    questions,
    100,
    "Override budget → CONFIRMED",
  );
  const diff = diffVersions(state1.versions[1], state1b.versions[state1b.versions.length - 1]);
  const budgetChanged = diff.find((d) => d.field === "budget" && d.kind === "changed");
  assert("VH diff detects budget change", !!budgetChanged);

  const summary = changeSummary(diff);
  assert("VH change summary non-empty", summary.length > 0);

  // Restore v0
  const state2 = restoreVersion(state1, 0, "Restored from v0");
  assert("VH restore adds new version", state2.versions.length === 3);
  assert("VH restore label", state2.versions[2].label === "Restored from v0");
  const active = state2.versions[state2.versions.length - 1];
  assert("VH restored fields match v0", active.fields[0].status === "CONFIRMED");
}

// ---------- Test 3: Span Segmentation ----------
{
  const text = "Build a modern website quickly";
  const spans = [
    { start: 8, end: 14, status: "UNCLEAR" as const },   // modern
    { start: 15, end: 22, status: "CONFIRMED" as const }, // website
    { start: 23, end: 30, status: "UNCLEAR" as const },   // quickly
  ];

  const segments = segmentText(text, spans);
  assert("Seg count 6", segments.length === 6);
  eq("Seg 0 text", segments[0].text, "Build a ");
  assert("Seg 0 no span", segments[0].span === null);
  eq("Seg 1 text", segments[1].text, "modern");
  assert("Seg 1 span UNCLEAR", segments[1].span?.status === "UNCLEAR");
  eq("Seg 2 text", segments[2].text, " ");
  assert("Seg 2 no span", segments[2].span === null);
  eq("Seg 3 text", segments[3].text, "website");
  assert("Seg 3 span CONFIRMED", segments[3].span?.status === "CONFIRMED");
  eq("Seg 4 text", segments[4].text, " ");
  assert("Seg 4 no span", segments[4].span === null);
  eq("Seg 5 text", segments[5].text, "quickly");
  assert("Seg 5 span UNCLEAR", segments[5].span?.status === "UNCLEAR");

  // Adjacent spans
  const adjText = "abcXYZ";
  const adjSpans = [
    { start: 0, end: 3, status: "CONFIRMED" as const },
    { start: 3, end: 6, status: "UNCLEAR" as const },
  ];
  const adjSegs = segmentText(adjText, adjSpans);
  assert("Adjacent segs 2", adjSegs.length === 2);
  assert("Adjacent no gap", adjSegs[0].span?.end === adjSegs[1].span?.start);

  // Overlapping spans - should not crash, dedupe
  const overlapText = "hello world";
  const overlapSpans = [
    { start: 0, end: 5, status: "CONFIRMED" as const },
    { start: 3, end: 8, status: "UNCLEAR" as const },
  ];
  const overlapSegs = segmentText(overlapText, overlapSpans);
  assert("Overlap no crash", overlapSegs.length > 0);
  assert("Overlap no double cover", overlapSegs.filter((s) => s.span !== null).length === 1);

  // Empty spans
  const emptySegs = segmentText("plain text", []);
  assert("Empty spans returns one segment", emptySegs.length === 1 && emptySegs[0].span === null);
}

// ---------- Summary ----------
let fails = 0;
for (const r of results) if (!r.pass) fails++;
console.log(`\n${results.length - fails}/${results.length} Phase 2 checks passed`);
process.exit(fails > 0 ? 1 : 0);
