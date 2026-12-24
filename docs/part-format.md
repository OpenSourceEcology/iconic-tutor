# Part and drawing formats

A part file (`ose.part/1`) is Schema 1, the part's geometry. A drawing file (`ose.drawing/1`) is Schema 6, the views and dimensions a person chose for that part. Both are JSON. Starter parts are in `web/data/bench/`.

## Part: `ose.part/1`

| Field | Meaning |
|---|---|
| `id`, `name`, `units`, `material`, `use`, `source` | `units` is `in` or `mm`. `source` is `{label, url}` or `null`. |
| `parameters` | `{name: {label, value, min, max}}` |
| `base` | `{id, name, type: "block", size: [x, y, z]}`, or `{id, name, type: "profile", plane: "XY"\|"XZ"\|"YZ", points: [[u, v], …], length}`. A profile is a closed polygon extruded along the third axis from 0. |
| `cuts` | An ordered list of holes, notches and angle cuts. |

Any number may be a formula in the parameters: `"=length/2+3"`. Formulas allow numbers, parameter names, `+ - * /` and parentheses. Sizes are actual sizes, never nominal lumber sizes.

The lower corner of the base's bounding box is the origin. X runs left to right, Y front to back, Z up.

| Cut | Fields |
|---|---|
| `hole` | `through: "X"\|"Y"\|"Z"`, `at` (the other two axes in lower case, e.g. `{y, z}`), `diameter`, optional `depth` and `from: "min"\|"max"` for a blind hole |
| `notch` | `min: [x, y, z]`, `max: [x, y, z]`, a box removed from the part |
| `angle_cut` | `along` (length axis), `end: "min"\|"max"`, `across`, `long_side: "min"\|"max"`, `angle` in degrees from a square cut. The `long_side` edge keeps the full length. The opposite edge is shorter by `width × tan(angle)`. |

## Stations and sizes

Everything a fabricator must be told is either a **station**, a position on one axis (a face, a hole center, a notch edge, the short point of an angle cut), or a **size** (hole diameter, blind depth, cut angle). Stations at the same position on the same axis are one station with several names, since they line up on the drawing. The lower face of the part on each axis is that axis's datum.

`web/js/part-model.js`

```js
validatePart(part)              // → [{path, message}], empty when valid
resolvePart(part, overrides)    // → the part with every formula replaced by a number
stations(resolved)              // → {X: [{id, value, names: [..], features: [..]}], Y: [..], Z: [..]}, sorted by value; ids like "X:blank.min", "Z:bolt_low"
sizes(resolved)                 // → [{id, kind: "diameter"|"depth"|"angle", feature, name, value, view, insteadOf: stationId|null}]
partMesh(resolved)              // → {positions: Float32Array, normals: Float32Array} triangles in part units
partVolume(resolved)            // → number, from the mesh
freecadMacro(part)              // → Python source that builds and saves <id>.FCStd in millimetres
```

`insteadOf` on an angle names the short-point station that carries the same information. Either one is enough. Giving both is redundant.

Station ids are stable when a parameter changes: a merged station takes the id of its first name, and `names` holds the rest.

## Drawing: `ose.drawing/1`

```json
{"schema": "ose.drawing/1", "part_id": "…", "units": "in", "title": {"name": "…", "drawn_by": "", "date": "", "revision": "A"},
 "views": ["front", "side", "top"],
 "dimensions": [
   {"id": "d1", "view": "front", "kind": "linear", "axis": "Z", "from": "Z:blank.min", "to": "Z:blank.max", "value": 91.5, "place": 1},
   {"id": "d2", "view": "side", "kind": "size", "size": "bolt_low.diameter", "value": 0.5, "covers": ["bolt_low.diameter", "bolt_mid.diameter"]}
 ],
 "notes": []}
```

Views: front shows X and Z, top shows X and Y, side shows Y and Z. `place` is the row the dimension line sits on, counted outward from the part. `covers` lets one note such as `3× ⌀1/2` apply to several equal holes.

`web/js/part-drawing.js`

```js
VIEWS                                  // {front: {h: "X", v: "Z", depth: "Y"}, side: {...}, top: {...}}
viewGeometry(resolved, view)           // → {width, height, lines: [{x1,y1,x2,y2,style}], circles: [{cx,cy,r,style,feature}], picks: [{station, axis, position, x1, y1, x2, y2}]} in part units, y up; style is "visible"|"hidden"|"center"
newDrawing(part)                       // → an empty drawing for the part
checkDrawing(resolved, drawing)        // → {complete, missing: [{station|size, view, message}], redundant: [{dimension, message}], conflicts: [{dimensions, message}], wrong_view: [{dimension, message}]}
rebuildFromDrawing(resolved, drawing)  // → {part: resolved part or null, unknown: [{station|size, message}]}; positions and sizes come only from dimension values
compareParts(original, rebuilt)        // → {match, differences: [{feature, name, what, expected, actual, difference}]}
suggestDrawing(resolved)               // → a complete, non-redundant drawing, used for the worked example and tests
sheetSVG(resolved, drawing, options)   // → the printable sheet
```

## Description

`web/js/part-describe.js`

```js
describePart(text, draft)      // → {draft, understood: [{label, value}], questions: [{id, ask, hint}]}
answerQuestion(draft, id, text)// → the same shape
finishPart(draft)              // → an ose.part/1 part, only when questions is empty
```

A question is asked for every number the description leaves out. Nothing is guessed.
