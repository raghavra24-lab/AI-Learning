import { LANGS, VARIANTS, translateStructured } from "./llm.js";

const $ = (id) => document.getElementById(id);
const providerSel = $("provider");
const langSel = $("lang");
const source = $("source");
let current = null; // { src, out, lang }
let busy = false;

for (const [code, name] of Object.entries(LANGS)) {
  langSel.add(new Option(name, code));
}

async function getSettings() {
  const s = await chrome.storage.local.get(["keys", "models", "provider", "lastLang"]);
  const models = {};
  for (const [id, v] of Object.entries(VARIANTS)) models[id] = (s.models && s.models[id]) || v.model;
  return {
    keys: s.keys || {},            // keyed by api: "gemini" | "claude"
    models,                        // keyed by variant id
    provider: VARIANTS[s.provider] ? s.provider : "gemini_flash",
    lastLang: s.lastLang || "de",
  };
}

// Pre-fill with whatever is selected on the active tab.
async function loadSelection() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => String(window.getSelection()),
    });
    const text = ((res && res.result) || "").trim();
    if (text) {
      source.value = text.slice(0, 500);
      translate();
    }
  } catch (e) {
    // Restricted pages (chrome://, web store) can't be read; user can type instead.
  }
}

async function translate() {
  const q = source.value.trim();
  if (!q || busy) return;
  const s = await getSettings();
  const provider = providerSel.value;
  const variant = VARIANTS[provider];
  const key = (s.keys[variant.api] || "").trim();
  const status = $("status");
  $("result").hidden = true;
  if (!key) {
    status.textContent = `Add your ${variant.api === "claude" ? "Anthropic" : "Google AI (Gemini)"} API key in Settings first.`;
    $("settings").open = true;
    return;
  }

  busy = true;
  status.textContent = "";
  const stream = $("stream");
  stream.hidden = false;
  stream.textContent = "";
  $("translate").disabled = true;

  try {
    const r = await translateStructured({
      provider: variant.api,
      thinking: variant.thinking,
      model: s.models[provider],
      key,
      text: q,
      langName: LANGS[langSel.value],
      onDelta: (t) => { stream.textContent = t; stream.scrollTop = stream.scrollHeight; },
      onRetry: (err) => {
        status.style.color = "#b45309";
        status.textContent = `Validation failed, retrying once: ${err}`;
        stream.textContent = "";
      },
    });
    if (!r.ok) {
      status.style.color = "#b91c1c";
      status.textContent = `Could not get valid JSON after retry: ${r.error}`;
      return;
    }
    status.textContent = "";
    stream.hidden = true; // the raw stream has done its job; show the parsed result
    $("translated").textContent = r.data.translation;
    $("pron").textContent = r.data.pronunciation ? `Pronunciation: ${r.data.pronunciation}` : "";
    $("example").textContent = r.data.example ? `Example: ${r.data.example}` : "";
    $("meta").textContent =
      `${variant.label} · ${r.attempts} attempt${r.attempts > 1 ? "s" : ""}` +
      ` · first token ${Math.round(r.ttft)} ms · total ${Math.round(r.ms)} ms` +
      ` · confidence ${r.data.confidence}`;
    $("result").hidden = false;
    current = { src: q, out: r.data.translation, lang: langSel.value };
    chrome.storage.local.set({ lastLang: langSel.value, provider });
  } catch (e) {
    status.style.color = "#b91c1c";
    status.textContent = "Request failed: " + e.message;
  } finally {
    busy = false;
    $("translate").disabled = false;
  }
}

async function getVocab() {
  const { vocab = [] } = await chrome.storage.local.get("vocab");
  return vocab;
}

async function renderVocab() {
  const vocab = await getVocab();
  const ul = $("vocab");
  ul.textContent = "";
  if (!vocab.length) {
    const li = document.createElement("li");
    li.className = "src";
    li.textContent = "Nothing saved yet.";
    ul.appendChild(li);
    return;
  }
  vocab.forEach((v, i) => {
    const li = document.createElement("li");
    const text = document.createElement("span");
    const b = document.createElement("b");
    b.textContent = v.out;
    const src = document.createElement("span");
    src.className = "src";
    src.textContent = ` ← ${v.src} (${v.lang})`;
    text.append(b, src);
    const del = document.createElement("span");
    del.className = "del";
    del.textContent = "✕";
    del.onclick = async () => {
      const list = await getVocab();
      list.splice(i, 1);
      await chrome.storage.local.set({ vocab: list });
      renderVocab();
    };
    li.append(text, del);
    ul.appendChild(li);
  });
}

$("translate").onclick = translate;
$("save").onclick = async () => {
  if (!current) return;
  const list = await getVocab();
  list.unshift(current);
  await chrome.storage.local.set({ vocab: list.slice(0, 200) });
  renderVocab();
};
$("clear").onclick = async () => {
  await chrome.storage.local.set({ vocab: [] });
  renderVocab();
};
$("saveSettings").onclick = async () => {
  const s = await getSettings();
  s.keys.gemini = $("geminiKey").value.trim();
  s.keys.claude = $("claudeKey").value.trim();
  for (const [id, v] of Object.entries(VARIANTS)) s.models[id] = $("m_" + id).value.trim() || v.model;
  await chrome.storage.local.set({ keys: s.keys, models: s.models });
  $("status").style.color = "#059669";
  $("status").textContent = "Settings saved.";
};

(async () => {
  const s = await getSettings();
  providerSel.value = s.provider;
  langSel.value = s.lastLang;
  $("geminiKey").value = s.keys.gemini || "";
  $("claudeKey").value = s.keys.claude || "";
  for (const id of Object.keys(VARIANTS)) $("m_" + id).value = s.models[id];
  renderVocab();
  loadSelection();
})();
