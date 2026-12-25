import { LANGS, VARIANTS, translateStructured, callWithBackoff } from "./llm.js";
import { runAgent, toMarkdown } from "./agent.js";

const $ = (id) => document.getElementById(id);
const EXAMPLES = [
  ["Fibonacci maths", "Calculate the sum of exponential values of the first 6 Fibonacci numbers."],
  ["Translate, save, weather", "Translate 'good morning' into Kannada, save it to my vocabulary, and tell me the temperature in Hyderabad right now."],
  ["Review my words", "What words have I saved? Translate the newest one's source text into German and save that too."],
];
let events = [], stop = false, model = "";

for (const [label, q] of EXAMPLES) {
  const b = document.createElement("button");
  b.className = "plain";
  b.textContent = label;
  b.onclick = () => { $("query").value = q; };
  $("examples").appendChild(b);
}
for (const [id, v] of Object.entries(VARIANTS)) $("provider").add(new Option(v.label, id));
chrome.storage.local.get("provider").then((s) => { if (VARIANTS[s.provider]) $("provider").value = s.provider; });
$("query").value = EXAMPLES[0][1];

function card(cls, title, text) {
  const div = document.createElement("div");
  div.className = "step " + cls;
  const h = document.createElement("b");
  h.textContent = title;
  div.append(h, document.createTextNode(text));
  $("trace").appendChild(div);
  div.scrollIntoView({ block: "nearest" });
  return div;
}

function show(e) {
  events.push(e);
  if (e.type === "thought") card("thought", `Step ${e.step} · reasoning`, e.text);
  if (e.type === "tool_call") card("tool_call", `Step ${e.step} · tool call`, `${e.name}(${JSON.stringify(e.args)})`);
  if (e.type === "tool_result") card(e.ok ? "tool_result" : "tool_result failed", `Step ${e.step} · tool result`, JSON.stringify(e.result, null, 1));
  if (e.type === "answer") card("answer", "Final answer", e.text);
  if (e.type === "error") card("error", `Step ${e.step} · problem`, e.text);
  if (e.type === "limit") card("limit", "Stopped", e.text);
  if (e.type === "stopped") card("limit", "Stopped", "You stopped the run.");
}

// Writing tools wait here until the user decides.
function approve(name, args) {
  return new Promise((resolve) => {
    const div = card("approve", "Needs your approval", `${name}(${JSON.stringify(args)})\n`);
    for (const [label, value] of [["Approve", true], ["Deny", false]]) {
      const b = document.createElement("button");
      if (!value) b.className = "plain";
      b.textContent = label;
      b.onclick = () => {
        div.querySelectorAll("button").forEach((x) => x.remove());
        div.append(value ? "Approved" : "Denied");
        resolve(value);
      };
      div.append(b, " ");
    }
  });
}

$("run").onclick = async () => {
  const query = $("query").value.trim();
  if (!query) return;
  const s = await chrome.storage.local.get(["keys", "models"]);
  const id = $("provider").value, v = VARIANTS[id];
  const key = (s.keys?.[v.api] || "").trim();
  if (!key) {
    $("status").textContent = "Add your API key first: open the extension popup, then Settings.";
    return;
  }
  model = s.models?.[id] || v.model;
  const base = { provider: v.api, thinking: v.thinking, model, key };
  const llm = async (system, messages) =>
    (await callWithBackoff({ ...base, system, messages }, { n: 0 })).text;
  const ctx = {
    fetch: (...a) => fetch(...a),
    getVocab: async () => (await chrome.storage.local.get("vocab")).vocab || [],
    setVocab: (vocab) => chrome.storage.local.set({ vocab }),
    translate: async (text, langName) => {
      const r = await translateStructured({ ...base, text, langName });
      if (!r.ok) throw new Error(`Translation failed validation twice: ${r.error}`);
      return r.data;
    },
  };

  events = [];
  stop = false;
  $("trace").textContent = "";
  $("status").textContent = "Running…";
  $("run").disabled = true;
  $("stop").disabled = false;
  $("copy").disabled = true;
  try {
    await runAgent({ query, llm, ctx, onEvent: show, approve, stopped: () => stop });
    $("status").textContent = "Done.";
  } catch (e) {
    show({ type: "error", step: "-", text: "Request failed: " + e.message });
    $("status").textContent = "";
  } finally {
    $("run").disabled = false;
    $("stop").disabled = true;
    $("copy").disabled = !events.length;
  }
};
$("stop").onclick = () => { stop = true; $("status").textContent = "Stopping after this step…"; };
$("copy").onclick = async () => {
  await navigator.clipboard.writeText(toMarkdown(events, model));
  $("status").textContent = "Log copied. Paste it into a file in session-03-first-agent/logs/.";
};
