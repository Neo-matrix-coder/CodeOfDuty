# Third-Party Disclosure

**BriefReady** — Evidence-Gated Project Brief Review  
CodeOfDuty Hackathon — Team `25cd3014`

---

## 1. Direct Dependencies

The following production and development dependencies are used in this project. Versions are read from `package.json` at build time.

| Package | Version (package.json) | Role | License |
|---------|------------------------|------|---------|
| next | 16.5.3 | React framework (App Router), API routes | MIT |
| react | 19.3.1 | UI library | MIT |
| react-dom | 19.3.1 | React DOM renderer | MIT |
| @tailwindcss/turbopack | 4.3.3 | Tailwind CSS Turbopack integration | MIT |
| tailwindcss | 4.3.3 | Utility-first CSS framework | MIT |
| typescript | ^5 | Static type checker | Apache-2.0 |
| eslint | ^10 | Linter | MIT |
| eslint-config-next | 16.5.3 | Next.js ESLint config | MIT |
| @types/node | ^20 | Node.js type definitions | MIT |
| @types/react | ^19 | React type definitions | MIT |
| @types/react-dom | ^19 | React DOM type definitions | MIT |
| tsx | ^4.23.16 | TypeScript script runner (tests/benchmark) | MIT |

> License information is based on the publicly available license for each package at the time of this writing. Vendors may change license terms; confirm before redistributing.

## 2. Supported LLM Providers & Default Models

BriefReady is provider-agnostic. The active provider is selected via `LLM_PROVIDER` in `.env` (default: `groq`). API keys are read **server-side only** in Next.js API routes and are never exposed to the browser.

| Provider | Env Var | Default Model | Notes |
|----------|---------|---------------|-------|
| Groq | `GROQ_API_KEY` | `llama-3.3-70b-versatile` | OpenAI-compatible JSON mode |
| Google (Gemini) | `GEMINI_API_KEY` | `gemini-2.5-flash` | `responseMimeType: "application/json"` |
| OpenAI | `OPENAI_API_KEY` | `gpt-4o-mini` | JSON mode (`response_format`) |
| Anthropic | `ANTHROPIC_API_KEY` | `claude-3-haiku-20240307` | Messages API |

Optional override: `LLM_MODEL` (any provider).

Source: `src/lib/llm-adapter.ts` — native `fetch`-based adapters, zero heavy SDK bloat, `AbortController` timeouts.

## 3. Stage 1 (Elephant) — Extraction Pass (prompt structure summary)

- A single system prompt instructs an LLM to extract structured fields from the client request.
- The untrusted client request is wrapped in fixed delimiters `<<>> ... <<>>` before being sent to the LLM.
- The LLM is asked **only** for verbatim `exact_quote` substrings from the input.
- The LLM is explicitly **forbidden** from generating character indices/offsets or inventing missing facts.
- Output: strict JSON with `fields[]`, `warnings[]`, `questions[]`. No markdown fences, no prose outside the JSON.

## 4. Stage 2 (Goldfish) — Context-Isolated Critic Pass (prompt structure summary)

- A fresh, context-isolated LLM call receives **only** `original_request` + `draft_json` (no Stage 1 reasoning chain).
- The critic audits for unstated assumptions, silent gap-filling, vague/relative terms, and contradictions.
- Implements exponential backoff (max 3 retries on 429/5xx/timeout).
- If unavailable, the request does **not** fail: a structured fallback signal is returned and Stage 3 runs alone (`badge_label = "Deterministic Fallback"`).

## 5. Verbatim Apache-2.0 Attribution (Elephant-Goldfish Model)

> "BriefReady's context-isolated two-pass verification architecture is conceptually inspired by Google's open-source Elephant-Goldfish Model ('google/elephant-goldfish-model', Apache-2.0). BriefReady independently adapts the drafting/review separation for client brief validation; no EGM plugin code is bundled."

BriefReady does not bundle, link against, or distribute any code from the Elephant-Goldfish Model repository. The drafting/review separation pattern is independently re-implemented.

## 6. Data & Privacy Posture

- **Stateless backend:** No database, no authentication, no server-side storage of raw client requests.
- **API keys server-side only:** LLM provider keys are read exclusively in Next.js API routes; never bundled with the client bundle.
- **Client-side PII redaction (opt-in):** Regex-based masking (emails, phones, API keys/tokens, addresses/URLs) runs purely in the browser **before** any request is sent to `/api/analyze`.
- **Browser-local session only:** Version history and drafts live in `sessionStorage` and are cleared on "New Brief" or tab close.
- **Zero-day server retention:** Nothing is written to disk by the API route besides ephemeral request processing.
