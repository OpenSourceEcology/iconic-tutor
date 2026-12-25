// Interior trim and millwork: window and door trim, the trim map, the open shelves and water heater cabinet,
// butcher block, bathroom vanities and closet shelves. Sizes and places are the ones in the house model.
import {shopLength} from '../assembly-sheet.js';
import {LISTED} from '../house-questions.js';
export const KEY = 'interior-trim-and-millwork';

const box = (id, role, name, stock, at, size, more) => ({id, role, name, stock, at, size, ...more});
const source = model => ({model});
const param = (label, value, min, max, model) => ({label, value, min, max, source: source(model)});
// Lengths of stock laid end to end from `from` toward `to`, the last one cut to fit: [[start, length], …], start at the low end.
function run(from, to, stock) {
  const out = [], way = to > from ? 1 : -1;
  for (let at = from; (to - at) * way > 0.01;) {
    const length = Math.min(stock, (to - at) * way);
    out.push([way > 0 ? at : at - length, length]);
    at += way * length;
  }
  return out;
}
const allPairs = roles => roles.flatMap((a, i) => roles.slice(i).map(b => [a, b]));
const NAILS = {ask: 'Which finish nail goes in the interior trim (windows, doors, baseboard, dado caps, corners and ceiling trim): 2″ 15 gauge, 2″ 16 gauge, or 1-1/2″ to 1-3/4″ 18 gauge brads? How far apart, and are the joints between trim pieces glued?', why: 'Every piece of interior trim waits on this.'};

// ---- Window trim ----
const WINDOWS = 'Window Trim - .*(1st Window 001|2st Window 001)';
function upstairs({width, up_height, depth}, z) {
  const m = [], add = (id, role, name, stock, at, size) => m.push(box(`up-${id}`, `${role}_up`, `${name}, upstairs`, stock, [at[0], at[1], at[2] + z], size));
  const right = 5 + width - 0.75, y = depth, s = up_height - 1.5;
  for (const [side, x] of [['left', 5], ['right', right]]) add(`jamb-${side}`, 'jamb_side', 'Side jamb', '1x6 select pine', [x, 0, 5], [0.75, depth, up_height]);
  add('jamb-head', 'jamb_flat', 'Head jamb', '1x6 select pine', [5.75, 0, 5 + up_height - 0.75], [width - 1.5, depth, 0.75]);
  add('jamb-sill', 'jamb_flat', 'Sill jamb', '1x6 select pine', [5.75, 0, 5], [width - 1.5, depth, 0.75]);
  for (const [side, x] of [['left', 2.25], ['right', 5 + width - 0.75]]) add(`side-${side}`, 'casing', 'Side casing', '1x4 MDF', [x, y, 5.75], [3.5, 0.75, s]);
  for (const [side, x] of [['left', 0], ['right', 5 + width + 2.75]]) add(`edge-${side}`, 'cap', 'Side edge casing', '2-1/4″ casing', [x, y, 5.75], [2.25, 0.5, s]);
  add('flat-bottom', 'casing', 'Bottom casing', '1x4 MDF', [0, y, 2.25], [width + 10, 0.75, 3.5]);
  add('flat-head', 'casing', 'Head casing', '1x4 MDF', [0, y, 5.75 + s], [width + 10, 0.75, 3.5]);
  add('edge-bottom', 'cap', 'Bottom edge casing', '2-1/4″ casing', [0, y, 0], [width + 10, 0.5, 2.25]);
  add('edge-head', 'cap', 'Head edge casing', '2-1/4″ casing', [0, y, 9.25 + s], [width + 10, 0.5, 2.25]);
  return m;
}
function downstairs({width, down_height, depth, drop}) {
  const m = [], add = (id, role, name, stock, at, size) => m.push(box(`down-${id}`, `${role}_down`, `${name}, downstairs`, stock, at, size));
  const y = depth, side = drop + down_height - 0.75;
  for (const [at, x] of [['left', 5], ['right', 5 + width - 0.75]]) add(`jamb-${at}`, 'jamb_side', 'Side jamb', '1x6 select pine', [x, 0, drop], [0.75, depth, down_height]);
  add('jamb-head', 'jamb_flat', 'Head jamb', '1x6 select pine', [5.75, 0, drop + down_height - 0.75], [width - 1.5, depth, 0.75]);
  add('jamb-sill', 'jamb_flat', 'Sill jamb', '1x6 select pine', [5.75, 0, drop], [width - 1.5, depth, 0.75]);
  for (const [at, x] of [['left', 2.25], ['right', 5 + width - 0.75]]) add(`side-${at}`, 'casing', 'Side casing', '1x4 MDF', [x, y, 0], [3.5, 0.75, side]);
  for (const [at, x] of [['left', 0], ['right', 5 + width + 2.75]]) add(`edge-${at}`, 'cap', 'Side edge casing', '2-1/4″ casing', [x, y, 0], [2.25, 0.5, side]);
  add('flat-head', 'casing', 'Head casing', '1x4 MDF', [0, y, side], [width + 10, 0.75, 3.5]);
  add('flat-bottom', 'casing', 'Bottom board', '1x4 MDF', [5.75, y, 0], [width - 1.5, 0.75, 3.5]);
  add('edge-head', 'cap', 'Head edge casing', '2-1/4″ casing', [0, y, side + 3.5], [width + 10, 0.5, 2.25]);
  add('edge-sill', 'cap', 'Under-sill casing', '2-1/4″ casing', [5.75, y, drop - 1.5], [width - 1.5, 0.5, 2.25]);
  add('edge-bottom', 'cap', 'Bottom-board casing', '2-1/4″ casing', [5.75, y, 3.5], [width - 1.5, 0.5, 2.25]);
  return m;
}
const windowTrim = {
  name: 'Interior Window Trim', sheet: 'build', house: {objects: WINDOWS, origin: [49, 1.5, 14.625]},
  materials: [LISTED.stain],
  parameters: {
    width: param('Window width, outside of the jambs', 36, 30, 40, WINDOWS), up_height: param('Upstairs window height, outside of the jambs', 60, 48, 62, WINDOWS),
    down_height: param('Downstairs window height, outside of the jambs', 42, 36, 48, WINDOWS), depth: param('Jamb depth', 4.375, 4, 5.5, WINDOWS),
    drop: param('Downstairs casing below the window', 28.875, 24, 30, WINDOWS),
  },
  build(p) {
    const say = {jamb_side: 'side jamb', jamb_flat: 'head and sill jamb', casing: 'flat casing', cap: 'edge casing'};
    const named = list => list.map(m => ({...m, roleName: `${say[m.role.replace(/_(up|down)$/, '')]} (${m.role.endsWith('_up') ? 'upstairs' : 'downstairs'})`}));
    const up = named(upstairs(p, 127)), down = named(downstairs(p)), roles = tag => ['jamb_side', 'jamb_flat', 'casing', 'cap'].map(r => r + tag);
    const across = {axis: 'x', at: [0, 2.25, 5.75, p.width + 4.25, p.width + 7.75, p.width + 10], side: 'below', group: false};
    return {
      members: [...down, ...up],
      views: [
        {view: 'back', roles: roles('_up'), title: 'UPSTAIRS WINDOW TRIM, SEEN FROM INSIDE THE ROOM', page: 1, dims: [across,
          {axis: 'z', at: [0, 2.25, 5.75, 4.25 + p.up_height, 7.75 + p.up_height, 10 + p.up_height].map(v => v + 127), side: 'left', group: false}]},
        {view: 'back', roles: roles('_down'), title: 'DOWNSTAIRS WINDOW TRIM, SEEN FROM INSIDE THE ROOM', page: 2, dims: [across,
          {axis: 'z', at: [0, 3.5, p.drop, p.drop + p.down_height, p.drop + p.down_height + 2.75, p.drop + p.down_height + 5], side: 'left', group: false}]},
      ],
      joints: ['_up', '_down'].flatMap(tag => [['jamb_side', 'jamb_flat'], ['jamb_side', 'casing'], ['jamb_flat', 'casing'], ['casing', 'casing'], ['casing', 'cap'], ['cap', 'cap'], ['jamb_flat', 'cap']]
        .filter(([a, b]) => tag === '_down' || !(a === 'jamb_flat' && b === 'cap'))
        .map(([a, b]) => ({between: [a + tag, b + tag], fastener: '15 ga finish nails', quote: 'q-694051ff'}))),
      steps: [
        {text: 'Stain the trim before it is put together, with a spray bottle and sponge.', quote: 'q-4559a59a'},
        {text: 'Rip each jamb flush with the beadboard.', quote: 'q-ca032e94'},
        {text: 'Make the interior window assembly: all the interior trim of one window.', quote: 'q-c0953d13'},
        {text: 'Nail the assembly together using 15 ga finish nails.', quote: 'q-694051ff'},
        {text: 'Install the interior window assembly, then mask from the stained piece onwards for interior painting.', quote: 'q-4a22a9af'},
      ],
      notes: [
        'The cut list is for one upstairs and one downstairs window. The house has 6 windows like this upstairs and 4 downstairs.',
        `The inside of the jambs is ${shopLength(p.width - 1.5)} wide.`,
        `The jambs are ${shopLength(p.depth)} deep.`,
        'The 2-1/4″ side casing strips go on narrow side out. Upstairs, so do the head and bottom strips.',
        'Downstairs the side casings run down past the window.',
      ],
      questions: [
        {between: ['_up', '_down'].flatMap(tag => allPairs(roles(tag))), ...NAILS},
        {ask: 'On a first floor window, which way does the narrow edge of each 2-1/4″ casing strip face: above the window, under the sill, and on the bottom board?', why: 'The build slide shows two up and one down but the strips could be swapped.'},
      ],
    };
  },
};

// ---- Interior door trim ----
const DOOR = '2st - interior trim - 32 door - left room';
const doorTrim = {
  name: 'Interior Door Trim', sheet: 'build', house: {objects: DOOR, origin: [138, 94.125, 122.875]},
  parameters: {
    between: param('Width between the two side boards', 36.75, 34, 40, DOOR), height: param('Height of the side boards', 84.75, 82, 86, DOOR),
    faces: param('Front of the room side trim to the front of the hall side trim', 5.75, 5, 7, DOOR),
  },
  build(p) {
    const members = [];
    for (const [face, y] of [['room', 0], ['hall', p.faces]]) {
      for (const [side, x] of [['left', 0], ['right', p.between + 0.75]]) members.push(box(`${face}-${side}`, 'side', 'Side trim', '1x2 primed pine', [x, y, 0], [0.75, 1.5, p.height]));
      members.push(box(`${face}-top`, 'top', 'Top trim', '1x2 primed pine', [0.75, y, p.height - 0.75], [p.between, 1.5, 0.75]));
    }
    return {
      members,
      views: [
        {view: 'front', title: 'ONE FACE OF THE DOOR. BOTH FACES ARE THE SAME', page: 1, dims: [
          {axis: 'x', at: [0, 0.75, p.between + 0.75, p.between + 1.5], side: 'below', group: false}, {axis: 'z', at: [0, p.height - 0.75, p.height], side: 'left', group: false}]},
        {view: 'top', title: 'FROM ABOVE. THE TWO FACES OF THE WALL', page: 2, dims: [{axis: 'y', at: [0, 1.5, p.faces, p.faces + 1.5], side: 'left', group: false}]},
      ],
      joints: [],
      steps: [
        {text: 'The 1x2 goes around the interior door, on edge.', quote: 'q-d659265e', also: 'q-5d54d14b'},
        {text: 'Run the side trim all the way to the top. It hides the end grain of the top trim.', quote: 'q-069246e1'},
        {text: 'Caulk gaps in the trim and set any nail heads that stick out.', quote: 'q-57816f7a'},
      ],
      notes: [
        'This is one 32″ door upstairs, trimmed on both faces: the left bedroom. The front bedroom door is the same.',
        'Bathroom doors and the right bedroom door are trimmed on one face only.',
        'The downstairs bathroom door has 85″ side boards.',
        '36″ exterior doors are different: 1x6 jambs ripped to 4-1/4″ (1x4 upstairs), 1x4 casing, and a 1x2 outer band on edge. Sides are 81-3/4″ jambs and casing and 86″ outer band. The head casing is 44-3/4″.',
        'The 72″ exterior door downstairs has 1x6 jambs, 1x4 side casings 91″ long, a 1x12 head casing 71-1/2″ long, and a 1x2 outer band 91-3/4″ at the sides and 78-1/2″ on top.',
      ],
      questions: [{between: allPairs(['side', 'top']), ...NAILS}],
    };
  },
};

// ---- Interior trim map: the downstairs living room ----
const LIVING = '1st - interior trim - living room';
function living({length, depth, back_start, front_door, board, casing}) {
  const members = [], count = {};
  const add = (role, name, stock, at, size) => { count[role] = (count[role] ?? 0) + 1; members.push(box(`${role}-${count[role]}`, role, name, stock, at, size)); };
  const door = {from: front_door, to: front_door + 80}, gap = {from: 177.75, to: 181.5}, side = {from: 90.625, to: 136.875};
  const along = (role, name, stock, y, z, t, h, spans) => spans.forEach(([x, l]) => add(role, name, stock, [x, y, z], [l, t, h]));
  const across = (role, name, stock, x, z, t, h, spans) => spans.forEach(([y, l]) => add(role, name, stock, [x, y, z], [t, l, h]));
  const base = ['base', 'Baseboard', '1x4 trim'], cap = ['cap', 'Dado cap', '1x2 trim'], top = ['top', 'Ceiling trim', '2-1/4″ casing'];
  along(...base, 0.5, 0, 0.75, 3.5, [...run(23.375, gap.from, board), ...run(gap.to, door.from, board), ...run(length - 0.5, door.to, board)]);
  along(...cap, 0, 12.875, 0.75, 1.5, [...run(gap.to, door.from, board), ...run(length, door.to, board)]);
  along(...top, 0, 108.125, 0.5, 2.25, [...run(0, 147.625, casing), ...run(length - 0.75, gap.to, casing)]);
  across(...base, length - 1.25, 0, 0.75, 3.5, [...run(1.25, side.from, board), ...run(side.to, depth - 1.25, board)]);
  across(...cap, length - 0.75, 12.875, 0.75, 1.5, [...run(0.75, side.from, board), ...run(side.to, depth - 0.75, board)]);
  across(...top, length - 0.5, 108.125, 0.5, 2.25, run(depth - 1.5, 1.5, casing));
  along(...base, depth - 1.25, 0, 0.75, 3.5, run(back_start, length - 0.5, board));
  along(...cap, depth - 0.75, 12.875, 0.75, 1.5, run(back_start, length, board));
  along(...top, depth - 0.5, 108.125, 0.5, 2.25, run(back_start, length - 0.75, casing));
  const corner = (x, y, z, size) => add('corner', 'Corner trim', '1x2 trim', [x, y, z], size);
  for (const y of [0, depth - 1.5]) corner(length - 0.75, y, 14.375, [0.75, 1.5, 96]);
  for (const [z, h] of [[0, 14.375], [14.375, 96]]) {
    corner(back_start - 0.75, depth - 1.5, z, [0.75, 1.5, h]);
    corner(back_start - 2.25, depth - 1.25, z, [1.5, 0.75, h]);
  }
  return members;
}
const trimMap = {
  name: 'Interior Trim Map', sheet: 'layout', house: {objects: LIVING, origin: [6.625, 5.875, 0.25]},
  parameters: {
    length: param('Front wall, from the left ceiling trim to the right wall', 515.5, 505, 525, LIVING), depth: param('Front wall to back wall', 180.25, 176, 184, LIVING),
    back_start: param('Outside corner where the back wall starts', 377.375, 370, 382, LIVING), front_door: param('Left edge of the 72″ front door trim', 217.375, 212, 220, LIVING),
    board: param('Longest 1x4 and 1x2', 96, 90, 120, LIVING), casing: param('Longest ceiling trim piece', 84, 80, 96, LIVING),
  },
  build(p) {
    const members = living(p);
    const ends = role => [...new Set(members.filter(m => m.role === role && m.size[0] > 2 && m.at[1] < 1).flatMap(m => [m.at[0], m.at[0] + m.size[0]]))].sort((a, b) => a - b);
    const plan = (role, title, page) => ({view: 'top', roles: [role], title, page, dims: [{axis: 'x', at: ends(role), side: 'below', group: false}, {axis: 'y', at: [0, p.depth], side: 'left', group: false}]});
    return {
      members,
      views: [
        plan('base', 'BASEBOARD, FROM ABOVE. FRONT WALL AT THE BOTTOM', 1),
        plan('cap', 'DADO CAPS ON TOP OF THE LOWER BEADBOARD, FROM ABOVE', 2),
        plan('top', 'CEILING TRIM, FROM ABOVE', 3),
        {view: 'front', roles: ['corner'], title: 'CORNER TRIM, SEEN FROM THE FRONT', page: 4, dims: [{axis: 'z', at: [0, 14.375, 110.375], side: 'left', group: false}]},
      ],
      joints: [],
      steps: [
        {text: 'Caulk gaps in the trim and set any nail heads that stick out.', quote: 'q-57816f7a'},
      ],
      notes: [
        'This map covers the downstairs living room: front wall, right wall, back wall and its corners. Kitchen, fridge nook, stairs, bathroom, hall and upstairs trim are not on it.',
        'Window trim and door trim have their own sheets. The gaps in the runs are the doors.',
        `Dado caps sit ${shopLength(12.875)} above the bottom of the baseboard. Ceiling trim sits ${shopLength(108.125)} above it.`,
        'Upright corner trim runs full height. Butt the baseboard, caps and ceiling trim into it.',
      ],
      questions: [{between: allPairs(['base', 'cap', 'top', 'corner']), ...NAILS}],
    };
  },
};

// ---- Kitchen: open shelves between wall cabinets, and the water heater cabinet ----
const KITCHEN = 'cabinet - open shelving|cabinet - above sink - water heater';
function openShelf({shelf, gap}) {
  const m = [], z = 47.625, h = gap, add = (id, role, name, stock, at, size) => m.push(box(id, role, name, stock, at, size));
  add('shelf-low', 'shelf', 'Open shelf board', '1x12', [0, 5.5, z], [shelf, 11.25, 0.75]);
  add('shelf-high', 'shelf', 'Open shelf board', '1x12', [0, 5.5, z + h - 0.75], [shelf, 11.25, 0.75]);
  for (const [side, x] of [['left', 0], ['right', shelf - 1.5]]) add(`stile-${side}`, 'front', 'Open shelf end upright', '1x2', [x, 4.75, z], [1.5, 0.75, h]);
  add('rail-low', 'front', 'Open shelf front rail', '1x2', [1.5, 4.75, z], [shelf - 3, 0.75, 1.5]);
  add('rail-high', 'front', 'Open shelf front rail', '1x2', [1.5, 4.75, z + h - 1.5], [shelf - 3, 0.75, 1.5]);
  add('stile-mid', 'front', 'Open shelf middle upright', '1x3', [shelf / 2 - 1.25, 4.75, z + 1.5], [2.5, 0.75, h - 3]);
  return m;
}
// x from 35.5 is the cabinet's front; the box behind it starts 0.5 further right. z 0 is the countertop.
function heater({opening, tall}) {
  const m = [], add = (id, role, name, stock, at, size) => m.push(box(id, role, name, stock, at, size));
  const x = 35.5, wide = opening + 2.75, right = x + wide, top = tall - 0.75;
  const face = (id, name, stock, x0, z, w, h) => add(id, 'face', name, stock, [x0, 0, z], [w, 0.75, h]);
  for (const [side, at] of [['left', x], ['right', right - 1.5]]) face(`low-${side}`, 'Lower front upright', '1x2', at, 0, 1.5, 28.125);
  for (const [side, at] of [['left', x], ['right', right - 2.5]]) face(`high-${side}`, 'Upper front upright', '1x3', at, 28.125, 2.5, tall - 28.125);
  face('rail-1', 'Front rail over the sink', '1x2', x + 1.5, 26.625, wide - 3, 1.5);
  face('rail-2', 'Front rail under the lower door', '1x2', x + 2.5, 28.125, wide - 5, 1.5);
  face('rail-3', 'Front middle rail', '1x3', x + 2.5, 41.625, wide - 5, 2.5);
  face('rail-4', 'Front top rail', '1x4', x + 2.5, tall - 3.5, wide - 5, 3.5);
  face('mid-low', 'Lower front middle upright', '1x4', x + wide / 2 - 1.75, 29.625, 3.5, 12);
  face('mid-high', 'Upper front middle upright', '1x4', x + wide / 2 - 1.75, 44.125, 3.5, tall - 47.625);
  const left = x + 1.375, back = left + opening;
  for (const [side, at] of [['left', x + 0.5], ['right', back + 0.75]]) add(`veneer-${side}`, 'veneer', 'Outside veneer', '1/8″ veneer', [at, 0.75, 0], [0.125, 16, tall]);
  for (const [side, at] of [['left', x + 0.625], ['right', back]]) add(`side-${side}`, 'side', 'Cabinet side', '1x16 edge-glued', [at, 0.75, 0], [0.75, 16, tall]);
  const boards = [['top', top, 'Cabinet top'], ['middle', 49.75, 'Middle shelf'], ['bottom', 28.5, 'Bottom shelf']];
  for (const [id, z, name] of boards) {
    add(id, 'board', name, '1x16 edge-glued', [left, 0.75, z], [opening, 16, 0.75]);
    const under = z - 1.5;
    for (const [side, at] of [['left', left], ['right', back - 0.75]]) add(`${id}-cleat-${side}`, 'cleat', 'Side cleat', '1x2', [at, id === 'top' ? 0.75 : 1.5, under], [0.75, id === 'top' ? 16 : 14.5, 1.5]);
    if (id === 'top') continue;
    add(`${id}-cleat-front`, 'cleat', 'Front and back cleat', '1x2', [left, 0.75, under], [opening, 0.75, 1.5]);
    add(`${id}-cleat-back`, 'cleat', 'Front and back cleat', '1x2', [left, 16, under], [opening, 0.75, 1.5]);
    add(`${id}-cleat-mid`, 'cleat', 'Middle cleat', '1x2', [left + opening / 2 - 0.375, 1.5, under], [0.75, 14.5, 1.5]);
  }
  return m;
}
const SAY_KITCHEN = {front: 'open shelf front frame', shelf: 'open shelf 1x12', face: 'water heater cabinet front frame', board: 'cabinet top and shelves', cleat: '1x2 cleat', side: 'cabinet side', veneer: 'veneer'};
const kitchen = {
  name: 'Kitchen Cabinets', sheet: 'build', house: {objects: KITCHEN, origin: [5.875, 99.875, 36]},
  materials: [
    {text: 'Base cabinets are bought: 24″ deep, typically 34-1/2″ tall.', quote: 'q-87e9ad59'},
    {text: '12″ wide cabinet with 1 drawer and doors.', quote: 'q-6c1eaa0a'},
    {text: '36″ sink cabinet with 2 fake drawers and 2 doors.', quote: 'q-f762b8b1'},
    {text: '30″ corner cabinet.', quote: 'q-193011cb'},
    {text: '18″ drawer cabinet.', quote: 'q-6e60635e'},
    {text: '30″ base cabinet with 2 drawers and 2 doors.', quote: 'q-31fb1866'},
    LISTED.stain,
  ],
  parameters: {
    shelf: param('Open shelf width', 36, 30, 36, KITCHEN), gap: param('Open shelf height, between the two wall cabinets', 12, 11, 15, KITCHEN),
    opening: param('Water heater cabinet, inside width', 35.75, 33, 36, KITCHEN), tall: param('Water heater cabinet height above the countertop', 74.625, 72, 76, KITCHEN),
  },
  build(p) {
    const wide = p.opening + 2.75;
    return {
      members: [...openShelf(p), ...openShelf(p).map(m => ({...m, id: `right-${m.id}`, at: [m.at[0] + p.opening + 37.75, m.at[1], m.at[2]]})), ...heater(p)].map(m => ({...m, roleName: SAY_KITCHEN[m.role]})),
      views: [
        {view: 'front', roles: ['front'], title: 'OPEN SHELF FRONTS, ONE EACH SIDE OF THE SINK. BOTH ALIKE', page: 1, dims: [{axis: 'x', at: [0, 1.5, p.shelf / 2 - 1.25, p.shelf / 2 + 1.25, p.shelf - 1.5, p.shelf], side: 'below', group: false}, {axis: 'z', at: [47.625, 49.125, 46.125 + p.gap, 47.625 + p.gap], side: 'left', group: false}]},
        {view: 'front', roles: ['face'], title: 'WATER HEATER CABINET, FRONT FRAME. COUNTERTOP AT THE BOTTOM', page: 2, dims: [{axis: 'x', at: [35.5, 37, 38, 35.5 + wide / 2 - 1.75, 35.5 + wide / 2 + 1.75, 33 + wide, 34 + wide, 35.5 + wide], side: 'below', group: false}, {axis: 'z', at: [0, 28.125, 29.625, 41.625, 44.125, p.tall - 3.5, p.tall], side: 'left', group: false}]},
        {view: 'front', roles: ['veneer', 'side', 'board', 'cleat'], title: 'WATER HEATER CABINET BEHIND THE FRONT FRAME', page: 3, dims: [{axis: 'x', at: [36, 36.875, 36.875 + p.opening, 37.75 + p.opening], side: 'below', group: false}, {axis: 'z', at: [0, 28.5, 49.75, p.tall - 0.75, p.tall], side: 'left', group: false}]},
        {view: 'top', roles: ['board', 'cleat', 'side', 'veneer'], title: 'CABINET BOX FROM ABOVE', page: 4, dims: [{axis: 'y', at: [0.75, 16.75], side: 'left', group: false}]},
      ],
      joints: [
        {between: ['front', 'shelf'], fastener: '2″ brad nails from the top and bottom, into the edge of the 1x12s', quote: 'q-bcc2b839', also: 'q-2a5aeb3e'},
        {between: ['cleat', 'side'], fastener: '1-1/4″ trim screws', quote: 'q-229e1411'},
      ],
      steps: [
        {text: 'Set each pair of 1x12 open shelf boards 3/4″ back from the cabinet fronts. Brad nail them every 4-6″ to the cabinets above and below.', quote: 'q-d64522e5'},
        {text: 'Nail the open shelf front face with 2″ brad nails from the top and bottom.', quote: 'q-bcc2b839'},
        {text: 'Screw both wall cabinets to the wall so they cannot move.', quote: 'q-b2025319'},
        {text: 'Measure from the countertop to the top of the wall cabinets, then cut the water heater cabinet 1x16 boards to that length.', quote: 'q-dde9b8b5'},
        {text: 'Cut the top and shelves from 36″ 1x16 edge-glued boards and dry fit them.', quote: 'q-3979c02b'},
        {text: 'Attach the top and shelves to the 1x2s.', quote: 'q-26ef57c7'},
        {text: 'Drive 1-1/4″ trim screws into the sides and 2-1/2″ screws into the studs in the back.', quote: 'q-229e1411'},
      ],
      notes: [
        'Buy the base and wall cabinets. This sheet is what gets cut: two open shelves and the water heater cabinet.',
        'Each open shelf goes between a 30″ tall wall cabinet and a 15″ tall one, one each side of the sink.',
        'The cabinet and trim around the range hood are not on this sheet.',
        'Screws into the back wall: 2-1/2″ at most, so they do not puncture utilities.',
      ],
      questions: [
        {between: [['front', 'front'], ['front', 'shelf']], ask: 'Are the two kitchen open shelves, between the tall and short wall cabinets, built like the laundry wall cabinets in OSE’s cabinet slides? What joins the front frame pieces to each other, and how far apart are the 2″ brads into the 1x12 edges?', why: 'The front frame holds the upper cabinet’s front edge.'},
        {between: [['face', 'face'], ['face', 'side'], ['face', 'veneer'], ['face', 'board'], ['face', 'cleat'], ['side', 'veneer'], ['side', 'board'], ['front', 'face'], ['shelf', 'veneer'], ['front', 'veneer'], ['shelf', 'face']],
          ask: 'On the kitchen water heater cabinet, what joins the front frame and fastens it to the box, holds the veneer, and ties the cabinet to the open shelf beside it?', why: 'The cabinet carries the water heater.'},
        {between: [['board', 'cleat'], ['cleat', 'side'], ['cleat', 'cleat']], ask: 'On the water heater cabinet, what fastens the shelves to the 1x2 cleats, and how many 1-1/4″ trim screws go through each cleat into the sides?', why: 'The middle shelf holds the water heater.'},
      ],
    };
  },
};

// ---- Butcher block ----
const BLOCK = 'butcher block countertop -( +85\\.75| 13\\.25)';
const countertop = {
  name: 'Butcher Block', sheet: 'build', house: {objects: BLOCK, origin: [5.875, 5.875, 34.5]},
  materials: [LISTED.stain],
  parameters: {
    deep: param('Countertop depth', 25, 24, 25.5, BLOCK), long: param('Cooktop run length', 85.75, 80, 90, BLOCK),
    short: param('Short piece length', 13.25, 12, 15, BLOCK), cooktop: param('Cooktop hole, from the far end of the run', 38.4375, 34, 40, BLOCK),
  },
  build(p) {
    const hole = [[2.925, p.cooktop], [22.25, p.cooktop], [22.25, p.cooktop + 22.125], [2.925, p.cooktop + 22.125]];
    return {
      members: [
        {id: 'run', role: 'block', name: 'Cooktop countertop', stock: 'butcher block', along: 'z', from: 0, thickness: 1.5, outline: [[0, 0], [p.deep, 0], [p.deep, p.long], [0, p.long]], holes: [hole]},
        box('short', 'block', 'Short countertop piece', 'butcher block', [0.25, p.long, 0], [p.short, p.deep, 1.5]),
      ],
      views: [{view: 'top', title: 'COUNTERTOP FROM ABOVE. SINK RUN STARTS AT THE RIGHT EDGE OF THE SHORT PIECE', page: 1, dims: [
        {axis: 'x', at: [0, 2.925, 22.25, p.deep], side: 'below', group: false}, {axis: 'y', at: [0, p.cooktop, p.cooktop + 22.125, p.long, p.long + p.deep], side: 'left', group: false}]}],
      joints: [],
      steps: [
        {text: 'Start with the corner cabinet.', quote: 'q-7de0322d'},
        {text: 'Cut edges with a track saw for a straight cut.', quote: 'q-cd9c9370'},
        {text: 'Add cleats wherever an edge of the butcher block is not supported.', quote: 'q-ed1ffad3'},
        {text: 'Butcher block is 25″ deep to give 1″ of overhang.', quote: 'q-56482ba4'},
        {text: 'Oil finish after the sink cutout, but before installing the sink.', quote: 'q-ca65ea4f'},
      ],
      notes: [
        `The sink run is a third piece, 96″ x ${shopLength(p.deep)}, not drawn here. Mark its sink hole from the sink itself.`,
        `Cooktop hole as drawn: ${shopLength(19.325)} x ${shopLength(22.125)}.`,
      ],
      questions: [
        {between: ['block', 'block'], ask: 'The countertop needs 96″, 85-3/4″ and 13-1/4″ pieces, but the materials list has one 8′ and two 4′ butcher blocks. Which boards are bought, and is each joint made with glue and mending plates or with dominoes and pocket screws? OSE’s slides show both.', why: 'The 85-3/4″ piece cannot be cut from a 4′ board.', options: ['Glue and mending plates', 'Dominoes and pocket screws']},
        {ask: 'Which induction cooktop is bought for the kitchen, and is the 19-5/16″ by 22-1/8″ countertop hole right for it?', why: 'A hole cut too big cannot be undone.'},
        {ask: 'Is the butcher block finished with walnut stain and then mineral oil, or with Osmo top oil? OSE’s slides give both.', why: 'The finish has to be bought and is food contact.', options: ['Walnut stain, then mineral oil', 'Osmo top oil only', 'Walnut stain, then Osmo']},
      ],
    };
  },
};

// ---- Bathroom vanities ----
const VANITY = 'bathroom - vanity';
// One vanity with 2 or 4 doors. y 0 is the wall, z 0 the floor. x 0 is the right side as you face it.
function vanity(tag, where, {width: w, depth: d, height: h}, doors, o) {
  const m = [], opening = (w - 3 - 3.5 * (doors - 1)) / doors, start = i => 1.5 + i * (opening + 3.5);
  const at = p => p.map((v, i) => v + o[i]);
  const add = (id, role, name, stock, pos, size, more) => m.push(box(`${tag}-${id}`, `${role}${tag}`, `${name}, ${where}`, stock, at(pos), size, more));
  const split = doors === 4, bays = split ? [[0.75, (w - 0.75) / 2 - 0.75], [(w - 0.75) / 2 + 0.75, w - (w - 0.75) / 2 - 0.75]] : [[0.75, w - 0.75]];
  add('side', 'side', 'Side', '24″ edge-glued', [0, 0, 0], [0.75, d, h]);
  if (split) add('support', 'side', 'Middle support', '24″ edge-glued', [bays[1][0] - 0.75, 0, 0], [0.75, d, h]);
  bays.forEach(([x, l], n) => {
    add(`bottom-${n}`, 'bottom', 'Bottom', '24″ edge-glued', [x, 0, 1.5], [l, d, 0.75]);
    add(`back-${n}`, 'cleat', 'Back cleat', '2x2', [x, 0, h - 1.5], [l, 1.5, 1.5]);
  });
  const runners = split ? [3.75, bays[0][0] + bays[0][1] - 3.5, w / 2 + 0.5, w - 6.5] : [3.75, (3.75 + w - 6.5) / 2, w - 6.5];
  runners.forEach((x, n) => add(`runner-${n}`, 'runner', 'Runner under the bottom', '2x4', [x, 0, 0], [3.5, d, 1.5]));
  add('end-cleat', 'cleat', 'Left end cleat', '2x2', [w - 1.5, 1.5, h - 1.5], [1.5, d - 1.5, 1.5]);
  const front = (id, name, stock, x, z, fw, fh) => add(id, 'frame', name, stock, [x, d, z], [fw, 0.75, fh]);
  front('stile-left', 'Front end upright', '1x2 red oak', 0, 0, 1.5, h - 3.5);
  front('stile-right', 'Front end upright', '1x2 red oak', w - 1.5, 0, 1.5, h - 3.5);
  front('rail-top', 'Front top rail', '1x4 red oak', 0, h - 3.5, w, 3.5);
  for (let i = 0; i < doors; i++) {
    front(`rail-${i}`, 'Front bottom rail', '1x4 red oak', start(i), 0, opening, 3.5);
    if (i) front(`mid-${i}`, 'Front middle upright', '1x4 red oak', start(i) - 3.5, 0, 3.5, h - 3.5);
    // The bought doors: 22 x 28 downstairs, 13 x 28 upstairs.
    const dw = split ? 13 : 22, dx = start(i) - (split ? (i % 2 ? 0.75 : 0.5) : 0.5), y = d + 0.75, door = {bought: true, unit: `${tag}-door-${i}`};
    const part = (id, name, pos, size) => add(`door-${i}-${id}`, 'door', `Bought ${dw}″ x 28″ door: ${name}`, 'cabinet door', pos, size, door);
    part('left', 'side frame', [dx, y, 3], [2, 0.75, 28]);
    part('right', 'side frame', [dx + dw - 2, y, 3], [2, 0.75, 28]);
    part('low', 'cross frame', [dx + 2, y, 3], [dw - 4, 0.75, 2]);
    part('high', 'cross frame', [dx + 2, y, 29], [dw - 4, 0.75, 2]);
    part('panel', 'panel', [dx + 2, y, 5], [dw - 4, 0.5, 24]);
  }
  // Corner brackets: x, y, z and which corner of the triangle is square (left or right, back or front).
  const [r2, r3, r4] = [runners[1], runners[2], runners[3]], hi = h - 0.5;
  const brackets = split
    ? [[r3 + 3.5, d - 3, 1, 'lf'], [w - 4.5, d - 3, hi, 'rf'], [0.75, 1.5, hi, 'lb'], [bays[1][0], 1.5, hi, 'lb'], [r2 - 3, d - 3, 1, 'rf'], [bays[1][0], d - 3, hi, 'lf'], [w - 4.5, 1.5, hi, 'rb'], [0.75, d - 3, hi, 'lf'], [0.75, d - 3, 1, 'lf'], [0.75, 0, 1, 'lb'], [r4 + 3.5, d - 3, 1, 'lf']]
    : [[0.75, d - 3, hi, 'lf'], [0.75, d - 3, 1, 'lf'], [0.75, 1.5, hi, 'lb'], [0.75, 0, 1, 'lb'], [w - 4.5, 1.5, hi, 'rb'], [r2 - 3, d - 3, 1, 'rf'], [r2 + 3.5, d - 3, 1, 'lf'], [r3 + 3.5, d - 3, 1, 'lf'], [w - 4.5, d - 3, hi, 'rf']];
  brackets.forEach(([x, y, z, corner], n) => {
    const [x0, y0] = [x + o[0], y + o[1]], [sx, sy] = [corner[0] === 'l' ? x0 : x0 + 3, corner[1] === 'b' ? y0 : y0 + 3], [ox, oy] = [2 * x0 + 3 - sx, 2 * y0 + 3 - sy];
    m.push({id: `${tag}-bracket-${n}`, role: `bracket${tag}`, name: 'Corner bracket', stock: 'cabinet corner bracket', bought: true, along: 'z', from: z + o[2], thickness: 0.5, outline: [[sx, sy], [ox, sy], [sx, oy]]});
  });
  const top = [[0, h], [d + 1.25, h], [d + 1.25, h + 2], [0.75, h + 2], [0.75, h + 4.75], [0, h + 4.75]];
  m.push({id: `${tag}-top`, role: `top${tag}`, name: `Vanity top with backsplash, ${where}`, stock: 'bought vanity top', bought: true, along: 'x', from: o[0] - 0.5, thickness: w + 0.5, outline: top.map(([y, z]) => [y + o[1], z + o[2]])});
  return m;
}
const vanityRoles = tag => ['side', 'bottom', 'cleat', 'runner', 'frame', 'door', 'bracket', 'top'].map(r => r + tag);
const bathroom = {
  name: 'Bathroom Cabinets', sheet: 'build', house: {objects: VANITY, origin: [66.875, 125.375, 0.25]},
  materials: [
    {text: 'Two 22″ x 28″ unfinished oak recessed panel cabinet doors, for the downstairs vanity.', quote: 'q-da0ea2ef'},
    {text: 'Four 13″ x 28″ unfinished oak recessed panel cabinet doors, for the upstairs vanity.', quote: 'q-ac7210c4'},
  ],
  parameters: {
    width: param('Downstairs vanity width', 48.5, 47, 50, VANITY), width_up: param('Upstairs vanity width', 60.5, 59, 62, VANITY),
    depth: param('Cabinet depth behind the front frame', 20.75, 20.5, 21.5, VANITY), height: param('Cabinet height', 34, 33, 35, VANITY),
  },
  build(p) {
    const members = [...vanity('', 'downstairs', p, 2, [0, 0, 0]), ...vanity('2', 'upstairs', {...p, width: p.width_up}, 4, [1, 0, 122.625])];
    const views = [['', 'DOWNSTAIRS VANITY (49″)', p.width, 0, 1], ['2', 'UPSTAIRS VANITY (61″)', p.width_up, 1, 4]].flatMap(([tag, title, w, x, page]) => {
      const z = tag ? 122.625 : 0, xs = [...new Set(members.filter(m => m.role === `frame${tag}`).flatMap(m => [m.at[0], m.at[0] + m.size[0]]))].sort((a, b) => a - b);
      return [
        {view: 'back', roles: [`frame${tag}`], title: `${title}: FRONT FRAME`, page, dims: [{axis: 'x', at: xs, side: 'below', group: false}, {axis: 'z', at: [z, z + 3.5, z + p.height - 3.5, z + p.height], side: 'left', group: false}]},
        {view: 'top', roles: ['side', 'bottom', 'cleat', 'runner', 'bracket'].map(r => r + tag), title: `${title}: BOX FROM ABOVE. WALL AT THE BOTTOM OF THE DRAWING`, page: page + 1, dims: [{axis: 'x', at: [x, x + 0.75, x + w], side: 'below', group: false}, {axis: 'y', at: [0, p.depth], side: 'left', group: false}]},
        {view: 'back', roles: [`door${tag}`, `frame${tag}`, `top${tag}`], title: `${title}: DOORS AND TOP ON`, page: page + 2, dims: [{axis: 'x', at: [x - 0.5, x + w], side: 'below', group: false}]},
      ];
    });
    const say = {side: 'side', bottom: 'bottom', cleat: 'cleat', runner: 'runner', frame: 'front frame', door: 'door', bracket: 'corner bracket', top: 'vanity top'};
    for (const m of members) { const tag = m.role.endsWith('2') ? '2' : ''; m.roleName = `${say[m.role.slice(0, m.role.length - tag.length)]} (${tag ? 'upstairs' : 'downstairs'})`; }
    const each = tag => {
      const r = name => name + tag;
      return {
        joints: [
          {between: [r('door'), r('frame')], fastener: '1/2″ overlay concealed hinges', quote: 'q-2c0e2530'},
          {between: [r('frame'), r('side')], fastener: 'corner brackets', quote: 'q-28e8fecb'},
          {between: [r('bottom'), r('side')], fastener: 'corner brackets', quote: 'q-28e8fecb'},
        ],
        pairs: allPairs(vanityRoles(tag).filter(x => !x.startsWith('door') && !x.startsWith('top'))),
      };
    };
    const a = each(''), b = each('2');
    return {
      members, views, joints: [...a.joints, ...b.joints],
      steps: [
        {text: 'Base: edge-glued pine with runners underneath, cut to a precise dimension.', quote: 'q-3e738b8c'},
        {text: 'Side: edge-glued side with oak veneer pinned and glued.', quote: 'q-9fd71bcb'},
        {text: 'Front: assemble 6 oak pieces into the front frame, with a vertical in the middle (downstairs).', quote: 'q-b1594226'},
        {text: 'Put in the bottom, side, front and cleat, and connect them all using corner brackets.', quote: 'q-28e8fecb'},
        {text: 'Attach the faucet to the countertop, then install the countertop with silicone.', quote: 'q-323cad84'},
      ],
      notes: [
        'Buy the vanity tops: 49″ x 22″ downstairs, 61″ x 22″ upstairs.',
        'The oak veneer for the side is not in the cut list.',
      ],
      questions: [
        {between: [...a.pairs, ...b.pairs], ask: 'On both bathroom vanities, what joins the oak front frame pieces and the runners and cleats (glue, pocket screws or nails), and which screws go in the corner brackets?', why: 'The cabinets carry a sink.'},
        {between: [['door', 'frame'], ['door2', 'frame2']], ask: 'How many concealed hinges go on each bathroom vanity door?', why: 'They are bought with the doors.', options: ['2', 'Another number (say)']},
        {between: [['top', 'side'], ['top', 'frame'], ['top', 'cleat'], ['top', 'bracket'], ['top2', 'side2'], ['top2', 'frame2'], ['top2', 'cleat2'], ['top2', 'bracket2']], ask: 'Bathroom vanity tops: the house model hangs each top 1/2″ past the right side and flush at the back; OSE’s notes ask about even at the right and 1/2″ off the wall. Which is right, and is silicone all that holds it?', why: 'It sets where the drain and faucet lines land.'},
      ],
    };
  },
};

// ---- Closet shelves ----
const SHELVES = ' - shelf';
const shelves = {
  name: 'Shelves Or Closets', sheet: 'build', house: {objects: SHELVES, origin: [119.625, 5.875, 41]},
  parameters: {
    laundry: param('Laundry closet shelf width', 31.5, 30, 33, SHELVES), fridge: param('Fridge nook shelf width', 38.375, 36, 39, SHELVES),
    half: param('Middle laundry shelf above the lowest', 18, 16, 22, SHELVES), upper: param('Upper fridge shelf above the lower', 18, 14, 20, SHELVES),
  },
  build(p) {
    const top = 40, x = 36.75, f = 31.25;
    const laundry = (id, name, stock, y, z, d) => box(id, id.startsWith('top') ? 'laundry_top' : 'laundry', name, stock, [0, y, z], [p.laundry, d, 0.75]);
    const nook = (id, stock, at, z, d) => box(id, 'fridge', 'Fridge nook shelf board', stock, [at, 0, z], [d, p.fridge, 0.75], {roleName: 'fridge shelf board'});
    return {
      members: [
        laundry('low', 'Laundry bottom shelf', '1x24 edge-glued pine', 111.875, 0, 24),
        laundry('mid', 'Laundry middle shelf', '1x16 edge-glued pine', 99.5, p.half, 16),
        laundry('top-back', 'Laundry top shelf, back board', '1x24 edge-glued pine', 100.251, top, 24),
        laundry('top-front', 'Laundry top shelf, front board', '1x16 edge-glued pine', 124.25, top, 14.125),
        nook('nook-low-12', '1x12 edge-glued pine', x, f, 12), nook('nook-low-16', '1x16 edge-glued pine', x + 12, f, 16),
        nook('nook-high-12', '1x12 edge-glued pine', x, f + p.upper, 12), nook('nook-high-16', '1x16 edge-glued pine', x + 12, f + p.upper, 16),
      ],
      views: [
        {view: 'side', roles: ['laundry', 'laundry_top'], title: 'LAUNDRY CLOSET SHELVES FROM THE SIDE. HEIGHTS FROM THE BOTTOM SHELF', page: 1, dims: [
          {axis: 'z', at: [0, p.half, top], side: 'left', group: false}]},
        {view: 'top', roles: ['fridge'], title: 'FRIDGE NOOK SHELF FROM ABOVE. BOTH LEVELS ARE ALIKE', page: 2, dims: [{axis: 'x', at: [x, x + 12, x + 28], side: 'below', group: false}, {axis: 'y', at: [0, p.fridge], side: 'left', group: false}]},
        {view: 'front', roles: ['fridge'], title: 'FRIDGE NOOK SHELF HEIGHTS', page: 3, dims: [{axis: 'z', at: [f, f + p.upper], side: 'left', group: false}]},
      ],
      joints: [{between: ['fridge', 'fridge'], fastener: 'straight brackets with 3/4″ screws', count: '2 for each pair of boards', quote: 'q-a5bb3ef4', also: 'q-44dbff19'}],
      steps: [
        {text: 'Laundry: the bottom shelf clears the washer water supply and power outlet.', quote: 'q-6374a8bd'},
        {text: 'Space the second shelf half way up.', quote: 'q-8c03ec06'},
        {text: 'The top shelf caps the folding door: the door is 81″ high.', quote: 'q-a7bc1485'},
        {text: 'Fridge: measure so the first shelf is 72-1/4″ high, to fit 6′ fridges.', quote: 'q-5ae66db2'},
        {text: 'Use the wide shelf in back so it has an extra support point on the back wall.', quote: 'q-386d65ff'},
        {text: 'Use 4-screw brackets with 1/2″ screws, 2 per edge and one at the back: 5 for the rear fridge shelf and 4 for the front one.', quote: 'q-64198a11'},
        {text: 'The top fridge shelf needs double brackets.', quote: 'q-115d2cd7'},
      ],
      notes: [
        `Laundry boards are ${shopLength(p.laundry)} wide.`,
        'Notch the boards where the closet trim is in the way.',
      ],
      questions: [
        {between: ['laundry_top', 'laundry_top'], ask: 'Are the laundry closet shelves held on 1-1/2″ wood strips brad nailed to three walls, or on steel brackets? And what joins the two boards of the top shelf?', why: 'OSE’s slides show both ways.', options: ['Wood strips', 'Steel brackets']},
      ],
    };
  },
};

export const MODULES = {
  'ICHL-172': windowTrim,
  'ICHL-173': doorTrim,
  'ICHL-200': trimMap,
  'ICHL-185': kitchen,
  'ICHL-186': countertop,
  'ICHL-188': bathroom,
  'ICHL-189': shelves,
};

export const HELD = {
  'ICHL-194': {name: 'Interior Trim', questions: [
    {ask: 'Is Interior Trim (ICHL-194) the same job as the Interior Trim Map (ICHL-200) plus the window and door trim? If not, what does it cover?', why: 'Both are the same boards in the house model.'},
  ]},
  'ICHL-183': {name: 'Stained Trim', questions: [
    {ask: 'Is the stained interior trim finished with one coat of special walnut Minwax and one coat of varnish, as the materials list says for windows?', why: 'The stain and clear coat have to be bought before any trim goes up.', options: ['Yes', 'No (say what)']},
  ]},
};
