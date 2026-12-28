from pathlib import Path
import sys
import json

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import kickoff_modules


def test_committed_files_are_current():
    kickoff_modules.main(check=True)


def test_all_module_boundaries_match_the_pinned_registry():
    registry = kickoff_modules.registry_entries()
    files = kickoff_modules.build()
    for module in json.loads(files["modules.json"]):
        item = json.loads(files[module["id"] + ".json"])
        boundary = next(k for k in item["known"] if k["field"] == "boundary")
        assert boundary["text"] == registry[item["id"]]["scope"], item["id"]
