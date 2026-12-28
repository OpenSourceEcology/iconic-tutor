"""Hosted photo search: who can see which photos, and what a failed review leaves behind."""
from contextlib import closing
import json
from threading import Thread
import urllib.error
import urllib.request

import pytest

from test_coach_workshop import Participant, server, workshop  # noqa: F401  (server is a fixture)
import media_index
import media_worker
import workshop_media

TOKEN = "t" * 40


class Stub:
    def encode(self, value):
        import numpy as np
        return np.array([1, 0] if value in (b"meter", "meter") else [0, 1], dtype="<f4").tobytes()


@pytest.fixture
def photos(tmp_path, monkeypatch):
    monkeypatch.setattr(media_index, "preview", lambda p: p.read_bytes())
    ids = {}
    with closing(media_index.connect(tmp_path / "index")) as db:
        for collection, name, data in [("SH4", "Setter/1.jpg", b"meter"), ("SH4", "Roof/1.jpg", b"roof"), ("PRIVATE", "x.jpg", b"secret")]:
            root = tmp_path / collection
            (root / name).parent.mkdir(parents=True, exist_ok=True)
            (root / name).write_bytes(data)
            assert not media_index.index(db, root, collection, Stub())
            ids[data.decode()] = media_index.digest(root / name)
    model = {"reply": lambda content: json.dumps([dict(frame=n + 1, parts="meter", gap="size")
                                                  for n in range(sum(c["type"] == "image_url" for c in content))])}
    worker = media_worker.make_server(tmp_path / "index", Stub(), TOKEN, 0, lambda content: model["reply"](content))
    monkeypatch.setenv("OSE_MEDIA_URL", f"http://127.0.0.1:{worker.server_port}")
    monkeypatch.setenv("OSE_MEDIA_TOKEN", TOKEN)
    thread = Thread(target=worker.serve_forever, daemon=True)
    thread.start()
    yield ids, model, worker
    worker.shutdown()
    worker.server_close()
    thread.join(timeout=5)


def grant(name, collection="SH4", revoke=False):
    with workshop.credits.database(True) as db:
        workshop_media.set_access(db, name, collection, revoke)


def test_only_granted_participants_see_a_collection(server, photos):
    ids, _, _ = photos
    routes = ["/api/media?q=meter", "/api/frame/" + ids["meter"]]
    review = {"module": "ICHL-011", "ids": [ids["meter"]]}
    guest, member = Participant(server), Participant(server).sign_in("Member")
    for person, status in [(guest, 401), (member, 403)]:
        for route in routes:
            person.request(route, expected=status)
        person.request("/api/review", review, expected=status)
    grant("Member")
    found = member.request("/api/media?q=meter")
    assert found["total"] == 2 and found["items"][0]["id"] == ids["meter"]
    assert member.request("/api/media?folder=Setter")["total"] == 1
    assert member.request(routes[1]) == b"meter"
    assert member.request("/api/review", review)[0]["parts"] == "meter"
    # A frame from another collection is unknown, even with its id.
    member.request("/api/frame/" + ids["secret"], expected=404)
    member.request("/api/review", {"module": "ICHL-011", "ids": [ids["meter"], ids["secret"]]}, expected=422)
    member.request("/api/frame/../../etc/passwd", expected=404)
    grant("Member", revoke=True)
    member.request(routes[1], expected=403)


def test_reviews_are_same_origin_bounded_and_fail_cleanly(server, photos, monkeypatch):
    ids, model, worker = photos
    member = Participant(server).sign_in("Member")
    grant("Member")
    review = {"module": "ICHL-011", "ids": [ids["meter"]]}
    member.request("/api/review", review, expected=403, origin="https://another-site.example")
    for bad in [[], [ids["meter"]] * 5, [ids["meter"]] * 2, "x", [1]]:
        member.request("/api/review", {"module": "ICHL-011", "ids": bad}, expected=422)
    member.request("/api/review", {"module": "../x", "ids": [ids["meter"]]}, expected=422)
    good = model["reply"]
    model["reply"] = lambda _: "sorry"
    assert "unreadable" in member.request("/api/review", review, expected=422)["error"]

    def down(_):
        raise urllib.error.URLError("refused")
    model["reply"] = down
    member.request("/api/review", review, expected=503)
    model["reply"] = good
    assert member.request("/api/review", review)
    for _ in range(2):
        assert worker.reviews.acquire(blocking=False)
    member.request("/api/review", review, expected=429)
    for _ in range(2):
        worker.reviews.release()
    monkeypatch.setenv("OSE_MEDIA_URL", "http://127.0.0.1:1")
    member.request("/api/media", expected=503)
    monkeypatch.delenv("OSE_MEDIA_TOKEN")
    member.request("/api/media", expected=503)
    assert member.request("/api/authoring/projects") == {"projects": []}


def test_worker_refuses_callers_without_the_token(photos):
    _, _, worker = photos
    for token in ["", "wrong"]:
        request = urllib.request.Request(f"http://127.0.0.1:{worker.server_port}/search",
                                         b'{"collections":["SH4"]}', {"Authorization": "Bearer " + token})
        with pytest.raises(urllib.error.HTTPError) as error:
            urllib.request.urlopen(request, timeout=5)
        assert error.value.code == 403
    with pytest.raises(SystemExit):
        media_worker.make_server("x", Stub(), "short", 0)
