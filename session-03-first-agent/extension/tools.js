// The agent's action space. Each tool: description, argument schema, and errors that teach.
// `write: true` tools change something, so the UI asks the user first.
import { LANGS } from "./llm.js";
import { evaluate } from "./calc.js";

const langCode = (s) => {
  const q = String(s).trim().toLowerCase();
  return Object.keys(LANGS).find((c) => c === q || LANGS[c].toLowerCase() === q);
};
const needLang = (s) => {
  const c = langCode(s);
  if (!c) throw new Error(`Unsupported language "${s}". Use one of: ${Object.values(LANGS).join(", ")}.`);
  return c;
};

export const TOOLS = {
  calculate: {
    description: "Evaluate arithmetic exactly. Use for any calculation; never work numbers out yourself. Supports + - * / % ** and exp, sqrt, log, log10, abs, round, floor, ceil, pow, min, max, sum(a, b, c). No loops or lists.",
    args: { expression: 'e.g. "sum(exp(1), exp(2), exp(3))"' },
    run: ({ expression }) => ({ result: evaluate(expression) }),
  },
  get_weather: {
    description: "Current temperature and wind for one city, from Open-Meteo. Read only.",
    args: { city: 'city name, e.g. "Hyderabad"' },
    async run({ city }, ctx) {
      const get = async (url) => {
        const r = await ctx.fetch(url);
        if (!r.ok) throw new Error(`Weather service returned HTTP ${r.status}. Try again once, or tell the user.`);
        return r.json();
      };
      const geo = await get(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city)}`);
      const p = geo.results?.[0];
      if (!p) throw new Error(`No city called "${city}" found. Send only the city name, without state or country.`);
      const w = await get(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,wind_speed_10m&timezone=auto`);
      return { city: p.name, country: p.country, temperature_c: w.current.temperature_2m, wind_kmh: w.current.wind_speed_10m, observed_at_local: w.current.time, timezone: w.timezone };
    },
  },
  translate_text: {
    description: "Translate text into a supported language. Returns translation and romanised pronunciation. Read only.",
    args: { text: "the text to translate", language: `one of: ${Object.values(LANGS).join(", ")}` },
    async run({ text, language }, ctx) {
      const code = needLang(language);
      const d = await ctx.translate(text, LANGS[code]);
      return { translation: d.translation, pronunciation: d.pronunciation, language: LANGS[code] };
    },
  },
  save_vocab: {
    description: "Save one translated word or phrase to the user's vocabulary list. Changes stored data; the user must approve.",
    args: { source: "original text", translation: "translated text", language: "language of the translation" },
    write: true,
    async run({ source, translation, language }, ctx) {
      const lang = needLang(language);
      const list = await ctx.getVocab();
      if (list.some((v) => v.out === translation && v.lang === lang)) return { saved: false, reason: "already in the list" };
      await ctx.setVocab([{ src: source, out: translation, lang }, ...list].slice(0, 200));
      return { saved: true, total: Math.min(list.length + 1, 200) };
    },
  },
  list_vocab: {
    description: "List the user's saved vocabulary, newest first (at most 20). Read only.",
    args: {},
    async run(_args, ctx) {
      const list = await ctx.getVocab();
      return { total: list.length, words: list.slice(0, 20).map((v) => ({ source: v.src, translation: v.out, language: LANGS[v.lang] || v.lang })) };
    },
  },
};

// Every argument is a required string. Returns an error message, or null.
export function checkArgs(name, args) {
  const want = Object.keys(TOOLS[name].args);
  const usage = `${name} takes ${want.length ? want.map((k) => `"${k}" (${TOOLS[name].args[k]})`).join(", ") : "no arguments"}.`;
  if (!args || typeof args !== "object" || Array.isArray(args)) return `tool_arguments must be a JSON object. ${usage}`;
  const missing = want.filter((k) => typeof args[k] !== "string" || !args[k].trim());
  if (missing.length) return `Missing or non-text argument: ${missing.join(", ")}. ${usage}`;
  const extra = Object.keys(args).filter((k) => !want.includes(k));
  return extra.length ? `Unexpected argument: ${extra.join(", ")}. ${usage}` : null;
}
