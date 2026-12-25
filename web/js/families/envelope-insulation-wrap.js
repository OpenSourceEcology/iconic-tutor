// Roof rigid insulation and the insulation box round it.
export const KEY = 'envelope-insulation-wrap';

const EPS = 0.01, OSB = 0.75, BOARD = {long: 96, wide: 48}, THICK = 1.5, BOX = 5;
const MODEL = 'roof - 16x44 - rigid insulation', BOXMODEL = 'roof - 16x44 - insulation box';

// A first piece of the given size, full pieces after it, and what is left.
function split(total, first, full) {
  const out = [];
  for (let at = 0, size = Math.min(first, total); total - at > EPS; at += size, size = Math.min(full, total - at)) out.push([at, size]);
  return out;
}
// The roof slope. d is measured up the roof, up is square off it.
function slope(rise, width) {
  const angle = Math.atan(rise / (width - THICK)), c = Math.cos(angle), s = Math.sin(angle);
  const at = (d, up) => [d * c - up * s, d * s + up * c];
  const band = (d, long, up, thick) => [at(d, up), at(d, up + thick), at(d + long, up + thick), at(d + long, up)];
  return {c, s, band};
}
// The house model draws one middle layer sheet twice in the same place. It is counted once.
const seen = new Map();
const once = solid => {
  const key = JSON.stringify([solid.at, solid.size]);
  if (!seen.has(key)) seen.set(key, solid);
  return seen.get(key) === solid;
};

const roofSize = {
  length: {label: 'Roof length', value: 528, min: 480, max: 576, source: {model: BOXMODEL}},
  width: {label: 'Roof width, level', value: 192, min: 144, max: 192, source: {model: BOXMODEL}},
  rise: {label: 'Roof rise, front to back', value: 5.5, min: 3.5, max: 5.5, source: {model: 'roof - 16x44 - tapers'}},
};

const SCREWS = 'On the roof rigid insulation (1-1/2″ + 1-1/2″ + 2″ layers on the roof OSB), which 6″ screw and washer are used, how many go in each 4x8 sheet and how far from its edges, and are the seams of the two lower layers taped too?';
const BOXFIX = 'On the roof insulation box (5″ tall boards round the roof edge), what fastens the boards at the corners, where they meet end to end, and down through to the roof, and how far apart?';

export const MODULES = {
  'ICHL-030': {
    name: 'Roof Insulation', sheet: 'layout', house: {objects: MODEL, origin: [0, 0, 243], only: once},
    parameters: {
      ...roofSize,
      first_bottom: {label: 'Width of first sheet, bottom layer', value: 48, min: 24, max: 48, source: {model: MODEL}},
      first_middle: {label: 'Width of first sheet, middle layer', value: 45, min: 24, max: 48, source: {model: MODEL}},
      first_top: {label: 'Width of first sheet, top layer', value: 24, min: 12, max: 36, source: {model: MODEL}},
    },
    build({length, width, rise, first_bottom, first_middle, first_top}) {
      const {c, s, band} = slope(rise, width), run = length - 2 * THICK, up = width - 2 * THICK, start = (THICK + OSB * s) / c;
      const layers = [
        {role: 'bottom', name: 'Bottom layer', thick: 1.5, first: first_bottom, front: 96},
        {role: 'middle', name: 'Middle layer', thick: 1.5, first: first_middle, front: 93},
        {role: 'top', name: 'Top layer', thick: 2, first: first_top, front: 96},
      ];
      let off = OSB;
      const bottomOf = {};
      const members = layers.flatMap(layer => {
        const bottom = bottomOf[layer.role] = off;
        off += layer.thick;
        return split(up, layer.front, BOARD.long).flatMap(([d, long], row) => split(run, layer.first, BOARD.wide).map(([x, wide], i) => ({
          id: `${layer.role}-${row + 1}-${i + 1}`, role: layer.role, name: layer.name, stock: `${layer.thick === 2 ? '2' : '1-1/2'} rigid insulation`,
          along: 'x', from: THICK + x, thickness: wide, outline: band(start + d, long, bottom, layer.thick),
        })));
      });
      const plan = (layer, page) => {
        const own = members.filter(m => m.role === layer.role), starts = [...new Set(own.map(m => m.from))];
        return {view: 'top', roles: [layer.role], page, title: `${layer.name.toUpperCase()}, ${layer.thick === 2 ? '2' : '1-1/2'}″. FRONT, LOW EDGE AT THE BOTTOM`, dims: [
          {axis: 'x', at: [...starts, THICK + run], side: 'below', group: false},
          {axis: 'x', at: [THICK, THICK + run], side: 'above'},
          {axis: 'y', at: [start, start + Math.min(layer.front, up), start + up].map(d => d * c - bottomOf[layer.role] * s), side: 'left', group: false}]};
      };
      return {
        members,
        views: layers.map((layer, i) => plan(layer, i + 1)),
        joints: [
          {between: ['bottom', 'middle'], fastener: '6″ screws with washers', note: 'Through all three layers', quote: 'q-08425e48'},
          {between: ['middle', 'top'], fastener: '6″ screws with washers', note: 'Through all three layers', quote: 'q-08425e48'},
          {between: ['top', 'top'], fastener: 'red tape', spacing: 'on the seams of the top layer', quote: 'q-3c4ab69b'},
        ],
        steps: [
          {text: 'Install 3 layers of insulation: 1-1/2″, 1-1/2″, then 2″, 5″ in all.', quote: 'q-f08a76c2'},
          {text: 'Screw the insulation down with 6″ screws and washers. Tape the top with red tape.', quote: 'q-3c4ab69b'},
        ],
        notes: ['The plan shows lengths up the roof as seen from above. Cut to the sizes in the cut list. Joints in one layer do not line up with joints in the next.'],
        questions: [
          {between: [['bottom', 'bottom'], ['middle', 'middle'], ['bottom', 'middle'], ['middle', 'top'], ['bottom', 'top']], ask: SCREWS, why: 'The screws hold all the insulation and the EPDM on it against wind.'},
          {ask: 'Which roof insulation board is bought for the 1-1/2″, 1-1/2″ and 2″ layers? The materials list has R-6 and R-8 boards, and the wiki says EPS.', why: 'It decides what to buy.'},
        ],
      };
    },
  },
  'ICHL-270': {
    name: 'Insulation Box', sheet: 'build', house: {objects: BOXMODEL, origin: [0, 0, 243]},
    materials: [{text: '2x6 treated lumber for the insulation box.', quote: 'q-a175537c'}],
    parameters: {
      ...roofSize,
      board: {label: 'Longest front and back board', value: 192, min: 96, max: 192, source: {model: BOXMODEL}},
    },
    build({length, width, rise, board}) {
      const {c, s, band} = slope(rise, width), inner = length - 2 * THICK, members = [];
      for (const [side, label, y, z] of [['front', 'Front board', 0, OSB], ['back', 'Back board', width - THICK, OSB + rise]])
        split(inner, board, board).forEach(([x, long], i) => members.push({id: `${side}-${i + 1}`, role: 'side', roleName: 'front and back boards', name: label, stock: '2x6 treated', at: [THICK + x, y, z], size: [long, THICK, BOX]}));
      for (const [id, label, x] of [['end-left', 'Left end board', 0], ['end-right', 'Right end board', length - THICK]])
        members.push({id, role: 'end', roleName: 'end boards', name: label, stock: '2x6 treated', along: 'x', from: x, thickness: THICK, outline: band(OSB * s / c, width, OSB, BOX)});
      const front = members.filter(m => m.id.startsWith('front'));
      return {
        members,
        views: [
          {view: 'top', title: 'PLAN. FRONT, LOW EDGE AT THE BOTTOM', dims: [
            {axis: 'x', at: [...front.map(m => m.at[0]), length - THICK], side: 'below', group: false}, {axis: 'x', at: [0, length], side: 'above'},
            {axis: 'y', at: [0, width], side: 'left'}]},
          {view: 'side', title: 'RIGHT END BOARD. FRONT OF HOUSE TO THE LEFT', page: 2, dims: [
            {axis: 'y', at: [0, width * c], side: 'below'}, {axis: 'z', at: [OSB, OSB + BOX], side: 'left'}]},
        ],
        joints: [],
        steps: [{text: 'The roof OSB goes on first, then the insulation box, rigid insulation and EPDM.', quote: 'q-983e53e6'}],
        notes: [`Rip the 2x6 boards to ${BOX}″ wide. The end boards follow the roof slope; cut them to the length in the cut list.`],
        questions: [{between: [['side', 'side'], ['side', 'end']], ask: BOXFIX, why: 'The box is at the roof edge and holds the insulation and the EPDM edge.'}],
      };
    },
  },
};
