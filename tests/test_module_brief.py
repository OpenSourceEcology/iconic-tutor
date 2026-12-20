"""The brief format: what counts as settled, what gets asked next, and that answers survive a merge."""
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import module_brief as mb

SCOPE = "Structural framing assembly. Scope: Defines the load-bearing framing for the wall."


def wall(family=None):
    return mb.new_brief("ICHL-015", "Wall Framing", scope=SCOPE, family=family, registry_revision=339153)


def test_new_brief_cites_the_registry_and_asks_first_things_first():
    brief = wall()
    assert mb.validate(brief) == []
    assert brief["statements"][0]["sources"][0]["revid"] == 339153
    asked = mb.queue(brief)
    assert [q["field"] for q in asked[:3]] == ["what", "best_source", "variants"]
    assert "boundary" not in {q["field"] for q in asked}
    state = mb.coverage(brief)
    assert (state["first_done"], state["first_total"], state["ready"]) == (1, 8, False)


def test_an_answer_is_kept_word_for_word_and_closes_the_question():
    brief = wall()
    first = mb.queue(brief)[0]
    made = mb.answer(brief, first["id"], "It's the  structural frame of one four foot wall panel.", "Marcin Jakubowski",
                     statements=[("what", "The structural frame of one 4 ft wall panel.")])
    assert made[0]["status"] == "expert" and made[0]["by"] == "Marcin Jakubowski"
    assert made[0]["verbatim"] == "It's the structural frame of one four foot wall panel."
    assert first["id"] not in {q["id"] for q in mb.queue(brief)}
    assert mb.validate(brief) == []


def test_conflicts_come_first_and_block_readiness():
    brief = wall()
    screws = mb.add_statement(brief, "joints", "Studs are screwed to plates.", "sourced", sources=[
        {"title": "Wall Framing", "revid": 1, "url": "https://wiki.opensourceecology.org/index.php?oldid=1", "quote": "screws"}])
    nails = mb.add_statement(brief, "joints", "Studs are nailed to plates.", "sourced", sources=[
        {"title": "Iconic CAD Workflow Example", "revid": 2, "url": "https://wiki.opensourceecology.org/index.php?oldid=2", "quote": "nails"}])
    ask = mb.add_question(brief, "joints", "conflict", "One page says screws and another says nails. Which is it?",
                          about=[screws["id"], nails["id"]])
    assert mb.queue(brief)[0]["id"] == ask["id"]
    for question in list(mb.queue(brief)):
        if mb.FIELDS[question["field"]]["priority"] == 1 and question["kind"] != "conflict":
            mb.answer(brief, question["id"], "Answered.", "Marcin Jakubowski")
    assert mb.coverage(brief)["ready"] is False
    mb.answer(brief, ask["id"], "Screws on the SH4 walls.", "Marcin Jakubowski")
    assert mb.coverage(brief)["ready"] is True
    assert [s["text"] for s in mb.by_field(brief)["joints"]] == ["Screws on the SH4 walls."]


def test_a_module_inherits_its_family_and_skips_family_questions():
    family = mb.new_brief("family:light-frame-panel", "Light-frame panels", members=["ICHL-015"])
    mb.answer(family, mb.queue(family)[0]["id"], "Three inch screws, two per stud end.", "Marcin Jakubowski",
              statements=[("joints", "3 in. screws, two per stud end.")])
    brief = wall("family:light-frame-panel")
    assert mb.by_field(brief, family)["joints"][0]["inherited"] == "family:light-frame-panel"
    fields = {q["field"] for q in mb.queue(brief, family)}
    assert "joints" not in fields and "parameters" not in fields and "parts" in fields
    assert "joints" in mb.coach_prompts(brief, family)["connections"]["known"][0]["field"]


def test_a_contributor_answer_waits_for_a_reviewer():
    brief = wall()
    first = mb.queue(brief)[0]
    made = mb.answer(brief, first["id"], "A wall frame.", "Builder One", expert=False)
    assert made[0]["status"] == "draft" and not mb.settled(made[0])
    check = [q for q in mb.queue(brief) if q["kind"] == "confirm" and made[0]["id"] in q["about"]]
    assert check
    with pytest.raises(mb.BriefError):
        mb.answer(brief, check[0]["id"], "yes", "Builder Two", expert=False)
    mb.answer(brief, check[0]["id"], "Yes.", "Marcin Jakubowski")
    assert mb.settled(made[0]) and made[0]["confirmed_by"] == "Marcin Jakubowski"


def test_merge_keeps_answers_and_can_repeat():
    answered = wall()
    first = mb.queue(answered)[0]
    mb.answer(answered, first["id"], "A wall frame.", "Marcin Jakubowski")
    fresh = wall()
    mb.add_statement(fresh, "parts", "Three studs and two plates.", "draft")
    once = mb.dump(mb.merge(answered, fresh))
    assert mb.dump(mb.merge(answered, fresh)).replace(answered["updated"], "") == once.replace(answered["updated"], "")
    assert {s["field"] for s in answered["statements"]} == {"boundary", "what", "parts"}
    assert mb.validate(answered) == []


def test_skip_park_retract_and_wikitext(tmp_path):
    brief = wall()
    asked = mb.queue(brief)
    mb.set_aside(brief, asked[0]["id"], "skipped")
    mb.set_aside(brief, asked[1]["id"], "parked", note="Ask the framing lead.")
    assert asked[0]["id"] not in {q["id"] for q in mb.queue(brief)}
    assert brief["parking_lot"][0]["note"] == "Ask the framing lead."
    mb.retract(brief, brief["statements"][0]["id"], "Marcin Jakubowski", "Registry scope is out of date.")
    assert mb.by_field(brief)["boundary"] == []
    text = mb.to_wikitext(brief)
    assert "== Module brief ==" in text and "=== Open questions ===" in text
    mb.save(brief, tmp_path)
    assert mb.load("ICHL-015", tmp_path)["key"] == "ICHL-015"
    assert mb.validate({"format": mb.FORMAT, "key": "ICHL-15", "title": "x"}) == ["key must be ICHL-NNN or family:<slug>"]


def test_wikitext_keeps_typed_text_inert():
    brief = wall()
    first = mb.queue(brief)[0]
    hostile = ("A frame.\n{{Delete}} [[Main Page|x]] </no</nowiki>wiki><script>alert(1)</script> "
               "__NOTOC__ ~~~~ https://evil.example/x ''bold'' &#123;")
    mb.answer(brief, first["id"], hostile, "Eve ]] {{X}} <b>", expert=False)
    text = mb.to_wikitext(brief)
    import re
    typed = [line for line in text.splitlines() if "Eve" in line or "A frame" in line]
    assert typed
    for line in typed:
        body = line.split("'''", 2)[-1] if line.startswith("*") else line[1:]
        body = body.replace("<small>", "").replace("</small>", "").replace(" ''(unconfirmed)''", "")
        plain = re.sub(r"&#\d+;", "", body)
        assert not re.search(r"[{}\[\]|<>~_'&;#]|://", plain), line
    assert "&#60;script&#62;" in text and "&#38;&#35;123&#59;" in text
    assert all(line.startswith(("*", "#", "=", "'")) or not line for line in text.splitlines())
    bad = wall()
    bad["statements"][0]["sources"][0]["url"] = "javascript:alert(1)"
    assert any("http(s)" in problem for problem in mb.validate(bad))
    bad["statements"][0]["sources"][0]["url"] = "https://x.org/a b]] {{T}}"
    assert mb.validate(bad)


def test_a_family_starts_by_asking_whether_the_grouping_is_right():
    entry = {"key": "family:stairs", "title": "Stairs", "why": "Stringers, treads and rails cut to one rise and run.",
             "members": ["ICHL-197", "ICHL-022"]}
    brief = mb.family_brief(entry, {"ICHL-022": "Stairs", "ICHL-197": "Stair Finish"})
    assert mb.validate(brief) == [] and brief["members"] == ["ICHL-022", "ICHL-197"]
    first, second = mb.queue(brief)[:2]
    assert (first["kind"], first["field"], second["kind"], second["field"]) == ("confirm", "what", "confirm", "boundary")
    assert "Stairs, Stair Finish" in second["prompt"]
    assert mb.coverage(brief)["first_done"] == 0          # a proposal settles nothing
    mb.answer(brief, first["id"], "Yes.", "Marcin Jakubowski")
    assert mb.coverage(brief)["first_done"] == 1
