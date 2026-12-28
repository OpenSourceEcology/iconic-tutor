# /// script
# requires-python = ">=3.11,<3.13"
# dependencies = ["cadquery==2.6.1"]
# ///
"""Run uv run water.py beside ICHL-011.json. All output is for review only."""
from pathlib import Path
import json
import math
import cadquery as cq

BASE = Path(__file__).resolve().parent
X, Z = (1, 0, 0), (0, 0, 1)


def build(schema):
    p = {k: v["value"] for k, v in schema["parameters"].items()}
    if not all(math.isfinite(x) and x > 0 for x in p.values()):
        raise ValueError("Parameters must be finite and positive")
    a, b = -p["inlet_run"], p["outlet_run"]
    h, c, w = p["setter_rise"], p["copper_od"], p["copper_wall"]
    pe, sdr = p["downstream_od"], p["downstream_sdr"]
    f, d = p["fitting_length"], p["fitting_od"]
    m, body = p["meter_length"] / 2, p["meter_od"]
    u = m + f + p["setter_return"]
    r, bottom = p["pit_od"] / 2, -p["pit_below_pipe"]
    inner, top = r - p["pit_wall"], p["depth"] - p["lid_thickness"]
    joint = r + f
    if not (2*w < c < d and sdr > 2 and pe < d and
            body > c and body/2 < p["dial_height"] and p["dial_od"] < 2*m and
            top > h + p["dial_height"] and h > body and
            inner > u + max(d, body)/2 and bottom + p["gravel_depth"] < -d/2 and
            a < -r and b > joint + 2*f and p["setter_return"] > c):
        raise ValueError("Review bore, meter access, pit clearance and run dimensions")

    def cyl(x, z, length, od, axis=X):
        return cq.Solid.makeCylinder(od/2, length, (x, 0, z), axis)

    def tube(x, z, length, od, bore, axis=X):
        return cyl(x, z, length, od, axis).cut(cyl(x, z, length, bore, axis))

    base = p["setter_base"]
    # The pit center at service elevation is the origin. The detached
    # setter photo shows two splayed risers, joined by a low cross brace.
    def setter(side):
        x = side*base
        path = (cq.Workplane("XZ").moveTo(x+side*2*c, 0).lineTo(x+side*c, 0)
                .tangentArcPoint((-side*c, c)).lineTo(x, .32*h)
                .lineTo(side*u, .80*h).lineTo(side*u, h-c)
                .tangentArcPoint((-side*c, c)).lineTo(side*(m+f), h))
        return (cq.Workplane("YZ", origin=(x+side*2*c, 0, 0))
                .circle(c/2).circle(c/2-w).sweep(path, transition="right").val())

    copper, plastic = c - 2*w, pe - 2*pe/sdr
    # Revolved shoulders taper to two connection necks. The housing is
    # a separate solid so the viewer can show the dark base and white cap.
    meter = (cq.Workplane("XY").polyline([
        (-m, copper/2), (-m, d*.43), (-m*.86, d*.43), (-m*.86, d*.65),
        (-m*.25, body/2), (m*.25, body/2), (m*.86, d*.65),
        (m*.86, d*.43), (m, d*.43), (m, copper/2)])
        .close().revolve(360, (0, 0), (1, 0)).val().translate((0, 0, h)))
    dial, height = p["dial_od"], p["dial_height"]
    cover = cq.Solid.makeCone(dial*.62, dial*.48, height*.92, (0, 0, h), Z)
    cover = cover.fuse(cyl(0, h+.92*height, .08*height, dial, Z))
    cover = cover.cut(meter).cut(cyl(-m, h, 2*m, copper))
    def union(x):
        return (cq.Workplane("YZ", origin=(x, 0, h)).polygon(6, d*1.28)
                .circle(copper/2).extrude(f).val())
    pit = tube(0, bottom, top-bottom, 2*r, 2*inner, Z).cut(cyl(-2*r, 0, 4*r, d))
    valve = tube(b-f, 0, f, d, plastic).fuse(
        cyl(b-f/2, (d+plastic)/4, d/2, f*.25, Z),
        cyl(b-f*.75, (d+plastic)/4 + d/2, 2*f, f*.18))
    solids = {
        "tap": tube(a-f, 0, f, d, copper),
        "inlet": tube(a, 0, -base-2*c-a, c, copper),
        "left": setter(-1),
        "pack_in": union(-m-f),
        "meter": meter,
        "cover": cover,
        "brace": cq.Solid.makeBox(2*base, c/2, c/2, (-base, -c/4, 1.6*c))
                   .cut(cyl(-base, c, 2*c, c, Z)).cut(cyl(base, c, 2*c, c, Z)),
        "pack_out": union(m),
        "right": setter(1),
        "stub": tube(base+2*c, 0, joint-base-2*c, c, copper),
        "reducer": tube(joint, 0, f, d, copper).cut(cyl(joint+f/2, 0, f/2, plastic)),
        "wrap": tube(joint, 0, f, d + 2*p["wrap_thickness"], d),
        "pipe": tube(joint+f, 0, b-joint-2*f, pe, plastic),
        "wire": cyl(r, -d, b-r-f, p["tracer_od"]),
        "valve": valve,
        "house": tube(b, 0, f, d, plastic),
        "pit": pit,
        "gravel": cyl(0, bottom, p["gravel_depth"], 2*inner, Z),
        "lid": cyl(0, top, p["lid_thickness"], 2*r, Z),
    }
    if solids.keys() != schema["parts"].keys():
        raise ValueError("Part inventory does not match geometry")
    for key, shape in solids.items():
        if len(shape.Solids()) != 1 or not shape.isValid() or shape.Volume() <= 0:
            raise ValueError(f"Invalid solid {key}")
    flow = "tap inlet left pack_in meter pack_out right stub reducer pipe valve house".split()
    for start, end in zip(flow, flow[1:]):
        if solids[start].distance(solids[end]) > 1e-5:
            raise ValueError(f"Disconnected parts {start} and {end}")
    return solids


def wiki(schema):
    rows = [f"| {name} || Proxy || [{schema['sources'][ref]} Evidence]"
            for name, ref in schema["parts"].values()]
    return """__NOTOC__
{| class="wikitable"
! Module !! Type !! Variant !! Status
|-
| [[ICHL-011]] || Domestic water service || Copper / PE || Review only · Do not build
|}
= Scope =
Municipal tap to house supply, including meter, setter and access enclosure.
= Library =
Geometry preview only. The meter and dial are illustrative. This review complements the original [[ICHL-011#Schemas|v0.1 library]].
===Geometry===
[https://opensourceecology.github.io/iconic-tutor/water.html Inspect the assembly and compare photos]
{| class="wikitable"
! Schema !! Compiler and input checks !! Output !! Output checks
|-
| [https://opensourceecology.github.io/iconic-tutor/data/water/ICHL-011.json JSON]
| [https://opensourceecology.github.io/iconic-tutor/data/water/water.py Python / CadQuery]
| [https://opensourceecology.github.io/iconic-tutor/data/water/ICHL-011-review.step STEP]
| [https://opensourceecology.github.io/iconic-tutor/data/water/report.json STEP validation report]
|}
===Parts and evidence===
{| class="wikitable"
! Part !! Representation !! Source
|-
""" + "\n|-\n".join(rows) + "\n|}\n= Open questions =\n" + "".join(
        "* " + text + "\n" for text in schema["open"]
    ) + "= Sources =\n" + schema["credit"] + "\n"


def compile_review(schema, folder):
    solids = build(schema)
    assembly = cq.Assembly(name="ICHL-011-review-only")
    mesh = {}
    for key, shape in solids.items():
        assembly.add(shape, name=key)
        vertices, faces = shape.tessellate(.1, .24)
        mesh[key] = [[round(x, 4) for v in vertices for x in v.toTuple()],
                     [x for face in faces for x in face]]
    path = folder / "ICHL-011-review.step"
    assembly.export(str(path))
    path.write_text("\n".join(line.rstrip() for line in path.read_text().splitlines()) + "\n")
    imported = cq.importers.importStep(str(path)).solids().vals()
    volumes = sorted(obj.Volume() for obj in solids.values())
    actual = sorted(obj.Volume() for obj in imported)
    if (len(imported) != len(solids) or not all(obj.isValid() for obj in imported)
            or not all(math.isclose(a, b, rel_tol=1e-5) for a, b in zip(volumes, actual))):
        raise ValueError("STEP round trip failed")
    report = dict(status="Review only · Do not build", step_solids=len(actual),
                  volume_mm3={key: round(obj.Volume(), 2) for key, obj in solids.items()},
                  checks=["Inventory", "Adjacent part contact", "Solid validity", "STEP count and volumes"], open=schema["open"])
    (folder / "report.json").write_text(json.dumps(report, indent=2))
    (folder / "mesh.json").write_text(json.dumps(mesh, separators=(",", ":")))
    (folder / "ICHL-011.wiki.txt").write_text(wiki(schema), encoding="utf-8")


if __name__ == "__main__":
    compile_review(json.loads((BASE / "ICHL-011.json").read_text(encoding="utf-8")), BASE)
