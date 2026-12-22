"""Refresh the two public OSE indexes. Requires beautifulsoup4 and curl.

Usage: python scripts/index_learning.py reports/ose-index [--refresh]
The cache keeps source HTML out of the published artifact. Only titles, links,
revision IDs and rough indicators of page depth are exported.
"""
import argparse
import json
import re
import subprocess
import time
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup

BASE = "https://wiki.opensourceecology.org"
INDEXES = ["Existing_Part_Libraries_at_OSE", "Iconic_Learning_for_the_Future_Builders_Acadamy"]
TARGET = Path(__file__).resolve().parents[1] / "web/data/coach/ose-index.json"


def fetch(url, path, refresh):
    if refresh or not path.exists():
        time.sleep(0.5)
        raw = subprocess.check_output(["curl", "-fsSL", "--max-time", "30", url])
        if b"mw-parser-output" not in raw:
            raise ValueError(f"Expected a wiki article at {url}")
        path.write_bytes(raw)
    return BeautifulSoup(path.read_bytes(), "html.parser")


def revision(page):
    link = page.select_one("#t-permalink a")
    return int(re.search(r"oldid=(\d+)", link["href"])[1])


def index(cache, refresh):
    (cache / "pages").mkdir(parents=True, exist_ok=True)
    result = {}
    for i, name in enumerate(INDEXES):
        url = f"{BASE}/wiki/{name}"
        page = fetch(url, cache / f"src{i}", refresh)
        rows = []
        group = None
        for tr in page.select_one("table.wikitable.sortable").select("tr"):
            cells = tr.select("td")
            if not cells:
                if tr.select_one("th[colspan]"):
                    group = tr.get_text(strip=True)
                continue
            link = tr.select_one("td a")
            href = urljoin(BASE, link["href"])
            parsed = urlsplit(href)
            if parsed.scheme != "https" or parsed.hostname not in ("wiki.opensourceecology.org", "docs.google.com"):
                raise ValueError(href)
            item = {"title": link.get_text(strip=True), "url": href}
            if i == 0:
                item["group"] = cells[2].get_text(strip=True)
            else:
                item["group"] = group
                if href.startswith(BASE + "/wiki/"):
                    path = cache / "pages" / parsed.path[6:].replace("/", "_")
                    try:
                        source = fetch(href, path, refresh)
                        body = source.select_one(".mw-parser-output")
                        for element in body.select("#toc, .mw-editsection, script, style"):
                            element.decompose()
                        item.update(revision=revision(source), words=len(body.get_text(" ", strip=True).split()),
                                    links=len(body.select("a.external")))
                    except (subprocess.CalledProcessError, ValueError, AttributeError, TypeError):
                        print("Could not measure", href)
            rows.append(item)
        if not rows or (i and not group):
            raise ValueError("Missing index rows or topic headings")
        result[["libraries", "learning"][i]] = {"url": url, "revision": revision(page), "items": rows}
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    TARGET.write_text(json.dumps(index(args.cache, args.refresh), ensure_ascii=False, indent=2) + "\n")
