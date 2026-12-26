---
name: catalog-builder
description: >-
  Builds, extends, audits and validates visual catalogs: one offline HTML page
  with a card, a drawing and a one-line description per item, plus search and
  category filters, on any topic (chart types, UI components, design patterns,
  algorithms, cloud architectures, knots, molecules...). Use it whenever the
  user wants a catalog, gallery, visual encyclopedia, illustrated list or cheat
  sheet of many items, asks for "all the types of X" as a page to browse, asks
  what is missing from an existing catalog, or wants to add items to one, even
  if they never say "catalog". Also in French: "catalogue de N...", "galerie",
  "encyclopédie visuelle", "qu'est-ce qui manque ?". Not for a product shop, a
  data dashboard or a plain text list.
---

# Catalog Builder

The result is one HTML file that opens with a double click, without network, and
a numbered text index of its entries. Scripts do what must be exact (duplicates,
broken drawings, counts); you do what needs judgment (what belongs, how to draw it).

`<skill>` below is the folder of this file. The scripts need Node 18 or later and
no package.

| Script | Use |
|---|---|
| `scripts/build_catalog.mjs` | merge JSON batches into the HTML page and the index |
| `scripts/validate_catalog.mjs` | check a catalog, write its index |
| `scripts/check_candidates.mjs` | say which names are already in a catalog |

Write the catalog in the user's language. If they gave no size, choose one that
suits the topic, say it, and start: a catalog is easy to extend afterwards.

## Create a catalog

1. **Plan the categories.** 3 to 12 that do not overlap, with a number of items for
   each. Categories settled first are what keeps batches from repeating each other.
2. **Write the batches**, one JSON file per category in a `<topic>_batches/` folder,
   named so that they sort in the order you want (`01-basics.json`, `02-...`):

   ```json
   [{
     "name": "Bar chart",
     "subtitle": "Column chart",
     "cat": "Comparison",
     "desc": "Compares values between categories; start the axis at zero.",
     "svg": "<svg viewBox=\"0 0 320 200\" xmlns=\"http://www.w3.org/2000/svg\">...</svg>"
   }]
   ```

   `name`, `subtitle`, `cat` and `desc` are plain text. `subtitle` is a real alias, the
   English name or the formula; leave it empty rather than write a loose synonym. Keep
   `desc` under about 150 characters and fit it to the purpose of the page (a page that
   helps choose says when to pick the item and when not to). For things better shown than drawn (code, HTML), give `preview`, an
   HTML fragment, in place of `svg`; escape code as `&lt;div&gt;` inside `<pre>`.
   A script that computes the drawings and writes these files is often easier than SVG
   typed inside JSON, above all for charts and geometry. Keep it next to the batches.
3. **Build and validate:**

   ```bash
   node "<skill>/scripts/build_catalog.mjs" --batches <topic>_batches --topic "Chart types" --title "{count} chart types" --lang en --out chart_types.html --index chart_types.txt
   node "<skill>/scripts/validate_catalog.mjs" chart_types.html
   ```

   `--subtitle` sets the line under the title. The build lists every entry it rejected and why. Fix those in the batches and build
   again; do not leave them out silently, the user would get fewer items than announced.
4. **Look at the page** in a browser, at least one screen per category. Without one,
   render the drawings to an image with what is installed (PyMuPDF, CairoSVG,
   Inkscape...) and look at that; with neither, tell the user it was not looked at. Scripts cannot see a label that overflows or a drawing that shows the
   wrong thing.

Keep the batches folder and the script that wrote it, if any: they are the source, the
HTML is rebuilt from them.

**Above about 40 items**, if you have subagents, give each one or two categories. Tell
it the full category plan (so it knows what belongs to the others), its file to write,
the JSON format above and the drawing rules below. Duplicates between batches are
rejected by the build; ask for replacements where the count falls short.

On a host with a `run_workflow` tool (Antigravity), `scripts/build_catalog_workflow.py`
does the whole run in parallel; its header lists the arguments.

## Extend or audit an existing catalog

Keep a copy of the page before you change it. Then run
`validate_catalog.mjs <catalog.html> --write-index <index.txt>` and read the index,
which is short, rather than the page.

1. List what could be missing, by category. An item counts only if it exists under a
   recognised name and differs from its neighbours by more than a cosmetic variant. For
   a technical or recent topic, find a source for each one you add.
2. Check the names, because nobody reliably remembers a list of a hundred entries:

   ```bash
   node "<skill>/scripts/check_candidates.mjs" chart_types.html "Radar chart" "Sankey diagram"
   ```

   `PRESENT`: drop it. `REVIEW`: it shares words with an entry; compare and decide.
   `ABSENT`: no similar name, which is not yet "missing": the script compares words, not
   meanings. Look in the index for the entry closest in meaning, read its description in
   the page, and drop the candidate if that entry already covers it.
3. If the user only asked what is missing, give the list by category and stop there. If
   they asked to add, add, then mention in your reply the other gaps you found.
4. To add: with a batches folder, add a new batch file and build again. Without one,
   the page holds its data in an `ITEMS` array: append entries at the end, so that
   existing numbers do not move, in the style of the others
   (`render() { return svgWrap("..."); }`, `svg` or `preview`), and update the number in
   `<title>`, `<h1>` and the subtitle. The style of the page wins over the drawing rules
   below when they differ.
5. Validate again, with `--write-index`.

If the user wants a different look, or a page written by hand, start from
`resources/template.html` and keep the `ITEMS` array, which the scripts read.

## Drawing rules

- Draw what sets the item apart from its neighbours. With the names hidden, two cards
  of a category should still look different.
- `viewBox="0 0 320 200"`, content between 12 and 308 across and 12 and 188 down, text
  at 11px or more. Drawings are shown a little smaller than that, so small text is lost.
- Colors: `#2563eb` `#14b8a6` `#f59e0b` `#f43f5e` `#8b5cf6` `#0ea5e9`, greys `#64748b`
  `#cbd5e1` `#e2e8f0`, on a near-white background. White text is unreadable on the amber
  and the teal: use dark text there.
- No image, font, script or stylesheet from the network: the page must work offline.
- Style with attributes, not `<style>`, which would apply to every card.
- Ids (`<marker>`, gradients, `<clipPath>`) must be unique in the page. The build
  prefixes them; in a page edited by hand, include the item in the id (`arrow-sankey`).

## Before you say it is done

The validator must end with 0 errors. It fails on duplicate names or ids, missing
fields, broken or empty visuals, references to an id that does not exist, network
resources and unfilled placeholders. Warnings (almost the same name, same subtitle, text
too small or outside the frame, a number in the title that is not the count) need a
look, not always a fix.

Then give the user the file, the number of items per category as printed by the
validator, and anything you left out or are unsure exists. The checks prove that the
page is sound, not that each description is true: say so if the topic is technical.
Do not call a catalog complete.
