# Results

12 translation tasks (idioms, long sentences, quotes, and one prompt-injection attempt) run through the
extension's own streaming + schema-validation + one-retry code path.

> **Status: not run yet.** Run `bench.html` with real API keys and paste the generated table below.

| Model | Model ID | Success (valid after ≤1 retry) | Valid JSON on first try | Avg first-token (ms) | Avg total latency (ms) | Tokens (12 tasks) | Cost (12 tasks) |
|---|---|---|---|---|---|---|---|
| Gemini Flash | | | | | | | |
| Gemini Flash-Lite | | | | | | | |

**Definitions**
- *Success*: reply passed schema validation on the first try or after the single retry.
- *Valid JSON on first try*: passed validation with no retry (the "valid-JSON rate").
- *Latency*: wall-clock time for all attempts of a task; *first-token*: time to the first streamed token of the first attempt.
- *Cost*: input/output tokens reported by each API × the per-1M-token prices entered on the benchmark page.
