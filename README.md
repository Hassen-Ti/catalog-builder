# catalog-builder

**English** | [Français](README.fr.md)

**A Claude skill that turns "all the types of X" into one offline HTML page: a drawing and a sentence per item, with search and category filters.**

![A catalog of 151 prompt injection techniques: filters, a search box, and six cards, each with a drawing, a mitigation and a link to its source](assets/catalog-en.png)

*Made with this skill: more than 150 prompt injection techniques, no name twice. The six cards shown are translated from French.*

Works on any topic: charts, UI components, design patterns, algorithms, cloud architectures, knots...

## Install

In Claude Code:

```
/plugin marketplace add Hassen-Ti/catalog-builder
/plugin install catalog-builder@catalog-builder
```

In Antigravity, one command in a terminal:

```
npx skills add Hassen-Ti/catalog-builder -g -a antigravity
```

Then start your sentence with `/catalog-builder`. The same command installs it for other tools that read skills: replace `antigravity` with the name of yours.

If you have Antigravity's `agy` command line, `agy plugin install https://github.com/Hassen-Ti/catalog-builder` is the documented way to install the repository as a plugin. It has not been tested yet.

By hand, copy the folder `skills/catalog-builder` into the skills folder of your tool (Antigravity: `~/.gemini/config/skills/`).

The scripts need Node 18 or later, and no package. The `npx skills` installer needs Node 22.

**Best results so far with Antigravity**, in the author's own use; this is not a benchmark.

## Use

One sentence: a topic, a number of laps, a number of adds per lap.

```
/catalog-builder:catalog-builder run a search of {topic} with [10] laps, for each lap [5] adds. Each add is distinct, no duplicates are allowed.
```

For example:

```
/catalog-builder:catalog-builder run a search of prompt injection techniques with 10 laps, for each lap 5 adds. Each add is distinct, no duplicates are allowed.
```

You get an HTML file that opens with a double click, and a numbered text index. Run the same sentence again and it goes on from the catalog already there. Any wording or language works; without numbers of its own, a request for laps means 10 laps of 5.

You can also ask `What is missing from my_catalog.html?` or `Add the 10 most important ones`.

## Verify, when you want

```
/catalog-builder:catalog-builder verify the additions
```

It looks up every added entry on a real page, corrects what is wrong, and writes a verdict for each one in a file: confirmed, corrected, not confirmed, wrong or duplicate. It asks before removing anything.

## What a lap does

Each lap reads what is already in, looks for new items from a new angle (with or without web search, as you like), compares, draws, adds, and builds the page.

- **A script counts the laps and refuses a known name**, including its aliases in other languages. When a name only looks like an entry, it asks for the difference before letting it in.
- **What was set aside is remembered**, so it does not come back in a later lap.
- **A lap may end short**, with the reason, rather than be filled with variants.
- **The state is on disk**: an interrupted run resumes, and `5 more laps` goes on after the end.
- **A research notebook**: what the search finds is written to a file as it goes, so a long session that gets summarised does not lose its candidates.
- **After the last lap**, the whole list is read once more for one thing under two names.

The script guarantees names. Comparing meanings remains a judgment, made by reading.

## What is checked

Claude chooses the items and draws them. Scripts check what must be exact:

- the same name twice, whatever the case, accents or dashes;
- drawings that are empty, broken, or share an id with another card;
- anything that would need the network;
- whether a proposed item is already in the catalog.

They do not check that a description is true, and they compare names, not meanings. Ask for the verification, and read a technical catalog, before you rely on it.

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

## The edition without scripts

[reference-edition](reference-edition/) is the same skill with no program in it: the rules are written in pseudo-code, with two pictures of the result. It is the edition submitted to the Claude plugin directory, which takes scripts only from verified organizations. Both editions write the same files, so a catalog started with one can go on with the other. With scripts, the checks are run by programs; without, the assistant applies the rules itself.

## Data

The plugin sends no data to anyone. Its scripts only read and write files in the folder you work in, they use no network, and the page they build opens offline. There is no account, no tracking and no server.

When you ask for a web search, it is your assistant that searches, with its own tools and under its own settings.

## License

MIT
