"""Prefill module briefs from reading-agent extraction files, letting in only what the sources say.

A reading agent gets a packet (reading_packet) with one module's wiki pages and slide decks and writes
an extraction file proposing statements, each with a quote. apply() is the gate: a sourced statement
is added only when its quote is literally present in the stored source text, and that text still has
the checksum recorded in the corpus index. Anything else is reported and left out.

Corpus root: reports/brief-corpus, or the BRIEF_CORPUS environment variable.

    python3 scripts/brief_prefill.py packet ICHL-015
    python3 scripts/brief_prefill.py apply reports/brief-extract/ICHL-015.json [--dry-run]
    python3 scripts/brief_prefill.py status
"""

from collections import Counter
import copy
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import module_brief as mb  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
QUOTE_MIN = 12
QUOTE_MAX = 400
STRAIGHT = str.maketrans({
    "\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201b": "'", "\u2032": "'",
    "\u201c": '"', "\u201d": '"', "\u201e": '"', "\u201f": '"', "\u2033": '"',
    "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2014": "-", "\u2015": "-", "\u2212": "-",
})


# ---------------------------------------------------------------- quote matching

def normalize(text):
    """Text for quote matching only: one space per whitespace run, no wiki emphasis, straight quotes, casefolded."""
    text = str(text).translate(STRAIGHT)
    text = re.sub(r"'{2,}", "", text)
    return re.sub(r"\s+", " ", text).strip().casefold()


def quote_problem(quote):
    if not isinstance(quote, str) or not quote.strip():
        return "missing quote"
    size = len(normalize(quote))
    if size < QUOTE_MIN:
        return "quote too short"
    if size > QUOTE_MAX:
        return "quote too long"
    return None


FRACTIONS = {"¼": "1/4", "½": "1/2", "¾": "3/4", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8",
             "⅓": "1/3", "⅔": "2/3", "⅕": "1/5", "⅙": "1/6"}
NUMBER_WORDS = {"zero": "0", "one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "six": "6",
                "seven": "7", "eight": "8", "nine": "9", "ten": "10", "eleven": "11", "twelve": "12",
                "single": "1", "double": "2", "doubled": "2", "pair": "2", "half": "2", "quarter": "4",
                "first": "1", "second": "2", "third": "3"}
# Names that carry a number but are not a measurement: module ids, house versions, deck and slide names.
LABELS = re.compile(r"(?i)\b(?:ICHL-\d{3}|(?:SH|SEH|Seed Eco-Home|Build|Part|Doc|Deck|Step|Slide|Detail|Version|v)\s?\d+)\b")


def _digits(text):
    for mark, plain in FRACTIONS.items():
        text = text.replace(mark, " " + plain + " ")
    return re.findall(r"\d+", text)


def unsupported_numbers(text, quote, title=""):
    """Numbers the statement gives that its evidence does not. A paraphrase may drop a number, never add one."""
    have = set(_digits(quote)) | set(_digits(title))
    have |= {NUMBER_WORDS[w] for w in re.findall(r"[a-z]+", (quote + " " + title).lower()) if w in NUMBER_WORDS}
    return [n for n in dict.fromkeys(_digits(LABELS.sub(" ", text))) if n not in have]


def verify_quote(source_text, quote):
    if quote_problem(quote) or not isinstance(source_text, str):
        return False
    return normalize(quote) in normalize(source_text)


# ---------------------------------------------------------------- corpus

def corpus_dir(corpus_root=None):
    if corpus_root:
        return Path(corpus_root)
    return Path(os.environ.get("BRIEF_CORPUS") or ROOT / "reports/brief-corpus")


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def load_index(corpus_root=None):
    path = corpus_dir(corpus_root) / "index.json"
    if not path.is_file():
        return None
    index = read_json(path)
    for name in ("pages", "decks", "modules"):
        index.setdefault(name, {})
    return index


def text_sha(text):
    return sha256(text.encode("utf-8")).hexdigest()


def find_page(index, title):
    pages = index.get("pages", {})
    if title in pages:
        return title
    want = title.replace("_", " ").strip()
    want = want[:1].upper() + want[1:]
    for name in pages:
        if name.replace("_", " ") == want:
            return name
    return None


def load_source(index, root, kind, name):
    """Return (record, None) for a usable source, or (None, reason)."""
    table = index.get("pages" if kind == "page" else "decks", {})
    if kind == "page":
        name = find_page(index, name)
    if name is None or name not in table:
        return None, "unknown source"
    entry = table[name]
    path = root / entry.get("file", "")
    if not entry.get("file") or not path.is_file():
        return None, "source file missing"
    try:
        stored = read_json(path)
    except (OSError, ValueError):
        return None, "source file unreadable"
    text = stored.get("text")
    if not isinstance(text, str):
        return None, "source file has no text"
    expected = entry.get("sha256")
    if not expected or text_sha(text) != expected or stored.get("sha256", expected) != expected:
        return None, "source changed (sha256 mismatch)"
    record = {"kind": kind, "name": name, "text": text, "sha256": expected,
              "url": entry.get("url") or stored.get("url") or ""}
    if kind == "page":
        record["title"] = name
        revid = entry.get("revid", stored.get("revid"))
        record["revid"] = revid
    else:
        record["title"] = entry.get("title") or stored.get("title") or name
    return record, None


def read_source_text(index, root, kind, name):
    table = index.get("pages" if kind == "page" else "decks", {})
    entry = table.get(name)
    if not entry or not entry.get("file"):
        return None
    try:
        return read_json(root / entry["file"]).get("text")
    except (OSError, ValueError):
        return None


# ---------------------------------------------------------------- families and registry

def load_families():
    path = mb.BRIEFS / "families.json"
    if not path.is_file():
        return {"families": [], "unassigned": []}
    data = read_json(path)
    data.setdefault("families", [])
    data.setdefault("unassigned", [])
    return data


def family_entry(key, families=None):
    for row in (families or load_families())["families"]:
        if row.get("key") == key:
            return row
    return None


def family_of(module_key, families=None):
    for row in (families or load_families())["families"]:
        if module_key in row.get("members", []):
            return row["key"]
    return None


def registry():
    import studio_authoring
    return studio_authoring.registry_entries()


def starting_brief(key, families):
    loaded = mb.load(key, mb.BRIEFS)
    if loaded is not None:
        return loaded
    if mb.is_family(key):
        entry = family_entry(key, families)
        if entry is None:
            raise mb.BriefError("%s is not in families.json." % key)
        return mb.family_brief(entry, {k: v.get("title") for k, v in registry().items()})
    entry = registry().get(key)
    if entry is None:
        raise mb.BriefError("%s is not in the housing library registry." % key)
    return mb.new_brief(key, entry["title"], scope=entry.get("scope", ""),
                        registry_revision=entry.get("registry_revision"))


# ---------------------------------------------------------------- apply

def check_extraction(extraction):
    if not isinstance(extraction, dict):
        raise mb.BriefError("Extraction must be a JSON object.")
    key = extraction.get("key")
    if not isinstance(key, str) or not mb.KEY.fullmatch(key):
        raise mb.BriefError("Extraction key must be ICHL-NNN or family:<slug>.")
    for name in ("statements", "questions"):
        if not isinstance(extraction.get(name, []), list):
            raise mb.BriefError("Extraction %s must be a list." % name)
    return key


def without_updated(brief):
    return mb.dump({k: v for k, v in brief.items() if k != "updated"})


def dropped(row):
    """A reviewer withdraws a row by giving it "drop": "<why>". It stays in the file, so the positions that
    questions refer to do not move and the reason is kept; it never reaches the brief."""
    return isinstance(row.get("drop"), str) and bool(row["drop"].strip())


def apply(extraction, corpus_root=None, existing=None):
    """Build or update the brief for extraction["key"]. Returns (brief, report); raises BriefError if invalid."""
    key = check_extraction(extraction)
    families = load_families()
    base = copy.deepcopy(existing) if existing is not None else starting_brief(key, families)
    if base.get("key") != key:
        raise mb.BriefError("The existing brief describes a different module.")
    before = without_updated(base)
    if not mb.is_family(key) and base.get("family") is None:
        base["family"] = family_of(key, families)

    candidate = mb.new_brief(key, base.get("title") or key, family=base.get("family"),
                             members=base.get("members", []), registry_revision=base.get("registry_revision"))
    root = corpus_dir(corpus_root)
    index = None
    report = {"key": key, "accepted": 0, "rejected": [], "questions": 0, "questions_rejected": [], "dropped": 0}
    ids = {}

    def reject(i, reason, field):
        report["rejected"].append({"index": i, "reason": reason, "field": field})

    for i, row in enumerate(extraction.get("statements", [])):
        if not isinstance(row, dict):
            reject(i, "malformed statement", None)
            continue
        if dropped(row):
            report["dropped"] += 1
            continue
        field = row.get("field")
        if field not in mb.FIELDS:
            reject(i, "unknown field", field)
            continue
        text = row.get("text")
        if not isinstance(text, str) or not text.strip():
            reject(i, "empty text", field)
            continue
        source = row.get("source")
        if source is None:
            if row.get("draft") is not True:
                reject(i, "no source and not marked draft", field)
                continue
            status, sources = "draft", []
        else:
            if not isinstance(source, dict) or ("page" in source) == ("deck" in source):
                reject(i, "malformed source (name exactly one of page or deck)", field)
                continue
            problem = quote_problem(source.get("quote"))
            if problem:
                reject(i, problem, field)
                continue
            if index is None:
                index = load_index(root)
                if index is None:
                    index = {"pages": {}, "decks": {}, "modules": {}, "_missing": True}
            if index.get("_missing"):
                reject(i, "corpus index not found", field)
                continue
            kind = "page" if "page" in source else "deck"
            name = source[kind]
            if not isinstance(name, str) or not name.strip():
                reject(i, "unknown source", field)
                continue
            record, problem = load_source(index, root, kind, name)
            if problem:
                reject(i, problem, field)
                continue
            if not verify_quote(record["text"], source["quote"]):
                reject(i, "quote not found", field)
                continue
            extra = unsupported_numbers(text, source["quote"], record["title"])
            if extra:
                reject(i, "the text gives a number its quote does not: " + ", ".join(extra), field)
                continue
            cite = {"title": record["title"], "url": record["url"], "quote": source["quote"],
                    "sha256": record["sha256"]}
            if kind == "page" and record.get("revid") is not None:
                cite["revid"] = record["revid"]
            if not cite["url"]:
                reject(i, "source has no url", field)
                continue
            status, sources = "sourced", [cite]
        try:
            made = mb.add_statement(candidate, field, text, status, sources=sources)
        except mb.BriefError as error:
            reject(i, str(error).rstrip(".").lower(), field)
            continue
        ids[i] = made["id"]
        report["accepted"] += 1

    for i, row in enumerate(extraction.get("questions", [])):
        def qreject(reason):
            report["questions_rejected"].append({"index": i, "reason": reason,
                                                 "field": row.get("field") if isinstance(row, dict) else None})
        if not isinstance(row, dict):
            qreject("malformed question")
            continue
        if dropped(row):
            report["dropped"] += 1
            continue
        if row.get("field") not in mb.FIELDS:
            qreject("unknown field")
            continue
        if row.get("kind") not in mb.KINDS:
            qreject("unknown kind")
            continue
        about_in = row.get("about", [])
        if not isinstance(about_in, list):
            qreject("about must be a list")
            continue
        about = []
        for ref in about_in:
            if isinstance(ref, int) and not isinstance(ref, bool) and ref in ids and ids[ref] not in about:
                about.append(ids[ref])
        if row["kind"] == "conflict" and len(about) < 2:
            qreject("conflict needs two accepted statements")
            continue
        why = row.get("why", "")
        try:
            mb.add_question(candidate, row["field"], row["kind"], row.get("prompt"),
                            why=why if isinstance(why, str) else "", about=about)
        except mb.BriefError as error:
            qreject(str(error).rstrip(".").lower())
            continue
        report["questions"] += 1

    kept_updated = base["updated"]
    mb.merge(base, candidate)
    if without_updated(base) == before:
        base["updated"] = kept_updated
    problems = mb.validate(base)
    if problems:
        raise mb.BriefError("%s: %s" % (key, problems[0]))
    return base, report


# ---------------------------------------------------------------- reading packet

FORMAT_TEXT = """\
## Extraction file format

Write one JSON file: reports/brief-extract/<key>.json (for a family key, write ":" as "_" in the file name,
so family:light-frame-panel becomes family_light-frame-panel.json).

{
 "key": "%(key)s",
 "statements": [
   {"field": "parts", "text": "One plain 4 ft panel uses three 2x6 studs and two plates.",
    "source": {"page": "Wall Framing", "quote": "exact words copied from the page"}},
   {"field": "variants", "text": "...", "source": {"deck": "<deck id>", "quote": "..."}},
   {"field": "sequence", "text": "...", "draft": true}
 ],
 "questions": [
   {"field": "joints", "kind": "conflict", "prompt": "Wall Framing says screws; the workflow example says nails. Which applies?",
    "why": "...", "about": [0, 1]},
   {"field": "dimensions", "kind": "gap", "prompt": "..."}
 ]
}

"field" is one of the field ids listed above. "source" names exactly one "page" (the title after
=== PAGE:) or one "deck" (the id after === DECK:). "about" holds indexes into this file's statements
list, counting from 0. Question kinds: conflict, gap, confirm.

## Rules

- Copy every quote exactly from the source text, 12 to 400 characters. A quote that is not found
  word for word in the cited source is thrown out, and so is its statement.
- Prefer several short statements to one long one. One fact per statement.
- "text" says the fact in plain words; the quote is the evidence for it.
- Never state anything the sources do not say. Leave a field empty rather than guess.
- When two sources disagree, write both statements and a "conflict" question whose "about" lists both.
- Where the sources stop short of what a builder needs, write a specific "gap" question
  (not the generic question for the field; that one is asked anyway).
- Mark a statement "draft": true only for a careful reading the sources imply but do not quote; it
  needs an expert before anyone relies on it.
"""


def _catalog_text():
    lines = ["## Fields", "id | label | priority | what to look for"]
    for field, spec in mb.FIELDS.items():
        lines.append("%s | %s | %s | %s" % (field, spec["label"], spec["priority"], spec["ask"]))
    return "\n".join(lines)


def _sources_for(key, index, families):
    """Ordered list of (kind, name) for a key: the module's own, or for a family the most shared first."""
    modules = (index or {}).get("modules", {})
    if not mb.is_family(key):
        row = modules.get(key, {})
        return [("page", p) for p in row.get("pages", [])] + [("deck", d) for d in row.get("decks", [])]
    entry = family_entry(key, families) or {}
    counts, first = Counter(), {}
    for member in entry.get("members", []):
        row = modules.get(member, {})
        for item in [("page", p) for p in row.get("pages", [])] + [("deck", d) for d in row.get("decks", [])]:
            counts[item] += 1
            first.setdefault(item, len(first))
    return sorted(counts, key=lambda item: (-counts[item], item[0] != "page", first[item]))


def _fair_shares(sizes, budget):
    """Give each source as much as it needs, splitting the budget evenly among the ones that need more."""
    shares = [0] * len(sizes)
    left = max(budget, 0)
    pending = sorted(range(len(sizes)), key=lambda i: sizes[i])
    while pending:
        each = left // len(pending)
        i = pending[0]
        if sizes[i] <= each:
            shares[i] = sizes[i]
            left -= sizes[i]
            pending.pop(0)
        else:
            for j in pending:
                shares[j] = each
            break
    return shares


def reading_packet(key, corpus_root=None, max_chars=120000):
    if not isinstance(key, str) or not mb.KEY.fullmatch(key):
        raise mb.BriefError("Unknown brief key.")
    families = load_families()
    root = corpus_dir(corpus_root)
    index = load_index(root)
    head = ["# Reading packet for %s" % key, ""]
    if mb.is_family(key):
        entry = family_entry(key, families)
        if entry is None:
            raise mb.BriefError("%s is not in families.json." % key)
        known = registry()
        head += ["Family: %s" % entry.get("title", key), "Why these belong together: %s" % entry.get("why", ""),
                 "", "Members:"]
        for member in entry.get("members", []):
            info = known.get(member, {})
            head.append("- %s %s: %s" % (member, info.get("title", "(not in registry)"), info.get("scope", "")))
    else:
        info = registry().get(key)
        if info is None:
            raise mb.BriefError("%s is not in the housing library registry." % key)
        head += ["Module: %s %s" % (key, info["title"]), "Registry scope: %s" % info.get("scope", "")]
    head_text = "\n".join(head) + "\n\n" + _catalog_text() + "\n\n## Sources\n\n"
    tail_text = "\n" + FORMAT_TEXT % {"key": key}

    items = []
    for kind, name in _sources_for(key, index, families):
        text = read_source_text(index, root, kind, name) if index else None
        if not isinstance(text, str):
            continue
        if kind == "page":
            entry = index["pages"][name]
            header = "=== PAGE: %s ===\nurl: %s | revid: %s\n" % (name, entry.get("url", ""), entry.get("revid"))
        else:
            entry = index["decks"][name]
            header = "=== DECK: %s | %s ===\nurl: %s\n" % (name, entry.get("title", ""), entry.get("url", ""))
        items.append({"label": ("PAGE " if kind == "page" else "DECK ") + name, "header": header, "text": text})

    if not items:
        body = "No source texts for %s were found in the corpus.\n" % key
        return (head_text + body + tail_text)[:max_chars]

    cut_mark = "\n[... cut: %d of %d characters left out ...]\n"
    note_worst = "\nNote: these sources were cut to fit: %s.\n" % "; ".join(i["label"] for i in items)
    fixed = len(head_text) + len(tail_text) + len(note_worst)
    fixed += sum(len(i["header"]) + 2 + len(cut_mark % (10 ** 9, 10 ** 9)) for i in items)
    shares = _fair_shares([len(i["text"]) for i in items], max_chars - fixed)
    parts, cut = [], []
    for item, share in zip(items, shares):
        text = item["text"]
        piece = item["header"] + text[:share]
        if share < len(text):
            piece += cut_mark % (len(text) - share, len(text))
            cut.append(item["label"])
        parts.append(piece.rstrip("\n") + "\n\n")
    note = ("\nNote: these sources were cut to fit: %s.\n" % "; ".join(cut)) if cut else ""
    return (head_text + "".join(parts) + note + tail_text)[:max_chars]


# ---------------------------------------------------------------- CLI

def briefs_on_disk():
    keys = sorted(p.stem for p in mb.BRIEFS.glob("ICHL-*.json"))
    keys += sorted("family:" + p.stem for p in (mb.BRIEFS / "families").glob("*.json"))
    return [k for k in keys if mb.KEY.fullmatch(k)]


def cmd_apply(paths, dry_run):
    failed = False
    for path in paths:
        try:
            extraction = read_json(path)
        except (OSError, ValueError) as error:
            print("%s: unreadable (%s)" % (path, error))
            failed = True
            continue
        try:
            brief, report = apply(extraction)
        except mb.BriefError as error:
            print("%s: invalid (%s)" % (path, error))
            failed = True
            continue
        if not dry_run:
            mb.save(brief, mb.BRIEFS)
        print("%s accepted=%d rejected=%d questions=%d dropped=%d" % (
            report["key"], report["accepted"], len(report["rejected"]), report["questions"], report["dropped"]))
        for row in report["rejected"]:
            print("  rejected statement %s (%s): %s" % (row["index"], row["field"], row["reason"]))
        for row in report["questions_rejected"]:
            print("  rejected question %s (%s): %s" % (row["index"], row["field"], row["reason"]))
    return 1 if failed else 0


def cmd_status():
    for key in briefs_on_disk():
        brief = mb.load(key, mb.BRIEFS)
        family = mb.load(brief["family"], mb.BRIEFS) if brief.get("family") else None
        state = mb.coverage(brief, family)
        print("%s family=%s first=%d/%d sourced=%d expert=%d open=%d ready=%s" % (
            key, brief.get("family") or "-", state["first_done"], state["first_total"], state["sourced"],
            state["expert"], state["open"], "yes" if state["ready"] else "no"))
    return 0


def main(argv=None):
    args = list(sys.argv[1:] if argv is None else argv)
    usage = "usage: brief_prefill.py packet KEY | apply FILE [FILE...] [--dry-run] | status"
    if not args:
        print(usage, file=sys.stderr)
        return 2
    command, rest = args[0], args[1:]
    if command == "packet" and len(rest) == 1:
        print(reading_packet(rest[0]))
        return 0
    if command == "apply":
        dry_run = "--dry-run" in rest
        paths = [a for a in rest if a != "--dry-run"]
        if paths:
            return cmd_apply(paths, dry_run)
    if command == "status" and not rest:
        return cmd_status()
    print(usage, file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
