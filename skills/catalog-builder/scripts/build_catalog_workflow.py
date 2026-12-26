"""
Dynamic Antigravity workflow (run via `run_workflow`) that builds a standalone,
validated, multi-domain HTML visual catalog on ANY topic using parallel agents.

Args (passed via run_workflow Args):
  topic        (str, required) : Subject of the catalog (e.g. "Design patterns logiciels")
  language     (str, default "fr")
  target_count (int, default 60)
  visual_mode  (str, default "svg") : "svg" or "html"
  output_html  (str, default "catalog.html")
  output_index (str, default "catalog_index.txt")
  audit_rounds (int, default 1)
  model        (str, default "flash")
  skill_dir    (str, default "~/.gemini/config/skills/catalog-builder")
"""
import html
import json
import math
import re
import unicodedata
from pathlib import Path

topic = args["topic"]
language = args.get("language", "fr")
target_count = int(args.get("target_count", 60))
visual_mode = args.get("visual_mode", "svg")
output_html = args.get("output_html", "catalog.html")
output_index = args.get("output_index", "catalog_index.txt")
audit_rounds = int(args.get("audit_rounds", 1))
worker_model = args.get("model", "flash")

SKILL_DIR = Path(args.get("skill_dir", "~/.gemini/config/skills/catalog-builder")).expanduser()
TEMPLATE_PATH = SKILL_DIR / "resources" / "template.html"

def norm_key(text: str) -> str:
    nfd = unicodedata.normalize("NFD", text.strip().lower())
    return "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")

def namespace_svg_ids(markup: str, prefix: str) -> str:
    """Prefix every id="..." and url(#...) / href="#..." inside an item's SVG to guarantee zero page-wide ID collisions."""
    ids = set(re.findall(r'(?<![\w-])id="([^"]+)"', markup))
    for old_id in sorted(ids, key=len, reverse=True):
        new_id = f"{prefix}_{old_id}"
        markup = markup.replace(f'id="{old_id}"', f'id="{new_id}"')
        markup = markup.replace(f'url(#{old_id})', f'url(#{new_id})')
        markup = markup.replace(f'href="#{old_id}"', f'href="#{new_id}"')
    return markup

def merge_unique(existing: list, incoming: list) -> tuple[list, int]:
    seen = {norm_key(it["name"]) for it in existing}
    added = 0
    for it in incoming:
        name = (it.get("name") or "").strip()
        if not name:
            continue
        k = norm_key(name)
        if k in seen:
            continue
        seen.add(k)
        idx = len(existing) + 1
        entry = {
            "name": name,
            "subtitle": (it.get("subtitle") or "").strip(),
            "cat": (it.get("cat") or "Général").strip(),
            "desc": (it.get("desc") or "").strip(),
        }
        if visual_mode == "svg":
            svg = (it.get("svg") or "").strip()
            if not svg.startswith("<svg"):
                continue
            if "undefined" in svg or "NaN" in svg or "</svg>" not in svg:
                continue
            entry["svg"] = namespace_svg_ids(svg, f"item{idx}")
        else:
            preview = (it.get("preview") or "").strip()
            if not preview:
                continue
            entry["preview"] = preview
        existing.append(entry)
        added += 1
    return existing, added

ITEM_SCHEMA = {
    "type": "object",
    "properties": {
        "name": {"type": "string"},
        "subtitle": {"type": "string"},
        "cat": {"type": "string"},
        "desc": {"type": "string"},
        "svg" if visual_mode == "svg" else "preview": {"type": "string"},
    },
    "required": ["name", "subtitle", "cat", "desc", "svg" if visual_mode == "svg" else "preview"],
}

BATCH_SCHEMA = {
    "type": "array",
    "items": ITEM_SCHEMA,
}

# === PHASE 1: TAXONOMY ===
phase("1. Taxonomy Planning")
n_domains = max(3, min(12, math.ceil(target_count / 15)))
per_domain = math.ceil(target_count / n_domains)

DOMAINS_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "properties": {
            "category": {"type": "string"},
            "count": {"type": "integer"},
            "focus": {"type": "string"},
        },
        "required": ["category", "count", "focus"],
    },
}

domains = await agent(
    f"Decompose the topic '{topic}' into {n_domains} mutually exclusive categories in language '{language}' "
    f"so the sum of 'count' is approximately {target_count} (about {per_domain} distinct, iconic items per category). "
    f"For each category, provide a short 'focus' note listing representative subtopics to cover without overlapping other categories.",
    schema=DOMAINS_SCHEMA,
    role="Taxonomy Architect",
)
log(f"Planned {len(domains)} domains for '{topic}': {[d['category'] for d in domains]}")

# === PHASE 2: PARALLEL GENERATION ===
phase("2. Parallel Batch Generation")

visual_instr = (
    "Set 'svg' to a clean, self-contained inline <svg viewBox=\"0 0 320 200\" xmlns=\"http://www.w3.org/2000/svg\" "
    "font-family=\"system-ui, sans-serif\">...</svg> illustrating the concept crisply with harmonious colors "
    "(#2563eb, #14b8a6, #f59e0b, #f43f5e, #8b5cf6, #0ea5e9, #64748b, #e2e8f0). No external images or CSS."
    if visual_mode == "svg"
    else "Set 'preview' to a clean, concise self-contained HTML snippet (e.g. <pre>...</pre> or minimal styled <div>) illustrating the concept."
)

batches = await parallel(
    domains,
    lambda d: agent(
        f"Topic: {topic}\n"
        f"Category: {d['category']} (assign exact cat=\"{d['category']}\" to every item)\n"
        f"Focus: {d['focus']}\n"
        f"Language: {language}\n"
        f"Generate exactly {d['count']} genuinely distinct, well-known items (no duplicates, no trivial variants).\n"
        f"For each item return: name (in {language}), subtitle (English/standard alias or formula), cat, desc (1 concise sentence in {language}), and visual.\n"
        f"{visual_instr}",
        schema=BATCH_SCHEMA,
        role=f"Author: {d['category']}",
        model=worker_model,
    ),
)

catalog = []
for batch in batches:
    catalog, added = merge_unique(catalog, batch)
log(f"Initial parallel generation merged {len(catalog)} unique items.")

# === PHASE 3: GAP AUDIT & FILL ===
GAPS_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "cat": {"type": "string"},
            "hint": {"type": "string"},
        },
        "required": ["name", "cat", "hint"],
    },
}

for r in range(audit_rounds):
    phase(f"3.{r + 1}. Gap Audit & Expansion")
    existing_names = [f"{it['name']} ({it['subtitle']})" for it in catalog]
    gaps = await agent(
        f"Topic: {topic} (language: {language}).\n"
        f"Already in catalog ({len(catalog)} items):\n" + "\n".join(f"- {n}" for n in existing_names) + "\n\n"
        f"Identify up to 25 genuinely important, well-known items in '{topic}' that are STILL MISSING from the list above. "
        f"Avoid synonyms or minor variants of existing items. Return an empty array if coverage is already complete.",
        schema=GAPS_SCHEMA,
        role=f"Gap Auditor #{r + 1}",
    )
    existing_keys = {norm_key(it["name"]) for it in catalog}
    filtered_gaps = [g for g in gaps if norm_key(g["name"]) not in existing_keys]
    log(f"Audit round {r + 1}: proposed {len(gaps)}, verified absent {len(filtered_gaps)}")
    if not filtered_gaps:
        break

    chunks = [filtered_gaps[i : i + 12] for i in range(0, len(filtered_gaps), 12)]
    gap_batches = await parallel(
        chunks,
        lambda ch: agent(
            f"Topic: {topic} (language: {language}).\n"
            f"Generate full catalog entries for ONLY these verified missing items:\n"
            + json.dumps(ch, ensure_ascii=False)
            + f"\n{visual_instr}",
            schema=BATCH_SCHEMA,
            role="Gap Filler",
            model=worker_model,
        ),
    )
    for gb in gap_batches:
        catalog, _ = merge_unique(catalog, gb)
    log(f"Catalog size after round {r + 1}: {len(catalog)} items.")

# === PHASE 4: ASSEMBLE HTML & TEXT INDEX ===
phase("4. Assemble HTML & Index")
template = TEMPLATE_PATH.read_text(encoding="utf-8")

is_fr = language.lower().startswith("fr")
title = f"Catalogue de {len(catalog)} — {topic}" if is_fr else f"Catalog of {len(catalog)} — {topic}"
subtitle = (
    f"Aperçu autonome et filtrable de {len(catalog)} éléments uniques sur : {topic}."
    if is_fr
    else f"Standalone, searchable overview of {len(catalog)} unique items for: {topic}."
)
all_label = "Tous" if is_fr else "All"
search_ph = "Rechercher..." if is_fr else "Search..."
empty_msg = "Aucun élément ne correspond à votre recherche." if is_fr else "No items match your search."

items_json = json.dumps(catalog, ensure_ascii=False, indent=2).replace("<", "\\u003c")

final_html = (
    template.replace("{{LANG}}", html.escape(language))
    .replace("{{TITLE}}", html.escape(title))
    .replace("{{HEADING}}", html.escape(title))
    .replace("{{SUBTITLE}}", html.escape(subtitle))
    .replace("{{ALL_LABEL}}", all_label)
    .replace("{{SEARCH_PLACEHOLDER}}", search_ph)
    .replace("{{EMPTY_MESSAGE}}", empty_msg)
    .replace("{{ITEMS_JSON}}", items_json)
)

html_out = Path(output_html)
html_out.parent.mkdir(parents=True, exist_ok=True)
html_out.write_text(final_html, encoding="utf-8")

pad = 4 if len(catalog) >= 1000 else 3 if len(catalog) >= 100 else 2
index_lines = [
    f"{str(i + 1).zfill(pad)}. {c['name']}" + (f" ({c['subtitle']})" if c.get("subtitle") else "") + f" — [{c['cat']}]"
    for i, c in enumerate(catalog)
]
idx_out = Path(output_index)
idx_out.parent.mkdir(parents=True, exist_ok=True)
idx_out.write_text("\n".join(index_lines) + "\n", encoding="utf-8")

log(f"Wrote {html_out.resolve()} ({len(catalog)} items) and {idx_out.resolve()}")
print(json.dumps({"count": len(catalog), "html": str(html_out.resolve()), "index": str(idx_out.resolve())}))
