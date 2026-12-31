# BriefReady — Evidence-Gated Project Brief Review

**CodeOfDuty Hackathon — Team `25cd3014`**  
**Live Demo:** `https://codeofduty-blond.vercel.app`

BriefReady is a stateless, evidence-gated project brief review web app. It ingests a raw client brief (even a messy WhatsApp message), verifies every claim against the original text using a 3-stage hybrid verification pipeline, and surfaces only what is grounded — locking everything else as "To be confirmed" so teams never send unverified scope to a client.

No database. No authentication. No server-side storage of raw client requests. API keys never reach the browser.

---

## 30-Second Judge Walkthrough

1. Open the app. Click any of the **3 built-in demo presets** (5-word vague ask / messy WhatsApp / contradiction + injection).
2. Click **Analyze Request**. Watch the **Transparency Badge** and **Scope Readiness Score** appear.
3. In the **left pane**, click a highlighted span (green = confirmed verbatim, amber = unclear/vague) to jump to its requirement card.
4. In the **right pane**, click a requirement card to pulse-scroll back to its exact source span.
5. **Toggle Goldfish Critic ON/OFF** and watch the badge shift between `Full 2-Pass Verified` and `Deterministic Fallback`.
6. Use **manual status override** (Confirmed ↔ Unclear ↔ Missing) and watch Scope Readiness recompute live.
7. Open **Version History** → view the diff (Original AI Draft vs. Current) → **Restore This Version**.
8. Toggle **Client-Side PII Redaction** ON and watch the redaction preview before the request leaves the browser.

---

## How It Works — 3-Stage Hybrid Verification Pipeline

```
┌─────────────────┐
│  Client Request │
│   (raw text)    │
└────────┬────────┘
         ▼
┌─────────────────────────────┐
│  Stage 0 — Sanitizer        │  • 10,000-char hard cap
│  + Prompt-Injection Guard   │  • <<>> delimiter isolation
│                             │  • [INJECTION_BLOCKED] replacement
└────────┬────────────────────┘
         ▼
┌─────────────────────────────┐
│  Stage 1 — Elephant         │  • Extracts fields[] / questions[] / warnings[]
│  (Extraction Pass)          │  • Verbatim exact_quote only — no indices, no
│                             │    invented facts
└────────┬────────────────────┘
         ▼ (enableGoldfish)
┌─────────────────────────────┐
│  Stage 2 — Goldfish Critic  │  • Context-isolated (original + draft only)
│  (Critic Pass, optional)    │  • Audits assumptions / gaps / vague terms /
│  + Exponential Backoff      │    contradictions
│  + Graceful Fallback        │  • Unavailable ⇒ fallback, request continues
└────────┬────────────────────┘
         ▼
┌─────────────────────────────┐
│  Stage 3 — Deterministic    │  • Substring + offset matcher ([start:end))
│  Verifier                   │  • Hard anti-hallucination gate: 0 ungrounded
│  + TBC Compiler             │    CONFIRMED items ever pass
│  + Confidence Scorer        │  • Vague-term lexicon (EN + Hinglish)
│                             │  • Contradiction rubric → "To be confirmed"
└────────┬────────────────────┘
         ▼
┌─────────────────────────────┐
│  AnalyzeResponse            │  • Badge label, scope readiness score,
│  (JSON)                     │    per-field confidence, TBC-locked brief
└─────────────────────────────┘
```

---

## Round 2 Named Improvements Delivered

### Improvement A — Deterministic Verification Confidence & Scope Readiness Scoring

Every field receives a deterministic `0–100` `confidence_score` computed from objective signals only: exact vs. case-insensitive quote match, Goldfish critic agreement, vague-term density, contradiction flags, and high-risk category gating (`budget`, `timeline`, `deliverables`). Overall `scope_readiness_score` (0–100) reflects confirmed vs. unresolved critical slots.

**25-case benchmark results** (deterministic, zero live LLM credits, see `docs/BENCHMARK_REPORT.md`):

| Metric | Result | Target |
|--------|--------|--------|
| Test cases executed | 25 | 25 |
| Ungrounded CONFIRMED passing gate | 0 | 0 |
| Hallucination catch rate | 100% | 100% |
| Offset integrity (`[start:end)` slice matches) | 100% | 100% |
| Vague-term downgrade accuracy (EN + Hinglish) | 100% | 100% |
| Prompt-injection block rate | 100% | 100% |
| Fields with confidence_score | 100% | 100% |

### Improvement B — In-Browser Brief Version History, Diff View & Exact Restore

Every user edit (status override, brief edit, question edit) appends an immutable, timestamped version to `sessionStorage` (cleared on "New Brief"). Version 0 (`Original AI Draft`) is captured automatically after analysis. The **History & Diff Drawer** compares any two versions (default: Original vs. Current) with a line-by-line field diff (added `+` emerald, removed `-` rose) and a **Restore This Version** button that reverts editor state exactly.

---

## Privacy & Scope Discipline

- **Stateless backend:** No database, no authentication, no server-side storage of raw client requests.
- **Browser-local only:** Version history, drafts, and PII redaction run in `sessionStorage` / React state. Client-side redaction masks structured PII patterns (such as phone numbers and email addresses), not free-text person names.
- **API keys server-side only:** Never exposed to the client bundle.
- **Explicit cut list (not built):** No auth, no payments, no dashboards, no email/WhatsApp sending, no PDF/DOCX export, no server DB, no external integrations.

**Docs:**
- [`THIRD_PARTY_DISCLOSURE.md`](./THIRD_PARTY_DISCLOSURE.md) — dependencies, licenses, providers, EGM attribution
- [`MODEL_OPT_OUT.md`](./MODEL_OPT_OUT.md) — provider-by-provider non-training / zero-data-retention runbook
- [`docs/BENCHMARK_REPORT.md`](./docs/BENCHMARK_REPORT.md) — 25-case benchmark KPIs
- [`docs/USER_TESTING_LOG.md`](./docs/USER_TESTING_LOG.md) — Round 2 testing protocol template

### Verbatim Apache-2.0 Attribution (Elephant-Goldfish Model)

> "BriefReady's context-isolated two-pass verification architecture is conceptually inspired by Google's open-source Elephant-Goldfish Model ('google/elephant-goldfish-model', Apache-2.0). BriefReady independently adapts the drafting/review separation for client brief validation; no EGM plugin code is bundled."

---

## Local Setup & Verification Commands

### Prerequisites
Node.js 20+ and npm.

### 1. Install
```bash
npm install
```

### 2. Configure
Copy `.env.example` to `.env` and set your LLM provider key (server-side only):
```bash
cp .env.example .env
# edit .env — set LLM_PROVIDER and one of GROQ_API_KEY / GEMINI_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY
```
> `.env` is gitignored. `.env.example` is committed as documentation.

### 3. Develop
```bash
npm run dev
```
Open `http://localhost:3000`.

### 4. Verify
```bash
npm run test:all      # Phase 1 (37/37) + Phase 2 (42/42) + Benchmark (25/25)
npm run lint          # ESLint
npm run build         # Next.js production build (Vercel-ready)
```

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint check |
| `npm run test:phase1` | Phase 1 deterministic tests (37/37) |
| `npm run test:phase2` | Phase 2 unit tests (42/42) |
| `npm run benchmark` | 25-case benchmark evaluation |
| `npm run test:all` | Phase 1 + Phase 2 + Benchmark |

---

## Team Attribution — `25cd3014`

| Role | Name | Contribution |
|------|------|--------------|
| Team Leader | **Karan Sharma** | Product Strategy, UX Review, QA & User Testing |
| Team Member | **Priyanshu Kannojia** | Full-Stack Engineering, 3-Stage AI Verification Pipeline, Systems Architecture & Security |

---

## License

This project is built for the CodeOfDuty Hackathon. Third-party dependency licenses are listed in [`THIRD_PARTY_DISCLOSURE.md`](./THIRD_PARTY_DISCLOSURE.md). BriefReady's verification architecture is conceptually inspired by Google's open-source Elephant-Goldfish Model (Apache-2.0); no EGM plugin code is bundled.
