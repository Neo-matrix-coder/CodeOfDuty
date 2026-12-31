import type { BadgeLabel } from "@/lib/types";

const BADGE_THEME: Record<BadgeLabel, string> = {
  "Full 2-Pass Verified": "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Deterministic Fallback": "bg-amber-50 text-amber-800 border-amber-200",
  "1-Pass + Deterministic": "bg-slate-50 text-slate-800 border-slate-200",
};

const BADGE_TOOLTIP: Record<BadgeLabel, string> = {
  "Full 2-Pass Verified": "Stage 1 extraction + Stage 2 Goldfish critic both ran and agreed.",
  "Deterministic Fallback": "Goldfish critic was unavailable; Stage 3 deterministic verifier ran alone.",
  "1-Pass + Deterministic": "User turned Goldfish off; single extraction pass + deterministic verification.",
};

interface AppHeaderProps {
  enableGoldfish: boolean;
  onToggleGoldfish: (checked: boolean) => void;
  badgeLabel: BadgeLabel | null;
  scopeReadinessScore: number | null;
  onNewBrief: () => void;
}

export function AppHeader(props: AppHeaderProps) {
  const { enableGoldfish, onToggleGoldfish, badgeLabel, scopeReadinessScore, onNewBrief } = props;
  const theme = badgeLabel ? BADGE_THEME[badgeLabel] : BADGE_THEME["Deterministic Fallback"];

  return (
    <div className="bg-white border-b border-slate-200 px-4 py-3">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center text-white font-bold text-sm">
            B
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 tracking-tight">BriefReady</h1>
            <p className="text-[11px] text-slate-500">Evidence-Gated Project Brief Review</p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto flex-wrap">
          <label className="flex items-center gap-1.5 cursor-pointer select-none bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 hover:bg-slate-100 transition">
            <input
              type="checkbox"
              checked={enableGoldfish}
              onChange={(e) => onToggleGoldfish(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span className="text-[11px] font-medium text-slate-700">Goldfish Critic</span>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${enableGoldfish ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
              {enableGoldfish ? "ON" : "OFF"}
            </span>
          </label>

          {badgeLabel && (
            <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border ${theme}`} title={BADGE_TOOLTIP[badgeLabel]}>
              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
              {badgeLabel}
            </div>
          )}

          {scopeReadinessScore !== null && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-700">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
              Scope Readiness <span className="font-mono text-slate-900">{scopeReadinessScore}/100</span>
            </span>
          )}

          <button
            onClick={onNewBrief}
            className="ml-auto lg:ml-0 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            New Brief
          </button>
        </div>
      </div>
    </div>
  );
}
