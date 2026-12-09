"""Extract the cited door framing faces from the OSE SH4 master using FreeCAD Python."""
from hashlib import sha256
import json
from pathlib import Path

import FreeCAD
import Part  # Register Part feature types before opening the file.

SOURCE = "https://drive.google.com/file/d/144Nv-Esxe3_kN4BwLTOm7HYDOBJqvu0S/view"
DIGEST = "bad24f43c49b22d36e4db596e6267f78713c0a8a54017c6e5fe8f60d291139b0"


DOORS = {
    "double-door": ("Cut002002002003002013", "First floor · double door"),
    "back-door": ("Compound004002086002003069", "First floor · back door"),
    "garage-personnel": ("Cut002002002003002018", "First floor · personnel door to garage"),
    "terrace": ("Cut002002002003002019", "Second floor · terrace"),
    "bathroom-first": ("Cut002002002003002020", "First floor · bathroom"),
    "understairs": ("Cut002002002003002022", "First floor · understairs closet"),
    "bathroom-second": ("Cut002002002003002023", "Second floor · bathroom"),
}


def inventory(doc):
    variants = []
    for key, (object_name, title) in DOORS.items():
        obj = doc.getObject(object_name)
        members = []
        for index, solid in enumerate(obj.Shape.Solids, 1):
            bounds = solid.BoundBox
            sizes = [bounds.XLength, bounds.YLength, bounds.ZLength]
            x, y, z = sorted(sizes)
            # Classify only axis-aligned rectangular solids with matching net section.
            box = solid.isValid() and min(sizes) > 0 and abs(solid.Volume / (x*y*z) - 1) < 0.0001
            stock = None
            if box and abs(x / 25.4 - 1.5) < 0.002:
                for depth, nominal in ((3.5, "2x4"), (5.5, "2x6"), (7.25, "2x8"),
                                       (9.25, "2x10"), (11.25, "2x12")):
                    if abs(y / 25.4 - depth) < 0.002:
                        stock = "MPL-01-" + nominal
                        break
            members.append({"solid": index, "size_in": [round(n/25.4, 4) for n in sizes],
                            "origin_in": [round(n/25.4, 5) for n in (bounds.XMin,bounds.YMin,bounds.ZMin)],
                            "valid": solid.isValid(), "proposed_part": stock})
        variants.append({"id": key, "title": title, "object": obj.Name, "label": obj.Label,
                         "parent": "ICHL-302", "members": members})
    return variants


def extract(path, variant_path=None):
    digest = sha256(path.read_bytes()).hexdigest()
    if digest != DIGEST:
        raise ValueError("Source revision changed. Reidentify the named solids before measuring.")
    doc = FreeCAD.openDocument(str(path.resolve()))
    try:
        double = doc.getObject("Cut002002002003002013")
        garage = doc.getObject("Compound068")
        if variant_path:
            variant = FreeCAD.newDocument("MaysvilleDoubleDoor")
            try:
                obj = variant.addObject("Part::Feature", "DoubleDoorFrame")
                obj.Label = double.Label
                obj.Shape = double.Shape.copy()
                for name, value in (("SourceURL", SOURCE), ("SourceSHA256", digest),
                                    ("SourceObject", double.Name), ("RegistryID", "ICHL-302")):
                    obj.addProperty("App::PropertyString", name, "Provenance")
                    setattr(obj, name, value)
                variant.recompute()
                variant.saveAs(str(variant_path.resolve()))
            finally:
                FreeCAD.closeDocument(variant.Name)
        # Global bounds in inches. Keep FreeCAD's one-based solid numbers for inspection.
        def face(obj, solid, axis):
            return getattr(obj.Shape.Solids[solid - 1].BoundBox, axis) / 25.4

        def measure(label, a, b):
            obj, i, axis = a
            end, j, end_axis = b
            return {"label": label, "inches": round(face(end, j, end_axis) - face(obj, i, axis), 4),
                    "from": f"{obj.Name}.Solid{i}.{axis}", "to": f"{end.Name}.Solid{j}.{end_axis}"}

        def stud_at(edge, x):
            return next(i for i, s in enumerate(garage.Shape.Solids, 1)
                        if abs(getattr(s.BoundBox, edge) / 25.4 - x) < .001
                        and abs(s.BoundBox.YMin / 25.4 + 48) < .001
                        and abs(s.BoundBox.ZMin / 25.4 - 1.5) < .001
                        and abs(s.BoundBox.ZMax / 25.4 - 83.25) < .001)

        rows = [
            measure("Double door · between trimmer faces", (double,3,"XMax"), (double,15,"XMin")),
            measure("Double door · upper horizontal member depth", (double,1,"ZMin"), (double,1,"ZMax")),
            measure("Garage · between framing faces", (garage,stud_at("XMax",551.25),"XMax"),
                    (garage,stud_at("XMin",744.75),"XMin")),
            measure("Garage · between inner trim faces", (doc.Box118,1,"XMax"), (doc.Box289,1,"XMin")),
        ]
        return {"file": "Maysville MO - 1.3k - 2022-23.fcstd", "source": SOURCE, "sha256": digest,
                "objects": len(doc.Objects), "measurements": rows, "variants": inventory(doc),
                "double_door_shape": {"object": double.Name, "solids": len(double.Shape.Solids),
                                      "invalid_solids": [i for i, s in enumerate(double.Shape.Solids, 1) if not s.isValid()]},
                "wall_top": {"object": double.Name, "face": "Solid11.ZMax",
                             "z_mm": round(face(double,11,"ZMax") * 25.4, 3)}}
    finally:
        FreeCAD.closeDocument(doc.Name)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("master", type=Path)
    parser.add_argument("--double-door", type=Path, help="Export the measured frame with its source coordinates.")
    args = parser.parse_args()
    print(json.dumps(extract(args.master, args.double_door), indent=2))
