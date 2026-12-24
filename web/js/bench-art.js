// Small line drawings of a part, its wall and its house. Shared by the Academy home page and the bench.
import {extent, shortPoint, AXES} from './part-model.js';
const LUMBER = '#ece1c8', EDGE = '#a88b52', INK = '#27382d', DIM = '#0f7a4e';
const n = v => Math.round(v * 100) / 100;

// The corners of a part's outline on X, Y and Z, with angle cuts applied to the base box.
function corners(part) {
  const [w, d, h] = extent(part), at = {};
  for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) at[`${x}${y}${z}`] = [x * w, y * d, z * h];
  for (const cut of part.cuts.filter(c => c.type === 'angle_cut')) {
    const along = AXES.indexOf(cut.along), across = AXES.indexOf(cut.across), end = cut.end === 'max' ? '1' : '0', short = cut.long_side === 'max' ? '0' : '1';
    for (const key of Object.keys(at)) if (key[along] === end && key[across] === short) at[key][along] = shortPoint(part, cut);
  }
  return at;
}

// Viewed from the front, right and above. Long upright parts are laid down.
export function isoSVG(part, label = '') {
  const size = extent(part), upright = size[2] > 2.5 * Math.max(size[0], size[1]);
  const map = upright ? ([x, y, z]) => [z, x, y] : p => p;
  const flat = ([x, y, z]) => [x + y * .5, -z - y * .32];
  const at = corners(part), project = key => flat(map(at[key]));
  const faces = upright ? [['000', '001', '011', '010'], ['010', '011', '111', '110'], ['001', '101', '111', '011']]
    : [['000', '100', '101', '001'], ['001', '101', '111', '011'], ['100', '110', '111', '101']];
  const all = Object.keys(at).map(project), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, pad = Math.max(w, h) * .04;
  const front = upright ? 'X' : null, body = faces.map((face, i) =>
    `<polygon points="${face.map(key => project(key).map(n).join(',')).join(' ')}" fill="${['#ece1c8', '#f6efdd', '#d9c9a3'][i]}" stroke="${EDGE}" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`).join('');
  const holes = part.cuts.filter(c => c.type === 'hole').map(c => {
    const top = !upright && c.through === 'Z', side = upright && c.through === front, facing = !upright && c.through === 'Y';
    if (!top && !side && !facing) return '';
    const r = c.diameter / 2, ring = [];
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * 2 * Math.PI, u = r * Math.cos(a), v = r * Math.sin(a);
      ring.push(flat(map(top ? [c.at.x + u, c.at.y + v, size[2]] : side ? [size[0], c.at.y + v, c.at.z + u] : [c.at.x + u, 0, c.at.z + v])).map(n).join(','));
    }
    return `<polygon points="${ring.join(' ')}" fill="${INK}"/>`;
  }).join('');
  return `<svg viewBox="${[x0 - pad, y0 - pad, w + 2 * pad, h + 2 * pad].map(n).join(' ')}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body}${holes}</svg>`;
}

const rect = (x, y, w, h, on) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${on ? LUMBER : 'none'}" stroke="${on ? EDGE : '#8b978a'}" stroke-width="${on ? 1.6 : 1}" vector-effect="non-scaling-stroke"/>`;
const text = (x, y, words, size = 11, extra = '') => `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${DIM}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" ${extra}>${words}</text>`;

// OSE's 4 × 8 ft standard panel: studs at 16 in on center, one bottom plate and two top plates.
export function wallSVG({highlight = 'left', gap = 0} = {}) {
  const studs = [0, 16, 32, 46.5], plates = [[94.5], [0], [1.5]];
  return `<svg viewBox="-9 -7 66 110" role="img" aria-label="A 4 by 8 foot wall panel with its left stud picked out">
    ${plates.map(([y]) => rect(0, y, 48, 1.5)).join('')}${studs.map((x, i) => rect(x, 3 + gap, 1.5, 91.5 - gap, highlight === 'left' ? i === 0 : highlight === 'all')).join('')}</svg>`;
}

export function houseSVG() {
  const s = 4, wall = .5, out = [], panel = (x, y, w, h, on) => out.push(rect(x, y, w, h, on));
  for (let i = 0; i < 8; i++) { panel(i * s, 0, s, wall); panel(i * s, 24 - wall, s, wall, i === 2); }
  for (let i = 0; i < 6; i++) { panel(0, i * s, wall, s); panel(32 - wall, i * s, wall, s); }
  return `<svg viewBox="-2 -2 36 28" role="img" aria-label="A house plan made of 4 foot panels, with one panel picked out">${out.join('')}</svg>`;
}

export function stageSVG(stage, part) {
  if (stage === 'describe') return '<blockquote>“A two by six stud, ninety-one and a half long, with a half-inch hole two feet from each end…”</blockquote>';
  if (stage === 'wall') return wallSVG();
  if (stage === 'house') return houseSVG();
  const size = extent(part), length = size[2], holes = part.cuts;
  // Upright elevation of the wide face, with room for dimensions.
  const W = 26, H = 250, sy = H / length, y = z => 16 + H - z * sy;
  const face = `<rect x="0" y="16" width="${W}" height="${H}" fill="${LUMBER}" stroke="${EDGE}" stroke-width="1.4"/>` +
    holes.map(c => `<circle cx="${W / 2}" cy="${n(y(c.at.z))}" r="${n(Math.max(2.2, c.diameter * 3.6))}" fill="#fff" stroke="${INK}" stroke-width="1.1"/>`).join('');
  if (stage === 'shape') {
    return `<svg viewBox="-42 0 110 284" role="img" aria-label="The stud as a solid"><polygon points="${W},16 ${W + 8},9 ${W + 8},${H + 9} ${W},${H + 16}" fill="#d9c9a3" stroke="${EDGE}" stroke-width="1.2"/><polygon points="0,16 8,9 ${W + 8},9 ${W},16" fill="#f6efdd" stroke="${EDGE}" stroke-width="1.2"/>${face}</svg>`;
  }
  const line = (x, a, b, words) => {
    const top = y(b), bottom = y(a), mid = (top + bottom) / 2;
    return `<g stroke="${DIM}" stroke-width="1.1"><path d="M${W + 3} ${n(top)}H${x + 4}M${W + 3} ${n(bottom)}H${x + 4}" opacity=".55"/><path pathLength="1" data-draw d="M${x} ${n(bottom)}V${n(top)}"/><path d="M${x - 3} ${n(top + 3)}l6 -6M${x - 3} ${n(bottom + 3)}l6 -6"/></g>` + text(x + 5, mid + 4, words, 11.5, 'style="text-anchor:start"');
  };
  return `<svg viewBox="-40 0 180 284" role="img" aria-label="The stud with its dimensions">${face}${line(44, 0, 24, '24″')}${line(44, 0 + length - 24, length, '24″')}${line(96, 0, length, '91½″')}
    <path d="M${W / 2 + 4} ${n(y(24) + 2)}L-8 ${n(y(24) + 16)}H-18" fill="none" stroke="${DIM}" stroke-width="1.1"/>${text(-22, y(24) + 20, '⌀½″', 11.5, 'style="text-anchor:end"')}</svg>`;
}
