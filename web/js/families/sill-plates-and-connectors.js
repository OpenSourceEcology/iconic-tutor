// Sill plates, top plates, mid band, rim joist, garage ledger, door sill support and blocking. See docs/assembly-format.md.
import {showLength} from '../part-sheet.js';
export const KEY = 'sill-plates-and-connectors';
const inches = v => showLength(v, 'in');
const T = 1.5; // actual thickness of 2x lumber
const WALL = 5.5; // width of a 2x6 wall and its plates
const MODULE = 48, DOOR_MODULE = 96; // wall module widths

const param = (label, value, min, max, model) => ({label, value, min, max, source: {model}});

// [from, to] spans between break points that fall inside the run.
function spans(from, to, breaks) {
  const at = [from, ...breaks.filter(b => b > from + 0.01 && b < to - 0.01), to];
  return at.slice(1).map((b, i) => [at[i], b]);
}
// The same spans with an opening cut out.
const without = (list, a, b) => list.flatMap(([from, to]) => [[from, Math.min(to, a)], [Math.max(from, b), to]].filter(([f, t]) => t - f > 0.01));
// Lengths of stock laid end to end from the start of a run.
function stockRun(from, to, stock) {
  const out = [];
  for (let at = from; at < to - 0.01; at += stock) out.push([at, Math.min(at + stock, to)]);
  return out;
}
// Joints of a long wall: full boards in the middle, equal shorter ends.
function longJoints(length, board) {
  const n = Math.max(0, Math.ceil((length - 2 * board) / board)), end = (length - n * board) / 2;
  return Array.from({length: n + 1}, (_, i) => end + i * board);
}
const ends = list => [...new Set(list.flat())];

// The four runs of a plate round the house. Side walls run the full width; front and back fit between them.
function perimeter({length, width, board, side_joint}) {
  const long = spans(WALL, length - WALL, longJoints(length, board)), side = spans(0, width, [side_joint]);
  return {front: long, back: long, left: side, right: side};
}
function plateMembers(walls, {length, width}, name, role = () => 'plate') {
  const place = {front: ([a, b]) => [[a, 0, 0], [b - a, WALL, T]], back: ([a, b]) => [[a, width - WALL, 0], [b - a, WALL, T]],
    left: ([a, b]) => [[0, a, 0], [WALL, b - a, T]], right: ([a, b]) => [[length - WALL, a, 0], [WALL, b - a, T]]};
  return Object.entries(walls).flatMap(([wall, list]) => list.map((s, i) => {
    const [at, size] = place[wall](s);
    return {id: `${wall}-${i + 1}`, role: role(wall), roleName: 'sill plate', name, stock: '2x6', at, size};
  }));
}
const planDims = (walls, length, width) => [
  {axis: 'x', at: [0, ...ends(walls.front), length], side: 'below'}, {axis: 'x', at: [0, length], side: 'below'},
  {axis: 'x', at: [0, ...ends(walls.back), length], side: 'above'},
  {axis: 'y', at: ends(walls.left), side: 'left'}, {axis: 'y', at: [...new Set([0, ...ends(walls.right), width])], side: 'right'}];

const SILL = '2x6 - sill plate';
const sillParameters = {
  length: param('House length', 528, 480, 576, SILL), width: param('House width', 192, 168, 192, SILL),
  board: param('Longest front and back board', 144, 120, 192, SILL), side_joint: param('Side wall joint, from the front', 120, 108, 132, SILL),
  front_door: param('Front door opening', 72.25, 60, 76, SILL), side_door_at: param('Side door, from the front', 100.5, 96, 114, SILL),
  side_door: param('Side door opening', 38.25, 36, 42, SILL),
};
// The sill plate: the four runs with the two door openings left out.
function sill(p) {
  const walls = perimeter(p), middle = p.length / 2;
  walls.front = without(walls.front, middle - p.front_door / 2, middle + p.front_door / 2);
  walls.right = without(walls.right, p.side_door_at, p.side_door_at + p.side_door);
  return walls;
}
// Where the wall modules meet. Front: modules from each corner to the front door, the odd width second from the door.
function moduleMarks(length, width) {
  const half = (length - DOOR_MODULE) / 2, full = Math.floor(half / MODULE), rest = half - full * MODULE;
  const widths = Array(full).fill(MODULE);
  if (rest > 0.01) widths.splice(Math.max(0, full - 1), 0, rest);
  const run = list => list.reduce((at, w) => [...at, at.at(-1) + w], [0]);
  const left = run(widths), front = [...left, ...left.map(x => length - x).reverse()];
  const every = end => [...spans(0, end, Array.from({length: Math.ceil(end / MODULE)}, (_, i) => i * MODULE)).map(s => s[0]), end];
  return {front, back: every(length), side: every(width), beside: widths.length};
}

const RIM_OBJECTS = '2st - floor - frame|joist cavity blocking - 1st front wall';
const TOP = '1st - top plate', BAND = 'middle - exterior sheathing', INT = 'int bottom plate', GARAGE = 'garage - 20x20 - front offset - roof/floor';

export const MODULES = {
  'ICHL-241': {
    name: 'Sill Plate', sheet: 'layout', house: {objects: SILL, origin: [0, 0, 0]},
    parameters: sillParameters,
    build(p) {
      const walls = sill(p);
      return {
        members: plateMembers(walls, p, 'Sill plate'),
        views: [{view: 'top', title: 'SILL PLATE PLAN. FRONT AT THE BOTTOM', dims: planDims(walls, p.length, p.width)}],
        joints: [{between: ['plate', 'plate'], fastener: 'nails', count: '12', spacing: 'at each sill plate joint', quote: 'q-fbbf4446'}],
        steps: [
          {text: 'Use pressure-treated lumber.', quote: 'q-4e1a70db'},
          {text: 'Set the sill plate on the marked lines. Leave the two door openings clear.', quote: 'q-82eba171'},
          {text: 'Ramset the sill plate to the slab.', quote: 'q-de509148'},
        ],
        questions: [
          {ask: 'Which Ramset nail and load hold the sill plate to the slab, how far apart, and how far from each board end and door opening?', why: 'This holds the house to the slab.'},
          {between: ['plate', 'plate'], ask: 'Which nail is used for the 12 at each sill plate joint?', why: 'The count is set but not the nail.'},
        ],
      };
    },
  },

  'ICHL-250': {
    name: 'Sill Plate Layout', sheet: 'layout', house: {objects: SILL, origin: [0, 0, 0]},
    parameters: sillParameters,
    build(p) {
      const marks = moduleMarks(p.length, p.width), n = marks.beside, back = marks.back.length - 1, side = marks.side.length - 1;
      return {
        members: plateMembers(sill(p), p, 'Sill plate'),
        views: [{view: 'top', title: 'MODULE MARKS ON THE SILL PLATE. FRONT AT THE BOTTOM', dims: [
          {axis: 'x', at: marks.front, side: 'below'}, {axis: 'x', at: [0, p.length], side: 'below'}, {axis: 'x', at: marks.back, side: 'above'},
          {axis: 'y', at: marks.side, side: 'left'}, {axis: 'y', at: marks.side, side: 'right'}]}],
        joints: [{between: ['plate', 'plate'], fastener: 'nails', count: '12', spacing: 'at each sill plate joint', quote: 'q-fbbf4446'}],
        steps: [
          {text: 'Measure and mark the slab. Correct it for square and flat, then mark exactly.', quote: 'q-39f474b0'},
          {text: 'Mark each wall module\'s position and number on the sill plate.', quote: 'q-0f73f808'},
        ],
        notes: [
          `Front wall, left to right: modules 1 to ${n}, the front door module (${DOOR_MODULE}″ wide), then ${n + 3} to ${2 * n + 2}.`,
          `Back wall: modules 1 to ${back}, numbered from the RIGHT end to the left.`,
          `Left and right walls: modules 1 to ${side}, numbered from the front. The garage door is in module 3 of the right wall.`,
          'Front and back modules run to the corners. Side modules fit between them.',
        ],
        questions: [{ask: 'Does the outside edge of the sill plate line up with the edge of the concrete, or with the outside face of the 2″ foundation insulation?', why: 'Every mark is measured from that line.'}],
      };
    },
  },

  'ICHL-262': {
    name: 'Top Plate', sheet: 'layout', house: {objects: TOP, origin: [0, 0, 109.125]},
    parameters: {
      length: param('House length', 528, 480, 576, TOP), width: param('House width', 192, 168, 192, TOP),
      board: param('Longest front and back board', 144, 120, 192, TOP), side_joint: param('Side wall joint, from the front', 72, 60, 84, TOP),
    },
    build(p) {
      const walls = perimeter(p);
      return {
        members: plateMembers(walls, p, 'Top plate', wall => wall === 'left' || wall === 'right' ? 'side' : 'plate').map(m => ({...m, roleName: m.role === 'side' ? 'side wall plate' : 'front or back plate'})),
        views: [{view: 'top', title: 'TOP PLATE PLAN. FRONT AT THE BOTTOM. SAME ON BOTH FLOORS', dims: planDims(walls, p.length, p.width)}],
        joints: [
          {between: ['plate', 'plate'], fastener: 'screws, 3″ or longer, down into the walls', count: '12', spacing: '6 each side of the joint', quote: 'q-27875fd0'},
          {between: ['side', 'side'], fastener: 'screws, 3″ or longer, down into the walls', count: '12', spacing: '6 each side of the joint', quote: 'q-27875fd0'},
          {between: ['plate', 'side'], fastener: 'screws, 3″ or longer, down into the walls', count: '3', spacing: 'at each corner', quote: 'q-b8f050d1'},
        ],
        steps: [
          {text: 'Put the top plate on top of the wall modules.', quote: 'q-3babb4bc'},
          {text: 'Keep each top plate joint at least 24″ from any joint in the plate under it.', quote: 'q-d3ec06f8'},
          {text: 'Screw it down every 12″ with screws 3″ or longer, alternating the angle. Use 12 at each joint and 3 at each corner.', quote: 'q-b8f050d1'},
        ],
        notes: ['Cut and fasten the second floor top plate the same way.'],
        questions: [{ask: 'Which screw, 3″ or longer, holds the top plate: what type and diameter?', why: 'This ties the tops of the walls together.'}],
      };
    },
  },

  'ICHL-261': {
    name: 'Mid Band', sheet: 'layout', house: {objects: BAND, origin: [-0.5, -0.5, 96.5]},
    parameters: {
      length: param('House length', 528, 480, 576, BAND), width: param('House width', 192, 168, 192, BAND),
      height: param('Band height', 48, 36, 48, BAND), sheet: param('Sheet length', 96, 48, 96, BAND),
      door_at: param('Right wall door, from the front', 100.5, 97, 114, BAND), door: param('Right wall door width', 38.25, 36, 42, BAND),
      door_bottom: param('Door bottom, above the band bottom', 26.125, 20, 30, BAND),
    },
    build({length, width, height, sheet, door_at, door, door_bottom}) {
      const skin = 0.5, long = stockRun(0, length, sheet), side = stockRun(0, width, sheet);
      const piece = (id, role, at, size) => ({id, role, name: 'Band sheathing', stock: '1/2 OSB', at, size});
      // A side sheet, cut away where the door passes through it.
      const right = ([a, b], i) => {
        const lo = Math.max(a, door_at), hi = Math.min(b, door_at + door);
        if (hi - lo <= 0.01) return piece(`right-${i + 1}`, 'right', [length + skin, skin + a, 0], [skin, b - a, height]);
        const notch = [...(hi < b - 0.01 ? [[b, height], [hi, height], [hi, door_bottom]] : [[b, door_bottom]]), [lo, door_bottom], ...(lo > a + 0.01 ? [[lo, height], [a, height]] : [])];
        return {id: `right-${i + 1}`, role: 'right', name: 'Band sheathing, door notch', stock: '1/2 OSB', along: 'x', from: length + skin, thickness: skin,
          outline: [[a, 0], [b, 0], ...notch].map(([y, z]) => [y + skin, z])};
      };
      const sheets = list => [0, ...ends(list).slice(1)];
      return {
        members: [
          ...long.map(([a, b], i) => piece(`front-${i + 1}`, 'long', [skin + a, 0, 0], [b - a, skin, height])),
          ...long.map(([a, b], i) => piece(`back-${i + 1}`, 'long', [skin + a, width + skin, 0], [b - a, skin, height])),
          ...side.map(([a, b], i) => piece(`left-${i + 1}`, 'left', [0, skin + a, 0], [skin, b - a, height])),
          ...side.map(right),
        ].map(m => ({...m, roleName: {long: 'front or back sheet', left: 'left wall sheet', right: 'right wall sheet'}[m.role]})),
        views: [
          {view: 'front', roles: ['long'], title: 'FRONT AND BACK WALLS ARE THE SAME. CUT EACH SHEET TWICE', dims: [
            {axis: 'x', at: sheets(long).map(x => x + skin), side: 'below'}, {axis: 'z', at: [0, height], side: 'left'}]},
          {view: 'side', roles: ['left'], title: 'LEFT WALL. FRONT CORNER IS AT THE LEFT OF THIS VIEW', zoom: 1, dims: [
            {axis: 'y', at: sheets(side).map(y => y + skin), side: 'below'}, {axis: 'z', at: [0, height], side: 'left'}]},
          {view: 'side', roles: ['right'], title: 'RIGHT WALL. FRONT CORNER IS AT THE LEFT OF THIS VIEW', dims: [
            {axis: 'y', at: [...new Set([0, ...ends(side).slice(1), door_at, door_at + door])].map(y => y + skin), side: 'below'}, {axis: 'z', at: [0, door_bottom, height], side: 'right'}]},
        ],
        steps: [
          {text: 'Put up the mid band, leaving 6′ off so the wall modules can be lifted into place.', quote: 'q-5e280497'},
        ],
        notes: ['The bottom edge of the band is 96-1/2″ above the slab all round.'],
        questions: [
          {between: ['long', 'long'], ask: 'On the rim joist, is the mid band nailed once every 6″ at sheet edges and 12″ elsewhere, or in a double row every 6″, and with which nail?', why: 'The band ties the two floors together.'},
          {between: ['left', 'left'], ask: 'Where two end wall sheets meet, what is behind the joint to nail into?', why: 'Both sheet edges need nails.'},
          {between: ['right', 'right'], ask: 'Which nails and spacing go round the door notch on the right wall?', why: 'The sheet is weakest there.'},
          {ask: 'Which 6′ of the band stays off until the wall modules are up?', why: 'It decides which sheet to hold back.'},
        ],
      };
    },
  },

  'ICHL-252': {
    name: 'Sill Plate Anchoring - Ramset', sheet: 'layout', house: {objects: INT, origin: [5.5, 103.5, 0]},
    parameters: {
      stock: param('Longest plate', 104.625, 96, 120, INT), bath: param('Kitchen and bath walls, length', 110.25, 100, 120, INT),
      chase: param('Gap between the kitchen and bath walls', 5, 3.5, 6, INT), stair: param('Stair wall length', 147, 120, 168, INT),
      door_at: param('Bath door, from the front end', 45.75, 40, 46, INT), door: param('Bath door opening', 34.125, 30, 34.125, INT),
    },
    build({stock, bath, chase, stair, door_at, door}) {
      const wide = 3.5, kitchen = 8.75, back = kitchen + wide + chase, stairAt = 185.75, end = 82;
      const plate = (id, at, size) => ({id, role: 'plate', name: 'Bottom plate', stock: '2x4', at, size});
      const along = (id, x, y, length) => stockRun(0, length, stock).map(([a, b], i) => plate(`${id}-${i + 1}`, [x + a, y, 0], [b - a, wide, T]));
      const stairs = stockRun(0, stair, stock);
      return {
        members: [
          ...along('kitchen', 0, kitchen, bath), ...along('bath', 0, back, bath),
          plate('end-1', [bath, 0, 0], [wide, door_at, T]), plate('end-2', [bath, door_at + door, 0], [wide, end - door_at - door, T]),
          ...along('stair', stairAt, 37, stair),
        ],
        views: [{view: 'top', title: 'INTERIOR BOTTOM PLATES. FRONT AT THE BOTTOM', dims: [
          {axis: 'x', at: [...new Set([0, ...stockRun(0, bath, stock).map(s => s[1]), bath + wide, stairAt, ...stairs.map(s => stairAt + s[1])])], side: 'below', group: false},
          {axis: 'y', at: [0, kitchen, kitchen + wide, back, back + wide, end], side: 'left', group: false},
          {axis: 'y', at: [0, door_at, door_at + door, end], side: 'right', group: false},
          {axis: 'y', at: [0, 37, 37 + wide], side: 'right', group: false},
        ]}],
        steps: [
          {text: 'Ramset every interior wall plate to the concrete.', quote: 'q-28635221'},
          {text: 'Ramset on the first floor. On the second floor, screw into the joists instead.', quote: 'q-f48efa53'},
        ],
        notes: [
          'Left ends of the kitchen and bath plates sit against the inside face of the left wall sill plate, 5-1/2″ from its outside edge.',
          'The front end of the bathroom end wall is 103-1/2″ from the outside edge of the front sill plate.',
          'The near face of the stair wall plate is 37″ behind that point. Its left end is 185-3/4″ from the left ends of the other two.',
        ],
        questions: [{between: ['plate', 'plate'], ask: 'Which Ramset nail and load go in the interior plates, how far apart, and how far from each plate end and door opening?', why: 'The walls stand on these plates, and pipes and wires may be in the slab.'}],
      };
    },
  },

  'ICHL-263': {
    name: 'Rim Joist', sheet: 'build',
    house: {objects: RIM_OBJECTS, origin: [0, 0, 110.625], only: s => s.at[1] < 6 && s.size[1] <= 4},
    parameters: {
      length: param('Wall length', 528, 192, 576, RIM_OBJECTS), spacing: param('Joist spacing, on center', 24, 16, 24, RIM_OBJECTS),
      end: param('End blocks, from each end of the rim', 5.5, 3.5, 7, RIM_OBJECTS), board: param('Longest rim board', 192, 144, 240, RIM_OBJECTS),
    },
    build({length, spacing, end, board}) {
      const deep = 11.25, tall = 9.25, block = 4, rims = stockRun(0, length, board);
      const joists = [];
      for (let c = spacing; c <= length - end - 7.25; c += spacing) joists.push(c);
      // The block faces each side of every joist slot, and one at each end of the wall.
      const lefts = [end, ...joists.map(c => c + T / 2)], rights = [...joists.map(c => c - T / 2 - T), length - end - T];
      const slot = [...lefts, ...rights].sort((a, b) => a - b);
      const mids = lefts.map((a, i) => (a + T + rights[i]) / 2 - 1.75);
      return {
        members: [
          ...rims.map(([a, b], i) => ({id: `rim-${i + 1}`, role: 'rim', name: 'Rim joist', stock: '2x12', at: [a, 0, 0], size: [b - a, T, deep]})),
          ...slot.map((x, i) => ({id: `slot-${i + 1}`, role: 'slot', name: 'Slot block', stock: '2x10', at: [x, T, deep - tall], size: [T, block, tall]})),
          ...mids.map((x, i) => ({id: `mid-${i + 1}`, role: 'mid', roleName: 'mid block', name: 'Mid block', stock: '2x4', at: [x, T, deep - T], size: [3.5, block, T]})),
        ],
        views: [
          {view: 'top', title: 'PLAN. FRONT WALL RIM, INSIDE OF HOUSE AT THE TOP. FIGURES ALONG THE BOTTOM ARE JOIST CENTERS', dims: [
            {axis: 'x', at: [0, ...joists, length], side: 'below'}, {axis: 'x', at: [...rims.map(r => r[0]), length], side: 'below'},
            {axis: 'x', at: [0, slot[0], mids[0], slot[1], slot[2], mids[1], slot[3]], side: 'above', group: false},
            {axis: 'x', at: [0, mids.at(-1), slot.at(-1), length], side: 'above', group: false}, {axis: 'y', at: [0, T, T + block], side: 'left', group: false}]},
          {view: 'back', title: 'INSIDE FACE, DRAWN AS SEEN THROUGH THE WALL FROM OUTSIDE', dims: [{axis: 'z', at: [0, deep - tall, deep - T, deep], side: 'left', group: false}]},
        ],
        joints: [],
        steps: [
          {text: `Mark every joist center on the rim, ${inches(spacing)} apart.`, quote: 'q-b818cd5d'},
          {text: 'Mark each slot 3/4″ to each side of the center.', quote: 'q-16ddf64f'},
          {text: 'Attach the slot blocks to the rim joist, one each side of every slot.', quote: 'q-ed4389b9'},
          {text: 'Attach a 2x4 block midway between slots.', quote: 'q-56a34c28'},
        ],
        notes: [
          'Slot blocks: 4″ of board along the joist direction, 9-1/4″ tall, 1-1/2″ thick. Tops flush with the top of the rim.',
          'Mid blocks: 2x4 laid flat, 4″ long, top flush with the top of the rim.',
          `The first and last slot blocks start ${inches(end)} in from the two ends of the rim.`,
          'Figures above the plan are running spaces to the left edge of each block, for the first two bays and the last one.',
        ],
        questions: [
          {between: ['rim', 'slot'], ask: 'Which nails hold each slot block to the rim joist, and how many?', why: 'The blocks locate the joists.'},
          {between: ['rim', 'mid'], ask: 'Which nails hold each mid block to the rim joist, and how many?', why: 'The ceiling edge is fixed to these.'},
          {between: ['rim', 'rim'], ask: 'What joins two rim joist boards where they meet end to end?', why: 'The rim is longer than one board.'},
          {ask: 'Are the slot blocks cut from 2x12 (11-1/4″ tall) or are they 9-1/4″ tall?', why: 'The written instruction says 2x12; the drawing is 9-1/4″.'},
        ],
      };
    },
  },

  'ICHL-277': {
    name: 'Garage Roof Ledger', sheet: 'layout',
    house: {objects: GARAGE, origin: [528.5, -42.5, 104.5], only: s => !s.fill && s.at[0] < 600},
    parameters: {length: param('Ledger length', 229, 192, 240, GARAGE)},
    build({length}) {
      const joists = [0];
      for (let y = 4.25; y < length - 3; y += 16) joists.push(y);
      joists.push(length - T);
      return {
        members: [{id: 'ledger', role: 'ledger', name: 'Garage roof ledger', stock: '2x12', at: [0, 0, 0], size: [T, length, 11.25]}],
        views: [{view: 'side', title: 'SEEN FROM THE GARAGE. FRONT END AT THE LEFT. FIGURES BELOW ARE TO THE LEFT EDGE OF EACH JOIST', dims: [
          {axis: 'y', at: joists, side: 'below'}, {axis: 'y', at: [0, length], side: 'below'},
          {axis: 'y', at: [0, 42.5, length], side: 'above', group: false}, {axis: 'z', at: [0, 11.25], side: 'left'}]}],
        steps: [{text: 'Hang the garage roof from the ledger on the house wall.', quote: 'q-cbccf2be'}],
        notes: ['The bottom of the ledger is 104-1/2″ above the slab.', 'The front corner of the house is 42-1/2″ from the front end of the ledger.'],
        questions: [
          {ask: 'Which screws or bolts hold the ledger to the house, how many, and into what framing?', why: 'The ledger carries half the garage roof and deck.'},
          {ask: 'Which joist hanger takes each sloped 2x12 garage joist on the ledger, and which nails fill it?', why: 'The hangers carry the deck.'},
          {ask: 'The front 42-1/2″ of the ledger stands past the front of the house. What holds that end?', why: 'There is no house wall behind it.'},
        ],
      };
    },
  },

  'ICHL-292': {
    name: 'Exterior Door Sill Support', sheet: 'build', house: {objects: '2x6 threshold - front', origin: [226.125, -3, -5.5]},
    parameters: {
      length: param('Support length', 76, 40, 96, '2x6 threshold - front'), plies: param('Boards side by side', 2, 1, 3, '2x6 threshold - front'),
    },
    build({length, plies}) {
      return {
        members: Array.from({length: plies}, (_, i) => ({id: `board-${i + 1}`, role: 'board', name: 'Sill support', stock: '2x6', at: [0, i * T, 0], size: [length, T, 5.5]})),
        views: [
          {view: 'top', title: 'PLAN. HOUSE SIDE AT THE TOP', dims: [{axis: 'x', at: [0, length], side: 'below'}, {axis: 'y', at: Array.from({length: plies + 1}, (_, i) => i * T), side: 'left', group: false}]},
          {view: 'front', title: 'FRONT VIEW. BOARDS STAND ON EDGE', dims: [{axis: 'z', at: [0, 5.5], side: 'left'}]},
        ],
        joints: [],
        steps: [{text: 'Put in the sill support for the front double door.', quote: 'q-8396355b'}],
        notes: ['The boards go just outside the wall line, under the front door, with their top edges level with the top of the slab.', 'Center them on the door opening. They pass it by about 1-7/8″ each side.'],
        questions: [
          {between: ['board', 'board'], ask: 'What fastens the two 2x6 boards to each other and to the foundation, and how many?', why: 'People and the door bear on them.'},
          {ask: 'Must these boards be pressure-treated?', why: 'They sit outside, against concrete and insulation.'},
        ],
      };
    },
  },

  'ICHL-259': {
    name: 'Blocking', sheet: 'layout', house: {objects: '2x6 nailing board - 1st bath - (top|bottom) 002', origin: [96, 186.5, 1.5]},
    parameters: {
      wall: param('Interior wall center, from the module\'s left edge', 21.5, 6, 42, '2x6 nailing board - 1st bath'),
      height: param('Wall module height', 107.625, 96, 120, '2x6 nailing board - 1st bath'),
      row: param('Blocking row, above the module bottom', 9.75, 8, 24, '2x6 nailing board - 1st bath'),
    },
    build({wall, height, row}) {
      const x = wall - WALL / 2, gap = 3.5, top = height - T;
      const nailer = (id, z, long) => ({id, role: 'board', name: 'Nailing board', stock: '2x6', at: [x, 0, z], size: [WALL, T, long]});
      return {
        members: [nailer('bottom', T, row - T), nailer('top', row + gap, top - row - gap)],
        views: [{view: 'front', title: 'BACK WALL MODULE 9, SEEN FROM INSIDE THE BATHROOM', dims: [
          {axis: 'z', at: [0, T, row, row + gap, top], side: 'left', group: false}, {axis: 'x', at: [0, x, wall], side: 'below', group: false}]}],
        steps: [{text: 'Leave the gap between the two boards for the wall blocking row behind the bottom edge of the beadboard.', quote: 'q-20008be2'}],
        notes: [
          `The board is centered where the bathroom end wall meets the back wall: ${inches(wall)} from the left edge of the module.`,
          'Heights are from the bottom of the wall module. Lay the board flat, flush with the inside face of the studs.',
        ],
        questions: [{ask: 'Which nails hold a nailing board in the wall module, and how many at each end?', why: 'The interior wall is fixed to it.'}],
      };
    },
  },
};

export const HELD = {
  'ICHL-246': {name: 'Foundation Anchors', questions: [
    {ask: 'Which mudsill anchor goes in this slab, and how far into the concrete is it set?', why: 'It is placed during the pour and cannot be moved.'},
    {ask: 'How many anchors go round the house, how far apart, and how far from each corner and door opening?', why: 'They hold the house down in wind.'},
    {ask: 'Do the anchors replace the Ramset nails on the sill plate, or go in as well?', why: 'It decides what is set before the pour.'},
  ]},
  'ICHL-251': {name: 'Sill Plate Gasket', questions: [
    {ask: 'Which foam sill gasket is bought, and what width?', why: 'It must cover a 2x6 plate.'},
    {ask: 'Is the gasket fixed to the underside of the sill plate, or glued to the slab first?', why: 'It changes the order of work.'},
    {ask: 'Does the gasket also go under the 2x4 interior wall plates?', why: 'It changes how much to buy.'},
  ]},
  'ICHL-258': {name: 'OSB-to-Sill Fastening', questions: [
    {ask: 'Is the outside OSB nailed to the sill plate with one row every 6″ or a double row every 6″?', why: 'This ties the walls to the sill plate.'},
    {ask: 'Which nail is used, and how far up from the bottom edge of the sheet?', why: 'The sill plate is only 1-1/2″ thick.'},
  ]},
  'ICHL-264': {name: 'Plywood Clips', questions: [
    {ask: 'Which size plywood clip is bought for the 3/4″ OSB floor?', why: 'The clip sets the gap between sheets.'},
    {ask: 'How many clips go on each sheet edge between two joists?', why: 'It sets how many to buy.'},
    {ask: 'Do the roof and deck sheets get clips too?', why: 'It changes where clips are fitted.'},
  ]},
  'ICHL-265': {name: 'Joist Squeak Gasket', questions: [
    {ask: 'Is the squeak gasket the same foam as the sill gasket, stapled along the top of each joist?', why: 'It decides what to buy.'},
    {ask: 'Which floors get it: first floor ceiling joists only, or the roof and garage deck as well?', why: 'It sets the length to buy.'},
  ]},
  'ICHL-266': {name: 'Hurricane Ties', questions: [
    {ask: 'Which hurricane tie joins each floor and roof joist to the top plate, and how many nails fill it?', why: 'It holds the floor and roof down in wind.'},
    {ask: 'Does every joist get a tie at both ends, and on which face of the joist?', why: 'The ties must go on before the joist spaces are closed.'},
  ]},
  'ICHL-295': {name: 'Garage Door Mounting Blocking', questions: [
    {ask: 'Is the blocking only a flat 2x6 frame round the garage door opening, and what size is that opening?', why: 'The door hardware needs a flat solid face.'},
    {ask: 'Does the opener or spring bracket need any other block, and at what height?', why: 'It cannot be added after the wall is closed.'},
  ]},
};
