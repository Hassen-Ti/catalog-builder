# The rules

Seven rules, in pseudo-code. They say exactly when two names are one, when an entry is
sound, how the laps are counted and how the page is built. Apply them as written: a rule
followed loosely lets the same thing in twice.

Contents: 1. the key of a name; 2. the words of a name; 3. same, near or new; 4. a sound
entry; 5. the ledger of laps; 6. build the page and the index; 7. the final check.

## 1. The key of a name

Two names with the same key are the same name.

```text
KEY(name):
    put in lower case
    remove the accents (decompose the letters, drop the combining marks)
    replace each run of spaces, dashes of any kind (hyphen, en dash, em dash...),
        underscores, slashes and apostrophes (straight or curly) by one space
    trim the ends
    if nothing is left, the key is the name itself, trimmed
```

Case, accents, spaces and dashes do not count: "Tree-map", "tree map" and "TREE MAP" have
one key. Other symbols count: "C", "C++" and "C#" have three keys, "A" and "A*" two.

## 2. The words of a name

```text
WORDS(name):
    put in lower case, remove the accents
    take each run of letters and digits, with the + # or * that follow it
    if there are two words or more, drop the small ones:
        the and for with from into via of to in on or an a
        par pour dans des les une aux avec sur sans de du la le un en et ou au l d
    for each word longer than 3 letters, drop a final s or x

LOOSE(name):
    the WORDS of the name, joined with nothing between them
    if there is no word, KEY(name)
```

"Tree map" and "Treemaps" have one loose key: they are probably one thing.

## 3. Same, near or new

An entry has a name, a subtitle and a list of aliases. To compare a candidate with the
entries already in:

```text
NAMES(e)  = KEY of the name and of each alias
SUBS(e)   = KEY of the subtitle, and of each part of it cut at " / " or ", "
LOOSES(e) = LOOSE of the name, of the subtitle and of each alias

An empty subtitle, and a missing alias, give no key and no word:
    nothing is the same as nothing, and "every word of" an empty subtitle is never true.
Cut the subtitle into its parts before taking their keys.

A word is TELLING when it has 3 letters or more and at most
    max(3, 5 % of the number of entries) entries use it in their name or subtitle.
    Count the entries already in, the candidate apart.
    A word the whole catalog uses says nothing.

COMPARE(candidate, entries):
    SAME = the entries k for which one of these is true
        NAMES(candidate) and NAMES(k) share a key
        NAMES(candidate) and SUBS(k) share a key
        SUBS(candidate) and NAMES(k) share a key
    NEAR = the other entries k for which one of these is true
        LOOSES(candidate) and LOOSES(k) share a key
        SUBS(candidate) and SUBS(k) share a key
        every word of the candidate's name is a word of k's name or subtitle
        every word of k's name is a word of the candidate's name
        every word of k's subtitle is a word of the candidate's name
        the two names share 2 telling words or more
        the candidate's name shares 2 telling words or more with k's subtitle
        the candidate's key has more than 3 characters and is found
            inside a key of k (name, alias or subtitle)
    if SAME is not empty:  the candidate is the SAME as those entries
    else if NEAR is not empty:  the candidate is NEAR those entries
    else:  the candidate is NEW
```

What to do with the answer:

- **Same**: do not add it. It is one of the names of an entry.
- **Near**: read the candidate and the entries shown, with their descriptions, and decide.
  One thing under two names: set it aside. Two things: add it, and write the difference.
- **New**: no similar name. Names were compared, not meanings: a synonym or a
  translation that shares no word is still caught only by reading.

A name in `setAside` (rule 5) was already examined: do not offer it again unless you can
say what has changed since.

Compare the names before you draw anything: a name refused at that point costs nothing.
Compare a new batch entry by entry, and make each accepted entry known before comparing
the next, so that two candidates of the same batch cannot both enter under one name.

## 4. A sound entry

```text
CHECK(entry):
    trim name, subtitle, cat and desc
    problems = empty list
    if name is empty:  add "missing name"
    if cat is empty:   add "missing cat"
    if desc is empty:  add "missing desc"
    if aliases is given and is not a list:  add "aliases is not a list"
    if source is given and is not one web address (http or https, no space):
        add "source is not a web address"
    visual = svg if given, else preview
    add each of VISUAL_PROBLEMS(visual)
    if svg is given and does not start with an svg tag:
        add "svg does not start with an svg tag"
    the entry is sound when problems is empty

VISUAL_PROBLEMS(markup):
    if it is empty:  "empty visual", and stop
    if it starts with an svg tag and holds none of
        path rect circle ellipse line polyline polygon text image use foreignObject:
        "nothing is drawn in the svg"
    if the word undefined or NaN stands inside a tag:
        "contains undefined or NaN"      (a computed value that failed)
    walk the tags in order, keeping a stack of the open ones:
        skip comments, void tags (br, hr, img, input, link, meta...) and self-closed tags
        an opening tag goes on the stack
        a closing tag must match the top of the stack; p, li, td, th, tr, tbody,
            thead, tfoot, dt, dd and option may be left open and are dropped first
        a closing tag that does not match, or a tag still open at the end:
            "unbalanced tag", with its name
    if it holds a script tag:  "contains a script"
    for each thing that would need the network, "external resource":
        a script with a src
        a link with an href that is not a data address
        a src, srcset or poster that starts with http, https or two slashes
        an image or a use whose href starts with http, https or two slashes
        a url( ) that starts with http, https or two slashes
        a CSS import
```

Defects that hurt reading without breaking the card are warnings:

```text
DRAWING_WARNINGS(markup), for an svg:
    no viewBox:  "svg without viewBox"
    a font size that, multiplied by 320 and divided by the width of the viewBox,
        is under 10:  "text under 10px"
    when nothing is transformed, a text whose x or y is outside the viewBox:
        "text placed outside the frame"
    a style block inside the visual:  "applies to every card, prefer attributes"
```

The drawing rules ask for text at 11 px; the warning starts under 10.

## 5. The ledger of laps

The ledger is the file `_rounds.json` in the batches folder. A lap is a round.

```json
{
  "rounds": 10,
  "perRound": 5,
  "closed": [
    { "round": 1, "added": 5 },
    { "round": 2, "added": 3, "note": "why it was short" }
  ],
  "added": 2,
  "setAside": {
    "key of the name": { "name": "The name", "why": "same as ..." }
  }
}
```

`closed` lists the rounds that are over, `added` counts the entries of the round that is
open, `setAside` remembers every name examined and not kept. The entries a round adds go
to the batch file `round-NN.json` (`round-01.json`, `round-02.json`...). Every JSON file
of the folder whose name does not start with an underscore is a batch, read in
alphabetical order.

```text
START(rounds, perRound):                     both are whole numbers from 1 to 99
    if the ledger exists:  stop, a run is there: go on with it, or use MORE
    create the folder
    to go on from a page that has no batches: copy its entries, in order,
        with their fields and visuals, into the batch file 00-existing.json
    write the ledger: rounds, perRound, closed empty, added 0, setAside empty
    if the notebook does not exist, create it with the headings shown below
    round 1 is open

THE OPEN ROUND = number of closed rounds + 1
THE RUN IS FINISHED when that number is greater than rounds

STATUS:
    say which round is open and how many entries it has, or that all are done
    list the closed rounds, with their notes
    list every entry already in, by category:
        name, subtitle and aliases, description
    list the names set aside, each with its reason
    print the notebook

ADD(offered entries), in order, for each entry e:
    if the run is finished:  stop, use MORE
    if e is marked to skip:
        setAside[KEY(e.name)] = the name and the reason;  next entry
    if the open round already holds that name:  ignore it;  next entry
    if CHECK(e) finds problems:  BROKEN, say them, do not add;  next entry
    compare e with every entry of every batch (rule 3)
    if SAME:
        setAside[KEY(e.name)] = the name, "same as" and the entry found
        REFUSED;  next entry
    if NEAR and e gives no difference in its field distinct:
        SIMILAR: show up to 5 of the near entries with their descriptions,
        do not add; decide, then offer it again to skip or with distinct
        next entry
    if added is already perRound:  the round is full; e is recorded nowhere,
        offer it again once the next round is open
    otherwise:
        remove KEY(e.name) from setAside if it was there
        append e to the batch file of the open round
        make e known to the comparison
        added = added + 1
    after the last entry:
        if added has reached perRound:  CLOSE the round, without a note
        save the ledger

CLOSE(note):
    a round that is not full needs a note that says why
    append to closed: the round, added, and the note if there is one
    added = 0
    save the ledger

REMOVE(name, note):                          the note is required
    find the batch file that holds an entry with KEY(name), take the entry out
    setAside[its key] = the name and the note
    if it came from the open round:  added = added - 1
    if it came from a closed round:  that round's added - 1, and add to its note
        the name removed and why
    save the ledger; the round is not refilled

MORE(rounds, perRound):
    rounds = rounds + the number asked;  perRound = the new number, if one is given
    save the ledger
```

An entry offered to a round may carry three fields more than a batch entry:

```json
{
  "aliases": ["other name", "nom en français"],
  "source": "https://example.org/the-page-you-read",
  "distinct": "how it differs from the near entry"
}
```

and, to set one aside without adding it, `"skip": "same as ..."` with its name.

Write the entries you offer in a file outside the batches folder, or under a name that
starts with an underscore: any other JSON file of that folder is read as a batch. To
correct an entry already added, edit it in its batch file and build again.

The notebook is the file `_notes.md` in the batches folder. Create it with these headings:

```markdown
# Notebook

What the search found and the catalog does not hold yet: it would be lost with your context.
One line per candidate, completed as pages add to it, and taken out once it is added or set
aside. The pages stay listed, so that none is opened twice.

## The request, in the user's words, and what the catalog is for

## Categories

## Angles used, angles planned

## Candidates found, not yet added

## Looked at and left out, with the reason

## Pages read, pages that did not open
```

## 6. Build the page and the index

```text
BUILD:
    items = empty list;  seen = empty;  rejected = empty list
    for each batch file, in alphabetical order, and each entry in it, in order:
        if CHECK(entry) finds problems:  reject it, with the file, its place and why
        if KEY(entry.name) is in seen:  reject it, "duplicate of" the first one
        otherwise:
            remember its key in seen
            number = number of items + 1
            in its visual, put "i" + number + "-" before every id, and before every
                reference to that id (url(#...), href="#...", aria-labelledby...),
                so that two cards never share an id
            keep name, subtitle, cat, desc, the visual, and aliases and source
                when they are given
            append it to items
    if items is empty:  stop, nothing is written
    write the page as the page reference describes, with items as its data
        and the number of items wherever the title, the heading or the subtitle
        gives a count
    write the index
    save the title, the language and the two file names in _build.json
    say how many items are in and list every rejected entry

INDEX, one line per item, numbered from 1 in the order of the page,
    the number padded with zeros to the width of the largest (at least 2 digits):
        NN. Name (Subtitle) — [Category]
    the part in round brackets is left out when there is no subtitle
```

The file `_build.json` keeps what the next build needs, with file names relative to the
batches folder:

```json
{
  "topic": "Chart types",
  "out": "../chart_types.html",
  "index": "../chart_types.txt",
  "lang": "en",
  "title": "{count} chart types",
  "subtitle": "The line under the heading, which says what the catalog is."
}
```

Write it at the first build. `topic` is the topic in the user's words; `{count}` in the
title or the subtitle stands for the number of items.

Numbers never move: new entries go after the old ones, since `round-NN.json` sorts after
the category batches.

## 7. The final check

Run it on the finished page, not on the batches: it is the page the user opens.

```text
FINAL CHECK(page):
    read the items of the page, in order
    "the page" below is the HTML outside the script, plus the visual of each item
        as read from the data (a plain search of the file would miss the visuals,
        whose "<" are written \u003c)
    ERRORS
        the catalog is empty
        an item without name, cat or desc
        two items with the same KEY of name
        an item without a visual, or with one of the VISUAL_PROBLEMS of rule 4
        an id used twice in the page
        a reference to an id that does not exist (url(#...), use href="#...")
        anything in the page that needs the network (same list as in rule 4)
        a placeholder left unfilled (a word between double curly brackets)
    WARNINGS
        two names with the same LOOSE key:  "almost the same name"
        an item that is the SAME (rule 3) as an earlier one by subtitle or alias
        two items with the same subtitle
        the DRAWING_WARNINGS of rule 4, with the numbers of the items
        two categories with the same KEY
        a number in the title or the heading that is not the number of items
    report:  the number of items, the number per category, the errors, the warnings
    the page is valid when there is no error
```

Fix every error in the batch it comes from, and build again. A warning needs a look, not
always a fix.
