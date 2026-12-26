#!/usr/bin/env node
/**
 * Merges JSON batches into one standalone HTML catalog and its text index.
 *
 *   node build_catalog.mjs --batches <dir> --topic "CSS layouts" --out <catalog.html>
 *        [--index <index.txt>] [--lang en] [--title "{count} CSS layouts"] [--subtitle "..."]
 *        [--all-label "All"] [--search-label "Search..."] [--empty-label "..."]
 *
 * The options are kept in <dir>/_build.json: later, --batches <dir> alone is enough.
 *
 * Each .json file of <dir> is an array of {name, subtitle, cat, desc, svg | preview}.
 * "aliases" (other names, array) and "source" (URL) are optional.
 * Files are read in alphabetical order, except those that start with "_"; the first entry with a name wins. Ids inside
 * the visuals are prefixed, so that two cards never share one. Rejected entries are
 * listed. Run validate_catalog.mjs on the result.
 *
 * Exit code: 0 everything is in, 1 some entries were rejected (the page is written
 * with the others) or nothing could be built, 2 wrong usage.
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { nameKey, idsIn, visualProblems, indexText } from "./lib.mjs";

const LABELS = {
  en: { all: "All", search: "Search...", empty: "No item matches your search.", title: "{topic} — {count}", subtitle: "{count} entries, searchable and filterable, offline." },
  fr: { all: "Tous", search: "Rechercher...", empty: "Aucun élément ne correspond à votre recherche.", title: "{topic} — {count}", subtitle: "{count} entrées, à chercher et à filtrer, hors ligne." },
};

const usage = msg => {
  console.error(`${msg}\nUsage: node build_catalog.mjs --batches <dir> --topic <topic> --out <catalog.html> [--index <index.txt>] [--lang en]`);
  process.exit(2);
};
let opt;
try {
  const names = ["batches", "topic", "out", "index", "lang", "title", "subtitle", "all-label", "search-label", "empty-label"];
  opt = parseArgs({ options: Object.fromEntries(names.map(n => [n, { type: "string" }])) }).values;
} catch (e) {
  usage(e.message);
}
const memory = opt.batches && path.join(opt.batches, "_build.json");
if (memory && fs.existsSync(memory)) {
  const kept = JSON.parse(fs.readFileSync(memory, "utf8"));
  for (const k of ["out", "index"]) if (kept[k]) kept[k] = path.resolve(opt.batches, kept[k]);
  opt = { ...kept, ...opt };
}
if (!opt.batches || !opt.topic || !opt.out) usage("--batches, --topic and --out are required");

const files = fs.readdirSync(opt.batches).filter(f => f.endsWith(".json") && !f.startsWith("_")).sort();
if (!files.length) usage(`no .json file in ${opt.batches}`);

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function prefixIds(markup, prefix) {
  for (const id of new Set(idsIn(markup))) {
    const r = rx(id);
    markup = markup
      .replace(new RegExp(`((?<![\\w-])id\\s*=\\s*["'])${r}(?=["'])`, "g"), `$1${prefix}${id.replace(/\$/g, "$$$$")}`)
      .replace(new RegExp(`(url\\(\\s*["']?#|href\\s*=\\s*["']#)${r}(?=["')\\s])`, "g"), `$1${prefix}${id.replace(/\$/g, "$$$$")}`)
      .replace(/(aria-(?:labelledby|describedby)\s*=\s*["'])([^"']*)/g, (_, a, list) =>
        a + list.split(/\s+/).map(x => (x === id ? prefix + id : x)).join(" "));
  }
  return markup;
}

const items = [];
const seen = new Map();
const rejected = [];
for (const file of files) {
  let batch;
  try {
    batch = JSON.parse(fs.readFileSync(path.join(opt.batches, file), "utf8"));
    if (!Array.isArray(batch)) throw new Error("not an array");
  } catch (e) {
    console.error(`ERROR: ${file}: ${e.message}`);
    process.exit(1);
  }
  batch.forEach((raw, i) => {
    const it = Object.fromEntries(["name", "subtitle", "cat", "desc"].map(k => [k, String(raw?.[k] ?? "").trim()]));
    const reject = why => rejected.push(`${file} #${i + 1} ${it.name || "(no name)"}: ${why}`);
    const missing = ["name", "cat", "desc"].filter(k => !it[k]);
    if (missing.length) return reject(`missing ${missing.join(", ")}`);
    const kind = raw.svg ? "svg" : "preview";
    const visual = String(raw[kind] ?? "").trim();
    const problems = visualProblems(visual);
    if (kind === "svg" && !/^<svg\b/i.test(visual)) problems.push("svg does not start with <svg");
    if (seen.has(nameKey(it.name))) problems.unshift(`duplicate of "${seen.get(nameKey(it.name))}"`);
    if (problems.length) return reject(problems.join("; "));
    seen.set(nameKey(it.name), it.name);
    it[kind] = prefixIds(visual, `i${items.length + 1}-`);
    if (Array.isArray(raw.aliases) && raw.aliases.length) it.aliases = raw.aliases.map(String);
    if (raw.source) it.source = String(raw.source);
    items.push(it);
  });
}

if (rejected.length) console.log(`Rejected ${rejected.length}:\n` + rejected.map(r => `  - ${r}`).join("\n"));
if (!items.length) {
  console.error("ERROR: no valid entry, nothing written");
  process.exit(1);
}

const lang = opt.lang || "en";
const L = LABELS[lang.slice(0, 2).toLowerCase()] || LABELS.en;
const fill = s => s.replaceAll("{count}", String(items.length)).replaceAll("{topic}", () => opt.topic);
const title = fill(opt.title || L.title);
const values = {
  LANG: esc(lang),
  TITLE: esc(title),
  HEADING: esc(title),
  SUBTITLE: esc(fill(opt.subtitle || L.subtitle)),
  ALL_LABEL: JSON.stringify(opt["all-label"] || L.all).slice(1, -1).replace(/</g, "\\u003c"),
  SEARCH_PLACEHOLDER: esc(opt["search-label"] || L.search),
  EMPTY_MESSAGE: esc(opt["empty-label"] || L.empty),
  ITEMS_JSON: JSON.stringify(items, null, 2).replace(/</g, "\\u003c"),
};
const here = path.dirname(fileURLToPath(import.meta.url));
const template = fs.readFileSync(path.join(here, "..", "resources", "template.html"), "utf8");
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(path.resolve(file), text, "utf8");
  console.log(`Written: ${file}`);
};
write(opt.out, template.replace(/\{\{([A-Z_]+)\}\}/g, (all, k) => values[k] ?? all));
if (opt.index) write(opt.index, indexText(items));
const { batches, ...kept } = opt;
for (const k of ["out", "index"]) if (kept[k]) kept[k] = path.relative(path.resolve(batches), path.resolve(kept[k])).replace(/\\/g, "/");
fs.writeFileSync(memory, JSON.stringify(kept, null, 2) + "\n", "utf8");
console.log(`${items.length} items, ${rejected.length} rejected`);
process.exitCode = rejected.length ? 1 : 0;
