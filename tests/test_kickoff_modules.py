from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import kickoff_modules


def test_committed_files_are_current():
    kickoff_modules.main(check=True)
