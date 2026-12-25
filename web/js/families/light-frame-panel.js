// Floors, roofs and other panels of dimensional lumber. See docs/assembly-format.md.
import {contacts} from '../assembly-model.js';
import {ASK, LISTED} from '../house-questions.js';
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
  {between: ['joist', 'rail'], ask: 'On the front door deck, what fastens each 2x6 joist to the front and back boards, how many at each end, and is the lumber rated for ground contact?', why: 'The deck frame carries everyone at the front door.'},
  {ask: 'Is the back frame board of the front door deck its ledger, and what fastens it to the house?', why: 'It sets how the deck is held up.'},
];

// Lengths along a run whose first joint is at `first`, then every `stock`: [[from, to]].
function splits(from, first, stock, to) {
  const at = [from];
  for (let joint = first; joint < to - 0.01; joint += stock) if (joint > from + 0.01) at.push(joint);
  at.push(to);
  return at.slice(1).map((end, i) => [at[i], end]);
}
// The clear spaces between members along one axis that are wide enough to take a block.
function clearSpaces(members, axis, narrowest = 4) {
  const spans = members.map(m => [m.at[axis], m.at[axis] + m.size[axis]]).sort((a, b) => a[0] - b[0]), out = [];
  let end = spans[0][1];
  for (const [a, b] of spans.slice(1)) { if (a - end > narrowest) out.push([end, a - end]); end = Math.max(end, b); }
  return out;
}
// Give every pair of touching roles to the first rule that takes it: {when(a, b), joint} or {when, ask, why}.
function cover(members, rules, extra = []) {
  const joints = [], asked = new Map();
  for (const {between} of contacts({members})) {
    const rule = rules.find(r => r.when(...between) || r.when(between[1], between[0]));
    if (!rule) continue;
    if (rule.joint) joints.push({between, ...rule.joint});
    if (rule.ask) asked.set(rule, [...asked.get(rule) ?? [], between]);
  }
  return {joints, questions: [...rules.filter(r => asked.has(r)).map(r => ({...r, between: asked.get(r), when: undefined})), ...extra]};
}

// The posts of the terrace railing along the open right side of the garage roof. y = 0 is the front end of the top plate.
const GARAGE_FRAME = 'garage - 20x20 - front offset - wall frame', CAP_LAP = 6;
function railingPosts({length, post_spacing, bay_start, joist_spacing}) {
  const centers = [-1, 0, 1].map(n => length / 2 + n * post_spacing);
  // Two 2x8 blocks, one on the other, in the garage joist bay under each post.
  const blocks = centers.flatMap((c, i) => {
    const y = bay_start + joist_spacing * Math.floor((c + CAP_LAP - bay_start) / joist_spacing);
    return [0, 1].map(k => box(`deck-block-${i + 1}-${k + 1}`, 'deck_block', 'Block under the deck', '2x8', [0, y, k * THICK], [7.25, joist_spacing - THICK, THICK]));
  });
  return {blocks, posts: centers.map((c, i) => box(`post-${i + 1}`, 'post', 'Railing post', '4x4', [3.75, CAP_LAP + c - 1.75, 3.75], [3.5, 3.5, 40]))};
}
const postParameters = {
  length: {label: 'Railing length', value: 228, min: 192, max: 240, source: {model: GARAGE_FRAME}},
  post_spacing: {label: 'Post spacing, on center, from the middle post', value: 60, min: 48, max: 72, source: {model: GARAGE_FRAME}},
  bay_start: {label: 'Front end of the cap to the first garage joist bay', value: 11.25, min: 9, max: 13, source: {model: 'garage - 20x20 - front offset - roof/floor'}},
  joist_spacing: {label: 'Garage joist spacing, on center', value: 16, min: 14, max: 18, source: {model: 'garage - 20x20 - front offset - roof/floor'}},
};
const POST_BASE_QUESTION = 'Which post base holds each of the three 4x4 terrace railing posts, and what screws or bolts fix it down through the deck into the blocks?';

// The garage walls: a garage door wall with a short wall above it, a tall back wall, a lower right wall under the
// terrace railing, and a short length of left wall in front of the house. Studs sit on a 48" module grid.
const garageFrom = {model: GARAGE_FRAME};
const MODULE = 48, WALL = 5.5, HOUSE = 5.5; // module width, wall depth, house face to the outer left edge of the garage
const moduleStuds = (grid, lo, hi) => [lo, ...[15.25, 31.25].map(x => grid + x).filter(x => x > lo + THICK && x < hi - 2 * THICK), hi - THICK];
const moduleRuns = (grid, from, to) => Array.from({length: Math.ceil((to - grid) / MODULE - 1e-6)}, (_, i) => ({grid: grid + i * MODULE, lo: Math.max(from, grid + i * MODULE), hi: Math.min(to, grid + (i + 1) * MODULE)}));

function garageWalls({width, depth, door, stub, left_short, first_joint, plate_stock}) {
  const x1 = HOUSE + width, left = HOUSE + (width - door) / 2, right = left + door, members = [];
  const add = (wall, kind, name, stock, at, size) => {
    const role = `${wall}_${kind}`, m = box(`${role}-${members.filter(o => o.role === role).length + 1}`, role, name, stock, at, size);
    members.push(m); return m;
  };
  const of = (...roles) => members.filter(m => roles.includes(m.role));
  const caps = (from, end) => splits(from, HOUSE + first_joint, plate_stock, end);

  // Garage door wall, up to 96".
  for (const [a, b] of [[HOUSE + THICK, left], [right, x1 - THICK]]) {
    add('door', 'sill', 'Sill plate', '2x6', [a, 0, 0], [b - a, WALL, THICK]);
    add('door', 'plate', 'Short plate', '2x6', [a, 0, 83.25], [b - a, WALL, THICK]);
  }
  for (const x of [HOUSE, x1 - THICK]) add('door', 'stud', 'Full stud', '2x6', [x, 0, 0], [THICK, WALL, 96]);
  for (const x of [HOUSE + THICK, left - 3 * THICK, left - 2 * THICK, left - THICK, right, right + THICK, right + 2 * THICK, x1 - 8, x1 - 3]) add('door', 'jack', 'Jack stud', '2x6', [x, 0, THICK], [THICK, WALL, 81.75]);
  add('door', 'flat', 'Flat corner stud', '2x4', [x1 - 6.5, 4, THICK], [3.5, THICK, 81.75]);
  for (const y of [0, THICK, 4]) add('door', 'header', 'Header board', '2x12', [HOUSE + THICK, y, 84.75], [width - 2 * THICK, THICK, 11.25]);

  // Wall above the garage door: modules with doubled hanger studs over each door jamb.
  const triples = [left - 3 * THICK, left - 2 * THICK, left - THICK, right, right + THICK, right + 2 * THICK], corner = x1 - 8.5;
  const clear = x => [...triples, corner].every(s => Math.abs(x - s) > THICK - 0.01);
  for (const {grid, lo, hi} of moduleRuns(HOUSE, HOUSE, x1)) {
    for (const z of [96, 150]) add('front', z === 96 ? 'plate' : 'top', z === 96 ? 'Module bottom plate' : 'Module top plate', '2x6', [lo, 0, z], [hi - lo, WALL, THICK]);
    for (const x of moduleStuds(grid, lo, hi).filter(clear)) add('front', 'stud', 'Upper stud', '2x6', [x, 0, 97.5], [THICK, WALL, 52.5]);
  }
  for (const x of [...triples, corner]) add('front', 'stud', 'Upper stud', '2x6', [x, 0, 97.5], [THICK, WALL, 52.5]);
  add('front', 'flat', 'Flat corner stud', '2x6', [x1 - 7, 4, 97.5], [WALL, THICK, 52.5]);
  for (const [x, long] of clearSpaces(of('front_stud', 'front_flat'), 0)) add('front', 'block', 'Flat blocking', '2x8', [x, 4, 110], [long, THICK, 7.25]);
  for (const [a, b] of caps(0, x1 - 7.25)) add('front', 'cap', 'Double top plate', '2x6', [a, 0, 151.5], [b - a, WALL, THICK]);

  // Back wall, one stud height to 150".
  const back = depth - WALL;
  for (const [a, b] of splits(HOUSE + 0.5, HOUSE + first_joint, plate_stock, x1)) add('back', 'sill', 'Sill plate', '2x6', [a, back, 0], [b - a, WALL, THICK]);
  for (const {grid, lo, hi} of moduleRuns(HOUSE, HOUSE + 0.5, x1)) {
    add('back', 'plate', 'Module bottom plate', '2x6', [lo, back, THICK], [hi - lo, WALL, THICK]);
    for (const x of moduleStuds(grid, lo, hi).filter(x => Math.abs(x - corner) > THICK)) add('back', 'stud', 'Back stud', '2x6', [x, back, 3], [THICK, WALL, 147]);
    add('back', 'top', 'Module top plate', '2x6', [lo, back, 150], [hi - lo, WALL, THICK]);
  }
  add('back', 'stud', 'Back stud', '2x6', [corner, back, 3], [THICK, WALL, 147]);
  add('back', 'flat', 'Flat corner stud', '2x6', [x1 - 7, back, 3], [WALL, THICK, 147]);
  const backSpaces = clearSpaces(of('back_stud', 'back_flat'), 0);
  for (const [x, long] of backSpaces) add('back', 'block', 'Outside flat blocking', '2x4', [x, depth - THICK, 94.25], [long, THICK, 3.5]);
  for (const [x, long] of backSpaces) add('back', 'block', 'Inside flat blocking', '2x8', [x, back, 111.5], [long, THICK, 7.25]);
  for (const [a, b] of caps(HOUSE + 0.5, x1 - 7.25)) add('back', 'cap', 'Double top plate', '2x6', [a, back, 151.5], [b - a, WALL, THICK]);

  // Right wall, under the terrace railing.
  const x = x1 - WALL;
  for (const [a, b] of splits(WALL, WALL + first_joint, plate_stock, back)) {
    add('right', 'sill', 'Sill plate', '2x6', [x, a, 0], [WALL, b - a, THICK]);
    add('right', 'cap', 'Double top plate', '2x6', [x, a, 98], [WALL, b - a, THICK]);
  }
  for (const {grid, lo, hi} of moduleRuns(0, WALL, back)) {
    add('right', 'plate', 'Module bottom plate', '2x6', [x, lo, THICK], [WALL, hi - lo, THICK]);
    for (const y of moduleStuds(grid, lo, hi)) add('right', 'stud', 'Right wall stud', '2x6', [x, y, 3], [WALL, THICK, 93.5]);
    add('right', 'top', 'Module top plate', '2x6', [x, lo, 96.5], [WALL, hi - lo, THICK]);
  }
  for (const [y, long] of clearSpaces(of('right_stud'), 1)) add('right', 'block', 'Outside flat blocking', '2x4', [x1 - THICK, y, 93], [THICK, long, 3.5]);

  // Left wall in front of the house.
  add('left', 'sill', 'Sill plate', '2x6', [0, 0, 0], [WALL, stub - left_short, THICK]);
  add('left', 'plate', 'Module bottom plate', '2x6', [0, 0, THICK], [WALL, stub, THICK]);
  for (const y of [...new Set([0, 5, ...moduleStuds(stub - MODULE, 0, stub).slice(1)])]) add('left', 'stud', 'Left wall stud', '2x6', [0, y, 3], [WALL, THICK, 147]);
  add('left', 'flat', 'Flat corner stud', '2x4', [4, THICK, 3], [THICK, 3.5, 147]);
  add('left', 'top', 'Module top plate', '2x6', [0, 0, 150], [WALL, stub, THICK]);
  add('left', 'cap', 'Double top plate', '2x6', [0, WALL, 151.5], [WALL, stub - WALL, THICK]);
  const leftSpaces = clearSpaces(of('left_stud', 'left_flat'), 1);
  for (const [y, long] of leftSpaces) add('left', 'block', 'Outside flat blocking', '2x4', [0, y, 94.25], [THICK, long, 3.5]);
  for (const [y, long] of leftSpaces) add('left', 'block', 'Inside flat blocking', '2x8', [4, y, 111.5], [THICK, long, 7.25]);
  return {members, x1, left, right};
}

// Exterior wall sheathing. y = stub is the front face of the house sheathing.
const SKIN = 0.5, SHEATHING = '1st - ext sheat(h)?ing - ';
// A sheet from a to b along the wall with a hole in it. A hole that reaches the bottom is a notch.
function sheetOutline(a, b, high, [from, to, sill, head]) {
  if (sill <= 0) return [[a, 0], [from, 0], [from, head], [to, head], [to, 0], [b, 0], [b, high], [a, high]];
  return [[a, 0], [b, 0], [b, high], [a, high]];
}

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
          {between: ['joist', 'rim'], ...ASK.hangers},
          {between: ['rim', 'rim'], ...ASK.rim},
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
          {between: ['taper', 'back_board'], ask: 'On the roof tapers, how are the 2x4 back boards fixed to the thick ends and to each other, and what fastens each taper down to its joist?', why: 'The roof OSB is nailed to the tapers.'},
          {between: ['back_board', 'back_board'], ask: 'On the roof tapers, how are the 2x4 back boards fixed to the thick ends and to each other, and what fastens each taper down to its joist?', why: 'The roof OSB is nailed to the tapers.'},
          {ask: 'Are the roof tapers cut two from one 2x6, corner to corner, or one from each board?', why: 'It sets how much lumber to buy.'},
        ],
      };
    },
  },
  'ICHL-240': {
    name: 'Floor Joists', materials: [LISTED.hangers, LISTED.joistNails], sheet: 'layout', house: {objects: '2st - floor - frame', origin: [0, 0, 110.625]},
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
          {between: ['joist', 'rim'], ...ASK.hangers},
          {between: ['joist', 'header'], ask: 'Round the stair opening in the second floor, what hangs the short joists on the headers and the headers on the side joists, and should the headers and side joists be doubled? They are drawn as single 2x12s.', why: 'One 2x12 on each side carries every short joist.'},
          {between: ['rim', 'rim'], ...ASK.rim},
        ],
      };
    },
  },
  'ICHL-267': {
    name: 'Subfloor', materials: [LISTED.scrail], sheet: 'layout', house: {objects: '2st - floor - subfloor', origin: [0, 0, 121.875]},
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
          {between: ['sheet', 'sheet'], ...ASK.clips},
          {ask: 'With a 1/8″ gap at each joint of the second floor subfloor, which sheets are trimmed so the floor does not run long?', why: 'Full sheets already fill the floor length exactly.'},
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
          {between: ['sheet', 'sheet'], ...ASK.clips},
          {...ASK.osb},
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
          {between: ['board', 'joist'], ask: 'On the front door deck, which screws hold the deck boards, how many at each joist, and are the boards also screwed to the front and back frame boards?', why: 'People walk on these boards.'},
          {between: ['board', 'rail'], ask: 'On the front door deck, which screws hold the deck boards, how many at each joist, and are the boards also screwed to the front and back frame boards?', why: 'People walk on these boards.'},
        ],
      };
    },
  },
  'ICHL-020': {
    name: 'Canopy Framing', materials: [LISTED.sdws], sheet: 'build', house: {objects: 'front door canopy - assembly', origin: [208.875, -21.75, 86.25]},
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
          {text: 'Glue down the microtrim.', quote: 'q-248e6fae'},
        ],
        questions: [
          {between: [['joist', 'rail'], ['block', 'rail'], ['block', 'joist']], ...ASK.screw220},
          {between: [['ceiling', 'joist'], ['ceiling', 'block'], ['ceiling', 'rail'], ['ceiling', 'ceiling']], ask: 'On the front door canopy, how many 2″ deck screws go through each 1x4 ceiling board at each joist and block, what holds the back board to the back frame board, and do the boards butt tight?', why: 'The boards hang overhead.'},
          {between: [['ceiling', 'edge_trim'], ['block', 'edge_trim'], ['edge_trim', 'rail'], ['edge_trim', 'face_board'], ['edge_trim', 'edge_trim'], ['ceiling', 'hanging_trim'], ['hanging_trim', 'hanging_trim']], ask: 'Under the front door canopy, how far apart are the finish nails in the 1x2 trim, is it also nailed into the frame, blocks and 1x6, what holds the hanging 1x4 trim up, and how are the corners and middle cut joined?', why: 'Both trims hang over the door.'},
          {between: ['face_board', 'rail'], ask: 'What fastens the canopy 1x6 front board to the front frame board, and how far apart?', why: 'The front board shows and holds the tiny trim.'},
          {between: [['face_board', 'tiny_trim'], ['rail', 'tiny_trim'], ['joist', 'tiny_trim'], ['tiny_trim', 'tiny_trim']], ask: 'Which glue holds the canopy tiny trim, is it also glued to the frame boards and end joists, and are its corners mitered or butted?', why: 'It is outdoors under the roof metal and sets the cut lengths.'},
        ],
      };
    },
  },
  'ICHL-285': {
    name: 'Trellis', materials: [LISTED.trellisHangers, LISTED.joistNails, LISTED.trellisNails, LISTED.trellisSiding, LISTED.sdws], sheet: 'build', house: {objects: 'trellis - 44ft - front', origin: [-1.5, -19.25, 219.25]},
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
          {between: [['frame', 'joist'], ['joist', 'joist']], ask: 'In the trellis frame, what fastens the two doubled end joists together?', why: 'The trellis hangs high on the house.'},
          {between: [['frame', 'scab'], ['joist', 'scab'], ['frame', 'frame']], ask: 'At the trellis frame splices, which fasteners and how many go through each scab, is it fixed to the joists, and what joins the outer 2x6s where only the inner side has a scab?', why: 'The frame is three or four boards long.'},
          {between: [['backing', 'frame'], ['backing', 'backing'], ['backing', 'top_strip'], ['top_strip', 'top_strip'], ...(end_covers ? [['backing', 'joist']] : [])], ask: 'On the trellis, are the plywood backing and top strip fixed with the 3″ galvanized nails on the materials list, how far apart, and what backs their joints?', why: 'The plywood carries the whole trim face.'},
          {between: [['backing', 'trim'], ['trim', 'trim']], ask: 'On the trellis, are the trim boards fixed with the 1-1/2″ siding nails, or with #8 deck screws from the back? The materials list has both. How far apart?', why: 'The trim hangs high over people.'},
          {ask: 'Are the trellis backing strips cut 19 1/4″ or 20 1/4″ wide?', why: 'The finished face is 20 1/4″ tall.'},
        ],
      };
    },
  },
  'ICHL-279': {
    name: 'Deck Railing Posts', materials: [LISTED.postAnchors], sheet: 'build', house: {objects: GARAGE_FRAME, origin: [759.25, -48, 107.75], only: s => s.at[0] >= 759 && s.at[2] >= 107 && (s.size[0] === 7.25 && s.size[1] === 14.5 || s.size[0] === 3.5 && s.size[1] === 3.5)},
    parameters: postParameters,
    build(p) {
      const {posts, blocks} = railingPosts(p), members = [...blocks, ...posts];
      return {
        members,
        views: [
          {view: 'top', title: 'PLAN OF THE OPEN SIDE OF THE TERRACE. FRONT AT THE BOTTOM', dims: [
            {axis: 'y', at: posts.map(m => m.at[1]), side: 'left', group: false},
            {axis: 'y', at: [posts[0].at[1], ...blocks.filter((_, i) => i % 2 === 0).map(m => m.at[1])], side: 'right', group: false}]},
          {view: 'side', title: 'FROM THE RIGHT. BLOCKS UNDER THE DECK, POSTS ABOVE IT', page: 2, dims: [{axis: 'z', at: [0, 3, 3.75, 43.75], side: 'left', group: false}]},
        ],
        joints: [],
        steps: [
          {text: 'Mount the blocking for the posts on the underside of the deck.', quote: 'q-691dd96f'},
          {text: 'Mount the bases on the three 40″ posts.', quote: 'q-29c227a0'},
          {text: 'Put EPDM under the post bases.', quote: 'q-fa0d2a9b'},
          {text: 'Prepare and mount the three railing posts, using a 1.25″ hole saw.', quote: 'q-487514b4'},
        ],
        notes: ['Each pair of blocks is two 2x8s, 14-1/2″ long, one on the other between two garage joists.', `The front face of the first post is ${posts[0].at[1]}″ behind the front face of the garage framing.`,
          'Sizes on the left are between the front faces of the posts. Sizes on the right are from the first post to the front face of each block.'],
        questions: [
          {ask: POST_BASE_QUESTION, why: 'The posts carry the whole terrace railing.'},
          {between: ['deck_block', 'deck_block'], ask: 'What fastens the two 2x8 blocks under each terrace railing post to each other and to the garage joists?', why: 'The post base is fixed into these blocks.'},
        ],
      };
    },
  },
  'ICHL-026': {
    name: 'Garage Framing', sheet: 'build',
    house: {objects: GARAGE_FRAME, origin: [522.5, -48, 0], only: s => s.at[2] >= 0 && !(s.at[0] >= 759 && s.at[2] >= 107)},
    parameters: {
      width: {label: 'Front and back wall length, from the house', value: 240, min: 240, max: 288, source: garageFrom},
      depth: {label: 'Garage size, front to back', value: 240, min: 192, max: 288, source: garageFrom},
      door: {label: 'Garage door opening, as framed', value: 193.5, min: 144, max: 193.5, source: garageFrom},
      stub: {label: 'Left wall in front of the house', value: 47.5, min: 40, max: 47.5, source: garageFrom},
      left_short: {label: 'Left sill plate shorter than the plate on it', value: 0.1, min: 0, max: 0.5, source: garageFrom},
      first_joint: {label: 'First plate joint, from the start of the wall', value: 72, min: 48, max: 96, source: garageFrom},
      plate_stock: {label: 'Longest sill and double top plate after the first', value: 96, min: 72, max: 144, source: garageFrom},
    },
    build(p) {
      const walls = garageWalls(p), {members, x1} = walls;
      const lefts = (role, axis) => [...new Set(members.filter(m => m.role === role).map(m => m.at[axis]))].sort((a, b) => a - b);
      const names = {door: 'garage door wall', front: 'upper front wall', back: 'back wall', right: 'right wall', left: 'left wall'};
      const kinds = {sill: 'sill plate', plate: 'bottom or short plate', stud: 'stud', jack: 'jack stud', flat: 'flat corner stud', top: 'module top plate', cap: 'double top plate', block: 'blocking', header: 'header'};
      for (const m of members) { const [wall, kind] = m.role.split('_'); m.roleName = `${names[wall]} ${kinds[kind]}`; }
      const part = role => role.split('_'), same = (a, b) => part(a)[0] === part(b)[0];
      const is = (x, y) => (a, b) => same(a, b) && part(a)[1] === x && part(b)[1] === y;
      const either = (...list) => (a, b) => list.some(([x, y]) => part(a)[1] === x && part(b)[1] === y);
      const {joints, questions} = cover(members, [
        {when: is('sill', 'sill'), joint: {fastener: 'nails', count: '12', spacing: 'at each sill plate joint', quote: 'q-fbbf4446'}},
        {when: is('sill', 'sill'), ...ASK.nails},
        {when: either(['cap', 'top']), joint: {fastener: 'screws, 3″ or longer, alternating the angle', spacing: 'every 12″, 12 at each splice and 3 at each corner', quote: 'q-b8f050d1'}},
        {when: either(['cap', 'cap']), joint: {fastener: 'screws, 3″ or longer', count: '12', spacing: 'at each top plate splice', quote: 'q-b8f050d1'}},
        {when: is('header', 'header'), joint: {fastener: 'nails', spacing: 'in a 3″ pattern', quote: 'q-f7eb004d'}},
        {when: is('jack', 'jack'), joint: {fastener: 'nails, double row', spacing: 'every 3″', quote: 'q-aadc2278'}},
        {when: is('stud', 'stud'), joint: {fastener: 'nails, double row, between wall modules', spacing: 'every 10″', quote: 'q-41bb34a4'}},
        {when: (a, b) => [a, b].some(r => part(r)[1] === 'sill'), ...ASK.ramset},
        {when: (a, b) => [a, b].some(r => part(r)[1] === 'block'), ...ASK.nails},
        {when: (a, b) => [a, b].some(r => ['header', 'jack'].includes(part(r)[1])) || same(a, b) && part(a)[0] === 'door', ask: 'In the garage door header, what fills the 1″ space between the second and third 2x12, and how are the boards nailed together and to the studs?', why: 'The header carries the wall and deck over the door.'},
        {when: () => true, ...ASK.nails},
      ], [
        {ask: 'Which hurricane ties or straps tie the wall modules above the garage door to the header, how many nails each, and what is behind the outer two?', why: 'On the first build the four outside ties had nothing to nail into.'},
      ]);
      const role = list => list.flatMap(wall => Object.keys(kinds).map(kind => `${wall}_${kind}`));
      return {
        members,
        views: [
          {view: 'front', roles: role(['door']), title: '1. GARAGE DOOR WALL, FROM THE FRONT. FIGURES BELOW ARE TO LEFT EDGES', page: 1, dims: [
            {axis: 'x', at: [...lefts('door_jack', 0), ...lefts('door_stud', 0), x1], side: 'below', group: false}, {axis: 'x', at: [HOUSE, walls.left, walls.right, x1], side: 'above', group: false},
            {axis: 'z', at: [0, THICK, 83.25, 84.75, 96], side: 'left', group: false}]},
          {view: 'front', roles: role(['front']), title: '2. WALL ABOVE THE GARAGE DOOR, FROM THE FRONT. FIGURES BELOW ARE TO STUD LEFT EDGES', page: 2, dims: [
            {axis: 'x', at: [...lefts('front_stud', 0), x1], side: 'below', group: false}, {axis: 'x', at: [0, ...members.filter(m => m.role === 'front_cap').map(m => m.at[0] + m.size[0])], side: 'above', group: false},
            {axis: 'z', at: [96, 97.5, 110, 117.25, 150, 153], side: 'left', group: false}]},
          {view: 'back', roles: role(['back']), title: '3. BACK WALL, DRAWN AS SEEN THROUGH THE GARAGE FROM THE FRONT', page: 3, dims: [
            {axis: 'x', at: [...lefts('back_stud', 0), x1], side: 'below', group: false}, {axis: 'x', at: [HOUSE + 0.5, ...members.filter(m => m.role === 'back_sill').map(m => m.at[0] + m.size[0])], side: 'above', group: false},
            {axis: 'z', at: [0, 3, 94.25, 111.5, 150, 153], side: 'left', group: false}]},
          {view: 'side', roles: role(['right']), title: '4. RIGHT WALL, FROM THE RIGHT. FRONT AT THE LEFT. FIGURES ARE FROM THE FRONT OF THE GARAGE', page: 4, dims: [
            {axis: 'y', at: [...lefts('right_stud', 1), p.depth - WALL], side: 'below', group: false}, {axis: 'y', at: [WALL, ...members.filter(m => m.role === 'right_sill').map(m => m.at[1] + m.size[1])], side: 'above', group: false},
            {axis: 'z', at: [0, 3, 96.5, 99.5], side: 'left', group: false}]},
          {view: 'side', roles: role(['left']), title: '5. LEFT WALL IN FRONT OF THE HOUSE, FROM THE GARAGE. FRONT AT THE LEFT', page: 5, dims: [
            {axis: 'y', at: [...lefts('left_stud', 1), p.stub], side: 'below', group: false}, {axis: 'z', at: [0, 3, 94.25, 111.5, 150, 153], side: 'left', group: false}]},
        ],
        joints,
        steps: [
          {text: 'Fit three straps to three studs on the wall above the garage door.', quote: 'q-f5565124'},
          {text: 'Put the top plate on top of the wall modules.', quote: 'q-3babb4bc'},
        ],
        notes: [
          'This sheet shows the walls. The slab anchors, the terrace railing on the right wall and the garage roof deck are not on it.',
        ],
        questions,
      };
    },
  },
  'ICHL-024': {
    name: 'Second Floor Platform', materials: [LISTED.hangers, LISTED.joistNails, LISTED.scrail], sheet: 'build', house: {objects: '2st - floor - (frame|subfloor)', origin: [0, 0, 110.625]},
    get parameters() {
      const f = MODULES['ICHL-240'].parameters, deck = MODULES['ICHL-267'].parameters;
      return {...f, stagger: deck.stagger};
    },
    build(p) {
      const frame = MODULES['ICHL-240'].build(p), {stagger, length, width, stair_left, stair_long, stair_wide, stair_back} = p;
      // The subfloor is cut back 3/4" from the stair joists' faces, so its hole starts before and ends at the framed opening.
      const deck = MODULES['ICHL-267'].build({length, width, stagger, stair_left: stair_left - 0.75, stair_long: stair_long + 0.75, stair_wide, stair_back});
      const sheets = deck.members.map(m => ({...m, at: [m.at[0], m.at[1], m.at[2] + 11.25]}));
      return {
        members: [...frame.members, ...sheets],
        views: [
          ...frame.views.map((v, i) => ({...v, roles: ['joist', 'header', 'rim'], page: i + 1})),
          ...deck.views.map((v, i) => ({...v, roles: ['sheet'], page: i + 3, title: `SUBFLOOR. ${v.title}`})),
        ],
        joints: [...frame.joints, ...deck.joints, ...['joist', 'header', 'rim'].map(role => ({between: [role, 'sheet'], fastener: '2-1/4″ scrails for the subfloor', spacing: '6″ along sheet edges, 12″ elsewhere', quote: 'q-1f09e9e2', also: 'q-e44f4c50'}))],
        steps: [...frame.steps, ...deck.steps],
        questions: [
          ...frame.questions,
          ...deck.questions,
        ],
      };
    },
  },
  'ICHL-237': {
    name: 'Utility Wall', sheet: 'build', house: {objects: '1st - int wall - (bathroom|kitchen) ', origin: [5.5, 117, 0]},
    parameters: {
      length: {label: 'Wall length', value: 110.25, min: 104, max: 120, source: {model: '1st - int wall - kitchen'}},
      height: {label: 'Wall module height', value: 109.125, min: 96, max: 120, source: {model: '1st - int wall - kitchen'}},
      gap: {label: 'Space between the two walls', value: 5, min: 3.5, max: 6, source: {quote: 'q-399bc26f'}},
      block_at: {label: 'Blocking, above the bottom of the wall', value: 10, min: 8, max: 24, source: {model: '1st - int wall - kitchen'}},
    },
    build({length, height, gap, block_at}) {
      const members = [], walls = [['kitchen', 0], ['bath', THICK + gap]];
      for (const [wall, y] of walls) {
        const add = (kind, name, x, z, long, tall) => members.push({...box(`${wall}-${kind}-${members.length + 1}`, `${wall}_${kind}`, name, '2x4', [x, y, z], [long, THICK, tall]), roleName: `${wall} wall ${kind === 'block' ? 'blocking' : kind}`});
        for (const [from, wide] of pieces(length, MODULE)) {
          const studs = [0];
          for (let c = 16; c - 1.75 < wide - 7; c += 16) studs.push(c - 1.75);
          studs.push(wide - 3.5);
          add('plate', 'Bottom plate', from, 0, wide, 3.5);
          add('plate', 'Top plate', from, height - 3.5, wide, 3.5);
          for (const x of studs) add('stud', 'Stud', from + x, 3.5, 3.5, height - 7);
          studs.slice(1).forEach((x, i) => { const a = studs[i] + 3.5; if (x - a > 4) add('block', 'Blocking', from + a, block_at, x - a, 3.5); });
        }
      }
      const studs = members.filter(m => m.role === 'kitchen_stud').map(m => m.at[0]);
      return {
        members,
        views: [
          {view: 'top', title: 'PLAN. KITCHEN WALL AT THE BOTTOM, BATHROOM WALL AT THE TOP', dims: [
            {axis: 'x', at: [0, ...pieces(length, MODULE).map(([a, b]) => a + b)], side: 'below', group: false}, {axis: 'y', at: [0, THICK, THICK + gap, 2 * THICK + gap], side: 'left', group: false}]},
          {view: 'front', roles: ['kitchen_plate', 'kitchen_stud', 'kitchen_block'], title: 'KITCHEN WALL. THE BATHROOM WALL IS THE SAME. FIGURES ARE TO STUD LEFT EDGES', page: 2, dims: [
            {axis: 'x', at: [...studs, length], side: 'below', group: false}, {axis: 'z', at: [0, 3.5, block_at, block_at + 3.5, height - 3.5, height], side: 'left', group: false}]},
        ],
        ...(() => cover(members, [
          {when: (a, b) => a.endsWith('block') || b.endsWith('block'), ...ASK.nails},
          {when: (a, b) => a === b, ...ASK.nails},
          {when: () => true, ...ASK.nails},
        ], [
          {ask: 'Where do the 5″ blocks between the two utility walls go, how many are there, and what fastens them?', why: 'The build notes call for them to stiffen the wall, and the drawing has none.'},
        ]))(),
        steps: [
          {text: 'Ramset the 5″ wide, 6′ long utility wall sill plate inside the wall next to the corridor.', quote: 'q-6f07d2c3'},
          {text: 'Complete one side of the utility wall on floor 1.', quote: 'q-5690013e'},
          {text: 'Install the walls by nailing into the bottom plate, the top plate and each other.', quote: 'q-4015b926'},
          {text: 'Use 5″ blocking between the two walls to make the utility wall stiff.', quote: 'q-399bc26f'},
        ],
        notes: ['The studs and plates are 2x4s with the 3-1/2″ face along the wall, so each side is 1-1/2″ deep.'],
      };
    },
  },
  'ICHL-272': {
    name: 'Exterior Sheathing / OSB Band', sheet: 'layout',
    house: {objects: SHEATHING, origin: [-0.5, -43, 0]},
    parameters: {
      length: {label: 'House length', value: 528, min: 480, max: 576, source: {model: SHEATHING}},
      width: {label: 'House width', value: 192, min: 144, max: 192, source: {model: SHEATHING}},
      window_wide: {label: 'Front window opening width', value: 36, min: 30, max: 40, source: {model: '1st - wall - front'}},
      window_sill: {label: 'Window opening, above the sheet bottom (second story 1-1/2″)', value: 43.5, min: 1.5, max: 43.5, source: {model: '1st - wall - front'}},
      window_head: {label: 'Top of window opening (second story 61-1/2″)', value: 85.5, min: 61.5, max: 85.5, source: {model: '1st - wall - front'}},
      front_door: {label: 'Front door in the middle (second story 0: two windows)', value: 1, min: 0, max: 1, source: {model: SHEATHING}},
      door_wide: {label: 'Front door opening width', value: 72.25, min: 60, max: 80, source: {model: SHEATHING}},
      door_tall: {label: 'Front door opening height', value: 80, min: 76, max: 84, source: {model: SHEATHING}},
      side_wide: {label: 'Right wall opening width', value: 38.25, min: 36, max: 40, source: {model: SHEATHING}},
      side_tall: {label: 'Right wall opening height (second story 59-1/2″)', value: 82, min: 59.5, max: 82, source: {model: SHEATHING}},
      stub: {label: 'Right wall past the front of the house, at the garage (second story 0)', value: 42.5, min: 0, max: 42.5, source: {model: SHEATHING}},
    },
    build({length, width, window_wide, window_sill, window_head, front_door, door_wide, door_tall, side_wide, side_tall, stub}) {
      const high = 96, members = [], windows = [], name = {front: 'front wall sheet', back: 'back wall sheet', left: 'left wall sheet', right: 'right wall sheet'};
      const plain = (wall, at, size) => members.push({...box(`${wall}-${members.length + 1}`, wall, 'Wall sheet', '1/2 OSB', at, size), roleName: name[wall]});
      const cut = (wall, along, from, a, b, hole) => members.push({id: `${wall}-${members.length + 1}`, role: wall, roleName: name[wall], name: 'Wall sheet with opening', stock: '1/2 OSB', along, from, thickness: SKIN, outline: sheetOutline(a, b, high, hole), holes: hole[2] > 0 ? [[[hole[0], hole[2]], [hole[1], hole[2]], [hole[1], hole[3]], [hole[0], hole[3]]]] : []});
      const windowed = [48, 96, 384, 432, ...(front_door ? [] : [216, 264])];
      const lefts = [0, 48, 96, 144, 168, ...(front_door ? [216] : [216, 264]), 312, 360, ...pieces(length - 384, 48).map(([a]) => 384 + a)];
      lefts.forEach((a, i) => {
        const long = (lefts[i + 1] ?? length) - a, x = SKIN + a;
        if (front_door && a === 216) { const from = x + (long - door_wide) / 2; windows.push({from: [from, 0], to: [from + door_wide, door_tall]}); return cut('front', 'y', stub, x, x + long, [from, from + door_wide, 0, door_tall]); }
        if (!windowed.includes(a)) return plain('front', [x, stub, 0], [long, SKIN, high]);
        const from = x + (long - window_wide) / 2;
        windows.push({from: [from, window_sill], to: [from + window_wide, window_head]});
        cut('front', 'y', stub, x, x + long, [from, from + window_wide, window_sill, window_head]);
      });
      for (const [a, long] of pieces(length, 48)) plain('back', [SKIN + a, stub + SKIN + width, 0], [long, SKIN, high]);
      for (const [a, long] of pieces(width, 48)) plain('left', [0, stub + SKIN + a, 0], [SKIN, long, high]);
      const x = SKIN + length, doorAt = stub + SKIN + 100.5;
      if (stub > 0) { plain('right', [x, SKIN, 0], [SKIN, stub, high]); plain('right', [x, SKIN, high], [SKIN, stub, 8.5]); }
      for (const [a, long] of pieces(width, 48)) {
        const y = stub + SKIN + a;
        if (a === 96) cut('right', 'x', x, y, y + long, [doorAt, doorAt + side_wide, 0, side_tall]);
        else plain('right', [x, y, 0], [SKIN, long, high]);
      }
      const marks = (start, run) => [start, ...pieces(run, 48).map(([a, b]) => start + a + b)];
      const {questions} = cover(members, [{when: () => true, ...ASK.osb}]);
      return {
        members,
        views: [
          {view: 'front', roles: ['front'], title: '1. FRONT WALL, FROM OUTSIDE. DASHED LINES ARE OPENINGS', page: 1, openings: windows, dims: [
            {axis: 'x', at: [...lefts.map(a => a + SKIN), length + SKIN], side: 'below', group: false}, {axis: 'x', at: [SKIN, ...windows.flatMap(o => [o.from[0], o.to[0]]), length + SKIN], side: 'above', group: false}, {axis: 'z', at: front_door ? [0, window_sill, door_tall, window_head, high] : [0, window_sill, window_head, high], side: 'left', group: false}]},
          {view: 'back', roles: ['back'], title: '2. BACK WALL, DRAWN AS SEEN THROUGH THE HOUSE FROM THE FRONT', page: 2, dims: [{axis: 'x', at: marks(SKIN, length), side: 'below'}, {axis: 'z', at: [0, high], side: 'left'}]},
          {view: 'side', roles: ['right'], title: '3. RIGHT WALL, FROM OUTSIDE. FRONT AT THE LEFT', page: 3, openings: [{from: [doorAt, 0], to: [doorAt + side_wide, side_tall]}], dims: [
            {axis: 'y', at: [...(stub ? [SKIN] : []), ...marks(stub + SKIN, width)], side: 'below', group: false}, {axis: 'y', at: [stub + SKIN, doorAt, doorAt + side_wide], side: 'above', group: false}, {axis: 'z', at: [0, side_tall, high, ...(stub ? [104.5] : [])], side: 'left', group: false}]},
          {view: 'side', roles: ['left'], title: '4. LEFT WALL, DRAWN AS SEEN THROUGH THE HOUSE FROM THE RIGHT. FRONT AT THE LEFT', page: 4, dims: [{axis: 'y', at: marks(stub + SKIN, width), side: 'below'}, {axis: 'z', at: [0, high], side: 'left'}]},
        ],
        joints: [],
        steps: [],
        notes: [
          'These are the first story sheets. The band between the two stories is on the Mid Band sheet.',
        ],
        questions,
      };
    },
  },
};

export const HELD = {
  'ICHL-018': {name: 'Terrace Framing', questions: [
    {ask: 'On the terrace railing, the 19′ flat 2x4 at the bottom is drawn running through all five posts: is it cut into pieces between the posts, or is something else done?', why: 'It cannot be built as drawn.'},
    {ask: 'What fastens the terrace railing 2x4 rails, sheathing uprights and 2x8 top plate to the posts and to each other, and how is each end fixed to the garage walls?', why: 'The railing stops people falling off the garage roof.'},
  ]},
  'ICHL-017': {name: 'Roof Framing', questions: [{ask: 'Is Roof Framing the same job as Roof Joists (the 2x12 roof frame), or does it also include the roof tapers, hurricane ties and sheathing?', why: 'Both are listed for the same roof frame.'}]},
  'ICHL-291': {name: 'Floating Deck', questions: [{ask: 'Is Floating Deck the same job as Deck, the front door deck, or a second deck? If second, where is it and how big?', why: 'Only one deck is drawn for the house.'}]},
};
