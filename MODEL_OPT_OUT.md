# Model Opt-Out & Data-Retention Compliance Runbook

**BriefReady** — Evidence-Gated Project Brief Review  
CodeOfDuty Hackathon — Team `25cd3014`

---

## Purpose

This document is a provider-by-provider runbook for configuring non-training / zero-data-retention settings on each supported LLM provider, plus BriefReady's own stateless server posture. It is intended for developers and compliance reviewers preparing a deployment.

## BriefReady Statements

| Item | Position |
|------|----------|
| Server-side storage of raw client requests | **None** — stateless, no database |
| Authentication / login | **None** |
| LLM API keys exposed to client | **Never** — server-side API routes only |
| Training on customer data | **BriefReady does not train or fine-tune on any data** |
| Version history / drafts | `sessionStorage` only (browser-local); cleared on "New Brief" or tab close |
| PII redaction | Opt-in, runs purely in the browser **before** the request leaves the client |

---

## Provider Compliance Checklist

### Groq

| Setting | Value / Action |
|---------|----------------|
| API endpoint | `https://api.groq.com/openai/v1/chat/completions` |
| Default model | `llama-3.3-70b-versatile` |
| Key env var | `GROQ_API_KEY` |
| Non-training / opt-out | Review Groq's [Terms of Service](https://groq.com/terms/) and data-processing addendum; enable any data-retention opt-out available in the Groq console. |
| Zero-retention verification | Confirm in the Groq dashboard that "data retention" / "model training" options are disabled for the organization. |

### Google (Gemini API)

| Setting | Value / Action |
|---------|----------------|
| API endpoint | `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` |
| Default model | `gemini-2.5-flash` |
| Key env var | `GEMINI_API_KEY` |
| Non-training / opt-out | Use Google Cloud Vertex AI or the Gemini API with generative AI safety settings; opt out of model training via Google Cloud project settings where offered. |
| Zero-retention verification | Confirm the Google Cloud project has generative AI data-storage/training toggles disabled. |

### OpenAI

| Setting | Value / Action |
|---------|----------------|
| API endpoint | `https://api.openai.com/v1/chat/completions` |
| Default model | `gpt-4o-mini` |
| Key env var | `OPENAI_API_KEY` |
| Non-training / opt-out | Set `X-OpenAI-Client-Id` or use OpenAI's [Data Exclusion Request](https://help.openai.com/en/articles/6885803-chatgpt-data-controls) / business controls to exclude data from training. |
| Zero-retention verification | Enable "Zero data retention" / "do not train on my data" in the OpenAI organization settings. |

### Anthropic

| Setting | Value / Action |
|---------|----------------|
| API endpoint | `https://api.anthropic.com/v1/messages` |
| Default model | `claude-3-haiku-20240307` |
| Key env var | `ANTHROPIC_API_KEY` |
| Non-training / opt-out | Anthropic does not train on customer data by default via the API; confirm the organization's data-handling settings in the Anthropic console. |
| Zero-retention verification | Review Anthropic's [commercial terms](https://www.anthropic.com/terms) for API data retention; retain written confirmation if required by your compliance policy. |

---

## Implementation Notes

- Adapters are native `fetch`-based (no heavy SDKs) in `src/lib/llm-adapter.ts`.
- Each adapter sends only `systemPrompt` + `userPrompt` and parses structured JSON.
- Timeouts are enforced with `AbortController` (`timeoutMs`, default 30s).
- Providers are selected via `LLM_PROVIDER`; an unknown/missing provider falls back to `groq`.
- A missing API key for the selected provider returns HTTP `503` with a helpful message (never a key leak).

---

## Verification Checklist (pre-deploy)

- [ ] `.env` populated with the selected provider key; `.env.example` committed without real keys
- [ ] `LLM_PROVIDER` set to one of `groq \| google \| openai \| anthropic`
- [ ] Provider console: data-retention / model-training opt-out confirmed
- [ ] `/api/analyze` returns `503` when the selected provider key is absent (no key exposure)
- [ ] Client bundle contains no `process.env.*` API-key references
- [ ] `npm run build`, `npm run lint`, and `npm run test:all` all pass
