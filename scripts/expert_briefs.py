"""Interview the domain expert about one module, one question at a time, and keep every answer.

Each change to a brief is stored as a new revision in one append-only table. The committed brief
files under library/ichl/briefs are the starting point; stored revisions add the interview on top.
"""
import json
import os
import re
import sqlite3
from urllib.parse import parse_qs, unquote, urlsplit

import module_brief
import studio_authoring as author

SCHEMA = """
CREATE TABLE IF NOT EXISTS expert_briefs (
 key TEXT NOT NULL, version INTEGER NOT NULL, recorded_at TEXT NOT NULL, account TEXT NOT NULL,
 label TEXT NOT NULL, action TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY(key, version));
CREATE TABLE IF NOT EXISTS expert_brief_speakers (
 key TEXT NOT NULL, statement TEXT NOT NULL, account TEXT NOT NULL, PRIMARY KEY(key, statement));
"""
ROUTE = re.compile(r"/api/briefs/([^/]+)(?:/(answer|set-aside|retract|import|export))?")
NUMBER = re.compile(r"\d+(?:[./]\d+)?")
YES = re.compile(r"(?i)\s*(yes|yep|correct|right|that'?s right|confirmed?)[.!]*\s*")
ANSWER_LIMIT = 12000
NOTE_LIMIT = 600
IMPORT_LIMIT = 150_000
TIDY_LIMIT = 600
FOLLOW_LIMIT = 300


def root():
    return module_brief.BRIEFS


def families():
    """families.json as {family key: {"key", "title", "why", "members"}}. Missing file means no families."""
    path = root() / "families.json"
    if not path.is_file():
        return {}
    rows = json.loads(path.read_text(encoding="utf-8")).get("families", [])
    return {row["key"]: {"key": row["key"], "title": row.get("title") or row["key"], "why": row.get("why") or "",
                         "members": list(row.get("members", []))} for row in rows}


def membership(groups):
    return {member: key for key, row in groups.items() for member in row["members"]}


def model_ready(model_json):
    return bool(model_json is not None and os.environ.get("STUDIO_LLM_BASE_URL") and os.environ.get("STUDIO_LLM_MODEL"))


def latest(db, key=None):
    """Latest stored revision per key as {key: (version, brief)}."""
    sql = """SELECT key, version, state FROM expert_briefs e
             WHERE version = (SELECT MAX(version) FROM expert_briefs WHERE key = e.key)"""
    rows = db.execute(sql + " AND key = ?", (key,)) if key else db.execute(sql)
    return {row["key"]: (row["version"], json.loads(row["state"])) for row in rows}


def resolve(key, stored, committed, registry, groups):
    """One brief from what is stored, committed and registered. Returns (brief, version, has_file) or None."""
    if key in stored:
        version, brief = stored[key]
        if committed.get(key):
            module_brief.merge(brief, json.loads(json.dumps(committed[key])))
        return brief, version, bool(committed.get(key))
    if committed.get(key):
        return json.loads(json.dumps(committed[key])), 0, True
    if module_brief.is_family(key):
        if key in groups:
            row = groups[key]
            titles = {k: v["title"] for k, v in registry.items()}
            return module_brief.family_brief(row, titles), 0, False
        return None
    if key in registry:
        entry = registry[key]
        return module_brief.new_brief(key, entry["title"], scope=entry["scope"],
                                      registry_revision=entry["registry_revision"]), 0, False
    return None


def check_key(key):
    if not isinstance(key, str) or not module_brief.KEY.fullmatch(key):
        raise author.RequestError("Unknown module.", 404)
    return key


def current(db, key):
    """(brief, family brief or None, version) for one key. Nothing is written."""
    db.executescript(SCHEMA)
    check_key(key)
    groups = families()
    registry = author.registry_entries()

    def one(name):
        return resolve(name, latest(db, name), {name: module_brief.load(name, root())}, registry, groups)

    found = one(key)
    if not found:
        raise author.RequestError("Unknown module.", 404)
    brief, version, _ = found
    if not module_brief.is_family(key) and brief.get("family") is None:
        brief["family"] = membership(groups).get(key)
    family = None
    if brief.get("family"):
        parent = one(brief["family"])
        family = parent[0] if parent else None
    return brief, family, version


def catalog(db):
    """A summary row for every registry module and every known family."""
    db.executescript(SCHEMA)
    base = root()
    groups = families()
    registry = author.registry_entries()
    stored = latest(db)
    committed = {}
    for path in sorted(base.glob("ICHL-*.json")):
        if module_brief.KEY.fullmatch(path.stem):
            committed[path.stem] = module_brief.load(path.stem, base)
    family_dir = base / "families"
    if family_dir.is_dir():
        for path in sorted(family_dir.glob("*.json")):
            key = "family:" + path.stem
            if module_brief.KEY.fullmatch(key):
                committed[key] = module_brief.load(key, base)
    family_keys = sorted({*groups, *(k for k in committed if module_brief.is_family(k)),
                          *(k for k in stored if module_brief.is_family(k))})
    module_keys = sorted({*registry, *(k for k in committed if not module_brief.is_family(k)),
                          *(k for k in stored if not module_brief.is_family(k))})
    resolved = {}
    for key in family_keys + module_keys:
        found = resolve(key, stored, committed, registry, groups)
        if found:
            resolved[key] = found
    joined = membership(groups)
    out = []
    for key in family_keys + module_keys:
        if key not in resolved:
            continue
        brief, version, has_file = resolved[key]
        is_family = module_brief.is_family(key)
        if not is_family and brief.get("family") is None:
            brief["family"] = joined.get(key)
        family = resolved.get(brief.get("family"), (None,))[0] if brief.get("family") else None
        state = module_brief.coverage(brief, family)
        out.append({
            "key": key, "title": brief["title"], "family": brief.get("family"), "is_family": is_family,
            "members": len(brief.get("members", [])) if is_family else None,
            "coverage": {name: state[name] for name in
                         ("first_done", "first_total", "open", "conflicts", "ready", "expert", "sourced")},
            "updated": brief["updated"] if (key in stored or has_file) else None,
            "stored": key in stored,
        })
    return out


def spoken(db, key, account):
    """The statements this account recorded. A display name is not an identity: two people can share one."""
    return [row[0] for row in db.execute(
        "SELECT statement FROM expert_brief_speakers WHERE key=? AND account=? ORDER BY statement", (key, account))]


def view(db, brief, family, version, account, reviewer, label, model_json):
    return {"key": brief["key"], "version": version, "brief": brief, "family": family,
            "queue": module_brief.queue(brief, family), "coverage": module_brief.coverage(brief, family),
            "by_field": module_brief.by_field(brief, family), "can_confirm": reviewer, "name": label,
            "yours": spoken(db, brief["key"], account), "model": model_ready(model_json)}


def store(db, brief, version, account, label, action, said=()):
    problems = module_brief.validate(brief)
    if problems:
        raise author.RequestError("The brief could not be stored: " + problems[0], 500)
    try:
        with db:
            db.execute("INSERT INTO expert_briefs VALUES(?,?,?,?,?,?,?)",
                       (brief["key"], version, author.timestamp(), account, label, action, author.encoded(brief)))
            db.executemany("INSERT OR IGNORE INTO expert_brief_speakers VALUES(?,?,?)",
                           [(brief["key"], statement, account) for statement in said])
    except sqlite3.IntegrityError as exc:
        raise author.RequestError("The brief changed. Reload and try again.", 409) from exc
    return version


def tidy(brief, question, text, model_json):
    """Ask the model to restate an answer. Returns (pairs, follow_up) or (None, None) on any doubt."""
    base = os.environ.get("STUDIO_LLM_BASE_URL", "").rstrip("/")
    model = os.environ.get("STUDIO_LLM_MODEL", "")
    system = (
        "You tidy an expert's spoken answer about one housing module. Restate the answer as 1 to 4 short "
        "factual statements. Use only what the answer says: add no facts, numbers, units or opinions. "
        "Assign each statement to one field id from the list. If the answer leaves the question unanswered "
        "or ambiguous, add ONE short follow-up question; otherwise follow_up is null. Return only JSON: "
        '{"statements": [{"field": "<field id>", "text": "<statement>"}], "follow_up": null or "<question>"}'
    )
    context = {"module": brief["title"], "question": question["prompt"], "question_field": question["field"],
               "fields": [{"id": f, "label": spec["label"]} for f, spec in module_brief.FIELDS.items()],
               "answer": text}
    try:
        reply = model_json(base, {
            "model": model, "messages": [{"role": "system", "content": system},
                                        {"role": "user", "content": author.encoded(context)}],
            "temperature": 0.1, "max_tokens": 700, "response_format": {"type": "json_object"},
            "chat_template_kwargs": {"enable_thinking": False},
        })
    except Exception:
        return None, None
    if not isinstance(reply, dict):
        return None, None
    rows = reply.get("statements")
    if not isinstance(rows, list) or not 1 <= len(rows) <= 4:
        return None, None
    spoken = set(NUMBER.findall(text))
    pairs = []
    for row in rows:
        if not isinstance(row, dict):
            return None, None
        field, said = row.get("field"), row.get("text")
        if field not in module_brief.FIELDS or not isinstance(said, str) or not said.strip():
            return None, None
        if len(said) > TIDY_LIMIT or not set(NUMBER.findall(said)) <= spoken:
            return None, None
        pairs.append((field, said.strip()))
    follow = reply.get("follow_up")
    if follow is not None and not isinstance(follow, str):
        return None, None
    follow = (follow or "").strip()
    if len(follow) > FOLLOW_LIMIT:
        return None, None
    return pairs, follow or None


def note(body, name):
    value = body.get(name)
    return "" if value is None else author.short_text(value, NOTE_LIMIT, name.capitalize(), empty=True).strip()


def dispatch(db, method, path, query, body, account, reviewer, label, model_json=None):
    db.executescript(SCHEMA)
    if path == "/api/briefs":
        if method != "GET":
            raise author.RequestError("Unknown brief action.", 404)
        return {"briefs": catalog(db), "fields": module_brief.CATALOG["fields"], "can_confirm": reviewer,
                "name": label, "model": model_ready(model_json)}
    match = ROUTE.fullmatch(path)
    if not match:
        raise author.RequestError("Unknown module.", 404)
    key, action = check_key(unquote(match[1])), match[2]
    brief, family, version = current(db, key)
    if method == "GET":
        if action is None:
            return view(db, brief, family, version, account, reviewer, label, model_json)
        if action != "export":
            raise author.RequestError("Unknown brief action.", 404)
        kind = (parse_qs(query or "").get("format") or ["json"])[0]
        if kind == "json":
            return {"brief": brief}
        if kind == "wiki":
            return {"text": module_brief.to_wikitext(brief, family)}
        if kind == "packet":
            return {"text": packet_module().packet(brief, family)}
        raise author.RequestError("Choose json, wiki or packet.")
    if method != "POST" or action in (None, "export"):
        raise author.RequestError("Unknown brief action.", 404)
    if body.get("version") != version:
        raise author.RequestError("The brief changed. Reload and try again.", 409)
    extra = {}
    had = {row["id"] for row in brief["statements"]}
    if action == "answer":
        question_id = author.short_text(body.get("question_id"), 64, "Question")
        text = author.short_text(body.get("text"), ANSWER_LIMIT, "Answer")
        question = module_brief.find_question(brief, question_id, family)
        pairs = follow = None
        confirming = question["kind"] == "confirm" and YES.fullmatch(text)
        if body.get("tidy", True) is not False and model_ready(model_json) and not confirming:
            pairs, follow = tidy(brief, question, text, model_json)
        made = module_brief.answer(brief, question_id, text, label, expert=reviewer, family=family,
                                   statements=pairs or None)
        asked = None
        if follow and pairs and not question.get("follow_of"):
            asked = module_brief.add_question(brief, question["field"], "gap", follow,
                                              why="Follow-up to your last answer.")
            asked["follow_of"] = question["id"]
        extra = {"recorded": [row["id"] for row in made], "tidied": bool(pairs), "follow_up": asked}
    elif action == "set-aside":
        question_id = author.short_text(body.get("question_id"), 64, "Question")
        state = body.get("state")
        if state not in ("skipped", "parked", "open"):
            raise author.RequestError("Choose skipped, parked or open.")
        module_brief.set_aside(brief, question_id, state, family=family, note=note(body, "note"))
    elif action == "retract":
        statement_id = author.short_text(body.get("statement_id"), 64, "Statement")
        row = next((s for s in brief["statements"] if s["id"] == statement_id), None)
        if row is None:
            raise author.RequestError("That statement is not in this brief.", 404)
        if not reviewer and statement_id not in spoken(db, key, account):
            raise author.RequestError("Only a reviewer or the person who said it can withdraw this.", 403)
        module_brief.retract(brief, statement_id, label, note(body, "reason"))
    elif action == "import":
        text = author.short_text(body.get("text"), IMPORT_LIMIT, "Answers")
        packets = packet_module()
        parsed = packets.parse_answers(text)
        if parsed.get("key") != key:
            raise author.RequestError("Those answers are for a different module.")
        applied = packets.apply_answers(brief, parsed, by=label, expert=reviewer, family=family)
        extra = {"problems": [*parsed.get("problems", []), *(applied or {}).get("problems", [])],
                 "imported": {k: v for k, v in (applied or {}).items() if k != "problems"}}
    said = [row["id"] for row in brief["statements"] if row["id"] not in had]
    version = store(db, brief, version + 1, account, label, action, said)
    return {**view(db, brief, family, version, account, reviewer, label, model_json), **extra}


def packet_module():
    try:
        import brief_packet
    except ImportError as exc:
        raise author.RequestError("Import is not available on this server.", 501) from exc
    return brief_packet


def handle(handler, db, method, body, account="local", reviewer=True, label="Local author", model_json=None):
    url = urlsplit(handler.path)
    try:
        result = dispatch(db, method, url.path, url.query, body or {}, account, reviewer, label, model_json)
        return handler.json_response(200, result)
    except author.RequestError as exc:
        return handler.json_response(exc.status, {"error": str(exc)})
    except module_brief.BriefError as exc:
        return handler.json_response(400, {"error": str(exc)})
