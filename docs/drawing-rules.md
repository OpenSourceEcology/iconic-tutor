# Drawing rules

[Mark up a drawing](https://opensourceecology.github.io/iconic-tutor/markup.html) keeps dimensions and labels as rules about named pieces. Mark up one wall and the same file draws every wall made of the same kinds of pieces. Add a row of blocks and it is measured and labeled with no new rule.

A rule holds no measurement. It says which pieces to find and what to measure between them. Files use the schema `ose.drawing-rules/1`; the starter set for wall panels is `web/data/annotations/wall-panel.json`.

```json
{"id": "block-up", "kind": "distance", "view": "front", "axis": "z", "side": "left",
 "from": {"group": "frame", "edge": "min"}, "to": {"roles": ["block"], "edge": "min"}}
```

This one draws the height from the bottom of the frame to the bottom of every row of blocks.

| Field | Values |
| --- | --- |
| `kind` | `size` of a piece, `gaps` between neighbours, `distance` between two edges, or `callout` |
| `view` | `front`, `side` or `rear` |
| `axis` | `x` along the wall, `y` through it, `z` up |
| `side` | where the dimension stands: `above`, `below`, `left`, `right` or `inside` |
| `of`, `from`, `to` | `roles` (names from the [assembly format](assembly-format.md)) or `group`: `frame`, `cover` (sheets) or `all` |
| `pick` | `each` (the default for roles), `whole`, `first`, `last`, or a number counted from the left or the bottom |
| `edge` | `min` is the left, front or bottom edge; `max` is the right, back or top |

Callout words can use `{count}`, `{name}`, `{stock}`, `{length}`, `{lengths}`, `{width}`, `{thickness}`, `{up}` and `{side}`. `{side}` reads "this side" or "far side" for the person looking at that view. A `|` separates pieces of text, and a piece with nothing to say is left out.

When a rule finds nothing on a panel, the page says why. A callout with a size typed into its words is refused, because it would be wrong on the next panel.

## What is checked

`node tests/drawing_rules.mjs` applies the starter rules to the 39 wall designs in the Seed Eco-Home 4 model and to two walls read from OSE wiki drawings, [Interiorwall4](https://wiki.opensourceecology.org/wiki/File:Interiorwall4.png) and [Exteriorwall24](https://wiki.opensourceecology.org/wiki/File:Exteriorwall24.png). It checks the sizes printed on both drawings, that every piece has a label, and that no text overlaps. `node scripts/verify_markup.mjs` uses the page in a browser.

Interiorwall4 does not say which face its beadboard is on. The sample puts it on the back, as the drawing's side view suggests. Block heights run from the bottom of the frame, as on Interiorwall4 and Exteriorwall16; Exteriorwall24 measures from the top of the bottom plate.

Pieces are boxes. Pipe, wire and curved parts need another kind of rule.
