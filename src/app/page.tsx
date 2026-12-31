"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AnalyzeResponse,
  ClientQuestion,
  EditableBrief,
  ExtractedField,
} from "@/lib/types";
import {
  appendVersion,
  captureOriginal,
  clearHistory,
  loadHistory,
  restoreVersion,
} from "@/lib/version-history";
import { TopBanner } from "@/components/TopBanner";
import { AppHeader } from "@/components/AppHeader";
import { IntakePanel } from "@/components/IntakePanel";
import { SplitPaneReview } from "@/components/SplitPaneReview";
import { VersionHistoryDrawer } from "@/components/VersionHistoryDrawer";
import { DisclosureModal } from "@/components/DisclosureModal";

const CRITICAL_KEYS = [
  "project_type",
  "deliverables",
  "timeline",
  "budget",
  "content_ownership",
  "definition_of_done",
];

function initialBrief(): EditableBrief {
  return {
    project_overview: { title: "project_type", content: "", locked: true },
    deliverables: { title: "deliverables", content: "", locked: true },
    timeline: { title: "timeline", content: "", locked: true },
    budget: { title: "budget", content: "", locked: true },
    content_ownership_dod: { title: "content_ownership_dod", content: "", locked: true },
  };
}

export default function Home() {
  const [rawRequest, setRawRequest] = useState("");
  const [enableGoldfish, setEnableGoldfish] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);

  const [fields, setFields] = useState<ExtractedField[]>([]);
  const [brief, setBrief] = useState<EditableBrief>(initialBrief());
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);
  const [scopeScore, setScopeScore] = useState(0);
  const [history, setHistory] = useState(() => loadHistory());

  const [vhOpen, setVhOpen] = useState(false);
  const [disclosureOpen, setDisclosureOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  const briefEditTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const computeScopeScore = useCallback(
    (f: ExtractedField[]) => {
      const confirmedCritical = f.filter(
        (fd) => CRITICAL_KEYS.includes(fd.key) && fd.status === "CONFIRMED",
      ).length;
      return Math.round((confirmedCritical / CRITICAL_KEYS.length) * 100);
    },
    [],
  );

  const saveAndSet = useCallback(
    (label: string, next: {
      fields: ExtractedField[];
      brief: EditableBrief;
      questions: ClientQuestion[];
      scopeReadinessScore: number;
    }) => {
      setFields(next.fields);
      setBrief(next.brief);
      setQuestions(next.questions);
      setScopeScore(next.scopeReadinessScore);
      setHistory((prev) => appendVersion(prev, next.fields, next.brief, next.questions, next.scopeReadinessScore, label));
    },
    [],
  );

  const handleAnalyze = useCallback(
    async (effectiveText: string) => {
      setError(null);
      setLoading(true);
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rawRequest: effectiveText, enableGoldfish }),
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || `Request failed (${res.status})`);
          return;
        }
        const parsed = json as AnalyzeResponse;
        setResponse(parsed);
        setIsCollapsed(true);

        setFields(parsed.fields);
        setBrief(parsed.brief);
        setQuestions(parsed.questions);
        setScopeScore(parsed.scope_readiness_score);

        setHistory(captureOriginal(parsed, parsed.fields));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Request failed");
      } finally {
        setLoading(false);
      }
    },
    [enableGoldfish],
  );

  useEffect(() => {
    if (response && isCollapsed) {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [response, isCollapsed]);

  const handleFieldOverride = useCallback(
    (key: string, status: ExtractedField["status"]) => {
      const nextFields = fields.map((f) =>
        f.key === key ? { ...f, status } : f,
      );
      const score = computeScopeScore(nextFields);
      setFields(nextFields);

      setBrief((cur) => {
        const next = { ...cur };
        const field = nextFields.find((f) => f.key === key);
        if (key === "project_type") {
          next.project_overview = {
            title: key,
            content:
              status === "CONFIRMED"
                ? field?.value ?? "To be confirmed"
                : "To be confirmed",
            locked: status !== "CONFIRMED",
          };
        }
        return next;
      });

      setScopeScore(score);
      saveAndSet(`Override ${key} → ${status}`, {
        fields: nextFields,
        brief,
        questions,
        scopeReadinessScore: score,
      });
    },
    [fields, brief, questions, computeScopeScore, saveAndSet],
  );

  const handleBriefEdit = useCallback(
    (key: keyof EditableBrief, content: string) => {
      if (briefEditTimer.current) clearTimeout(briefEditTimer.current);
      setBrief((cur) => ({ ...cur, [key]: { ...cur[key], content } }));
      briefEditTimer.current = setTimeout(() => {
        saveAndSet(`Edited ${key} section`, {
          fields,
          brief: { ...brief, [key]: { ...brief[key], content } },
          questions,
          scopeReadinessScore: scopeScore,
        });
      }, 400);
    },
    [fields, brief, questions, scopeScore, saveAndSet],
  );

  const handleQuestionsChange = useCallback(
    (nextQuestions: ClientQuestion[]) => {
      if (questionTimer.current) clearTimeout(questionTimer.current);
      setQuestions(nextQuestions);
      questionTimer.current = setTimeout(() => {
        saveAndSet("Edited client questions", {
          fields,
          brief,
          questions: nextQuestions,
          scopeReadinessScore: scopeScore,
        });
      }, 400);
    },
    [fields, brief, scopeScore, saveAndSet],
  );

  const handleUndo = useCallback(() => {
    const idx = Math.max(0, history.currentIndex - 1);
    setHistory((prev) => {
      const next = { ...prev, currentIndex: idx };
      return next;
    });
    const snap = history.versions[idx];
    if (snap) {
      setFields(snap.fields);
      setBrief(snap.brief);
      setQuestions(snap.questions);
      setScopeScore(snap.scopeReadinessScore);
    }
  }, [history]);

  const handleRedo = useCallback(() => {
    const idx = Math.min(history.versions.length - 1, history.currentIndex + 1);
    setHistory((prev) => {
      const next = { ...prev, currentIndex: idx };
      return next;
    });
    const snap = history.versions[idx];
    if (snap) {
      setFields(snap.fields);
      setBrief(snap.brief);
      setQuestions(snap.questions);
      setScopeScore(snap.scopeReadinessScore);
    }
  }, [history]);

  const handleRestore = useCallback(
    (index: number) => {
      const target = history.versions[index];
      if (!target) return;
      const next = restoreVersion(history, index, `Restored from v${target.version}`);
      setHistory(next);
      setFields(target.fields);
      setBrief(target.brief);
      setQuestions(target.questions);
      setScopeScore(target.scopeReadinessScore);
    },
    [history],
  );

  const handleNewBrief = useCallback(() => {
    clearHistory();
    setHistory({ versions: [], currentIndex: -1 });
    setRawRequest("");
    setError(null);
    setResponse(null);
    setFields([]);
    setBrief(initialBrief());
    setQuestions([]);
    setScopeScore(0);
    setIsCollapsed(false);
  }, []);

  return (
    <div className="min-h-full bg-slate-50 font-sans">
      <TopBanner />
      <AppHeader
        enableGoldfish={enableGoldfish}
        onToggleGoldfish={setEnableGoldfish}
        badgeLabel={response?.badge_label ?? null}
        scopeReadinessScore={response ? response.scope_readiness_score : null}
        onNewBrief={handleNewBrief}
      />

      <div className="max-w-6xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        {error && (
          <div className="mb-6 p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 text-sm">
            {error}
          </div>
        )}

        {/* Pipeline intro strip */}
        <div className="mb-6">
          <h2 className="text-sm font-bold text-slate-900 tracking-tight mb-1">
            Turn messy client messages into evidence-gated briefs
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            A three-stage check extracts verbatim evidence, critiques gaps with
            Goldfish, then locks unconfirmed items as “To be confirmed” — so you
            never send unverified scope to a client.
          </p>
          <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:items-center">
            {[
              {
                num: "1",
                title: "Verbatim Extraction",
                desc: "Pulls exact quotes with [start:end) offsets.",
              },
              {
                num: "2",
                title: "Goldfish Critic",
                desc: "Context-isolated audit for assumptions & vague terms.",
              },
              {
                num: "3",
                title: "TBC-Locked Brief",
                desc: "Zero ungrounded CONFIRMED items ever pass.",
              },
            ].map((step, i) => (
              <div
                key={step.num}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium ${
                  i === 0
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                <span className={`flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${
                  i === 0 ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"
                }`}>
                  {step.num}
                </span>
                <div>
                  <div className="font-semibold">{step.title}</div>
                  <div className="text-[11px] text-slate-500">{step.desc}</div>
                </div>
                {i < 2 && (
                  <svg className="w-3 h-3 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                )}
              </div>
            ))}
          </div>
        </div>

        <IntakePanel
          rawRequest={rawRequest}
          onRawChange={setRawRequest}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((p) => !p)}
          loading={loading}
          onAnalyze={handleAnalyze}
        />

        {response && (
          <>
            <div ref={resultsRef} className="mb-6">
              <SplitPaneReview
                response={response}
                fields={fields}
                brief={brief}
                questions={questions}
                scopeReadinessScore={scopeScore}
                onFieldOverride={handleFieldOverride}
                onBriefEdit={handleBriefEdit}
                onQuestionsChange={handleQuestionsChange}
              />
            </div>
            <button
              onClick={() => setVhOpen(true)}
              className="mb-6 inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-zinc-300 bg-white text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              Version History ({history.versions.length})
            </button>
            <VersionHistoryDrawer
              open={vhOpen}
              onClose={() => setVhOpen(false)}
              history={history}
              onRestore={handleRestore}
              onUndo={handleUndo}
              onRedo={handleRedo}
            />
            <DisclosureModal
              open={disclosureOpen}
              onClose={() => setDisclosureOpen(false)}
            />
          </>
        )}

        {!response && (
          <button
            onClick={() => setDisclosureOpen(true)}
            className="mt-8 inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-zinc-700 underline"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            AI & Open-Source Disclosures
          </button>
        )}
      </div>
    </div>
  );
}
