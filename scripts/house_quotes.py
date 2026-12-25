"""Find a sentence in OSE's own pages and decks and keep it as evidence for a module sheet.

    python3 scripts/house_quotes.py search "top plate" nail     # lines that contain every word
    python3 scripts/house_quotes.py add "exact words from the source"

A fastener, count, spacing or build step on a module sheet must cite a line kept here. Only text found word for
word in the captured sources can be added, so a sheet cannot cite something OSE did not write.
"""
from fcntl import LOCK_EX, flock
from hashlib import sha1
import json
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
CORPUS = ROOT / "reports/brief-corpus"
KEPT = ROOT / "library/ichl/house/quotes.json"


def flat(text):
    return " ".join(str(text).split())


def sources():
    for path in [p for kind in ("decks", "pages", "extra") for p in sorted((CORPUS / kind).glob("*.json"))]:  # extra: house_sources.py
        row = json.loads(path.read_text(encoding="utf-8"))
        text = row.get("text") or row.get("wikitext") or ""
        yield {"title": row["title"], "url": row["url"], "captured": row.get("fetched") or row.get("timestamp")}, text
    listed = json.loads((ROOT / "library/ichl/house/work-breakdown.json").read_text(encoding="utf-8"))
    yield {"title": listed["title"], "url": listed["page"], "captured": None}, "\n".join(listed["boxes"])


def search(words):
    for source, text in sources():
        for line in text.splitlines():
            if all(w.lower() in line.lower() for w in words):
                yield source, flat(line)


def add(quote):
    quote = flat(quote)
    if len(quote) < 12:
        raise SystemExit("Quote at least a phrase.")
    key = "q-" + sha1(quote.encode()).hexdigest()[:8]
    for source, text in sources():
        if quote in flat(text):
            with open(CORPUS / ".quotes.lock", "w") as lock:  # several people may be adding at once
                flock(lock, LOCK_EX)
                kept = json.loads(KEPT.read_text(encoding="utf-8")) if KEPT.is_file() else {}
                kept[key] = {"quote": quote, **source}
                fresh = KEPT.with_suffix(".new")
                fresh.write_text(json.dumps(dict(sorted(kept.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
                os.replace(fresh, KEPT)
            return key, source
    raise SystemExit("No captured source says that, word for word.")


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("search", "add"):
        raise SystemExit(__doc__)
    if sys.argv[1] == "add":
        key, source = add(" ".join(sys.argv[2:]))
        print(key, "·", source["title"])
    else:
        seen = set()
        for source, line in search(sys.argv[2:]):
            if line not in seen:
                seen.add(line)
                print(f"[{source['title']}] {line[:420]}")
