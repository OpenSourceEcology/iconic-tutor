// Floors, roofs and other panels of dimensional lumber. See docs/assembly-format.md.
export const KEY = 'light-frame-panel';
const THICK = 1.5; // actual thickness of 2x lumber

// Left edges of joists: one at each end, one beside it, and the rest on center from the left end.
function joistEdges(length, spacing, inset) {
  const at = [0, inset + 0];
  for (let c = spacing; c - THICK / 2 + THICK < length - inset - THICK; c += spacing) if (c - THICK / 2 > inset + THICK) at.push(c - THICK / 2);
  return [...at, length - inset - THICK, length - THICK];
}
// Lengths of stock laid end to end along a run.
function pieces(length, stock) {
  const out = [];
  for (let at = 0; at < length - 0.01; at += stock) out.push([at, Math.min(stock, length - at)]);
  return out;
}

// A rectangular piece.
const box = (id, role, name, stock, at, size) => ({id, role, name, stock, at, size});
// Stock laid end to end along one axis (0 = left to right, 1 = front to back) from `at`.
const run = (id, role, name, stock, axis, at, size, longest) => pieces(size[axis], longest).map(([from, long], i) =>
  box(`${id}-${i + 1}`, role, name, stock, at.map((v, k) => (k === axis ? v + from : v)), size.map((v, k) => (k === axis ? long : v))));
// Where the pieces of a run start and end.
const seams = (length, longest, start = 0) => [...pieces(length, longest).map(([from]) => start + from), start + length];
// Left edges of members centered every `spacing` from the left end, clear of whatever starts at `stop`.
function onCenters(spacing, stop) {
  const at = [];
  for (let c = spacing; c + THICK / 2 < stop; c += spacing) at.push(c - THICK / 2);
  return at;
}

// Sheets. Rows alternate between a full 96" first sheet and a half sheet, so end joints are staggered.
const SHEET = {long: 96, wide: 48};
// Cuts along one row from 0 to `to`: [[from, long]]. A short last piece is joined to the one before it when one sheet covers both.
function sheetRow(to, first) {
  const out = [];
  for (let at = 0, long = first; at < to - 0.01; at += long, long = SHEET.long) out.push([at, Math.min(long, to - at)]);
  const [a, b] = out.slice(-2);
  if (b && b[1] < 24 && a[1] + b[1] <= SHEET.long) out.splice(-2, 2, [a[0], a[1] + b[1]]);
  return out;
}
// Cuts to the right of an opening: a full sheet at the far end, then work back to the opening.
function sheetsAfter(from, to) {
  if (to - from <= SHEET.long) return [[from, to - from]];
  const out = [[to - SHEET.long, SHEET.long]];
  let end = to - SHEET.long;
  while (end - from > SHEET.long) { const long = end - from > 1.5 * SHEET.long ? SHEET.long : SHEET.wide; end -= long; out.unshift([end, long]); }
  return [[from, end - from], ...out];
}
// The front door deck frame: a board front and back with joists between, two of them close together at the right end.
const deckParameters = model => ({
  length: {label: 'Frame length', value: 117, min: 72, max: 144, source: {model}},
  depth: {label: 'Frame depth, front to back', value: 51, min: 24, max: 72, source: {model}},
  spacing: {label: 'Joist spacing, on center', value: 16, min: 12, max: 24, source: {model}},
  end_gap: {label: 'Space between the two right-hand joists', value: 3.5, min: 2, max: 5.5, source: {model}},
});
function deckFrame({length, depth, spacing, end_gap}, x0, y0) {
  const beside = length - 2 * THICK - end_gap, at = [0, ...onCenters(spacing, beside), beside, length - THICK];
  return {at, members: [
    box('rail-front', 'rail', 'Front frame board', '2x6', [x0, y0, 0], [length, THICK, 5.5]),
    box('rail-back', 'rail', 'Back frame board', '2x6', [x0, y0 + depth - THICK, 0], [length, THICK, 5.5]),
    ...at.map((x, i) => box(`joist-${i + 1}`, 'joist', 'Joist', '2x6', [x0 + x, y0 + THICK, 0], [THICK, depth - 2 * THICK, 5.5])),
  ]};
}
const DECK_FRAME_QUESTIONS = [
  {between: ['joist', 'rail'], ask: 'What fastens each deck joist to the front and back boards, and how many at each end?', why: 'The frame carries everyone at the front door.'},
  {ask: 'Should the deck frame lumber be ground-contact treated?', why: 'It sits close to the ground.'},
  {ask: 'Is the back frame board the deck ledger, and what fastens it to the house?', why: 'It sets how the deck is held up.'},
];

const ROOF = 'roof - 16x44 - frame', from = {model: ROOF};
export const MODULES = {
  'ICHL-268': {
    name: 'Roof Joists', sheet: 'layout', house: {objects: ROOF, origin: [0, 0, 231.75]},
    parameters: {
      length: {label: 'Roof length', value: 528, min: 192, max: 576, source: from},
      width: {label: 'Roof width', value: 192, min: 96, max: 192, source: from},
      spacing: {label: 'Joist spacing, on center', value: 24, min: 16, max: 24, source: from},
      inset: {label: 'Second joist from each end', value: 4.75, min: 3, max: 9, source: from},
      rim_stock: {label: 'Longest rim joist', value: 192, min: 144, max: 240, source: from},
    },
    build({length, width, spacing, inset, rim_stock}) {
      const deep = 11.25, at = joistEdges(length, spacing, inset), rims = pieces(length, rim_stock);
      return {
        members: [
          ...at.map((x, i) => ({id: `joist-${i + 1}`, role: 'joist', name: 'Joist', stock: '2x12', at: [x, THICK, 0], size: [THICK, width - 2 * THICK, deep]})),
          ...rims.flatMap(([x, long], i) => [['front', 0], ['back', width - THICK]].map(([side, y]) => ({id: `rim-${side}-${i + 1}`, role: 'rim', name: 'Rim joist', stock: '2x12', at: [x, y, 0], size: [long, THICK, deep]}))),
        ],
        views: [{view: 'top', title: 'ROOF FRAME PLAN. DIMENSIONS ARE TO THE LEFT EDGE OF EACH JOIST', dims: [
          {axis: 'x', at: [...at, length], side: 'below'}, {axis: 'x', at: [0, length], side: 'below'},
          {axis: 'x', at: [...rims.map(r => r[0]), length], side: 'above'}, {axis: 'y', at: [0, width], side: 'left'}]}],
        joints: [{between: ['joist', 'rim'], fastener: 'joist hanger', spacing: 'at each joist end', quote: 'q-32f265a8'}],
        steps: [{text: 'Set the rim joists, then the joists.', quote: 'q-2ff8ae9b'}],
        questions: [
          {between: ['joist', 'rim'], ask: 'Which joist hanger goes on the 2x12 roof joists, and which nails fill it?', why: 'The hangers carry the roof.'},
          {between: ['rim', 'rim'], ask: 'What joins two rim joists where they meet end to end?', why: 'The rim is longer than one board.'},
        ],
      };
    },
  },
  'ICHL-269': {
    name: 'Roof Tapers', sheet: 'build', house: {objects: 'roof - 16x44 - tapers', origin: [0, 0, 243]},
    parameters: {
      length: {label: 'Roof length', value: 528, min: 192, max: 576, source: {model: 'roof - 16x44 - tapers'}},
      width: {label: 'Roof width', value: 192, min: 96, max: 192, source: {model: 'roof - 16x44 - tapers'}},
      spacing: {label: 'Taper spacing, on center', value: 24, min: 16, max: 24, source: {model: 'roof - 16x44 - tapers'}},
      rise: {label: 'Taper height at the high (back) end', value: 5.5, min: 3.5, max: 5.5, source: {model: 'roof - 16x44 - tapers'}},
      board_stock: {label: 'Longest back board', value: 192, min: 144, max: 240, source: {model: 'roof - 16x44 - tapers'}},
    },
    build({length, width, spacing, rise, board_stock}) {
      const at = [0, ...onCenters(spacing, length - THICK), length - THICK], end = width - THICK;
      return {
        members: [
          ...at.map((x, i) => ({id: `taper-${i + 1}`, role: 'taper', name: 'Roof taper', stock: '2x6', along: 'x', from: x, thickness: THICK, outline: [[THICK, 0], [end, 0], [end, rise]]})),
          ...run('back', 'back_board', 'Back board', '2x6', 0, [0, end, 0], [length, THICK, rise], board_stock),
        ],
        views: [
          {view: 'top', title: 'PLAN. DIMENSIONS ARE TO THE LEFT EDGE OF EACH TAPER. FRONT OF ROOF AT THE BOTTOM', dims: [
            {axis: 'x', at: [...at, length], side: 'below'}, {axis: 'x', at: [0, length], side: 'below'},
            {axis: 'x', at: seams(length, board_stock), side: 'above'}, {axis: 'y', at: [0, THICK, end, width], side: 'left'}]},
          {view: 'side', roles: ['taper'], title: `ONE TAPER, SEEN FROM THE RIGHT END. THIN END TO THE FRONT`, page: 2, dims: [
            {axis: 'y', at: [THICK, end], side: 'below'}, {axis: 'z', at: [0, rise], side: 'right'}]},
        ],
        joints: [],
        steps: [{text: 'Set the roof tapers after the roof joists and hurricane ties, before the roof sheathing.', quote: 'q-435294ab'}],
        questions: [
          {between: ['taper', 'back_board'], ask: 'What fastens the back board to the thick end of each taper, and how many?', why: 'The back board holds the tapers upright.'},
          {between: ['back_board', 'back_board'], ask: 'What joins two back boards where they meet end to end?', why: 'The back edge is longer than one board.'},
          {ask: 'What fastens each taper down to the roof joist under it, and how far apart?', why: 'The roof sheathing is nailed to the tapers.'},
          {ask: 'How are the tapers cut: two from one 2x6, corner to corner, or one from each board?', why: 'It sets how much lumber to buy.'},
        ],
      };
    },
  },
  'ICHL-240': {
    name: 'Floor Joists', sheet: 'layout', house: {objects: '2st - floor - frame', origin: [0, 0, 110.625]},
    parameters: {
      length: {label: 'Floor length', value: 528, min: 480, max: 576, source: {model: '2st - floor - frame'}},
      width: {label: 'Floor width', value: 192, min: 144, max: 192, source: {model: '2st - floor - frame'}},
      spacing: {label: 'Joist spacing, on center', value: 24, min: 16, max: 24, source: {model: '2st - floor - frame'}},
      inset: {label: 'Second joist from each end', value: 4, min: 3, max: 9, source: {model: '2st - floor - frame'}},
      rim_stock: {label: 'Longest rim joist', value: 192, min: 144, max: 240, source: {model: '2st - floor - frame'}},
      stair_left: {label: 'Left end of floor to stair opening', value: 192.75, min: 96, max: 312, source: {model: '2st - floor - frame'}},
      stair_long: {label: 'Stair opening length', value: 118.5, min: 96, max: 144, source: {model: '2st - floor - frame'}},
      stair_wide: {label: 'Stair opening width', value: 42.5, min: 36, max: 48, source: {model: '2st - floor - frame'}},
      stair_back: {label: 'Back edge of floor to stair opening', value: 5.5, min: 4, max: 7, source: {model: '2st - floor - frame'}},
    },
    build({length, width, spacing, inset, rim_stock, stair_left, stair_long, stair_wide, stair_back}) {
      const deep = 11.25, right = stair_left + stair_long, back = width - stair_back, front = back - stair_wide;
      const sides = [stair_left - THICK, right], clear = x => sides.every(side => Math.abs(x - side) > THICK + 0.01);
      const all = [...joistEdges(length, spacing, inset).filter(clear), ...sides].sort((a, b) => a - b);
      const short = all.filter(x => x > stair_left - 0.01 && x < right - 0.01), full = all.filter(x => !short.includes(x));
      return {
        members: [
          ...full.map((x, i) => box(`joist-${i + 1}`, 'joist', 'Joist', '2x12', [x, THICK, 0], [THICK, width - 2 * THICK, deep])),
          ...short.map((x, i) => box(`short-${i + 1}`, 'joist', 'Short joist', '2x12', [x, THICK, 0], [THICK, front - 2 * THICK, deep])),
          ...[['front', front - THICK], ['back', back]].map(([side, y]) => box(`header-${side}`, 'header', 'Stair header', '2x12', [stair_left, y, 0], [stair_long, THICK, deep])),
          ...[['front', 0], ['back', width - THICK]].flatMap(([side, y]) => run(`rim-${side}`, 'rim', 'Rim joist', '2x12', 0, [0, y, 0], [length, THICK, deep], rim_stock)),
        ],
        views: [
          {view: 'top', title: 'FLOOR FRAME PLAN. DIMENSIONS ARE TO THE LEFT EDGE OF EACH JOIST', dims: [
            {axis: 'x', at: [...all, length], side: 'below'}, {axis: 'x', at: [0, length], side: 'below'},
            {axis: 'x', at: seams(length, rim_stock), side: 'above'}, {axis: 'y', at: [0, width], side: 'left'}]},
          {view: 'top', title: 'STAIR OPENING. INSIDE SIZES, SAME FLOOR SEEN FROM ABOVE', page: 2, dims: [
            {axis: 'x', at: [0, stair_left, right, length], side: 'below'}, {axis: 'y', at: [0, front, back, width], side: 'left'},
            {axis: 'y', at: [THICK, front - THICK], side: 'right'}]},
        ],
        joints: [{between: ['joist', 'rim'], fastener: 'joist hanger', spacing: 'at each joist end that meets a rim joist', quote: 'q-32f265a8'}],
        steps: [
          {text: 'Set the rim joists with their blocking, then the floor joists.', quote: 'q-b29abdea'},
          {text: 'Fit the joist squeak gasket and leave room for the plywood clips and 1/8″ sheet gap.', quote: 'q-53b16c36'},
        ],
        questions: [
          {between: ['joist', 'rim'], ask: 'Which joist hanger goes on the 2x12 floor joists, and which nails fill it?', why: 'The hangers carry the floor.'},
          {between: ['joist', 'header'], ask: 'What hangs the short joists on the stair headers, and the headers on the side joists?', why: 'They carry the floor around the stairs.'},
          {ask: 'Should the two stair headers and the joist on each side of the opening be doubled?', why: 'One 2x12 on each side carries every short joist.'},
          {between: ['rim', 'rim'], ask: 'What joins two rim joists where they meet end to end?', why: 'The rim is longer than one board.'},
        ],
      };
    },
  },
  'ICHL-267': {
    name: 'Subfloor', sheet: 'layout', house: {objects: '2st - floor - subfloor', origin: [0, 0, 121.875]},
    parameters: {
      length: {label: 'Floor length', value: 528, min: 480, max: 576, source: {model: '2st - floor - subfloor'}},
      width: {label: 'Floor width', value: 192, min: 144, max: 192, source: {model: '2st - floor - subfloor'}},
      stagger: {label: 'First sheet of rows 2 and 4', value: 48, min: 24, max: 72, source: {model: '2st - floor - subfloor'}},
      stair_left: {label: 'Left end of floor to stair hole', value: 192, min: 96, max: 312, source: {model: '2st - floor - subfloor'}},
      stair_long: {label: 'Stair hole length', value: 119.25, min: 96.75, max: 144.75, source: {model: '2st - floor - subfloor'}},
      stair_wide: {label: 'Stair hole width', value: 42.5, min: 36, max: 48, source: {model: '2st - floor - subfloor'}},
      stair_back: {label: 'Back edge of floor to stair hole', value: 5.5, min: 4, max: 7, source: {model: '2st - floor - subfloor'}},
    },
    build({length, width, stagger, stair_left, stair_long, stair_wide, stair_back}) {
      const right = stair_left + stair_long, back = width - stair_back, front = back - stair_wide, members = [], rows = pieces(width, SHEET.wide);
      const lay = (x, y, long, wide) => members.push(box(`sheet-${members.length + 1}`, 'sheet', 'Subfloor sheet', '3/4 OSB', [x, y, 0], [long, wide, 0.75]));
      rows.forEach(([y, wide], row) => {
        const first = row % 2 ? stagger : SHEET.long, top = y + wide;
        if (top <= front + 0.01 || y >= back - 0.01) return sheetRow(length, first).forEach(([x, long]) => lay(x, y, long, wide));
        const low = Math.max(y, front), high = Math.min(top, back);
        sheetRow(stair_left, first).forEach(([x, long]) => lay(x, y, long, wide));
        sheetsAfter(right, length).forEach(([x, long]) => lay(x, y, long, wide));
        for (const [from, to] of [[y, low], [high, top]]) if (to - from > 0.01) pieces(stair_long, SHEET.long).forEach(([x, long]) => lay(stair_left + x, from, long, to - from));
      });
      const joints = m => m.at[0];
      const inRow = y => [...new Set([...members.filter(m => Math.abs(m.at[1] - y) < 0.01).map(joints), length])];
      const lines = [...rows.map(r => r[0]), width];
      return {
        members,
        views: [{view: 'top', title: 'ROW 1 IS THE FRONT (PAGE BOTTOM). BOTTOM SIZES: ROWS 1 AND 3. INNER TOP SIZES: ROWS 2 AND 4', dims: [
          {axis: 'x', at: inRow(rows[0][0]), side: 'below', group: false},
          {axis: 'x', at: inRow(rows[1][0]), side: 'above', group: false},
          {axis: 'x', at: [0, stair_left, right, length], side: 'above', group: false},
          {axis: 'y', at: lines, side: 'left', group: false}, {axis: 'y', at: [0, front, back, width], side: 'right'}]},
          {view: 'top', title: 'BACK ROW CUTS, AT THE STAIR HOLE', page: 2, dims: [
            {axis: 'x', at: [...inRow(rows.at(-1)[0]), stair_left, right], side: 'above', group: false}, {axis: 'x', at: [0, stair_left, right, length], side: 'below', group: false},
            {axis: 'y', at: [0, front, back, width], side: 'left'}]}],
        joints: [{between: ['sheet', 'sheet'], fastener: 'plywood clips', note: 'Leave a 1/8″ gap between sheets', quote: 'q-11bbd390'}],
        steps: [
          {text: 'Lay the subfloor after the floor joists and hurricane ties.', quote: 'q-9ac9ceaf'},
          {text: 'At the top of the stairs (left edge of the hole), cut the subfloor back 3/4″ from the face of the joist.', quote: 'q-09ce08dd'},
          {text: 'Nail the sheets off 6″ apart along the edges and 12″ apart in the middle.', quote: 'q-e44f4c50'},
        ],
        questions: [
          {between: ['sheet', 'sheet'], ask: 'How many plywood clips go on each sheet edge, and on which edges?', why: 'The long edges have no joist under them.'},
          {ask: 'Which nail or scrail holds the subfloor to the joists?', why: 'The spacing is set but the fastener is not.'},
          {ask: 'With a 1/8″ gap at each joint, which sheets get trimmed so the floor does not run long?', why: 'Full sheets already fill the floor length exactly.'},
        ],
      };
    },
  },
  'ICHL-239': {
    name: 'Roof Sheathing', sheet: 'layout', house: {objects: 'roof - 16x44 - decking', origin: [0, 0, 243]},
    parameters: {
      length: {label: 'Roof length', value: 528, min: 192, max: 576, source: {model: 'roof - 16x44 - decking'}},
      slope_width: {label: 'Front to back, measured up the slope', value: 192, min: 144, max: 192, source: {model: 'roof - 16x44 - decking'}},
      width: {label: 'Roof width, level', value: 192, min: 120, max: 192, source: {model: 'roof - 16x44 - tapers'}},
      rise: {label: 'Taper height at the back', value: 5.5, min: 3.5, max: 5.5, source: {model: 'roof - 16x44 - tapers'}},
      stagger: {label: 'First sheet of rows 2 and 4', value: 48, min: 24, max: 72, source: {model: 'roof - 16x44 - decking'}},
    },
    build({length, slope_width, width, rise, stagger}) {
      const angle = Math.atan(rise / (width - THICK)), c = Math.cos(angle), s = Math.sin(angle), t = 0.75;
      const at = (d, up) => [d * c - up * s, d * s + up * c];
      const rows = pieces(slope_width, SHEET.wide);
      const members = rows.flatMap(([d, wide], row) => sheetRow(length, row % 2 ? stagger : SHEET.long).map(([x, long], i) =>
        ({id: `sheet-${row + 1}-${i + 1}`, role: 'sheet', name: 'Roof sheet', stock: '3/4 OSB', along: 'x', from: x, thickness: long, outline: [at(d, 0), at(d, t), at(d + wide, t), at(d + wide, 0)]})));
      const inRow = row => [...members.filter(m => m.id.startsWith(`sheet-${row}-`)).map(m => m.from), length];
      const up = [...rows.map(r => r[0] * c), slope_width * c];
      return {
        members,
        views: [
          {view: 'top', title: 'ROOF PLAN. ROW 1 IS THE FRONT, LOW EDGE (BOTTOM OF PAGE)', dims: [
            {axis: 'x', at: inRow(1), side: 'below', group: false}, {axis: 'x', at: inRow(2), side: 'above', group: false},
            {axis: 'x', at: [0, length], side: 'below'}, {axis: 'y', at: up, side: 'left', group: false}]},
          {view: 'side', title: 'SEEN FROM THE RIGHT END. THE SHEETS FOLLOW THE TAPERS', page: 2, dims: [
            {axis: 'y', at: [0, slope_width * c], side: 'below'}, {axis: 'z', at: [0, slope_width * s], side: 'right'}]},
        ],
        joints: [{between: ['sheet', 'sheet'], fastener: 'plywood clips', note: 'Leave a 1/8″ gap between sheets', quote: 'q-11bbd390'}],
        steps: [
          {text: 'Sheath the roof after the roof tapers are set.', quote: 'q-435294ab'},
          {text: 'Nail the sheets off 6″ apart along the edges and 12″ apart in the middle.', quote: 'q-e44f4c50'},
        ],
        notes: [`Rows are ${SHEET.wide}″ wide, measured up the slope. Cut each sheet to the length shown along the roof.`],
        questions: [
          {between: ['sheet', 'sheet'], ask: 'How many plywood clips go on each sheet edge, and on which edges?', why: 'The long edges have no framing under them.'},
          {ask: 'Which nail holds the roof sheets down to the tapers?', why: 'The spacing is set but the nail is not.'},
        ],
      };
    },
  },
  'ICHL-019': {
    name: 'Deck Framing', sheet: 'build', house: {objects: 'front door deck - frame', origin: [203, -54, -7.5]},
    parameters: deckParameters('front door deck - frame'),
    build(p) {
      const {length, depth} = p, {members, at} = deckFrame(p, 0, 0);
      return {
        members,
        views: [{view: 'top', title: 'DECK FRAME PLAN. HOUSE SIDE AT THE TOP. DIMENSIONS ARE TO LEFT EDGES', dims: [
          {axis: 'x', at: [...at, length], side: 'below'}, {axis: 'x', at: [0, length], side: 'above'},
          {axis: 'y', at: [0, THICK, depth - THICK, depth], side: 'left'}]},
          {view: 'side', title: 'RIGHT END. HOUSE TO THE RIGHT', page: 2, dims: [{axis: 'y', at: [0, depth], side: 'below'}, {axis: 'z', at: [0, 5.5], side: 'left'}]}],
        joints: [],
        steps: [{text: 'Level the ground with 2″ of gravel, compact it, and check the final level.', quote: 'q-cea99ffd'}],
        questions: DECK_FRAME_QUESTIONS,
      };
    },
  },
  'ICHL-025': {
    name: 'Deck', sheet: 'build', house: {objects: 'front door deck - ', origin: [201.5, -55.5, -7.5]},
    parameters: {
      ...deckParameters('front door deck - '),
      overhang: {label: 'Deck boards past the frame, front and ends', value: 1.5, min: 0.5, max: 3, source: {model: 'front door deck - '}},
      gap: {label: 'Gap between deck boards', value: 0.375, min: 0.125, max: 0.5, source: {model: 'front door deck - '}},
    },
    build(p) {
      const {length, depth, overhang, gap} = p, {members, at} = deckFrame(p, overhang, overhang), wide = length + 2 * overhang, total = depth + overhang, starts = [];
      for (let y = 0; total - y > 1; y += 5.5 + gap) starts.push(y);
      starts.forEach((y, i) => members.push(box(`board-${i + 1}`, 'board', 'Deck board', '5/4x6 treated', [0, y, 5.5], [wide, Math.min(5.5, total - y), 1.25])));
      return {
        members,
        views: [{view: 'top', roles: ['rail', 'joist'], title: 'STEP 1: FRAME. HOUSE SIDE AT THE TOP', dims: [
          {axis: 'x', at: [...at.map(x => x + overhang), length + overhang], side: 'below'}, {axis: 'x', at: [overhang, length + overhang], side: 'above'},
          {axis: 'y', at: [overhang, total], side: 'left'}]},
          {view: 'top', title: 'STEP 2: DECK BOARDS. BACK BOARD IS FLUSH WITH THE BACK OF THE FRAME', page: 2, dims: [
            {axis: 'x', at: [0, overhang, length + overhang, wide], side: 'below', group: false}, {axis: 'x', at: [0, wide], side: 'above'},
            {axis: 'y', at: [0, ...starts.slice(1), total], side: 'left', group: false}]},
          {view: 'side', title: 'RIGHT END. HOUSE TO THE RIGHT', page: 3, dims: [{axis: 'y', at: [0, overhang, total], side: 'below', group: false}, {axis: 'z', at: [0, 5.5, 6.75], side: 'left', group: false}]}],
        joints: [],
        steps: [{text: 'Level the ground with 2″ of gravel, compact it, and check the final level.', quote: 'q-cea99ffd'}, {text: 'Stain the deck.', quote: 'q-55116751'}],
        notes: [`Space the deck boards ${gap === 0.375 ? '3/8' : gap}″ apart.`],
        questions: [...DECK_FRAME_QUESTIONS,
          {between: ['board', 'joist'], ask: 'Which screws hold the deck boards to the joists, and how many at each joist?', why: 'People walk on these boards.'},
          {between: ['board', 'rail'], ask: 'Do the deck boards also get screwed to the front and back frame boards, and how often?', why: 'The front and back boards sit on the frame.'},
        ],
      };
    },
  },
  'ICHL-020': {
    name: 'Canopy Framing', sheet: 'build', house: {objects: 'front door canopy - assembly', origin: [208.875, -21.75, 86.25]},
    parameters: {
      length: {label: 'Frame length', value: 109.5, min: 100, max: 120, source: {model: 'front door canopy - assembly'}},
      depth: {label: 'Joist length', value: 16, min: 12, max: 20, source: {model: 'front door canopy - assembly'}},
      spacing: {label: 'Joist spacing, centered on the door', value: 24, min: 16, max: 24, source: {model: 'front door canopy - assembly'}},
      soffit_in: {label: 'Each end of the frame to the ceiling boards', value: 6.75, min: 5, max: 8, source: {model: 'front door canopy - assembly'}},
      front_in: {label: 'Each end of the frame to the hanging trim', value: 10, min: 9, max: 14, source: {model: 'front door canopy - assembly'}},
    },
    build({length, depth, spacing, soffit_in, front_in}) {
      const x0 = 0.375, mid = x0 + length / 2, soffit = length - 2 * soffit_in, fascia = length - 2 * front_in, half = soffit / 2 + 0.75;
      // Front to back: trim lip, 1x6, front 2x6, joists, back 2x6. Heights are from the bottom of the hanging trim.
      const front = 1.125, joist = front + THICK, back = joist + depth, frame = 4.25, end = back + THICK, lid = frame + 5.5;
      const inner = [];
      for (let off = spacing / 2; off + THICK / 2 <= half - 2.75; off += spacing) inner.unshift(mid - off - THICK / 2), inner.push(mid + off - THICK / 2);
      const joists = [x0, ...inner, x0 + length - THICK], blocks = [mid - half - 2.75, mid + half - 2.75];
      const boards = [];
      for (let y = joist; end - y > 0.25; y += 3.5) boards.push([y, Math.min(3.5, end - y)]);
      const members = [
        box('rail-front', 'rail', 'Front frame board', '2x6 treated', [x0, front, frame], [length, THICK, 5.5]),
        box('rail-back', 'rail', 'Back frame board', '2x6 treated', [x0, back, frame], [length, THICK, 5.5]),
        ...joists.map((x, i) => box(`joist-${i + 1}`, 'joist', 'Joist', '2x6 treated', [x, joist, frame], [THICK, depth, 5.5])),
        ...blocks.map((x, i) => box(`block-${i + 1}`, 'block', 'Flat block', '2x6 treated', [x, joist, frame], [5.5, depth, THICK])),
        box('face', 'face_board', 'Front board', '1x6 treated', [x0, 0.375, frame], [length, 0.75, 5.5]),
        ...boards.map(([y, wide], i) => box(`ceiling-${i + 1}`, 'ceiling', 'Ceiling board', '1x4 treated', [mid - soffit / 2, y, 3.5], [soffit, wide, 0.75])),
        box('hang-front', 'hanging_trim', 'Hanging trim, front', '1x4 trim', [mid - fascia / 2, 3.375, 0], [fascia, 0.75, 3.5]),
        box('hang-left', 'hanging_trim', 'Hanging trim, end', '1x4 trim', [mid - fascia / 2, 4.125, 0], [0.75, depth, 3.5]),
        box('hang-right', 'hanging_trim', 'Hanging trim, end', '1x4 trim', [mid + fascia / 2 - 0.75, 4.125, 0], [0.75, depth, 3.5]),
        ...[mid - half, mid].map((x, i) => box(`edge-front-${i + 1}`, 'edge_trim', '1x2 trim, front', '1x2 trim', [x, 1.875, 2.75], [half, 0.75, THICK])),
        ...[mid - half, mid + half - 0.75].map((x, i) => box(`edge-end-${i + 1}`, 'edge_trim', '1x2 trim, end', '1x2 trim', [x, joist, 2.75], [0.75, depth + THICK, THICK])),
        ...[0, 1].map(i => box(`tiny-front-${i + 1}`, 'tiny_trim', 'Tiny trim, front', 'microtrim', [i * (length + 0.75) / 2, 0, lid - 0.75], [(length + 0.75) / 2, 0.375, 0.75])),
        ...[0, length + 0.375].map((x, i) => box(`tiny-end-${i + 1}`, 'tiny_trim', 'Tiny trim, end', 'microtrim', [x, 0.375, lid - 0.75], [0.375, end - 0.375, 0.75])),
      ];
      const wide = length + 0.75, ends = [x0, x0 + length];
      return {
        members,
        views: [
          {view: 'top', roles: ['rail', 'joist', 'block', 'face_board'], title: '1. FRAME PLAN. HOUSE SIDE AT THE TOP. DIMENSIONS ARE TO LEFT EDGES', page: 1, dims: [
            {axis: 'x', at: [...joists, x0 + length], side: 'below', group: false}, {axis: 'x', at: [x0, ...blocks, x0 + length], side: 'above', group: false},
            {axis: 'x', at: ends, side: 'above'}, {axis: 'y', at: [0.375, front, joist, back, end], side: 'left', group: false}]},
          {view: 'top', roles: ['ceiling', 'edge_trim'], title: '2. CEILING BOARDS AND 1x2 TRIM, SEEN FROM ABOVE', page: 2, dims: [
            {axis: 'x', at: [mid - half, mid, mid + half], side: 'below', group: false}, {axis: 'x', at: [mid - soffit / 2, mid + soffit / 2], side: 'above'},
            {axis: 'y', at: [1.875, joist, end], side: 'left', group: false}]},
          {view: 'front', roles: ['hanging_trim', 'edge_trim'], title: '3. HANGING TRIM AND 1x2 TRIM, FROM THE FRONT', page: 3, dims: [
            {axis: 'x', at: [mid - fascia / 2, mid + fascia / 2], side: 'below'}, {axis: 'x', at: [mid - half, mid, mid + half], side: 'above', group: false},
            {axis: 'z', at: [0, 2.75, frame], side: 'left', group: false}]},
          {view: 'front', roles: ['face_board', 'tiny_trim', 'edge_trim', 'hanging_trim'], title: '4. FINISHED CANOPY, FROM THE FRONT', page: 4, dims: [
            {axis: 'x', at: [0, wide / 2, wide], side: 'below', group: false}, {axis: 'z', at: [0, frame, lid], side: 'left', group: false}]},
          {view: 'side', title: 'RIGHT END. HOUSE TO THE RIGHT', page: 5, dims: [
            {axis: 'y', at: [0, 0.375, front, joist, back, end], side: 'below', group: false}, {axis: 'z', at: [0, 2.75, 3.5, frame, lid - 0.75, lid], side: 'left', group: false}]},
        ],
        joints: [
          {between: ['joist', 'rail'], fastener: 'screw (“220”)', count: '1', spacing: 'per joist', quote: 'q-e4293672'},
          {between: ['ceiling', 'joist'], fastener: '2″ deck screws', note: 'Screw from the top', quote: 'q-7e9b8cd0'},
          {between: ['ceiling', 'edge_trim'], fastener: '15 gauge finish nails', note: 'Into the face of the 1x2', quote: 'q-55c5d6f1'},
          {between: ['face_board', 'tiny_trim'], fastener: 'glue', quote: 'q-248e6fae'},
        ],
        steps: [
          {text: 'Cut the lumber and make the frame.', quote: 'q-d0c5a5df'},
          {text: 'Drill for the wire and light box at a bottom corner, as far left as possible, no higher than 2″.', quote: 'q-69b486a4'},
          {text: 'Stain the bottom, front and sides only.', quote: 'q-3be56845'},
          {text: 'Cut the 1x2 trim and tiny trim, with a cut at the middle of the front.', quote: 'q-b30a70f8'},
          {text: 'Screw on the 1x4 boards with 2″ deck screws from the top.', quote: 'q-7e9b8cd0'},
          {text: 'Glue down the tiny trim.', quote: 'q-248e6fae'},
        ],
        questions: [
          {between: ['joist', 'rail'], ask: 'What screw is the “220” screw and how long, and and does each joist get one at the front and one at the back?', why: 'These screws hold the frame together over the door.'},
          {between: ['block', 'rail'], ask: 'What screws hold the two flat blocks into the frame?', why: 'The blocks are part of the frame.'},
          {between: ['block', 'edge_trim'], ask: 'Is the 1x2 end trim nailed up into the flat blocks?', why: 'The trim runs right under them.'},
          {between: ['block', 'ceiling'], ask: 'Do the ceiling boards screw into the flat blocks too?', why: 'The blocks sit right on the ceiling boards.'},
          {between: ['ceiling', 'joist'], ask: 'How many 2″ deck screws go through each ceiling board at each joist?', why: 'The boards hang overhead.'},
          {between: ['ceiling', 'rail'], ask: 'What holds the back ceiling board to the back frame board?', why: 'The back board reaches under the frame.'},
          {between: ['ceiling', 'edge_trim'], ask: 'How far apart are the finish nails in the 1x2 trim?', why: 'The trim hangs overhead.'},
          {between: ['ceiling', 'hanging_trim'], ask: 'What holds the hanging 1x4 trim up to the ceiling boards?', why: 'It hangs over the door.'},
          {between: ['edge_trim', 'rail'], ask: 'Is the 1x2 trim also nailed up into the front frame board?', why: 'The 1x2 trim touches the frame.'},
          {between: ['edge_trim', 'face_board'], ask: 'Is the 1x2 trim also nailed to the 1x6 front board?', why: 'They touch along the front.'},
          {between: ['face_board', 'rail'], ask: 'What fastens the 1x6 front board to the front frame board, and how far apart?', why: 'The front board shows and holds the tiny trim.'},
          {between: ['face_board', 'tiny_trim'], ask: 'Which glue holds the tiny trim?', why: 'It is outdoors under the roof metal.'},
          {between: ['rail', 'tiny_trim'], ask: 'Is the tiny trim on the ends glued to the frame boards as well?', why: 'The end pieces run past the frame.'},
          {between: ['joist', 'tiny_trim'], ask: 'Is the tiny trim glued along the outside of the end joists?', why: 'The end pieces run along the end joists.'},
          {between: ['edge_trim', 'edge_trim'], ask: 'How are the 1x2 pieces joined at the corners and at the middle cut?', why: 'The joints show from below.'},
          {between: ['hanging_trim', 'hanging_trim'], ask: 'What fastens the hanging trim together at the two corners?', why: 'The corners show from the door.'},
          {between: ['tiny_trim', 'tiny_trim'], ask: 'Are the tiny trim corners mitered or butted?', why: 'It sets the cut lengths.'},
          {between: ['ceiling', 'ceiling'], ask: 'Do the ceiling boards butt tight, or is there a gap?', why: 'Five boards must cover the joists and back board.'},
          {between: ['block', 'joist'], ask: 'Do the flat blocks get screwed to any joist?', why: 'A block may sit against a joist if the spacing changes.'},
        ],
      };
    },
  },
  'ICHL-285': {
    name: 'Trellis', sheet: 'build', house: {objects: 'trellis - 44ft - front', origin: [-1.5, -19.25, 219.25]},
    parameters: {
      length: {label: 'Frame length (front and back 530 1/2″, sides 227 1/2″)', value: 530.5, min: 192, max: 576, source: {model: 'trellis - 44ft - front'}},
      spacing: {label: 'Joist spacing, on center', value: 24, min: 16, max: 24, source: {model: 'trellis - 44ft - front'}},
      from_left: {label: 'Joists laid out from the left end up to here, the rest from the right (sides: all of it)', value: 168, min: 24, max: 576, source: {model: 'trellis - 44ft - front'}},
      first_board: {label: 'First 2x6 frame board', value: 156, min: 144, max: 168, source: {quote: 'q-8c9a952d'}},
      board_stock: {label: 'Longest 2x6', value: 168, min: 144, max: 192, source: {model: 'trellis - 44ft - front'}},
      trim_left: {label: 'Trim starts this far from the left end (sides -3/4″)', value: 24, min: -0.75, max: 48, source: {model: 'trellis - 44ft - front'}},
      trim_right: {label: 'Trim stops this far from the right end (sides -3/4″)', value: 26.5, min: -0.75, max: 48, source: {model: 'trellis - 44ft - front'}},
      top_wide: {label: 'Top strip width (sides 3 1/2″)', value: 2.5, min: 1.5, max: 3.5, source: {model: 'trellis - 44ft - front'}},
      end_covers: {label: 'Plywood end covers (sides 1, front and back 0)', value: 0, min: 0, max: 1, source: {model: 'trellis - 19ft - left'}},
    },
    build({length, spacing, from_left, first_board, board_stock, trim_left, trim_right, top_wide, end_covers}) {
      const deep = 13.5, joist = 3, rear = joist + deep, last = length - 2 * THICK;
      const left = [0, THICK];
      for (let c = spacing; c - THICK / 2 <= from_left && c + THICK / 2 < last - 3; c += spacing) left.push(c - THICK / 2);
      const right = [last, length - THICK];
      for (let x = last - spacing; x > left.at(-1) + 6; x -= spacing) right.unshift(x);
      const at = [...left, ...right];
      const firstLong = Math.min(first_board, length), cuts = [[0, firstLong], ...pieces(length - firstLong, board_stock).map(([x, long]) => [x + firstLong, long])];
      const splices = cuts.slice(1).map(c => c[0]);
      const scabs = splices.flatMap(s => {
        const i = at.findIndex((x, n) => n + 1 < at.length && x + THICK <= s && at[n + 1] >= s);
        return i < 0 || at[i + 1] - at[i] - THICK < 6 ? [] : [[at[i] + THICK, at[i + 1] - at[i] - THICK]];
      });
      const trim = length - trim_left - trim_right;
      const members = [
        ...[[1.5, 'front', 'Outer frame board'], [rear, 'back', 'Inner frame board']].flatMap(([y, side, name]) => cuts.map(([x, long], i) => box(`frame-${side}-${i + 1}`, 'frame', name, '2x6', [x, y, 0], [long, THICK, 5.5]))),
        ...at.map((x, i) => box(`joist-${i + 1}`, 'joist', 'Joist', '2x6', [x, joist, 0], [THICK, deep, 5.5])),
        ...scabs.map(([x, long], i) => box(`scab-${i + 1}`, 'scab', 'Splice scab', '2x6', [x, rear - THICK, 0], [long, THICK, 5.5])),
        ...run('backing', 'backing', 'Backing plywood', '3/4 plywood', 0, [0, 0.75, 0], [length, 0.75, 20.25], 96),
        ...(end_covers ? [-0.75, length].map((x, i) => box(`end-${i + 1}`, 'backing', 'End cover', '3/4 plywood', [x, 0.75, 0], [0.75, rear + THICK - 0.75, 20.25])) : []),
        ...run('low', 'trim', 'Bottom edge trim', '1.75″ trim', 0, [trim_left, 0, 0], [trim, 0.75, 1.75], 96),
        ...run('wide', 'trim', 'Wide trim', '1x12 trim', 0, [trim_left, 0, 1.75], [trim, 0.75, 11.25], 192),
        ...run('narrow', 'trim', 'Narrow trim', '1x6 trim', 0, [trim_left, 0, 13], [trim, 0.75, 5.5], 192),
        ...run('high', 'trim', 'Top edge trim', '1.75″ trim', 0, [trim_left, 0, 18.5], [trim, 0.75, 1.75], 96),
        ...run('top', 'top_strip', 'Top strip', 'ripped 2x', 0, [0, 1.5, 18.75], [length, top_wide, THICK], 168),
      ];
      const tall = [0, 1.75, 13, 18.5, 20.25];
      return {
        members,
        views: [
          {view: 'top', roles: ['frame', 'joist', 'scab'], title: 'FRAME PLAN. OUTSIDE (TRIM) FACE AT THE BOTTOM. JOISTS DIMENSIONED TO LEFT EDGES', page: 1, zoom: 1, dims: [
            {axis: 'x', at: [...at, length], side: 'below'}, {axis: 'x', at: [0, length], side: 'below'},
            {axis: 'x', at: [...cuts.map(c => c[0]), length], side: 'above', group: false},
            {axis: 'y', at: [1.5, joist, rear, rear + THICK], side: 'left', group: false}]},
          {view: 'front', roles: ['backing'], title: 'PLYWOOD BACKING, FROM OUTSIDE', page: 2, dims: [
            {axis: 'x', at: seams(length, 96), side: 'below'}, {axis: 'z', at: [0, 20.25], side: 'left'}]},
          {view: 'front', title: 'FINISHED FACE, FROM OUTSIDE', page: 3, dims: [
            {axis: 'x', at: [...seams(trim, 192, trim_left)], side: 'below', group: false}, {axis: 'x', at: [0, trim_left, length - trim_right, length], side: 'below', group: false},
            {axis: 'x', at: seams(trim, 96, trim_left), side: 'above'}, {axis: 'z', at: tall, side: 'left', group: false}]},
          {view: 'top', roles: ['top_strip'], title: 'TOP STRIP', page: 4, dims: [
            {axis: 'x', at: seams(length, 168), side: 'below', group: false}, {axis: 'y', at: [1.5, 1.5 + top_wide], side: 'left'}]},
          {view: 'side', title: 'RIGHT END. OUTSIDE FACE TO THE LEFT', page: 5, dims: [
            {axis: 'y', at: [0, 0.75, 1.5, joist, rear, rear + THICK], side: 'below', group: false}, {axis: 'z', at: [0, 5.5, 18.75, 20.25], side: 'left', group: false}]},
        ],
        joints: [{between: ['frame', 'joist'], fastener: 'joist hanger', spacing: 'at each joist end, to the 2x6', quote: 'q-3c991be9'}],
        steps: [
          {text: 'Cut the frame boards. Hold each inner splice with a scrap 2x6 on the back.', quote: 'q-f7670e55'},
          {text: 'Hang the joists. The end joists are inset and doubled with blocking.', quote: 'q-62bbb045'},
          {text: 'Hang the joist hangers first, then fit the 22 1/2″ scabs.', quote: 'q-e3bed474'},
          {text: 'Once the joists are on, fill in the scab area, block the ends and remove the scrap.', quote: 'q-f623c7e6'},
          {text: 'String line the frame. If it is not straight, add a strongback to straighten it.', quote: 'q-60a1fe7b'},
          {text: 'Stain, then attach the white trim and brown trim. Total height 20 1/4″.', quote: 'q-c9c7dd80'},
          end_covers
            ? {text: 'Side trellis: shave 1/4″, starting 15 1/2″ from the end for 8 1/2″, to fit around the roof edge trim.', quote: 'q-7fbd1f8f'}
            : {text: 'Front and back trellis: shave 1/4″ off for 10″ at each side to clear the roof edge trim.', quote: 'q-2dd45c5d'},
        ],
        questions: [
          {between: ['frame', 'joist'], ask: 'Which joist hanger and nails hold the trellis joists, and how are the doubled end joists fixed?', why: 'The trellis hangs high on the house.'},
          {between: ['joist', 'joist'], ask: 'What fastens the two joists together at each end?', why: 'The end joists are doubled.'},
          {between: ['frame', 'frame'], ask: 'What joins the outer 2x6s where they meet end to end? Only the inner side has a scab.', why: 'The frame is three or four boards long.'},
          {between: ['frame', 'scab'], ask: 'Which fasteners, and how many, go through each scab into the frame boards?', why: 'The scab carries the splice.'},
          {between: ['joist', 'scab'], ask: 'Is each scab also fastened to the joists at its ends?', why: 'It fits between two joists.'},
          {between: ['backing', 'frame'], ask: 'What fastens the plywood backing to the outer 2x6, and how far apart?', why: 'The frame holds up the whole face.'},
          {between: ['backing', 'trim'], ask: 'What fastens the trim to the plywood backing, and how far apart?', why: 'The trim hangs high over people.'},
          {between: ['backing', 'top_strip'], ask: 'What fastens the top strip to the plywood backing?', why: 'The strip caps the backing.'},
          {between: ['backing', 'backing'], ask: 'What holds two plywood pieces together where they meet?', why: 'Plywood joints need a backer.'},
          {between: ['trim', 'trim'], ask: 'Do the trim boards butt tight or get a gap?', why: 'The joints show from the ground.'},
          {between: ['top_strip', 'top_strip'], ask: 'Do the top strip pieces need anything across their joints?', why: 'The strip is longer than one board.'},
          ...(end_covers ? [{between: ['backing', 'joist'], ask: 'What fastens the end covers to the end joists?', why: 'The end covers are 20 1/4″ tall.'}] : []),
          {ask: 'Are the backing strips cut 19 1/4″ or 20 1/4″ wide?', why: 'The finished face is 20 1/4″ tall.'},
        ],
      };
    },
  },
};
