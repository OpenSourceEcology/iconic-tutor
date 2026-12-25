// Vinyl siding, J-channel, house corner and back wall trim, window trim, terrace railing sheathing and trellis
// corner boards. See docs/assembly-format.md.
export const KEY = 'siding-and-exterior-trim';

const param = (label, value, min, max, model) => ({label, value, min, max, source: {model}});
const board = (id, role, roleName, name, stock, at, size) => ({id, role, roleName, name, stock, at, size});
// Every pair of the roles that can meet, each role with itself included.
const pairs = roles => roles.flatMap((a, i) => roles.slice(i).map(b => [a, b]));
// Sticks of stock from the start of a run, each lapping the one before it. A lap of 0 butts them.
function sticks(from, to, stick, lap = 0) {
  const out = [];
  for (let at = from; ; at += stick - lap) {
    out.push([at, Math.min(at + stick, to)]);
    if (at + stick >= to - 0.01) return out;
  }
}

// Vinyl J-channel cross-section: [across, from the closed side toward the open side; out from the wall face].
const J = [[0.062, 0.062], [1.75, 0.062], [1.75, 0], [0, 0], [0, 1], [1, 1], [1, 0.938], [0.062, 0.938]];

const SIDING = 'lap siding', CHANNEL = 'j-channel - ', TRIM = 'house corner|house back / ';
const WINDOW = '(1st|2st) window trim', RAIL = 'terrace sheathing|2st terrace - ext sheathing', CORNER = 'trellis - (front|back)-(left|right) corner';

// The same words as the trellis sheet, so it is asked once.
const TRELLIS_TRIM = {ask: 'On the trellis, are the trim boards fixed with the 1-1/2″ siding nails, or with #8 deck screws from the back? The materials list has both. How far apart?', why: 'The trim hangs high over people.'};

export const MODULES = {
  'ICHL-082': {
    name: 'Siding', sheet: 'layout', house: {objects: SIDING, origin: [7.125, -1, 0]},
    parameters: {
      width: param('Width of the bay', 214.125, 24, 240, SIDING),
      courses: param('Number of courses drawn', 9, 1, 48, SIDING),
      exposure: param('Height of each course', 5, 4, 5, SIDING),
    },
    build({width, courses, exposure}) {
      const n = Math.round(courses);
      return {
        members: Array.from({length: n}, (_, i) => ({...board(`course-${i + 1}`, 'course', 'siding course', 'Siding course', 'vinyl siding', [0, 0, i * exposure], [width, 0.5, exposure]), area: true})),
        views: [{view: 'front', title: 'FRONT WALL, LEFT OF THE FRONT DOOR. THE BOTTOM COURSES', dims: [
          {axis: 'x', at: [0, width], side: 'below'}, {axis: 'z', at: Array.from({length: n + 1}, (_, i) => i * exposure), side: 'left'}]}],
        joints: [],
        steps: [
          {text: 'Hang a string line from the top.', quote: 'q-96687081'},
          {text: 'Use a string line for the starter strip, then mount the first row of vinyl.', quote: 'q-b7ec20f0'},
          {text: 'Leave 1/4″ between starter strips, and 1/4″ to the edge of the J-channel at the side.', quote: 'q-2fb7ee57'},
          {text: 'Where lengths join, overlap at least 1″, and add 3/8″ on a hot day.', quote: 'q-8e88aff6'},
          {text: 'Separate the joints by 3 rows.', quote: 'q-2bd6060b'},
        ],
        notes: [
          `Each course starts ${exposure}″ above the one below. Carry on the same way up the wall.`,
          'The drawing shows the bottom courses of one bay only. Each course is drawn as one run.',
        ],
        questions: [
          {ask: 'Which vinyl siding goes on the house: the Harbor Ridge double 4″ in 12′-6″ lengths on the materials list, or the 5″ lap siding in the house model?', why: 'It sets the course height, the order and where the lengths lap.', options: ['Double 4″, from the materials list', '5″ lap, as modeled']},
          {between: ['course', 'course'], ask: 'Which nails hold the vinyl siding on the house walls, the 2″ or the 2-1/4″ siding nails on the materials list, how far apart, and must they land in studs?', why: 'Siding nailed wrong buckles or blows off.'},
          {ask: 'How is the top row of vinyl siding finished under the roof edge: with undersill trim, or held with silicone caulk?', why: 'The cut top row has nothing to hook into.', options: ['Undersill trim', 'Silicone caulk']},
        ],
      };
    },
  },

  'ICHL-274': {
    name: 'J-Channel', sheet: 'layout',
    // Each channel in the house model also has a thin strip inside its front lip. It is part of the bought channel.
    house: {objects: CHANNEL, origin: [-1.5, -1.5, 0], only: s => { const [a, b] = [...s.size].sort((p, q) => p - q); return !(a < 0.2 && b < 0.3); }},
    parameters: {
      length: param('House length, outside the sheathing', 529, 529, 576, CHANNEL),
      width: param('House width, outside the sheathing', 193, 193, 216, CHANNEL),
      top: param('Top of the channel above the slab', 243.125, 240, 250, CHANNEL),
      stick: param('Longest J-channel', 120, 96, 150, CHANNEL),
      lap: param('Lap between lengths', 1, 1, 2, CHANNEL),
    },
    build({length, width, top, stick, lap}) {
      const members = [], count = {};
      // Wall faces, measured from the model's front left corner. out points away from the house.
      const walls = {
        front: {along: 'x', face: 1, out: -1}, back: {along: 'x', face: 1 + width, out: 1},
        left: {along: 'y', face: 1, out: -1}, right: {along: 'y', face: 1 + length, out: 1},
      };
      const add = (wall, kind, along, run, outline, name) => {
        const role = `${wall}_${kind}`, i = count[role] = (count[role] ?? 0) + 1;
        members.push({id: `${role}-${i}`, role, roleName: `${wall} wall ${name.toLowerCase()}`, name, stock: 'J-channel', along, from: run[0], thickness: run[1] - run[0], outline});
      };
      // An upright channel. web is its closed side along the wall, open is +1 or -1 toward the siding.
      const upright = (wall, web, open, z0, z1) => {
        const w = walls[wall];
        const outline = J.map(([t, d]) => { const u = web + open * t, v = w.face + w.out * d; return w.along === 'x' ? [u, v] : [v, u]; });
        for (const run of sticks(z0, z1, stick, lap)) add(wall, 'upright', 'z', run, outline, 'Upright J-channel');
      };
      // A channel along a wall, open downward, with its closed side at height z.
      const head = (wall, from, to, z, open = -1) => { // over a door the channel opens upward
        const w = walls[wall];
        for (const run of sticks(from, to, stick, lap)) add(wall, 'head', w.along, run, J.map(([t, d]) => [w.face + w.out * d, z + open * t]), 'Top J-channel');
      };
      const end = 1 + length; // the house's far end and back, before the corner trim is taken off
      // Front: between the corner trim, with the door.
      upright('front', 8.25, 1, 0, top); upright('front', end - 7.25, -1, 0, top);
      head('front', 8.25, end - 7.25, top);
      upright('front', 222.875, -1, 0, 99.75); upright('front', 308.25, 1, 0, 99.75); head('front', 221.125, 310, 98, 1);
      // Back: four bays between the corner trim and the three upright boards.
      const boards = [68.25, 220, 371.75], bays = [[7.5, boards[0]], [boards[0] + 7.25, boards[1]], [boards[1] + 7.25, boards[2]], [boards[2] + 7.25, length - 5.5]];
      for (const [a, b] of bays) { upright('back', a, 1, 0, top); upright('back', b, -1, 0, top); head('back', a, b, top); }
      // End walls. The right wall starts on the garage deck.
      const sideEnd = width - 8;
      upright('left', 7.5, 1, 0, top); upright('left', sideEnd + 1.75, -1, 0, top); head('left', 7.5, sideEnd + 1.75, top);
      upright('right', 7.5, 1, 117.375, top); upright('right', sideEnd + 1.75, -1, 117.375, top); head('right', 7.5, sideEnd + 1.75, top);
      upright('right', 96.5, -1, 117.125, 211.875); upright('right', 145.75, 1, 117.125, 211.875); head('right', 94.75, 147.5, 210.125, 1);
      const roles = [...new Set(members.map(m => m.role))], mine = wall => roles.filter(r => r.startsWith(wall));
      return {
        members,
        views: [
          {view: 'front', roles: mine('front'), title: 'FRONT WALL, SEEN FROM OUTSIDE', dims: [{axis: 'x', at: [8.25, 221.125, 310, end - 7.25], side: 'below', group: false}, {axis: 'z', at: [0, 99.75, top], side: 'left', group: false}]},
          {view: 'back', roles: mine('back'), page: 2, title: 'BACK WALL, SEEN FROM OUTSIDE', dims: [{axis: 'x', at: bays.flat(), side: 'below', group: false}, {axis: 'z', at: [0, top], side: 'left'}]},
          {view: 'side', roles: mine('left'), page: 3, title: 'LEFT END WALL. FRONT OF THE HOUSE AT THE LEFT', dims: [{axis: 'y', at: [7.5, sideEnd, sideEnd + 1.75], side: 'below', group: false}, {axis: 'z', at: [0, top], side: 'left'}]},
          {view: 'side', roles: mine('right'), page: 4, title: 'RIGHT END WALL, ABOVE THE GARAGE DECK. FRONT OF THE HOUSE AT THE LEFT', dims: [{axis: 'y', at: [7.5, 94.75, 147.5, sideEnd + 1.75], side: 'below', group: false}, {axis: 'z', at: [117.125, 211.875, top], side: 'left', group: false}]},
        ],
        joints: [],
        steps: [
          {text: 'Put the J-channel on at the bottom first. Finish the top of the house later to save a trip to the roof.', quote: 'q-b8815740'},
          {text: 'Trim the top of the bottom J-channel where they overlap.', quote: 'q-27c7d4f9'},
        ],
        notes: [
          'Buy J-channel and cut it. The closed side goes against the trim or the door, and the open side takes the siding.',
          `Lengths lap ${lap}″.`,
          'The top of the top channel is 243-1/8″ above the slab.',
        ],
        questions: [
          {ask: 'What size J-channel is bought for the house walls: the ABTCO 5/8″ on the materials list, or the 3/4″ in the house model?', why: 'The siding has to fit inside it.', options: ['5/8″', '3/4″']},
          {between: pairs(roles).filter(([a, b]) => a.split('_')[0] === b.split('_')[0]), ask: 'What fastens the J-channel on the house walls, how far apart, and how is it cut where the top run meets an upright at a corner or over a door?', why: 'Water behind the siding runs down the channel and can get into the wall.'},
        ],
      };
    },
  },

  'ICHL-084': {
    name: 'Exterior Trim', sheet: 'build', house: {objects: TRIM, origin: [-1.25, -2, 0]},
    parameters: {
      length: param('House length, outside the sheathing', 529, 480, 576, TRIM),
      width: param('House width, outside the sheathing', 193, 168, 216, TRIM),
      top: param('Top of the trim above the slab', 243.125, 240, 250, TRIM),
      stick: param('Longest corner board', 192, 168, 192, TRIM),
      back_stick: param('Longest back wall board', 120, 96, 120, TRIM),
      deck: param('Garage deck height at the right end wall', 117.375, 112, 120, TRIM),
      upper: param('Start of the upper corner boards over the garage', 153, 146, 160, TRIM),
    },
    build({length, width, top, stick, back_stick, deck, upper}) {
      const T = 0.75, W = 7.25, x1 = 0.75 + length, y1 = 1.5 + width; // the right end and back wall faces
      const members = [];
      const piece = (id, role, roleName, name, stock, at, size) => members.push(board(id, role, roleName, name, stock, at, size));
      const face = (wall, id, x, y, z, h) => piece(id, `${wall}_face`, `${wall} wall corner board`, 'Corner board', '1x8', [x, y, z], [W, T, h]);
      const end = (wall, id, x, y, z, h) => piece(id, `${wall}_end`, `${wall} end wall corner board`, 'Corner board', '1x8', [x, y, z], [T, W, h]);
      // The three full height corners: the two boards of a corner join at different heights.
      for (const [name, along, across, x, y, ex, ey] of [['front-left', 'front', 'left', 0.75, 0.75, 0, 0.75], ['back-right', 'back', 'left', 0, y1, 0, y1 - 7.25]]) {
        face(along, `${name}-face-1`, x, y, 0, stick); face(along, `${name}-face-2`, x, y, stick, top - stick);
        end(across, `${name}-end-1`, ex, ey, 0, top - stick); end(across, `${name}-end-2`, ex, ey, top - stick, stick);
      }
      face('back', 'back-left-face-1', x1 - 6.5, y1, 0, stick); face('back', 'back-left-face-2', x1 - 6.5, y1, stick, top - stick);
      end('right', 'back-left-end', x1, y1 - 7.25, upper, top - upper);
      face('front', 'front-right-face', x1 - 7.248, 0.75, upper, top - upper);
      end('right', 'front-right-end', x1, 0.75, deck, top - deck);
      piece('front-right-strip', 'edge_strip', '1x2 upright', '1x2 corner strip', '1x2', [x1 - 7.248, 0, 0], [T, 1.5, 145.75]);
      const lefts = [68, 219.75, 371.5];
      lefts.forEach((x, i) => sticks(0, top, back_stick).forEach(([a, b], k) =>
        piece(`back-board-${i + 1}-${k + 1}`, 'back_board', 'back wall upright board', 'Back wall board', '1x8 stained', [x, y1, a], [W, 0.5, b - a])));
      return {
        members,
        views: [
          {view: 'front', roles: ['front_face', 'edge_strip'], title: 'FRONT WALL CORNERS, SEEN FROM THE FRONT', dims: [{axis: 'x', at: [0.75, x1 + T - 0.002], side: 'below'}, {axis: 'z', at: [0, 145.75, upper, stick, top], side: 'left', group: false}]},
          {view: 'back', roles: ['back_face', 'back_board'], page: 2, title: 'BACK WALL, SEEN FROM OUTSIDE', dims: [{axis: 'x', at: [0, ...lefts, x1 + T], side: 'below', group: false}, {axis: 'z', at: [0, ...sticks(0, top, back_stick).map(s => s[1])], side: 'left', group: false}, {axis: 'z', at: [0, stick, top], side: 'right', group: false}]},
          {view: 'side', roles: ['left_end'], page: 3, title: 'LEFT END WALL CORNERS. FRONT OF THE HOUSE AT THE LEFT', dims: [{axis: 'y', at: [0.75, 0.75 + W, y1 - 7.25, y1], side: 'below', group: false}, {axis: 'z', at: [0, top - stick, stick, top], side: 'left', group: false}]},
          {view: 'side', roles: ['right_end'], page: 5, title: 'RIGHT END WALL CORNERS, ABOVE THE GARAGE DECK. FRONT OF THE HOUSE AT THE LEFT', dims: [{axis: 'y', at: [0.75, 0.75 + W, y1 - 7.25, y1], side: 'below', group: false}, {axis: 'z', at: [deck, upper, top], side: 'left', group: false}]},
          {view: 'top', title: 'PLAN. FRONT AT THE BOTTOM', page: 4, dims: [{axis: 'x', at: [0, x1 + T], side: 'below'}, {axis: 'y', at: [0, y1 + T], side: 'left'}]},
        ],
        joints: [],
        steps: [
          {text: 'Make up the corner trim assemblies before they go up.', quote: 'q-9bb58437'},
          {text: 'Stain the back three upright boards.', quote: 'q-98e37c3f'},
          {text: 'Miter the back upright trim. Paint and miter it before it goes up.', quote: 'q-567addaa'},
          {text: 'Miter the upright joints in the stained treated boards. Do not miter the joints in the LP boards.', quote: 'q-7ae7af1b'},
          {text: 'Leave a 1/16″ gap under the stained trim at corners, so the corner trim flange can slide under it.', quote: 'q-5fcc9b24'},
          {text: 'Nail LP SmartSide trim with .113 hot dip galvanized nails that go at least 1-1/2″ into the structure.', quote: 'q-dee07742'},
        ],
        notes: [
          'At the front left and back right corners, the two boards join at different heights.',
          'At the two corners by the garage, some boards start higher up, above the garage deck.',
          'The front right 1x2 is 145-3/4″ long and stands on its 3/4″ face.',
        ],
        questions: [
          {between: [...pairs(['front_face', 'back_face', 'left_end', 'right_end']), ['front_face', 'edge_strip'], ['right_end', 'edge_strip']],
            ask: 'On the house corner trim, what joins the two 1x8 boards of a corner to each other, and how far apart are the nails that hold the assembly and the back wall boards to the house?', why: 'The corner boards run two stories and take the wind.'},
          {between: ['back_board', 'back_board'], ask: 'On the back wall, where do the three upright 1x8 boards join? The house model cuts each as 10′ + 10′ + 3-1/8″; the cut list gives 12′ + 8′ 1-1/8″.', why: 'A 3-1/8″ end piece splits when nailed.', options: ['12′ + 8′ 1-1/8″, from the cut list', 'As modeled']},
        ],
      };
    },
  },

  'ICHL-086': {
    name: 'Window Trim Assemblies', sheet: 'build',
    // One window on each floor, the left one: the others on a floor are the same.
    house: {objects: WINDOW, origin: [50.5, -2, 22], only: s => s.at[0] < 94},
    parameters: {
      opening: param('Width between the side boards', 36, 30, 48, WINDOW),
      side: param('Side board length', 63.5, 48, 72, WINDOW),
      box: param('First floor: bottom of the trim to the upper sill board', 18, 14, 20, WINDOW),
      floor: param('Second floor trim above first floor trim', 121.125, 112, 130, WINDOW),
    },
    build({opening, side, box, floor}) {
      const W = 3.5, T = 0.75, members = [];
      const piece = (id, role, roleName, name, at, size) => members.push(board(id, role, roleName, name, '1x4', at, size));
      for (const [name, z] of [['first', 0], ['second', floor]]) {
        piece(`${name}-left`, 'side', 'side board', 'Side', [0, 0, z], [W, T, side]);
        piece(`${name}-right`, 'side', 'side board', 'Side', [W + opening, 0, z], [W, T, side]);
        piece(`${name}-sill`, 'sill', 'bottom board', 'Sill board', [W, 0, z], [opening, T, W]);
        piece(`${name}-top`, 'top', 'top board', 'Top', [0, 0, z + side], [opening + 2 * W, T, W]);
      }
      piece('first-window-sill', 'sill', 'upper sill board', 'Sill board', [W, 0, box], [opening, T, W]);
      const wide = opening + 2 * W;
      return {
        members,
        views: [
          {view: 'front', title: 'FIRST FLOOR (BOTTOM) AND SECOND FLOOR (TOP), SEEN FROM OUTSIDE', zoom: 1, dims: [
            {axis: 'x', at: [0, W, W + opening, wide], side: 'below', group: false},
            {axis: 'z', at: [0, W, box, box + W, side, side + W], side: 'left', group: false},
            {axis: 'z', at: [floor, floor + W, floor + side, floor + side + W], side: 'right', group: false}]},
        ],
        joints: [
          {between: ['sill', 'side'], fastener: 'pocket hole screws', count: '2 per end', quote: 'q-9c015828'},
          {between: ['top', 'side'], fastener: 'pocket hole screws', count: '2 per end', quote: 'q-9c015828'},
        ],
        steps: [
          {text: 'First floor: cut two sill boards at 36″, two sides at 63-1/2″ and one top at 43″.', quote: 'q-844f5dd6'},
          {text: 'Second floor: cut one sill board at 36″, two sides at 63-1/2″ and one top at 43″, from 1x4.', quote: 'q-b947aedf'},
          {text: 'Caulk the screw holes and cover them with sealer.', quote: 'q-1403c619'},
          {text: 'Cut away the house wrap, and put butyl tape over the screw holes on the window fins at the top and sides.', quote: 'q-41159c98'},
          {text: 'Second floor: cut the treated backing frame: one at 36″, two at 61-1/2″ and one at 39″.', quote: 'q-f6533b01'},
          {text: 'Second floor: add J-channel on three sides, not the bottom, with 1-1/2″ screws into the treated lumber, toward the front of the J-channel, away from water.', quote: 'q-cb4bc32b'},
          {text: 'Second floor windows have only a flange: put their trim up before the siding, because the assembly carries the J-channel.', quote: 'q-5b3af40a'},
          {text: 'First floor windows have their own J-channel: put their trim up after the siding.', quote: 'q-6f3ad142'},
          {text: 'First floor: fix the window box to the framing just above the bottom board with 4 deck screws and 4 framing nails, for a 200 lb load, and caulk the holes.', quote: 'q-30329053'},
        ],
        notes: [
          'The drawing and cut list are for one window on each floor.',
          'The house has 4 first floor windows and 6 second floor windows. Make one assembly for each.',
          'For all 10 windows: 14 sill boards, 20 sides and 10 tops.',
          'The side boards run from the bottom of the lower sill board to the underside of the top. The top covers their ends.',
        ],
        questions: [
          {ask: 'Besides the white 1x4 window trim, does each window get the mitred stained frame (68-1/4″ x 43-1/2″) from the build notes?', why: 'It is another four boards on each of the 10 windows.', options: ['Yes', 'No']},
          {ask: 'Which window trim sizes are right: 36″ sills and 43″ tops on a 36″ x 61-1/2″ x 39″ treated backing, or 35-3/4″ and 43-3/4″ on a 35-3/4″ x 61-1/4″ x 38-3/4″ backing? The build notes give both.', why: 'A quarter inch decides whether the trim fits the window.', options: ['36″, 43″, 61-1/2″, 39″', '35-3/4″, 43-3/4″, 61-1/4″, 38-3/4″']},
          {ask: 'Which nails or screws hold a finished window trim assembly to the house wall: 2″ stainless 15 ga finish nails, or 3-1/2″ deck screws? How many per window?', why: 'The notes and materials list give both, and the trim hangs over people.', options: ['2″ stainless finish nails', '3-1/2″ deck screws']},
        ],
      };
    },
  },

  'ICHL-280': {
    name: 'Deck Railing Sheathing', sheet: 'layout', house: {objects: RAIL, origin: [528, -42.5, 112.625]},
    parameters: {
      length: param('Front and back run', 239.5, 216, 240, RAIL),
      depth: param('Right end run', 228, 193, 240, RAIL),
      sheet: param('Widest piece', 48, 48, 48, RAIL),
      height: param('Height of the piece next to the house', 36.325, 34, 40, RAIL),
      step: param('Each piece outward is taller by', 1, 0.5, 1, RAIL),
    },
    build({length, depth, sheet, height, step}) {
      const T = 0.5, top = 40.325, members = [];
      const piece = (id, role, roleName, at, size) => members.push(board(id, role, roleName, 'Railing sheathing', '1/2″ OSB', at, size));
      // Front and back: full widths from the outer end, so the cut piece is next to the house. The deck falls away, so each is taller.
      const n = Math.ceil(length / sheet), first = length - sheet * (n - 1);
      const widths = Array.from({length: n}, (_, i) => i ? sheet : first);
      let x = 0.5;
      const marks = [x];
      widths.forEach((w, i) => {
        const h = height + i * step;
        for (const [wall, y] of [['front', 0], ['back', 228.5 + depth - 228]]) piece(`${wall}-${i + 1}`, wall, `${wall} piece`, [x, y, top - h], [w, T, h]);
        x += w;
        marks.push(x);
      });
      const rows = sticks(0.5, 0.5 + depth, sheet);
      rows.forEach(([a, b], i) => piece(`end-${i + 1}`, 'end', 'right end piece', [length - 6.5, a, 2.375], [T, b - a, 36.5]));
      piece('left-strip', 'strip', 'strip next to the house', [0, 0, top - height], [T, 42, height]);
      return {
        members,
        views: [
          {view: 'front', roles: ['front'], title: 'FRONT OF THE TERRACE RAILING. HOUSE AT THE LEFT. THE TOPS ARE LEVEL', dims: [{axis: 'x', at: marks, side: 'below'}, ...widths.map((_, i) => ({axis: 'z', at: [top - height - i * step, top], side: i % 2 ? 'right' : 'left'})).filter((_, i) => i === 0 || i === n - 1)]},
          {view: 'back', roles: ['back'], page: 2, title: 'BACK OF THE TERRACE RAILING, SEEN FROM OUTSIDE. HOUSE AT THE RIGHT', dims: [{axis: 'x', at: marks, side: 'below'}]},
          {view: 'side', roles: ['end'], page: 3, title: 'RIGHT END, SEEN FROM OUTSIDE. FRONT AT THE LEFT', dims: [{axis: 'y', at: [0.5, ...rows.map(r => r[1])], side: 'below'}, {axis: 'z', at: [2.375, 38.875], side: 'left'}]},
          {view: 'side', roles: ['strip'], page: 4, title: 'STRIP ON THE HOUSE SIDE, BELOW THE RAILING, FRONT CORNER', dims: [{axis: 'y', at: [0, 42], side: 'below'}, {axis: 'z', at: [top - height, top], side: 'left'}]},
          {view: 'top', title: 'PLAN. HOUSE AT THE LEFT, FRONT AT THE BOTTOM', page: 5, dims: [{axis: 'x', at: [0.5, length + 0.5], side: 'below'}, {axis: 'y', at: [0.5, depth + 0.5], side: 'left'}]},
        ],
        joints: [],
        steps: [
          {text: 'Put the OSB on the outside of the railing, with blocking to suit.', quote: 'q-c0ce0cb4'},
          {text: 'As the sheathing goes on, install blocking at the end of each sheet: 16 blocks for the inside and outside sheathing.', quote: 'q-5feccc23'},
          {text: 'Add a strip below the railing on the side to finish the side OSB.', quote: 'q-23fde8d9'},
        ],
        notes: ['The tops of the front and back pieces are level, 152-15/16″ above the slab.', 'The right end stands 6-1/2″ in from the ends of the front and back pieces.'],
        questions: [
          {between: [['front', 'front'], ['back', 'back'], ['end', 'end'], ['front', 'end'], ['back', 'end'], ['front', 'strip']], ask: 'Which nails hold the 1/2″ OSB on the outside of the garage terrace railing, and how far apart?', why: 'People lean on the railing and the weather gets the sheathing.'},
          {ask: 'How is the outside terrace railing OSB cut: in 48″ wide pieces from 36-5/16″ to 40-5/16″ tall, as modeled, or with sheets laid flat and cut 38″ high, as the build notes say?', why: 'It decides how the sheets are cut and where the blocking goes.', options: ['48″ pieces, as modeled', '38″ high, sheets laid flat']},
        ],
      };
    },
  },

  'ICHL-286': {
    name: 'Trellis Corner Finish', sheet: 'build', house: {objects: CORNER, origin: [-19.25, -19.25, 219.25]},
    parameters: {
      span: param('Overall length of the finished trellis face', 566.498, 480, 600, CORNER),
      deep: param('Overall width, front face to back face', 230.5, 204, 260, CORNER),
      short: param('Front left and back left board length', 42, 36, 48, CORNER),
      long: param('Front right and back right board length', 44.5, 36, 48, CORNER),
    },
    build({span, deep, short, long}) {
      const T = 0.75, members = [];
      const corners = [['front_left', 0, 0, short], ['front_right', span - long, 0, long], ['back_left', span - short, deep - T, short], ['back_right', 0, deep - T, long]];
      const stack = [['strip', 'Narrow strip', '1x4', 0, 1.75], ['wide', 'White trim', '1x12', 1.75, 11.25], ['narrow', 'Upper trim', '1x6', 13, 5.5], ['strip', 'Narrow strip', '1x4', 18.5, 1.75]];
      for (const [corner, x, y, length] of corners) {
        stack.forEach(([kind, name, stock, z, h], i) => members.push(board(`${corner}-${i + 1}`, `${corner}_${kind}`, `${corner.replace('_', ' ')} ${name.toLowerCase()}`, name, stock, [x, y, z], [length, T, h])));
      }
      const own = corner => [[`${corner}_strip`, `${corner}_wide`], [`${corner}_wide`, `${corner}_narrow`], [`${corner}_narrow`, `${corner}_strip`]];
      const view = ([corner, x, , length], page, title) => ({view: corner.startsWith('front') ? 'front' : 'back', roles: [`${corner}_strip`, `${corner}_wide`, `${corner}_narrow`], page, title, dims: [
        {axis: 'x', at: [x, x + length], side: 'below'}, {axis: 'z', at: [0, 1.75, 13, 18.5, 20.25], side: 'left', group: false}]});
      return {
        members,
        views: [
          view(corners[0], 1, 'FRONT LEFT CORNER, SEEN FROM THE FRONT'), view(corners[1], 2, 'FRONT RIGHT CORNER, SEEN FROM THE FRONT'),
          view(corners[2], 3, 'BACK LEFT CORNER (BEHIND THE RIGHT END OF THE FRONT), SEEN FROM THE BACK'), view(corners[3], 4, 'BACK RIGHT CORNER, SEEN FROM THE BACK'),
          {view: 'top', title: 'PLAN. FRONT AT THE BOTTOM', page: 5, dims: [{axis: 'x', at: [0, span], side: 'below'}, {axis: 'y', at: [0, deep], side: 'left'}]},
        ],
        joints: [],
        steps: [
          {text: 'Cut the narrow strips by ripping a 1x4 in half to 1-3/4″, and stain them.', quote: 'q-60cd122f'},
          {text: 'Attach the white trim and brown trim to the stained assembly, 20-1/4″ tall in all.', quote: 'q-1df11e38'},
          {text: 'Notch the trellis where it meets the corner trim, about 1/4″, to clear the trim.', quote: 'q-06961ee9'},
          {text: 'Attach at the corners first so the trellis cannot fall down.', quote: 'q-a8c5a5f6'},
        ],
        notes: [
          'From the bottom up: 1-3/4″ strip, 1x12, 1x6, 1-3/4″ strip.',
          'The bottom of the boards is 219-1/4″ above the slab.',
        ],
        questions: [
          {between: corners.flatMap(([corner]) => own(corner)), ...TRELLIS_TRIM},
          {ask: 'At each of the four trellis corners, what are the 42″ to 44-1/2″ front and back trim boards fixed to where they pass the end of the trellis frame, and how do they meet the side trellis trim?', why: 'The corner boards hang about 18 ft up.'},
        ],
      };
    },
  },
};

export const HELD = {
  'ICHL-083': {name: 'Siding Penetrations', questions: [
    {ask: 'What goes round each hole through the vinyl siding for power, the heat pump, hose bib, outlets and vents: a siding mounting block, a tight bushing sealed to the wall, or caulk only?', why: 'Every hole is a way for water to reach the wall.'},
    {ask: 'Where on the outside walls is each hole through the siding, by wall, height and distance from a corner? The house model shows none.', why: 'Boxes and blocking go in at framing, before the siding.'},
  ]},
  'ICHL-281': {name: 'T1-11 Siding', questions: [
    {ask: 'What size is each T1-11 panel piece on the inside of the garage terrace railing: is it 36-1/2″ tall on all three sides, and which thickness and groove spacing is bought?', why: 'The house model has no T1-11, so no piece can be cut.'},
    {ask: 'On the inside of the terrace railing, which nails hold the T1-11, how far apart, and what holds its bottom edge? The notes say to nail only the top.', why: 'People lean on the railing.'},
  ]},
};
