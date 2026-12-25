"""Add OSE's bills of materials, project-book decks and material pages for Seed Eco-Home 4 to what house_quotes.py searches.

    python3 scripts/house_sources.py ARCHIVE [--wiki]    # ARCHIVE holds gdocs-text/index.jsonl, a text copy of OSE's public Google files

Writes reports/brief-corpus/extra/*.json. --wiki also reads the listed wiki pages from the mirror. Needs openpyxl.
A bill of materials becomes one line per row, its cells joined by " | ".
"""
from datetime import datetime, timezone
from io import BytesIO
import json
from pathlib import Path
import re
import sys
import urllib.request

import brief_corpus as corpus

EXTRA = corpus.CORPUS / "extra"
BOOKS = {"1gdLj8JvYkAdIkUwGFVTFmwaP_HZ9aqMLucWQEEtCTTk": ("Seed Eco-Home 4 BOM", ["2025 Budget"]),
         "1GqRsHKrpSahzMiWSgLGvGiv0XvfEQAaoPbE6rJ1ipnY": ("Seed Eco-Home 4 Master BOM", ["Feb 2023 Finalization", "Seed Home 4 BOM", "21-Final BOM", "20 - Finishing", "19-All Utilities"])}
DECKS = ["10kUJK2AaIHbiOJSIZySHMA_QOeHi6op3kxTPdXwLvhY", "1jEyFjgtpB1Z2GpmaXS2Gy82uWKLau-wBhd8NHiYuSGI", "1q756wFIAKSpmX8sbJkSZAVvdDR0bljaqqYiWJ5m-98M",
         "1vxxsPgNKOpajWhgfOaLc0AvDOl4RO4pkpHt3zoeAa6E", "1WBmYdBhCGefCtMQ4o7DeN_Lwg9yorpYICSM-UpEiYa8"]
BOOK_LINE = re.compile(r"Rosebud 3\b|Maysville 1\.3k 2022")  # OSE's names for this house in its project book
PAGES = ["Drip Edge", "EPDM", "Garage Door Opener", "Joist Hangers", "LP Smartside", "Mudsill Anchors", "Nail Gun", "Nail Gun Nails", "Rebar", "Fiberglass Rebar",
         "Termination Bar", "Stair Design Guide", "Insulation", "Slab Foundation", "Siding", "Vinyl Siding", "House Wrap", "Beadboard", "Drywall", "Flooring", "Vinyl Flooring",
         "Gutter", "Gutters", "Soffit", "Trim", "Paint", "Stain", "Caulk", "Sealants", "Kitchen Cabinets", "Cabinets", "Septic", "Sewer", "DWV", "PV Mounting", "Solar Panels"]


def keep(key, title, url, text):
    EXTRA.mkdir(parents=True, exist_ok=True)
    (EXTRA / f"{key}.json").write_text(json.dumps({"title": title, "url": url, "text": text, "fetched": datetime.now(timezone.utc).isoformat(timespec="seconds")}, ensure_ascii=False), encoding="utf-8")
    print(f"{len(text):7} {title}")


def books():
    import openpyxl
    for key, (title, sheets) in BOOKS.items():
        with urllib.request.urlopen(f"https://docs.google.com/spreadsheets/d/{key}/export?format=xlsx", timeout=60) as answer:
            book = openpyxl.load_workbook(BytesIO(answer.read()), read_only=True, data_only=True)
        for name in sheets:
            rows = [[re.sub(r"https?://\S+", "", str(c)).strip() for c in row if c not in (None, "")] for row in book[name].iter_rows(values_only=True)]
            keep(f"{key[:12]}-{re.sub(r'[^A-Za-z0-9]+', '-', name)}", f"{title}, {name}", f"https://docs.google.com/spreadsheets/d/{key}", "\n".join(" | ".join(c for c in r if c) for r in rows if any(r)))


def decks(archive):
    have = {p.stem for p in (corpus.CORPUS / "decks").glob("*.json")}
    for line in (archive / "gdocs-text/index.jsonl").read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        kind, _, name = row["key"].partition(":")
        if kind != "presentation" or name in have or not row.get("text"):
            continue
        text = (archive / row["text"]).read_text(encoding="utf-8", errors="replace")
        if name in DECKS or BOOK_LINE.search(text) and "Rosebud 3" in text[:400]:
            keep(name, row.get("name") or flat_title(text), f"https://docs.google.com/presentation/d/{name}", text)


def flat_title(text):
    return " ".join(text.split())[:80]


def wiki():
    for title, page in corpus.run_on_mirror({"shared": PAGES, "modules": {}})["pages"].items():
        keep("wiki-" + re.sub(r"[^A-Za-z0-9]+", "-", title), title, corpus.public_url(title), page["text"])


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    books()
    decks(Path(sys.argv[1]))
    if "--wiki" in sys.argv:
        wiki()
