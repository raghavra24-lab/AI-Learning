# Translate & Remember (Chrome extension) — v2

Select text on any page, click the extension, and get a translation from **Gemini Flash**,
**Gemini Flash-Lite** or (optionally) **Claude Haiku**. The reply **streams** into the popup while it arrives, and the final answer is
**schema-validated JSON**. Translations can be saved to a personal vocabulary list.

## What's new in v2 (Session 2)
| Requirement | Where |
|---|---|
| Connect to Gemini Flash / Claude Haiku | `llm.js` (`callModel`) — direct `fetch` to each provider; default pair is Gemini Flash (`gemini-3.8-flash`) vs Flash-Lite (`gemini-3.5-flash-lite`) |
| Streaming | SSE parsing in `llm.js`; popup shows tokens as they arrive |
| JSON that follows a schema | `SCHEMA_TEXT` + `validate()` in `llm.js` |
| Validate every reply, retry once with the error | `translateStructured()` — on failure it re-asks with the validation error message |
| Baseline task set on two models | `bench.html` / `bench.js` (12 tasks × 2 models) |
| Results table | [RESULTS.md](RESULTS.md) |

### Output schema
```json
{
  "translation": "string (non-empty)",
  "language": "string",
  "pronunciation": "string",
  "example": "string",
  "confidence": "number 0–1"
}
```

## Load it in Chrome
1. Open `chrome://extensions` and turn on **Developer mode**
2. **Load unpacked** → choose this `translate-extension` folder
3. Open the popup → **Settings** → paste your Google AI (Gemini) key (and optionally an Anthropic key) → **Save settings**
4. Select text on a page and click the icon

API keys are kept in the extension's local storage and sent only to the provider you select.
Model IDs are editable in Settings in case your account uses a different Haiku / Flash ID.

## Run the benchmark
Open the popup → Settings → **Open benchmark page**, enter each model's price per 1M tokens,
click **Run benchmark**, then **Copy Markdown** and paste it into `RESULTS.md`.

## Tests
`tests/llm.test.html` checks validation, retry and streaming for both providers against a mocked
network (no keys needed). Serve the folder (`python3 -m http.server`) and open `/tests/llm.test.html`.
