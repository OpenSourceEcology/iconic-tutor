"""Exercise invited workshop participants through real HTTP with isolated sessions."""
from contextlib import closing
from functools import partial
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
import sys
from threading import Thread
from zipfile import ZipFile

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import coach_workshop as workshop


class Participant:
    def __init__(self, server):
        self.server = server
        self.cookie = ""

    def request(self, target, body=None, expected=200, origin=None):
        host, port = self.server.server_address
        headers = {"Origin": origin or self.server.public_origin}
        if self.cookie:
            headers["Cookie"] = self.cookie
        if body is not None:
            headers["Content-Type"] = "application/json"
        with closing(HTTPConnection(host, port, timeout=10)) as connection:
            connection.request("GET" if body is None else "POST", target,
                               None if body is None else json.dumps(body), headers)
            response = connection.getresponse()
            data = response.read()
            assert response.status == expected, (target, response.status, data[:250])
            assert response.getheader("Cache-Control") == "no-store"
            cookie = response.getheader("Set-Cookie")
            if cookie:
                self.cookie = cookie.split(";", 1)[0]
            if response.getheader("Content-Type").startswith("application/json"):
                return json.loads(data)
            return data

    def sign_in(self, name):
        _, code = workshop.credits.create_account(name)
        result = self.request("/api/credits/login", {"code": code})
        assert result["account_label"] == name
        assert self.cookie
        return self


@pytest.fixture
def server(tmp_path, monkeypatch):
    # configure() selects the workshop DB even if the shell has a personal Studio DB.
    monkeypatch.setenv("STUDIO_AUTHORING_DB", str(tmp_path / "unused.sqlite3"))
    monkeypatch.delenv("STUDIO_FREECAD_PYTHON", raising=False)
    monkeypatch.delenv("STUDIO_PUBLIC_ORIGIN", raising=False)
    workshop.configure(tmp_path / "workshop")
    cad = tmp_path / "cad"
    tool = cad / "ichl_wall"
    (tool / "instances").mkdir(parents=True)
    (tool / "instances" / "OC16.json").write_text('{"module_id":"ICHL-015","spacing_in":16}')
    (tool / "catalog.json").write_text('{"module_id":"ICHL-015"}')
    # Make a small configuration-specific file so historical download contents can be checked.
    (tool / "__main__.py").write_text("""
import json, sys
from pathlib import Path
instance = json.loads(Path(sys.argv[sys.argv.index('--instance')+1]).read_text())
out = Path(sys.argv[sys.argv.index('--out')+1])
out.mkdir()
(out / 'drawing.svg').write_text('<svg><title>OC' + str(instance['spacing_in']) + '</title></svg>')
(out / 'manifest.json').write_text(json.dumps({'module_id':'ICHL-015','variant':'OC'+str(instance['spacing_in']),
    'workstreams':[{'id':'drawings','status':'ready_for_review' if instance['spacing_in']==16 else 'invalid','files':['drawing.svg'],
    'checks':[{'name':'Target stud exists','passed':instance['spacing_in']==16}],
    'gaps':[] if instance['spacing_in']==16 else ['Select the OC24 stud.']}]}))
""")
    monkeypatch.setenv("STUDIO_ICONIC_ROOT", str(cad))
    handler = partial(workshop.Workshop, directory=str(workshop.WEB))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as service:
        service.public_origin = f"http://127.0.0.1:{service.server_port}"
        thread = Thread(target=service.serve_forever, daemon=True)
        thread.start()
        try:
            yield service
        finally:
            service.shutdown()
            thread.join(timeout=5)


PROJECTS = "/api/authoring/projects"


def create(account, name):
    return account.request(PROJECTS, {"name": name, "module_id": "ICHL-015"})


def test_participants_resume_only_their_own_workshop_projects(server):
    guest = Participant(server)
    guest.request(PROJECTS, expected=401)
    alice = Participant(server).sign_in("Contributor A")
    # Participants can have the same display name; membership follows their account.
    bob = Participant(server).sign_in("Contributor A")
    a_key = alice.request("/api/credits/status")["account_storage_id"]
    b_key = bob.request("/api/credits/status")["account_storage_id"]
    assert a_key != b_key
    assert "account_storage_id" not in guest.request("/api/credits/status")
    a = create(alice, "Alice wall")
    b = create(bob, "Bob wall")
    assert [row["id"] for row in alice.request(PROJECTS)["projects"]] == [a["id"]]
    assert [row["id"] for row in bob.request(PROJECTS)["projects"]] == [b["id"]]
    route = PROJECTS + "/" + a["id"]
    coach = "/api/coach/projects/" + a["id"]
    assert alice.request(coach)["project"]["name"] == "Alice wall"
    discussion = alice.request(coach + "/message", {"version":1, "text":"How do I document this module?", "mode":"guided"})
    assert discussion["project"]["version"] == 2
    assert any(message["text"] == "How do I document this module?" for message in discussion["messages"])
    assert not bob.request("/api/coach/projects/" + b["id"])["messages"]
    for path in (route, route + "/revisions/1", coach, route + "/package", route + "/wiki"):
        bob.request(path, expected=404)
        guest.request(path, expected=401)
    bob.request(route + "/save", {"version":2, "notes":{"geometry":"Bob's review"}}, expected=404)
    assert alice.request(route)["version"] == 2
    bob.request("/api/credits/logout", {})
    bob.request(PROJECTS + "/" + b["id"], expected=401)
    assert alice.request(coach)["project"]["id"] == a["id"]


def test_cross_origin_requests_leave_project_and_session_unchanged(server):
    account = Participant(server).sign_in("Participant")
    p = create(account, "Draft module")
    route = PROJECTS + "/" + p["id"]
    other_site = "https://another-site.example"
    account.request(route, expected=403, origin=other_site)
    account.request(route + "/save", {"version":1,"notes":{"drawings":"example"}}, expected=403, origin=other_site)
    account.request("/api/credits/logout", {}, expected=403, origin=other_site)
    assert account.request("/api/credits/status")["authenticated"]
    assert account.request(route)["version"] == 1


def test_exports_record_revision_and_old_generated_artifact_keeps_its_configuration(server):
    alice = Participant(server).sign_in("Author")
    bob = Participant(server).sign_in("Reviewer")
    p = create(alice, "Two wall configurations")
    route = PROJECTS + "/" + p["id"]
    first = alice.request(route + "/generate", {"version":p["version"]})
    artifact = next(row["url"] for row in first["build"]["artifacts"] if row["path"] == "drawing.svg")
    links = alice.request("/api/coach/projects/" + p["id"])["links"]
    first_exports = route + "/revisions/" + str(first["version"])
    assert links["package"] == first_exports + "/package"
    assert links["wiki"] == first_exports + "/wiki"
    archive = alice.request(links["package"])
    with ZipFile(BytesIO(archive)) as zipped:
        saved = json.loads(zipped.read("project.json"))
        assert saved["id"] == p["id"] and saved["version"] == first["version"]
        assert zipped.read("outputs/drawing.svg") == alice.request(artifact)
        assert f"Tutor project revision: {first['version']}".encode() in zipped.read("wiki-draft.wikitext")
    changed = alice.request(route + "/save", {"version":first["version"], "instance":{**first["instance"],"spacing_in":24}})
    alice.request(route + "/package", expected=409)
    second = alice.request(route + "/generate", {"version":changed["version"]})
    updated = next(row["url"] for row in second["build"]["artifacts"] if row["path"] == "drawing.svg")
    assert updated != artifact
    assert b"OC16" in alice.request(artifact)
    assert b"OC24" in alice.request(updated)
    assert alice.request(route + "/revisions/" + str(first["version"]))["instance"]["spacing_in"] == 16
    assert f"Tutor project revision: {second['version']}".encode() in alice.request(route + "/wiki")
    with ZipFile(BytesIO(alice.request(links["package"]))) as historical:
        assert json.loads(historical.read("project.json"))["version"] == first["version"]
        assert b"OC16" in historical.read("outputs/drawing.svg")
    assert f"Tutor project revision: {first['version']}".encode() in alice.request(links["wiki"])
    for download in (artifact, updated, route + "/package", route + "/wiki", links["package"], links["wiki"]):
        bob.request(download, expected=404)


def test_workshop_invited_reviewer_receives_submitted_build_snapshot_only(server, monkeypatch, capsys):
    from uuid import uuid4
    import studio_contributions as board

    queue = "/api/contributions/reviews"
    task = "/api/contributions/tasks/wall-fastening"
    owner = Participant(server).sign_in("Field volunteer")
    other = Participant(server).sign_in("Field volunteer")
    # Exercise the actual operator invitation option against the running workshop's DB.
    data_path = Path(workshop.os.environ["STUDIO_AUTHORING_DB"]).parent
    monkeypatch.setattr(
        sys, "argv", ["coach_workshop", "--data", str(data_path), "invite", "Lead reviewer", "--reviewer"]
    )
    workshop.main()
    code = capsys.readouterr().out.split("Private invitation ")[1].strip()
    reviewer = Participant(server)
    reviewer.request("/api/credits/login", {"code": code})
    assert reviewer.request(queue)["can_review"] and not owner.request(queue)["can_review"]
    Participant(server).request(queue, expected=401)

    project = create(owner, "Private building project")
    path = PROJECTS + "/" + project["id"]
    a = owner.request(path + "/generate", {"version": 1})
    instance = {**project["instance"], "spacing_in": 24}
    b = owner.request(
        path + "/save",
        {"version": a["version"], "instance": instance, "notes": {"geometry": "Private note from site."}},
    )
    built = owner.request(path + "/generate", {"version": b["version"]})
    token = uuid4().hex
    state = owner.request(
        task + "/claim",
        {
            "version": 0,
            "claim_token": token,
            "contributor": "Impersonated person",
            "project_id": project["id"],
        },
    )
    assert state["contributor"] == "Field volunteer"
    src = board.task_briefs()["wall-fastening"]["sources"][0]
    draft = {
        "task_id": "wall-fastening",
        "contributor": "Impersonated person",
        "kind": "answer",
        "text": "Proposed reading of site evidence.",
        "scope": "OC24 build test.",
        "source_ids": [src["id"]],
        "source_revisions": {src["id"]: src["revision"]},
        "additional_source": "https://example.org/site-photo/3",
    }
    other.request(task + "/submit", {"version": 1, "claim_token": token, "draft": draft}, expected=403)
    state = owner.request(task + "/submit", {"version": 1, "claim_token": token, "draft": draft})
    item = reviewer.request(queue)["reviews"][0]
    detail = queue + "/" + item["id"]
    submission = reviewer.request(detail)
    assert state["reviews"][0]["id"] == item["id"] and submission["can_decide"]
    assert (
        submission["effects"]["before_version"] == a["version"]
        and submission["effects"]["after_version"] == built["version"]
    )
    effects = submission["effects"]["workstreams"][0]
    assert effects["id"] == "drawings" and effects["changed_files"] == ["drawing.svg"]
    assert effects["checks"] == [{"name": "Target stud exists", "before": True, "after": False}]
    assert [effects["before_status"], effects["after_status"]] == ["ready_for_review", "invalid"]
    assert effects["gaps_before"] == [] and effects["gaps_after"] == ["Select the OC24 stud."]
    assert (
        submission["effects"]["metrics"][0]["before"] == "OC16"
        and submission["effects"]["metrics"][0]["after"] == "OC24"
    )
    assert (
        submission["sources"][0]["revision"] == src["revision"]
        and submission["draft"]["contributor"] == "Field volunteer"
    )
    for secret in ("Private building project", "Private note from site.", project["id"], code, token):
        assert secret not in json.dumps(submission)
    for private in (path, path + "/revisions/2", path + "/package", "/api/coach/projects/" + project["id"]):
        reviewer.request(private, expected=404)
    assert not other.request(queue)["reviews"] and other.request(task)["project_id"] is None
    other.request(detail, expected=404)
    feedback = {
        "submission_version": 2,
        "outcome": "needs_evidence",
        "feedback": "Please identify the date on the record.",
        "reviewer": "Impostor",
    }
    owner.request(detail + "/decision", feedback, expected=403)
    reviewer.request(detail + "/decision", {**feedback, "submission_version": 1}, expected=409)
    decided = reviewer.request(detail + "/decision", feedback)
    assert decided["decision"]["reviewer"] == "Lead reviewer" and not decided["can_decide"]
    assert (
        owner.request(detail)["decision"] == decided["decision"]
        and owner.request(task)["reviews"][0]["status"] == "needs_evidence"
    )
    reviewer.request(detail + "/decision", feedback, expected=409)
    owner.request(path + "/save", {"version": built["version"], "instance": {**instance, "spacing_in": 16}})
    state = owner.request(task + "/claim", {"version": 3, "claim_token": token})
    again = owner.request(
        task + "/submit",
        {"version": 4, "claim_token": token, "draft": {**draft, "text": "Dated record supplied."}},
    )
    newer = queue + "/" + again["reviews"][0]["id"]
    assert reviewer.request(newer)["effects"]["stale"] and reviewer.request(newer)["round"] == 2
    assert reviewer.request(detail)["effects"] == submission["effects"]
    reviewer.request(
        newer + "/decision",
        {"submission_version": 5, "outcome": "accepted", "feedback": "Looks good"},
        expected=409,
    )
    reviewer.request(
        newer + "/decision",
        {"submission_version": 5, "outcome": "needs_evidence", "feedback": "Regenerate the changed wall."},
    )
    owner.request(path + "/generate", {"version": built["version"] + 1})
    owner.request(task + "/claim", {"version": 6, "claim_token": token})
    final = owner.request(task + "/submit", {"version": 7, "claim_token": token, "draft": draft})
    last = queue + "/" + final["reviews"][0]["id"]
    accepted = reviewer.request(
        last + "/decision",
        {"submission_version": 8, "outcome": "accepted", "feedback": "Documented for this variant."},
    )
    assert accepted["status"] == "accepted" and accepted["round"] == 3
    assert [r["status"] for r in owner.request(task)["reviews"]] == [
        "accepted",
        "needs_evidence",
        "needs_evidence",
    ]
    # A newly invited reviewer may submit a different answer, but cannot decide it personally.
    own_token = uuid4().hex
    claimed = reviewer.request(task + "/claim", {"version": 9, "claim_token": own_token})
    assert claimed["project_id"] is None and claimed["draft"] is None
    own = reviewer.request(task + "/submit", {"version": 10, "claim_token": own_token, "draft": draft})
    own_route = queue + "/" + own["reviews"][0]["id"]
    assert not reviewer.request(own_route)["can_decide"]
    reviewer.request(
        own_route + "/decision",
        {"submission_version": 11, "outcome": "accepted", "feedback": "Self review"},
        expected=403,
    )


def test_mpl_identity_is_shared_and_schema_notes_stay_with_the_contributor(server):
    alice = Participant(server).sign_in("Part author")
    bob = Participant(server).sign_in("Second author")
    body = {"module_id": "MPL-01-2x6", "used_in": "ICHL-302", "initials": "mj"}
    a = alice.request(PROJECTS, body)
    b = bob.request(PROJECTS, body)
    assert a["part"] == b["part"] == {"used_in": "ICHL-302", "initials": "mj", "workshop_number": 1}
    second = bob.request(PROJECTS, {**body, "module_id": "MPL-01-2x4"})
    assert second["part"]["workshop_number"] == 2
    assert alice.request("/api/authoring/modules")["parts"] == [
        {"id": "MPL-01-2x6", "number": 1}, {"id": "MPL-01-2x4", "number": 2}]
    route = PROJECTS + "/" + a["id"]
    bob.request(route, expected=404)
    state = alice.request("/api/coach/projects/" + a["id"])
    streams = [row["workstream"] for row in state["lessons"] if row["workstream"]]
    assert sorted(streams) == sorted(workshop.author.STREAMS)
    assert [row["id"] for row in state["lessons"] if row.get("priority")] == [
        "geometry", "rationale", "bom", "drawings", "interfaces", "icons"]
    assert any(row["id"] == "maysville-cad" for row in state["sources"])
    alice.request(route + "/save", {"version": a["version"], "notes": {"geometry": "Stock length unverified."}})
    draft = alice.request(route + "/wiki").decode()
    assert "Stock length unverified." in draft and "[[ICHL-302]]" in draft
    assert bob.request(PROJECTS + "/" + b["id"])["notes"] == {}
    for key in ("MPL-37-tool", "MPL-38-mower"):
        assert alice.request(PROJECTS, {"module_id": key})["module_id"] == key
    alice.request(PROJECTS, {**body, "module_id": "MPL-39-tool"}, expected=400)


def test_worked_part_registry_review(server, monkeypatch):
    author = Participant(server).sign_in("Builder")
    peer = Participant(server).sign_in("Another builder")
    reviewer = Participant(server).sign_in("Registry reviewer")
    with workshop.credits.database(True) as db:
        db.execute("INSERT INTO workshop_reviewers SELECT id FROM credit_accounts WHERE label='Registry reviewer'")
    pages = {"Master Part List": {"title":"Master Part List","revid":13,"text":"[[MPL-1-2x6]]"},
             "MPL-1-2x6": {"title":"MPL-1-2x6","revid":14,"text":"Existing part"}}
    monkeypatch.setattr(workshop.author, "live_source", pages.get)
    settings = {"module_id":"MPL-01-2x6","used_in":"ICHL-302","reference":"trimmer"}
    project = author.request(PROJECTS,settings)
    another = peer.request(PROJECTS,settings)
    assert another["part"]["workshop_number"] == project["part"]["workshop_number"]
    assert len(project["notes"]) == 11 and project["instance"]["parameters"]["height_in"] == 91.8748
    archive = ZipFile(BytesIO(author.request(PROJECTS+"/"+project["id"]+"/package")))
    ref = ZipFile(BytesIO(archive.read("original-trimmer-reference.zip")))
    assert set(json.loads(ref.read("record.json"))["files"].values()) <= set(ref.namelist())
    assert json.loads(ref.read("qc.json"))["valid_solids"] == 1
    base = "/api/part-reviews"
    submission = {"project_id":project["id"],"version":1,"target":"MPL-1-2x6"}
    peer.request(base,submission,expected=404)
    review = author.request(base,submission)
    assert author.request(base,submission) == review
    route = base+"/"+review["id"]
    assert peer.request(base)["reviews"] == []
    peer.request(route,expected=404)
    decision = {"outcome":"reuse_existing","reason":"Existing wiki identity matches the lumber record."}
    author.request(route+"/decision",decision,expected=403)
    assert reviewer.request(route)["can_decide"]
    pages["Master Part List"]["revid"] = 15
    reviewer.request(route+"/decision",decision,expected=409)
    pages["Master Part List"]["revid"] = 13
    reviewer.request(route+"/decision",decision)
    reviewer.request(route+"/decision",decision,expected=409)
    assert "Part ID: [[MPL-1-2x6]]" in author.request(PROJECTS+"/"+project["id"]+"/wiki").decode()
    assert "coach" not in reviewer.request(route)["snapshot"]


def test_housing_registry_reconciles_evidence_and_rejects_collisions(server, monkeypatch):
    builder = Participant(server).sign_in("FBA builder")
    reviewer = Participant(server).sign_in("FBA reviewer")
    with workshop.credits.database(True) as db:
        db.execute("INSERT INTO workshop_reviewers SELECT id FROM credit_accounts WHERE label='FBA reviewer'")
    target = "MPL-ICHL-02-015"
    registry = {"revid": 12, "text": "| " + target + " || Deck screw"}
    pages = {"MPL-ICHL Registry": registry}
    monkeypatch.setattr(workshop.author, "live_source", pages.get)
    base = "/api/part-reviews"
    for index, slug in enumerate(("deck-screw-3-in", "three-inch-screw")):
        project = builder.request(PROJECTS, {"module_id": "MPL-02-" + slug})
        path = PROJECTS + "/" + project["id"]
        builder.request(path + "/save", {"version": 1, "lesson_notes": {"evidence": "6-Walls row 50"}})
        body = {"project_id": project["id"], "version": 2, "target": target}
        for invalid in ("MPL-ICHL-02-000", "MPL-ICHL-02-12", "MPL-ICHL-03-015"):
            builder.request(base, {**body, "target": invalid}, expected=400)
        review = builder.request(base, body)
        route = base + "/" + review["id"]
        assert reviewer.request(route)["snapshot"]["lesson_notes"]["evidence"] == "6-Walls row 50"
        decision = {"outcome": "reuse_existing", "reason": "Matched registry entry."}
        registry["revid"] += 1
        reviewer.request(route + "/decision", decision, expected=409)
        registry["revid"] -= 1
        reviewer.request(route + "/decision", decision, expected=409 if index else 200)
        draft = builder.request(path + "/wiki").decode()
        assert ("[[" + target + "]]" in draft) == (index == 0)
        assert "6-Walls row 50" in draft and "[[MPL-ICHL Registry]]" in draft
