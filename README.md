# catalog-builder

**A Claude skill that turns "all the types of X" into one offline HTML page: a drawing and a sentence per item, with search and category filters.**

![A catalog of chart types: a grid of cards, each with a drawing, under category filters and a search box](assets/catalog.png)

*Made by the skill from one request: "make me a visual gallery of the main types of charts, like 24 of them". The page is in [`examples/`](examples/chart_types.html): download it and open it.*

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

You get an HTML file that opens with a double click, and a numbered text index.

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
```

`build_catalog_workflow.py` is a parallel version for Antigravity's `run_workflow`. This version has only been tested with simulated agents.

Tests: `node --test`

## License

MIT
