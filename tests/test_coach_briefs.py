"""The coach teaches from a module's brief when one exists, and exactly as before when it does not."""
from contextlib import closing
import json
import os
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import expert_briefs as eb
import module_brief as mb
import studio_coach as app

author = app.author
MARCIN = "Marcin Jakubowski"


@pytest.fixture(autouse=True)
def isolate(tmp_path, monkeypatch):
    monkeypatch.setenv("STUDIO_AUTHORING_DB", str(tmp_path / "coach.sqlite3"))
    for prefix in ("STUDIO_LLM_", "STUDIO_FRONTIER_"):
        for key in list(os.environ):
            if key.startswith(prefix):
                monkeypatch.delenv(key)
    briefs = tmp_path / "briefs"
    briefs.mkdir()
    monkeypatch.setattr(mb, "BRIEFS", briefs)
    return briefs


def create(module="ICHL-016"):
    with closing(author.connect()) as db:
        project = author.create(db, {"name": "Workbench", "module_id": module})
    return app.dispatch("GET", "/api/coach/projects/" + project["id"], None, None)


def post(state, op, **values):
    return app.dispatch("POST", "/api/coach/projects/" + state["project"]["id"] + "/" + op,
                        {"version": state["project"]["version"], **values}, None, "test-cookie")


def brief_call(method, key, action=None, body=None):
    path = "/api/briefs/" + key + ("/" + action if action else "")
    with closing(author.connect()) as db:
        return eb.dispatch(db, method, path, "", body or {}, "local", True, MARCIN, None)


def tell(key, field, text):
    state = brief_call("GET", key)
    question = next(q for q in state["queue"] if q["field"] == field)
    return brief_call("POST", key, "answer", {"version": state["version"], "question_id": question["id"], "text": text})


def generic(module="ICHL-016"):
    wiki = {"label": "Open the module page", "url": f"{author.WIKI}/wiki/{module}"}
    return [{**row, "resources": [wiki, *row["resources"]]} for row in app.MODULE_INTAKE]


def lesson(state, key):
    return next(row for row in state["lessons"] if row["id"] == key)


def test_registry_only_brief_leaves_generic_lessons_unchanged():
    state = create()
    assert state["lessons"] == generic()
    assert state["lesson"] == generic()[0]
    assert not any(s["kind"] == "brief" for s in state["sources"])


def test_expert_answer_becomes_a_known_fact_and_the_next_gap_becomes_the_prompt():
    tell("ICHL-016", "parts", "Two jambs, a header and a sill, all 2x6 lumber.")
    state = post(create(), "lesson", lesson_id="geometry")
    geometry = lesson(state, "geometry")
    base = next(row for row in generic() if row["id"] == "geometry")
    assert geometry["steps"][0] == f"Known: Pieces: Two jambs, a header and a sill, all 2x6 lumber. ({MARCIN})"
    assert geometry["steps"][1:] == base["steps"]
    assert geometry["prompt"] == mb.FIELDS["variants"]["ask"]
    assert state["lesson"]["steps"][0].startswith("Known: Pieces:")
    assert lesson(state, "connections") == next(row for row in generic() if row["id"] == "connections")
    assert state["brief"]["first_done"] == 2 and state["brief"]["first_total"] == 8


def test_evidence_lists_brief_sources_first_with_the_coach_source_shape():
    tell("ICHL-016", "parts", "Two jambs, a header and a sill.")
    state = post(create(), "lesson", lesson_id="geometry")
    first = state["sources"][0]
    statement = next(s for s in brief_call("GET", "ICHL-016")["brief"]["statements"] if s["field"] == "parts")
    assert set(first) == {"id", "kind", "title", "url", "revision", "excerpt"}
    assert first["id"] == "brief-" + statement["id"] and first["kind"] == "brief"
    assert first["title"] == f"Pieces · {MARCIN}, {statement['at'][:10]}"
    assert first["url"] == "extract.html?key=ICHL-016" and first["revision"] == statement["id"]
    assert first["excerpt"] == "Two jambs, a header and a sill."
    assert any(s["kind"] == "source" for s in state["sources"][1:])
    reply = post(state, "message", text="What should I measure first?")
    assert "Known: Pieces" in reply["messages"][-1]["text"]


def test_sourced_statements_follow_expert_ones_and_are_capped(isolate):
    brief = mb.new_brief("ICHL-016", author.registry_entries()["ICHL-016"]["title"])
    url = "https://wiki.opensourceecology.org/index.php?oldid=7"
    for n in range(7):
        mb.add_statement(brief, "dimensions", f"Rough opening dimension {n}.", "sourced",
                         sources=[{"title": "Window page", "url": url, "quote": f"dimension {n}"}])
    mb.save(brief, isolate)
    tell("ICHL-016", "variants", "One window size for now.")
    state = post(create(), "lesson", lesson_id="geometry")
    refs = [s for s in state["sources"] if s["kind"] == "brief"]
    assert len(refs) == 6 and refs[0]["title"].startswith("Versions we build · ")
    assert refs[1]["title"] == "Dimensions that matter · Window page" and refs[1]["url"] == url
    steps = [s for s in lesson(state, "geometry")["steps"] if s.startswith("Known: ")]
    assert len(steps) == 4 and steps[0].startswith("Known: Versions we build:")
    assert steps[1] == "Known: Dimensions that matter: Rough opening dimension 0. (Window page)"


def test_family_statements_are_inherited(isolate):
    (isolate / "families.json").write_text(json.dumps({"families": [
        {"key": "family:openings", "title": "Openings", "members": ["ICHL-016"]}]}))
    tell("family:openings", "joints", "Three inch screws, two per jamb end.")
    state = post(create(), "lesson", lesson_id="connections")
    connections = lesson(state, "connections")
    assert connections["steps"][0] == f"Known: What fastens to what: Three inch screws, two per jamb end. ({MARCIN})"
    assert state["sources"][0]["kind"] == "brief" and state["sources"][0]["excerpt"].startswith("Three inch screws")


def test_welcome_uses_module_level_fields():
    tell("ICHL-016", "what", "The framed opening that holds one window.")
    state = create()
    welcome = lesson(state, "welcome")
    assert welcome["steps"][0] == f"Known: What it is: The framed opening that holds one window. ({MARCIN})"
    assert welcome["prompt"] == mb.FIELDS["best_source"]["ask"]
    assert not any("Registry" in step for step in welcome["steps"])


def test_ichl_015_lessons_are_unchanged():
    tell("ICHL-015", "parts", "Three studs and two plates.")
    with closing(author.connect()) as db:
        assert app.lessons_for({"module_id": "ICHL-015"}, db) is app.LESSONS
        assert app.brief_sources(db, {"module_id": "ICHL-015"}, "geometry") == []
        assert app.brief_summary(db, {"module_id": "ICHL-015"})["first_done"] == 2


@pytest.mark.parametrize("content", ["{not json", json.dumps({"format": "ose-module-brief/1", "key": "ICHL-016"}),
                                     json.dumps({"format": "wrong"})])
def test_corrupt_brief_leaves_the_coach_as_it_was(isolate, content):
    (isolate / "ICHL-016.json").write_text(content)
    state = post(create(), "lesson", lesson_id="geometry")
    assert state["lessons"] == generic() and state["brief"] is None
    assert not any(s["kind"] == "brief" for s in state["sources"])
    assert post(state, "message", text="Where do I start?")["messages"][-1]["mode"] == "guided"


def test_brief_loading_errors_never_escape(monkeypatch):
    def broken(db, key):
        raise RuntimeError("storage gone")
    monkeypatch.setattr(eb, "current", broken)
    state = create()
    assert state["lessons"] == generic() and state["brief"] is None


def test_view_carries_the_brief_summary():
    state = create()
    assert state["brief"] == {"key": "ICHL-016", "ready": False, "first_done": 1, "first_total": 8,
                              "open": state["brief"]["open"], "url": "extract.html?key=ICHL-016"}
    assert state["brief"]["open"] > 0
