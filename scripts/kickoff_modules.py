"""Write the facts and open questions the kickoff page shows for each module.

    python scripts/kickoff_modules.py            write web/data/kickoff/
    python scripts/kickoff_modules.py --check    fail when the files are out of date

Facts come from the module briefs and keep their source. Statements without a source are left out.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import module_brief as mb

BRIEFS = ROOT / "library/ichl/briefs"
OUT = ROOT / "web/data/kickoff"
KNOWN, OPEN, LONG = 8, 6, 420


def short(text):
    text = " ".join(text.split())
    return text if len(text) <= LONG else text[:LONG].rsplit(" ", 1)[0] + " …"


def known(brief, family):
    grouped = mb.by_field(brief, family)
    picked = []
    # One fact from each field first, in the catalog's order of importance, then second facts.
    fields = sorted(mb.FIELDS, key=lambda f: mb.FIELDS[f]["priority"])
    rows = {f: [s for s in grouped[f] if s["status"] == "sourced" and s.get("sources")] for f in fields}
    for turn in range(KNOWN):
        for field in fields:
            if turn < len(rows[field]) and len(picked) < KNOWN:
                s = rows[field][turn]
                picked.append({"label": mb.FIELDS[field]["label"], "text": short(s["text"]),
                               "source": {k: s["sources"][0][k] for k in ("title", "url")}})
    return picked


def build():
    families = {}
    for path in sorted((BRIEFS / "families").glob("*.json")):
        family = json.loads(path.read_text(encoding="utf-8"))
        families[family["key"]] = family
    files, index = {}, []
    icons = json.loads((ROOT / "web/data/village/ichl-registry.json").read_text(encoding="utf-8"))["icons"]
    for icon in icons:
        path = BRIEFS / (icon["id"] + ".json")
        brief = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {
            "key": icon["id"], "family": None, "statements": [], "questions": []}
        family = families.get(brief.get("family"))
        questions = mb.queue(brief, family)
        files[icon["id"] + ".json"] = {
            "id": icon["id"], "name": icon["name"], "wiki_page": icon["wiki_target"].replace("_", " "),
            "known": known(brief, family), "open": [short(q["prompt"]) for q in questions[:OPEN]],
            "open_count": len(questions)}
        index.append({"id": icon["id"], "name": icon["name"]})
    files["modules.json"] = index
    return {name: json.dumps(data, ensure_ascii=False, indent=1) + "\n" for name, data in files.items()}


def main(check=False):
    files = build()
    have = {p.name: p.read_text(encoding="utf-8") for p in OUT.glob("*.json") if p.name != "parts.json"}
    if check:
        stale = sorted(n for n in files.keys() | have.keys() if files.get(n) != have.get(n))
        if stale:
            sys.exit("Run python scripts/kickoff_modules.py. Out of date: " + ", ".join(stale[:10]))
        return
    OUT.mkdir(parents=True, exist_ok=True)
    for name in have.keys() - files.keys():
        (OUT / name).unlink()
    for name, text in files.items():
        (OUT / name).write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main("--check" in sys.argv[1:])
