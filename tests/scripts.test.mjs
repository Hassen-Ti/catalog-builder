// Run with: node --test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { nameKey } from "../skills/catalog-builder/scripts/lib.mjs";

const scripts = fileURLToPath(new URL("../skills/catalog-builder/scripts/", import.meta.url));
const run = (name, ...args) => {
  const r = spawnSync(process.execPath, [path.join(scripts, name), ...args], { encoding: "utf8" });
  return { code: r.status, out: r.stdout + r.stderr };
};
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "catalog-"));
const svg = inner => `<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const card = (name, more = {}) => ({ name, subtitle: "", cat: "A", desc: "d", svg: svg("<rect width='9' height='9'/>"), ...more });

function build(batches, ...args) {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, "b"));
  batches.forEach((b, i) => fs.writeFileSync(path.join(dir, "b", `${i}.json`), JSON.stringify(b)));
  const html = path.join(dir, "c.html"), index = path.join(dir, "c.txt");
  const r = run("build_catalog.mjs", "--batches", path.join(dir, "b"), "--topic", "T", "--out", html, "--index", index, ...args);
  return { ...r, html, index };
}
/** Page written by hand, around one ITEMS array. */
function page(items, { title = "T", head = "" } = {}) {
  const file = path.join(tmp(), "c.html");
  fs.writeFileSync(file, `<html><head><title>${title}</title>${head}</head><body><script>
    const ITEMS = ${items};
    const categories = [];
    document.body.innerHTML = "";
  </script></body></html>`);
  return file;
}

test("names: case, accents and dashes do not count, symbols do", () => {
  assert.equal(nameKey("Goal-Hijacking"), nameKey("goal hijacking"));
  assert.equal(nameKey("Détour"), nameKey("DETOUR"));
  assert.notEqual(nameKey("C++"), nameKey("C#"));
  assert.notEqual(nameKey("A*"), nameKey("A"));
  assert.notEqual(nameKey("=>"), nameKey("??"));
});

test("a built catalog is valid, and text is kept as text", () => {
  const b = build([[card("Array<T> & \"co\"", { cat: "x \"y\" <z>" }), card("</script><b>", { subtitle: "$& $1" })]]);
  assert.equal(b.code, 0, b.out);
  const v = run("validate_catalog.mjs", b.html);
  assert.equal(v.code, 0, v.out);
  assert.match(fs.readFileSync(b.index, "utf8"), /02\. <\/script><b> \(\$& \$1\) — \[A\]/);
});

test("ids shared by two cards are made unique, with their references", () => {
  const marked = card("x", { svg: svg('<defs><marker id="a"/><linearGradient id="a.b"/></defs><path data-id="a" marker-end="url(#a)" fill="url(#a.b)"/><use href="#a"/>') });
  const b = build([[marked, { ...marked, name: "y" }]]);
  const v = run("validate_catalog.mjs", b.html);
  assert.equal(v.code, 0, v.out);
  const html = fs.readFileSync(b.html, "utf8");
  for (const s of ['id=\\"i2-a\\"', "url(#i2-a)", "url(#i2-a.b)", 'href=\\"#i2-a\\"', 'data-id=\\"a\\"']) assert.ok(html.includes(s), s);
});

test("the build rejects duplicates and broken entries, and says why", () => {
  const b = build([[card("Bar chart")], [card("bar-chart"), card("no desc", { desc: "" }), card("open", { svg: svg("<g>") }), card("net", { svg: svg('<image href="https://x.y/z.png"/>') })]]);
  assert.equal(b.code, 1);
  assert.match(b.out, /1 items, 4 rejected/);
  assert.match(b.out, /duplicate of "Bar chart"/);
  assert.match(b.out, /missing desc/);
  assert.match(b.out, /unbalanced tag/);
  assert.match(b.out, /external resource/);
});

test("the validator fails on each defect", () => {
  const item = (name, body) => `{ name: "${name}", cat: "A", desc: "d", ${body} }`;
  const bad = {
    "duplicate name": `[${item("Été", 'svg: "<svg><path/></svg>"')}, ${item("ete", 'svg: "<svg><path/></svg>"')}]`,
    "undefined or NaN": `[${item("a", 'render() { return `<svg><path d="M${0 / 0} 1"/></svg>`; }')}]`,
    "render\\(\\) threw": `[${item("a", "render() { return nope(); }")}]`,
    "already used by": `[${item("a", `svg: '<svg><g id="k"/></svg>'`)}, ${item("b", `svg: '<svg><g id="k"/></svg>'`)}]`,
    "does not exist": `[${item("a", `svg: '<svg><path fill="url(#gone)"/></svg>'`)}]`,
    "no visual": `[${item("a", "x: 1")}]`,
    "nothing is drawn": `[${item("a", 'svg: "<svg viewBox=\'0 0 320 200\'><g></g></svg>"')}]`,
    "catalog is empty": "[]",
  };
  for (const [message, items] of Object.entries(bad)) {
    const v = run("validate_catalog.mjs", page(items));
    assert.equal(v.code, 1, `${message}: ${v.out}`);
    assert.match(v.out, new RegExp(message));
  }
  const cdn = run("validate_catalog.mjs", page(`[${item("a", 'svg: "<svg><path/></svg>"')}]`, { head: '<link rel="stylesheet" href="https://x.y/z.css">' }));
  assert.match(cdn.out, /external resource/);
});

test("the validator accepts legitimate text, and warns on a wrong count", () => {
  const items = `[{ name: "undefined", cat: "JS", desc: "NaN too", preview: "<pre>const categories = undefined; // NaN &lt;div&gt;</pre>" }]`;
  const v = run("validate_catalog.mjs", page(items, { title: "12 values" }));
  assert.equal(v.code, 0, v.out);
  assert.match(v.out, /says 12, the catalog has 1/);
});

test("candidates: same answer from the page and from the index", () => {
  const b = build([[card("Détournement d'objectif", { subtitle: "Goal Hijacking" }), card("Bar chart"), card("C++")]]);
  for (const file of [b.html, b.index]) {
    const r = run("check_candidates.mjs", file, "goal-hijacking", "Stacked bar chart", "grid", "C#", "BAR CHARTS", "Goal hijacking attack");
    const at = s => r.out.indexOf(s);
    assert.match(r.out, /1 PRESENT, 3 REVIEW, 2 ABSENT/, r.out);
    assert.equal(r.out.includes("\n        d"), file === b.html, "descriptions come with the page only");
    assert.ok(at("goal-hijacking") < at("REVIEW\n") && at("\nABSENT") < at("  grid"), r.out);
  }
});

test("candidates: articles and words used everywhere are not a match", () => {
  const b = build([[..."abcdefgh"].map(x => card(`Injection prompt ${x}${x}${x}`)).concat(card("Filtre dans les vecteurs"))]);
  const r = run("check_candidates.mjs", b.index, "Porte dans les règles", "Injection prompt zzz");
  assert.match(r.out, /0 REVIEW, 2 ABSENT/, r.out);
});

test("near duplicates and poor drawings are warnings, not errors", () => {
  const b = build([[
    card("Treemap"), card("Tree maps", { cat: "a" }),
    card("small", { svg: svg('<text x="20" y="20" font-size="6">x</text>') }),
    card("outside", { svg: svg('<text x="400" y="20">x</text>') }),
    card("no box", { svg: "<svg><path/></svg>" }),
  ]]);
  const v = run("validate_catalog.mjs", b.html);
  assert.equal(v.code, 0, v.out);
  for (const m of [/almost the same name as #1/, /"A" and "a" look the same/, /under 10px: #3/, /outside the frame: #4/, /without viewBox: #5/]) assert.match(v.out, m);
  assert.match(run("check_candidates.mjs", b.index, "tree-map").out, /1 REVIEW/);
});

test("rounds: nothing enters twice, the count is kept, short rounds need a reason", () => {
  const dir = path.join(tmp(), "b");
  const offer = path.join(tmp(), "new.json");
  const r = (cmd, ...args) => run("rounds.mjs", cmd, "--batches", dir, ...args);
  const add = (...cards) => { fs.writeFileSync(offer, JSON.stringify(cards)); return r("add", offer); };

  assert.equal(r("status").code, 1);
  assert.equal(r("start", "--rounds", "2", "--per-round", "2").code, 0);
  assert.equal(r("start").code, 1, "a run is never overwritten");

  assert.match(add(card("Treemap", { subtitle: "Mosaïque", aliases: ["Carte proportionnelle"] })).out, /1 of 2 added, 1 to find/);
  const again = add(card("Mosaïque"), card("Carte-proportionnelle"), card("mosaique"), card("Other", { aliases: ["Treemap"] }));
  assert.equal(again.code, 1);
  assert.equal(again.out.match(/ = Treemap/g).length, 4, again.out);

  const twice = add(card("Treemap"));
  assert.equal(twice.code, 0);
  assert.match(twice.out, /IGNORED, already added in this round/);
  assert.match(add(card("Tree map")).out, /SIMILAR/);
  assert.match(add(card("Tree map", { skip: "same thing" })).out, /SKIPPED/);
  assert.match(add(card("Open", { svg: svg("<g>") }), card("Src", { source: "javascript:x" })).out, /BROKEN[\s\S]*unbalanced[\s\S]*web address/);
  assert.match(r("status").out, /SET ASIDE[\s\S]*Tree map: same thing/);

  const full = add(card("Gantt"), card("Gantt"), card("Sankey"));
  assert.match(full.out, /Gantt = Gantt/);
  assert.match(full.out, /NOT NEEDED[\s\S]*Sankey[\s\S]*Round 1 of 2 closed: 2 added, 2 entries/);

  assert.equal(r("close").code, 2);
  assert.match(r("close", "--note", "nothing left").out, /All the rounds are done/);
  assert.equal(add(card("Late")).code, 1);
  r("more", "--rounds", "1", "--per-round", "4");
  assert.match(add(card("Late")).out, /Round 3 of 3: 1 of 4/);

  const html = path.join(dir, "..", "c.html");
  assert.match(run("build_catalog.mjs", "--batches", dir, "--topic", "T", "--out", html).out, /3 items, 0 rejected/);

  assert.equal(r("remove", "gantt").code, 2, "a removal needs a reason");
  assert.match(r("remove", "gantt", "--note", "same as Late").out, /round-01\.json: Gantt\. 2 entries left/);
  const status = r("status", "--names").out;
  assert.match(status, /round 1: 1 added \(Gantt removed: same as Late\)/);
  assert.match(status, /- Gantt: same as Late/);
  assert.match(run("build_catalog.mjs", "--batches", dir).out, /2 items, 0 rejected/, "the options are remembered");
});

test("rounds can start from a page written by hand", () => {
  const dir = path.join(tmp(), "b");
  const from = page('[{ name: "Bar", en: "Column", cat: "A", desc: "d", render() { return "<svg viewBox=\'0 0 320 200\'><path/></svg>"; } }]');
  assert.match(run("rounds.mjs", "start", "--batches", dir, "--from", from).out, /10 rounds of 5, starting from 1 entries/);
  assert.match(run("rounds.mjs", "status", "--batches", dir).out, /- Bar \(Column\): d/);
  const html = path.join(dir, "..", "c.html");
  run("build_catalog.mjs", "--batches", dir, "--topic", "T", "--out", html);
  assert.equal(run("validate_catalog.mjs", html).code, 0);
});

test("rounds: the notebook is created, printed by status, and never read as a batch", () => {
  const dir = path.join(tmp(), "b");
  const notes = path.join(dir, "_notes.md");
  const r = (cmd, ...args) => run("rounds.mjs", cmd, "--batches", dir, ...args);
  assert.match(r("start", "--rounds", "1", "--per-round", "1").out, /Notebook: .*_notes\.md/);
  assert.match(r("status").out, /NOTEBOOK[^\n]*nothing written yet/);

  fs.appendFileSync(notes, "- Sankey: seen on example.org, flows between stages\n");
  assert.match(r("status").out, /NOTEBOOK \([^\n]*_notes\.md\):\n[\s\S]*- Sankey: seen on example\.org/);
  const short = r("status", "--names").out;
  assert.match(short, /NOTEBOOK[^\n]*not shown with --names/);
  assert.doesNotMatch(short, /example\.org/);

  const offer = path.join(tmp(), "new.json");
  fs.writeFileSync(offer, JSON.stringify([card("Sankey")]));
  assert.match(r("add", offer).out, /All the rounds are done/);
  r("more", "--rounds", "1");
  assert.match(fs.readFileSync(notes, "utf8"), /- Sankey: seen/, "more keeps what was written");
  const html = path.join(dir, "..", "c.html");
  assert.match(run("build_catalog.mjs", "--batches", dir, "--topic", "T", "--out", html).out, /1 items, 0 rejected/);

  fs.rmSync(notes);
  assert.match(r("status").out, /NOTEBOOK[^\n]*nothing written yet/, "a run begun before the notebook existed");
});

test("manifests: one version everywhere, and a square icon of a size the directories accept", () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const json = f => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
  const claude = json(".claude-plugin/plugin.json"), market = json(".claude-plugin/marketplace.json"), agy = json("plugin.json");
  assert.equal(agy.version, claude.version);
  assert.equal(market.plugins[0].version, claude.version);
  assert.equal(agy.name, claude.name);
  const png = fs.readFileSync(path.join(root, agy.logo));
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  assert.equal(w, h);
  assert.ok(w >= 512 && w <= 2048 && png.length < 2 * 1024 * 1024, `${w} px, ${png.length} bytes`);
});

test("reference edition: only instructions and pictures, nothing a directory would refuse as a program", () => {
  const root = fileURLToPath(new URL("../reference-edition/", import.meta.url));
  const files = fs.readdirSync(root, { recursive: true }).map(String).filter(f => fs.statSync(path.join(root, f)).isFile()).map(f => f.replace(/\\/g, "/"));
  const images = /\.(png|jpe?g|gif|webp|ico)$/i;
  let textBytes = 0;
  for (const f of files) {
    const data = fs.readFileSync(path.join(root, f));
    assert.ok(/\.(md|txt|json|ya?ml)$/i.test(f) || images.test(f) || f === "LICENSE", `${f}: a file type the directory does not take`);
    assert.ok(data.length <= 256 * 1024, `${f}: over 256 KiB`);
    if (images.test(f)) continue;
    textBytes += data.length;
    const text = data.toString("utf8");
    assert.ok(!text.includes("\0") && !text.includes("\uFFFD"), `${f}: not plain UTF-8 text`);
    assert.ok(!text.startsWith("#!"), `${f}: starts like a script`);
    assert.ok(!text.includes("@"), `${f}: holds an @`);
    // No command of a shell or an interpreter, and no picture named in code.
    const code = [...text.matchAll(/```[\s\S]*?```|`[^`\n]*`/g)].map(m => m[0]).join("\n");
    assert.ok(!/\b(node|npx|npm|python3?|bash|sh|curl|wget|pip|uvx)\s+\S/.test(code), `${f}: names a command`);
    assert.ok(!images.test(code.replace(/\s/g, " ").split(" ").filter(w => images.test(w)).join(" ")), `${f}: names a picture inside code`);
  }
  assert.ok(textBytes <= 500 * 1024, `${textBytes} bytes of text`);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, ".claude-plugin/plugin.json"), "utf8"));
  const full = JSON.parse(fs.readFileSync(path.join(root, "../.claude-plugin/plugin.json"), "utf8"));
  assert.equal(manifest.version, full.version);
  assert.equal(manifest.name, full.name);
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8").replace(/```[\s\S]*?```/g, "");
  assert.ok(readme.split(/\s+/).length >= 40);
  // Every picture and reference the instructions point to is there.
  for (const md of files.filter(f => f.endsWith(".md"))) {
    const text = fs.readFileSync(path.join(root, md), "utf8");
    for (const [, target] of text.matchAll(/\]\((?!https?:)([^)#]+)\)/g)) assert.ok(fs.existsSync(path.join(root, path.dirname(md), target)), `${md} points to ${target}`);
  }
});
