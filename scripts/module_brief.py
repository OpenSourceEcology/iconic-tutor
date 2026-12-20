"""Module briefs: what an expert knows about one housing module, with the source of every claim.

A brief holds statements grouped by field and a list of questions. A sourced statement quotes a
wiki revision or document. An expert statement keeps the answer a named person gave. A draft is
a guess that still needs one of the two. Family briefs carry what a group of modules shares, and
a module inherits its family's statements for any field it leaves empty.

This file has no network or database code. Storage and interviews are built on top of it.
"""

from datetime import datetime, timezone
from hashlib import sha1
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
BRIEFS = ROOT / "library/ichl/briefs"
FORMAT = "ose-module-brief/1"
CATALOG = json.loads((BRIEFS / "fields.json").read_text(encoding="utf-8"))
FIELDS = {row["id"]: row for row in CATALOG["fields"]}
STATUSES = ("sourced", "expert", "draft")
KINDS = ("conflict", "gap", "confirm")
QUESTION_STATES = ("open", "answered", "skipped", "parked")
KEY = re.compile(r"ICHL-\d{3}|family:[a-z0-9]+(?:-[a-z0-9]+)*")
STREAM_ORDER = ("module", "geometry", "connections", "rationale", "bom", "instructions",
                "drawings", "cheatsheet", "cuts", "qc", "interfaces", "icons")


class BriefError(ValueError):
    pass


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def digest(prefix, *parts):
    return prefix + "-" + sha1("\x1f".join(parts).encode()).hexdigest()[:10]


def clean(text, limit, name):
    if not isinstance(text, str) or not text.strip():
        raise BriefError(f"{name} is empty.")
    text = re.sub(r"[ \t]+", " ", text.strip())
    if len(text) > limit:
        raise BriefError(f"{name} is longer than {limit} characters.")
    return text


def is_family(key):
    return key.startswith("family:")


def path_for(key, root=None):
    """Where a brief is kept. The folder is read at call time so a test or tool can point BRIEFS elsewhere."""
    root = BRIEFS if root is None else root
    if not KEY.fullmatch(key):
        raise BriefError("Unknown brief key.")
    return root / "families" / (key[7:] + ".json") if is_family(key) else root / (key + ".json")


def new_brief(key, title, *, scope="", family=None, members=(), registry_revision=None):
    brief = {"format": FORMAT, "key": key, "title": title, "family": family,
             "members": sorted(members), "registry_revision": registry_revision,
             "updated": now(), "statements": [], "questions": [], "parking_lot": []}
    if scope:
        url = "https://wiki.opensourceecology.org/index.php?oldid=%s" % registry_revision
        add_statement(brief, "boundary", scope, "sourced", sources=[
            {"title": "Iconic CAD Housing Library Registry", "revid": registry_revision,
             "url": url, "quote": scope}])
    return brief


def family_brief(entry, titles=None):
    """A family's starting brief from its families.json row.

    The grouping itself is a proposal, so what the members share and which modules belong both start as
    drafts. An expert confirms or corrects them before anything else is asked.
    """
    members = sorted(entry.get("members", []))
    brief = new_brief(entry["key"], entry.get("title") or entry["key"], members=members)
    if entry.get("why"):
        add_statement(brief, "what", entry["why"], "draft")
    if members:
        names = ", ".join((titles or {}).get(member) or member for member in members)
        add_statement(brief, "boundary", "These %d modules are built the same way and share their answers: %s."
                      % (len(members), names), "draft")
    return brief


def load(key, root=None):
    path = path_for(key, root)
    if not path.is_file():
        return None
    brief = json.loads(path.read_text(encoding="utf-8"))
    problems = validate(brief)
    if problems:
        raise BriefError(f"{path.name}: {problems[0]}")
    return brief


def dump(brief):
    return json.dumps(brief, ensure_ascii=False, indent=1, sort_keys=True) + "\n"


def save(brief, root=None):
    path = path_for(brief["key"], root)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(dump(brief), encoding="utf-8")
    return path


def validate(brief):
    """Return every problem found. An empty list means the brief can be stored and shown."""
    out = []
    if not isinstance(brief, dict) or brief.get("format") != FORMAT:
        return ["format must be " + FORMAT]
    if not isinstance(brief.get("key"), str) or not KEY.fullmatch(brief["key"]):
        return ["key must be ICHL-NNN or family:<slug>"]
    if not isinstance(brief.get("title"), str) or not brief["title"].strip():
        out.append("title is missing")
    family = brief.get("family")
    if is_family(brief["key"]):
        if family is not None:
            out.append("a family brief cannot name a family")
    elif family is not None and not (isinstance(family, str) and KEY.fullmatch(family) and is_family(family)):
        out.append("family must be family:<slug> or null")
    seen = set()
    for row in brief.get("statements", []):
        where = "statement %s" % row.get("id")
        if row.get("id") in seen:
            out.append(where + " is repeated")
        seen.add(row.get("id"))
        if row.get("field") not in FIELDS:
            out.append(where + " names an unknown field")
        if row.get("status") not in STATUSES:
            out.append(where + " has an unknown status")
        if not isinstance(row.get("text"), str) or not row["text"].strip():
            out.append(where + " has no text")
        sources = row.get("sources", [])
        if row.get("status") == "sourced":
            if not sources:
                out.append(where + " is sourced but cites nothing")
            for source in sources:
                if not all(isinstance(source.get(k), str) and source[k].strip() for k in ("title", "url", "quote")):
                    out.append(where + " has a source without title, url and quote")
                elif not URL.fullmatch(source["url"]):
                    out.append(where + " has a source whose url is not a plain http(s) address")
        if row.get("status") == "expert" and not (row.get("by") and row.get("at")):
            out.append(where + " is an expert answer without a name and time")
    asked = set()
    for row in brief.get("questions", []):
        where = "question %s" % row.get("id")
        if row.get("id") in asked:
            out.append(where + " is repeated")
        asked.add(row.get("id"))
        if row.get("field") not in FIELDS:
            out.append(where + " names an unknown field")
        if row.get("kind") not in KINDS:
            out.append(where + " has an unknown kind")
        if row.get("state") not in QUESTION_STATES:
            out.append(where + " has an unknown state")
        if not isinstance(row.get("prompt"), str) or not row["prompt"].strip():
            out.append(where + " has no prompt")
        for ref in row.get("about", []):
            if ref not in seen:
                out.append(where + " refers to a statement that is not in this brief")
    return out


def add_statement(brief, field, text, status, *, sources=(), by=None, at=None, answers=None, verbatim=None):
    if field not in FIELDS:
        raise BriefError("Unknown field.")
    if status not in STATUSES:
        raise BriefError("Unknown status.")
    text = clean(text, 4000, "Statement")
    row = {"id": digest("s", field, text), "field": field, "text": text, "status": status,
           "sources": [dict(s) for s in sources]}
    if by:
        row.update(by=by, at=at or now())
    if answers:
        row["answers"] = answers
    if verbatim and verbatim != text:
        row["verbatim"] = verbatim
    for old in brief["statements"]:
        if old["id"] == row["id"]:
            return old
    brief["statements"].append(row)
    brief["updated"] = now()
    return row


def add_question(brief, field, kind, prompt, *, why="", about=(), options=()):
    if field not in FIELDS or kind not in KINDS:
        raise BriefError("Unknown field or kind.")
    prompt = clean(prompt, 1200, "Question")
    row = {"id": digest("q", field, kind, prompt), "field": field, "kind": kind, "prompt": prompt,
           "why": why, "about": list(about), "options": list(options), "state": "open"}
    for old in brief["questions"]:
        if old["id"] == row["id"]:
            return old
    brief["questions"].append(row)
    brief["updated"] = now()
    return row


def live(brief):
    """Statements that have not been withdrawn or replaced."""
    return [s for s in brief["statements"] if not s.get("retracted") and not s.get("replaced_by")]


def settled(statement):
    """A claim someone can build on: an expert said it, or a source says it and nobody disputes it."""
    return statement["status"] in ("expert", "sourced") or bool(statement.get("confirmed_by"))


def by_field(brief, family=None):
    """Statements per field. A module shows its family's statements for a field it leaves empty."""
    out = {field: [] for field in FIELDS}
    for row in live(brief):
        out[row["field"]].append(row)
    if family:
        for row in live(family):
            if not out[row["field"]]:
                out[row["field"]].append({**row, "inherited": family["key"]})
    return {field: rows for field, rows in out.items()}


def queue(brief, family=None):
    """Open questions in asking order: disagreements, then the gaps that block contributors, then the rest.
    On a family, whether the grouping is right comes before everything.

    A field with no statement and no stored question gets the standard question from the catalog.
    Family-level fields are asked on the family brief, so a module that belongs to a family skips them.
    """
    grouped = by_field(brief, family)
    rows = [q for q in brief["questions"] if q["state"] == "open"]
    stored = {q["field"] for q in brief["questions"] if q["state"] in ("open", "parked", "skipped")}
    for field, spec in FIELDS.items():
        if field in stored or any(settled(s) for s in grouped[field]):
            continue
        if brief.get("family") and spec["level"] == "family" and not is_family(brief["key"]):
            continue
        if grouped[field]:
            draft = grouped[field][0]
            rows.append({"id": digest("q", field, "confirm", draft["id"]), "field": field, "kind": "confirm",
                         "prompt": "Is this right? " + draft["text"], "why": spec["unlocks"],
                         "about": [draft["id"]], "options": [], "state": "open", "standard": True})
        else:
            rows.append({"id": digest("q", field, "gap", spec["ask"]), "field": field, "kind": "gap",
                         "prompt": spec["ask"], "why": spec["unlocks"], "about": [], "options": [],
                         "state": "open", "standard": True})
    order = list(FIELDS)
    # A family's grouping is itself a proposal. Until it is confirmed, no other answer on the family means much.
    grouping = is_family(brief["key"])

    def rank(q):
        if grouping and q["kind"] == "confirm" and q["field"] in ("what", "boundary"):
            return -1
        return 0 if q["kind"] == "conflict" else FIELDS[q["field"]]["priority"]
    return sorted(rows, key=lambda q: (rank(q), KINDS.index(q["kind"]), order.index(q["field"])))


def find_question(brief, question_id, family=None):
    for row in brief["questions"]:
        if row["id"] == question_id:
            return row
    for row in queue(brief, family):
        if row["id"] == question_id:
            stored = {k: v for k, v in row.items() if k != "standard"}
            brief["questions"].append(stored)
            return stored
    raise BriefError("That question is not in this brief.")


def answer(brief, question_id, text, by, *, expert=True, family=None, at=None, statements=None):
    """Record what a person said. The spoken answer is kept word for word.

    statements, when given, are tidy restatements of the same answer as (field, text) pairs. Each keeps
    the original words in `verbatim`. Without them the answer itself becomes the statement.
    """
    question = find_question(brief, question_id, family)
    verbatim = clean(text, 12000, "Answer")
    by = clean(by, 120, "Name")
    at = at or now()
    status = "expert" if expert else "draft"
    made = []
    if question["kind"] == "confirm" and re.fullmatch(r"(?i)\s*(yes|yep|correct|right|that'?s right|confirmed?)[.!]*\s*", verbatim):
        if not expert:
            raise BriefError("Only a reviewer can confirm a statement.")
        for row in brief["statements"]:
            if row["id"] in question["about"] and expert:
                row.update(confirmed_by=by, confirmed_at=at)
                made.append(row)
    else:
        pairs = statements or [(question["field"], verbatim[:4000])]
        for field, tidy in pairs:
            made.append(add_statement(brief, field, tidy, status, by=by, at=at, answers=question["id"], verbatim=verbatim))
        if expert and question["kind"] in ("conflict", "confirm"):
            for row in brief["statements"]:
                if row["id"] in question["about"] and row["status"] != "expert" and made:
                    row["replaced_by"] = made[0]["id"]
    question.update(state="answered", answered_by=by, answered_at=at, answer_ids=[m["id"] for m in made])
    if not expert:
        for row in made:
            add_question(brief, row["field"], "confirm", "A contributor answered: " + row["text"][:900] + " Is this right?",
                         why=FIELDS[row["field"]]["unlocks"], about=[row["id"]])
    brief["updated"] = at
    return made


def set_aside(brief, question_id, state, *, family=None, note=""):
    if state not in ("skipped", "parked", "open"):
        raise BriefError("Unknown question state.")
    question = find_question(brief, question_id, family)
    question["state"] = state
    if state == "parked":
        brief["parking_lot"].append({"question": question["id"], "prompt": question["prompt"], "note": note, "at": now()})
    brief["updated"] = now()
    return question


def retract(brief, statement_id, by, reason=""):
    for row in brief["statements"]:
        if row["id"] == statement_id:
            row.update(retracted=True, retracted_by=by, retracted_at=now(), retract_reason=reason)
            brief["updated"] = now()
            return row
    raise BriefError("That statement is not in this brief.")


def coverage(brief, family=None):
    """How much of the brief is settled, and whether contributors can start from it."""
    grouped = by_field(brief, family)
    done = {field: any(settled(s) for s in rows) for field, rows in grouped.items()}
    first = [f for f, spec in FIELDS.items() if spec["priority"] == 1]
    pending = queue(brief, family)
    conflicts = sum(1 for q in pending if q["kind"] == "conflict")
    streams = {}
    for field, spec in FIELDS.items():
        row = streams.setdefault(spec["stream"], {"done": 0, "total": 0})
        row["total"] += 1
        row["done"] += done[field]
    return {"fields_done": sum(done.values()), "fields_total": len(FIELDS),
            "first_done": sum(done[f] for f in first), "first_total": len(first),
            "missing_first": [f for f in first if not done[f]], "open": len(pending), "conflicts": conflicts,
            "expert": sum(1 for s in live(brief) if s["status"] == "expert"),
            "sourced": sum(1 for s in live(brief) if s["status"] == "sourced"),
            "streams": streams,
            "ready": all(done[f] for f in first) and not any(
                q["kind"] == "conflict" and FIELDS[q["field"]]["priority"] == 1 for q in pending)}


def merge(base, incoming):
    """Bring new statements and questions into a brief without losing answers. Safe to repeat."""
    if base["key"] != incoming["key"]:
        raise BriefError("Briefs describe different modules.")
    have = {s["id"] for s in base["statements"]}
    base["statements"] += [s for s in incoming["statements"] if s["id"] not in have]
    asked = {q["id"]: q for q in base["questions"]}
    for row in incoming["questions"]:
        if row["id"] not in asked:
            base["questions"].append(row)
        elif asked[row["id"]]["state"] == "open" and row["state"] != "open":
            asked[row["id"]].update(row)
    for name in ("family", "registry_revision"):
        if base.get(name) is None:
            base[name] = incoming.get(name)
    base["members"] = sorted(set(base.get("members", [])) | set(incoming.get("members", [])))
    parked = {json.dumps(p, sort_keys=True) for p in base["parking_lot"]}
    base["parking_lot"] += [p for p in incoming.get("parking_lot", []) if json.dumps(p, sort_keys=True) not in parked]
    base["updated"] = max(base["updated"], incoming["updated"])
    return base


def coach_prompts(brief, family=None):
    """What the contributor tutor says for each schema once a brief exists: known facts, then the open point."""
    grouped = by_field(brief, family)
    pending = queue(brief, family)
    out = {}
    for stream in STREAM_ORDER:
        fields = [f for f, spec in FIELDS.items() if spec["stream"] == stream]
        known = [s for f in fields for s in grouped[f] if settled(s)]
        gaps = [q for q in pending if q["field"] in fields]
        if not known and not gaps:
            continue
        out[stream] = {
            "known": [{"field": s["field"], "label": FIELDS[s["field"]]["label"], "text": s["text"],
                       "status": s["status"], "by": s.get("by"), "sources": s.get("sources", []),
                       "inherited": s.get("inherited")} for s in known],
            "open": [{"field": q["field"], "prompt": q["prompt"], "kind": q["kind"]} for q in gaps],
        }
    return out


URL = re.compile(r"https?://[^\s\[\]<>\"|{}]+")


WIKI_ESCAPES = {ord(c): "&#%d;" % ord(c) for c in "&<>\"{}[]|'~_=*#:;!/"}


def _wiki(text):
    """Text typed by a person, made inert for a wiki page.

    Every character that starts wiki or HTML markup becomes a numeric entity in one pass, so templates,
    links, tags, magic words and bare addresses all show as plain text. Nothing is stripped, so
    nothing can be reassembled from pieces.
    """
    return re.sub(r"\s+", " ", str(text)).strip().translate(WIKI_ESCAPES)


def _cite(statement):
    if statement["status"] == "expert":
        return _wiki("%s, %s" % (statement["by"], statement["at"][:10]))
    if statement.get("sources"):
        first = statement["sources"][0]
        if URL.fullmatch(first["url"]):
            return "[%s %s]" % (first["url"], _wiki(first["title"]))
        return _wiki(first["title"])
    return "draft, unconfirmed"


def to_wikitext(brief, family=None):
    """A section for the module's wiki page. Open questions are listed so readers can answer them."""
    grouped = by_field(brief, family)
    lines = ["== Module brief ==", "''What is known about %s, with the source of each statement. Generated %s.''"
             % (_wiki(brief["title"]), _wiki(brief["updated"][:10])), ""]
    for stream in STREAM_ORDER:
        rows = [(f, s) for f, spec in FIELDS.items() if spec["stream"] == stream for s in grouped[f]]
        if not rows:
            continue
        lines.append("=== %s ===" % ("Module" if stream == "module" else stream.capitalize()))
        for field, statement in rows:
            mark = "" if settled(statement) else " ''(unconfirmed)''"
            lines.append("* '''%s:''' %s%s <small>(%s)</small>" % (FIELDS[field]["label"], _wiki(statement["text"]), mark, _cite(statement)))
        lines.append("")
    pending = queue(brief, family)
    if pending:
        lines.append("=== Open questions ===")
        lines += ["# %s" % _wiki(q["prompt"]) for q in pending]
        lines.append("")
    return "\n".join(lines)
