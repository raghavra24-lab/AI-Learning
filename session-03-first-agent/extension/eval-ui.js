import { VARIANTS, translateStructured, callWithBackoff, config } from "./llm.js";
import { TASKS, runTask, toMarkdown } from "./eval.js";

const $ = (id) => document.getElementById(id);
const PRICES = { claude: [0.10, 0.50], gemini_lite: [0.30, 2.50] };
config.backoffMs = [5000, 15000, 30000, 60000]; // free tiers allow few requests per minute
let stop = false, markdown = "";

for (const [id, v] of Object.entries(VARIANTS)) {
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = `<label><input type="checkbox" id="use_${id}" ${PRICES[id] ? "checked" : ""}> ${v.label}</label>
    <label>in <input type="number" step="0.01" id="in_${id}" value="${PRICES[id]?.[0] ?? ""}" style="width:80px"></label>
    <label>out <input type="number" step="0.01" id="out_${id}" value="${PRICES[id]?.[1] ?? ""}" style="width:80px"></label>`;
  $("models").appendChild(row);
}

const line = (ok, text) => {
  const d = document.createElement("div");
  d.className = "step " + (ok ? "answer" : "error");
  d.textContent = text;
  $("trace").appendChild(d);
};

$("run").onclick = async () => {
  const s = await chrome.storage.local.get(["keys", "models"]);
  const chosen = Object.keys(VARIANTS).filter((id) => $("use_" + id).checked);
  const missing = [...new Set(chosen.map((id) => VARIANTS[id].api))].filter((a) => !(s.keys?.[a] || "").trim());
  if (!chosen.length || missing.length) {
    $("status").textContent = chosen.length ? `Missing API key: ${missing.join(", ")}. Add it in the popup's Settings, or untick that model.` : "Tick a model.";
    return;
  }
  $("run").disabled = true; $("stop").disabled = false; $("copy").disabled = true;
  $("trace").textContent = ""; $("table").textContent = "";
  stop = false;
  const runs = [], prices = {};
  for (const id of chosen) {
    const v = VARIANTS[id], model = s.models?.[id] || v.model;
    const base = { provider: v.api, thinking: v.thinking, model, key: s.keys[v.api].trim() };
    prices[model] = [parseFloat($("in_" + id).value), parseFloat($("out_" + id).value)];
    const rows = [];
    runs.push({ model, rows });
    for (const task of TASKS) {
      if (stop) break;
      $("status").textContent = `${v.label}: task ${rows.length + 1} of ${TASKS.length} (${task.id})…`;
      const use = { ms: 0, inTok: 0, outTok: 0 };
      const add = (r) => { use.ms += r.ms; use.inTok += r.inTok; use.outTok += r.outTok; return r; };
      const llm = async (system, messages) => add(await callWithBackoff({ ...base, system, messages }, { n: 0 })).text;
      const translate = async (text, langName) => {
        const r = add(await translateStructured({ ...base, text, langName }));
        if (!r.ok) throw new Error(`Translation failed validation twice: ${r.error}`);
        return r.data;
      };
      const r = { ...(await runTask(task, { llm, translate, fetch: (...a) => fetch(...a) })), ...use };
      rows.push(r);
      line(r.toolsOk && r.answerOk, `${v.label} · ${r.id}: tools ${r.toolsOk ? "ok" : "FAIL"} (${r.used.join(", ") || "none"}), answer ${r.answerOk ? "ok" : "FAIL"}${r.error ? " · " + r.error.slice(0, 160) : ""}`);
      markdown = toMarkdown(runs, prices);
      $("table").textContent = markdown;
    }
  }
  $("status").textContent = stop ? "Stopped. Results are partial." : "Done. Click Copy results.";
  $("run").disabled = false; $("stop").disabled = true; $("copy").disabled = !markdown;
};
$("stop").onclick = () => { stop = true; };
$("copy").onclick = async () => { await navigator.clipboard.writeText(markdown); $("status").textContent = "Results copied."; };
