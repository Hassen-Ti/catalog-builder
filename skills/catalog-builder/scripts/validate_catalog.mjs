#!/usr/bin/env node
/**
 * Validates a standalone HTML catalog and, when it is valid, writes its text index.
 *
 *   node validate_catalog.mjs <catalog.html> [--write-index <index.txt>]
 *
 * Exit code: 0 valid (warnings possible), 1 errors, 2 wrong usage.
 * It runs the script of the page: use it on your own catalogs only.
 */
import fs from "node:fs";
import path from "node:path";
import { itemsFromHtml, matcher, nameKey, looseKey, drawingWarnings, idsIn, visualProblems, externalResources, indexText } from "./lib.mjs";

const args = process.argv.slice(2);
const w = args.indexOf("--write-index");
const indexPath = w !== -1 ? args[w + 1] : null;
if (!args[0] || args[0].startsWith("--") || (w !== -1 && !indexPath)) {
  console.error("Usage: node validate_catalog.mjs <catalog.html> [--write-index <index.txt>]");
  process.exit(2);
}

let html, items;
try {
  html = fs.readFileSync(path.resolve(args[0]), "utf8");
  items = itemsFromHtml(html);
} catch (err) {
  console.error("ERROR: cannot read the catalog:", err.message);
  process.exit(1);
}

const errors = [];
const warnings = [];
const names = new Map();
const looseNames = new Map();
const subtitles = new Map();
const drawing = new Map();
const cats = {};
const page = html.replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, "$1$2");
const compare = matcher();
const ids = new Map(idsIn(page).map(id => [id, "the page"]));
const refs = [];

if (!items.length) errors.push("the catalog is empty");

items.forEach((item, i) => {
  const name = String(item.name ?? "").trim();
  const at = `#${i + 1}${name ? ` (${name})` : ""}`;

  if (!name) errors.push(`${at}: missing name`);
  else if (names.has(nameKey(name))) errors.push(`${at}: duplicate name, same as #${names.get(nameKey(name))}`);
  else {
    names.set(nameKey(name), i + 1);
    const loose = looseKey(name);
    if (looseNames.has(loose)) warnings.push(`${at}: almost the same name as #${looseNames.get(loose)}`);
    else looseNames.set(loose, i + 1);
    const { same } = compare({ name, subtitle: item.subtitle || item.en, aliases: item.aliases });
    if (same.length) warnings.push(`${at}: shares a name, subtitle or alias with "${same[0].name}"`);
    compare.add({ name, subtitle: item.subtitle || item.en, aliases: item.aliases });
  }

  const sub = nameKey(item.subtitle || item.en || "");
  if (sub && subtitles.has(sub)) warnings.push(`${at}: same subtitle as #${subtitles.get(sub)}, check that they are two different things`);
  else if (sub) subtitles.set(sub, i + 1);

  if (!String(item.cat ?? "").trim()) errors.push(`${at}: missing cat`);
  else cats[item.cat] = (cats[item.cat] || 0) + 1;
  if (!String(item.desc ?? "").trim()) errors.push(`${at}: missing desc`);

  const computed = typeof item.render === "function";
  let out;
  try {
    out = computed ? item.render() : item.svg ?? item.preview;
  } catch (e) {
    errors.push(`${at}: render() threw ${e.message}`);
    return;
  }
  if (out == null) {
    errors.push(`${at}: no visual, give render(), svg or preview`);
    return;
  }
  out = String(out);
  for (const p of visualProblems(out, computed)) errors.push(`${at}: ${p}`);
  for (const p of drawingWarnings(out)) drawing.set(p, [...(drawing.get(p) || []), i + 1]);
  if (/<style\b/i.test(out)) warnings.push(`${at}: <style> applies to every card, prefer attributes`);
  for (const id of idsIn(out)) {
    if (ids.has(id)) errors.push(`${at}: id="${id}" already used by ${ids.get(id)}`);
    else ids.set(id, at);
  }
  for (const m of out.matchAll(/<[a-zA-Z][^>]*url\(\s*["']?#([^)"']+)/g)) refs.push([at, m[1]]);
  for (const m of out.matchAll(/<use\b[^>]*href\s*=\s*["']#([^"']+)/g)) refs.push([at, m[1]]);
});

for (const [at, id] of refs) if (!ids.has(id)) errors.push(`${at}: refers to #${id}, which does not exist`);
for (const r of externalResources(page)) errors.push(`page: external resource: ${r}`);

for (const [p, list] of drawing) {
  const runs = [];
  for (const n of list) runs.at(-1)?.[1] === n - 1 ? (runs.at(-1)[1] = n) : runs.push([n, n]);
  warnings.push(`${p}: ${runs.map(([a, b]) => (a === b ? `#${a}` : `#${a}-${b}`)).join(", ")}`);
}
const catKeys = new Map();
for (const cat of Object.keys(cats)) {
  if (catKeys.has(nameKey(cat))) warnings.push(`categories "${catKeys.get(nameKey(cat))}" and "${cat}" look the same`);
  else catKeys.set(nameKey(cat), cat);
}

const left = html.match(/\{\{(?:LANG|TITLE|HEADING|SUBTITLE|ALL_LABEL|SEARCH_PLACEHOLDER|EMPTY_MESSAGE|ITEMS_JSON)\}\}/g);
if (left) errors.push(`page: placeholders not filled: ${[...new Set(left)].join(" ")}`);
for (const tag of ["title", "h1"]) {
  const text = html.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i"))?.[1] ?? "";
  const numbers = text.match(/\d+/g);
  if (numbers && !numbers.includes(String(items.length))) warnings.push(`<${tag}> says ${numbers.join(", ")}, the catalog has ${items.length} items`);
}

console.log(`${path.basename(args[0])}: ${items.length} items, ${Object.keys(cats).length} categories, ${errors.length} errors, ${warnings.length} warnings`);
for (const [cat, n] of Object.entries(cats)) console.log(`  ${cat}: ${n}`);
if (warnings.length) console.log("\nWarnings:\n" + warnings.map(x => `  - ${x}`).join("\n"));
if (errors.length) {
  console.error("\nErrors:\n" + errors.map(x => `  - ${x}`).join("\n"));
  if (indexPath) console.error("\nIndex not written: fix the errors first.");
  process.exit(1);
}
if (indexPath) {
  fs.writeFileSync(path.resolve(indexPath), indexText(items), "utf8");
  console.log(`\nIndex written: ${indexPath}`);
}
