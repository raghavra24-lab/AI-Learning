# Results

Baseline task set: **12 translation tasks** (idioms, long sentences, quoted speech, and one
prompt-injection attempt) into Hindi, Kannada, Tamil, Telugu, German, French and Spanish.
Each task goes through the extension's own code path: **streaming** call → reply parsed and
**validated against the JSON schema** → on failure, **one retry** that sends the validation error
back to the model. Run on 2026-12-18 from the benchmark page (`bench.html`).

## Run 2 — the run shown in the demo video

| Model | Model ID | Success (valid after ≤1 retry) | Valid JSON on first try | Avg first-token (ms) | Avg total latency (ms) | Tokens | Cost | 503/429 auto-retries | Tasks lost to API errors |
|---|---|---|---|---|---|---|---|---|---|
| Gemini Flash-Lite | `gemini-3.5-flash-lite` | 12/12 (100%) | 9/12 (75%) | 3262 | 3949 | 2798 in / 993 out | $0.00332 ($0.00028/task) | 1 | 0/12 |
| Claude Haiku | `claude-haiku-5-5` | 11/12 (92%) | 11/12 (92%) | 676 | 1008 | 3411 in / 3151 out | $0.00192 ($0.00016/task) | 0 | 0/12 |

- **Reliability:** Flash-Lite ended with valid JSON on all 12 tasks, but needed the retry on 3 of them (9 valid on the first try). Haiku was valid on the first try for 11 of 12; its one failure was the **Kannada** task, which stayed invalid after the retry.
- **Speed:** Haiku was about 3.9× faster to finish (≈1.0 s vs ≈3.9 s) and about 4.8× faster to the first token.
- **Cost:** Haiku was cheaper per task ($0.00016 vs $0.00028), even though it produced more tokens, because its per-token price is lower.

## Run 1 — an earlier run of the same task set

| Model | Model ID | Success (valid after ≤1 retry) | Valid JSON on first try | Avg first-token (ms) | Avg total latency (ms) | Tokens | Cost | 503/429 auto-retries | Tasks lost to API errors |
|---|---|---|---|---|---|---|---|---|---|
| Gemini Flash-Lite | `gemini-3.5-flash-lite` | 12/12 (100%) | 12/12 (100%) | 2191 | 2393 | 2123 in / 942 out | $0.00299 ($0.00025/task) | 2 | 0/12 |
| Claude Haiku | `claude-haiku-5-5` | 11/12 (92%) | 11/12 (92%) | 613 | 999 | 3378 in / 3086 out | $0.00188 ($0.00016/task) | 0 | 0/12 |

## Reading the two runs together
- **Final success was the same in both runs:** Flash-Lite 12/12, Haiku 11/12. Haiku was faster and cheaper per task in both.
- **First-try validity for Flash-Lite varied** between runs (12/12 vs 9/12), so with only 12 tasks that number is noisy. One task moves a rate by about 8 points; treat these as indicative, not statistically strong.
- Latency also varies between runs (Flash-Lite 2.4 s vs 3.9 s), which is expected for a shared API under changing load.

## Method notes
- *Success* = passed validation on the first try or after the one retry. *Valid JSON on first try* = passed with no retry (the "valid-JSON rate").
- Rates are computed over tasks the API actually answered. "Tasks lost to API errors" counts tasks where the provider kept returning errors after automatic retries; here that was 0/12 for both models in both runs.
- *503/429 auto-retries* are temporary provider errors ("high demand", rate limit) that the extension retries with 1 s / 2 s / 4 s backoff. The wait time is **not** included in the latency columns.
- *Latency* is wall-clock time for all attempts of a task. *First-token* is the time to the first streamed token of the first attempt.
- *Cost* = tokens reported by each API × per-million-token prices (USD) entered on the benchmark page:
  Gemini Flash-Lite $0.30 in / $2.50 out; Claude Haiku $0.10 in / $0.50 out (prompts up to 100K tokens).
  Prices were taken from each provider's pricing page on 2026-12-18.
- Gemini was called with `thinkingLevel: minimal` for Flash-Lite. The extension also offers Gemini Flash (`gemini-3.8-flash`, `thinkingLevel: low`); it is not part of this comparison.
- Token counts differ between providers because each uses its own tokenizer.

## Reproduce
Open the extension popup → Settings → **Open benchmark page**, enter prices, tick the two models,
click **Run benchmark**, then **Copy Markdown**.

## Follow-up: the Haiku Kannada failure (hypothesis, not yet re-measured)

Haiku's one failure in both runs was a Kannada task. Likely cause: Kannada text uses many tokens, and the Claude call was capped at `max_tokens: 600`, so the JSON was cut off, and the retry hit the same cap. (Haiku also produced about 3x the output tokens of Flash-Lite in the table above.)

Changes made, with tests in `extension/tests/llm.test.html`:
- Claude `max_tokens` raised from 600 to 1500.
- Truncation (`stop_reason: max_tokens` / Gemini `MAX_TOKENS`) is now detected; the retry message tells the model its output was cut off, and the benchmark log prints the failure reason.
- The benchmark page has a "repeat the 12 tasks N times" option; results are pooled.

TODO: rerun with 5 repeats and replace this note with measured numbers.
