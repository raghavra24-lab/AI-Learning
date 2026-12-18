const $ = (id) => document.getElementById(id);
const langSel = $("lang");
const source = $("source");
let current = null; // { src, out, lang }

// Pre-fill with whatever is selected on the active tab.
async function loadSelection() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => String(window.getSelection()),
    });
    const text = (res && res.result || "").trim();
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
  if (!q) return;
  $("status").textContent = "Translating...";
  $("result").hidden = true;
  const lang = langSel.value;
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=en|${lang}`;
    const data = await (await fetch(url)).json();
    const out = data.responseData && data.responseData.translatedText;
    if (!out) throw new Error("No translation returned");
    current = { src: q, out, lang };
    $("translated").textContent = out;
    $("result").hidden = false;
    $("status").textContent = "";
    chrome.storage.local.set({ lastLang: lang });
  } catch (e) {
    $("status").textContent = "Could not translate: " + e.message;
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
    ul.innerHTML = '<li class="src">Nothing saved yet.</li>';
    return;
  }
  vocab.forEach((v, i) => {
    const li = document.createElement("li");
    const text = document.createElement("span");
    text.innerHTML = "<b></b> <span class='src'></span>";
    text.querySelector("b").textContent = v.out;
    text.querySelector(".src").textContent = `← ${v.src} (${v.lang})`;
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
  $("status").textContent = "";
  renderVocab();
};
$("clear").onclick = async () => {
  await chrome.storage.local.set({ vocab: [] });
  renderVocab();
};

(async () => {
  const { lastLang } = await chrome.storage.local.get("lastLang");
  if (lastLang) langSel.value = lastLang;
  renderVocab();
  loadSelection();
})();
