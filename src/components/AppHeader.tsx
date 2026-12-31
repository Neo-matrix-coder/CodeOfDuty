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
    <div className="bg-white border-b border-zinc-200 px-4 py-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold text-lg">
            B
          </div>
          <div>
            <h1 className="text-xl font-bold text-zinc-900 tracking-tight">BriefReady</h1>
            <p className="text-xs text-zinc-500">Evidence-Gated Project Brief Review</p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full lg:w-auto flex-wrap">
          <label className="flex items-center gap-2 cursor-pointer select-none bg-zinc-50 border border-zinc-300 rounded-lg px-3 py-1.5 hover:bg-zinc-100 transition">
            <input
              type="checkbox"
              checked={enableGoldfish}
              onChange={(e) => onToggleGoldfish(e.target.checked)}
              className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-sm font-medium text-zinc-700">Goldfish Critic</span>
            <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${enableGoldfish ? "bg-emerald-100 text-emerald-700" : "bg-zinc-200 text-zinc-500"}`}>
              {enableGoldfish ? "ON" : "OFF"}
            </span>
          </label>

          {badgeLabel && (
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border ${theme}`} title={BADGE_TOOLTIP[badgeLabel]}>
              <span className="w-2 h-2 rounded-full bg-current opacity-70" />
              {badgeLabel}
            </div>
          )}

          {scopeReadinessScore !== null && (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-800">
              <span className="w-2 h-2 rounded-full bg-zinc-500" />
              Scope Readiness <span className="font-mono text-zinc-900">{scopeReadinessScore}/100</span>
            </span>
          )}

          <button
            onClick={onNewBrief}
            className="ml-auto lg:ml-0 px-4 py-1.5 rounded-lg border border-zinc-300 bg-white text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            New Brief
          </button>
        </div>
      </div>
    </div>
  );
}
