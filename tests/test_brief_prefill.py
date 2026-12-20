"""The prefill gate: a sourced statement gets into a brief only if its quote is in the cited source."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

import pytest

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(SCRIPTS))
import module_brief as mb  # noqa: E402
import brief_prefill as bp  # noqa: E402

WALL = ("Wall Framing\n\nEach '''4 ft panel''' uses three 2x6 studs and two plates.\n"
        "Studs are fastened with \u201cstructural screws\u201d \u2014 two per stud end.\n"
        "Openings get a header and   jack studs.\n")
EXAMPLE = "Workflow example. In this build the studs are nailed to the plates with 16d nails.\n"
DECK = "Slide 3: The SH4 wall comes in 4 ft and 2 ft widths. Slide 4: Window panels add a header.\n"


def sha(text):
    return sha256(text.encode("utf-8")).hexdigest()


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data), encoding="utf-8")


@pytest.fixture
def env(tmp_path, monkeypatch):
    corpus = tmp_path / "corpus"
    briefs = tmp_path / "briefs"
    briefs.mkdir()
    pages = {"Wall Framing": (WALL, 101), "Iconic CAD Workflow Example": (EXAMPLE, 202)}
    index = {"pages": {}, "decks": {}, "modules": {}, "missing": []}
    for n, (title, (text, revid)) in enumerate(pages.items()):
        rel = "pages/p%d.json" % n
        url = "https://wiki.opensourceecology.org/index.php?oldid=%d" % revid
        write(corpus / rel, {"title": title, "revid": revid, "timestamp": "2026-01-01T00:00:00Z", "url": url,
                             "text": text, "sha256": sha(text), "origin": "test"})
        index["pages"][title] = {"file": rel, "revid": revid, "timestamp": "2026-01-01T00:00:00Z",
                                 "sha256": sha(text), "url": url}
    write(corpus / "decks/sh4.json", {"id": "sh4", "title": "SH4 Walls", "url": "https://example.org/sh4",
                                      "text": DECK, "sha256": sha(DECK), "fetched": "2026-01-01"})
    index["decks"]["sh4"] = {"file": "decks/sh4.json", "url": "https://example.org/sh4", "title": "SH4 Walls",
                             "sha256": sha(DECK), "fetched": "2026-01-01"}
    index["modules"]["ICHL-015"] = {"pages": ["Wall Framing", "Iconic CAD Workflow Example"], "decks": ["sh4"]}
    index["modules"]["ICHL-016"] = {"pages": ["Wall Framing"], "decks": []}
    write(corpus / "index.json", index)
    write(briefs / "families.json", {"families": [
        {"key": "family:light-frame-panel", "title": "Light-frame panels", "why": "Same stud-and-plate build.",
         "members": ["ICHL-015", "ICHL-016"]}], "unassigned": []})
    monkeypatch.setattr(mb, "BRIEFS", briefs)
    monkeypatch.setenv("BRIEF_CORPUS", str(corpus))
    return {"corpus": corpus, "briefs": briefs, "index": index}


def ex(*statements, questions=()):
    return {"key": "ICHL-015", "statements": list(statements), "questions": list(questions)}


def page(field, text, quote, title="Wall Framing"):
    return {"field": field, "text": text, "source": {"page": title, "quote": quote}}


def texts(brief):
    return {s["text"] for s in brief["statements"]}


def test_normalize_and_verify():
    assert bp.normalize("A  '''bold'''\n\u201cword\u201d \u2013 X") == 'a bold "word" - x'
    assert bp.verify_quote(WALL, "three 2x6 studs and two plates")
    assert not bp.verify_quote(WALL, "two plates")  # too short
    assert not bp.verify_quote(WALL, "x" * 401)


def test_exact_quote_accepted_with_citation(env):
    brief, report = bp.apply(ex(page("parts", "One panel uses three 2x6 studs and two plates.",
                                     "uses three 2x6 studs and two plates")))
    assert report["accepted"] == 1 and report["rejected"] == []
    row = [s for s in brief["statements"] if s["field"] == "parts"][0]
    assert row["status"] == "sourced"
    src = row["sources"][0]
    assert src["title"] == "Wall Framing" and src["revid"] == 101 and src["sha256"] == sha(WALL)
    assert src["quote"] == "uses three 2x6 studs and two plates"
    assert brief["title"] == "Wall Framing"
    assert any(s["field"] == "boundary" for s in brief["statements"])  # registry scope
    assert mb.validate(brief) == []


@pytest.mark.parametrize("quote", [
    "Each 4 ft panel uses three",                     # wiki bold dropped
    "each '''4 ft panel''' uses   three\n2x6 studs",  # whitespace + markup
    'fastened with "structural screws" - two per',    # straight quotes and dash vs curly
    "header and jack studs",                          # collapsed whitespace in source
])
def test_quote_variants_accepted(env, quote):
    brief, report = bp.apply(ex(page("parts", "Something the page says.", quote)))
    assert report["accepted"] == 1, report


def test_rejections_leave_nothing_behind(env):
    good = page("parts", "Three studs and two plates.", "three 2x6 studs and two plates")
    invented = page("joints", "Studs are glued to plates with epoxy.", "studs are glued to the plates")
    short = page("joints", "Two per stud end.", "two per")
    unknown = page("joints", "Something.", "three 2x6 studs and two plates", title="No Such Page")
    bad_field = {"field": "colour", "text": "Red.", "source": {"page": "Wall Framing", "quote": "three 2x6 studs"}}
    no_source = {"field": "what", "text": "A wall."}
    brief, report = bp.apply(ex(good, invented, short, unknown, bad_field, no_source))
    reasons = {r["index"]: r["reason"] for r in report["rejected"]}
    assert reasons == {1: "quote not found", 2: "quote too short", 3: "unknown source", 4: "unknown field",
                       5: "no source and not marked draft"}
    assert report["accepted"] == 1
    assert texts(brief).isdisjoint({"Studs are glued to plates with epoxy.", "Two per stud end.", "Something.", "A wall."})
    assert not any(s["field"] == "joints" for s in brief["statements"])


def test_sha_mismatch_rejected(env):
    path = env["corpus"] / "pages/p0.json"
    data = json.loads(path.read_text())
    data["text"] += "\nEdited after indexing."
    path.write_text(json.dumps(data))
    _, report = bp.apply(ex(page("parts", "Three studs.", "three 2x6 studs and two plates")))
    assert report["accepted"] == 0 and "sha256" in report["rejected"][0]["reason"]


def test_deck_source_and_draft(env):
    brief, report = bp.apply(ex(
        {"field": "variants", "text": "The SH4 wall is built 4 ft and 2 ft wide.",
         "source": {"deck": "sh4", "quote": "comes in 4 ft and 2 ft widths"}},
        {"field": "sequence", "text": "Frame the panel flat, then stand it.", "draft": True}))
    assert report["accepted"] == 2
    deck = [s for s in brief["statements"] if s["field"] == "variants"][0]
    assert deck["status"] == "sourced" and deck["sources"][0]["title"] == "SH4 Walls"
    assert "revid" not in deck["sources"][0] and deck["sources"][0]["url"] == "https://example.org/sh4"
    draft = [s for s in brief["statements"] if s["field"] == "sequence"][0]
    assert draft["status"] == "draft" and draft["sources"] == []


def test_conflict_question_maps_and_rejects_one_sided(env):
    screws = page("joints", "Studs are screwed to plates.", 'fastened with "structural screws"')
    nails = page("joints", "Studs are nailed to plates.", "studs are nailed to the plates", title="Iconic CAD Workflow Example")
    invented = page("joints", "Studs are stapled.", "studs are stapled to the plates")
    questions = [
        {"field": "joints", "kind": "conflict", "prompt": "Screws or nails?", "why": "BOM", "about": [0, 1]},
        {"field": "joints", "kind": "conflict", "prompt": "Screws or staples?", "about": [0, 2]},
        {"field": "dimensions", "kind": "gap", "prompt": "What is the stud spacing on a 4 ft panel?"},
    ]
    brief, report = bp.apply(ex(screws, nails, invented, questions=questions))
    assert report["questions"] == 2
    assert report["questions_rejected"] == [{"index": 1, "reason": "conflict needs two accepted statements", "field": "joints"}]
    ids = {s["text"]: s["id"] for s in brief["statements"]}
    conflict = [q for q in brief["questions"] if q["kind"] == "conflict"][0]
    assert conflict["about"] == [ids["Studs are screwed to plates."], ids["Studs are nailed to plates."]]
    assert mb.queue(brief)[0]["id"] == conflict["id"]


def test_reapply_is_idempotent_and_keeps_expert_answers(env):
    extraction = ex(page("parts", "Three studs and two plates.", "three 2x6 studs and two plates"),
                    questions=[{"field": "dimensions", "kind": "gap", "prompt": "What is the stud spacing?"}])
    brief, _ = bp.apply(extraction)
    mb.save(brief, mb.BRIEFS)
    first = mb.queue(brief)[0]
    mb.answer(brief, first["id"], "The frame of one wall panel.", "Marcin Jakubowski")
    mb.save(brief, mb.BRIEFS)
    saved = mb.dump(mb.load("ICHL-015", mb.BRIEFS))
    again, report = bp.apply(extraction)
    assert mb.dump(again) == saved
    assert report["accepted"] == 1
    assert any(s["status"] == "expert" and s["by"] == "Marcin Jakubowski" for s in again["statements"])
    # existing= is used as-is and not mutated
    copy_in = json.loads(saved)
    bp.apply(ex(page("joints", "Screws.", 'with "structural screws"')), existing=copy_in)
    assert mb.dump(copy_in) == saved


def test_family_assignment_and_family_brief(env):
    brief, _ = bp.apply(ex())
    assert brief["family"] == "family:light-frame-panel"
    fam, report = bp.apply({"key": "family:light-frame-panel", "statements": [
        page("joints", "Studs are screwed, two per stud end.", 'structural screws" - two per stud end')]})
    assert fam["title"] == "Light-frame panels" and fam["members"] == ["ICHL-015", "ICHL-016"]
    assert fam["family"] is None and report["accepted"] == 1


def test_reading_packet(env):
    text = bp.reading_packet("ICHL-015")
    assert "=== PAGE: Wall Framing ===" in text and "=== DECK: sh4 | SH4 Walls ===" in text
    assert "three 2x6 studs" in text and "Registry scope:" in text and "| What it is |" in text
    assert "12 to 400 characters" in text and '"key": "ICHL-015"' in text
    small = bp.reading_packet("ICHL-015", max_chars=len(text) - 60)
    assert len(small) <= len(text) - 60 and "cut to fit" in small and "=== PAGE: Wall Framing ===" in small
    fam = bp.reading_packet("family:light-frame-panel")
    assert fam.index("=== PAGE: Wall Framing ===") < fam.index("=== PAGE: Iconic CAD Workflow Example ===")
    assert "ICHL-016" in fam and "Same stud-and-plate build." in fam


def test_cli_apply_dry_run_writes_nothing(env, tmp_path):
    path = tmp_path / "ICHL-015.json"
    path.write_text(json.dumps(ex(page("parts", "Three studs.", "three 2x6 studs and two plates"),
                                  page("joints", "Glue.", "studs are glued to the plates"))))
    bad = tmp_path / "bad.json"
    bad.write_text("{not json")
    before = sorted(p.name for p in env["briefs"].rglob("*"))
    import contextlib, io
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = bp.main(["apply", str(path), "--dry-run"])
    assert code == 0 and "ICHL-015 accepted=1 rejected=1 questions=0" in out.getvalue()
    assert "quote not found" in out.getvalue()
    assert sorted(p.name for p in env["briefs"].rglob("*")) == before
    with contextlib.redirect_stdout(io.StringIO()):
        assert bp.main(["apply", str(bad), "--dry-run"]) == 1
        assert bp.main(["apply", str(path)]) == 0
    assert (env["briefs"] / "ICHL-015.json").is_file()
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        assert bp.main(["status"]) == 0
    assert "ICHL-015 family=family:light-frame-panel first=" in out.getvalue()


def test_cli_runs_as_script(env):
    done = subprocess.run([sys.executable, str(SCRIPTS / "brief_prefill.py"), "packet", "ICHL-016"],
                          capture_output=True, text=True, env={**__import__("os").environ})
    assert done.returncode == 0 and "=== PAGE: Wall Framing ===" in done.stdout


def test_a_statement_may_drop_a_number_but_never_add_one(env):
    quote = "uses three 2x6 studs and two plates"
    brief, report = bp.apply(ex(
        page("parts", "One panel uses 3 studs and 2 plates, all 2x6.", quote),          # words count as numbers
        page("parts", "The panel uses 2x6 studs spaced 24 inches apart.", quote),      # 24 is not in the quote
        page("parts", "ICHL-015 panels in Seed Eco-Home 4 use 2x6 studs.", quote)))    # names are not measurements
    assert report["accepted"] == 2
    assert [(r["index"], r["reason"]) for r in report["rejected"]] == [
        (1, "the text gives a number its quote does not: 24")]
    assert not any("24 inches" in text for text in texts(brief))
    assert bp.unsupported_numbers("Treads are 11-1/4 inches, risers 7 1/2.", "treads 11-¼”, risers 7½") == []
    assert bp.unsupported_numbers("Rise is 7.5 inches.", "7.25” rise") == ["5"]


def test_a_reviewer_withdraws_a_row_in_place_and_positions_do_not_move(env):
    quote = "uses three 2x6 studs and two plates"
    rows = ex(page("parts", "One panel uses three studs.", quote),
              dict(page("parts", "Every panel in the house uses three studs.", quote), drop="says every; the quote is one panel"),
              page("parts", "One panel uses two plates.", quote))
    rows["questions"] = [{"field": "parts", "kind": "confirm", "prompt": "Two plates on every panel?", "about": [2]},
                         {"field": "parts", "kind": "gap", "prompt": "Withdrawn.", "drop": "asked twice"}]
    brief, report = bp.apply(rows)
    assert (report["accepted"], report["dropped"], report["rejected"], report["questions"]) == (2, 2, [], 1)
    assert not any("Every panel" in text for text in texts(brief))
    kept = {s["id"]: s["text"] for s in brief["statements"]}
    question = [q for q in brief["questions"] if q["prompt"].startswith("Two plates")][0]
    assert [kept[i] for i in question["about"]] == ["One panel uses two plates."]
