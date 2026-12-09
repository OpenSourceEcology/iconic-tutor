"""Carry a public walkthrough draft into one workshop tab for review."""
import json
from urllib.parse import parse_qs, urlencode, urlsplit
from uuid import uuid4

import studio_authoring as author

PUBLIC_ORIGIN = "https://opensourceecology.github.io"


def receive(handler):
    origin = handler.headers.get("Origin", "")
    public = handler.server.public_origin
    try:
        local = urlsplit(public).hostname == "127.0.0.1" and urlsplit(origin).hostname == "127.0.0.1"
    except ValueError:
        return handler.send_error(403, "Invalid source origin.")
    if (handler.headers.get("Host") != urlsplit(public).netloc
            or (origin not in (PUBLIC_ORIGIN, public) and not local)):
        return handler.send_error(403, "Open this handoff from the OSE parts walkthrough.")
    try:
        size = int(handler.headers.get("Content-Length", "0"))
        if handler.headers.get_content_type() != "application/x-www-form-urlencoded" or not 0 < size <= 1_500_000:
            raise ValueError("Invalid draft size or format.")
        fields = parse_qs(handler.rfile.read(size).decode(), max_num_fields=1, strict_parsing=True)
        if set(fields) != {"draft"} or len(fields["draft"]) != 1:
            raise ValueError("Expected one draft.")
        draft = json.loads(fields["draft"][0])
        if not isinstance(draft, dict) or not author.is_part(draft.get("part")):
            raise ValueError("Choose a valid part.")
        notes = draft.get("notes")
        if not isinstance(notes, dict) or not notes or notes.keys() - (author.STREAMS.keys() | author.PART_LESSON_NOTES):
            raise ValueError("Unknown part lesson.")
        for note in notes.values():
            author.short_text(note, 8000, "Field note")
        query = {"part":draft["part"], "handoff":uuid4().hex}
        for key in ("used_in", "initials", "reference", "lesson"):
            if draft.get(key):
                query[key] = author.short_text(draft[key], 32, key)
        if query.get("used_in") and query["used_in"] not in author.registry_entries():
            raise ValueError("Unknown parent module.")
        if query.get("reference") and (query["reference"], query["part"], query.get("used_in")) != ("trimmer", "MPL-01-2x6", "ICHL-302"):
            raise ValueError("Unknown part reference.")
    except (ValueError, TypeError, UnicodeError):
        return handler.send_error(400, "Could not read these field notes. Return to the walkthrough and check the note length.")
    payload = json.dumps({"key":"ose-part-handoff/"+query["handoff"], "part":query["part"], "notes":notes,
                          "url":"coach.html?"+urlencode(query)}, ensure_ascii=True).replace("<", "\\u003c")
    content = ('<!doctype html><html lang="en"><meta charset="utf-8"><title>Open field notes</title>'
               '<p id="status">Opening your notes in the workshop…</p>'
               '<script type="application/json" id="draft">'+payload+'</script>'
               '<script src="js/receive-part-notes.js"></script></html>').encode()
    handler.send_response(200)
    handler.send_header("Content-Type", "text/html; charset=utf-8")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("Referrer-Policy", "no-referrer")
    handler.send_header("Content-Length", str(len(content)))
    handler.end_headers()
    handler.wfile.write(content)
