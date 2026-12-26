// Shared helpers: reading a catalog, comparing names, checking a card's visual.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

/** Lower case, no accents. */
export const fold = s =>
  String(s ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/**
 * Key used to say that two names are the same. Case, accents, spaces, dashes,
 * slashes and apostrophes are ignored. Other symbols count, so that "C", "C++"
 * and "C#", or "A" and "A*", stay different.
 */
export const nameKey = s =>
  fold(s).replace(/[\s\p{Pd}_/'’`]+/gu, " ").trim() || String(s ?? "").trim();

const STOP = new Set(("the and for with from into via par pour dans des les une aux avec sur sans " +
  "of to in on or an de du la le un en et ou au a l d").split(" "));

/** Words of a name, without articles, prepositions and plural marks. */
export const words = s =>
  (fold(s).match(/[\p{L}\p{N}]+[+#*]*/gu) || []).filter((w, _, all) => all.length === 1 || !STOP.has(w)).map(w => (w.length > 3 ? w.replace(/[sx]$/, "") : w));

/** Two names with the same loose key are probably one thing: "Tree map", "Treemaps". */
export const looseKey = s => words(s).join("") || nameKey(s);

/**
 * Compares a candidate {name, subtitle, aliases} with entries of the same form.
 * same: one is a name of the other. near: they share words, or only their subtitle,
 * and someone has to decide. add(entry) makes an entry known.
 */
export function matcher(entries = []) {
  const known = [];
  const uses = new Map();
  const list = a => (Array.isArray(a) ? a : []).filter(Boolean);
  const read = e => {
    const sub = e.subtitle || "";
    return {
      e,
      names: [e.name, ...list(e.aliases)].map(nameKey),
      subs: [sub, ...sub.split(/\s+\/\s+|,\s+/)].filter(Boolean).map(nameKey),
      loose: [e.name, sub, ...list(e.aliases)].filter(Boolean).map(looseKey),
      name: words(e.name),
      sub: words(sub),
    };
  };
  const add = e => {
    const k = read(e);
    known.push(k);
    for (const x of new Set([...k.name, ...k.sub])) uses.set(x, (uses.get(x) || 0) + 1);
  };
  entries.forEach(add);

  const inside = (a, b) => a.length > 0 && a.every(x => b.includes(x));
  const meet = (a, b) => a.some(x => b.includes(x));
  const compare = candidate => {
    const c = read(candidate);
    // Two words in common are a hint, unless the catalog uses them everywhere.
    const common = Math.max(3, known.length * 0.05);
    const shared = (a, b) => a.filter(x => x.length > 2 && uses.get(x) <= common && b.includes(x)).length;
    const same = known.filter(k => meet(c.names, k.names) || meet(c.names, k.subs) || meet(c.subs, k.names));
    const near = known.filter(k => !same.includes(k) && (
      meet(c.loose, k.loose) || meet(c.subs, k.subs) ||
      inside(c.name, [...k.name, ...k.sub]) || inside(k.name, c.name) || inside(k.sub, c.name) ||
      shared(c.name, k.name) > 1 || shared(c.name, k.sub) > 1 ||
      (c.names[0].length > 3 && [...k.names, ...k.subs].some(x => x.includes(c.names[0])))));
    return { same: same.map(k => k.e), near: near.map(k => k.e) };
  };
  compare.add = add;
  return compare;
}

/** Returns the items of an HTML catalog, with their render() functions. */
export function itemsFromHtml(html) {
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const script = scripts.find(s => /\b(ITEMS|CHARTS)\s*=/.test(s));
  if (!script) throw new Error("no <script> block defines ITEMS (or CHARTS)");

  // Stop before the code that touches the page, which Node cannot run.
  const cuts = [...script.matchAll(/^[ \t]*const\s+(?:ALL_LABEL|categories)\s*=/gm)];
  const data = cuts.length ? script.slice(0, cuts.at(-1).index) : script;
  const items = vm.runInNewContext(
    `${data}\n;typeof ITEMS !== "undefined" ? ITEMS : CHARTS;`,
    {},
    { timeout: 10_000 }
  );
  if (!Array.isArray(items)) throw new Error("ITEMS is not an array");
  return items;
}

/** Returns [{name, subtitle, cat}] from an HTML catalog, a text index or a plain list. */
export function entriesFromFile(file) {
  const text = fs.readFileSync(path.resolve(file), "utf8");
  if (/\.html?$/i.test(file)) {
    return itemsFromHtml(text).map(i => ({ name: i.name, subtitle: i.subtitle || i.en || "", cat: i.cat || "", desc: i.desc || "", aliases: i.aliases }));
  }
  return text
    .split(/\r?\n/)
    .filter(l => l.trim())
    .map(l => {
      const m = l.match(/^\s*(?:\d+\.\s+)?(.*?)(?:\s+\((.*)\))?\s+—\s+\[(.*)\]\s*$/);
      return m ? { name: m[1], subtitle: m[2] || "", cat: m[3] } : { name: l.replace(/^\s*(?:\d+\.|[-*])\s+/, "").trim(), subtitle: "", cat: "" };
    });
}

export const indexText = items => {
  const pad = Math.max(2, String(items.length).length);
  return items
    .map((c, i) => {
      const sub = c.subtitle || c.en || "";
      return `${String(i + 1).padStart(pad, "0")}. ${c.name}${sub ? ` (${sub})` : ""} — [${c.cat}]`;
    })
    .join("\n") + "\n";
};

export const idsIn = markup => [...markup.matchAll(/(?<![\w-])id\s*=\s*(["'])(.*?)\1/g)].map(m => m[2]);

const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
const OPTIONAL_END = new Set("p li td th tr tbody thead tfoot dt dd option".split(" "));

function unbalancedTag(markup) {
  const stack = [];
  const clean = markup.replace(/<!--[\s\S]*?-->/g, "").replace(/<style\b[\s\S]*?<\/style>/gi, "");
  for (const m of clean.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g)) {
    const tag = m[2].toLowerCase();
    if (VOID.has(tag) || m[3].trimEnd().endsWith("/")) continue;
    if (!m[1]) {
      stack.push(tag);
      continue;
    }
    while (stack.length && stack.at(-1) !== tag && OPTIONAL_END.has(stack.at(-1))) stack.pop();
    if (stack.at(-1) !== tag) return `</${tag}>`;
    stack.pop();
  }
  const open = stack.filter(t => !OPTIONAL_END.has(t));
  return open.length ? `<${open.at(-1)}>` : null;
}

/** Things that would need the network, or a second file, to display. */
export function externalResources(markup) {
  const found = [];
  const styles = [...markup.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join("\n");
  const add = re => { const m = markup.match(re); if (m) found.push(m[0].slice(0, 90)); };
  add(/<script\b[^>]*\ssrc\s*=[^>]*>/i);
  add(/<link\b[^>]*\shref\s*=\s*["']?(?!data:)[^>]*>/i);
  add(/<[a-z][^>]*\s(?:src|srcset|poster)\s*=\s*["']?\s*(?:https?:)?\/\/[^>]*>/i);
  add(/<(?:image|use)\b[^>]*href\s*=\s*["']?\s*(?:https?:)?\/\/[^>]*>/i);
  add(/<[a-z][^>]*url\(\s*["']?(?:https?:)?\/\/[^>]*>/i);
  const css = styles.match(/@import[^;]*|url\(\s*["']?(?:https?:)?\/\/[^)]*\)/i);
  if (css) found.push(css[0].slice(0, 90));
  return found;
}

/** Problems of one card's visual. `computed` is true when render() made it. */
export function visualProblems(markup, computed = false) {
  const problems = [];
  if (!markup.trim()) return ["empty visual"];
  if (/^\s*<svg\b/i.test(markup) && !/<(path|rect|circle|ellipse|line|polyline|polygon|text|image|use|foreignObject)\b/i.test(markup)) {
    problems.push("nothing is drawn in the svg");
  }
  // A computed value that failed. In hand-written text the word can be legitimate.
  const inTag = /<[a-zA-Z][^>]*(?:undefined|NaN)[^>]*>/.test(markup);
  const text = markup.replace(/<(pre|code)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]*>/g, " ");
  if (inTag || (computed && /undefined|NaN/.test(text))) problems.push("contains undefined or NaN");
  const tag = unbalancedTag(markup);
  if (tag) problems.push(`unbalanced tag ${tag}`);
  if (/<script\b/i.test(markup)) problems.push("contains a <script>");
  for (const r of externalResources(markup)) problems.push(`external resource: ${r}`);
  return problems;
}

/** Defects that hurt reading but do not break the card. */
export function drawingWarnings(markup) {
  const svg = markup.match(/<svg\b[^>]*>/i)?.[0];
  if (!svg) return [];
  const found = [];
  const box = svg.match(/viewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i)?.slice(1).map(Number);
  if (!box) found.push("svg without viewBox");
  const sizes = [...markup.matchAll(/font-size\s*[=:]\s*["']?\s*([\d.]+)(?:px)?\s*["';]/gi)].map(m => +m[1]);
  if (box && sizes.some(s => (s * 320) / box[2] < 10)) found.push("text under 10px");
  if (box && !/\btransform\s*=/.test(markup)) {
    const [x0, y0, w, h] = box;
    const at = (tag, k) => parseFloat(tag.match(new RegExp(`\\s${k}\\s*=\\s*["']([-\\d.]+)`))?.[1] ?? "0");
    const out = [...markup.matchAll(/<text\b[^>]*>/gi)].some(([t]) =>
      at(t, "x") < x0 || at(t, "x") > x0 + w || at(t, "y") < y0 || at(t, "y") > y0 + h);
    if (out) found.push("text placed outside the frame");
  }
  return found;
}
