import type {
  AnalyzeResponse,
  ClientQuestion,
  EditableBrief,
  ExtractedField,
} from "@/lib/types";

const STORAGE_KEY = "briefready:versions";

export interface VersionSnapshot {
  version: number;
  timestamp: string;
  label: string;
  scopeReadinessScore: number;
  fields: ExtractedField[];
  brief: EditableBrief;
  questions: ClientQuestion[];
}

export interface HistoryState {
  versions: VersionSnapshot[];
  currentIndex: number; // index into versions of the active state
}

export interface DiffEntry {
  kind: "added" | "removed" | "changed";
  path: string;
  field?: string;
  before?: string;
  after?: string;
}

export interface VersionHistoryOptions {
  onChange?: (state: HistoryState) => void;
}

function nowISO(): string {
  return new Date().toISOString();
}

function cloneBrief(b: EditableBrief): EditableBrief {
  return {
    project_overview: { ...b.project_overview },
    deliverables: { ...b.deliverables },
    timeline: { ...b.timeline },
    budget: { ...b.budget },
    content_ownership_dod: { ...b.content_ownership_dod },
  };
}

export function emptyHistory(): HistoryState {
  return { versions: [], currentIndex: -1 };
}

export function loadHistory(): HistoryState {
  if (typeof window === "undefined") return emptyHistory();
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyHistory();
    const parsed = JSON.parse(raw) as HistoryState;
    if (!parsed || !Array.isArray(parsed.versions)) return emptyHistory();
    return parsed;
  } catch {
    return emptyHistory();
  }
}

export function saveHistory(state: HistoryState): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearHistory(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(STORAGE_KEY);
}

export function createSnapshot(
  fields: ExtractedField[],
  brief: EditableBrief,
  questions: ClientQuestion[],
  scopeReadinessScore: number,
  label: string,
  baseVersion: number,
): VersionSnapshot {
  return {
    version: baseVersion + 1,
    timestamp: nowISO(),
    label,
    scopeReadinessScore,
    fields: fields.map((f) => ({ ...f })),
    brief: cloneBrief(brief),
    questions: questions.map((q) => ({ ...q })),
  };
}

export function captureOriginal(
  response: AnalyzeResponse,
  fields: ExtractedField[],
): HistoryState {
  const snap = createSnapshot(
    fields,
    response.brief,
    response.questions,
    response.scope_readiness_score,
    "Original AI Draft",
    0,
  );
  snap.version = 0;
  const state: HistoryState = { versions: [snap], currentIndex: 0 };
  saveHistory(state);
  return state;
}

export function appendVersion(
  state: HistoryState,
  fields: ExtractedField[],
  brief: EditableBrief,
  questions: ClientQuestion[],
  scopeReadinessScore: number,
  label: string,
): HistoryState {
  const baseVersion = state.versions[state.versions.length - 1]?.version ?? 0;
  const snap = createSnapshot(
    fields,
    brief,
    questions,
    scopeReadinessScore,
    label,
    baseVersion,
  );
  const next = {
    versions: [...state.versions, snap],
    currentIndex: state.versions.length, // new snapshot becomes active
  };
  saveHistory(next);
  return next;
}

export function getActive(state: HistoryState): VersionSnapshot | null {
  if (state.currentIndex < 0 || state.currentIndex >= state.versions.length)
    return null;
  return state.versions[state.currentIndex];
}

export function setCurrentIndex(state: HistoryState, index: number): HistoryState {
  const next = { ...state, currentIndex: index };
  saveHistory(next);
  return next;
}

export function restoreVersion(
  state: HistoryState,
  index: number,
  labelOverride?: string,
): HistoryState {
  const target = state.versions[index];
  if (!target) return state;
  const restoredLabel = labelOverride ?? `Restored from v${target.version}`;
  const snap = createSnapshot(
    target.fields,
    target.brief,
    target.questions,
    target.scopeReadinessScore,
    restoredLabel,
    state.versions[state.versions.length - 1]?.version ?? 0,
  );
  const next = {
    versions: [...state.versions, snap],
    currentIndex: state.versions.length,
  };
  saveHistory(next);
  return next;
}

export function diffVersions(
  a: VersionSnapshot,
  b: VersionSnapshot,
): DiffEntry[] {
  const entries: DiffEntry[] = [];

  const aByKey = new Map(a.fields.map((f) => [f.key, f]));
  const bByKey = new Map(b.fields.map((f) => [f.key, f]));

  const allKeys = new Set([...aByKey.keys(), ...bByKey.keys()]);
  for (const key of allKeys) {
    const fa = aByKey.get(key);
    const fb = bByKey.get(key);
    if (!fa && fb) {
      entries.push({
        kind: "added",
        path: `fields.${key}`,
        field: key,
        after: fb.status,
      });
    } else if (fa && !fb) {
      entries.push({
        kind: "removed",
        path: `fields.${key}`,
        field: key,
        before: fa.status,
      });
    } else if (fa && fb && (fa.status !== fb.status || fa.value !== fb.value)) {
      entries.push({
        kind: "changed",
        path: `fields.${key}`,
        field: key,
        before: `${fa.status}:${fa.value}`,
        after: `${fb.status}:${fb.value}`,
      });
    }
  }

  const sections: Array<[keyof EditableBrief, string]> = [
    ["project_overview", "Project Overview"],
    ["deliverables", "Deliverables"],
    ["timeline", "Timeline"],
    ["budget", "Budget"],
    ["content_ownership_dod", "Content Ownership & DOD"],
  ];
  for (const [key, label] of sections) {
    const ca = a.brief[key];
    const cb = b.brief[key];
    if (ca.content !== cb.content) {
      entries.push({
        kind: "changed",
        path: `brief.${key}`,
        field: label,
        before: ca.content,
        after: cb.content,
      });
    }
  }

  const aq = new Map(a.questions.map((q) => [q.id, q]));
  const bq = new Map(b.questions.map((q) => [q.id, q]));
  const allQ = new Set([...aq.keys(), ...bq.keys()]);
  for (const id of allQ) {
    const qa = aq.get(id);
    const qb = bq.get(id);
    if (!qa && qb) {
      entries.push({ kind: "added", path: `questions.${id}`, field: qb.question });
    } else if (qa && !qb) {
      entries.push({ kind: "removed", path: `questions.${id}`, field: qa.question });
    } else if (qa && qb && qa.question !== qb.question) {
      entries.push({
        kind: "changed",
        path: `questions.${id}`,
        field: qa.linked_field,
        before: qa.question,
        after: qb.question,
      });
    }
  }

  return entries;
}

export function changeSummary(entries: DiffEntry[]): string {
  if (entries.length === 0) return "No changes";
  const counts = entries.reduce(
    (acc, e) => {
      acc[e.kind] = (acc[e.kind] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );
  const parts: string[] = [];
  if (counts.added) parts.push(`+${counts.added}`);
  if (counts.removed) parts.push(`-${counts.removed}`);
  if (counts.changed) parts.push(`~${counts.changed}`);
  return parts.join(" ");
}
