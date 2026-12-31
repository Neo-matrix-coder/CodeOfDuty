"use client";

interface DisclosureModalProps {
  open: boolean;
  onClose: () => void;
}

export function DisclosureModal(props: DisclosureModalProps) {
  const { open, onClose } = props;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-zinc-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-white rounded-2xl border border-zinc-200 shadow-2xl m-4 flex flex-col max-h-[85vh] overflow-hidden">
        <div className="p-5 border-b border-zinc-200 flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-900">AI &amp; Open-Source Disclosures</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-zinc-100 text-zinc-500">
            <span className="sr-only">Close</span>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6 overflow-y-auto">
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-zinc-900 mb-2">Architecture Attribution</h3>
            <p className="text-sm text-zinc-600 leading-relaxed italic">
              &ldquo;BriefReady&rsquo;s context-isolated two-pass verification architecture is conceptually inspired by Google&rsquo;s open-source Elephant-Goldfish Model (&lsquo;google/elephant-goldfish-model&rsquo;, Apache-2.0). BriefReady independently adapts the drafting/review separation for client brief validation; no EGM plugin code is bundled.&rdquo;
            </p>
          </div>

          <div className="mb-6">
            <h3 className="text-sm font-semibold text-zinc-900 mb-2">Privacy Posture</h3>
            <ul className="text-sm text-zinc-600 space-y-2 list-disc list-inside">
              <li><strong>Stateless backend:</strong> No database, no authentication, no server-side storage of raw client requests.</li>
              <li><strong>API keys server-side only:</strong> LLM provider keys are read exclusively in Next.js API routes; never exposed to the browser.</li>
              <li><strong>Optional client-side PII redaction:</strong> Redaction runs purely in the browser before any request is sent; nothing is logged server-side.</li>
              <li><strong>Non-training API terms:</strong> Configured per provider where available; BriefReady does not retain or train on your data.</li>
              <li><strong>Browser-local session only:</strong> Version history and drafts live in sessionStorage and are cleared on &ldquo;New Brief&rdquo; or tab close.</li>
            </ul>
          </div>

          <div className="border border-zinc-200 rounded-lg p-4 bg-zinc-50">
            <h3 className="text-sm font-semibold text-zinc-900 mb-2">Scope</h3>
            <p className="text-sm text-zinc-600">
              Evidence-gated project brief review. No auth, no payments, no dashboards, no email/WhatsApp sending, no PDF/DOCX export, no external integrations.
            </p>
          </div>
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
