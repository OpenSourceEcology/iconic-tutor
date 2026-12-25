// Interior lining: the strips behind the utility channel, the channel covers, beadboard and drywall.
export const KEY = 'drywall-and-interior-sheathing';

const CHANNEL = '1/2 osb - utility channel';
const COVERS = 'beadboard - utility channel|beadboard - living room - back wall - bottom|beadboard - living room - front bottom';
const WALLS = 'beadboard - +living room - back wall / 3/8|3/8 beadboard - kitchen';
const STAIR = '/ 1/2 drywall - ';
const GARAGE = 'gypsum board - garage';

const box = (id, role, name, stock, at, size, roleName) => ({id, role, roleName, name, stock, at, size});
const shape = (id, role, name, stock, along, from, thickness, outline, roleName) => ({id, role, roleName, name, stock, along, from, thickness, outline});
// The points where a run from a to b is cut, when the seams fall at first, first + wide, first + 2 wide ...
function cuts(a, b, first, wide) {
  const at = [a];
  for (let s = first - Math.ceil((first - a) / wide) * wide; s < b - .5; s += wide) if (s > a + .5) at.push(s);
  return [...at, b];
}
const spans = at => at.slice(1).map((b, i) => [at[i], b]);
// Every pair of walls, for one question that covers whatever touches.
const everyPair = roles => roles.flatMap((a, i) => roles.slice(i).map(b => [a, b]));
const touching = (members, roles = [...new Set(members.map(m => m.role))]) => everyPair(roles).filter(([a, b]) => {
  const boxes = members.map(m => {
    const u = m.outline?.map(p => p[0]), v = m.outline?.map(p => p[1]);
    if (!m.outline) return {m, min: m.at, max: m.at.map((n, i) => n + m.size[i])};
    const i = 'xyz'.indexOf(m.along), [p, q] = [0, 1, 2].filter(n => n !== i), min = [], max = [];
    min[i] = m.from; max[i] = m.from + m.thickness; min[p] = Math.min(...u); max[p] = Math.max(...u); min[q] = Math.min(...v); max[q] = Math.max(...v);
    return {m, min, max};
  });
  return boxes.filter(x => x.m.role === a).some(x => boxes.filter(y => y.m.role === b && y.m !== x.m).some(y => {
    const o = [0, 1, 2].map(i => Math.min(x.max[i], y.max[i]) - Math.max(x.min[i], y.min[i]));
    return !o.some(n => n < -1 / 16) && o.filter(n => n > 1 / 16).length >= 2;
  }));
});

// A 3/8″ beadboard piece with its half-lap edges. It runs from a to b along x or y. `face` is where its back sits and
// `out` which way the room is. `lip` says which end of the wall has the back lip: the other end has the front lip.
// lapLow and lapHigh are the lap lengths, 0 for a square end. A `bevel` end has a sloped step.
function lapped({id, role, roleName, name, run, face, out, a, b, z, tall, lip, lapLow = .375, lapHigh = .375, bevel = ''}) {
  const L = b - a, deep = .375, mid = .1875, low = lapLow, high = lapHigh, points = [];
  if (lip === 'low') {
    points.push([0, 0]);
    if (high) { points.push([L - high, 0], [L - high, mid]); if (bevel !== 'high') points.push([L, mid]); points.push([L, deep]); } else points.push([L, 0], [L, deep]);
    if (low) points.push([low, deep], [low, mid], ...(bevel !== 'low' ? [[0, mid]] : [])); else points.push([0, deep]);
  } else {
    if (low) points.push([low, 0]); else points.push([0, 0]);
    points.push([L, 0]);
    if (high) { points.push([L, mid], [L - high, mid], [L - high, deep]); } else points.push([L, deep]);
    points.push([0, deep]);
    if (low) { if (bevel !== 'low') points.push([0, mid]); points.push([low, mid]); }
  }
  const outline = points.map(([u, d]) => run === 'x' ? [a + u, face + out * d] : [face + out * d, a + u]);
  return shape(id, role, name, '3/8 beadboard', 'z', z, tall, outline, roleName);
}

const COVER_WIDTH = {ask: 'How wide is the beadboard cover of the first floor utility channel: 12″ with a 1-1/8″ gap at the floor, as the house model draws it, or 13-1/8″, as OSE’s electrical notes say?', why: 'Every cover board is ripped to this width.', options: ['12″, as drawn', '13-1/8″', 'Another width (say what)']};

export const MODULES = {
  'ICHL-170': {
    name: 'Drywall + Utility Channel', sheet: 'layout',
    house: {objects: CHANNEL},
    parameters: {
      longest: {label: 'Longest strip', value: 96, min: 48, max: 96, source: {model: CHANNEL}},
      low: {label: 'Bottom strip width', value: 3.5, min: 2.5, max: 3.5, source: {model: CHANNEL}},
      high: {label: 'Top strip width', value: 1.5, min: 1, max: 1.5, source: {model: CHANNEL}},
      rise: {label: 'Top strip above bottom of bottom strip, first floor (1-1/2″ less upstairs)', value: 11.625, min: 9, max: 11.625, source: {model: CHANNEL}},
    },
    build({longest, low, high, rise}) {
      const members = [], walls = {};
      // cut: the end the full lengths start from. topEnd: where the top strip stops when it is not level with the bottom one.
      const run = (floor, role, name, axis, fixed, a, b, {cut = 'low', topEnd} = {}) => {
        const z = floor === 1 ? 0 : 122.625, up = floor === 1 ? rise : rise - 1.5;
        walls[role] = {role, name, axis, floor, fixed};
        for (const [dz, wide, end, label] of [[0, low, b, 'Bottom strip'], [up, high, topEnd ?? b, 'Top strip']]) {
          const parts = cuts(a, end, cut === 'low' ? a + longest : end - longest, longest);
          for (const [from, to] of spans(parts)) members.push(box(`${role}-${members.length + 1}`, role, label, '1/2 OSB',
            axis === 'x' ? [from, fixed, z + dz] : [fixed, from, z + dz], axis === 'x' ? [to - from, .5, wide] : [.5, to - from, wide], name));
        }
      };
      run(1, 'f1_front', 'first floor front wall', 'x', 5.5, 29.875, 184.375);
      run(1, 'f1_front', 'first floor front wall', 'x', 5.5, 188.125, 224);
      run(1, 'f1_front', 'first floor front wall', 'x', 5.5, 304.625, 522.5, {cut: 'high'});
      run(1, 'f1_back', 'first floor back wall', 'x', 186, 384.5, 522.5);
      run(1, 'f1_right', 'first floor right wall', 'y', 522, 6, 96);
      run(1, 'f1_right', 'first floor right wall', 'y', 522, 144, 186);
      run(1, 'f1_stair', 'under the stairs, nearer the front', 'x', 144.5, 196.375, 306.375, {topEnd: 319.375});
      run(1, 'f1_stair_back', 'under the stairs, nearer the back', 'x', 185.5, 196.375, 306.375, {topEnd: 312.375});
      run(2, 'u_front', 'upstairs front wall', 'x', 5.5, 5.5, 174.875, {cut: 'high'});
      run(2, 'u_front', 'upstairs front wall', 'x', 5.5, 180.75, 371.75, {cut: 'high'});
      run(2, 'u_front', 'upstairs front wall', 'x', 5.5, 376.875, 522, {cut: 'high'});
      run(2, 'u_corridor_a', 'upstairs corridor, the line 8′-3-1/2″ from the front', 'x', 99.5, 132.75, 138);
      run(2, 'u_corridor_a', 'upstairs corridor, the line 8′-3-1/2″ from the front', 'x', 99.5, 176.25, 185.125);
      run(2, 'u_corridor_a', 'upstairs corridor, the line 8′-3-1/2″ from the front', 'x', 99.5, 223.375, 372.25, {cut: 'high'});
      run(2, 'u_corridor_b', 'upstairs corridor, the line 11′-8″ from the front', 'x', 140, 189.75, 372.25);
      run(2, 'u_back_a', 'upstairs, the line 12′ from the front', 'x', 144, 315.25, 375.375);
      run(2, 'u_back', 'upstairs back wall', 'x', 186, 314.75, 522, {cut: 'high'});
      run(2, 'u_left', 'upstairs left wall', 'y', 5.5, 6, 111.125);
      run(2, 'u_132', 'upstairs wall 11′ from the left', 'y', 132.25, 99.5, 147.125);
      run(2, 'u_180', 'upstairs wall 15′ from the left', 'y', 180.25, 5.5, 94.875);
      run(2, 'u_314', 'upstairs wall 26′-2-3/4″ from the left', 'y', 314.75, 144, 186);
      run(2, 'u_371', 'upstairs wall 30′-11-3/4″ from the left', 'y', 371.75, 5.5, 94.875);
      run(2, 'u_right', 'upstairs right wall', 'y', 522, 5.5, 96.5);
      run(2, 'u_right', 'upstairs right wall', 'y', 522, 142.75, 186.5);

      // One elevation for each wall line, three or four to a page.
      const list = Object.values(walls), views = list.map((w, n) => {
        const mine = members.filter(m => m.role === w.role), i = w.axis === 'x' ? 0 : 1;
        const ends = [...new Set(mine.filter(m => m.name === 'Bottom strip').flatMap(m => [m.at[i], m.at[i] + m.size[i]]))];
        const z = [...new Set(mine.flatMap(m => [m.at[2], m.at[2] + m.size[2]]))];
        return {view: w.axis === 'x' ? 'front' : 'side', roles: [w.role], title: `${w.name.toUpperCase()}, ${w.axis === 'x' ? 'SEEN FROM THE FRONT' : 'FRONT AT THE LEFT'}`, page: 1 + Math.floor(n / 4),
          dims: [{axis: w.axis, at: ends, side: 'below', group: false}, {axis: 'z', at: z, side: 'left', group: false}]};
      });
      return {
        members, views,
        joints: [],
        steps: [],
        notes: [
          'These 1/2″ strips go on the wall framing behind the utility channel. The cover boards are on the Utility Channel Closure sheet.',
          'Sizes along a wall are lengths of the bottom strip. Under the stairs the top strip runs further: see the cut list.',
          'Heights on the first floor start at the slab. Upstairs they start at the second floor.',
        ],
        questions: [
          {between: touching(members), ask: 'What are the strips behind the utility channel: 1/2″ OSB, 1-1/2″ and 3-1/2″ wide, as the house model draws them, or 1x2 on top and 1x4 below, as OSE’s channel notes and materials list say?', why: 'It sets what is bought and how far the cover stands off the wall.', options: ['1/2″ OSB, as drawn', '1x2 on top and 1x4 below', 'Something else (say what)']},
          {between: touching(members), ask: 'What fastens the utility channel strips to the studs, and how many at each stud?', why: 'The channel cover is screwed to these strips.'},
        ],
      };
    },
  },

  'ICHL-196': {
    name: 'Utility Channel Closure', sheet: 'layout',
    house: {objects: COVERS},
    parameters: {
      wide: {label: 'Cover width', value: 12, min: 10, max: 12, source: {model: COVERS}},
      gap: {label: 'Cover above the floor', value: 1.125, min: 0, max: 1.125, source: {model: COVERS}},
      longest: {label: 'Cover board face width', value: 48, min: 32, max: 48, source: {model: COVERS}},
    },
    build({wide, gap, longest}) {
      const members = [], names = {front: 'front wall cover', right: 'right wall cover', back: 'back wall cover'};
      const piece = (role, run, face, out, a, b, lip, more = {}) => members.push(lapped({id: `${role}-${members.length + 1}`, role, roleName: names[role], name: 'Channel cover', run, face, out, a, b, z: gap, tall: wide, lip, ...more}));
      const plain = (role, at, size) => members.push(box(`${role}-${members.length + 1}`, role, 'Channel cover', '3/8 beadboard', at, size, names[role]));
      // A run of boards with a seam every `longest`, each lapped over the next. The two outside ends are square.
      const run = (role, along, face, out, a, b, first, lip) => {
        const parts = spans(cuts(a, b, first, longest));
        parts.forEach(([from, to], i) => piece(role, along, face, out, from, i < parts.length - 1 ? to + .375 : to, lip,
          {lapLow: i ? .375 : 0, lapHigh: i < parts.length - 1 ? .375 : 0}));
      };
      plain('front', [5.5, 5.5, gap], [23.625, .375, wide]);
      // Front wall: three runs, broken by the patio door and the wall beside the refrigerator. Seams line up every `longest` from 4′-3/8″.
      const front = (a, b, lows, highs) => {
        const parts = spans(cuts(a, b, 48.375, longest));
        parts.forEach(([from, to], i) => piece('front', 'x', 6, 1, from, i < parts.length - 1 ? to + .375 : to, 'low',
          {lapLow: i ? .375 : lows, lapHigh: i < parts.length - 1 ? .375 : highs}));
      };
      front(29.875, 184.375, 0, 0);
      front(188.125, 224, 0, 0);
      front(304, 521.998, 0, 0);
      piece('right', 'y', 522, -1, 6.375, 48.625, 'low', {lapLow: 0});
      piece('right', 'y', 522, -1, 48.25, 96.375, 'low', {lapHigh: .125});
      plain('right', [521.626, 142.75, gap], [.375, 43.25, wide]);
      plain('back', [383.25, 186.125, gap], [1.25, .375, wide]);
      run('back', 'x', 186, -1, 384.001, 521.623, 431.251, 'high');
      return {
        members,
        views: [
          {view: 'front', roles: ['front'], title: '1. FRONT WALL COVERS, SEEN FROM THE FRONT', page: 1, dims: [{axis: 'x', at: [5.5, 29.125, 29.875, 184.375, 188.125, 224, 304, 521.998], side: 'below', group: false}, {axis: 'z', at: [0, gap, gap + wide], side: 'left', group: false}]},
          {view: 'back', roles: ['back'], title: '2. BACK WALL COVERS, DRAWN AS SEEN THROUGH THE HOUSE FROM THE FRONT', page: 2, dims: [{axis: 'x', at: [383.25, 521.623], side: 'below'}, {axis: 'z', at: [0, gap, gap + wide], side: 'left', group: false}]},
          {view: 'side', roles: ['right'], title: '3. RIGHT WALL COVERS, FRONT AT THE LEFT', page: 2, dims: [{axis: 'y', at: [6.375, 96.375, 142.75, 186], side: 'below', group: false}, {axis: 'z', at: [0, gap, gap + wide], side: 'left', group: false}]},
        ],
        joints: [],
        steps: [{text: 'Put the utility channel on as a last step, held with trim screws so it is removable.', quote: 'q-016ba34d'}],
        notes: [
          'These are the first floor covers on the front, back and right walls of the living room.',
          'Each board laps 3/8″ over the next. The cut length includes the lap.',
          'The front wall board at the left corner sits flat on the wall, with no strips behind it.',
        ],
        questions: [
          COVER_WIDTH,
          {between: touching(members), ask: 'Which trim screw holds the utility channel cover to its strips, how far apart, and into both the top and bottom strip?', why: 'The cover has to come off to reach the wires without splitting the beadboard.'},
        ],
      };
    },
  },

  'ICHL-175': {
    name: 'Beadboard', sheet: 'layout',
    house: {objects: WALLS, only: s => s.at[2] > 2 || s.at[0] < 116},
    parameters: {
      sheet: {label: 'Sheet face width', value: 48, min: 32, max: 48, source: {model: WALLS}},
      tall: {label: 'Main sheet height', value: 96, min: 84, max: 96, source: {model: WALLS}},
      top: {label: 'Top piece height', value: 12, min: 6, max: 12, source: {model: WALLS}},
      left_end: {label: 'Kitchen left wall, end of the beadboard from the front', value: 112.25, min: 100, max: 116, source: {model: WALLS}},
      back_end: {label: 'Kitchen back wall, right end from the left', value: 115.75, min: 108, max: 120, source: {model: WALLS}},
      living_end: {label: 'Living room back wall, right end from the left', value: 522.498, min: 500, max: 540, source: {model: WALLS}},
    },
    build({sheet, tall, top, left_end, back_end, living_end}) {
      const base = 13.125, over = base + tall + .75, members = [];
      const names = {left: 'kitchen left wall', kitchen_back: 'kitchen back wall', turn: 'short return wall', living_back: 'living room back wall'};
      // The three rows of a kitchen wall: the sheet, the 12″ bottom piece and the strip on top.
      const row = {main: ['Wall sheet', base, tall], low: ['Bottom piece', 1.125, 12], top: ['Top piece', over, top]};
      const piece = (role, which, run, face, out, a, b, lip, more) => {
        const [name, z, high] = row[which];
        members.push(lapped({id: `${role}-${members.length + 1}`, role, roleName: names[role], name, run, face, out, a, b, z, tall: high, lip, ...more}));
      };
      // Each board reaches 3/8″ past its seam to lap the next one.
      const wall = (role, which, run, face, out, a, b, first, lip, ends, bevels = []) => {
        const parts = spans(cuts(a, b, first, sheet));
        parts.forEach(([from, to], i) => piece(role, which, run, face, out, from, i < parts.length - 1 ? to + .375 : to, lip,
          {lapLow: i ? .375 : ends[0], lapHigh: i < parts.length - 1 ? .375 : ends[1], bevel: bevels[i] ?? ''}));
      };
      wall('left', 'main', 'y', 5.5, 1, 5.875, left_end, 47.25, 'high', [0, 0], ['', 'low']);
      wall('left', 'low', 'y', 5.5, 1, 5.875, left_end, 47.25, 'high', [0, 0]);
      // The top strip of the left wall stops after the second board.
      wall('left', 'top', 'y', 5.5, 1, 5.875, 95.625, 47.25, 'high', [0, .375]);
      wall('kitchen_back', 'main', 'x', 117, -1, 5.875, back_end, 53.875, 'high', [.375, 0], ['low', 'low']);
      wall('kitchen_back', 'low', 'x', 117, -1, 5.875, back_end, 53.875, 'high', [.375, 0]);
      const turn = (which, z) => {
        const [name, , high] = row[which];
        members.push(box(`turn-${members.length + 1}`, 'turn', name, '3/8 beadboard', [115.375, 103.125, z], [.375, 13.5, high], names.turn));
      };
      turn('low', 1.125); turn('main', base); turn('top', base + tall);
      wall('living_back', 'main', 'x', 186.5, -1, 383.25, living_end, 431.251, 'high', [.375, 0], ['low', 'low']);
      return {
        members,
        views: [
          {view: 'side', roles: ['left'], title: '1. KITCHEN LEFT WALL, FRONT AT THE LEFT', page: 1, dims: [{axis: 'y', at: cuts(5.875, left_end, 47.25, sheet), side: 'below', group: false}, {axis: 'z', at: [1.125, base, base + tall, over, over + top], side: 'left', group: false}]},
          {view: 'front', roles: ['kitchen_back'], title: '2. KITCHEN BACK WALL, FROM THE KITCHEN', page: 2, dims: [{axis: 'x', at: cuts(5.875, back_end, 53.875, sheet), side: 'below', group: false}, {axis: 'z', at: [1.125, base, base + tall], side: 'left', group: false}]},
          {view: 'side', roles: ['turn'], title: '3. SHORT RETURN AT THE RIGHT END OF THE KITCHEN BACK WALL', page: 2, dims: [{axis: 'y', at: [103.125, 116.625], side: 'below'}, {axis: 'z', at: [1.125, base, base + tall, base + tall + top], side: 'right', group: false}]},
          {view: 'front', roles: ['living_back'], title: '4. LIVING ROOM BACK WALL, FROM THE ROOM', page: 3, dims: [{axis: 'x', at: cuts(383.25, living_end, 431.251, sheet), side: 'below', group: false}, {axis: 'z', at: [base, base + tall], side: 'left'}]},
        ],
        joints: [],
        materials: [{text: '2″ 15 ga finish nails, the main beadboard fastening.', quote: 'q-53a62c77'}],
        steps: [
          {text: 'Mark the stud locations at the top and bottom before you put up the beadboard. Use the beadboard grooves to line up the nails.', quote: 'q-37d8e1c3'},
          {text: 'Start and end the beadboard on a stud.', quote: 'q-6b8ede7d'},
          {text: 'Cut down the corner panels. Do not start a full sheet at a corner: you will miss the stud.', quote: 'q-4e5c269c'},
          {text: 'Never nail where there are wires.', quote: 'q-eefcd013'},
        ],
        notes: [
          'This sheet covers the first floor kitchen walls and the living room back wall. The front and right walls, with the windows and doors, are not on it.',
          'The 12″ boards along the floor of the living room back wall are on the Utility Channel Closure sheet.',
          'Each board laps 3/8″ over the next. The cut length includes the lap.',
        ],
        questions: [
          {between: [...touching(members)], ask: 'On the first floor kitchen and living room beadboard, how far apart are the 2″ finish nails along the top and bottom, at the seams and up each stud?', why: 'It holds the beadboard flat and on the studs.'},
          COVER_WIDTH,
        ],
      };
    },
  },

  'ICHL-303': {
    name: 'Drywall', sheet: 'layout',
    house: {objects: STAIR},
    parameters: {
      sheet: {label: 'Drywall sheet width', value: 48, min: 36, max: 48, source: {model: STAIR}},
      tall: {label: 'Full sheet height', value: 96, min: 84, max: 96, source: {model: STAIR}},
      back_end: {label: 'Back wall, right end from the left of the house', value: 383.25, min: 372, max: 396, source: {model: STAIR}},
      clear: {label: 'Stair space, front to back (width of the sloped strips)', value: 40.75, min: 36, max: 40.75, source: {model: STAIR}},
      lower: {label: 'Lower sloped strip length', value: 46.25, min: 40, max: 46.25, source: {model: STAIR}},
    },
    build({sheet, tall, back_end, clear, lower}) {
      const base = 13.125, stock = '1/2 drywall', members = [];
      const names = {back: 'back wall under the stairs', side: 'front wall under the stairs', header: 'piece above the door', pony: 'pony wall', soffit: 'sloped strip under the stringer'};
      const add = (role, name, at, size) => members.push(box(`${role}-${members.length + 1}`, role, name, stock, at, size, names[role]));
      for (const [a, b] of spans(cuts(194.75, back_end, 240, sheet))) { add('back', 'Bottom piece', [a, 186, 1.125], [b - a, .5, 12]); add('back', 'Wall sheet', [a, 186, base], [b - a, .5, tall]); }
      // The front face of the stair space. The third sheet is notched for the stair.
      const seams = [194.75, 239.25, 287.25, 335.25];
      for (const [a, b] of spans(seams)) add('side', 'Bottom piece', [a, 144, 1.125], [b - a, .5, 12]);
      for (const [a, b] of spans(seams.slice(0, 3))) add('side', 'Wall sheet', [a, 144, base], [b - a, .5, tall]);
      members.push(shape('side-notched', 'side', 'Notched wall sheet', stock, 'y', 144, .5, [[335.25, base], [335.25, 37.5], [312.75, 37.5], [312.75, base + tall], [287.25, base + tall], [287.25, base]], names.side));
      add('side', 'End strip', [335.25, 144, 1.125], [3, .5, 36.375]);
      add('header', 'Piece above the door', [194.75, 144.5, 81.5], [.5, 41.5, 24.25]);
      add('pony', 'Pony wall piece', [306, 145, 0], [.5, 40.5, 20]);
      // Two strips that follow the underside of the stair, one straight run cut in two.
      const run = 75.855, fall = 58.839, long = Math.hypot(run, fall), cos = run / long, sin = fall / long;
      const slope = (id, x, z, length) => members.push(shape(id, 'soffit', 'Sloped strip', stock, 'y', 144.875, clear,
        [[x, z], [x + length * cos, z - length * sin], [x + length * cos + .306, z - length * sin + .395], [x + .306, z + .395]], names.soffit));
      slope('soffit-upper', 193, 107.5, 96);
      slope('soffit-lower', 268.875, 48.625, lower);
      const roles = ['back', 'side', 'header', 'pony', 'soffit'];
      return {
        members,
        views: [
          {view: 'front', roles: ['back'], title: '1. BACK WALL UNDER THE STAIRS, SEEN FROM THE FRONT', page: 1, dims: [{axis: 'x', at: cuts(194.75, back_end, 240, sheet), side: 'below', group: false}, {axis: 'z', at: [0, 1.125, base, base + tall], side: 'left', group: false}]},
          {view: 'front', roles: ['side'], title: '2. FRONT WALL UNDER THE STAIRS, SEEN FROM THE FRONT', page: 2, dims: [{axis: 'x', at: [...seams, 338.25], side: 'below', group: false}, {axis: 'x', at: [287.25, 312.75, 335.25], side: 'above', group: false}, {axis: 'z', at: [0, 1.125, base, 37.5, base + tall], side: 'left', group: false}]},
          {view: 'front', roles: ['soffit'], title: '3. SLOPED STRIPS UNDER THE STRINGER, SEEN FROM THE FRONT', page: 3, dims: [{axis: 'x', at: [193, 268.875, 268.875 + lower * cos], side: 'below', group: false}, {axis: 'z', at: [48.625 - lower * sin, 48.625, 107.5], side: 'left', group: false}]},
          {view: 'side', roles: ['header', 'pony'], title: '4. PIECE ABOVE THE DOOR AND PONY WALL PIECE, FRONT AT THE LEFT', page: 3, dims: [{axis: 'y', at: [144.5, 186], side: 'below'}, {axis: 'z', at: [0, 20, 81.5, 105.75], side: 'left', group: false}]},
        ],
        joints: [],
        steps: [{text: 'Install the bottom piece first, so the top drywall can sit on it.', quote: 'q-4ae309ae'}],
        notes: [
          'This is the 1/2″ drywall under the stairs. The garage wall is on the Garage Drywall Firewall sheet.',
          `The sloped strips are 1/2″ drywall, ${clear}″ front to back. The upper one is 96″ long and the lower one ${lower}″, measured along the slope.`,
          'Heights under the stairs start at the slab. The pony wall piece stands on it.',
        ],
        questions: [
          {between: everyPair(roles), ask: 'What fastens the 1/2″ drywall under the stairs, including the sloped strips under the stringer, and how far apart at edges and in the field? OSE’s hangar sheets use 1-1/4″ coarse drywall screws, 8″ at edges and 16″ in the field.', why: 'The house notes do not give a drywall screw or spacing.', options: ['Same as the hangar sheets', 'Something else (say what)']},
          {between: everyPair(roles), ask: 'Under the stairs, where beadboard covers the drywall, are the drywall seams, corners and screw heads taped and mudded, or left bare?', why: 'It decides whether the drywall closes off fire under the stairs.'},
        ],
      };
    },
  },

  'ICHL-294': {
    name: 'Garage Drywall Firewall', sheet: 'layout',
    house: {objects: GARAGE},
    parameters: {
      height: {label: 'Top of the drywall above the floor', value: 104, min: 96, max: 108, source: {model: GARAGE}},
      floor_gap: {label: 'Gap above the floor', value: 0, min: 0, max: .75, source: {quote: 'q-76350295'}},
      door_from: {label: 'Door opening starts, from the front of the house', value: 100.5, min: 98, max: 108, source: {model: GARAGE}},
      door_wide: {label: 'Door opening width', value: 38.25, min: 36, max: 40, source: {model: GARAGE}},
      door_top: {label: 'Door opening height', value: 82, min: 80, max: 84, source: {model: GARAGE}},
    },
    build({height, floor_gap, door_from, door_wide, door_top}) {
      const members = [], stock = '1/2 gypsum board';
      const add = (role, name, y, z, wide, high) => members.push(box(`${role}-${members.length + 1}`, role, name, stock, [528.5, y, z], [.5, wide, high], role === 'sheet' ? 'garage wall sheet' : 'piece above the door'));
      for (const [a, b] of spans(cuts(-42.5, door_from, 5.5, 48))) add('sheet', 'Wall sheet', a, floor_gap, b - a, height - floor_gap);
      add('header', 'Above the door', door_from, door_top, door_wide, height - door_top);
      add('sheet', 'Wall sheet', door_from + door_wide, floor_gap, 186.5 - door_from - door_wide, height - floor_gap);
      const all = [['sheet', 'sheet'], ['sheet', 'header']];
      return {
        members,
        views: [{view: 'side', title: 'GARAGE SIDE OF THE HOUSE WALL, SEEN FROM THE GARAGE, DRAWN WITH THE FRONT AT THE LEFT', openings: [{from: [door_from, 0], to: [door_from + door_wide, door_top]}], dims: [
          {axis: 'y', at: [...cuts(-42.5, door_from, 5.5, 48), door_from + door_wide, 186.5], side: 'below', group: false}, {axis: 'z', at: [...new Set([0, floor_gap, door_top, height])], side: 'left', group: false}]}],
        joints: [],
        steps: [
          {text: 'Use full sheets everywhere but above the door.', quote: 'q-3b844f14'},
          {text: 'Make wall penetrations only after the garage beadboard is installed, through beadboard, drywall and OSB at once.', quote: 'q-3c533d60'},
        ],
        notes: [
          'This drywall is the firewall between the garage and the house.',
          'Garage beadboard goes over the drywall.',
        ],
        questions: [
          {between: all, ask: 'On the garage side of the wall between the garage and the house: what gypsum board is it (thickness, regular or fire-rated type, one layer or two, and which sheet length for the 8′-8″ height), and does it go ¾″ above the floor, as OSE’s garage notes say, or down to the floor as the house model draws it?', why: 'It is the fire separation between the garage and the house.'},
          {between: all, ask: 'What fastens the gypsum board on the garage wall of the house to the OSB and studs, and how far apart?', why: 'It holds up the fire separation.'},
          {between: all, ask: 'How is the garage fire separation closed: are seams and screw heads taped and mudded, what seals outlet and wire holes, and does the garage ceiling get drywall too?', why: 'An open seam or hole lets fire and fumes into the house.'},
        ],
      };
    },
  },
};

export const HELD = {
  'ICHL-243': {name: 'Interior Sheathing', questions: [
    {ask: 'Is Interior Sheathing the same job as Beadboard (the 3/8″ beadboard on the inside walls), or a separate layer under the beadboard or drywall? If separate, which walls get it and what is it?', why: 'The house model draws no other layer to build from.'},
  ]},
};
