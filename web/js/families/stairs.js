// The stair from the ground floor to the second floor: stringers, treads, risers, landing. See docs/assembly-format.md.
// x runs from the top of the stair (left) to the bottom (right), y across the stair.
import {shopLength} from '../assembly-sheet.js';

import {ASK, LISTED} from '../house-questions.js';
export const KEY = 'stairs';

const T = 1.5;       // actual thickness of 2x lumber
const TREAD = 1;     // tread thickness
const BOARD = 0.75;  // riser and 1x thickness
const SPACER = 0.75; // the second riser board at the top, which lengthens the top tread cut
const WIDER = 0.5;   // the top tread, top risers and top nosing pass the stringers by this much on each side
const LIP = 0.5;     // each riser above the first starts this far above the cut below it
const LOW = {9: 0.25}; // OSE draws the ninth riser this much lower than the others
const box = (id, role, name, stock, at, size) => ({id, role, name, stock, at, size});
const plus = (at, o) => at.map((v, i) => v + o[i]);

const STRINGERS = 'staircase - stringers', FINISH = 'staircase - (treads|risers)';
const flight = model => ({
  total_rise: {label: 'Rise from the top of the landing to the upper floor', value: 116.25, min: 108, max: 120, source: {model}},
  risers: {label: 'Number of equal rises above the landing', value: 15, min: 14, max: 16, source: {quote: 'q-6c2409af'}},
  run: {label: 'Run of each step', value: 10, min: 9.875, max: 11, source: {model}},
  width: {label: 'Stair width, over the stringers', value: 40.75, min: 36, max: 44, source: {model}},
});

// One sawtooth stringer in (x, z): the foot sits on the landing at z 0, the top butts the floor framing at x 0.
function sawtooth({total_rise, risers, run, board}) {
  const rise = total_rise / risers, hyp = Math.hypot(rise, run), treads = risers - 1;
  const throat = board - run * rise / hyp, under = throat * hyp / run; // under: depth below an inner corner, measured plumb
  const length = SPACER + treads * run, foot = length - run + (rise - TREAD - under) * run / rise;
  const underside = x => (foot - x) * rise / run, top = treads * rise - TREAD;
  const steps = [];
  for (let k = 1; k <= treads; k++) steps.push([length - (k - 1) * run, k * rise - TREAD], [length - k * run, k * rise - TREAD]);
  const outline = [[SPACER, underside(SPACER)], [foot, 0], [length, 0], ...steps, [0, top], [0, underside(0)]];
  const along = outline.map(([x, z]) => (z * rise - x * run) / hyp);
  return {rise, treads, throat, length, foot, underside, top, outline, long: Math.max(...along) - Math.min(...along)};
}
function stringers(p, [x, y, z]) {
  const s = sawtooth(p), stock = p.board > 9.25 ? '2x12' : '2x10';
  return [['left', 0], ['middle', (p.width - T) / 2], ['right', p.width - T]].map(([side, at]) => ({id: `stringer-${side}`, role: 'stringer', name: 'Stair stringer', stock,
    along: 'y', from: y + at, thickness: T, outline: s.outline.map(([u, v]) => [x + u, z + v])}));
}

// Treads and risers on the same stair. (x, y, z) is where the stringers start.
function finish(p, o) {
  const {run, width, nosing} = p, rise = p.total_rise / p.risers, treads = p.risers - 1, length = SPACER + treads * run;
  const deep = run + nosing, wide = width + 2 * WIDER, members = [];
  for (let k = 1; k <= treads; k++) {
    const top = k === treads;
    members.push(box(`tread-${k}`, 'tread', top ? 'Top tread' : 'Tread', '1″ pine',
      plus([length - k * run + SPACER, top ? -WIDER : 0, k * rise - TREAD], o), [deep, top ? wide : width, TREAD]));
  }
  members.push(box('tread-top', 'tread', 'Top nosing', '1″ pine', plus([-SPACER, -WIDER, p.total_rise - TREAD], o), [2 * SPACER + nosing + SPACER, wide, TREAD]));
  for (let k = 1; k <= treads; k++) {
    const x = length - (k - 1) * run, low = k === 1 ? 0 : (k - 1) * rise - TREAD + LIP - (LOW[k] ?? 0), high = k === 1 ? rise - TREAD : low + rise - LIP;
    if (k < treads) members.push(box(`riser-${k}`, 'riser', k === 1 ? 'First riser' : 'Riser', '3/4 pine', plus([x, 0, low], o), [BOARD, width, high - low]));
    else { // the riser under the top tread is notched so its upper part is as wide as that tread
      const step = low + 2.875, shape = [[0, step], [-WIDER, step], [-WIDER, high], [width + WIDER, high], [width + WIDER, step], [width, step], [width, low], [0, low]];
      members.push({id: `riser-${k}`, role: 'riser', name: 'Notched riser', stock: '3/4 pine', along: 'x', from: o[0] + x, thickness: BOARD, outline: shape.map(([y, z]) => [o[1] + y, o[2] + z])});
    }
  }
  for (const [side, x] of [['back', 0], ['front', SPACER]]) members.push(box(`riser-top-${side}`, 'riser', 'Top riser board', '3/4 pine',
    plus([x, -WIDER, treads * rise - TREAD + LIP], o), [BOARD, wide, rise - LIP]));
  return members;
}

const profileDims = (p, x0, z0) => {
  const s = sawtooth(p);
  return [{axis: 'x', at: [0, SPACER, ...Array.from({length: s.treads}, (_, k) => SPACER + (k + 1) * p.run)].map(v => v + x0), side: 'below'},
    {axis: 'x', at: [x0, x0 + s.length], side: 'below'},
    {axis: 'z', at: [0, ...Array.from({length: s.treads}, (_, k) => (k + 1) * s.rise - TREAD)].map(v => v + z0), side: 'left'},
    {axis: 'z', at: [z0, z0 + s.top], side: 'right'}];
};

// Questions about the whole stair, asked on the stringer sheet.
const firstStep = {ask: 'The step from the ground floor onto the stair landing is drawn 6 5/8″ (less floor finish) and every step above it 7 3/4″. Is that unequal first step to stay?', why: 'Stairs normally keep every rise within 3/8″ of the others, and an odd step trips people.'};
const headroom = {ask: 'At the upper floor opening the drawn headroom above the stair nosings is 76 7/8″ to the trim and 77 1/2″ to the joist. Should the opening be made longer to give 80″?', why: 'Stairs normally need 6′-8″ of headroom.'};

export const MODULES = {
  'ICHL-260': {
    name: 'Stair Stringers', materials: [LISTED.stringer], sheet: 'build', house: {objects: STRINGERS, origin: [192.75, 144.875, 6.625]},
    parameters: {...flight(STRINGERS), board: {label: 'Stringer stock width', value: 11.25, min: 9.25, max: 11.25, source: {quote: 'q-73d9a0f9'}}},
    build(p) {
      const s = sawtooth(p), mid = (p.width - T) / 2;
      return {
        members: stringers(p, [0, 0, 0]),
        views: [
          {view: 'front', title: 'CUT PATTERN, ALL THREE ALIKE. TOP OF STAIR AT LEFT, FOOT ON THE LANDING AT RIGHT', page: 1, dims: profileDims(p, 0, 0)},
          {view: 'top', title: 'PLAN. SPACING ACROSS THE STAIR', page: 2, dims: [{axis: 'y', at: [0, T, mid, mid + T, p.width - T, p.width], side: 'left', group: false}, {axis: 'x', at: [0, s.length], side: 'below'}]},
        ],
        joints: [],
        steps: [
          {text: 'Label the top of the stringers left, middle and right.', quote: 'q-8621d0bb'},
          {text: 'Screw the three stringer boards together, clamped straight.', quote: 'q-ab6fca14'},
          {text: 'Mark the stair pattern on the top board.', quote: 'q-a3c21e37'},
          {text: 'Cut 1-3/4″ deep so the saw marks the pattern into the next board.', quote: 'q-52962f20'},
          {text: 'Unscrew the top board and finish it, cut the second, then the third.', quote: 'q-a8e189be'},
          {text: 'Hang each stringer with its top cut 7-3/4″ below the top face of the floor joists.', quote: 'q-aceeb7df'},
          {text: 'Fix the stringers to the sides and to the landing.', quote: 'q-89775a46'},
          {text: 'Put the drywall under the stairs as soon as the stringers are in.', quote: 'q-022ace70'},
        ],
        notes: [
          `${s.treads} treads and ${p.risers} risers. Each rise ${shopLength(s.rise)}, each run ${shopLength(p.run)}.`,
          `Foot: the first cut up is ${shopLength(s.rise - TREAD)} (one rise less the 1″ tread). Level seat on the landing ${shopLength(s.length - s.foot)} long.`,
          `Top: the last level cut is ${shopLength(p.run + SPACER)} long (two riser boards). The plumb end against the floor framing is ${shopLength(s.top - s.underside(0))} high.`,
          `Wood left below the inside corners (throat): ${shopLength(s.throat)}.`,
          `Each board is ${shopLength(s.long)} from tip to tip along the slope, so a 14′ board is too short.`,
        ],
        questions: [
          {ask: 'What nails or screws hold the 3 adjustable stringer connectors at the top of the stair, and how many go in the stringer and in the second floor joist?', why: 'The whole stair hangs from this joint.'},
          {ask: 'What fastens the foot of each stair stringer to the landing?', why: 'It keeps the stair from sliding.'},
          {ask: 'What fastens the two outer stair stringers to the walls beside them, and how often?', why: 'The walls carry the stair along its length.'},
          firstStep, headroom,
        ],
      };
    },
  },
  'ICHL-197': {
    name: 'Stair Finish', materials: [LISTED.stain], sheet: 'build', house: {objects: FINISH, origin: [192, 144.375, 6.625]},
    parameters: {...flight(FINISH), nosing: {label: 'Nosing past the riser', value: 1.25, min: 0.75, max: 1.25, source: {quote: 'q-d55a1683'}}},
    build(p) {
      const members = finish(p, [SPACER, WIDER, 0]), rise = p.total_rise / p.risers, treads = p.risers - 1;
      const x = [...new Set(members.filter(m => m.role === 'tread').map(m => m.at[0]))].sort((a, b) => a - b);
      const tops = [0, ...members.filter(m => m.role === 'tread').map(m => m.at[2] + TREAD)];
      return {
        members,
        views: [
          {view: 'front', title: 'SIDE OF THE STAIR. TOP AT LEFT. HEIGHTS ARE TREAD TOPS ABOVE THE LANDING', page: 1, dims: [
            {axis: 'x', at: x, side: 'below'}, {axis: 'z', at: tops, side: 'left'}]},
          {view: 'top', roles: ['tread'], title: 'TREADS FROM ABOVE', page: 2, dims: [{axis: 'x', at: x, side: 'below'}, {axis: 'y', at: [0, WIDER, WIDER + p.width, p.width + 2 * WIDER], side: 'left', group: false}]},
        ],
        joints: [
          {between: ['riser', 'tread'], fastener: 'screws from behind the riser into the back of the tread', count: '4', quote: 'q-c171c993'},
          {between: ['riser', 'tread'], fastener: 'finish nails through the tread into the top of the riser below', count: '1 left, 1 right, 1 middle and 3 or 4 more', quote: 'q-2904207f'},
        ],
        steps: [
          {text: 'Start at the bottom, leaving the tread above open, so each riser can be screwed from behind into the back edge of the tread.', quote: 'q-70e0cec9'},
          {text: 'Bevel the top of each riser 3° to hold adhesive.', quote: 'q-82a8dd11'},
          {text: 'Cut down the first riser; the landing boards slip under it.', quote: 'q-fd4593b2'},
          {text: 'Brad nail each riser bottom, middle and top at the left stringer, and 2 into the middle and right stringers, with glue on the stringers.', quote: 'q-1ec65401'},
          {text: 'Glue the back edge of each tread and the stringers, then set the tread.', quote: 'q-8a02b1c1'},
          {text: 'Level the treads with 1/8″ spacers.', quote: 'q-6c43abda'},
          {text: 'Finish with at least 4 coats of polyurethane.', quote: 'q-01f40988'},
        ],
        notes: [
          `Treads are ${shopLength(p.run + p.nosing)} deep and show ${shopLength(p.run)}. Rise ${shopLength(rise)}, ${treads} treads plus the top nosing.`,
          'The top nosing piece is the flooring edge of the upper floor. It ends no further than the middle of the joist.',
        ],
        questions: [
          {between: ['riser', 'tread'], ask: 'Are the screws through each stair riser into the back of the tread 2″ or 2 1/2″ long? OSE’s steps give both.', why: 'These screws stop the steps squeaking.'},
          {between: ['riser', 'riser'], ask: 'What fastens the two 3/4″ riser boards together at the top of the stair?', why: 'The top nosing rests on both.'},
          {ask: 'Which adhesive glues the stair treads and risers?', why: 'It has to be bought, and it holds the steps.'},
          {ask: 'Are the stair treads and risers stained special walnut (Minwax), the interior stain on the materials list, and which clear coat goes over it?', why: 'They must be bought before the stair is built.'},
          {ask: 'Riser stock is 7 1/2″ tall but the stair is drawn with 7 1/4″ risers. Is every riser ripped to 7 1/4″?', why: 'A wrong riser height stops the tread seating.'},
          {ask: 'The ninth stair riser from the bottom is drawn 1/4″ lower than the rest, leaving a gap under its tread. Should it sit tight like the others?', why: 'It sets where that riser is nailed.'},
        ],
      };
    },
  },
};

const LANDING = 'staircase - landing';
const landingParameters = model => ({
  frame_long: {label: 'Landing frame length', value: 69, min: 60, max: 72, source: {model}},
  frame_wide: {label: 'Landing frame width', value: 39.5, min: 36, max: 42, source: {model}},
  block: {label: 'Square block between the middle joists', value: 11.25, min: 9.25, max: 11.25, source: {quote: 'q-96b85a8c'}},
  block_in: {label: 'Block from the left end of the frame', value: 16.5, min: 14, max: 20, source: {quote: 'q-96b85a8c'}},
  planks: {label: 'Run of planks at the open end', value: 43.5, min: 36, max: 50.75, source: {model}},
});
function landing({frame_long: long, frame_wide: wide, block, block_in, planks}, o) {
  const at = [0, wide / 2 - block / 2 - T, wide / 2 + block / 2, wide - T], whole = long + BOARD, members = [];
  const add = (id, role, name, stock, pos, size) => members.push(box(id, role, name, stock, plus(pos, o), size));
  const trim = (id, name, outline) => members.push({id, role: 'trim', name, stock: '1x6', along: 'z', from: o[2], thickness: 5.5, drawnPlain: 'q-2257c181', outline: outline.map(([x, y]) => [x + o[0], y + o[1]])});
  trim('trim-front', 'Front trim, mitered end', [[0, 0], [whole, 0], [long, BOARD], [0, BOARD]]);
  trim('trim-end', 'End trim, mitered end', [[whole, 0], [whole, wide + BOARD + 0.5], [long, wide + BOARD + 0.5], [long, BOARD]]);
  for (const [side, x] of [['left', 0], ['right', long - T]]) add(`end-${side}`, 'end_board', 'Frame end', '2x6', [x, BOARD, 0], [T, wide, 5.5]);
  at.forEach((y, i) => add(`joist-${i + 1}`, 'joist', 'Landing joist', '2x6', [T, BOARD + y, 0], [long - 2 * T, T, 5.5]));
  add('block', 'block', 'Square block', '2x12', [block_in, BOARD + wide / 2 - block / 2, 4], [block, block, T]);
  add('beadboard', 'beadboard', 'Beadboard cover', '3/8 beadboard', [0, 0, 5.5], [whole, wide + BOARD, 0.375]);
  const deep = wide + BOARD + 0.5, under = whole - BOARD - planks;
  add('sheet', 'sheet', 'Sheet under the stair', '3/4 OSB', [0, 0, 5.875], [under, deep, BOARD]);
  for (let x = under + BOARD, n = 1; x < whole - 0.01; x += 7.25, n++) add(`plank-${n}`, 'plank', 'Landing plank', '1x8', [x, 0, 5.875], [Math.min(7.25, whole - x), deep, BOARD]);
  return members;
}
const landingViews = (p, page, [ox, oy] = [0, 0]) => [
  {view: 'top', roles: ['trim', 'end_board', 'joist', 'block'], title: 'LANDING FRAME FROM ABOVE. STAIR FOOT OVER THE BLOCK', page, dims: [
    {axis: 'x', at: [0, T, p.block_in, p.block_in + p.block, p.frame_long - T, p.frame_long, p.frame_long + BOARD].map(v => v + ox), side: 'below', group: false},
    {axis: 'y', at: [0, BOARD, BOARD + p.frame_wide, p.frame_wide + BOARD + 0.5].map(v => v + oy), side: 'left', group: false}]},
  {view: 'top', roles: ['sheet', 'plank'], title: 'LANDING TOP BOARDS', page: page + 1, dims: [
    {axis: 'x', at: [0, p.frame_long + BOARD - p.planks - BOARD, p.frame_long + BOARD - p.planks, p.frame_long + BOARD].map(v => v + ox), side: 'below', group: false}]},
];
const LANDING_JOINTS = [
  {between: ['plank', 'beadboard'], fastener: 'glue and 2″ brad nails', count: '2 per framing member', quote: 'q-75a66a7a'},
];
const LANDING_STEPS = [
  {text: 'Set the landing, its back into the utility channel.', quote: 'q-90c51d53'},
  {text: 'Cover the frame with 3/8″ beadboard to support the top boards.', quote: 'q-3f53f5b9'},
  {text: 'Fill the landing with insulation to cut noise.', quote: 'q-25c3b54f'},
];
const LANDING_QUESTIONS = [
  {between: [['end_board', 'joist'], ['joist', 'block']], ask: 'What screws or nails hold the 2x6 stair landing frame and its square block together?', why: 'The foot of the stair stands on it.'},
  {between: [['beadboard', 'end_board'], ['beadboard', 'joist'], ['beadboard', 'block'], ['beadboard', 'trim'], ['sheet', 'beadboard']], ask: 'What fastens the beadboard and the sheet on top of the stair landing?', why: 'They are the landing floor.'},
  {between: [['trim', 'end_board'], ['trim', 'joist'], ['trim', 'trim']], ask: 'What fastens the 1x6 trim to the stair landing frame?', why: 'It shows and gets kicked.'},
  {ask: 'Is the front 1x6 trim on the stair landing cut 48″, as in the build slides, or the full 69-3/4″ in the house model?', why: 'It is cut and stained before the landing is set.'},
  {between: [['plank', 'plank'], ['plank', 'sheet']], ask: 'What covers the stair landing: two OSB sheets with a 3/4″ gap, as in the build slides, or one 25-1/2″ sheet under the stair and six 1x8 boards, as in the house model?', why: 'It has to be bought and cut.'},
];

const STAIRS = '1st - staircase';
Object.assign(MODULES, {
  'ICHL-198': {
    name: 'Stair Landing', sheet: 'build', house: {objects: LANDING, origin: [306.5, 144.875, 0]}, parameters: landingParameters(LANDING),
    build: p => ({members: landing(p, [0, 0, 0]), views: landingViews(p, 1), joints: LANDING_JOINTS, steps: LANDING_STEPS, questions: LANDING_QUESTIONS}),
  },
  'ICHL-022': {
    name: 'Stairs', materials: [LISTED.stringer, LISTED.stain], sheet: 'build', house: {objects: STAIRS, origin: [192, 144.375, 0]},
    parameters: {...flight(STAIRS), ...landingParameters(STAIRS),
      board: {label: 'Stringer stock width', value: 11.25, min: 9.25, max: 11.25, source: {quote: 'q-73d9a0f9'}},
      nosing: {label: 'Nosing past the riser', value: 1.25, min: 0.75, max: 1.25, source: {quote: 'q-d55a1683'}},
      landing_top: {label: 'Height of the landing top', value: 6.625, min: 6.625, max: 7.75, source: {model: STAIRS}}},
    build(p) {
      const o = [SPACER, WIDER, p.landing_top], s = sawtooth(p), lift = p.landing_top - 6.625;
      const end = o[0] + s.length + BOARD + 42, x0 = end - p.frame_long - BOARD; // the landing runs 42″ past the back of the first riser
      // The 2x4 that carries the drywall lies flat against the underside of the stringers at the left end of the landing.
      const h = Math.hypot(s.rise, p.run), cos = p.run / h, sin = s.rise / h, high = x0 + T * sin, z = p.landing_top + s.underside(high - o[0]);
      const nail = [[x0, z - T * cos], [x0 + 3.5 * cos, z - T * cos - 3.5 * sin], [x0 + 3.5 * cos + T * sin, z - 3.5 * sin], [high, z]];
      const under = landing(p, [x0, WIDER, lift]);
      return {
        members: [...stringers(p, o), ...finish(p, o), ...under,
          {id: 'nailer', role: 'nailer', name: 'Nailing board under the stair', stock: '2x4', along: 'y', from: WIDER, thickness: p.width, outline: nail}],
        views: [
          {view: 'front', title: 'WHOLE STAIR FROM THE SIDE. TOP AT LEFT', page: 1, dims: [{axis: 'x', at: [0, o[0] + s.length, end], side: 'below', group: false}, {axis: 'z', at: [0, p.landing_top, p.landing_top + p.total_rise], side: 'left', group: false}]},
          ...landingViews(p, 2, [x0, WIDER]),
        ],
        joints: [...LANDING_JOINTS, {between: ['tread', 'stringer'], fastener: 'glue and 15 or 16 gauge finish nails', count: '7 per tread', quote: 'q-b612f4ef'},
          {between: ['riser', 'stringer'], fastener: 'glue and brad nails', count: '3 at the left, 2 middle, 2 right', quote: 'q-1ec65401'},
          {between: ['riser', 'tread'], fastener: 'screws from behind the riser into the tread', count: '4', quote: 'q-c171c993'}],
        steps: LANDING_STEPS,
        questions: [...LANDING_QUESTIONS, firstStep, headroom,
          {between: ['riser', 'riser'], ask: 'What fastens the two 3/4″ riser boards together at the top of the stair?', why: 'The top nosing rests on both.'},
          {between: [['stringer', 'plank'], ['stringer', 'sheet'], ['riser', 'plank'], ['riser', 'sheet']], ask: 'What fastens the foot of each stair stringer to the landing?', why: 'It keeps the stair from sliding.'},
          {between: [['nailer', 'stringer'], ['nailer', 'plank'], ['nailer', 'sheet']], ask: 'What fastens the 2x4 nailing board under the stair to the stringers?', why: 'It holds the drywall under the stair.'},
        ],
      };
    },
  },
});
