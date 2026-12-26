"""Draft 2 inch PVC elbow from Charlotte Pipe's published sizes. Run with FreeCAD:

    freecadcmd scripts/elbow_draft.py

Writes web/cad/starter/elbow-2in-draft.step. Sources are in web/data/kickoff/parts.json.
"""
import math
from pathlib import Path

import FreeCAD as App
import Part

IN = 25.4
# Published: Charlotte Pipe part 300, 2 inch PVC.
CENTER_TO_SOCKET = 2 + 5 / 16
MOUTH, BOTTOM, SOCKET_DEPTH, WALL = 2.390, 2.370, 0.750, 0.156
# Assumed. Check these on a real elbow.
BORE = 2.375 - 2 * 0.154          # the same as the inside of the pipe that fits it
BEND_RADIUS = CENTER_TO_SOCKET    # the bend starts right at the socket
SOCKET_OUTSIDE = MOUTH + 2 * WALL # the socket wall is as thick as the body wall

V = App.Vector


def bend(diameter):
    circle = Part.makeCircle(diameter / 2 * IN, V(CENTER_TO_SOCKET * IN, 0, 0), V(1, 0, 0))
    face = Part.Face(Part.Wire(circle))
    corner = V(CENTER_TO_SOCKET * IN, BEND_RADIUS * IN, 0)
    return face.revolve(corner, V(0, 0, 1), -90)


def ends(make):
    """The same solid on both ends: along X, and mirrored onto Y."""
    a = make()
    b = a.mirror(V(0, 0, 0), V(1, -1, 0))
    return a, b


A, L, T = CENTER_TO_SOCKET * IN, SOCKET_DEPTH * IN, WALL * IN
outside = bend(BORE + 2 * WALL)
for hub in ends(lambda: Part.makeCylinder(SOCKET_OUTSIDE / 2 * IN, L + T, V(A - T, 0, 0), V(1, 0, 0))):
    outside = outside.fuse(hub)
elbow = outside.cut(bend(BORE))
for socket in ends(lambda: Part.makeCone(BOTTOM / 2 * IN, MOUTH / 2 * IN, L, V(A, 0, 0), V(1, 0, 0))):
    elbow = elbow.cut(socket)
elbow = elbow.removeSplitter()

assert elbow.isValid() and len(elbow.Solids) == 1
box = elbow.BoundBox
assert math.isclose(box.XMax / IN, CENTER_TO_SOCKET + SOCKET_DEPTH, abs_tol=1e-4)
assert math.isclose(box.ZLength / IN, SOCKET_OUTSIDE, abs_tol=1e-4)
out = Path(__file__).resolve().parents[1] / "web/cad/starter/elbow-2in-draft.step"
out.parent.mkdir(parents=True, exist_ok=True)
elbow.exportStep(str(out))
print("wrote", out.name, "volume %.3f in3" % (elbow.Volume / IN ** 3), "reach %.4f in" % (box.XMax / IN))
