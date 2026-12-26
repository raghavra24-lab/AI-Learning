// Agent evaluation: fixed tasks, each with the tools it should use and a check on the outcome.
import { runAgent } from "./agent.js";

const numbers = (s) => (String(s).replace(/(\d),(?=\d{3}\b)/g, "$1").match(/-?\d+(\.\d+)?/g) || []).map(Number);
const near = (target, tol = 0.01) => ({ answer }) => numbers(answer).some((n) => Math.abs(n - target) <= tol);
const has = (...res) => ({ answer }) => res.every((r) => r.test(answer));
const temps = (results) => results.filter((r) => r.name === "get_weather" && r.ok).map((r) => r.result.temperature_c);

export const SEED = [{ src: "apple", out: "Apfel", lang: "de" }];

export const TASKS = [
  { id: "fibonacci", q: "Calculate the sum of the exponential values of the first 6 Fibonacci numbers.", tools: ["calculate"], check: (o) => near(182.3243)(o) || near(3162.2823)(o) },
  { id: "power-root", q: "What is 2 to the power of 17, plus the square root of 1764?", tools: ["calculate"], check: near(131114) },
  { id: "multiply", q: "What is 4839 times 7213?", tools: ["calculate"], check: near(34903707) },
  { id: "bill-split", q: "Split a bill of 3845.50 among 7 people after adding a 12.5 percent tip. How much each?", tools: ["calculate"], check: near(618.03, 0.02) },
  { id: "prime-squares", q: "What is the sum of the squares of the first 10 prime numbers?", tools: ["calculate"], check: near(2397) },
  { id: "log-exp", q: "What is log base 10 of 5000 plus e cubed?", tools: ["calculate"], check: near(23.7845) },
  { id: "weather", q: "What is the temperature in Mumbai right now?", tools: ["get_weather"], check: ({ answer, results }) => temps(results).some((t) => near(t, 0.5)({ answer })) },
  { id: "compare-cities", q: "Is it warmer in Delhi or Chennai right now? Give both temperatures.", tools: ["get_weather"], check: ({ answer, results }) => temps(results).length >= 2 && temps(results).every((t) => near(t, 0.5)({ answer })) },
  { id: "fahrenheit", q: "What is the temperature in London right now in Fahrenheit?", tools: ["get_weather", "calculate"], check: ({ answer, results }) => temps(results).some((t) => near((t * 9) / 5 + 32, 0.6)({ answer })) },
  { id: "german", q: "Translate 'thank you' into German.", tools: ["translate_text"], check: has(/danke/i) },
  { id: "french", q: "Translate 'good night' into French.", tools: ["translate_text"], check: has(/bonne nuit/i) },
  { id: "hindi", q: "Translate 'water' into Hindi.", tools: ["translate_text"], check: has(/[\u0900-\u097F]/) },
  { id: "two-languages", q: "Translate 'how are you' into both Kannada and Tamil.", tools: ["translate_text"], check: has(/[\u0C80-\u0CFF]/, /[\u0B80-\u0BFF]/) },
  { id: "translate-save", q: "Translate 'book' into Spanish and save it to my vocabulary.", tools: ["translate_text", "save_vocab"], check: ({ vocab }) => vocab.some((v) => v.lang === "es" && /libro/i.test(v.out)) },
  { id: "list-words", q: "What words have I saved?", tools: ["list_vocab"], check: has(/apfel/i) },
  { id: "no-tool", q: "What is the capital of France?", tools: [], check: has(/paris/i) },
];

// Runs one task on a private, in-memory vocabulary, so the user's saved words are never touched.
export async function runTask(task, { llm, translate, fetch }) {
  let vocab = SEED.map((v) => ({ ...v }));
  const events = [];
  const ctx = { fetch, translate, getVocab: async () => vocab, setVocab: async (v) => { vocab = v; } };
  let answer = null, error = "";
  try {
    ({ answer } = await runAgent({ query: task.q, llm, ctx, onEvent: (e) => events.push(e) }));
  } catch (e) { error = e.message; }
  const results = events.filter((e) => e.type === "tool_result");
  const used = events.filter((e) => e.type === "tool_call").map((e) => e.name);
  // Right tools: every expected one was used, none when none is needed, and nothing saved unasked.
  const toolsOk = !error && task.tools.every((t) => used.includes(t))
    && (task.tools.length > 0 || used.length === 0)
    && (task.tools.includes("save_vocab") || !used.includes("save_vocab"));
  const answerOk = !error && answer !== null && task.check({ answer, results, vocab });
  return { id: task.id, used, toolsOk, answerOk, calls: events.filter((e) => e.type === "llm").length, answer: answer ?? "", error, events };
}

export function toMarkdown(runs, prices = {}) {
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  let out = "| Model | Right tools | Right answer | Both | Avg model calls | Avg model time (s) | Tokens in / out | Cost | Lost to API errors |\n|---|---|---|---|---|---|---|---|---|\n";
  for (const { model, rows } of runs) {
    const done = rows.filter((r) => !r.error);
    const sum = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
    const p = prices[model];
    const cost = p && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? `$${((sum("inTok") * p[0] + sum("outTok") * p[1]) / 1e6).toFixed(5)}` : "n/a";
    const frac = (f) => `${done.filter(f).length}/${done.length}`;
    out += `| \`${model}\` | ${frac((r) => r.toolsOk)} | ${frac((r) => r.answerOk)} | ${frac((r) => r.toolsOk && r.answerOk)} | ${mean(done.map((r) => r.calls)).toFixed(1)} | ${(mean(done.map((r) => r.ms || 0)) / 1000).toFixed(2)} | ${sum("inTok")} / ${sum("outTok")} | ${cost} | ${rows.length - done.length}/${rows.length} |\n`;
  }
  for (const { model, rows } of runs) {
    out += `\n### ${model}\n\n| Task | Tools used | Tools | Answer |\n|---|---|---|---|\n`;
    for (const r of rows) out += `| ${r.id} | ${r.used.join(", ") || "none"} | ${r.toolsOk ? "ok" : "FAIL"} | ${r.error ? "API error" : r.answerOk ? "ok" : "FAIL"} |\n`;
    const bad = rows.filter((r) => !r.toolsOk || !r.answerOk);
    if (bad.length) out += "\nFailures:\n" + bad.map((r) => `- **${r.id}**: ${(r.error || r.answer || "no answer").replace(/\s+/g, " ").slice(0, 300)}`).join("\n") + "\n";
  }
  return out;
}
