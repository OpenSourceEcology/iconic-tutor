# Module assemblies

An assembly is a module made of several pieces, such as a roof frame or a run of sill plate. One file per family in `web/js/families/` holds its generators. `web/js/assembly-model.js` builds and checks them, `web/js/assembly-sheet.js` draws the sheets, and `node scripts/check_family.mjs <family>` runs every check and writes the sheets to `reports/modules/<family>/`.

`web/js/families/light-frame-panel.js`, `ICHL-268`, is the worked example.

## A family file

```js
export const KEY = 'light-frame-panel';
export const MODULES = {
  'ICHL-268': {
    name: 'Roof Joists', sheet: 'layout',          // sheet kind from library/ichl/house/modules.json
    house: {objects: 'roof - 16x44 - frame', origin: [0, 0, 231.75]},
    parameters: {spacing: {label: 'Joist spacing', value: 24, min: 16, max: 24, source: {model: 'roof - 16x44 - frame'}}},
    build(p) { return {members: […], views: […], joints: […], steps: […], questions: […], notes: […]}; },
  },
};
```

- Units are inches. The lower left front corner of the module is 0, 0, 0. X runs left to right, Y front to back, Z up, the same as the house model.
- `house.objects` is a pattern on the label paths in `library/ichl/house/sh4-members.json`. `origin` is where the module's corner sits in the house. `only: solid => true` narrows the solids when one object holds several modules.
- With its default parameters a module must produce exactly the pieces OSE drew, in the same places. With any parameter at its minimum or maximum it must still produce a valid build. Compute positions from parameters. A list of positions copied from the model fails the second check.
- A module with nothing in the house model uses `unmodeled: 'reason'` in place of `house`, and every size needs a quote.

- A module whose pieces have no size anywhere goes in `HELD`, with the questions that would let it be drawn: `export const HELD = {'ICHL-246': {name: 'Foundation Anchors', questions: [{ask: '…', why: '…'}]}}`.

## Members

```js
{id: 'joist-3', role: 'joist', name: 'Joist', stock: '2x12', at: [47.25, 1.5, 0], size: [1.5, 189, 11.25]}
{id: 'taper-3', role: 'taper', name: 'Roof taper', stock: '2x6', along: 'x', from: 47.25, thickness: 1.5, outline: [[1.5, 0], [190.5, 0], [190.5, 5.5]]}
```

`role` groups pieces that are fastened the same way. `roleName` replaces it on the sheet. `stock` is what is bought. `outline` gives the corners, in the two axes other than `along`, of a piece that is not a plain rectangle.

## Joints, steps and questions

```js
joints: [{between: ['joist', 'rim'], fastener: 'joist hanger', count: '1', spacing: 'every joist end', quote: 'q-1a2b3c4d'}]
steps: [{text: 'Set the rim joists.', quote: 'q-5e6f7a8b'}]
questions: [{between: ['joist', 'rim'], ask: 'Which joist hanger, and how many nails?', why: 'It carries the roof.'}]
```

- `quote` is an id in `library/ichl/house/quotes.json`. Only `python3 scripts/house_quotes.py add "exact words"` puts one there, after finding the words in OSE's captured pages and decks. `search` looks through them.
- Every two roles that touch need a joint or a question. A joint needs a fastener and a count or spacing, or a question that asks for the rest.
- `also: 'q-…'` on a joint is a second quote, when the fastener and its spacing come from different lines.
- Bought items on OSE's materials list go in the module's `materials: [LISTED.hangers]`, from `web/js/house-questions.js`. A question that waits on one answer for the whole house comes from `ASK` in the same file: `{between: ['rim', 'rim'], ...ASK.rim}`.
- One question may cover several joints: `between: [['trim', 'frame'], ['trim', 'block']]`.
- A sheet with a question prints "Do not build" and is not issued. Never fill in a size, fastener, count or spacing to close a question. OSE's builders answer it.

## Views

```js
views: [{view: 'top', roles: ['joist', 'rim'], title: 'PLAN', page: 1, zoom: 1, dims: [{axis: 'x', at: [0, 24, 48], side: 'below'}]}]
```

`view` is `top`, `bottom`, `front`, `back`, `rear` or `side`. `back` looks through the module from the front, so left stays left. `rear` is the true view from behind. Use `rear` for any title that says "seen from outside" or "seen from inside the room". A chain of three or more equal gaps prints as one dimension, `22 × 24″`. `group: false` turns that off. Put a crowded view on its own `page`.

## Bought parts and openings

- `holes: [[[u, v], …]]` next to `outline` cuts openings, such as a window, out of a sheet.
- `area: true` on a member lists it under "Areas to cover": floor or wall that planks or siding fill, not a board.
- `bought: true` on a member lists it under "Buy. Do not cut" instead of the cut list. How bought parts join still needs a joint or a question.
- `unit: 'door'` on several members says they arrive fixed together, so they need no joint between them. Use it only when OSE says so.
- `openings: [{from: [x, z], to: [x, z]}]` on a view draws a framed opening as a dashed outline, in the two axes that view shows.
- `bottom` views are mirrored left to right, as you see it standing underneath.
- `drawnPlain: 'q-…'` on a shaped piece says the house model draws it as a plain box, and cites OSE's words for the shape. A mitred trim board is one.
- `whole: 'slab'` on several members says they are blocks of one piece: a pour, or a bent or stepped part that is not one flat outline. Together they must have the bounds, volume and cross-sections the house model gives. In the data such a solid has `sections`, the loops cut 47% of the way through it, square to each axis.
