# The page

One HTML file, with its style and its script inside it, that opens with a double click
and never calls the network. You write it yourself from this description; the two
pictures show what it must look like.

![A finished catalog: title, subtitle, category filters, search box and a grid of cards](page.png)

![One card: number, category, name, subtitle, drawing, description and source](card.png)

## What the page shows

```text
PAGE
    header, at most 1280 px wide, centred
        heading:   the title, with the number of items
        subtitle:  one line in grey that says what the catalog is
        controls, on one line that wraps:
            filters:  one pill button per category, "All" first,
                      each with its count in round brackets: All (151), Basics (12)
            search:   a text box, about 240 px wide, with a placeholder
    main, at most 1280 px wide, centred
        grid of cards:  as many columns of at least 320 px as fit, 20 px apart
        a message, hidden unless no card matches: "No item matches your search."

CARD
    top line:    the number of the item, on two digits at least (07, 103),
                 in a small blue label on the left;
                 the category, in small grey capitals, on the right
    name:        in bold
    subtitle:    in small grey, when there is one
    drawing:     in a frame with a very light background and a thin border,
                 at least 150 px high, the svg as wide as the frame
    description: in small grey; when the entry has a source, the description ends
                 with a link whose text is the site's name (example.org)
```

Labels are in the language of the catalog: "All", "Search...", "No item matches your
search." in English; "Tous", "Rechercher...", "Aucun élément ne correspond à votre
recherche." in French.

## Colours and sizes

| What | Value |
|---|---|
| page background | `#f8fafc` |
| card background | `#ffffff` |
| text | `#0f172a` |
| grey text | `#64748b` |
| borders | `#e2e8f0` |
| accent (active filter, number, links) | `#2563eb` |
| background of the number label | `#eff6ff` |
| background and border of the drawing frame | `#fcfdff` and `#f1f5f9` |
| font | the system's sans-serif |
| heading | about 30 px, bold, tight letter spacing |
| card | border radius 14 px, padding about 16 px, a faint shadow that grows on hover |
| filter button | pill shape, 1 px border; the active one is filled with the accent, white text |
| search box | border radius 8 px; the accent as border colour when focused |
| number label | about 12 px, bold, border radius 6 px |
| category | about 11.5 px, semi-bold, capitals, a little letter spacing |
| name | about 17 px, bold |
| subtitle of a card | about 13 px |
| description | about 13 px |
| drawing frame | border radius 10 px, padding 8 px |
| link to the source | the accent; its text is the site's name without www |

## How the page behaves

```text
DATA
    in the script of the page, the data comes first, on its own:
        const ITEMS = [ ...the items, as written by rule 6... ];
    the next statement begins a new line with:  const ALL_LABEL =
    everything that touches the page comes after that line
    inside the data, write every "<" as \u003c, so that no text of an item
        can close the script

FILTERS
    the categories are "All", then each category in the order it first appears
    a click on a filter makes it the active one, and draws the filters and the grid again

SEARCH
    at each key typed, draw the grid again

GRID
    keep the items whose category is the active one (or all of them for "All")
        and whose name, subtitle, category, description or one alias contains
        the text typed, ignoring case and accents
    the number shown on a card is the place of the item in the whole list,
        not its place among those kept: numbers do not change when filtering
    name, subtitle, category and description are plain text: escape & < > "
        before putting them in the page; only the visual is markup
    show the message when no item is kept, hide it otherwise
```

The names matter: the data is a list called `ITEMS`, each item has `name`, `subtitle`,
`cat`, `desc`, one of `svg` or `preview`, and optionally `aliases` and `source`. The
edition with scripts reads the same page.

## When you add to a page

Build the whole page again from the batches, as rule 6 says. If you have no batches
folder, append the new items at the end of `ITEMS`, so that existing numbers do not
move, and update the count in the title, the heading and the subtitle.
