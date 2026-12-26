# Session 3: Translate & Learn Agent

The Session 2 extension, turned into an agent: the model is called in a loop, picks a tool, the extension runs it, and the result goes back with the whole history until there is a final answer.

Demo video: https://youtu.be/CeqDA_n40uM (no voiceover)

Evaluation: 16 tasks on Claude Haiku and Gemini Flash-Lite, see [EVALUATION.md](EVALUATION.md).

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

## Which tools each example used

Real runs with `claude-haiku-5-5`, 25 Dec 2026.

| Example | Tools the agent used | Model calls | Log |
|---|---|---|---|
| Sum of exponentials of the first 6 Fibonacci numbers | `calculate` | 2 | [1-fibonacci](logs/1-fibonacci.md) |
| Translate "good morning" into Kannada, save it, temperature in Hyderabad | `translate_text`, `save_vocab`, `get_weather` | 4 | [2-translate-save-weather](logs/2-translate-save-weather.md) |
| Review saved words, translate the newest into German, save it | `list_vocab`, `translate_text` (it did not save: the word was already there) | 3 | [3-review-words](logs/3-review-words.md) |

Notes on these runs:
- The Fibonacci run started the sequence at 0 (0, 1, 1, 2, 3, 5), giving 182.3243.
- The weather time in log 2 is UTC. The tool was fixed afterwards to return the city's local time.

## Tests
From `extension/`, run `python3 -m http.server` and open `/tests/agent.test.html` and `/tests/llm.test.html`. Both use a mocked model.
