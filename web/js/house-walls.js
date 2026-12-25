// Wall panel sheets and floor plans, drawn from web/data/plans/walls.json (made by scripts/house_walls.mjs).
import {contacts} from './assembly-model.js';
import {frame, line, shopLength, words} from './assembly-sheet.js';
import {ASK} from './house-questions.js';

const near = (a, b) => Math.abs(a - b) < .07, INK = '#14110c', SOFT = '#6f6a60', GREEN = '#0f8a57', LEVEL = {1: 'First floor', 2: 'Second floor'};
const TINY = {ask: 'In the inside door panels, the house model draws blocks 1/4″ long between the door stud and the end stud. Are they left out, or does the door stud move so that a real block fits?', why: 'A 1/4″ block cannot be cut or nailed.', options: ['Leave them out', 'Move the door stud (say how far)']};
const SHEET = {ask: 'What are the 3/8″ sheets on the ceilings of the laundry closet and the fridge nook, and the 3/8″ strip on the back wall of the nook: beadboard or plywood? What fastens them to the 1x4 frame?', why: 'The house model draws them, and the notes mention only beadboard on top of the laundry closet.', options: ['Beadboard', 'Plywood']};
const lumber = wide => `2x${[[1.5, 2], [3.5, 4], [5.5, 6], [7.25, 8], [9.25, 10], [11.25, 12]].find(([w]) => wide <= w + .07)[1]}`;
const count = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? String(n);

// What each piece is, from its shape and place in the panel.
function piece([x, y, z, sx, sy, sz], high, up) {
  const [least, middle] = [sx, sy, sz].sort((a, b) => a - b), place = {at: [x, y, z], size: [sx, sy, sz]};
  if (least < .4 && middle > 1.4 && Math.max(sx, sy, sz) > 5) return {role: 'sheet', name: middle > 6 ? 'Thin sheet' : 'Thin edge strip', stock: '3/8 sheet', ...place};
  if (up) return {role: 'frame', name: 'Frame board', stock: '1x4', ...place};
  const upright = sz > sx && sz > 5.6, section = upright ? [sx, sy] : [sy, sz], thin = Math.min(...section) < 1, stock = thin ? '1x6' : lumber(Math.max(...section));
  const [role, name] = upright ? thin ? ['filler', 'Filler strip'] : z < 4 && z + sz > high - 4 ? ['stud', 'Stud'] : sz > 50 ? ['side_stud', 'Side stud at the opening'] : z > 4 && z < high * .5 && sz > 30 ? ['window_side', 'Side of the opening'] : ['short_stud', 'Short stud']
    : z < .07 ? ['bottom_plate', 'Bottom plate'] : near(z + sz, high) ? ['top_plate', 'Top plate'] : sz > 6 ? ['header', 'Header board']
      : near(sz, 1.5) ? z > high * .55 ? ['head', 'Flat board above the opening'] : ['sill', 'Flat board below the opening'] : ['block', 'Block'];
  return {role, name, stock, ...place};
}

function kind(members, wide, high, up) {
  if (up) return 'frame and sheets';
  if (high < 20) return 'wall above the ceiling';
  const head = members.some(m => m.role === 'head'), sill = members.some(m => m.role === 'sill'), low = members.some(m => m.role === 'stud' && m.size[2] < high - 3.2);
  if (sill && !head && !low && members.some(m => m.role === 'short_stud' && m.at[2] < 2)) return 'half-height part';
  return head ? sill ? 'window' : wide > 60 ? 'double door' : 'door' : 'plain';
}

const runs = values => [...new Set(values.map(v => Math.round(v * 16) / 16))].sort((a, b) => a - b);

// One assembly for each panel design, in the shape assemblySheets() draws.
export function wallAssemblies(data) {
  return data.designs.map(d => {
    const wide = Math.max(...d.pieces.map(p => p[0] + p[3])), deep = Math.max(...d.pieces.map(p => p[1] + p[4])), high = Math.max(...d.pieces.map(p => p[2] + p[5]));
    const members = d.pieces.map((p, i) => ({id: `piece-${i + 1}`, ...piece(p, high, d.up)})), used = data.panels.filter(p => p.mark === d.mark), what = kind(members, wide, high, d.up);
    const uprights = members.filter(m => m.size[2] > m.size[0] && m.size[2] > 5.6), flat = members.filter(m => !uprights.includes(m));
    const low = uprights.filter(m => m.at[2] < 4), hand = d.outside ? ['SEEN FROM OUTSIDE', 'SEEN FROM INSIDE'] : d.up ? ['FRAME FROM ABOVE. FRONT OF THE HOUSE AT THE BOTTOM', 'SHEETS ON, FROM BELOW'] : ['NEAR FACE', 'FAR FACE'];
    const heights = side => runs([0, high, ...flat.filter(m => m.role !== 'block' || (side === 'near' ? near(m.at[1], 0) : near(m.at[1] + m.size[1], deep))).flatMap(m => [m.at[2], m.at[2] + m.size[2]])]);
    const where = Object.entries(Object.groupBy(used, p => p.level)).map(([level, list]) => `${count(list.length)} on the ${LEVEL[level].toLowerCase()}`).join(', ');
    const assembly = {
      schema: 'ose.assembly/1', id: `${d.up ? 'Ceiling' : 'Wall'} ${d.mark}`, name: `${shopLength(wide)} × ${shopLength(high)}, ${what}`, sheet: 'build', units: 'in', values: {}, parameters: {}, members, joints: [], steps: [], materials: [],
      views: [
        {view: 'front', title: hand[0], page: 1, ...(d.up ? {roles: ['frame']} : {}), dims: [{axis: 'x', at: runs([0, ...low.map(m => m.at[0]), wide]), side: 'below', group: false}, {axis: 'z', at: heights('near'), side: 'left', group: false}]},
        {view: 'rear', title: hand[1], page: 1, dims: [{axis: 'x', at: [0, wide], side: 'below', group: false}, {axis: 'z', at: heights('far'), side: 'right', group: false}]}],
      notes: [`Make ${used.length}: ${where}. The floor plans show where each one stands.`, `The ${d.up ? 'frame' : 'wall'} is ${shopLength(deep)} thick. Sizes along the bottom run to the left edge of each stud.`,
        d.outside ? 'The outside OSB is on the ICHL-272 sheets.' : d.up ? '' : 'The near face looks toward the front of the house. On a wall that runs front to back, it looks toward the right end.'].filter(Boolean),
      questions: [],
    };
    const joins = contacts(assembly).map(c => c.between), thin = pair => pair.includes('sheet');
    assembly.questions = [{...ASK.nails, between: joins.filter(p => !thin(p))}, ...(members.some(m => m.role === 'block' && m.size[0] < .5) ? [TINY] : []), ...(joins.some(thin) ? [{...SHEET, between: joins.filter(thin)}] : [])];
    return assembly;
  });
}

// A floor plan with a mark on every panel, and tables that say what each mark is and where the inside panels start.
export function floorPlans(data) {
  const wide = new Map(data.designs.map(d => [d.mark, d]));
  return [1, 2].map(level => {
    const list = data.panels.filter(p => p.level === level), k = 1.62, left = 122, bottom = 452, X = x => left + x * k, Y = y => bottom - y * k, svg = [];
    const spots = [];
    for (const p of list) { const spot = spots.find(s => p.at.slice(0, 2).every((v, i) => near(v, s.at[i])) && near(p.size[0], s.size[0]) && near(p.size[1], s.size[1])); if (spot) spot.marks.push(p.mark); else spots.push({...p, marks: [p.mark]}); }
    for (const p of spots) svg.push(`<rect x="${X(p.at[0]).toFixed(1)}" y="${Y(p.at[1] + p.size[1]).toFixed(1)}" width="${(p.size[0] * k).toFixed(1)}" height="${(p.size[1] * k).toFixed(1)}" ${p.face === 'up' ? `fill="none" stroke="${SOFT}" stroke-dasharray="5 3"` : `fill="${p.outside ? '#ead9b5' : '#f4ecd8'}" stroke="${INK}"`} stroke-width=".9"/>`);
    // Outside marks sit outside the walls. Inside marks take the nearest clear place, with a line back to the panel.
    const taken = [], clear = (x, y, w) => !taken.some(t => Math.abs(x - t.x) < (w + t.w) / 2 + 2 && Math.abs(y - t.y) < 18) && x - w / 2 > X(6) && x + w / 2 < X(522) && y - 8 > Y(186) && y + 8 < Y(6);
    const near2 = [[0, 0], ...[16, 32, 48, 64, 80].flatMap(r => [[0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, r], [r, -r], [-r, -r]])], tags = [];
    for (const p of [...spots].sort((a, b) => b.outside - a.outside || Math.max(...b.size) - Math.max(...a.size))) {
      const cx = X(p.at[0] + p.size[0] / 2), cy = Y(p.at[1] + p.size[1] / 2), off = 17, label = [...new Set(p.marks)].map(m => m.replace('ICHL-', '')).join('+'), room = label.length * 6.6 + 8;
      const [dx, dy] = p.outside ? {front: [0, off], back: [0, -off], left: [-off - 6, 0], right: [off + 6, 0]}[p.face] : near2.find(([dx, dy]) => clear(cx + dx, cy + dy, room)) ?? [0, 0], x = cx + dx, y = cy + dy;
      if (!p.outside) { taken.push({x, y, w: room}); if (dx || dy) svg.push(line([cx, cy], [x, y], INK, .7), `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="1.9" fill="${INK}"/>`); }
      tags.push(`<rect x="${(x - room / 2).toFixed(1)}" y="${(y - 8).toFixed(1)}" width="${room.toFixed(1)}" height="16" rx="3" fill="#fff" stroke="${p.outside ? 'none' : INK}" stroke-width=".7"/>`, words(x, y + 4, label, {size: 11, weight: 700, anchor: 'middle'}));
    }
    svg.push(...tags);
    const chain = (at, pos, across) => { for (let i = 0; i < at.length; i++) { const p = across ? [X(at[i]), pos] : [pos, Y(at[i])]; svg.push(line([p[0] - 3, p[1] + 3], [p[0] + 3, p[1] - 3], INK, 1)); if (!i) continue;
      const q = across ? [X(at[i - 1]), pos] : [pos, Y(at[i - 1])], mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], text = shopLength(at[i] - at[i - 1]); svg.push(line(q, p)); svg.push(across ? words(mid[0], mid[1] - 5, text, {size: 10, fill: GREEN, anchor: 'middle'}) : `<g transform="translate(${(mid[0] - 5).toFixed(1)} ${mid[1].toFixed(1)}) rotate(-90)">${words(0, 0, text, {size: 10, fill: GREEN, anchor: 'middle'})}</g>`); } };
    const front = spots.filter(p => p.outside && p.face === 'front'), back = spots.filter(p => p.outside && p.face === 'back'), side = spots.filter(p => p.outside && p.face === 'left');
    const ends = (list, i) => runs(list.flatMap(p => [p.at[i], p.at[i] + p.size[i]]));
    chain(ends(front, 0), Y(0) + 48, true); chain(ends(back, 0), Y(192) - 34, true); chain(runs([0, ...ends(side, 1), 192]), X(0) - 46, false);
    svg.push(words(left, 58, `${LEVEL[level].toUpperCase()} WALL PANELS, FROM ABOVE. FRONT OF THE HOUSE AT THE BOTTOM`, {size: 11, fill: SOFT, extra: ' letter-spacing="1"'}));
    const table = (x, y, title, heads, rows, at) => { svg.push(words(x, y, title, {size: 12, weight: 700, fill: GREEN, extra: ' letter-spacing="1.2"'})); [heads, ...rows].forEach((row, i) => row.forEach((cell, n) => svg.push(words(x + at[n], y + 17 + i * 14, cell, {size: 10.5, fill: i ? INK : SOFT, weight: i && !n ? 700 : 400})))); };
    const marks = [...new Set(list.filter(p => p.outside).map(p => p.mark))], qty = m => list.filter(p => p.mark === m).length;
    table(48, 536, 'OUTSIDE PANELS', ['Mark', 'Qty', 'Wide'], marks.map(m => [m, qty(m), shopLength(Math.max(...wide.get(m).pieces.map(p => p[0] + p[3])))]), [0, 46, 84]);
    const inside = list.filter(p => !p.outside).sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]), half = Math.ceil(inside.length / 2);
    const row = p => [p.mark, shopLength(Math.max(p.size[0], p.size[1])), p.face === 'up' ? 'ceiling' : p.size[0] > p.size[1] ? 'left to right' : 'front to back', shopLength(p.at[0]), shopLength(p.at[1])];
    [inside.slice(0, half), inside.slice(half)].forEach((some, i) => some.length && table(250 + i * 412, 536, i ? 'INSIDE PANELS, continued' : 'INSIDE PANELS', ['Mark', 'Long', 'Runs', 'From left end', 'From front'], some.map(row), [0, 66, 136, 228, 318]));
    const sheet = {id: 'Floor plan', name: LEVEL[level], questions: [], status: 'See each panel’s own sheet'};
    return {level, name: `${LEVEL[level]} wall panels`, svg: frame(sheet, svg.join('\n'), 1, 1, `1:${Math.round(100 / k)}`)};
  });
}
