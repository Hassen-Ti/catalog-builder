# catalog-builder, reference edition

**A Claude skill that turns "all the types of X" into one offline HTML page: a drawing and a sentence per item, with search and category filters.**

Works on any topic: charts, UI components, design patterns, algorithms, cloud architectures, knots...

This is the edition for the Claude plugin directory. It holds instructions, rules written in pseudo-code and two pictures of the result, and no program. Claude applies the rules itself, or writes its own small helper from them when it can run code.

## Use

One sentence: a topic, a number of laps, a number of adds per lap.

```
/catalog-builder:catalog-builder run a search of {topic} with [10] laps, for each lap [5] adds. Each add is distinct, no duplicates are allowed.
```

You get an HTML file that opens with a double click, and a numbered text index. Run the same sentence again and it goes on from the catalog already there. Any wording or language works; without numbers of its own, a request for laps means 10 laps of 5.

You can also ask `What is missing from my_catalog.html?`, `Add the 10 most important ones` or `verify the additions`.

## What a lap does

Each lap reads what is already in, looks for new items from a new angle (with or without web search, as you like), compares, draws, adds, and builds the page.

- **A known name is refused**, including its aliases in other languages. When a name only looks like an entry, the difference has to be written before it is let in.
- **What was set aside is remembered**, so it does not come back in a later lap.
- **A lap may end short**, with the reason, rather than be filled with variants.
- **The state is on disk**: an interrupted run resumes, and `5 more laps` goes on after the end.
- **A research notebook**: what the search finds is written to a file as it goes, so a long session that gets summarised does not lose its candidates.

## What this edition does not do

In the edition with scripts, programs count the laps and refuse duplicates. Here Claude follows written rules, so the result depends on how closely it follows them: check a long catalog before you rely on it. Nothing checks that a description is true; ask for the verification.

The edition with scripts is in the same repository, one folder up: https://github.com/Hassen-Ti/catalog-builder. Both write the same files, so a catalog started with one can go on with the other.

## Data

The plugin sends no data to anyone. It holds no program, no server address and no tracking, and the page it has Claude build opens offline. Everything is written in the folder you work in.

When you ask for a web search, it is your assistant that searches, with its own tools and under its own settings.

## License

MIT
