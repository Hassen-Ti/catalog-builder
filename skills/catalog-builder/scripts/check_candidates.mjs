#!/usr/bin/env node
/**
 * Says which candidate names are already in a catalog.
 *
 *   node check_candidates.mjs <catalog.html|index.txt> "name 1" "name 2" ...
 *   node check_candidates.mjs <catalog.html|index.txt> --from <names.txt>
 *
 * PRESENT  same name or same subtitle
 * REVIEW   shares its words with an entry: read both and decide
 * ABSENT   no entry looks like it. Names are compared, not meanings: a synonym or
 *          a translation that shares no word still needs a look at the index.
 * With the .html, the description of each similar entry is shown too.
 */
import fs from "node:fs";
import { entriesFromFile, nameKey, looseKey, words } from "./lib.mjs";

const [file, ...rest] = process.argv.slice(2);
let candidates = rest;
if (rest[0] === "--from" && rest[1]) candidates = fs.readFileSync(rest[1], "utf8").split(/\r?\n/);
candidates = candidates.map(c => c.trim()).filter(Boolean);
if (!file || rest[0] === "--from" && !rest[1] || !candidates.length) {
  console.error('Usage: node check_candidates.mjs <catalog.html|index.txt> "name" ... | --from <names.txt>');
  process.exit(2);
}

let entries;
try {
  entries = entriesFromFile(file);
} catch (err) {
  console.error("ERROR: cannot read the catalog:", err.message);
  process.exit(1);
}

const show = e => `${e.name}${e.subtitle ? ` (${e.subtitle})` : ""}${e.cat ? ` — [${e.cat}]` : ""}${e.desc ? `\n        ${e.desc}` : ""}`;
const inside = (a, b) => a.length > 0 && a.every(x => b.includes(x));
const known = entries.map(e => ({
  e,
  keys: [e.name, e.subtitle, ...String(e.subtitle).split(/\s+\/\s+|,\s+/)].filter(Boolean).map(nameKey),
  loose: [e.name, e.subtitle].filter(Boolean).map(looseKey),
  name: words(e.name),
  sub: words(e.subtitle),
}));

// Two words in common are a hint, unless the catalog uses them everywhere.
const uses = new Map();
for (const k of known) for (const x of new Set([...k.name, ...k.sub])) uses.set(x, (uses.get(x) || 0) + 1);
const common = Math.max(3, entries.length * 0.05);
const shared = (a, b) => a.filter(x => x.length > 2 && uses.get(x) <= common && b.includes(x)).length;

const result = { PRESENT: [], REVIEW: [], ABSENT: [] };
const seen = new Map();
for (const c of candidates) {
  const key = nameKey(c);
  if (seen.has(key)) {
    result.PRESENT.push([c, [`given twice: "${seen.get(key)}"`]]);
    continue;
  }
  seen.set(key, c);
  const w = words(c);
  const same = known.filter(k => k.keys.includes(key));
  const near = known.filter(
    k => k.loose.includes(looseKey(c)) || inside(w, [...k.name, ...k.sub]) || inside(k.name, w) || inside(k.sub, w) ||
      shared(w, k.name) > 1 || shared(w, k.sub) > 1 ||
      (key.length > 3 && k.keys.some(x => x.includes(key)))
  );
  if (same.length) result.PRESENT.push([c, same.map(k => show(k.e))]);
  else if (near.length) result.REVIEW.push([c, near.map(k => show(k.e))]);
  else result.ABSENT.push([c, []]);
}

console.log(`${candidates.length} candidates against ${entries.length} entries: ` +
  Object.entries(result).map(([k, v]) => `${v.length} ${k}`).join(", "));
for (const [status, list] of Object.entries(result)) {
  if (!list.length) continue;
  console.log(`\n${status}`);
  for (const [c, hits] of list) {
    console.log(`  ${c}`);
    hits.slice(0, 5).forEach(h => console.log(`      ~ ${h}`));
    if (hits.length > 5) console.log(`      ~ and ${hits.length - 5} more`);
  }
}
