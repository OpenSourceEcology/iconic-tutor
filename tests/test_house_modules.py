import json
from pathlib import Path
import sys

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import house_modules as house


def test_committed_sort_is_current():
    assert json.loads(house.OUT.read_text(encoding="utf-8")) == house.build()


def test_every_module_once_and_sizes_only_where_the_model_has_them():
    rows = house.build()["modules"]
    assert len(rows) == len({r["id"] for r in rows}) == 303
    for r in rows:
        assert (r["sizes"] == "model") == (r["object_count"] > 0) == bool(r["objects"])


def test_walls_with_and_without_openings_are_different_objects():
    members = json.loads((house.HOUSE / "sh4-members.json").read_text(encoding="utf-8"))
    table = house.needs()
    plain, window = (({o["object"] for o in house.matches(members, table[k]["objects"], table[k]["note"])}) for k in ("ICHL-015", "ICHL-016"))
    assert plain and window and not plain & window


@pytest.mark.parametrize("old, new, message", [
    ("Sill plate ramsetting", "Sill plate gluing", "does not say"),
    ("2x6 - sill plate", "2x9 - sill plate", "nothing in the house model"),
])
def test_unsupported_rows_stop_the_sort(tmp_path, monkeypatch, old, new, message):
    text = (house.HOUSE / "needs.tsv").read_text(encoding="utf-8")
    assert old in text
    changed = tmp_path / "needs.tsv"
    changed.write_text(text.replace(old, new), encoding="utf-8")
    real = house.needs
    monkeypatch.setattr(house, "needs", lambda: real(changed))
    with pytest.raises(ValueError, match=message):
        house.build()
