"""Rebuild the Maysville trimmer teaching package with FreeCAD Python."""
import csv
from io import StringIO
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web/data/coach"
sys.path.insert(0, str(DATA))
import FreeCAD as App
import Part
from stock_model import build

PART = "MPL-01-2x6"
LABEL = "Maysville double door · left trimmer"
NOTES = {
    "geometry": "Select Solid3 of the double-door frame. Its modeled net section is 1.5 × 5.5 in and its length is 91.8748 in (about 91 7/8 in). The reference FCStd has editable dimensions.",
    "connections": "In the model the bottom meets Solid19, the top meets Solid14, and the outboard side meets Solid4. Fastener type, spacing and attachment sequence need a build detail.",
    "rationale": "Solid3 defines the left face of the double-door framing opening. Its stock family is reusable. Length, opening and placement belong to this occurrence.",
    "bom": "One modeled occurrence of nominal 2×6 lumber. Record grade, species, purchase length, supplier and price from procurement evidence.",
    "instructions": "Identify the first-floor double-door frame in the master. Select its left inner trimmer, compare the cut list with the source, and match the two end faces in the assembly. Obtain the fastening detail before fabrication.",
    "drawings": "The dimensioned reference view shows the long axis and end section. The frame extract retains the original axes for comparison.",
    "cheatsheet": "First-floor double door, left side as X increases. Find Solid3 at Z = 3 in. Across the clear opening, the opposing trimmer is Solid15.",
    "cuts": "One rectangular piece from net 1.5 × 5.5 in stock, modeled length 91.8748 in with square ends. Shop allowance, kerf and permissible deviation require a fabrication record.",
    "qc": "Reopen the FCStd. Check one valid solid and compare all six bounding faces and its volume to the source solid. A site measurement and fit check are open.",
    "interfaces": "Use Solid3.XMax and Solid15.XMin for the double-door framing opening. Use Solid3.ZMin and ZMax for its cut length. Preserve the master coordinate system.",
    "icons": "The stock icon instance specifies a net section, cut length and XYZ origin in inches. The supplied macro builds an editable box from these parameters in FreeCAD.",
}
FILES = dict(zip(NOTES, ("trimmer.FCStd","connections.json","rationale.txt","bom.csv","instructions.txt",
                          "drawing.svg","field-card.txt","cuts.csv","qc.json","interfaces.json","icon.json")))


def csv_text(header, row):
    output = StringIO()
    csv.writer(output).writerows([header, row])
    return output.getvalue()


def generate():
    receipt = json.loads((DATA / "maysville.json").read_text())
    frame = next(r for r in receipt["variants"] if r["id"] == "double-door")
    m = next(r for r in frame["members"] if r["solid"] == 3)
    assert m["valid"] and m["proposed_part"] == PART
    w, d, h = m["size_in"]
    x, y, z = m["origin_in"]
    box = dict(id=LABEL, width_in=w, depth_in=d, height_in=h, x_in=x, y_in=y, z_in=z)
    source = dict(url=receipt["source"], sha256=receipt["sha256"], object=frame["object"], solid=3)
    icon = {"schema":"ose-slide-icons/v1", "units":"in", "members":[box],
            "instances":[{"source":frame["object"]+".Solid3", "origin":[x,y,z],
                          "icon":{"kind":"stock","id":PART,"size":[w,d,h]}}]}
    serialize = lambda data: json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    record = {"id":PART, "parent":"ICHL-302", "label":LABEL, "source":source, "notes":NOTES, "files":FILES,
              "instance":{"module_id":PART,"scope":LABEL,"parameters":box,"interfaces":["Solid19","Solid14","Solid4"],"slide_icons":icon}}
    drawing = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 245" role="img">
<title>Left trimmer dimensioned views in inches</title><rect width="520" height="245" fill="white"/>
<g font-family="sans-serif" font-size="16" fill="#172e28"><text x="20" y="30">Maysville double-door left trimmer · inches</text>
<rect x="22" y="75" width="355" height="22" fill="#e6d0a4" stroke="#283d31"/><text x="100" y="65">{h} along Z</text>
<text x="22" y="125">Side view · {d} deep</text><rect x="419" y="65" width="15" height="55" fill="#e6d0a4" stroke="#283d31"/>
<text x="385" y="150">End section</text><text x="385" y="174">{w} × {d}</text><text x="20" y="206">Solid3 · model reference · views drawn to separate scales</text></g></svg>'''
    outputs = {FILES[k]:NOTES[k] + "\n" for k in ("rationale","instructions","cheatsheet")}
    outputs.update({"instance.json":serialize(record["instance"]), "source.json":serialize(source), "drawing.svg":drawing,
        "bom.csv":csv_text(["proposed_part","occurrence","quantity","grade","species","price"],[PART,LABEL,1,"unknown","unknown","unknown"]),
        "cuts.csv":csv_text(["part","qty","thickness_in","depth_in","modeled_length_in","ends"],[PART,1,w,d,h,"square"]),
        "connections.json":serialize({"solid":3,"adjacent":{"bottom":19,"top":14,"outboard":4},"fasteners":"unverified"}),
        "interfaces.json":serialize(receipt["measurements"][0]), "icon.json":serialize(icon),
        "stock_model.py":(DATA/"stock_model.py").read_text(),
        "Rebuild.FCMacro":'from pathlib import Path\nimport sys, json\nroot = Path(__file__).resolve().parent\nsys.path.insert(0, str(root))\nfrom stock_model import build\ndoc = build(json.loads((root / "icon.json").read_text())["members"])\nGui.activeDocument().activeView().viewAxonometric()\nGui.activeDocument().activeView().fitAll()\n',
        "README.txt":"Extract all files into one folder. Open trimmer.FCStd in FreeCAD. To reproduce it, run Rebuild.FCMacro from that folder. Edit the dimensions under members in icon.json to try a variation. Source coordinates are in inches. See qc.json for the comparison with the source.\n"})
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "trimmer.FCStd"
        doc = build([box])
        doc.saveAs(str(path))
        App.closeDocument(doc.Name)
        doc = App.openDocument(str(path))
        frame_doc = App.openDocument(str(DATA / "maysville-double-door.FCStd"))
        try:
            solid = doc.Objects[0].Shape
            original = frame_doc.DoubleDoorFrame.Shape.Solids[2]
            axes = ("XMin","XMax","YMin","YMax","ZMin","ZMax")
            error = max(abs(getattr(solid.BoundBox,k)-getattr(original.BoundBox,k)) for k in axes)
            relative = abs(solid.Volume / original.Volume - 1)
            if len(doc.Objects) != 1 or not solid.isValid() or error > 0.01 or relative > 0.00001:
                raise ValueError("The reopened part differs from the original CAD member.")
            outputs["qc.json"] = serialize({"valid_solids":len(solid.Solids),"max_face_error_mm":error,
                "relative_volume_error":relative,"comparison_limits":{"faces_mm":0.01,"relative_volume":0.00001},
                "manufacturing_tolerance":"unknown","field_check":"open"})
            outputs["trimmer.FCStd"] = path.read_bytes()
        finally:
            App.closeDocument(doc.Name)
            App.closeDocument(frame_doc.Name)
    (DATA / "trimmer.json").write_text(serialize(record))
    with ZipFile(DATA / "trimmer.zip", "w", ZIP_DEFLATED) as archive:
        for filename, data in sorted(outputs.items()):
            archive.writestr(filename, data)
        archive.writestr("record.json", serialize(record))


if __name__ == "__main__":
    generate()
