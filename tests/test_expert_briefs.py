"""The expert interview: answers stored as revisions, family inheritance, model tidying kept honest."""
from contextlib import closing
import json
import os
from pathlib import Path
import sys
import types

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import expert_briefs as eb
import module_brief as mb

author = eb.author
MARCIN = "Marcin Jakubowski"


@pytest.fixture(autouse=True)
def isolate(tmp_path, monkeypatch):
    monkeypatch.setenv("STUDIO_AUTHORING_DB", str(tmp_path / "briefs.sqlite3"))
    for key in list(os.environ):
        if key.startswith("STUDIO_LLM_"):
            monkeypatch.delenv(key)
    briefs = tmp_path / "briefs"
    briefs.mkdir()
    monkeypatch.setattr(mb, "BRIEFS", briefs)
    monkeypatch.delitem(sys.modules, "brief_packet", raising=False)
    return briefs


def model_on(monkeypatch):
    monkeypatch.setenv("STUDIO_LLM_BASE_URL", "http://model.test/v1")
    monkeypatch.setenv("STUDIO_LLM_MODEL", "test-model")


def call(method, path, body=None, query="", reviewer=True, label=MARCIN, model=None, account="local"):
    with closing(author.connect()) as db:
        return eb.dispatch(db, method, path, query, body or {}, account, reviewer, label, model)


def view(key="ICHL-015", **kw):
    return call("GET", "/api/briefs/" + key, **kw)


def answer(state, text, question=None, **kw):
    question = question or state["queue"][0]
    return call("POST", "/api/briefs/%s/answer" % state["key"],
                {"version": state["version"], "question_id": question["id"], "text": text}, **kw)


def write_families(briefs, members=("ICHL-015",)):
    (briefs / "families.json").write_text(json.dumps({"families": [
        {"key": "family:light-frame-panel", "title": "Light-frame panels", "members": list(members)}]}))


def test_registry_module_has_a_fresh_brief_that_is_not_stored():
    state = view()
    assert state["version"] == 0 and state["family"] is None
    assert state["brief"]["title"] == author.registry_entries()["ICHL-015"]["title"]
    assert state["brief"]["statements"][0]["field"] == "boundary"
    assert state["queue"][0]["field"] == "what" and state["model"] is False
    with closing(author.connect()) as db:
        assert db.execute("SELECT COUNT(*) FROM expert_briefs").fetchone()[0] == 0
    for bad in ("ICHL-999", "family:nothing-here", "nonsense"):
        with pytest.raises(author.RequestError) as err:
            view(bad)
        assert err.value.status == 404


def test_reviewer_answer_is_expert_and_bumps_the_version():
    state = view()
    asked = state["queue"][0]
    after = answer(state, "The structural frame of one wall panel.")
    assert after["version"] == 1 and after["tidied"] is False and after["follow_up"] is None
    made = [s for s in after["brief"]["statements"] if s["id"] in after["recorded"]]
    assert made[0]["status"] == "expert" and made[0]["by"] == MARCIN
    assert asked["id"] not in {q["id"] for q in after["queue"]}
    assert view()["version"] == 1
    with closing(author.connect()) as db:
        row = db.execute("SELECT * FROM expert_briefs WHERE key='ICHL-015'").fetchone()
    assert (row["version"], row["action"], row["label"], row["account"]) == (1, "answer", MARCIN, "local")


def test_contributor_answer_is_a_draft_waiting_for_confirmation():
    state = view(reviewer=False, label="Builder One")
    after = answer(state, "A wall frame.", reviewer=False, label="Builder One")
    made = next(s for s in after["brief"]["statements"] if s["id"] == after["recorded"][0])
    assert made["status"] == "draft"
    assert any(q["kind"] == "confirm" and made["id"] in q["about"] for q in after["queue"])


def test_stale_version_is_refused():
    state = view()
    answer(state, "A wall frame.")
    with pytest.raises(author.RequestError) as err:
        answer(state, "Another frame.", question=state["queue"][1])
    assert err.value.status == 409


def test_set_aside_parks_with_a_note():
    state = view()
    asked = state["queue"][0]
    after = call("POST", "/api/briefs/ICHL-015/set-aside",
                 {"version": 0, "question_id": asked["id"], "state": "parked", "note": "Ask the framing lead."})
    assert after["version"] == 1 and asked["id"] not in {q["id"] for q in after["queue"]}
    assert after["brief"]["parking_lot"][0]["note"] == "Ask the framing lead."
    with pytest.raises(author.RequestError):
        call("POST", "/api/briefs/ICHL-015/set-aside", {"version": 1, "question_id": asked["id"], "state": "gone"})


def test_retract_is_for_reviewers_or_the_speaker():
    state = view(reviewer=False, label="Builder One")
    state = answer(state, "A wall frame.", reviewer=False, label="Builder One")
    mine = state["recorded"][0]
    registry = state["brief"]["statements"][0]["id"]
    with pytest.raises(author.RequestError) as err:
        call("POST", "/api/briefs/ICHL-015/retract", {"version": 1, "statement_id": registry},
             reviewer=False, label="Builder One")
    assert err.value.status == 403
    with pytest.raises(author.RequestError) as err:
        call("POST", "/api/briefs/ICHL-015/retract", {"version": 1, "statement_id": mine},
             reviewer=False, label="Builder Two", account="two")
    assert err.value.status == 403
    # The same display name on another account is still another person.
    with pytest.raises(author.RequestError) as err:
        call("POST", "/api/briefs/ICHL-015/retract", {"version": 1, "statement_id": mine},
             reviewer=False, label="Builder One", account="impostor")
    assert err.value.status == 403
    assert view(reviewer=False, label="Builder One", account="impostor")["yours"] == []
    assert state["yours"] == [mine]
    state = call("POST", "/api/briefs/ICHL-015/retract", {"version": 1, "statement_id": mine, "reason": "Wrong module."},
                 reviewer=False, label="Builder One")
    assert next(s for s in state["brief"]["statements"] if s["id"] == mine)["retracted"] is True
    state = call("POST", "/api/briefs/ICHL-015/retract", {"version": 2, "statement_id": registry})
    assert state["by_field"]["boundary"] == [] and state["version"] == 3


def test_family_from_families_json_is_inherited(isolate):
    write_families(isolate)
    family = view("family:light-frame-panel")
    assert family["brief"]["members"] == ["ICHL-015"] and family["version"] == 0
    joints = next(q for q in family["queue"] if q["field"] == "joints")
    answer(family, "Three inch screws, two per stud end.", question=joints)
    state = view()
    assert state["brief"]["family"] == "family:light-frame-panel"
    assert state["by_field"]["joints"][0]["inherited"] == "family:light-frame-panel"
    assert "joints" not in {q["field"] for q in state["queue"]}


def test_stored_revision_merges_a_newer_committed_file(isolate):
    state = answer(view(), "The structural frame of one wall panel.")
    kept = state["recorded"][0]
    committed = mb.new_brief("ICHL-015", "Wall Framing", registry_revision=339153)
    mb.add_statement(committed, "parts", "Three studs and two plates.", "sourced", sources=[
        {"title": "Wall Framing", "revid": 5, "url": "https://wiki.opensourceecology.org/index.php?oldid=5",
         "quote": "three studs"}])
    mb.save(committed, isolate)
    state = view()
    texts = {s["field"]: s["id"] for s in state["brief"]["statements"]}
    assert state["version"] == 1 and kept in {s["id"] for s in state["brief"]["statements"]} and "parts" in texts
    with closing(author.connect()) as db:
        stored = json.loads(db.execute("SELECT state FROM expert_briefs").fetchone()[0])
    assert "parts" not in {s["field"] for s in stored["statements"]}


def test_model_tidy_is_accepted(monkeypatch):
    model_on(monkeypatch)
    seen = []

    def model(base, payload):
        seen.append(payload)
        return {"statements": [{"field": "what", "text": "The frame of one 4 ft wall panel."}], "follow_up": None}

    state = view(model=model)
    assert state["model"] is True
    after = answer(state, "It's the frame of one 4 foot wall panel.", model=model)
    made = next(s for s in after["brief"]["statements"] if s["id"] == after["recorded"][0])
    assert after["tidied"] is True and made["text"] == "The frame of one 4 ft wall panel."
    assert made["verbatim"] == "It's the frame of one 4 foot wall panel."
    assert seen[0]["model"] == "test-model" and seen[0]["temperature"] <= 0.2


@pytest.mark.parametrize("reply", [
    {"statements": [{"field": "what", "text": "The frame of one 48 in wall panel."}]},
    {"statements": [{"field": "nope", "text": "The frame."}]},
    {"statements": [{"field": "what", "text": "x" * 601}]},
    "junk",
])
def test_model_tidy_is_rejected_when_it_strays(monkeypatch, reply):
    model_on(monkeypatch)
    after = answer(view(), "It's the frame of one 4 foot wall panel.", model=lambda base, payload: reply)
    made = next(s for s in after["brief"]["statements"] if s["id"] == after["recorded"][0])
    assert after["tidied"] is False and made["text"] == "It's the frame of one 4 foot wall panel."


def test_model_failure_falls_back(monkeypatch):
    model_on(monkeypatch)

    def broken(base, payload):
        raise OSError("down")

    after = answer(view(), "A wall frame.", model=broken)
    assert after["tidied"] is False and after["version"] == 1


def test_tidy_can_be_turned_off(monkeypatch):
    model_on(monkeypatch)
    calls = []
    state = view()
    after = call("POST", "/api/briefs/ICHL-015/answer",
                 {"version": 0, "question_id": state["queue"][0]["id"], "text": "A wall frame.", "tidy": False},
                 model=lambda base, payload: calls.append(1))
    assert after["tidied"] is False and calls == []


def test_follow_up_is_stored_once_and_never_chained(monkeypatch):
    model_on(monkeypatch)

    def model(base, payload):
        return {"statements": [{"field": "what", "text": "A wall frame."}],
                "follow_up": "Which wall: exterior or interior?"}

    state = view()
    asked = state["queue"][0]
    after = answer(state, "A wall frame.", model=model)
    follow = after["follow_up"]
    assert follow["follow_of"] == asked["id"] and follow["why"] == "Follow-up to your last answer."
    assert follow["kind"] == "gap" and follow["id"] in {q["id"] for q in after["queue"]}
    again = answer(after, "Exterior.", question=follow, model=model)
    assert again["follow_up"] is None and again["tidied"] is True
    assert sum(1 for q in again["brief"]["questions"] if q.get("follow_of")) == 1


def test_import_uses_brief_packet(monkeypatch):
    applied = []

    def parse_answers(text):
        return {"key": text.split()[0], "problems": ["line 3 had no question id"], "answers": []}

    def apply_answers(brief, parsed, *, by, expert, family):
        applied.append((by, expert))
        mb.add_statement(brief, "what", "Imported answer.", "expert", by=by)

    stub = types.ModuleType("brief_packet")
    stub.parse_answers, stub.apply_answers = parse_answers, apply_answers
    stub.packet = lambda brief, family: "PACKET " + brief["key"]
    monkeypatch.setitem(sys.modules, "brief_packet", stub)
    with pytest.raises(author.RequestError):
        call("POST", "/api/briefs/ICHL-015/import", {"version": 0, "text": "ICHL-016 answers"})
    after = call("POST", "/api/briefs/ICHL-015/import", {"version": 0, "text": "ICHL-015 answers"})
    assert after["version"] == 1 and after["problems"] == ["line 3 had no question id"]
    assert applied == [(MARCIN, True)]
    assert call("GET", "/api/briefs/ICHL-015/export", query="format=packet") == {"text": "PACKET ICHL-015"}


def test_import_without_brief_packet_is_501(monkeypatch):
    monkeypatch.setitem(sys.modules, "brief_packet", None)
    with pytest.raises(author.RequestError) as err:
        call("POST", "/api/briefs/ICHL-015/import", {"version": 0, "text": "ICHL-015"})
    assert err.value.status == 501


def test_export_wiki_and_json():
    answer(view(), "The structural frame of one wall panel.")
    assert call("GET", "/api/briefs/ICHL-015/export", query="format=json")["brief"]["key"] == "ICHL-015"
    text = call("GET", "/api/briefs/ICHL-015/export", query="format=wiki")["text"]
    assert "== Module brief ==" in text and "The structural frame of one wall panel." in text
    with pytest.raises(author.RequestError):
        call("GET", "/api/briefs/ICHL-015/export", query="format=pdf")


def test_catalog_lists_every_registry_module_and_family(isolate):
    write_families(isolate)
    answer(view(), "The structural frame of one wall panel.")
    listing = call("GET", "/api/briefs")
    rows = {row["key"]: row for row in listing["briefs"]}
    assert set(author.registry_entries()) <= set(rows)
    assert rows["family:light-frame-panel"]["is_family"] and rows["family:light-frame-panel"]["members"] == 1
    wall = rows["ICHL-015"]
    assert wall["stored"] and wall["family"] == "family:light-frame-panel" and wall["coverage"]["expert"] == 1
    assert rows["ICHL-016"]["stored"] is False and rows["ICHL-016"]["updated"] is None
    assert listing["fields"] == mb.CATALOG["fields"] and listing["can_confirm"] is True


class FakeHandler:
    def __init__(self, path):
        self.path = path
        self.sent = None

    def json_response(self, status, value):
        self.sent = (status, value)


def test_handle_maps_errors_to_status():
    with closing(author.connect()) as db:
        handler = FakeHandler("/api/briefs/family%3Alight-frame-panel")
        eb.handle(handler, db, "GET", None)
        assert handler.sent[0] == 404
        handler = FakeHandler("/api/briefs/ICHL-015/set-aside")
        eb.handle(handler, db, "POST", {"version": 0, "question_id": "q-missing", "state": "skipped"})
        assert handler.sent[0] == 400
        handler = FakeHandler("/api/briefs/ICHL-015/export?format=wiki")
        eb.handle(handler, db, "GET", None)
        assert handler.sent[0] == 200 and "Module brief" in handler.sent[1]["text"]
