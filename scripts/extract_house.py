"""Measure every solid in the Maysville Seed Eco-Home 4 model, with its label path, using FreeCAD Python.

    PYTHONPATH=$ENV/lib $ENV/bin/python scripts/extract_house.py MASTER.FCStd

Writes library/ichl/house/sh4-members.json. Sizes and positions are inches, axis-aligned bounds in the model's
own coordinates. "fill" appears on a solid that does not fill its bounds: a slope, notch, hole or cutout. Its
bounds are then the space it takes up, not its cut size. If it is one flat outline of constant thickness, "outline"
gives the corners in the two other axes and "along" the axis the thickness runs in. Any other shape with straight
edges gets "sections": for each axis, the loops cut by a plane 47% of the way through its bounds.
The exact middle often lies on a face.
"""
from hashlib import sha256
import json
from math import hypot
from pathlib import Path
import sys

import FreeCAD
import Part  # noqa: F401  registers Part features before the file opens

from extract_maysville import DIGEST, SOURCE

OUT = Path(__file__).resolve().parents[1] / "library/ichl/house/sh4-members.json"
GROUP = "App::DocumentObjectGroup"


def inches(values):
    return [round(v / 25.4, 3) + 0.0 for v in values]


def off_line(p, a, b):
    """How far p is from the straight run between its neighbors a and b."""
    long = hypot(b[0] - a[0], b[1] - a[1])
    return abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) / long if long else hypot(p[0] - a[0], p[1] - a[1])


def outline(solid):
    """The corners of a flat shape cut square through its thickness, or None for anything else."""
    b = solid.BoundBox
    for i, (axis, thick) in enumerate((("x", b.XLength), ("y", b.YLength), ("z", b.ZLength))):
        for face in solid.Faces:
            if face.Surface.TypeId != "Part::GeomPlane" or abs(abs(face.normalAt(0, 0)[i]) - 1) > 1e-6:
                continue
            if abs(face.Area * thick / solid.Volume - 1) > 1e-4 or len(face.Wires) != 1:
                continue
            if any(e.Curve.TypeId not in ("Part::GeomLine", "Part::GeomLineSegment") for e in face.Edges):
                continue
            f = face.BoundBox  # a web of a bent sheet has the right volume by chance; the outline has to span the whole piece
            if any(abs(p - q) > 0.05 for k, (p, q) in enumerate(((f.XLength, b.XLength), (f.YLength, b.YLength), (f.ZLength, b.ZLength))) if k != i):
                continue
            points = [inches([c for k, c in enumerate(v.Point) if k != i]) for v in face.OuterWire.OrderedVertexes]
            # Drop points in the middle of a straight run, left by joined pieces.
            keep = [p for n, p in enumerate(points) if off_line(p, points[n - 1], points[(n + 1) % len(points)]) > 0.01]
            return axis, keep
    return None


def sections(solid):
    """The straight-edged loops cut 47% of the way through a shape, square to each axis."""
    b, found = solid.BoundBox, {}
    for i, axis in enumerate("xyz"):
        normal = FreeCAD.Vector(*(1 if k == i else 0 for k in range(3)))
        middle = (b.XMin + .47 * b.XLength, b.YMin + .47 * b.YLength, b.ZMin + .47 * b.ZLength)[i]
        loops = solid.slice(normal, middle)
        if not loops or any(e.Curve.TypeId not in ("Part::GeomLine", "Part::GeomLineSegment") for w in loops for e in w.Edges):
            return None
        found[axis] = [[inches([c for k, c in enumerate(v.Point) if k != i]) for v in w.OrderedVertexes] for w in loops]
    return found


def extract(path):
    if sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("This is not the model revision these labels were read from.")
    doc = FreeCAD.openDocument(str(path.resolve()))
    parent = {child.Name: o for o in doc.Objects if o.TypeId == GROUP for child in o.Group}
    rows, skipped = [], 0
    for o in doc.Objects:
        # An object outside every group is the source of a cut or a copy, not a piece of the house.
        if o.TypeId == GROUP or o.Name not in parent or not hasattr(o, "Shape"):
            continue
        path_labels, at = [o.Label.strip()], o
        while at.Name in parent:
            at = parent[at.Name]
            path_labels.insert(0, at.Label.strip())
        solids = []
        for s in o.Shape.Solids:
            b = s.BoundBox
            size = [b.XLength, b.YLength, b.ZLength]
            box = size[0] * size[1] * size[2]
            if box < 1 or s.Volume < 1:  # leftovers with no size or no volume
                skipped += 1
                continue
            row = {"size": inches(size), "at": inches([b.XMin, b.YMin, b.ZMin])}
            fill = s.Volume / box
            if abs(fill - 1) > 0.001:
                row["fill"] = round(fill, 3)
                if shape := outline(s):
                    row["along"], row["outline"] = shape
                elif len(s.Faces) <= 60 and (cuts := sections(s)):
                    row["sections"] = cuts
            solids.append(row)
        if solids:
            rows.append({"object": o.Name, "path": path_labels, "solids": solids})
    return {"format": "ose-house-members/1", "house": "Seed Eco-Home 4, Maysville, 2022-23",
            "source": SOURCE, "sha256": DIGEST, "units": "in", "empty_solids_skipped": skipped, "objects": rows}


if __name__ == "__main__":
    data = extract(Path(sys.argv[-1]))
    head = {k: v for k, v in data.items() if k != "objects"}
    lines = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in data["objects"])
    OUT.write_text(json.dumps(head, ensure_ascii=False)[:-1] + ', "objects": [\n' + lines + "\n]}\n", encoding="utf-8")
    print(len(data["objects"]), "objects,", sum(len(r["solids"]) for r in data["objects"]), "solids")
