"""The corpus helpers: which wiki links count as articles, which slide links are decks, file names."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import brief_corpus as bc


def test_links_are_articles_in_order_without_duplicates():
    text = """See [[Wall_Framing]] and [[wall Framing|the walls]], [[Truss Schema#Top chord]].
    [[File:Panel.jpg|thumb]] [[Category:Housing]] [[:Category:SH4]] [[Template:Box]]
    [[User:Marcin]] [[User talk:Marcin]] [[Special:RecentChanges]] [[Marcin Log]]
    [[wikipedia:Stud (building)]] [[#Local anchor]] [[/Subpage]] [[Iconic CAD: Notes]]
    [[Roof%20Schema]] [[Doors &amp; Windows]]"""
    assert bc.extract_links(text) == ["Wall Framing", "Truss Schema", "Iconic CAD: Notes",
                                      "Roof Schema", "Doors & Windows"]


def test_full_wiki_urls_count_as_links_in_document_order():
    text = """[[Seed Eco-Home 4]]
    * https://wiki.opensourceecology.org/wiki/1_Grading_+_Site_Prep
    *{{check}} https://wiki.opensourceecology.org/wiki/3_Foundation_(Slab_or_Portable)
    [https://wiki.opensourceecology.org/wiki/X_Trellis trellis]
    https://wiki.opensourceecology.org/wiki/File:Truss.png
    https://wiki.opensourceecology.org/wiki/Roof?action=history"""
    assert bc.extract_links(text) == ["Seed Eco-Home 4", "1 Grading + Site Prep",
                                      "3 Foundation (Slab or Portable)", "X Trellis", "Roof"]
    assert bc.numbered_module_links(text) == ["1 Grading + Site Prep", "3 Foundation (Slab or Portable)",
                                              "X Trellis"]


def test_extract_links_handles_empty_text():
    assert bc.extract_links("") == []
    assert bc.extract_links(None) == []


def test_numbered_module_links_keep_only_numbered_pages():
    text = "[[1 Grading + Site Prep]] [[Seed Eco-Home 4]] [[12 Wall Panels|walls]] [[43 Planters + Growing Beds]]"
    assert bc.numbered_module_links(text) == ["1 Grading + Site Prep", "12 Wall Panels",
                                              "43 Planters + Growing Beds"]


def test_deck_ids_and_embeds_are_separated():
    text = """https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#slide=id.p
    https://docs.google.com/presentation/u/0/d/1ZZZZZZZZZZZZZZZZZZZZZZZZZ/pub
    https://docs.google.com/presentation/d/e/2PACX-1vTabcdefghijklmnopqrstuvwxyz/pubembed?start=false
    again https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/view
    too short https://docs.google.com/presentation/d/abc/edit"""
    ids, embeds = bc.extract_deck_ids(text)
    assert ids == ["1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789", "1ZZZZZZZZZZZZZZZZZZZZZZZZZ"]
    assert embeds == ["2PACX-1vTabcdefghijklmnopqrstuvwxyz"]


def test_safe_name_is_stable_and_filesystem_safe():
    name = bc.safe_name("Doors / Windows: 1 + 2?")
    assert name == bc.safe_name("Doors / Windows: 1 + 2?")
    assert len(name) == 40 and all(c in "0123456789abcdef" for c in name)
    assert bc.safe_name("Wall Framing") != bc.safe_name("Wall_Framing")


def test_public_urls():
    assert bc.public_url("Wall Framing", 327956) == "https://wiki.opensourceecology.org/index.php?oldid=327956"
    assert bc.public_url("1 Grading + Site Prep") == "https://wiki.opensourceecology.org/wiki/1_Grading_+_Site_Prep"
    assert bc.public_url("Doors & Windows") == "https://wiki.opensourceecology.org/wiki/Doors_%26_Windows"


def test_deck_title_from_content_disposition():
    assert bc.deck_title("attachment; filename=\"Wall Panel.txt\"; filename*=UTF-8''Wall%20Panel%E2%80%93v2.txt") == "Wall Panel\u2013v2"
    assert bc.deck_title('attachment; filename="Roof.txt"') == "Roof"
    assert bc.deck_title(None) == ""


def test_html_sign_in_pages_are_not_deck_text():
    assert bc.looks_like_html("<!DOCTYPE html><html><head><title>Sign in</title>")
    assert not bc.looks_like_html("Wall panel build\n\nSlide 2\nNail 16d at 6 in.")


def test_plan_links_caps_per_module_and_total():
    texts = {"Ref A": "[[Ref A]] [[X]] [[Y]] [[Z]]", "Ref B": "[[Y]] [[W]]", "Y": ""}
    chosen, order, dropped = bc.plan_links({"ICHL-001": "Ref A", "ICHL-002": "Ref B"}, texts, cap_left=2, per_module=2)
    assert chosen == {"ICHL-001": ["X", "Y"], "ICHL-002": ["Y", "W"]}
    assert order == ["X", "W"] and dropped == []
    chosen, order, dropped = bc.plan_links({"ICHL-001": "Ref A", "ICHL-002": "Ref B"}, texts, cap_left=1, per_module=3)
    assert order == ["X"] and dropped == ["Z", "W"]


def test_text_sha_is_sha256_of_utf8():
    assert bc.text_sha("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
