"""Portable interviews: a prompt the expert pastes into a chat assistant, and the importer for its answers.

packet() writes one block of plain text. Pasted into ChatGPT or Claude (voice mode works well), it has
the assistant interview the expert on one module or family, one question at a time, and finish by
printing an OSE-BRIEF-ANSWERS/1 block. parse_answers() reads that block back, tolerating the chatter,
fences and typography that chat apps add. apply_answers() records it in the brief through
module_brief, so every answer keeps the signed-in person's name and the time it was imported.

    python3 scripts/brief_packet.py make ICHL-016 [--limit N]
    python3 scripts/brief_packet.py apply ICHL-016 answers.txt --by "Name" [--draft]
"""

import argparse
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import module_brief  # noqa: E402

HEADER = "OSE-BRIEF-ANSWERS/1"
STATEMENT_LIMIT = 500
TYPOGRAPHY = str.maketrans({"\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201b": "'",
                            "\u201c": '"', "\u201d": '"', "\u201e": '"', "\u201f": '"',
                            "\u00a0": " ", "\u2007": " ", "\u202f": " ", "\u2014": "--", "\u2013": "-",
                            "\ufeff": None, "\u200b": None})


# ---------------------------------------------------------------- packet

def _short(text, limit=STATEMENT_LIMIT):
    text = " ".join(text.split())
    return text if len(text) <= limit else text[:limit - 3].rstrip() + "..."


def _origin(statement):
    if statement["status"] == "expert":
        tag = "%s, %s" % (statement.get("by") or "expert", (statement.get("at") or "")[:10])
    elif statement["status"] == "sourced" and statement.get("sources"):
        first = statement["sources"][0]
        url = first.get("url") or ""
        tag = ("wiki: " if "wiki.opensourceecology.org" in url else "source: ") + first.get("title", "")
    elif statement.get("confirmed_by"):
        tag = "%s, %s" % (statement["confirmed_by"], (statement.get("confirmed_at") or "")[:10])
    else:
        tag = "unconfirmed draft"
    if statement.get("inherited"):
        tag += ", from the family"
    return tag


def _member_titles(members):
    try:
        import studio_authoring
        registry = studio_authoring.registry_entries()
    except Exception:  # the registry snapshot is optional here; keys still identify the members
        registry = {}
    return [registry[m]["title"] if m in registry else m for m in members]


def _statement_index(brief, family):
    rows = {s["id"]: s for s in brief["statements"]}
    if family:
        for s in family["statements"]:
            rows.setdefault(s["id"], {**s, "inherited": family["key"]})
    return rows


def packet(brief, family=None, limit=12):
    """One self-contained interview prompt for a module or family brief."""
    fields = module_brief.FIELDS
    key, title = brief["key"], brief["title"]
    is_family = module_brief.is_family(key)
    noun = "family of modules" if is_family else "module"
    out = []

    out.append("I'm one of the people who designed and built Open Source Ecology's houses. OSE is "
               "documenting its housing modules so volunteers can help make the drawings, parts lists and build "
               "instructions. "
               "I want you to interview me about one housing %s so contributors can start documenting it. "
               "I will mostly talk, not type, and my time is short: aim for 10 to 15 minutes." % noun)
    out.append("")

    out.append("THE %s" % noun.upper())
    if is_family:
        members = brief.get("members") or []
        names = _member_titles(members)
        out.append("%s (%s), a family of %d modules: %s." % (title, key, len(members), ", ".join(names) or "none listed yet"))
        out.append("Answer for what the members share. Note any member that differs.")
    else:
        out.append("%s: %s" % (key, title))
        if family:
            out.append("It belongs to the family \"%s\". Shared facts were settled at the family level." % family["title"])
    out.append("")

    grouped = module_brief.by_field(brief, family)
    known = [(field, [s for s in rows if module_brief.settled(s)]) for field, rows in grouped.items()]
    known = [(field, rows) for field, rows in known if rows]
    out.append("WHAT IS ALREADY WRITTEN DOWN")
    if known:
        out.append("Do not ask me about these again. If I say one of them is wrong, take my correction "
                   "under NEW with that field id.")
        for field, rows in known:
            out.append("%s [%s]:" % (fields[field]["label"], field))
            for s in rows:
                out.append("  - %s (%s)" % (_short(s["text"]), _origin(s)))
    else:
        out.append("Nothing is settled yet.")
    out.append("")

    pending = module_brief.queue(brief, family)
    asked = pending[:limit]
    about = _statement_index(brief, family)
    out.append("THE QUESTIONS")
    if asked:
        out.append("Ask these in order, using the id in brackets only in the final answers block.")
        for n, q in enumerate(asked, 1):
            rows = [about[ref] for ref in q.get("about", []) if ref in about]
            prompt = q["prompt"]
            for s in rows:
                if len(rows) == 1 and s["text"] in prompt and prompt.replace(s["text"], "").strip():
                    prompt = " ".join(prompt.replace(s["text"], "").split())
            out.append("%d. [%s] %s" % (n, q["id"], prompt))
            if q["kind"] == "conflict":
                out.append("   These statements disagree:")
            elif rows:
                out.append("   The statement to check:")
            for s in rows:
                out.append("   - \"%s\" (%s)" % (_short(s["text"]), _origin(s)))
        rest = len(pending) - len(asked)
        if rest > 0:
            out.append("%d more question%s wait for a later sitting. Do not ask them now."
                       % (rest, "" if rest == 1 else "s"))
    else:
        out.append("No questions are open. Ask me only whether anything above is wrong or missing.")
    out.append("")

    out.append("HOW TO INTERVIEW ME")
    rules = [
        "Start by telling me the %s and how many questions there are. Then ask question 1." % noun,
        "Ask one question at a time and wait for my answer.",
        "Say where we are, for example \"question %d of %d\"." % (min(2, max(len(asked), 1)), max(len(asked), 1)),
        "Every three or four questions, give me a two-line summary of what I said.",
        "Speak plainly. No jargon.",
        "Ask at most one short follow-up per question, and only when my answer did not answer what was asked.",
        "If I go off on a tangent that clearly matters, follow it for one or two questions, then return.",
        "Do not solve or design anything. If an idea comes up, put it in the parking lot (NEW parking) and move on.",
        "Never fill in an answer yourself and never add a fact I did not say.",
        "Keep numbers and units exactly as I say them, and read each number back to me.",
        "If I say \"skip\", move on. If I say \"park\", note why and move on. If I say \"pause\", stop and "
        "wait until I say to continue.",
        "If I agree that a statement to check is right, record the answer as just: Yes.",
        "If I say something useful that no question covers, keep it under NEW with the closest field id below.",
    ]
    out += ["- " + r for r in rules]
    out.append("")
    out.append("Field ids for NEW: " + "; ".join("%s (%s)" % (f, spec["label"]) for f, spec in fields.items()) + ".")
    out.append("")

    example = ["q-1a2b3c4d5e", "q-2b3c4d5e6f", "q-3c4d5e6f7a"]
    out.append("THE ANSWERS BLOCK")
    out.append("When I say \"done\", or the questions run out, print the block below as ONE code block and "
               "nothing after it. Give each question we reached its own section with its bracketed id. Leave "
               "out questions we did not reach. Write my answers in my own words, lightly cleaned of ums and "
               "repeats, with nothing added. Use today's date. Ask my name if you do not know it. The ids below "
               "are examples; use the real ones. Put each parking-lot idea in its own NEW parking section.")
    out.append("```")
    out += [HEADER, "key: %s" % key, "by: <my name>", "date: <YYYY-MM-DD>",
            "--- %s" % example[0], "<my answer in my own words, lightly cleaned of ums and repeats, nothing added>",
            "--- %s SKIP" % example[1], "--- %s PARK <short note>" % example[2],
            "--- NEW parts", "<something I said that no question covered>", "END"]
    out.append("```")
    return "\n".join(out) + "\n"


# ---------------------------------------------------------------- parse

MARKER = re.compile(r"^-{3,}\s*(.*)$")
SHORT_MARKER = re.compile(r"^-{2}\s*((?:\[?\s*q-|new\b).*)$", re.I)  # "---" turned into an em dash
QID = re.compile(r"\[?\s*(q-[0-9a-z]+)\s*\]?[:.]?", re.I)
HEADER_LINE = re.compile(r"^[\s*_#>`]*OSE-BRIEF-ANSWERS/1[\s*_`]*$", re.I)
FENCE = re.compile(r"^\s*(```|~~~)")
FIELD_LINE = re.compile(r"^([A-Za-z][A-Za-z ]*?)\s*:\s*(.*)$")


def _value(text):
    text = text.strip().strip("`*_\"'").strip()
    if not text or re.fullmatch(r"<[^>]*>", text):
        return None
    return text


def parse_answers(text):
    """Read an OSE-BRIEF-ANSWERS/1 block from pasted text. Problems are reported, never raised."""
    result = {"key": None, "by": None, "date": None, "answers": [], "skipped": [], "parked": [],
              "new": [], "problems": []}
    if not isinstance(text, str):
        result["problems"].append("No answers block was found.")
        return result
    lines = text.translate(TYPOGRAPHY).replace("\r\n", "\n").replace("\r", "\n").split("\n")
    starts = [i for i, line in enumerate(lines) if HEADER_LINE.match(line)]
    if not starts:
        result["problems"].append("No answers block was found. It starts with the line %s." % HEADER)
        return result
    start = starts[-1]  # the last block wins: earlier copies are usually the example in the prompt
    if len(starts) > 1:
        result["problems"].append("More than one answers block was found; the last one was used.")

    body, ended = [], False
    for line in lines[start + 1:]:
        stripped = line.strip()
        if stripped == "END":
            ended = True
            break
        if FENCE.match(stripped):
            if body:  # a closing fence before END ends the block
                break
            continue
        body.append(stripped)
    if not ended:
        result["problems"].append("The block has no END line; everything after the header was read.")

    sections, header_done = [], False
    current = None
    for line in body:
        mark = MARKER.match(line) or SHORT_MARKER.match(line)
        if mark:
            header_done = True
            current = {"marker": mark.group(1).strip(), "lines": []}
            sections.append(current)
            continue
        if current is not None:
            current["lines"].append(line)
            continue
        if not line:
            continue
        found = FIELD_LINE.match(line)
        name = found.group(1).strip().lower() if found else ""
        if name in ("key", "by", "date") and not header_done:
            value = _value(found.group(2))
            if name == "key" and value:
                value = value.upper() if re.fullmatch(r"(?i)ichl-\d+", value) else value.lower()
            result[name] = value
        else:
            result["problems"].append("Ignored a line before the first section: %s" % line[:80])
    if not result["key"]:
        result["problems"].append("The block does not say which module it is for (key:).")

    entries = {}
    for section in sections:
        marker = section["marker"]
        content = "\n".join(section["lines"]).strip()
        content = re.sub(r"\n{3,}", "\n\n", content)
        qid = QID.match(marker)
        if qid:
            ident = qid.group(1).lower()
            rest = marker[qid.end():].strip()
            word = re.match(r"(?i)(skip(?:ped)?|park(?:ed)?)\b[\s:.-]*", rest)
            if word and word.group(1).lower().startswith("skip"):
                entry = ("skip", None)
            elif word:
                note = rest[word.end():].strip()
                if content:
                    note = (note + " " + " ".join(content.split())).strip()
                entry = ("park", note)
            elif not content:
                result["problems"].append("%s has no answer text." % ident)
                continue
            else:
                entry = ("answer", content)
            if ident in entries:
                result["problems"].append("%s appears more than once; the last one was kept." % ident)
                del entries[ident]
            entries[ident] = entry
            continue
        new = re.match(r"(?i)new\b[\s:]*(.*)$", marker)
        if new:
            field = new.group(1).strip().strip("[]").strip()
            if not content:
                result["problems"].append("A NEW section%s has no text." % (" for " + field if field else ""))
                continue
            result["new"].append({"field": field or None, "text": content})
            continue
        result["problems"].append("Unknown section marker: --- %s" % marker[:60])

    for ident, (kind, payload) in entries.items():
        if kind == "answer":
            result["answers"].append({"question_id": ident, "text": payload})
        elif kind == "skip":
            result["skipped"].append(ident)
        else:
            result["parked"].append({"question_id": ident, "note": payload})
    return result


# ---------------------------------------------------------------- apply

def _field_id(name):
    if not name:
        return None
    token = name.strip().lower()
    if token in module_brief.FIELDS:
        return token
    token_id = re.sub(r"[\s-]+", "_", token)
    if token_id in module_brief.FIELDS:
        return token_id
    for field, spec in module_brief.FIELDS.items():
        if spec["label"].lower() == token:
            return field
    return None


def _known_question(brief, family, question_id):
    for row in brief["questions"]:
        if row["id"] == question_id:
            return row
    for row in module_brief.queue(brief, family):
        if row["id"] == question_id:
            return row
    return None


def apply_answers(brief, parsed, by, expert=True, family=None):
    """Record parsed answers in the brief under the name `by`. Unknown ids become problems."""
    counts = {"answered": 0, "skipped": 0, "parked": 0, "new": 0, "problems": []}
    problems = counts["problems"]
    key = parsed.get("key")
    if key and key != brief["key"]:
        problems.append("These answers are for %s, not %s. Nothing was recorded." % (key, brief["key"]))
        return counts

    def known(question_id):
        row = _known_question(brief, family, question_id)
        if row is None:
            problems.append("%s is not a question in this brief." % question_id)
        return row

    for row in parsed.get("answers", []):
        if known(row["question_id"]) is None:
            continue
        try:
            module_brief.answer(brief, row["question_id"], row["text"], by, expert=expert, family=family)
            counts["answered"] += 1
        except module_brief.BriefError as exc:
            problems.append("%s: %s" % (row["question_id"], exc))

    for state, rows in (("skipped", [{"question_id": q, "note": ""} for q in parsed.get("skipped", [])]),
                        ("parked", parsed.get("parked", []))):
        for row in rows:
            question = known(row["question_id"])
            if question is None:
                continue
            if question.get("state") == "answered":
                problems.append("%s was already answered; it was left as it is." % row["question_id"])
                continue
            try:
                module_brief.set_aside(brief, row["question_id"], state, family=family, note=row.get("note") or "")
                counts[state] += 1
            except module_brief.BriefError as exc:
                problems.append("%s: %s" % (row["question_id"], exc))

    for row in parsed.get("new", []):
        field = _field_id(row.get("field"))
        try:
            if field:
                module_brief.add_statement(brief, field, row["text"], "expert" if expert else "draft",
                                           by=module_brief.clean(by, 120, "Name"), at=module_brief.now())
            else:
                text = module_brief.clean(row["text"], 4000, "Note")
                brief["parking_lot"].append({"question": None, "prompt": "NEW %s" % (row.get("field") or "").strip(),
                                             "note": text, "by": by, "at": module_brief.now()})
                brief["updated"] = module_brief.now()
                if row.get("field") and row["field"].strip().lower() not in ("parking", "parking lot"):
                    problems.append("NEW %s is not a known field; it went to the parking lot." % row["field"])
            counts["new"] += 1
        except module_brief.BriefError as exc:
            problems.append("NEW %s: %s" % (row.get("field") or "", exc))
    return counts


# ---------------------------------------------------------------- command line

def _families():
    path = module_brief.BRIEFS / "families.json"
    if not path.is_file():
        return {}
    rows = json.loads(path.read_text(encoding="utf-8")).get("families", [])
    return {row["key"]: row for row in rows}


def _brief_for(key):
    """The committed brief, else one made from the registry or families.json. None when the key is unknown."""
    brief = module_brief.load(key, module_brief.BRIEFS)
    if brief is not None:
        return brief
    if module_brief.is_family(key):
        row = _families().get(key)
        if not row:
            return None
        import studio_authoring
        return module_brief.family_brief(row, {k: v["title"] for k, v in studio_authoring.registry_entries().items()})
    import studio_authoring
    entry = studio_authoring.registry_entries().get(key)
    if not entry:
        return None
    return module_brief.new_brief(key, entry["title"], scope=entry["scope"],
                                  registry_revision=entry["registry_revision"])


def _context(key):
    brief = _brief_for(key)
    if brief is None:
        raise SystemExit("Unknown module or family: %s" % key)
    if not module_brief.is_family(key) and brief.get("family") is None:
        for fkey, row in _families().items():
            if key in row.get("members", []):
                brief["family"] = fkey
    family = _brief_for(brief["family"]) if brief.get("family") else None
    return brief, family


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)
    make = commands.add_parser("make", help="print the interview prompt for a module or family")
    make.add_argument("key")
    make.add_argument("--limit", type=int, default=12)
    apply = commands.add_parser("apply", help="record an answers block in the committed brief")
    apply.add_argument("key")
    apply.add_argument("answers_file")
    apply.add_argument("--by", required=True)
    apply.add_argument("--draft", action="store_true", help="record as drafts that wait for a reviewer")
    args = parser.parse_args(argv)

    if not module_brief.KEY.fullmatch(args.key):
        raise SystemExit("A key looks like ICHL-016 or family:light-frame-panel.")
    brief, family = _context(args.key)
    if args.command == "make":
        sys.stdout.write(packet(brief, family, limit=max(args.limit, 1)))
        return 0
    parsed = parse_answers(Path(args.answers_file).read_text(encoding="utf-8"))
    result = apply_answers(brief, parsed, args.by, expert=not args.draft, family=family)
    problems = parsed["problems"] + result["problems"]
    if module_brief.validate(brief):
        raise SystemExit("The brief would not validate: %s" % module_brief.validate(brief)[0])
    if parsed.get("key") in (None, brief["key"]) and any(result[k] for k in ("answered", "skipped", "parked", "new")):
        path = module_brief.save(brief, module_brief.BRIEFS)
        print("Saved %s" % path)
    print("answered %(answered)d, skipped %(skipped)d, parked %(parked)d, new %(new)d" % result)
    for line in problems:
        print("problem: " + line)
    return 0


if __name__ == "__main__":
    sys.exit(main())
