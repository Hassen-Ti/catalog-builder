#!/usr/bin/env node
/**
 * Keeps a search in rounds honest: counts the rounds, remembers every name seen, and
 * lets nothing in twice. The state is in <dir>/_rounds.json, so a run can be resumed.
 * <dir>/_notes.md is the notebook: what the search found and has not used yet, written by
 * whoever searches. start creates it and status prints it.
 *
 *   node rounds.mjs start  --batches <dir> --rounds 10 --per-round 5 [--from <catalog.html>]
 *   node rounds.mjs status --batches <dir> [--names]    what is in, what was set aside
 *   node rounds.mjs add    --batches <dir> <new.json>   offer entries to the current round
 *   node rounds.mjs close  --batches <dir> --note "why this round is short"
 *   node rounds.mjs remove --batches <dir> "<name>" --note "same as..."
 *   node rounds.mjs more   --batches <dir> --rounds 5 [--per-round 10]   go on after the end
 *
 * <new.json> is an array of {name, subtitle, aliases, cat, desc, svg | preview, source}, and:
 *   "distinct": "..."  how it differs from the similar entry the script showed
 *   "skip": "..."      do not add it, remember the name and this reason
 *
 * Exit code: 0 done, 1 some entries were not accepted or the command does not apply,
 * 2 wrong usage.
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { itemsFromHtml, matcher, nameKey, visualProblems } from "./lib.mjs";

const stop = (msg, code = 1) => {
  console.error(msg);
  process.exit(code);
};
let opt, command, file;
try {
  const str = { type: "string" };
  const parsed = parseArgs({ allowPositionals: true, options: { batches: str, rounds: str, "per-round": str, from: str, note: str, names: { type: "boolean" } } });
  opt = parsed.values;
  [command, file] = parsed.positionals;
} catch (e) {
  stop(e.message, 2);
}
if (!["start", "status", "add", "close", "remove", "more"].includes(command) || !opt.batches || (["add", "remove"].includes(command) && !file)) {
  stop("Usage: node rounds.mjs start|status|add|close|remove|more --batches <dir> [--rounds 10] [--per-round 5] [--from <catalog.html>] [--note \"...\"] [--names] [<new.json> | <name>]", 2);
}
const count = (name, fallback) => {
  const n = Number(opt[name] ?? fallback);
  if (!Number.isInteger(n) || n < 1 || n > 99) stop(`--${name} must be a whole number from 1 to 99`, 2);
  return n;
};

const dir = path.resolve(opt.batches);
const statePath = path.join(dir, "_rounds.json");
const save = (p, data) => fs.writeFileSync(p, JSON.stringify(data, null, 2) + "\n", "utf8");
const read = p => {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch (e) {
    stop(`ERROR: ${p}: ${e.message}`);
  }
};
const notesPath = path.join(dir, "_notes.md");
const NOTES = `# Notebook

What the search found and the catalog does not hold yet: it would be lost with your context.
One line per candidate, completed as pages add to it, and taken out once it is added or set
aside. The pages stay listed, so that none is opened twice.

## The request, in the user's words, and what the catalog is for

## Categories

## Angles used, angles planned

## Candidates found, not yet added

## Looked at and left out, with the reason

## Pages read, pages that did not open
`;
const batchFiles = () => fs.readdirSync(dir).filter(f => f.endsWith(".json") && !f.startsWith("_")).sort();
const allEntries = () => batchFiles().flatMap(f => read(path.join(dir, f)));

if (command === "start") {
  const state = { rounds: count("rounds", 10), perRound: count("per-round", 5), closed: [], added: 0, setAside: {} };
  if (fs.existsSync(statePath)) stop("A run already exists in this folder. Use status to go on with it, or more to add rounds.");
  let existing = null;
  if (opt.from) {
    if (fs.existsSync(dir) && batchFiles().length) stop("--from needs a folder without batches: this one already holds the entries.");
    try {
      existing = itemsFromHtml(fs.readFileSync(path.resolve(opt.from), "utf8")).map(i => {
        const { name, cat, desc, aliases, source } = i;
        const visual = typeof i.render === "function" ? { svg: String(i.render()) } : i.svg ? { svg: i.svg } : { preview: i.preview };
        if (visual.svg && !/^\s*<svg\b/i.test(visual.svg)) visual.preview = visual.svg, delete visual.svg;
        return { name, subtitle: i.subtitle || i.en || "", aliases, cat, desc, ...visual, source };
      });
    } catch (e) {
      stop(`ERROR: cannot read ${opt.from}: ${e.message}`);
    }
  }
  fs.mkdirSync(dir, { recursive: true });
  if (existing) save(path.join(dir, "00-existing.json"), existing);
  save(statePath, state);
  if (!fs.existsSync(notesPath)) fs.writeFileSync(notesPath, NOTES, "utf8");
  console.log(`${state.rounds} rounds of ${state.perRound}, starting from ${allEntries().length} entries. Round 1 is open.`);
  console.log(`Notebook: ${notesPath}`);
  process.exit(0);
}

if (!fs.existsSync(statePath)) stop("No run in this folder. Begin with start.");
const state = read(statePath);
const round = state.closed.length + 1;
const finished = round > state.rounds;
const closeRound = note => {
  state.closed.push({ round, added: state.added, ...(note ? { note } : {}) });
  state.added = 0;
  const left = state.rounds - state.closed.length;
  console.log(`Round ${round} of ${state.rounds} closed: ${state.closed.at(-1).added} added, ${allEntries().length} entries in all. ` +
    (left ? `${left} ${left > 1 ? "rounds" : "round"} left: go on with round ${round + 1}.` : "All the rounds are done."));
};

if (command === "status") {
  const entries = allEntries();
  console.log(finished ? `All ${state.rounds} rounds are done.` : `Round ${round} of ${state.rounds}: ${state.added} of ${state.perRound} added.`);
  for (const c of state.closed) console.log(`  round ${c.round}: ${c.added} added${c.note ? ` (${c.note})` : ""}`);
  console.log(`\nIN THE CATALOG (${entries.length}), never offer these again:`);
  for (const cat of new Set(entries.map(e => e.cat))) {
    console.log(`\n[${cat}]`);
    for (const e of entries.filter(x => x.cat === cat)) {
      const others = [e.subtitle, ...(e.aliases || [])].filter(Boolean).join(", ");
      console.log(`- ${e.name}${others ? ` (${others})` : ""}${opt.names ? "" : `: ${e.desc}`}`);
    }
  }
  const aside = Object.values(state.setAside);
  if (aside.length) console.log(`\nSET ASIDE (${aside.length}), already examined:\n` + aside.map(a => `- ${a.name}: ${a.why}`).join("\n"));
  const notes = fs.existsSync(notesPath) ? fs.readFileSync(notesPath, "utf8").trim() : "";
  if (!notes || notes === NOTES.trim()) console.log(`\nNOTEBOOK (${notesPath}): nothing written yet. Note what you find there as you find it.`);
  else if (opt.names) console.log(`\nNOTEBOOK (${notesPath}): ${notes.split("\n").length} lines, not shown with --names. Read it if you do not remember writing it.`);
  else console.log(`\nNOTEBOOK (${notesPath}):\n\n${notes}`);
  process.exit(0);
}

if (command === "more") {
  state.rounds += count("rounds", 1);
  state.perRound = count("per-round", state.perRound);
  save(statePath, state);
  console.log(`${state.rounds} rounds in all, ${state.closed.length} done, up to ${state.perRound} entries in each of the next ones.`);
  process.exit(0);
}

if (command === "remove") {
  if (!opt.note?.trim()) stop("Say why with --note: the name and the reason are remembered.", 2);
  for (const f of batchFiles()) {
    const list = read(path.join(dir, f));
    const i = list.findIndex(e => nameKey(e.name) === nameKey(file));
    if (i === -1) continue;
    const [gone] = list.splice(i, 1);
    save(path.join(dir, f), list);
    state.setAside[nameKey(gone.name)] = { name: gone.name, why: opt.note.trim() };
    const n = Number(f.match(/^round-(\d+)\.json$/)?.[1]);
    if (n === round && !finished) state.added--;
    const past = state.closed.find(c => c.round === n);
    if (past) {
      past.added--;
      past.note = [past.note, `${gone.name} removed: ${opt.note.trim()}`].filter(Boolean).join("; ");
    }
    save(statePath, state);
    console.log(`Removed from ${f}: ${gone.name}. ${allEntries().length} entries left.`);
    process.exit(0);
  }
  stop(`No entry is named "${file}".`);
}

if (finished) stop(`All ${state.rounds} rounds are done. Use more to add some.`);

if (command === "close") {
  if (!opt.note?.trim()) stop(`Round ${round} has ${state.added} of ${state.perRound} entries: say why with --note.`, 2);
  closeRound(opt.note.trim());
  save(statePath, state);
  process.exit(0);
}

// add
const offered = read(path.resolve(file));
if (!Array.isArray(offered)) stop(`ERROR: ${file} is not an array`);
const roundFile = path.join(dir, `round-${String(round).padStart(2, "0")}.json`);
const roundEntries = fs.existsSync(roundFile) ? read(roundFile) : [];
const compare = matcher(allEntries());
const before = new Set(roundEntries.map(e => nameKey(e.name)));
const out = { added: [], refused: [], similar: [], broken: [], skipped: [], extra: [], again: [] };
const show = e => `${e.name}${e.subtitle ? ` (${e.subtitle})` : ""}: ${e.desc}`;

for (const raw of offered) {
  const e = { ...raw };
  for (const k of ["name", "subtitle", "cat", "desc"]) e[k] = String(raw?.[k] ?? "").trim();
  const aside = why => { state.setAside[nameKey(e.name)] = { name: e.name, why }; };
  if (e.name && e.skip) {
    aside(String(e.skip));
    out.skipped.push(e.name);
    continue;
  }
  if (e.name && before.has(nameKey(e.name))) {
    out.again.push(e.name);
    continue;
  }
  const problems = ["name", "cat", "desc"].filter(k => !e[k]).map(k => `missing ${k}`);
  if (e.aliases !== undefined && !Array.isArray(e.aliases)) problems.push("aliases is not an array");
  if (e.source && !/^https?:\/\/\S+$/.test(e.source)) problems.push("source is not a web address");
  problems.push(...visualProblems(String(e.svg ?? e.preview ?? "")));
  if (e.svg && !/^\s*<svg\b/i.test(e.svg)) problems.push("svg does not start with <svg");
  if (problems.length) {
    out.broken.push(`${e.name || "(no name)"}: ${problems.join("; ")}`);
    continue;
  }
  const { same, near } = compare(e);
  if (same.length) {
    aside(`same as ${same[0].name}`);
    out.refused.push(`${e.name} = ${show(same[0])}`);
    continue;
  }
  if (near.length && !String(e.distinct ?? "").trim()) {
    out.similar.push(`${e.name}\n${near.slice(0, 5).map(n => `      ~ ${show(n)}`).join("\n")}`);
    continue;
  }
  if (state.added >= state.perRound) {
    out.extra.push(e.name);
    continue;
  }
  delete state.setAside[nameKey(e.name)];
  roundEntries.push(e);
  compare.add(e);
  state.added++;
  out.added.push(`${e.name}${e.source ? "" : " (no source given)"}`);
}

if (out.added.length) save(roundFile, roundEntries);
const report = (title, list) => list.length && console.log(`${title}\n${list.map(x => `  - ${x}`).join("\n")}`);
report("ADDED", out.added);
report("REFUSED, already in the catalog", out.refused);
report("SIMILAR, not added: same thing under another name? Then offer it again with \"skip\". Different? With \"distinct\" and the difference.", out.similar);
report("BROKEN, not added: fix and offer again", out.broken);
report("SKIPPED, remembered", out.skipped);
report("IGNORED, already added in this round", out.again);
report("NOT NEEDED, the round is full: keep for the next one", out.extra);
if (state.added >= state.perRound) closeRound();
else console.log(`Round ${round} of ${state.rounds}: ${state.added} of ${state.perRound} added, ${state.perRound - state.added} to find. Search again, or close with --note.`);
save(statePath, state);
process.exitCode = out.refused.length + out.similar.length + out.broken.length ? 1 : 0;
