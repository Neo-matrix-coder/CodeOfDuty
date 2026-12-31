"use client";

import { useMemo, useState } from "react";
import type { EditableBrief, ClientQuestion, ExtractedField } from "@/lib/types";
import { changeSummary, diffVersions } from "@/lib/version-history";

interface HistoryVersion {
  version: number;
  timestamp: string;
  label: string;
  scopeReadinessScore: number;
  fields: ExtractedField[];
  brief: EditableBrief;
  questions: ClientQuestion[];
}

interface VersionHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  history: { versions: HistoryVersion[]; currentIndex: number };
  onRestore: (index: number) => void;
  onUndo: () => void;
  onRedo: () => void;
}

export function VersionHistoryDrawer(props: VersionHistoryDrawerProps) {
  const { open, onClose, history, onRestore, onUndo, onRedo } = props;
  const [diffA, setDiffA] = useState<number | null>(null);
  const [diffB, setDiffB] = useState<number | null>(null);

  const entries = useMemo(() => {
    const aIdx = diffA ?? 0;
    const bIdx = diffB ?? history.versions.length - 1;
    if (
      aIdx < 0 ||
      bIdx < 0 ||
      aIdx >= history.versions.length ||
      bIdx >= history.versions.length
    )
      return [];
    return diffVersions(history.versions[aIdx], history.versions[bIdx]);
  }, [history, diffA, diffB]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-zinc-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-5xl max-h-[90vh] bg-white rounded-2xl border border-zinc-200 shadow-2xl flex flex-col m-4">
        <div className="p-5 border-b border-zinc-200 flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-900">Version History</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-zinc-100 text-zinc-500">
            <span className="sr-only">Close</span>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-700">Versions</h3>
            <div className="flex gap-2">
              <button
                onClick={onUndo}
                disabled={history.currentIndex <= 0}
                className="px-2 py-1.5 rounded border border-zinc-300 text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed bg-zinc-50 text-zinc-700"
              >
                Undo
              </button>
              <button
                onClick={onRedo}
                disabled={history.currentIndex >= history.versions.length - 1}
                className="px-2 py-1.5 rounded border border-zinc-300 text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed bg-zinc-50 text-zinc-700"
              >
                Redo
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {history.versions.map((v: HistoryVersion, i: number) => {
              const isActive = i === history.currentIndex;
              const isSelectedA = i === diffA;
              const isSelectedB = i === diffB;
              const prev = history.versions[i > 0 ? i - 1 : i];
              const summary = changeSummary(diffVersions(prev, v));
              return (
                <div
                  key={i}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition"
                  style={{
                    backgroundColor: isActive ? "#f0fdf4" : "#f9fafb",
                    borderColor: isActive ? "#bbf7d0" : "#e5e7eb",
                  }}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold rounded px-1.5 py-0.5 ${
                        isActive ? "bg-emerald-100 text-emerald-700" : "bg-zinc-200 text-zinc-500"
                      }`}>v{v.version}</span>
                      <span className="text-sm font-medium text-zinc-800">{v.label}</span>
                    </div>
                    <div className="text-xs text-zinc-500">
                      {new Date(v.timestamp).toLocaleString()} • {summary}
                      {v.scopeReadinessScore !== undefined && ` • Readiness ${v.scopeReadinessScore}/100`}
                    </div>
                  </div>
                  <button
                    onClick={() => onRestore(i)}
                    className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 underline"
                  >
                    Restore
                  </button>
                  {isSelectedA || isSelectedB ? (
                    <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                      {isSelectedA && isSelectedB ? "Both" : isSelectedA ? "A" : "B"}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Diff view */}
        <div className="border-t border-zinc-200 p-5 bg-zinc-50 max-h-[40vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-zinc-700">Diff View</h3>
            <div className="flex gap-2 text-xs">
              <span className="text-zinc-500">Compare:</span>
              <select
                value={diffA === null ? "" : String(diffA)}
                onChange={(e) => setDiffA(e.target.value ? Number(e.target.value) : null)}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
              >
                <option value="">Original AI Draft</option>
                {history.versions.map((v: HistoryVersion, i: number) => (
                  <option key={i} value={i}>v{v.version} — {v.label}</option>
                ))}
              </select>
              <span className="text-zinc-500">vs</span>
              <select
                value={diffB === null ? "" : String(diffB)}
                onChange={(e) => setDiffB(e.target.value ? Number(e.target.value) : null)}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
              >
                <option value="">Current Version</option>
                {history.versions.map((v: HistoryVersion, i: number) => (
                  <option key={i} value={i}>v{v.version} — {v.label}</option>
                ))}
              </select>
            </div>
          </div>
          {entries.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-4">No differences.</p>
          ) : (
            <div className="space-y-2">
              {entries.map((e, i) => {
                const sign =
                  e.kind === "added" ? "+" : e.kind === "removed" ? "-" : "~";
                const color =
                  e.kind === "added"
                    ? "text-emerald-700 bg-emerald-50"
                    : e.kind === "removed"
                    ? "text-rose-700 bg-rose-50"
                    : "text-amber-700 bg-amber-50";
                const beforeEl = e.before ? <span className="text-zinc-500">{e.before}</span> : null;
                const afterEl = e.after ? <span className="text-zinc-800">{e.after}</span> : null;
                return (
                  <div key={i} className={`flex items-start gap-2 p-1.5 rounded ${color} border border-zinc-200`}>
                    <span className="text-xs font-mono font-bold w-4">{sign}</span>
                    <div className="flex-1 text-xs">
                      <span className="font-semibold text-zinc-700">{e.field ?? e.path}</span>{" "}
                      {e.kind === "changed" ? (
                        <>
                          {beforeEl} → {afterEl}
                        </>
                      ) : e.kind === "added" ? (
                        <span className="text-zinc-800">+{e.after}</span>
                      ) : (
                        <span className="text-zinc-500">-{e.before}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-zinc-200 bg-white flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-zinc-300 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
