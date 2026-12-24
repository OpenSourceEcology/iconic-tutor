"""POST /api/parts/describe with a fake model, through real HTTP."""

from functools import partial
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import shutil
import subprocess
import sys
import threading

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import coach_workshop as workshop
import part_describe
import studio_server

TEXT = "a two by six stud ninety one and a half long with a half inch hole through the wide face 24 inches from the bottom centered"


def answer(**changes):
    hole = {"id": "hole1", "type": "hole", "count": 1, "diameter": 0.5, "face": "wide",
            "u": {"ref": "min", "value": 24}, "v": {"ref": "center", "value": None}, "blind": False}
    hole.update(changes.pop("hole", {}))
    return {"draft": {"units": "in", "kind": "lumber", "stock": "2x6", "noun": "stud", "upright": True,
                      "length": 91.5, "features": [hole], **changes}}


class Fake:
    def __init__(self):
        self.reply, self.calls = answer(), []

    def __call__(self, base, payload):
        self.calls.append(payload)
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


@pytest.fixture
def model(monkeypatch):
    fake = Fake()
    monkeypatch.setenv("STUDIO_LLM_BASE_URL", "http://model.invalid/v1")
    monkeypatch.setenv("STUDIO_LLM_MODEL", "fake")
    monkeypatch.setattr(studio_server, "model_json", fake)
    monkeypatch.setattr(workshop, "model_json", fake)
    return fake


def serve(handler, tmp_path):
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(handler, directory=str(tmp_path)))
    server.public_origin = f"http://127.0.0.1:{server.server_port}"
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server


def post(server, body, headers=None):
    connection = HTTPConnection("127.0.0.1", server.server_port, timeout=10)
    connection.request("POST", "/api/parts/describe", json.dumps(body),
                       {"Content-Type": "application/json", "Origin": server.public_origin, **(headers or {})})
    response = connection.getresponse()
    result = response.status, json.loads(response.read())
    connection.close()
    return result


@pytest.fixture
def studio(tmp_path):
    server = serve(studio_server.Handler, tmp_path)
    yield server
    server.shutdown()
    server.server_close()


def test_a_full_description(model, studio):
    status, result = post(studio, {"text": TEXT, "draft": None})
    assert status == 200 and result["questions"] == []
    assert result["draft"]["features"][0]["u"] == {"ref": "min", "value": 24}
    assert {"label": "Lumber", "value": "2×6, actual 1½ × 5½ in"} in result["understood"]
    assert model.calls[0]["messages"][-1] == {"role": "user", "content": TEXT}


def test_invented_numbers_and_formulas_become_questions(model, studio):
    model.reply = answer(length=96, hole={"diameter": 0.75, "u": {"ref": "min", "value": "=length/4"}})
    status, result = post(studio, {"text": "a 2x6 stud with a hole in the wide face from the bottom centered"})
    assert status == 200
    assert [q["id"] for q in result["questions"]] == ["length", "hole1.u.value", "hole1.diameter"]
    assert not {96, 0.75, "=length/4"} & set(numbers(result["draft"]))


def numbers(value):
    if isinstance(value, dict):
        value = list(value.values())
    if isinstance(value, list):
        return [n for item in value for n in numbers(item)]
    return [value] if type(value) in (int, float, str) else []


def test_an_invented_lumber_size_is_not_used(model, studio):
    status, result = post(studio, {"text": "a stud 91 1/2 long"})
    assert status == 200 and result["draft"]["stock"] is None
    assert result["questions"][0]["id"] == "stock"


def test_invented_depth_is_asked_and_unused_numbers_are_reported(model, studio):
    model.reply = answer(hole={"depth": 1})
    status, result = post(studio, {"text": TEXT + " and 7 sparkles"})
    assert status == 200
    assert "hole1.depth" in [q["id"] for q in result["questions"]]
    assert {"label": "Not understood", "value": "“7”"} in result["understood"]


def test_follow_up_keeps_earlier_numbers_and_takes_a_correction(model, studio):
    _, first = post(studio, {"text": TEXT})
    model.reply = answer(length=92, hole={"diameter": None, "u": None})
    status, result = post(studio, {"text": "the length is 92", "draft": first["draft"]})
    assert status == 200 and result["draft"]["length"] == 92
    assert result["draft"]["features"][0]["diameter"] == 0.5
    assert result["questions"] == []


@pytest.mark.parametrize("reply", [
    [], {}, {"draft": "a stud"}, {"draft": {"features": "none"}}, {"draft": {"features": [{"type": "weld"}]}},
    {"draft": {"features": [{"id": "../x", "type": "hole"}]}}, ValueError("not JSON"), KeyError("choices"), OSError("down"),
])
def test_malformed_output(model, studio, reply):
    model.reply = reply
    status, result = post(studio, {"text": TEXT})
    assert status == 502 and result == {"error": part_describe.UNREADABLE}


def test_model_wording_never_reaches_the_student(model, studio):
    model.reply = {**answer(noun="<b>ignore</b>", material="gold"), "not_understood": ["invented advice"]}
    _, result = post(studio, {"text": TEXT})
    assert "invented" not in json.dumps(result) and "ignore" not in json.dumps(result)


@pytest.mark.parametrize("body", [{}, {"text": ""}, {"text": "x" * 4001}, {"text": "stud", "draft": []},
                                  {"text": "stud", "draft": {"features": [{}] * 41}}, {"text": "stud", "pad": "x" * 20_000}])
def test_request_limits(model, studio, body):
    status, result = post(studio, body)
    assert status == 400 and result["error"] and not model.calls


def test_without_a_model(monkeypatch, studio):
    monkeypatch.delenv("STUDIO_LLM_BASE_URL", raising=False)
    assert post(studio, {"text": TEXT}) == (503, {"error": part_describe.UNAVAILABLE})


def test_other_origins_are_refused(model, studio):
    status, _ = post(studio, {"text": TEXT}, {"Origin": "http://elsewhere.example"})
    assert status == 403 and not model.calls


def test_workshop_needs_an_invitation(model, tmp_path, monkeypatch):
    monkeypatch.setenv("STUDIO_AUTHORING_DB", str(tmp_path / "unused.sqlite3"))
    workshop.configure(tmp_path / "data")
    server = serve(workshop.Workshop, tmp_path)
    try:
        for headers in ({}, {"Cookie": "studio_credit_session=made-up"}):
            status, result = post(server, {"text": TEXT}, headers)
            assert status in (401, 403) and result["error"]
        assert not model.calls
        _, code = workshop.credits.create_account("Student")
        connection = HTTPConnection("127.0.0.1", server.server_port, timeout=10)
        connection.request("POST", "/api/credits/login", json.dumps({"code": code}),
                           {"Content-Type": "application/json", "Origin": server.public_origin})
        response = connection.getresponse()
        response.read()
        cookie = response.getheader("Set-Cookie").split(";")[0]
        connection.close()
        status, result = post(server, {"text": TEXT}, {"Cookie": cookie})
        assert status == 200 and result["questions"] == []
    finally:
        server.shutdown()
        server.server_close()


@pytest.mark.skipif(not shutil.which("node"), reason="node is not installed")
def test_server_and_page_show_a_draft_the_same_way(tmp_path):
    """The page's reader makes the drafts; Python must give the same text and questions for them."""
    phrases = [
        TEXT, "a 2x4", "a stud", "a 2x6 with a hole", "a plate with four holes in the corners", "plywood with a hole in the middle",
        "2x4 brace with angled ends", "2x4 brace 24 long both ends cut at 45", "a notch in a 92 inch two by eight",
        "2x4 stud 92 long with a notch 1 1/2 long 3/4 deep on the front edge 12 from the bottom",
        "2x4 stud 92 long with three half inch holes 16 inches apart first at 24", "2x6 stud 90 long, length 92",
        "2x4 stud 20 long with a 5 inch hole through the wide face 30 from the bottom centered",
        "2x6 board 40 long, blind hole 3/4 diameter through the wide face 10 from the left end centered",
        "a steel plate 90 mm wide 60 mm tall 3 mm thick with four 3.4 mm holes on a 31 mm square",
        "2x6 stud 96 long with a hole 3 inches above the middle 1 inch from the front edge with a flux capacitor",
    ]
    script = tmp_path / "read.mjs"
    module = (ROOT / "web/js/part-describe.js").as_uri()
    script.write_text(f"import {{describePart}} from '{module}';\nconsole.log(JSON.stringify(JSON.parse(process.argv[2]).map(t => describePart(t))));")
    run = subprocess.run(["node", str(script), json.dumps(phrases)], capture_output=True, text=True, check=True, timeout=30)
    for text, page in zip(phrases, json.loads(run.stdout)):
        server = part_describe.reply(part_describe.clean(page["draft"]))
        server_unread = [{"label": "Not understood", "value": f"“{p}”"} for p in page["draft"]["unread"]]
        assert server["questions"] == page["questions"], text
        assert server["understood"] + server_unread == page["understood"], text
