# Catalog Builder

Turn "all the types of X" into one offline HTML page: a drawing and a one-line description per item, with search and category filters. It works on any topic, such as chart types, design patterns, algorithms or knots.

![A finished catalog with category filters, a search box and a grid of cards](skills/catalog-builder/references/page.png)

## Use it

Install it in Claude Code:

```
/plugin install catalog-builder --marketplace Hassen-Ti/catalog-builder
```

Then ask Claude for a topic, a number of search laps and a number of adds per lap:

```
Run a search of prompt injection techniques with 10 laps, for each lap 5 adds. Each add is distinct, no duplicates are allowed.
```

Claude looks for new items at each lap, compares them with those already in, draws them, and builds the page. You get an HTML file that opens with a double click and a numbered text index. Ask again to go on from the same catalog, ask what is missing from it, or ask to verify the additions. The descriptions are not verified until you ask.

## Data

The plugin sends no data to anyone. It contains instructions and pictures, and no program. Claude writes the catalog files in the folder you work in and, when it can run code, may write a small helper there to apply the plugin's rules. If you ask for a web search, Claude searches with its own tools.
