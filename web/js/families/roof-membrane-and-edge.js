// Roof edge band, garage deck cant strip, EPDM, termination bar and the drip edge and front edge detail. See docs/assembly-format.md.
import {shopLength as inches} from '../assembly-sheet.js';
import {ASK, LISTED} from '../house-questions.js';
export const KEY = 'roof-membrane-and-edge';

const param = (label, value, min, max, model) => ({label, value, min, max, source: {model}});
// Lengths of stock laid end to end from the start of a run.
function stockRun(from, to, stock) {
  const out = [];
  for (let at = from; at < to - 0.01; at += stock) out.push([at, Math.min(at + stock, to)]);
  return out;
}
const marks = (list, from, to) => [...new Set([from, ...list.map(s => s[1]), to])];

const BAND = 'roof - 16x44 - edge trim', CANT = 'cant strip';
const T = 0.75, FACE = 11.25; // band board thickness and width, as modeled
const BLOCK = [3.5, 1.5, 8]; // blocking behind the front band, as modeled
const END = 0.815; // first and last blocking piece, in from the outside face of the side boards

const QUOTE = {roll: 'q-23db553f', pinch: 'q-111e1ec4', stretch: 'q-2f861955', order: 'q-8026e7b7', drip: 'q-60badf0f', dripSides: 'q-ac349adb'};
const EPDM = 'epdm - 16x44', BAR = 'roof - 16x44 - termination bar', EDGE = 'roof - 16x44 - epdm';
const SKIN = 0.062; // EPDM thickness as modeled

// Questions asked on more than one sheet, or held for the drip edge.
const BAR_FIX = {ask: 'Which screws hold the roof termination bar, at what spacing and distance from ends and corners, and does the water stop mastic go behind the bar, under the EPDM?', why: 'It holds the EPDM against wind and water.'};
const BAR_HEIGHT = {ask: 'On which roof edges does the termination bar stay, and how high? The house model has bar and drip edge level on all four sides; the notes put the front lower, say to move the side bars up, and give 5″ below the EPDM.', why: 'A temporary bar leaves holes to seal, and the height sets the drip edge and roof edge band.'};
const DRIP_FIX = {ask: 'Which roof drip edge is bought, and which nails hold it at what spacing? The notes say 1-1/4″ and to correct the CAD; the house model shows 1-1/2″ out by 1-3/4″ tall.', why: 'It decides what to buy.'};
const DRIP_LAP = {ask: 'How far do two roof drip edge lengths lap, and how are the corners made? The house model butts the lengths and runs 3″ corner pieces 1-1/2″ over them.', why: 'Water gets in at laps and corners.'};

// The membrane as OSE models it: a sloped top with a turn-down on each edge. 0, 0, 0 is the bottom front left corner.
function membrane(length, width, front, rise, [dx, dy, dz] = [0, 0, 0]) {
  const back = front + rise, under = y => front + rise * y / width - SKIN;
  const block = (id, role, name, from, thickness, outline) => ({id: `epdm-${id}`, role, roleName: name.toLowerCase(), name, stock: '—', whole: 'epdm', along: 'x', from: from + dx, thickness, outline: outline.map(([y, z]) => [y + dy, z + dz])});
  const inner = [SKIN, length - 2 * SKIN], side = [[0, 0], [width, 0], [width, back], [0, front]];
  return [
    block('top', 'top', 'Roof top', ...inner, [[0, front], [SKIN, under(SKIN)], [width - SKIN, under(width - SKIN)], [width, back]]),
    block('front', 'front', 'Front turn-down', ...inner, [[0, 0], [SKIN, 0], [SKIN, under(SKIN)], [0, front]]),
    block('back', 'back', 'Back turn-down', ...inner, [[width - SKIN, 0], [width, 0], [width, back], [width - SKIN, under(width - SKIN)]]),
    block('left', 'left', 'End turn-down', 0, SKIN, side),
    block('right', 'right', 'End turn-down', length - SKIN, SKIN, side),
  ];
}
// Termination bar cross-section: [out from the wall face, up from the bottom of the bar].
const BAR_SHAPE = [[0.225, 1.5], [0.225, 1.25], [0.15, 1.25], [0.15, 0.25], [0.225, 0.25], [0.225, 0], [0.075, 0], [0.075, 1.5]];
// Drip edge cross-section, the same way, from the bottom of its lip.
const DRIP_SHAPE = [[1.487, 0.238], [0, 0.238], [0, 1.75], [0.012, 1.75], [0.012, 0.25], [1.5, 0.25], [1.5, 0], [1.487, 0]];

// A drip edge corner: two 3″ arms mitred together, as flange, lip and upright leg. (x, y) is the corner of the
// wall faces, and sx, sy point outward from them.
function corner(id, role, [x, y], [sx, sy]) {
  const plan = (near, far) => [[far, far], [-1.5, far], [-1.5, near], [near, near], [near, -1.5], [far, -1.5]].map(([a, b]) => [x + sx * a, y + sy * b]);
  return [['flange', 0, 1.5, 0.238, 0.012], ['lip', 1.487, 1.5, 0, 0.238], ['leg', 0, 0.012, 0.25, 1.5]].map(([part, near, far, from, thickness]) =>
    ({id: `${id}-${part}`, role, roleName: 'corner piece', name: `Corner ${part}`, stock: 'metal', whole: id, along: 'z', from, thickness, outline: plan(near, far)}));
}

export const MODULES = {
  'ICHL-282': {
    name: 'Roof Drip Cap - Drip Edge', sheet: 'layout', house: {objects: 'drip cap assembly', origin: [-2, -2, 243]},
    parameters: {
      length: param('House length', 529, 480, 576, EDGE), width: param('House width', 193, 168, 216, EDGE), stick: param('Longest drip edge', 120, 96, 120, EDGE),
    },
    build({length, width, stick}) {
      const face = 1.5, long = stockRun(face, face + length, stick), side = stockRun(face, face + width, stick);
      const run = (wall, list, along, at, out) => list.map(([a, b], i) => ({id: `${wall}-${i + 1}`, role: wall === 'front' ? 'front_length' : 'length', roleName: 'drip edge length',
        name: 'Drip edge', stock: 'metal', along, from: a, thickness: b - a, outline: DRIP_SHAPE.map(([d, z]) => [at + out * d, z])}));
      const joins = list => [0, ...list.map(s => s[0]), list.at(-1)[1], list.at(-1)[1] + face];
      return {
        members: [
          ...run('front', long, 'x', face, -1), ...run('back', long, 'x', face + width, 1),
          ...run('left', side, 'y', face, -1), ...run('right', side, 'y', face + length, 1),
          ...corner('corner-front-left', 'first_corner', [face, face], [-1, -1]), ...corner('corner-front-right', 'corner', [face + length, face], [1, -1]),
          ...corner('corner-back-left', 'corner', [face, face + width], [-1, 1]), ...corner('corner-back-right', 'corner', [face + length, face + width], [1, 1]),
        ],
        views: [
          {view: 'top', title: 'PLAN. FRONT AT THE BOTTOM', dims: [{axis: 'x', at: joins(long), side: 'below'}, {axis: 'y', at: joins(side), side: 'left', group: false}]},
          {view: 'side', roles: ['front_length'], page: 2, zoom: 4, title: 'CROSS-SECTION, FRONT WALL. OUTSIDE AT THE LEFT, WALL AT THE RIGHT', dims: [
            {axis: 'y', at: [0, face], side: 'below'}, {axis: 'z', at: [0, 0.25, 1.75], side: 'left', group: false}]},
          {view: 'top', roles: ['first_corner'], page: 3, zoom: 4, title: 'FRONT LEFT CORNER PIECE FROM ABOVE. THE OTHER THREE MIRROR IT', dims: [
            {axis: 'x', at: [0, face, 3], side: 'below', group: false}, {axis: 'y', at: [0, face, 3], side: 'left', group: false}]},
        ],
        joints: [],
        steps: [
          {text: 'Install the drip edge on the front with a string line 4″ from the roof.', quote: QUOTE.drip},
          {text: 'Install the drip edge on the sides and back, with its bend marking the bottom of the roof edge trim.', quote: QUOTE.dripSides},
        ],
        notes: ['The bottom of the lip is 243″ above the slab on all four sides.', 'Each corner piece runs 1-1/2″ over the end of the length next to it.', 'Each corner is one piece. The list gives its flange, lip and upright leg separately.'],
        questions: [
          {...DRIP_FIX},
          {between: [['front_length', 'front_length'], ['length', 'length'], ['front_length', 'first_corner'], ['front_length', 'corner'], ['length', 'first_corner'], ['length', 'corner']], ...DRIP_LAP},
        ],
      };
    },
  },

  'ICHL-283': {
    name: 'EPDM Roof Membrane', materials: [LISTED.epdm], sheet: 'layout', house: {objects: EPDM, origin: [-0.562, -0.562, 243.25]},
    parameters: {
      length: param('Membrane length, outside', 529.126, 480, 576, EPDM), width: param('Membrane width, outside', 193.125, 168, 216, EPDM),
      front: param('Front turn-down', 5.625, 5, 7, EPDM), rise: param('Roof rise, front to back', 5.5, 4, 6, EPDM),
    },
    build({length, width, front, rise}) {
      const back = front + rise, slope = Math.hypot(width, rise), flat = front + slope + back;
      return {
        members: membrane(length, width, front, rise),
        views: [
          {view: 'top', title: 'ROOF PLAN. FRONT AT THE BOTTOM. THE TOP RISES TOWARD THE BACK', dims: [{axis: 'x', at: [0, length], side: 'below'}, {axis: 'y', at: [0, width], side: 'left'}]},
          {view: 'front', roles: ['front'], page: 2, title: 'FRONT TURN-DOWN', dims: [{axis: 'x', at: [0, length], side: 'below'}, {axis: 'z', at: [0, front], side: 'left'}]},
          {view: 'back', roles: ['back'], page: 2, title: 'BACK TURN-DOWN', dims: [{axis: 'x', at: [0, length], side: 'below'}, {axis: 'z', at: [0, back], side: 'left'}]},
          {view: 'side', roles: ['left'], page: 3, title: 'END TURN-DOWN, BOTH ENDS. FRONT AT THE LEFT', dims: [{axis: 'y', at: [0, width], side: 'below'}, {axis: 'z', at: [0, front], side: 'left'}, {axis: 'z', at: [0, back], side: 'right'}]},
        ],
        joints: [],
        steps: [
          {text: 'Roll out the EPDM with at least 5″ overhang at the front, to be trimmed later, and 10-1/2″ at the sides and back.', quote: QUOTE.roll},
          {text: 'Put the termination bar on the front with the EPDM pinched under it.', quote: QUOTE.pinch},
          {text: 'Hold the EPDM stretched at the sides with a temporary termination bar or cap staples.', quote: QUOTE.stretch},
        ],
        notes: [
          `Finished size laid flat, front to back: ${inches(front)} turn-down + ${inches(slope)} up the slope + ${inches(back)} turn-down = ${inches(flat)}.`,
          `Finished size laid flat, end to end: ${inches(length + 2 * front)} at the front corners, widening to ${inches(length + 2 * back)} at the back corners.`,
          'These are sizes after trimming, without extra for folding the corners.',
        ],
        questions: [
          {ask: 'How far does the EPDM hang over each roof edge before trimming? The procedure says 10-1/2″ at the back, but the house model turns 11-1/8″ down there.', why: 'A short sheet cannot be stretched.'},
          {ask: 'Is the roof EPDM glued down or left loose, and if glued, with which adhesive?', why: 'It decides what to buy and how the sheet is laid.'},
          {ask: 'How is the EPDM folded or cut at the four roof corners, and what patches and seals the corners and any holes?', why: 'Corners and holes are where flat roofs leak.'},
        ],
      };
    },
  },

  'ICHL-284': {
    name: 'Roof Membrane Termination Bar', materials: [LISTED.bar, LISTED.mastic, LISTED.rubberCaulk], sheet: 'layout', house: {objects: BAR, origin: [-0.725, -0.725, 243.25]},
    parameters: {
      length: param('House length', 529, 480, 576, BAR), width: param('House width', 193, 168, 216, BAR), stick: param('Longest bar', 120, 96, 120, BAR),
    },
    build({length, width, stick}) {
      const face = 0.225, long = stockRun(face, face + length, stick), side = stockRun(face, face + width, stick);
      const bar = (id, role, along, [a, b], wall, out) => ({id, role, roleName: `${role.split('_')[0]} wall bar`, name: 'Termination bar', stock: 'bar', along, from: a, thickness: b - a, outline: BAR_SHAPE.map(([d, z]) => [wall + out * d, z])});
      const runs = {front: long, back: long, left: side, right: side}, place = {front: ['x', face, -1], back: ['x', face + width, 1], left: ['y', face, -1], right: ['y', face + length, 1]};
      const joins = list => [...new Set([0, ...list.slice(1).map(s => s[0]), list.at(-1)[1] + face])];
      return {
        members: Object.entries(runs).flatMap(([wall, list]) => list.map((s, i) => bar(`${wall}-${i + 1}`, {front: 'front_bar', back: 'back_bar', left: 'end_bar', right: 'end_bar'}[wall], place[wall][0], s, place[wall][1], place[wall][2]))),
        views: [
          {view: 'top', title: 'PLAN. FRONT AT THE BOTTOM', dims: [{axis: 'x', at: joins(long), side: 'below'}, {axis: 'y', at: joins(side), side: 'left', group: false}]},
          {view: 'side', roles: ['front_bar'], page: 2, zoom: 4, title: 'BAR CROSS-SECTION, FRONT WALL. OUTSIDE AT THE LEFT. ALL FOUR SIDES ARE THE SAME', dims: [{axis: 'z', at: [0, 0.25, 1.25, 1.5], side: 'left', group: false}]},
        ],
        joints: [],
        steps: [
          {text: 'Use water stop at the front. Put the front bar on with the EPDM pinched under it.', quote: QUOTE.pinch},
          {text: 'At the sides, hold the EPDM stretched with a temporary termination bar or cap staples.', quote: QUOTE.stretch},
        ],
        notes: ['Bar section: 1-1/2″ tall, 3/20″ deep. The bottom of the bar is 243-1/4″ above the slab.'],
        questions: [{between: [['front_bar', 'front_bar'], ['back_bar', 'back_bar'], ['end_bar', 'end_bar']], ...BAR_FIX}, BAR_HEIGHT],
      };
    },
  },

  'ICHL-067': {
    name: 'Roof Membrane Detail', materials: [LISTED.epdm, LISTED.bar, LISTED.mastic, LISTED.rubberCaulk], sheet: 'layout',
    // The front edge: the membrane, the front bar and the straight lengths of front drip edge. The two corner pieces are left out.
    house: {objects: EDGE, origin: [-0.562, -2, 243], only: s => s.at[1] < 0 && s.size[0] >= 49},
    parameters: {
      length: param('Roof edge length', 529, 480, 576, EDGE), stick: param('Longest bar and drip edge', 120, 96, 120, EDGE),
      front: param('Membrane turn-down', 5.625, 5, 7, EPDM),
    },
    build({length, stick, front}) {
      const start = 0.062, face = 1.5, long = stockRun(start, start + length, stick);
      const piece = (kind, name, shape, low) => long.map(([a, b], i) => ({id: `${kind}-${i + 1}`, role: kind, roleName: name.toLowerCase(), name, stock: kind === 'bar' ? 'bar' : 'metal', along: 'x', from: a, thickness: b - a, outline: shape.map(([d, z]) => [face - d, z + low])}));
      return {
        members: [
          ...membrane(length + 2 * start + 0.002, 193.125, front, 5.5, [0, face - SKIN, 0.25]),
          ...piece('bar', 'Termination bar', BAR_SHAPE, 0.25),
          ...piece('drip', 'Drip edge', DRIP_SHAPE, 0),
        ],
        views: [
          {view: 'side', roles: ['front', 'bar', 'drip'], zoom: 4, title: 'FRONT EDGE SECTION, OUTSIDE AT LEFT. CHANNEL: BAR. TALL STRIP: EPDM. L: DRIP EDGE', dims: [
            {axis: 'y', at: [0, face - 0.225, face], side: 'below', group: false}, {axis: 'z', at: [0, 0.25, 1.75], side: 'left', group: false}, {axis: 'z', at: [0, front + 0.25], side: 'right'}]},
          {view: 'front', roles: ['bar', 'drip'], page: 2, title: 'FRONT EDGE: BAR AND DRIP EDGE JOINTS, WITHOUT THE CORNER PIECES', dims: [{axis: 'x', at: [start, ...long.map(s => s[1])], side: 'below'}]},
        ],
        joints: [],
        steps: [
          {text: 'Put the drip edge on the front first, to a string line 4″ from the roof.', quote: QUOTE.drip},
          {text: 'Lay the EPDM over the drip edge, ending above its bottom. The termination bar goes over the EPDM.', quote: QUOTE.order},
          {text: 'Use water stop at the front, and pinch the EPDM under the bar.', quote: QUOTE.pinch},
        ],
        notes: [
          'From the wall outward: drip edge leg, EPDM, termination bar.',
          'Drip edge: 1-1/2″ out from the wall face, 1-3/4″ tall with its 1/4″ lip. Its bottom is 243″ above the slab.',
          'The bar and the drip edge both stop 1-3/4″ above the bottom of the lip.',
        ],
        questions: [
          {between: [['bar', 'front'], ['bar', 'bar']], ...BAR_FIX},
          {between: [['drip', 'front'], ['bar', 'drip']], ...DRIP_FIX},
          {between: ['drip', 'drip'], ...DRIP_LAP},
          BAR_HEIGHT,
        ],
      };
    },
  },

  'ICHL-287': {
    name: 'Roof Edge Top Band', materials: [LISTED.rubberCaulk], sheet: 'build', house: {objects: BAND, origin: [-1.315, -2.815, 244.75]},
    parameters: {
      length: param('Band length, outside', 530.635, 480, 576, BAND), width: param('Band width, outside', 196.13, 168, 216, BAND),
      board: param('Longest band board', 192, 144, 192, BAND), spacing: param('Blocking spacing', 24, 16, 24, BAND),
    },
    build({length, width, board, spacing}) {
      const long = stockRun(0, length, board), side = stockRun(T, width - T, board);
      const lefts = [END];
      for (let x = END + spacing - 2; x <= length - END - 8; x += spacing) lefts.push(x);
      lefts.push(length - END - BLOCK[0]);
      const piece = (id, role, roleName, at, size) => ({id, role, roleName, name: 'Band board', stock: '1x12', at, size});
      return {
        members: [
          ...long.map(([a, b], i) => piece(`front-${i + 1}`, 'front', 'front board', [a, 0, 0], [b - a, T, FACE])),
          ...long.map(([a, b], i) => piece(`back-${i + 1}`, 'back', 'back board', [a, width - T, 0], [b - a, T, FACE])),
          ...side.map(([a, b], i) => piece(`left-${i + 1}`, 'left', 'left end board', [0, a, 0], [T, b - a, FACE])),
          ...side.map(([a, b], i) => piece(`right-${i + 1}`, 'right', 'right end board', [length - T, a, 0], [T, b - a, FACE])),
          ...lefts.map((x, i) => ({id: `block-${i + 1}`, role: 'block', roleName: 'blocking', name: 'Band blocking', stock: '2x4', at: [x, T, 0], size: [...BLOCK]})),
        ],
        views: [
          {view: 'top', title: 'PLAN. FRONT AT THE BOTTOM', dims: [
            {axis: 'x', at: marks(long, 0, length), side: 'below'}, {axis: 'x', at: [0, length], side: 'above'},
            {axis: 'y', at: [0, ...marks(side, T, width - T), width], side: 'left', group: false}, {axis: 'y', at: [0, width], side: 'right'}]},
          {view: 'back', roles: ['front', 'block'], page: 2, title: 'BLOCKING BEHIND THE FRONT BAND, AS SEEN THROUGH THE BAND FROM THE FRONT. FIGURES ARE TO BLOCK EDGES', dims: [
            {axis: 'x', at: [0, ...lefts, length], side: 'below'}, {axis: 'z', at: [0, BLOCK[2], FACE], side: 'left', group: false}]},
        ],
        joints: [{between: ['front', 'block'], fastener: 'nails from a framing nailer', quote: 'q-c5634f4b'}],
        steps: [
          {text: 'Put in the blocking behind the front band.', quote: 'q-78f44a95'},
          {text: 'Before the boards go up, roll sealant on the back of the trim.', quote: 'q-7df36710'},
          {text: 'Put up the band with the top edge at the back even with the PV runners, and the bottom edge right above the termination bar, on top of the drip cap.', quote: 'q-6328a2d0'},
          {text: 'Nail the band on all 4 sides with a framing nailer.', quote: 'q-c5634f4b'},
          {text: 'Leave off the board at the PV hoist until the panels are up.', quote: 'q-4a341a8a'},
          {text: 'On the sides and back, caulk the joint between the band and the EPDM with EPDM caulk.', quote: 'q-442f6fa8'},
          {text: 'When the last PV panel is in, fit the last board and give it the second coat of paint.', quote: 'q-607e7987'},
        ],
        notes: [
          'The front and back boards run the full length and cover the ends of the end boards.',
          'The bottom edge of the band is 244-3/4″ above the slab.',
          'Blocking: 1-1/2″ x 3-1/2″, 8″ tall, behind the front band, flush with its bottom edge.',
        ],
        questions: [
          {ask: 'Is the roof edge band 1x10 or 1x12 trim? The written roof detail says 1x10, while the PV steps and the house model say 1x12.', why: 'It decides which trim to buy and how much of the edge it covers.'},
          {ask: 'Are the two end wall roof edge boards 11-1/4″ tall all along, as modeled, or tapered? The PV steps say the sides go from 7-1/4″ to about 1-1/2″.', why: 'The roof slopes, and a tapered board is cut differently.'},
          {between: [['front', 'block'], ['front', 'left'], ['front', 'right'], ['back', 'left'], ['back', 'right'], ['front', 'front'], ['back', 'back'], ['left', 'left'], ['right', 'right']],
            ask: 'Which framing nail fixes the roof edge band, how many at each blocking piece, corner and board end, and how are the corners and end-to-end joints made?', why: 'The band hangs at the roof edge, about 20 ft up, and takes the wind.'},
          {between: [['back', 'back'], ['left', 'left'], ['right', 'right']], ask: 'The house model shows 8″ blocking behind the front roof edge band only. What do the back and end wall boards nail into?', why: 'Nails there go through the EPDM, and the boards need solid wood.'},
          {ask: 'What fastens each 8″ blocking piece behind the front roof edge band to the roof, and how are any holes through the EPDM sealed?', why: 'A leak here runs straight into the roof.'},
          {ask: 'Is the blocking behind the front roof edge band 1x4 or 2x4? The house model names it 1x4 and draws it 1-1/2″ x 3-1/2″.', why: 'It decides what to buy and how far the band stands out.'},
          {ask: 'The house model ends each end wall roof edge board with a 2-5/8″ piece after a 16 ft board. Where should that joint go?', why: 'A sliver that short splits when nailed and opens a joint.'},
        ],
      };
    },
  },

  'ICHL-278': {
    name: 'Cant Strip', sheet: 'build', house: {objects: CANT, origin: [528.5, -42.75, 116.375]},
    parameters: {
      length: param('Length of the run', 228.75, 192, 240, CANT), stick: param('Longest piece', 96, 72, 96, CANT),
    },
    build({length, stick}) {
      const run = stockRun(0, length, stick);
      return {
        members: run.map(([a, b], i) => ({id: `cant-${i + 1}`, role: 'cant', name: 'Cant strip', stock: 'cant strip', along: 'y', from: a, thickness: b - a, outline: [[0, 0], [0, T], [T, 0]]})),
        views: [
          {view: 'top', title: 'PLAN. HOUSE WALL ON THE LEFT, GARAGE DECK ON THE RIGHT, FRONT AT THE BOTTOM', dims: [{axis: 'y', at: marks(run, 0, length), side: 'left', group: false}, {axis: 'y', at: [0, length], side: 'right'}]},
          {view: 'front', title: 'END VIEW. TRIANGLE WITH TWO 3/4″ FACES', zoom: 4, dims: [{axis: 'x', at: [0, T], side: 'below'}, {axis: 'z', at: [0, T], side: 'left'}]},
        ],
        joints: [],
        steps: [{text: 'Run the cant strip along the house side of the garage deck.', quote: 'q-937958f2'}],
        notes: [
          'One 3/4″ face goes against the house wall, the other sits on the deck, and the slope faces up and out.',
          'The bottom is 116-3/8″ above the slab. The front end is 42-3/4″ forward of the front of the house wall framing.',
        ],
        questions: [
          {between: ['cant', 'cant'], ask: 'What is the garage deck cant strip made of, what holds it to the deck or wall, and does the EPDM go over it?', why: 'A fastener or a gap in the wrong place lets water into the house wall.'},
          {ask: 'Besides the house side of the garage deck, does a cant strip also go along the front and back edges of the deck, or on the main roof?', why: 'It sets how much to buy.'},
        ],
      };
    },
  },
};

export const HELD = {};
