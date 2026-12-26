#!/usr/bin/env node
/**
 * Says which candidate names are already in a catalog.
 *
 *   node check_candidates.mjs <catalog.html|index.txt> "name 1" "name 2" ...
 *   node check_candidates.mjs <catalog.html|index.txt> --from <names.txt>
 *
 * PRESENT  one of the names of an entry (name, subtitle or alias)
 * REVIEW   shares its words with an entry: read both and decide
 * ABSENT   no entry looks like it. Names are compared, not meanings: a synonym or
 *          a translation that shares no word still needs a look at the index.
 * With the .html, the description of each similar entry is shown too.
 */
import fs from "node:fs";
import { entriesFromFile, matcher, nameKey } from "./lib.mjs";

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
const compare = matcher(entries);

const result = { PRESENT: [], REVIEW: [], ABSENT: [] };
const seen = new Map();
for (const c of candidates) {
  const key = nameKey(c);
  if (seen.has(key)) {
    result.PRESENT.push([c, [`given twice: "${seen.get(key)}"`]]);
    continue;
  }
  seen.set(key, c);
  const { same, near } = compare({ name: c });
  if (same.length) result.PRESENT.push([c, same.map(show)]);
  else if (near.length) result.REVIEW.push([c, near.map(show)]);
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
