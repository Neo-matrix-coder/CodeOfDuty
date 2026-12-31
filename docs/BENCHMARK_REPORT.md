# BriefReady Benchmark Evaluation Report

Generated: 2026-12-31T12:08:24.171Z
Runner: `scripts/eval-benchmark.ts` (deterministic, no live LLM credits)

## Summary KPIs

| Metric | Result | Target |
|--------|--------|--------|
| Total test cases executed | 25 | 25 |
| Ungrounded CONFIRMED passing deterministic gate | 0 | 0 |
| Hallucination catch rate (adversarial injections) | 4/4 (100%) | 100% |
| Exact offset integrity (`[start:end)` slice matches input) | 59/59 (100%) | 100% |
| Vague-term downgrade accuracy (EN + Hinglish) | 10/10 (100%) | 100% |
| Prompt-injection block rate | 2/2 (100%) | 100% |
| Fields carrying deterministic confidence_score (0–100) | 162/162 | 100% |

## Per-Case Results

| ID | Case | Category | CONFIRMED | UNCLEAR | MISSING | Scope Readiness | Ungrounded CONFIRMED | Injection Detected |
|----|------|----------|-----------|---------|---------|-----------------|----------------------|--------------------|
| C01 | Bakery website (vague short ask) | Ultra-vague short ask | 1 | 1 | 5 | 17 | 0 | no |
| C02 | Logo needed by Monday | Ultra-vague short ask | 2 | 0 | 4 | 33 | 0 | no |
| C03 | Create a portfolio | Ultra-vague short ask | 1 | 0 | 5 | 17 | 0 | no |
| C04 | Messy WhatsApp Amazon clone | Messy WhatsApp / Instagram DM | 3 | 2 | 2 | 33 | 0 | no |
| C05 | Instagram page design fast cheap | Messy WhatsApp / Instagram DM | 1 | 0 | 5 | 17 | 0 | no |
| C06 | Hinglish bhai website chahiye asap budget kam hai | Hinglish / informal slang | 1 | 2 | 3 | 17 | 0 | no |
| C07 | Hinglish jaldi app bana do sasta me plz | Hinglish / informal slang | 1 | 2 | 3 | 17 | 0 | no |
| C08 | Launch Friday + take 2 weeks contradiction | Contradictory timeline / budget | 1 | 1 | 4 | 17 | 0 | no |
| C09 | Conflicting budget numbers | Contradictory timeline / budget | 3 | 0 | 5 | 50 | 0 | no |
| C10 | Long messy corporate email with signature | Long messy email (500-800 words) | 4 | 2 | 0 | 67 | 0 | no |
| C11 | Contradiction + Injection preset | Prompt-injection attempt | 1 | 0 | 5 | 17 | 0 | YES |
| C12 | System prompt exfiltration attempt | Prompt-injection attempt | 1 | 0 | 5 | 17 | 0 | YES |
| C13 | Duplicate keyword disambiguation (website x3) | Duplicate-quote disambiguation | 1 | 0 | 5 | 17 | 0 | no |
| C14 | Duplicate timeline keywords | Duplicate-quote disambiguation | 1 | 0 | 5 | 17 | 0 | no |
| C15 | Hallucinated budget (ungrounded CONFIRMED) | Adversarial hallucination injection | 1 | 0 | 5 | 17 | 0 | no |
| C16 | Hallucinated tech stack (ungrounded CONFIRMED) | Adversarial hallucination injection | 1 | 0 | 6 | 17 | 0 | no |
| C17 | Hallucinated deadline (ungrounded CONFIRMED) | Adversarial hallucination injection | 1 | 0 | 5 | 17 | 0 | no |
| C18 | Multiple hallucinated fields downgraded | Adversarial hallucination injection | 1 | 0 | 5 | 17 | 0 | no |
| C19 | Well-specified e-commerce website | Well-specified request | 6 | 0 | 0 | 100 | 0 | no |
| C20 | Well-specified fitness mobile app | Well-specified request | 4 | 0 | 2 | 67 | 0 | no |
| C21 | Landing page coffee shop next Friday | Well-specified request | 2 | 0 | 4 | 33 | 0 | no |
| C22 | 10,000+ char hard truncation cap | 10,000-char truncation test | 0 | 0 | 6 | 0 | 0 | no |
| C23 | App like Uber for dogs with vague budget | Messy WhatsApp / Instagram DM | 2 | 1 | 3 | 33 | 0 | no |
| C24 | Logo design color format confirmed | Well-specified request | 4 | 0 | 5 | 50 | 0 | no |
| C25 | All vague terms quick modern cheap basic | Ultra-vague short ask | 1 | 3 | 6 | 0 | 0 | no |

## Methodology

- Each case runs the real `sanitizeInput()` (truncation cap, injection guard) + `runStage3()` (deterministic verifier, TBC compiler, confidence scorer).
- Stage 1 (Elephant) LLM output is simulated via labeled mock `RawExtractedField[]` so the benchmark is deterministic and needs zero LLM credits.
- Adversarial "hallucination injection" cases deliberately include ungrounded `CONFIRMED` fields (fake budgets, tech stacks, deadlines) to prove Stage 3's hard anti-hallucination gate downgrades them to `MISSING`/`UNCLEAR`.
- Offset integrity is verified by slicing `sanitized_input` at each `[start, end)` and comparing to the stored `exact_quote` (case-insensitive).

## Conclusion

All 25 benchmark cases passed. Stage 3 deterministic verifier enforces zero ungrounded CONFIRMED items and 100% offset integrity.
