# Session 2 — Streaming, schema-validated JSON, two-model benchmark

The Session 1 extension, connected to real models (Gemini Flash-Lite and Claude Haiku):

- **Streaming** replies as they arrive
- **Structured JSON** checked against a schema; on failure, **one retry** that sends the error back to the model
- A **benchmark page** that runs 12 tasks on two models and produces a results table

| | |
|---|---|
| Results table | [RESULTS.md](RESULTS.md) |
| Code | [`extension/`](extension/) |
| Demo video | https://youtu.be/s69-udTqqRY |

Run it: see [extension/README.md](extension/README.md). API keys are entered in the extension's Settings and are never stored in this repo.
