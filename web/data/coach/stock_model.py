"""Build named, editable FreeCAD boxes from measured dimensions in inches."""
import json
import math

import FreeCAD as App
import Part


def build(members):
    if not isinstance(members, list) or not 1 <= len(members) <= 1000:
        raise ValueError("Choose between 1 and 1,000 solids.")
    doc = App.newDocument("SlideIcons")
    try:
        for row in members:
            label = row["id"]
            if not isinstance(label, str) or not 1 <= len(label) <= 128:
                raise ValueError("Each solid needs a short label.")
            def values(keys, lower):
                numbers = [row[key] for key in keys]
                if not all(type(n) in (int, float) and math.isfinite(n) and lower < n <= 100000 for n in numbers):
                    raise ValueError("Invalid solid dimensions or placement.")
                return [n * 25.4 for n in numbers]

            size = values(("width_in", "depth_in", "height_in"), 0)
            xyz = values(("x_in", "y_in", "z_in"), -100000)
            box = doc.addObject("Part::Box", "Member")
            box.Label = label
            box.Length, box.Width, box.Height = size
            box.Placement = App.Placement(App.Vector(*xyz), App.Rotation())
        doc.recompute()
        if any(obj.Shape.isNull() or not obj.Shape.isValid() for obj in doc.Objects):
            raise ValueError("FreeCAD could not produce valid solids.")
        return doc
    except Exception:
        App.closeDocument(doc.Name)
        raise
