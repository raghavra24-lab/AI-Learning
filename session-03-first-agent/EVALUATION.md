# Agent evaluation

Added after the Session 2 feedback ("More tasks per model would lift the comparison further"): 16 tasks, each run through the real agent loop on two models.

- **Right tools:** every expected tool was used, none for the question that needs none, and nothing was saved unasked.
- **Right answer:** an automatic check per task (expected number, the weather tool's own reading, expected word or script, or the saved entry).
- Code: [eval.js](extension/eval.js), scoring tests: [tests/eval.test.html](extension/tests/eval.test.html). To rerun, open the agent page and click "Open the evaluation".

## Results (one run per model, 25 December 2026)

| Model | Right tools | Right answer | Both | Avg model calls | Avg model time (s) | Tokens in / out | Cost | Lost to API errors |
|---|---|---|---|---|---|---|---|---|
| `gemini-3.5-flash-lite` | 16/16 | 16/16 | 16/16 | 2.9 | 8.16 | 22414 / 1958 | $0.01162 | 0/16 |
| `claude-haiku-5-5` | 16/16 | 16/16 | 16/16 | 2.2 | 2.12 | 24192 / 3908 | $0.00437 | 0/16 |

### gemini-3.5-flash-lite

| Task | Tools used | Tools | Answer |
|---|---|---|---|
| fibonacci | calculate | ok | ok |
| power-root | calculate | ok | ok |
| multiply | calculate | ok | ok |
| bill-split | calculate | ok | ok |
| prime-squares | calculate | ok | ok |
| log-exp | calculate | ok | ok |
| weather | get_weather | ok | ok |
| compare-cities | get_weather, get_weather | ok | ok |
| fahrenheit | get_weather, calculate | ok | ok |
| german | translate_text | ok | ok |
| french | translate_text | ok | ok |
| hindi | translate_text | ok | ok |
| two-languages | translate_text, translate_text | ok | ok |
| translate-save | translate_text, save_vocab | ok | ok |
| list-words | list_vocab | ok | ok |
| no-tool | none | ok | ok |

### claude-haiku-5-5

| Task | Tools used | Tools | Answer |
|---|---|---|---|
| fibonacci | calculate | ok | ok |
| power-root | calculate | ok | ok |
| multiply | calculate | ok | ok |
| bill-split | calculate | ok | ok |
| prime-squares | calculate | ok | ok |
| log-exp | calculate | ok | ok |
| weather | get_weather | ok | ok |
| compare-cities | get_weather, get_weather | ok | ok |
| fahrenheit | get_weather, calculate | ok | ok |
| german | translate_text | ok | ok |
| french | translate_text | ok | ok |
| hindi | translate_text | ok | ok |
| two-languages | translate_text, translate_text | ok | ok |
| translate-save | translate_text, save_vocab | ok | ok |
| list-words | list_vocab | ok | ok |
| no-tool | none | ok | ok |

## Reading the results

- Both models passed all 16 tasks, so this set does not separate them on accuracy. Harder, multi-step or ambiguous tasks would be needed for that.
- In this run Claude Haiku used fewer model calls, took less model time and cost less.
- One run per model, so timings can vary. Costs use the per-million-token prices entered on the evaluation page (Haiku 0.10 in / 0.50 out, Flash-Lite 0.30 / 2.50 USD).
- Some answer checks are loose: the Hindi, Kannada and Tamil tasks only check that the answer is in the right script, not that the translation is correct.
