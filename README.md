# catalog-builder

**English** | [Français](README.fr.md)

**A Claude skill that turns "all the types of X" into one offline HTML page: a drawing and a sentence per item, with search and category filters.**

![A catalog of 151 prompt injection techniques: filters, a search box, and six cards, each with a drawing, a mitigation and a link to its source](assets/catalog-en.png)

*A real run: a catalog of 102 prompt injection techniques went to 151 in 10 search rounds. These are the first cards added, translated from French. Most of the new descriptions were written from search summaries, so check the source before you rely on one.*

Works on any topic: charts, UI components, design patterns, algorithms, cloud architectures, knots...

## Install

In Claude Code:

```
/plugin marketplace add Hassen-Ti/catalog-builder
/plugin install catalog-builder@catalog-builder
```

For another tool that reads skills, copy the folder `skills/catalog-builder` into its skills folder. The scripts need Node 18 or later, and no package.

## Use

Ask in any language:

| You want to | Write |
|---|---|
| create | `A visual catalog of 40 CSS layouts` |
| know what is missing | `What is missing from css_layouts.html?` |
| extend | `Add the 10 most important ones` |
| search in rounds | `Do 10 rounds of 5 on css_layouts.html, no duplicates` |

You get an HTML file that opens with a double click, and a numbered text index.

## Search in rounds

Ask for 10 rounds of 5 and it goes 10 times through the same loop: read what is already in, search from a new angle, compare, draw, add, build the page.

- **A script counts the rounds and refuses a known name**, including its aliases in other languages. When a name only looks like an entry, it asks for the difference before letting it in.
- **What was set aside is remembered**, so it does not come back in a later round.
- **A round may end short**, with the reason, rather than be filled with variants.
- **The state is on disk**: an interrupted run resumes, and `5 more rounds` goes on after the end.
- **After the last round**, the whole list is read once more for one thing under two names.

Measured on the run shown above, 10 rounds of 5: 50 added, 1 removed by the last reading, a source on each new card, 13 minutes, about 185,000 tokens. Every true near-duplicate was found by reading, not by the script: the script guarantees names, the comparison of meanings remains a judgment.

## What is checked

Claude chooses the items and draws them. Scripts check what must be exact:

- the same name twice, whatever the case, accents or dashes;
- drawings that are empty, broken, or share an id with another card;
- anything that would need the network;
- whether a proposed item is already in the catalog.

They do not check that a description is true, and they compare names, not meanings. Read a technical catalog before you rely on it.

The validator runs the script of the page it checks. Use it on your own catalogs, not on a page you do not trust.

## The scripts alone

```
node skills/catalog-builder/scripts/build_catalog.mjs --batches batches/ --topic "CSS layouts" --out css.html --index css.txt
node skills/catalog-builder/scripts/validate_catalog.mjs css.html
node skills/catalog-builder/scripts/check_candidates.mjs css.txt "Holy grail" "Masonry"
node skills/catalog-builder/scripts/rounds.mjs start --batches batches/ --rounds 10 --per-round 5
```

`build_catalog_workflow.py` is a parallel version for Antigravity's `run_workflow`. This version has only been tested with simulated agents.

Tests: `node --test`

## License

MIT
