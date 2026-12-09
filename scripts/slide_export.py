"""One bounded FreeCAD export, also used by the invited workshop."""
import json
import math
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import BoundedSemaphore

WORKERS = BoundedSemaphore(2)
MODEL = Path(__file__).resolve().parents[1] / "web/data/coach/stock_model.py"


def export(handler, body):
    members = body.get("members")
    if not isinstance(members, list) or not 1 <= len(members) <= 1000:
        return handler.json_response(422, {"error": "Choose between 1 and 1,000 solids."})
    for row in members:
        if not isinstance(row, dict) or not isinstance(row.get("id"), str) or not 1 <= len(row["id"]) <= 128:
            return handler.json_response(422, {"error": "Each solid needs a short label."})
        for key in ("x_in", "y_in", "z_in", "width_in", "depth_in", "height_in"):
            n = row.get(key)
            if type(n) not in (float, int) or not -100000 < n <= 100000 or not math.isfinite(n) or (key in ("width_in", "depth_in", "height_in") and n <= 0):
                return handler.json_response(422, {"error": "Check the dimensions and placement of each solid."})
    python = os.environ.get("STUDIO_FREECAD_PYTHON")
    if not python:
        return handler.json_response(503, {"error": "Use Download FreeCAD macro and run it in FreeCAD on your computer."})
    if not WORKERS.acquire(blocking=False):
        return handler.json_response(503, {"error": "The CAD workers are busy. Try again shortly."})
    try:
        with TemporaryDirectory(prefix="ose-slide-") as folder:
            result = Path(folder) / "SlideIcons.FCStd"
            job = subprocess.run([python, __file__, str(result)], input=json.dumps(members),
                                 text=True, capture_output=True, timeout=90, cwd=folder,
                                 env={**os.environ, "HOME":folder, "XDG_CACHE_HOME":folder+"/cache",
                                      "XDG_CONFIG_HOME":folder+"/config", "XDG_DATA_HOME":folder+"/data"})
            if job.returncode or not result.is_file():
                return handler.json_response(422, {"error": "FreeCAD could not compile the model. Check the preview or use the macro."})
            content = result.read_bytes()
    except (OSError, subprocess.TimeoutExpired):
        return handler.json_response(503, {"error": "FreeCAD is unavailable. Download the macro to run it locally."})
    finally:
        WORKERS.release()
    handler.send_response(200)
    handler.send_header("Content-Type", "application/octet-stream")
    handler.send_header("Content-Disposition", 'attachment; filename="SlideIcons.FCStd"')
    handler.send_header("Content-Length", str(len(content)))
    handler.send_header("Cache-Control", "no-store")
    handler.end_headers()
    handler.wfile.write(content)


if __name__ == "__main__":
    from runpy import run_path
    document = run_path(str(MODEL))["build"](json.load(sys.stdin))
    document.saveAs(sys.argv[1])
