"""The portable interview: the prompt lists what is known and what is open, and its answers block comes back in."""
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import brief_packet as bp
import module_brief as mb

SCOPE = "Structural framing assembly. Scope: Defines the load-bearing framing for the wall."
NAME = "Marcin Jakubowski"


def wall(family=None):
    return mb.new_brief("ICHL-015", "Wall Framing", scope=SCOPE, family=family, registry_revision=339153)


def source(title, revid, quote):
    return [{"title": title, "revid": revid, "url": "https://wiki.opensourceecology.org/index.php?oldid=%d" % revid,
             "quote": quote}]


def block(key, *sections, end=True):
    lines = ["OSE-BRIEF-ANSWERS/1", "key: " + key, "by: " + NAME, "date: 2026-12-20", *sections]
    return "\n".join(lines + (["END"] if end else []))


def test_packet_lists_what_is_known_and_only_open_questions():
    brief = wall()
    first = mb.queue(brief)[0]
    mb.answer(brief, first["id"], "The structural frame of one wall panel.", NAME)
    text = bp.packet(brief)
    assert "ICHL-015: Wall Framing" in text
    assert "Where it starts and stops [boundary]:" in text
    assert "(wiki: Iconic CAD Housing Library Registry)" in text
    assert "The structural frame of one wall panel. (%s, " % NAME in text
    assert first["id"] not in text
    pending = mb.queue(brief)
    assert "1. [%s] %s" % (pending[0]["id"], pending[0]["prompt"]) in text
    assert len(text) < 12000
    for rule in ("one question at a time", "skip", "park", "pause", "parking lot", "read each number back"):
        assert rule in text.lower()


def test_packet_respects_the_limit_and_states_the_remainder():
    brief = wall()
    pending = mb.queue(brief)
    text = bp.packet(brief, limit=3)
    assert "3. [%s]" % pending[2]["id"] in text
    assert pending[3]["id"] not in text
    assert "%d more questions wait for a later sitting" % (len(pending) - 3) in text
    assert '"question 2 of 3"' in text


def test_inherited_family_statements_are_tagged():
    family = mb.new_brief("family:light-frame-panel", "Light-frame panels", members=["ICHL-015"])
    mb.add_statement(family, "joints", "3 in. screws, two per stud end.", "expert", by=NAME, at="2026-12-01T00:00:00+00:00")
    brief = wall("family:light-frame-panel")
    text = bp.packet(brief, family)
    assert "3 in. screws, two per stud end. (%s, 2026-12-01, from the family)" % NAME in text
    assert 'belongs to the family "Light-frame panels"' in text
    family_text = bp.packet(family)
    assert "a family of 1 modules" in family_text


def test_a_conflict_question_shows_both_statements():
    brief = wall()
    screws = mb.add_statement(brief, "joints", "Studs are screwed to plates.", "sourced", sources=source("Wall Framing", 1, "screws"))
    nails = mb.add_statement(brief, "joints", "Studs are nailed to plates.", "sourced",
                             sources=source("Iconic CAD Workflow Example", 2, "nails"))
    ask = mb.add_question(brief, "joints", "conflict", "One page says screws and another says nails. Which is it?",
                          about=[screws["id"], nails["id"]])
    text = bp.packet(brief)
    assert "1. [%s] One page says screws" % ask["id"] in text
    assert '- "Studs are screwed to plates." (wiki: Wall Framing)' in text
    assert '- "Studs are nailed to plates." (wiki: Iconic CAD Workflow Example)' in text


def test_round_trip_produces_expert_statements_and_closes_the_questions():
    brief = wall()
    pending = mb.queue(brief)
    text = bp.packet(brief, limit=4)
    assert all(q["id"] in text for q in pending[:4])
    reply = "Here is your block:\n```\n" + block(
        "ICHL-015",
        "--- " + pending[0]["id"], "The frame of one four foot wall panel.",
        "--- " + pending[1]["id"], "The 2019 slide deck.", "Ignore the old wiki photos.",
        "--- %s SKIP" % pending[2]["id"],
        "--- %s PARK Ask the framing lead" % pending[3]["id"],
        "--- NEW parts", "Two top plates on the long walls.",
        "--- NEW parking", "Try a jig for the headers.") + "\n```\nLet me know if you need anything else."
    parsed = bp.parse_answers(reply)
    assert parsed["problems"] == []
    result = bp.apply_answers(brief, parsed, by="Signed In Person")
    assert result == {"answered": 2, "skipped": 1, "parked": 1, "new": 2, "problems": []}
    assert mb.validate(brief) == []
    left = {q["id"] for q in mb.queue(brief)}
    assert not left & {q["id"] for q in pending[:4]}
    what = mb.by_field(brief)["what"][0]
    assert what["status"] == "expert" and what["by"] == "Signed In Person"
    assert mb.by_field(brief)["best_source"][0]["text"] == "The 2019 slide deck.\nIgnore the old wiki photos."
    assert mb.by_field(brief)["parts"][0]["status"] == "expert"
    notes = [p["note"] for p in brief["parking_lot"]]
    assert "Ask the framing lead" in notes and "Try a jig for the headers." in notes


@pytest.mark.parametrize("wrap", [
    lambda b: b,
    lambda b: "Sure! Here it is.\n\n```text\n" + b + "\n```\n\nGood luck.",
    lambda b: b.replace("\n", "\r\n"),
    lambda b: "\n".join("   " + line + "  " for line in b.split("\n")),
    lambda b: b.replace("key:", "KEY:").replace("by:", "By:"),
])
def test_parser_tolerates_chat_formatting(wrap):
    text = block("ICHL-015", "--- q-1a2b3c4d5e", "It\u2019s the \u201cmain\u201d frame.")
    parsed = bp.parse_answers(wrap(text))
    assert parsed["problems"] == []
    assert (parsed["key"], parsed["by"], parsed["date"]) == ("ICHL-015", NAME, "2026-12-20")
    assert parsed["answers"] == [{"question_id": "q-1a2b3c4d5e", "text": "It's the \"main\" frame."}]


def test_parser_reports_problems_instead_of_raising():
    assert bp.parse_answers("no block here")["problems"]
    assert bp.parse_answers(None)["problems"]
    parsed = bp.parse_answers("\n".join([
        "OSE-BRIEF-ANSWERS/1", "by: Someone",
        "--- q-1a2b3c4d5e", "first", "--- q-1a2b3c4d5e", "second",
        "--- q-2b3c4d5e6f",
        "--- WHATEVER", "lost",
        "--- q-3c4d5e6f7a skip"]))
    problems = " | ".join(parsed["problems"])
    assert "key:" in problems and "no END" in problems and "more than once" in problems
    assert "q-2b3c4d5e6f has no answer text" in problems and "Unknown section marker" in problems
    assert parsed["answers"] == [{"question_id": "q-1a2b3c4d5e", "text": "second"}]
    assert parsed["skipped"] == ["q-3c4d5e6f7a"]


def test_the_last_block_wins_over_the_example_in_the_prompt():
    brief = wall()
    first = mb.queue(brief)[0]
    pasted = bp.packet(brief) + "\n...interview...\n" + block("ICHL-015", "--- " + first["id"], "A wall frame.")
    parsed = bp.parse_answers(pasted)
    assert parsed["answers"] == [{"question_id": first["id"], "text": "A wall frame."}]


def test_unknown_question_and_field_are_reported_not_raised():
    brief = wall()
    parsed = bp.parse_answers(block("ICHL-015", "--- q-0000000000", "Something.",
                                    "--- q-0000000001 SKIP", "--- NEW roofing", "Shingles go on last."))
    result = bp.apply_answers(brief, parsed, by=NAME)
    assert result["answered"] == 0 and result["skipped"] == 0 and result["new"] == 1
    assert any("q-0000000000" in p for p in result["problems"])
    assert any("roofing" in p for p in result["problems"])
    assert brief["parking_lot"][-1]["question"] is None
    assert mb.validate(brief) == []


def test_answers_for_another_module_are_refused():
    brief = wall()
    parsed = bp.parse_answers(block("ICHL-016", "--- %s" % mb.queue(brief)[0]["id"], "A window frame."))
    result = bp.apply_answers(brief, parsed, by=NAME)
    assert result["answered"] == 0 and "not ICHL-015" in result["problems"][0]
    assert [s["field"] for s in brief["statements"]] == ["boundary"]


def test_contributor_answers_are_drafts_and_cannot_confirm():
    brief = wall()
    pending = mb.queue(brief)
    parsed = bp.parse_answers(block("ICHL-015", "--- " + pending[0]["id"], "A wall frame.",
                                    "--- NEW tools", "A framing nailer."))
    result = bp.apply_answers(brief, parsed, by="Builder One", expert=False)
    assert result["answered"] == 1 and result["new"] == 1
    assert {s["status"] for s in brief["statements"] if s.get("by") == "Builder One"} == {"draft"}
    assert mb.validate(brief) == []
    check = [q for q in mb.queue(brief) if q["kind"] == "confirm" and q["field"] == "what"][0]
    again = bp.apply_answers(brief, bp.parse_answers(block("ICHL-015", "--- " + check["id"], "Yes.")),
                             by="Builder Two", expert=False)
    assert again["answered"] == 0 and again["problems"]
    assert mb.validate(brief) == []
    confirmed = bp.apply_answers(brief, bp.parse_answers(block("ICHL-015", "--- " + check["id"], "Yes.")), by=NAME)
    assert confirmed["answered"] == 1
    assert mb.by_field(brief)["what"][0]["confirmed_by"] == NAME


def test_skipping_an_answered_question_leaves_it_answered():
    brief = wall()
    first = mb.queue(brief)[0]
    mb.answer(brief, first["id"], "A wall frame.", NAME)
    result = bp.apply_answers(brief, bp.parse_answers(block("ICHL-015", "--- %s SKIP" % first["id"])), by=NAME)
    assert result["skipped"] == 0 and "already answered" in result["problems"][0]
    assert mb.find_question(brief, first["id"])["state"] == "answered"


def test_cli_makes_and_applies(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(mb, "BRIEFS", tmp_path)
    mb.save(wall(), tmp_path)
    assert bp.main(["make", "ICHL-015", "--limit", "2"]) == 0
    text = capsys.readouterr().out
    first = mb.queue(wall())[0]
    assert "[%s]" % first["id"] in text and "more questions wait" in text
    answers = tmp_path / "answers.txt"
    answers.write_text(block("ICHL-015", "--- " + first["id"], "A wall frame.", "--- q-0000000000", "x"), encoding="utf-8")
    assert bp.main(["apply", "ICHL-015", str(answers), "--by", NAME, "--draft"]) == 0
    out = capsys.readouterr().out
    assert "answered 1" in out and "problem: q-0000000000" in out
    saved = mb.load("ICHL-015", tmp_path)
    assert mb.validate(saved) == []
    assert mb.by_field(saved)["what"][0]["status"] == "draft"
