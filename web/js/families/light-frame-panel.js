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
};
