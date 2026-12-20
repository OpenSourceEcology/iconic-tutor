"""Source corpus for module briefs: the wiki pages and slide decks each ICHL module draws on.

    python3 scripts/brief_corpus.py fetch    # crawl the wiki (local mirror, else public) and decks
    python3 scripts/brief_corpus.py status   # counts from the cached index

The cache lives in reports/brief-corpus (env BRIEF_CORPUS overrides it):
    index.json, pages/<sha1 of title>.json, decks/<deck id>.json
and a text-free manifest is written to library/ichl/briefs/corpus-manifest.json.

The mirror is read by copying this file to the mirror host's /tmp, running its `crawl`
subcommand there against the loopback MediaWiki API, and copying the result back. This file
uses only the standard library and imports nothing from the repo at module level, so the
remote copy runs on its own.
"""

import argparse
from datetime import datetime, timezone
from hashlib import sha1, sha256
from html import unescape
import http.cookiejar
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote, unquote, urlencode
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
CORPUS = Path(os.environ.get("BRIEF_CORPUS", str(ROOT / "reports/brief-corpus")))
MANIFEST = ROOT / "library/ichl/briefs/corpus-manifest.json"

MIRROR_SSH = os.environ.get("BRIEF_MIRROR_SSH", "cct@100.89.138.91")
MIRROR_API = os.environ.get("BRIEF_MIRROR_API", "http://127.0.0.1:8088/api.php")
MIRROR_HOST = os.environ.get("BRIEF_MIRROR_HOST", "wiki.opensourceecology.org")
PUBLIC = "https://wiki.opensourceecology.org"
BROWSER_UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")

PAGE_CAP = 1800
LINKS_PER_MODULE = 15
DECK_CAP = 150
BATCH = 50
SH4_INDEX = "Seed Eco-Home 4 Iconic CAD"
CHECK_PAGE = "Wall Framing"

SHARED = [
    "Seed Eco-Home 4", "Seed Eco-Home 4 Iconic CAD", "SH4 Build Docs Working Page",
    "Seed Eco-Home 4 BOM", "Seed Eco-Home 4 Build Instructions", "Seed Eco-Home 4 3D CAD",
    "Seed Eco-Home Design Guide", "House Design Guide", "Seed Eco-Home Build Cheatsheets",
    "Build Sequence and House Modules", "House Building Procedure", "Modular Breakdown Protocol",
    "Master Fastener List", "Master Part List", "Nailing Schedules", "Fasteners",
    "Iconic CAD Schemas", "Iconic CAD on Joring", "Wall Framing", "Window Framing",
    "Door Framing", "Wall Module Schema", "Wall Module Specification", "Truss Schema",
    "Roof Schema", "Gutter Schema", "PV Runners Schema", "Iconic CAD Housing Library",
    "ICHL Interfaces and Design Rationales", "Interface Design Protocol", "Hangar",
    "Hangar Cheatsheets", "Iconic CAD Module Specification", "Iconic CAD Lead Announcement",
    "Structural Engineering 101", "Electrical Design Guide", "Plumbing Design Guide",
    "PV Array Design Guide", "Home Water System Design Guide",
]

# Namespaces and interwiki prefixes whose links are not articles.
SKIP_PREFIXES = {
    "file", "image", "media", "category", "template", "user", "talk", "special", "help",
    "project", "mediawiki", "module", "portal", "draft", "ose", "open source ecology",
    "wikipedia", "wp", "w", "wikt", "wiktionary", "commons", "mw", "meta", "google",
    "http", "https", "ftp", "mailto",
}
LOG_TITLE = re.compile(r"(?i)\blogs?\b")
WIKILINK = re.compile(r"\[\[([^\[\]|{}]+)(?:\|[^\[\]]*)?\]\]"
                      r"|https?://wiki\.opensourceecology\.org/wiki/([^\s\]\[|<>\"{}?]+)")
DECK = re.compile(r"docs\.google\.com/presentation/(?:u/\d+/)?d/(e/)?([A-Za-z0-9_-]{20,})")
NUMBERED = re.compile(r"^(?:\d{1,2}[A-Za-z]?|X) ")


# ---------------------------------------------------------------- pure helpers

def normalize_title(raw):
    """MediaWiki-style title: decoded, spaces not underscores, first letter upper, no anchor."""
    title = unescape(unquote(raw)).replace("_", " ").split("#", 1)[0]
    title = re.sub(r"\s+", " ", title).strip()
    return title[:1].upper() + title[1:] if title else ""


def is_article(title):
    """True for a main-namespace page that is not a person's log."""
    if not title or title.startswith("/") or LOG_TITLE.search(title):
        return False
    if ":" in title:
        prefix = title.split(":", 1)[0].strip().lower()
        if prefix in SKIP_PREFIXES or prefix.endswith(" talk"):
            return False
    return True


def extract_links(wikitext):
    """Article titles linked from wikitext ([[links]] and full public-wiki URLs), first-seen order."""
    seen, out = set(), []
    for match in WIKILINK.finditer(wikitext or ""):
        target = (match[1] or match[2]).strip()
        if target.startswith(":"):
            continue  # [[:Category:X]] and [[:File:X]] point at non-articles
        title = normalize_title(target)
        if is_article(title) and title not in seen:
            seen.add(title)
            out.append(title)
    return out


def numbered_module_links(wikitext):
    """The numbered SH4 module pages ("1 Grading + Site Prep") linked from the SH4 index."""
    return [t for t in extract_links(wikitext) if NUMBERED.match(t)]


def extract_deck_ids(text):
    """(deck ids, published-embed ids) from Google Slides links, first-seen order."""
    ids, embeds = [], []
    for match in DECK.finditer(text or ""):
        bucket = embeds if match[1] else ids
        if match[2] not in bucket:
            bucket.append(match[2])
    return ids, embeds


def safe_name(title):
    """Filesystem-safe file stem for a title: sha1 hex of its UTF-8 form."""
    return sha1(title.encode("utf-8")).hexdigest()


def text_sha(text):
    return sha256(text.encode("utf-8")).hexdigest()


def public_url(title, revid=None):
    if revid is not None:
        return f"{PUBLIC}/index.php?oldid={revid}"
    return f"{PUBLIC}/wiki/" + quote(title.replace(" ", "_"), safe="/:()',!*@$;+-._~")


def deck_title(content_disposition):
    """Deck title from an export's Content-Disposition header, or ''."""
    header = content_disposition or ""
    match = re.search(r"filename\*=UTF-8''([^;]+)", header)
    name = unquote(match[1]) if match else ""
    if not name:
        match = re.search(r'filename="([^"]*)"', header)
        name = match[1] if match else ""
    return re.sub(r"\.txt$", "", name).strip()


def looks_like_html(text):
    head = (text or "")[:600].lstrip().lower()
    return head.startswith("<!doctype") or head.startswith("<html") or "<head" in head


def plan_links(modules, texts, cap_left, per_module=LINKS_PER_MODULE):
    """Pick linked pages to fetch: up to per_module per reference page, within cap_left.

    modules: {id: reference title}; texts: {title: wikitext} for pages already fetched.
    Returns ({id: [linked titles]}, [titles to fetch in order], [titles dropped by the cap]).
    """
    chosen, order, dropped = {}, [], []
    queued = set(texts)
    for module_id, reference in modules.items():
        links = [t for t in extract_links(texts.get(reference, "")) if t != reference][:per_module]
        chosen[module_id] = links
        for title in links:
            if title in queued:
                continue
            queued.add(title)
            (order if len(order) < cap_left else dropped).append(title)
    return chosen, order, dropped


# ---------------------------------------------------------------- wiki access

class ApiFetcher:
    """Batched reads from a MediaWiki api.php (used on the mirror host, over loopback)."""

    def __init__(self, api, host_header=None, pause=0.2):
        self.api, self.host, self.pause = api, host_header, pause

    def _get(self, params):
        request = urllib.request.Request(self.api + "?" + urlencode(params), headers={
            "User-Agent": "brief-corpus/1 (read-only)", **({"Host": self.host} if self.host else {})})
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.loads(response.read().decode("utf-8"))

    def batch(self, titles):
        """{requested: canonical or None}, {canonical: {revid, timestamp, text}}."""
        resolved, pages = {}, {}
        for start in range(0, len(titles), BATCH):
            chunk = titles[start:start + BATCH]
            params = {"action": "query", "prop": "revisions", "rvprop": "ids|timestamp|content",
                      "rvslots": "main", "redirects": "1", "titles": "|".join(chunk),
                      "format": "json", "formatversion": "2"}
            rename = {}
            while True:
                data = self._get(params)
                query = data.get("query", {})
                for row in query.get("normalized", []) + query.get("redirects", []):
                    rename[row["from"]] = row["to"]
                for page in query.get("pages", []):
                    revs = page.get("revisions") or []
                    if page.get("missing") or page.get("invalid") or not revs:
                        continue
                    rev = revs[0]
                    pages[page["title"]] = {"revid": rev["revid"], "timestamp": rev["timestamp"],
                                            "text": rev["slots"]["main"].get("content", "")}
                if "continue" not in data:
                    break
                params = {**params, **data["continue"]}
            for title in chunk:
                final, hops = title, 0
                while final in rename and hops < 5:
                    final, hops = rename[final], hops + 1
                resolved[title] = final if final in pages else None
            time.sleep(self.pause)
        return resolved, pages


class RawFetcher:
    """Public-wiki fallback: one action=raw request per title, at most one per second."""

    def __init__(self, pause=1.0):
        self.pause, self.refusals = pause, 0

    def _raw(self, title):
        url = f"{PUBLIC}/index.php?" + urlencode({"title": title.replace(" ", "_"), "action": "raw"})
        time.sleep(self.pause)
        request = urllib.request.Request(url, headers={"User-Agent": BROWSER_UA})
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return response.read().decode("utf-8", "replace"), response.headers.get("Last-Modified", "")
        except HTTPError as error:
            if error.code in (403, 429):
                self.refusals += 1
                if self.refusals >= 3:
                    raise RuntimeError(f"public wiki refused {self.refusals} requests ({error.code})")
            return None, ""

    def batch(self, titles):
        resolved, pages = {}, {}
        for title in titles:
            (text, modified), final = self._raw(title), title
            redirect = re.match(r"\s*#REDIRECT\s*\[\[([^\]|#]+)", text or "", re.I)
            if redirect:
                final = normalize_title(redirect[1])
                text, modified = self._raw(final)
            if text is None:
                resolved[title] = None
                continue
            pages[final] = {"revid": None, "timestamp": modified, "text": text}
            resolved[title] = final
        return resolved, pages


def crawl(fetcher, seeds, cap=PAGE_CAP):
    """Fetch shared pages, module reference and ICHL pages, then their linked pages."""
    modules = seeds["modules"]
    first = list(dict.fromkeys(seeds["shared"] + [m["reference"] for m in modules.values()]
                               + list(modules)))[:cap]
    resolved, pages = fetcher.batch(first)

    def text_of(title):
        final = resolved.get(title)
        return pages[final]["text"] if final else ""

    numbered = [t for t in numbered_module_links(text_of(SH4_INDEX)) if t not in resolved][:cap - len(pages)]
    more_resolved, more = fetcher.batch(numbered) if numbered else ({}, {})
    resolved.update(more_resolved)
    pages.update(more)

    texts = {title: text_of(title) for title in resolved if resolved[title]}
    refs = {module_id: m["reference"] for module_id, m in modules.items()}
    links, order, dropped = plan_links(refs, texts, cap - len(pages), seeds.get("per_module", LINKS_PER_MODULE))
    extra_resolved, extra = fetcher.batch(order) if order else ({}, {})
    resolved.update(extra_resolved)
    pages.update(extra)
    return {"pages": pages, "resolved": resolved, "numbered": numbered, "module_links": links,
            "dropped_by_cap": dropped}


# ---------------------------------------------------------------- mirror run

def run_on_mirror(seeds):
    """Copy this file and the seeds to a private folder on the mirror, crawl there, bring the result back.

    The folder is made by mktemp on the mirror: new, owned by us and closed to other accounts. A name we
    chose ourselves could be made first by someone else on that host, who could then swap the script.
    """
    with tempfile.TemporaryDirectory() as tmp:
        seed_file, out_file = Path(tmp) / "seeds.json", Path(tmp) / "crawl.json"
        seed_file.write_text(json.dumps(seeds), encoding="utf-8")
        ssh = ["ssh", "-o", "BatchMode=yes", MIRROR_SSH]
        made = subprocess.run(ssh + ["mktemp -d /tmp/brief-corpus.XXXXXXXXXX"], check=True,
                              capture_output=True, text=True).stdout.strip()
        if not re.fullmatch(r"/tmp/brief-corpus\.[A-Za-z0-9]{10}", made):
            raise SystemExit("The mirror did not return a working folder.")
        remote = made
        try:
            subprocess.run(["scp", "-q", "-o", "BatchMode=yes", __file__, str(seed_file),
                            f"{MIRROR_SSH}:{remote}/"], check=True)
            command = (f"cd {remote} && python3 -I brief_corpus.py crawl --seeds seeds.json "
                       f"--out crawl.json --api {shlex.quote(MIRROR_API)} --host {shlex.quote(MIRROR_HOST)}")
            subprocess.run(ssh + [command], check=True)
            subprocess.run(["scp", "-q", "-o", "BatchMode=yes", f"{MIRROR_SSH}:{remote}/crawl.json",
                            str(out_file)], check=True)
        finally:
            subprocess.run(ssh + [f"rm -rf {remote}"], check=False)
        return json.loads(out_file.read_text(encoding="utf-8"))


def public_revision(title):
    """(current public revid, sha256 of the public raw text) or (None, None) if unreadable."""
    def get(action):
        url = f"{PUBLIC}/index.php?" + urlencode({"title": title.replace(" ", "_"), "action": action})
        request = urllib.request.Request(url, headers={"User-Agent": BROWSER_UA})
        with urllib.request.urlopen(request, timeout=60) as response:
            return response.read().decode("utf-8", "replace")
    try:
        info = get("info")
        time.sleep(1.1)
        raw = get("raw")
    except (HTTPError, URLError):
        return None, None
    match = re.search(r'"wgCurRevisionId":(\d+)', info)
    return (int(match[1]) if match else None), text_sha(raw)


# ---------------------------------------------------------------- decks

def fetch_deck(deck_id):
    """(status, text, title) for a deck's plain-text export; text is None unless usable."""
    url = f"https://docs.google.com/presentation/d/{deck_id}/export?format=txt"
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    request = urllib.request.Request(url, headers={"User-Agent": BROWSER_UA})
    try:
        with opener.open(request, timeout=60) as response:
            body = response.read().decode("utf-8", "replace")
            kind = response.headers.get("Content-Type", "")
            title = deck_title(response.headers.get("Content-Disposition", ""))
            status = response.status
    except HTTPError as error:
        return error.code, None, ""
    except URLError as error:
        return f"error: {error.reason}", None, ""
    if status != 200 or "text/html" in kind or looks_like_html(body):
        return f"{status} {kind or 'no content-type'}", None, ""
    return 200, body, title


# ---------------------------------------------------------------- commands

def registry():
    sys.path.insert(0, str(ROOT / "scripts"))
    from studio_authoring import registry_entries
    return registry_entries()


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def command_fetch(args):
    entries = registry()
    seeds = {"shared": SHARED, "per_module": LINKS_PER_MODULE,
             "modules": {key: {"reference": e["reference_title"]} for key, e in sorted(entries.items())}}
    origin = "mirror"
    if not args.prod:
        for attempt in range(3):
            try:
                result = run_on_mirror(seeds)
                break
            except (subprocess.CalledProcessError, json.JSONDecodeError, OSError) as error:
                print(f"mirror attempt {attempt + 1} failed: {error}", file=sys.stderr)
                time.sleep(5)
        else:
            origin = "prod"
    else:
        origin = "prod"
    if origin == "prod":
        result = crawl(RawFetcher(), seeds)
    pages, resolved = result["pages"], result["resolved"]
    print(f"crawl: {len(pages)} pages, {sum(v is None for v in resolved.values())} missing titles, "
          f"{len(result['dropped_by_cap'])} links dropped by the cap")

    match = None
    if origin == "mirror" and CHECK_PAGE in pages:
        public_revid, public_sha = public_revision(CHECK_PAGE)
        mine = pages[CHECK_PAGE]
        print(f"check {CHECK_PAGE!r}: mirror revid {mine['revid']} sha256 {text_sha(mine['text'])}; "
              f"public revid {public_revid} sha256 {public_sha}")
        match = None if public_revid is None else public_revid == mine["revid"]

    def citation(title, page):
        revid = page["revid"] if match else None
        return revid, public_url(title, revid)

    index = {"pages": {}, "decks": {}, "modules": {}, "missing": sorted(t for t, f in resolved.items() if f is None)}
    manifest_pages = []
    for title, page in sorted(pages.items()):
        revid, url = citation(title, page)
        record = {"title": title, "revid": revid, "timestamp": page["timestamp"], "url": url,
                  "text": page["text"], "sha256": text_sha(page["text"]), "origin": origin}
        name = f"pages/{safe_name(title)}.json"
        write_json(CORPUS / name, record)
        index["pages"][title] = {"file": name, "revid": revid, "timestamp": page["timestamp"],
                                 "sha256": record["sha256"], "url": url}
        manifest_pages.append({k: record[k] for k in ("title", "revid", "timestamp", "sha256", "url")})
    for requested, final in resolved.items():  # redirects: the requested title points at the target's file
        if final and requested != final and requested not in index["pages"]:
            index["pages"][requested] = index["pages"][final]

    def final_titles(titles):
        out = []
        for title in titles:
            final = resolved.get(title)
            if final and final not in out:
                out.append(final)
        return out

    module_pages = {key: final_titles([seeds["modules"][key]["reference"], key] + result["module_links"].get(key, []))
                    for key in seeds["modules"]}

    # Decks: module and SH4 pages first, then every other captured page.
    priority = [t for titles in module_pages.values() for t in titles]
    priority += final_titles([SH4_INDEX] + result["numbered"] + SHARED)
    ordered = list(dict.fromkeys(priority + sorted(pages)))
    deck_ids, embeds = [], []
    for title in ordered:
        ids, embedded = extract_deck_ids(pages[title]["text"])
        deck_ids += [d for d in ids if d not in deck_ids]
        embeds += [e for e in embedded if e not in embeds]
    tried = deck_ids[:DECK_CAP]
    refused = {}
    for deck_id in tried:
        path = CORPUS / "decks" / f"{deck_id}.json"
        if path.is_file() and not args.refresh_decks:
            deck = json.loads(path.read_text(encoding="utf-8"))
        else:
            time.sleep(1.0)
            status, text, title = fetch_deck(deck_id)
            if text is None:
                refused[deck_id] = str(status)
                continue
            deck = {"id": deck_id, "title": title, "url": f"https://docs.google.com/presentation/d/{deck_id}",
                    "text": text, "sha256": text_sha(text), "fetched": now()}
            write_json(path, deck)
        index["decks"][deck_id] = {"file": f"decks/{deck_id}.json", "url": deck["url"], "title": deck["title"],
                                   "sha256": deck["sha256"], "fetched": deck["fetched"]}
    for key, titles in module_pages.items():
        decks = []
        for title in titles:
            decks += [d for d in extract_deck_ids(pages[title]["text"])[0] if d in index["decks"] and d not in decks]
        index["modules"][key] = {"pages": titles, "decks": decks}
    write_json(CORPUS / "index.json", index)
    write_json(CORPUS / "fetch-log.json", {
        "finished": now(), "origin": origin, "revids_match_public": match,
        "numbered_sh4_pages": result["numbered"], "dropped_by_cap": result["dropped_by_cap"],
        "decks_found": len(deck_ids), "decks_over_cap": deck_ids[DECK_CAP:], "decks_refused": refused,
        "embed_decks_skipped": embeds})
    write_json(MANIFEST, {
        "captured": now(),
        "origin": ("OSE wiki local mirror (MediaWiki API); citations point at the public wiki"
                   if origin == "mirror" else "public OSE wiki (action=raw)"),
        "revids_match_public": match, "pages": manifest_pages,
        "decks": [{"id": d, "title": v["title"], "url": v["url"], "sha256": v["sha256"]}
                  for d, v in index["decks"].items()]})
    print(f"decks: {len(index['decks'])} captured, {len(refused)} refused, "
          f"{len(deck_ids) - len(tried)} over cap, {len(embeds)} embed-only skipped")
    return 0


def command_status(args):
    path = CORPUS / "index.json"
    if not path.is_file():
        print(f"no index at {path}")
        return 1
    index = json.loads(path.read_text(encoding="utf-8"))
    files = {v["file"] for v in index["pages"].values()}
    size = sum(p.stat().st_size for p in CORPUS.rglob("*") if p.is_file())
    with_ref = sum(1 for m in index["modules"].values() if m["pages"])
    print(f"pages: {len(files)} files ({len(index['pages'])} titles incl. redirects), "
          f"missing titles: {len(index['missing'])}")
    print(f"decks: {len(index['decks'])}")
    print(f"modules: {len(index['modules'])}, with at least one page: {with_ref}")
    print(f"size on disk: {size / 1e6:.1f} MB in {CORPUS}")
    return 0


def command_crawl(args):
    """Runs on the mirror host: crawl the loopback API and write the result to --out."""
    seeds = json.loads(Path(args.seeds).read_text(encoding="utf-8"))
    result = crawl(ApiFetcher(args.api, args.host), seeds)
    Path(args.out).write_text(json.dumps(result), encoding="utf-8")
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = parser.add_subparsers(dest="command", required=True)
    fetch = sub.add_parser("fetch", help="crawl the wiki and decks into the corpus cache")
    fetch.add_argument("--prod", action="store_true", help="skip the mirror and read the public wiki")
    fetch.add_argument("--refresh-decks", action="store_true", help="re-download decks already cached")
    sub.add_parser("status", help="summarize the cached corpus")
    remote = sub.add_parser("crawl", help="(runs on the mirror host) crawl a MediaWiki API")
    remote.add_argument("--seeds", required=True)
    remote.add_argument("--out", required=True)
    remote.add_argument("--api", default=MIRROR_API)
    remote.add_argument("--host", default=MIRROR_HOST)
    args = parser.parse_args(argv)
    return {"fetch": command_fetch, "status": command_status, "crawl": command_crawl}[args.command](args)


if __name__ == "__main__":
    sys.exit(main())
