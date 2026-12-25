# Session 3: Translate & Learn Agent

The Session 2 extension, turned into an agent: the model is called in a loop, picks a tool, the extension runs it, and the result goes back with the whole history until there is a final answer.

## Tools

| Tool | What it does | Why the LLM alone is not enough |
|---|---|---|
| `calculate` | Exact arithmetic with its own parser (no `eval`) | Models guess at multi-step numbers |
| `get_weather` | Current temperature and wind from [Open-Meteo](https://open-meteo.com) (no key) | It does not know the present |
| `translate_text` | Schema-validated translation from Session 2 | Checked output with one retry |
| `save_vocab` | Saves a word (asks you to approve first) | A model cannot write to storage |
| `list_vocab` | Reads your saved words | It does not know what you saved |

The popup still translates selected text. The agent has its own page (**Open the agent →** in the popup) that shows every reasoning line, tool call and result.

## Run it
1. `chrome://extensions` → Developer mode → Load unpacked → `session-03-first-agent/extension`
2. Open the popup, expand Settings, paste your Gemini or Anthropic key, Save.
3. Click **Open the agent →**, pick an example, **Run agent**.
4. **Copy log** and paste it into a file in [`logs/`](logs/).

## Which tools each example uses (expected)

| Example | Expected tools |
|---|---|
| Sum of exponentials of the first 6 Fibonacci numbers | `calculate` |
| Translate "good morning" into Kannada, save it, temperature in Hyderabad | `translate_text`, `save_vocab`, `get_weather` |
| Review saved words, translate one into German, save it | `list_vocab`, `translate_text`, `save_vocab` |

To be confirmed against the real logs.

## Tests
From `extension/`, run `python3 -m http.server` and open `/tests/agent.test.html` and `/tests/llm.test.html`. Both use a mocked model.
