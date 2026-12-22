"""Review a specific MPL project revision against named OSE wiki sources."""
import json
import re
from urllib.parse import urlsplit
from uuid import uuid4

import studio_authoring as author

SCHEMA = """
CREATE TABLE IF NOT EXISTS part_reviews (
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id), version INTEGER NOT NULL,
 account TEXT NOT NULL, part_id TEXT NOT NULL, target TEXT NOT NULL, snapshot TEXT NOT NULL,
 evidence TEXT NOT NULL, submitted TEXT NOT NULL, outcome TEXT NOT NULL DEFAULT 'pending',
 reviewer TEXT, reason TEXT, decided TEXT, UNIQUE(project, version, target));
"""
TITLE = re.compile(r"MPL-(?:0?[1-9]|[12][0-9]|3[0-8])-[a-z0-9]+(?:[ -][a-z0-9]+)*", re.I)
HOUSING_ID = re.compile(r"MPL-ICHL-(0[1-9]|[12][0-9]|3[0-8])-(?!000)\d{3}", re.ASCII)
TOKEN = re.compile(r"(?<![\w-])MPL-\d{1,2}-[\w]+(?:-[\w]+)*(?![\w-])", re.I)


def wiki_check(target):
    housing = HOUSING_ID.fullmatch(target)
    if housing:
        registry = author.live_source("MPL-ICHL Registry")
        if not registry:
            raise author.RequestError("The MPL-ICHL Registry could not be verified.", 502)
        page = author.live_source(target)
        # The registry can list an ID before its page is created.
        ids = set(re.findall(r"(?<![\w-])MPL-ICHL-\d{2}-\d{3}(?![\w-])", registry["text"].upper()))
        return {"revisions": {"MPL-ICHL Registry": registry["revid"], target: page["revid"] if page else None},
                "listed": target in ids,
                "related": sorted(key for key in ids if key.startswith(f"MPL-ICHL-{housing[1]}-"))}
    sources = {}
    matches = set()
    prefix, category, slug = target.split("-", 2)
    aliases = [f"{prefix}-{number}-{slug}" for number in (str(int(category)),category.zfill(2))]
    for title in dict.fromkeys(("Master Part List", "Master Parts List Registry", target, *aliases)):
        page = author.live_source(title)
        if title == "Master Part List" and not page:
            raise author.RequestError("The Master Part List could not be verified.", 502)
        sources[title] = page["revid"] if page else None
        if page and title in aliases:
            matches.add(page["title"])
        if page and title in ("Master Part List", "Master Parts List Registry"):
            matches.update(TOKEN.findall(page["text"]))
            matches.update(t for t in re.findall(r"\[\[([^]|#]+)", page["text"]) if TITLE.fullmatch(t))
    return {"revisions":sources, "listed":any(t.casefold() == target.casefold() for t in matches),
            "related":sorted(t for t in matches if t.split("-")[1].lstrip("0") == target.split("-")[1].lstrip("0"))}


def dispatch(db, method, path, body, account, reviewer, label):
    db.executescript(SCHEMA)
    if path == "/api/part-reviews":
        if method == "GET":
            rows = db.execute("""SELECT id,part_id,target,version,outcome,submitted FROM part_reviews
                                 WHERE account=? OR ? ORDER BY submitted DESC,id""", (account,reviewer))
            return {"reviews":[dict(r) for r in rows]}
        project = author.current(db, body.get("project_id"))
        if account != "local" and not db.execute(
                "SELECT 1 FROM workshop_projects WHERE project=? AND account=?", (project["id"],account)).fetchone():
            raise author.RequestError("Unknown project.",404)
        if not author.is_part(project["module_id"]):
            raise author.RequestError("Select an MPL project.")
        if project["version"] != body.get("version"):
            raise author.RequestError("The project changed. Reload before sharing.",409)
        target = author.short_text(body.get("target"),72,"Wiki part ID").strip()
        housing = HOUSING_ID.fullmatch(target)
        if housing and housing[1] != project["module_id"].split("-")[1]:
            raise author.RequestError("The registry category must match this part.")
        if not housing and not TITLE.fullmatch(target):
            raise author.RequestError("Enter an MPL wiki part ID.")
        old = db.execute("SELECT id FROM part_reviews WHERE project=? AND version=? AND target=?",
                         (project["id"],project["version"],target)).fetchone()
        if old:
            return {"id":old["id"]}
        evidence = wiki_check(target)
        snapshot = {k:project[k] for k in ("module_id","part","notes","instance","version")}
        snapshot["lesson_notes"] = project.get("lesson_notes", {})
        key = uuid4().hex
        with db:
            db.execute("""INSERT INTO part_reviews(id,project,version,account,part_id,target,snapshot,evidence,submitted)
                          VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(project,version,target) DO NOTHING""",
                       (key,project["id"],project["version"],account,project["module_id"],target,
                        author.encoded(snapshot),author.encoded(evidence),author.timestamp()))
            row = db.execute("SELECT id FROM part_reviews WHERE project=? AND version=? AND target=?",
                             (project["id"],project["version"],target)).fetchone()
        return {"id":row["id"]}
    match = re.fullmatch(r"/api/part-reviews/([0-9a-f]{32})(/decision)?",path)
    row = db.execute("SELECT * FROM part_reviews WHERE id=?", (match[1],)).fetchone() if match else None
    if not row or (not reviewer and row["account"] != account):
        raise author.RequestError("Unknown review.",404)
    if method == "GET" and not match[2]:
        item = {k:row[k] for k in ("id","part_id","target","version","outcome","reviewer","reason","submitted","decided")}
        return {**item, "snapshot":json.loads(row["snapshot"]), "evidence":json.loads(row["evidence"]),
                "can_decide":reviewer and row["account"] != account and row["outcome"] == "pending"}
    if method != "POST" or not match[2]:
        raise author.RequestError("Unknown review action.",404)
    if not reviewer or row["account"] == account:
        raise author.RequestError("An independent workshop reviewer must decide this submission.",403)
    outcome = body.get("outcome")
    if outcome not in ("reuse_existing", "propose_new", "needs_evidence"):
        raise author.RequestError("Choose a registry outcome.")
    reason = author.short_text(body.get("reason"),2000,"Review reason").strip()
    if outcome != "needs_evidence":
        evidence = wiki_check(row["target"])
        if evidence != json.loads(row["evidence"]):
            raise author.RequestError("Wiki evidence changed. Return for evidence and submit a fresh revision.",409)
        exists = bool(evidence["revisions"][row["target"]] or evidence["listed"])
        if outcome == "propose_new" and any(t.casefold() != row["target"].casefold() and
                t.split("-",2)[-1].casefold() == row["target"].split("-",2)[-1].casefold() for t in evidence["related"]):
            raise author.RequestError("A matching wiki identity uses another spelling. Submit that identity for reuse.",409)
        if exists != (outcome == "reuse_existing"):
            raise author.RequestError("The chosen outcome conflicts with the linked wiki evidence.",409)
    with db:
        updated = db.execute("""UPDATE part_reviews SET outcome=?,reviewer=?,reason=?,decided=?
                                WHERE id=? AND outcome='pending'""",(outcome,label,reason,author.timestamp(),row["id"]))
        if updated.rowcount != 1:
            raise author.RequestError("This review already has a decision.",409)
        if outcome != "needs_evidence":
            if HOUSING_ID.fullmatch(row["target"]) and db.execute(
                    "SELECT 1 FROM part_registry_links WHERE target=? AND part_id<>?",
                    (row["target"], row["part_id"])).fetchone():
                raise author.RequestError("Another workshop part already uses that MPL-ICHL ID. Reconcile the two records.", 409)
            link = db.execute("SELECT target FROM part_registry_links WHERE part_id=?",(row["part_id"],)).fetchone()
            if link and link[0].casefold() != row["target"].casefold():
                raise author.RequestError("This workshop part already has a different reviewed identity.",409)
            db.execute("INSERT OR REPLACE INTO part_registry_links VALUES(?,?,?)",(row["part_id"],row["target"],row["id"]))
    return {"id":row["id"],"outcome":outcome}


def handle(handler, db, method, body, account="local", reviewer=False, label="Local author"):
    try:
        result = dispatch(db,method,urlsplit(handler.path).path,body or {},account,reviewer,label)
        return handler.json_response(200,result)
    except author.RequestError as exc:
        return handler.json_response(exc.status,{"error":str(exc)})
