"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { segmentText } from "@/lib/span-segmenter";
import type {
  AnalyzeResponse,
  ClientQuestion,
  EditableBrief,
  ExtractedField,
} from "@/lib/types";

const BRIEF_SECTIONS: [keyof EditableBrief, string][] = [
  ["project_overview", "Project Overview"],
  ["deliverables", "Deliverables Checklist"],
  ["timeline", "Timeline"],
  ["budget", "Budget"],
  ["content_ownership_dod", "Content Ownership & Definition of Done"],
];

const FIELD_LABELS: Record<string, string> = {
  project_type: "Project Type",
  style: "Style",
  deliverables: "Deliverables",
  design_references: "Design References",
  timeline: "Timeline",
  budget: "Budget",
  content_ownership: "Content Ownership",
  definition_of_done: "Definition of Done",
};

const STATUS_THEME: Record<string, string> = {
  CONFIRMED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  UNCLEAR: "bg-amber-100 text-amber-800 border-amber-200",
  MISSING: "bg-rose-100 text-rose-800 border-rose-200",
};

const HIGHLIGHT_THEME: Record<string, string> = {
  CONFIRMED: "bg-emerald-900/10 text-emerald-700 border-b-2 border-emerald-500/60",
  UNCLEAR: "bg-amber-900/10 text-amber-700 border-b-2 border-amber-500/60",
};

interface SplitPaneReviewProps {
  response: AnalyzeResponse;
  fields: ExtractedField[];
  brief: EditableBrief;
  questions: ClientQuestion[];
  scopeReadinessScore: number;
  onFieldOverride: (key: string, status: ExtractedField["status"]) => void;
  onBriefEdit: (key: keyof EditableBrief, content: string) => void;
  onQuestionsChange: (questions: ClientQuestion[]) => void;
}

export function SplitPaneReview(props: SplitPaneReviewProps) {
  const {
  response,
  fields,
  brief,
  questions,
  onFieldOverride,
  onBriefEdit,
  onQuestionsChange,
} = props;

  const [expandedReason, setExpandedReason] = useState<string | null>(null);
  const [copyBriefConfirmed, setCopyBriefConfirmed] = useState(false);
  const [briefToast, setBriefToast] = useState<string | null>(null);
  const [questionsToast, setQuestionsToast] = useState<string | null>(null);

  const leftContainerRef = useRef<HTMLDivElement>(null);
  const rightContainerRef = useRef<HTMLDivElement>(null);

  const criticalKeys = [
    "project_type",
    "deliverables",
    "timeline",
    "budget",
    "content_ownership",
    "definition_of_done",
  ];

  const highRiskUnclear = fields.filter(
    (f) => criticalKeys.includes(f.key) && f.status !== "CONFIRMED",
  ).length;

  const copyBrief = useCallback(async () => {
    const lines: string[] = [];
    lines.push("# Project Brief (Draft)");
    lines.push("");
    for (const [key, label] of BRIEF_SECTIONS) {
      const s = brief[key];
      lines.push(`## ${label}`);
      lines.push(s.content);
      lines.push("");
    }
    await navigator.clipboard.writeText(lines.join("\n"));
    setBriefToast("Brief copied to clipboard");
    setTimeout(() => setBriefToast(null), 2500);
  }, [brief]);

  const copyQuestions = useCallback(async () => {
    const lines: string[] = ["# Client Questions", ""];
    const p1 = questions.filter((q) => q.priority === "P1");
    const p2 = questions.filter((q) => q.priority === "P2");
    if (p1.length) {
      lines.push("## Critical Blockers [P1]");
      for (const q of p1)
        lines.push(
          `- [${q.priority}] ${q.question} (linked: ${q.linked_field}, confidence: ${q.confidence_score})`,
        );
      lines.push("");
    }
    if (p2.length) {
      lines.push("## Clarifications [P2]");
      for (const q of p2)
        lines.push(
          `- [${q.priority}] ${q.question} (linked: ${q.linked_field}, confidence: ${q.confidence_score})`,
        );
    }
    await navigator.clipboard.writeText(lines.join("\n"));
    setQuestionsToast("Questions copied to clipboard");
    setTimeout(() => setQuestionsToast(null), 2500);
  }, [questions]);

  const spans = useMemo(() => {
    return fields
      .filter((f) => f.offset && (f.status === "CONFIRMED" || f.status === "UNCLEAR"))
      .map((f) => ({ start: f.offset![0], end: f.offset![1], status: f.status as "CONFIRMED" | "UNCLEAR" }));
  }, [fields]);

  const segments = segmentText(response.sanitized_input, spans);

  const scrollToLeftSpan = useCallback(
    (offset: [number, number]) => {
      setTimeout(() => {
        const el = leftContainerRef.current;
        if (!el) return;
        const mark = Array.from(el.getElementsByTagName("mark")).find(
          (m) => {
            const ds = m.dataset.start;
            const de = m.dataset.end;
            return ds && de && Number(ds) === offset[0] && Number(de) === offset[1];
          },
        );
        mark?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
    },
    [],
  );

  const handleSpanClick = useCallback(
    (offset: [number, number]) => {
      scrollToLeftSpan(offset);
    },
    [scrollToLeftSpan],
  );

  return (
    <div className="lg:grid lg:grid-cols-12 gap-8">
      {/* LEFT PANE */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 bg-slate-50">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-slate-500" /> Source Text
            </h2>
            <p className="text-[11px] text-slate-500 mt-1">
              Sanitized input — verbatim spans highlight confirmed / unclear evidence
            </p>
          </div>
          <div className="p-4 font-mono text-sm leading-relaxed text-slate-800" ref={leftContainerRef}>
            {segments.map((seg, i) => {
              const span = seg.span;
              if (!span) return <span key={i}>{seg.text}</span>;
              return (
                <mark
                  key={i}
                  data-start={span.start}
                  data-end={span.end}
                  className={`${HIGHLIGHT_THEME[span.status]} px-1 rounded cursor-pointer select-none`}
                  onClick={() => handleSpanClick([span.start, span.end])}
                  title={`${span.status} — ${seg.text}`}
                >
                  {seg.text}
                </mark>
              );
            })}
          </div>
          {response.injection_detected && (
            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50">
              <div className="flex items-start gap-2">
                <span className="text-[10px] font-semibold text-amber-800">⚠</span>
                <span className="text-[10px] text-amber-700">
                  Prompt-injection pattern detected and replaced with
                  [INJECTION_BLOCKED] before analysis.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-[10px] text-slate-500">
          <span className="flex items-center gap-1">
            <mark className="bg-emerald-100 text-emerald-900 border-b-2 border-emerald-500 px-1.5 rounded">Confirmed</mark>
            <span>Confirmed verbatim</span>
          </span>
          <span className="flex items-center gap-1">
            <mark className="bg-amber-100 text-amber-900 border-b-2 border-amber-500 px-1.5 rounded">Unclear</mark>
            <span>Unclear / vague term</span>
          </span>
          <span className="ml-auto text-[10px] font-medium">Left-click a span ↔ jump to requirement</span>
        </div>

        {/* Evidence Index */}
        <div className="bg-slate-50 rounded-lg border border-slate-200 p-3">
          <h3 className="text-[10px] font-semibold text-slate-700 mb-2">Evidence Index</h3>
          <div className="space-y-1.5">
            {fields
              .filter((f) => f.offset)
              .map((f) => (
                <div
                  key={`${f.key}-${f.offset![0]}`}
                  className="flex items-center justify-between text-xs p-1.5 rounded hover:bg-slate-100 cursor-pointer group"
                  onClick={() => {
                    handleSpanClick(f.offset!);
                  }}
                >
                  <div className="flex-1 truncate mr-2 font-mono text-slate-700">
                    “{f.exact_quote}”
                  </div>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${STATUS_THEME[f.status]}`}>
                    {f.status}
                  </span>
                  <span className="font-mono text-slate-500 ml-2">
                    [{f.offset![0]}:{f.offset![1]})
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* RIGHT PANE */}
      <div className="lg:col-span-7 space-y-4" ref={rightContainerRef}>
        {/* Card 1: Requirements */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Structured Requirements & Confidence</h2>
            <span className="text-[10px] font-mono text-slate-500">{fields.length} fields</span>
          </div>
          <div className="p-4 space-y-2.5">
            {fields.map((f) => {
              const isCritical = criticalKeys.includes(f.key);
              return (
                <div
                  key={f.key}
                  data-field-key={f.key}
                  className="rounded-lg border border-slate-200 p-3 hover:border-slate-300 transition group cursor-pointer"
                  onClick={() => {
                    scrollToLeftSpan(f.offset ?? [0, 0]);
                  }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-800 capitalize">
                        {FIELD_LABELS[f.key] ?? f.key}
                      </span>
                      {isCritical && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          Critical
                        </span>
                      )}
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${STATUS_THEME[f.status]}`}>
                      {f.status}
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 mb-2">
                    <div className="flex-1">
                      <div className="text-[10px] font-medium text-slate-600 mb-1">Verbatim quote</div>
                      <div className="flex items-end gap-1.5">
                        <span className="font-mono text-sm text-slate-800">
                          {f.exact_quote ?? "—"}
                        </span>
                        {f.offset && (
                          <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                            [{f.offset[0]}:{f.offset[1]})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-xs font-bold text-slate-900">
                        {f.confidence_score}
                      </span>
                      <span className="text-[10px] text-slate-500">confidence</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600">Manual override</span>
                    <div className="ml-auto flex gap-0.5 border border-slate-200 rounded-lg bg-slate-50">
                      {["CONFIRMED", "UNCLEAR", "MISSING"].map((s) => (
                        <button
                          key={s}
                          onClick={(e) => {
                            e.stopPropagation();
                            onFieldOverride(f.key, s as ExtractedField["status"]);
                          }}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                            f.status === s
                              ? "bg-slate-900 text-white"
                              : "text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                          }`}
                        >
                          {s.charAt(0)}
                        </button>
                      ))}
                    </div>
                  </div>
                  {f.confidence_reasons.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-100">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedReason(expandedReason === f.key ? null : f.key);
                        }}
                        className="text-xs text-emerald-600 hover:text-emerald-800 underline flex items-center gap-1"
                      >
                        {expandedReason === f.key ? "▾" : "▾"} Confidence breakdown
                      </button>
                      {expandedReason === f.key && (
                        <ul className="mt-1.5 text-xs text-slate-600 space-y-1 list-disc list-inside">
                          {f.confidence_reasons.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                  {f.flags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {f.flags.map((fl) => (
                        <span
                          key={fl}
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-100"
                        >
                          {fl}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Card 2: TBC-Locked Editable Brief */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">TBC-Locked Editable Brief</h2>
            <span className="text-[10px] font-mono text-slate-500">Human-in-the-loop</span>
          </div>
          <div className="p-4 space-y-3">
            {BRIEF_SECTIONS.map(([key, label]) => {
              const section = brief[key];
              const field = fields.find((f) => {
                if (key === "project_overview") return f.key === "project_type";
                if (key === "content_ownership_dod")
                  return (
                    f.key === "content_ownership" || f.key === "definition_of_done"
                  );
                return f.key === key;
              });
              const locked = !field || field.status !== "CONFIRMED";
              return (
                <div key={key} className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-700">{label}</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${locked ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
                      {locked ? "TBC" : "Confirmed"}
                    </span>
                  </div>
                  <textarea
                    value={section.content}
                    onChange={(e) => {
                      onBriefEdit(key, e.target.value);
                    }}
                    className="w-full h-24 rounded-lg border border-slate-300 p-3 font-mono text-sm text-slate-800 focus:ring-2 focus:ring-blue-600 outline-none resize-none disabled:bg-slate-100 disabled:opacity-75"
                    disabled={locked}
                    placeholder={locked ? "To be confirmed — resolve the linked field above" : ""}
                  />
                  {locked && field && field.value && field.value !== "To be confirmed" ? (
                    <p className="text-[10px] text-amber-600 mt-1">
                      Extracted “{field.value}” — pending confirmation.
                    </p>
                  ) : locked ? (
                    <p className="text-[10px] text-amber-600 mt-1">
                      Locked: “To be confirmed” until the linked requirement is CONFIRMED.
                    </p>
                  ) : null}
                </div>
              );
            })}

            {highRiskUnclear > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2 h-2 rounded-full bg-amber-600" />
                  <span className="text-xs font-semibold text-amber-800">
                    {highRiskUnclear} high-risk item(s) still Unclear / To be confirmed
                  </span>
                </div>
                <div className="text-[10px] text-amber-600">
                  Resolve critical fields above before copying a clean brief.
                </div>
              </div>
            )}

            <button
              onClick={() => {
                if (highRiskUnclear > 0 && !copyBriefConfirmed) {
                  setCopyBriefConfirmed(true);
                  return;
                }
                copyBrief();
              }}
              className={`w-full px-4 py-2.5 rounded-lg font-semibold transition ${
                highRiskUnclear > 0 && !copyBriefConfirmed
                  ? "bg-amber-100 text-amber-800 border border-amber-200"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
            >
              {highRiskUnclear > 0 && !copyBriefConfirmed
                ? "Unclear items remain — click again to copy draft with TBC markers"
                : "Copy Brief"}
            </button>
            {copyBriefConfirmed && highRiskUnclear > 0 && (
              <button
                onClick={copyBrief}
                className="w-full mt-2 px-4 py-2 rounded-lg font-semibold text-xs bg-blue-600 text-white hover:bg-blue-700"
              >
                Confirm: Copy draft with TBC markers
              </button>
            )}
            {briefToast && (
              <span className="text-xs text-emerald-700 mt-2">{briefToast}</span>
            )}
          </div>
        </div>

        {/* Card 3: Client Questions */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Prioritized Client Questions</h2>
            <span className="text-[10px] font-mono text-slate-500">{questions.length} questions</span>
          </div>
          <div className="p-4 space-y-2">
            {questions.length === 0 ? (
              <p className="text-[10px] text-slate-500 text-center">No clarifying questions.</p>
            ) : (
              <>
                {[
                  ["P1", "Critical Blockers", "bg-rose-50 text-rose-700 border-rose-200"],
                  ["P2", "Clarifications", "bg-blue-50 text-blue-700 border-blue-200"],
                ].map(([pri, label, theme]) => {
                  const qs = questions.filter((q) => q.priority === pri);
                  if (!qs.length) return null;
                  return (
                    <div key={pri}>
                      <h3 className="text-[10px] font-semibold text-slate-700 mb-2">{label}</h3>
                      <div className="space-y-2">
                        {qs.map((q) => (
                          <div
                            key={q.id}
                            className="rounded-lg border border-slate-200 p-3 bg-slate-50"
                          >
                            <div className="flex items-start justify-between mb-1">
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${theme}`}>
                                [{q.priority}]
                              </span>
                              <span className="text-[10px] font-mono text-slate-500 ml-2">
                                {q.linked_field} • conf {q.confidence_score}
                              </span>
                            </div>
                            <textarea
                              value={q.question}
                              onChange={(e) => {
                                const next = questions.map((qq) =>
                                  qq.id === q.id ? { ...qq, question: e.target.value } : qq,
                                );
                                onQuestionsChange(next);
                              }}
                              className="w-full h-12 rounded border border-slate-300 p-2 font-sans text-sm text-slate-800 focus:ring-2 focus:ring-blue-600 outline-none resize-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 border-t border-slate-100">
                  <h4 className="text-[10px] font-semibold text-slate-700 mb-2">Add Custom Question</h4>
                  <div className="flex gap-2">
                    <input
                      id="custom-q"
                      className="flex-1 rounded border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600 outline-none"
                      placeholder="Type a custom question…"
                    />
                    <button
                      className="px-3 py-2 rounded bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </>
            )}
            <button
              onClick={copyQuestions}
              className="w-full px-4 py-2.5 rounded-lg font-semibold bg-blue-600 text-white hover:bg-blue-700"
            >
              Copy Client Questions
            </button>
            {questionsToast && (
              <span className="text-xs text-emerald-700 mt-2">{questionsToast}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
