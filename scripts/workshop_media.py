"""Photo evidence for signed-in workshop participants, limited to collections they were given."""
import json
import os
import re
import urllib.error
from urllib.parse import parse_qs, urlsplit
import urllib.request

from studio_authoring import RequestError

FRAME = re.compile(r"/api/frame/([0-9a-f]{64})\Z")
COLLECTION = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}\Z")
SCHEMA = """
CREATE TABLE IF NOT EXISTS workshop_media(
 account TEXT NOT NULL REFERENCES credit_accounts(id), collection TEXT NOT NULL,
 PRIMARY KEY(account,collection));
"""


def matches(path):
    return path in {"/api/media", "/api/review"} or path.startswith("/api/frame/")


def set_access(db, account, collection, revoke=False):
    """Account is an account id, or a name that only one participant has."""
    if not COLLECTION.fullmatch(collection):
        raise SystemExit("Use a collection name such as SH4.")
    rows = db.execute("SELECT id,label FROM credit_accounts WHERE id=? OR label=?", (account, account)).fetchall()
    if len(rows) != 1:
        raise SystemExit("No participant matches." if not rows else
                         "Several participants have that name. Use an account id: " + ", ".join(r["id"] for r in rows))
    if revoke:
        db.execute("DELETE FROM workshop_media WHERE account=? AND collection=?", (rows[0]["id"], collection))
    else:
        db.execute("INSERT OR IGNORE INTO workshop_media VALUES(?,?)", (rows[0]["id"], collection))
    return rows[0]["label"]


def call(route, body, timeout):
    base, token = os.environ.get("OSE_MEDIA_URL", "").rstrip("/"), os.environ.get("OSE_MEDIA_TOKEN", "")
    if not base or not token:
        raise RequestError("Photo search is not set up on this workshop.", 503)
    if urlsplit(base).hostname != "127.0.0.1":
        raise RequestError("The photo worker must be on this computer.", 503)
    request = urllib.request.Request(base + route, json.dumps(body).encode(),
                                     {"Content-Type": "application/json", "Authorization": "Bearer " + token})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.read()
    except urllib.error.HTTPError as exc:
        if exc.code in {404, 422, 429, 503}:
            raise RequestError(json.loads(exc.read())["error"], exc.code) from exc
        raise RequestError("Photo search is unavailable.", 503) from exc
    except OSError as exc:
        raise RequestError("Photo search or the vision model did not answer. Your notes are unchanged.", 503) from exc


def handle(handler, db, method, path, body, account, allowance, slots):
    collections = [r[0] for r in db.execute(
        "SELECT collection FROM workshop_media WHERE account=? ORDER BY collection", (account,))]
    if not collections:
        raise RequestError("Ask your organizer for access to a photo collection.", 403)
    if path == "/api/review" and method == "POST":
        # Browsers always send Origin on a POST. Require it here, since a review uses the model.
        if handler.headers.get("Origin") != handler.server.public_origin:
            raise RequestError("Use the workshop address supplied by your organizer.", 403)
        ids = body.get("ids")
        if not isinstance(ids, list) or not 1 <= len(ids) <= 4:
            raise RequestError("Choose one to four frames per batch.", 422)
        allowance(db, account, "photo reviews", 100)
        if not slots.acquire(blocking=False):
            raise RequestError("The workshop is busy. Retry in a moment.", 429)
        try:
            # Shorter than the tunnel's own limit, so the page gets a readable answer.
            data = call("/review", {"collections": collections, "module": body.get("module"), "ids": ids}, 90)
        finally:
            slots.release()
        return handler.json_response(200, json.loads(data))
    if method == "GET" and path == "/api/media":
        args = parse_qs(urlsplit(handler.path).query)
        page = args.get("page", ["0"])[0]
        data = call("/search", {"collections": collections, "q": args.get("q", [""])[0][:250],
                                "folder": args.get("folder", [""])[0][:250],
                                "page": int(page) if re.fullmatch(r"[0-9]{1,6}", page) else 0}, 30)
        return handler.json_response(200, json.loads(data))
    frame = FRAME.fullmatch(path)
    if method == "GET" and frame:
        data = call("/frame", {"collections": collections, "id": frame[1]}, 30)
        handler.send_response(200)
        for name, value in {"Content-Type": "image/jpeg", "Content-Length": str(len(data)), "Cache-Control": "no-store",
                            "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin"}.items():
            handler.send_header(name, value)
        handler.end_headers()
        return handler.wfile.write(data)
    raise RequestError("Unknown photo route.", 404)
