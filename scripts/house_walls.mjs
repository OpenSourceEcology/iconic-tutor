// The wall panels of the Maysville house, turned to face the reader and grouped by design.
//   node scripts/house_walls.mjs           rewrite web/data/plans/walls.json from library/ichl/house/sh4-members.json
//   node scripts/house_walls.mjs --check   fail if the committed file is out of date
// In a panel, x runs along the wall, y goes from the near face into the wall and z up from the panel's bottom.
// Outside walls are seen from outside. Inside walls are seen from the front or from the right end of the house.
// A closet or fridge nook ceiling is seen from above, with the front of the house at the bottom.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const root = new URL('../', import.meta.url), out = new URL('web/data/plans/walls.json', root);
const house = JSON.parse(readFileSync(new URL('library/ichl/house/sh4-members.json', root)));
const WALL = /- wall modules - |Interior Framing|Interior Walls|interior walls - .* - modules/i;
const near = (a, b, t = .07) => Math.abs(a - b) < t, r = v => Math.round(v * 16) / 16 + 0;
const span = solids => [0, 1, 2].map(i => [Math.min(...solids.map(s => s.at[i])), Math.max(...solids.map(s => s.at[i] + s.size[i]))]);

// How far a panel is turned: the same rotation for its position and its pieces, never a mirror image.
const TURN = {
  front: ([x, y, z], b) => ({at: [x[0] - b[0][0], y[0] - b[1][0], z[0] - b[2][0]], size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]]}),
  back: ([x, y, z], b) => ({at: [b[0][1] - x[1], b[1][1] - y[1], z[0] - b[2][0]], size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]]}),
  right: ([x, y, z], b) => ({at: [y[0] - b[1][0], b[0][1] - x[1], z[0] - b[2][0]], size: [y[1] - y[0], x[1] - x[0], z[1] - z[0]]}),
  left: ([x, y, z], b) => ({at: [b[1][1] - y[1], x[0] - b[0][0], z[0] - b[2][0]], size: [y[1] - y[0], x[1] - x[0], z[1] - z[0]]}),
  up: ([x, y, z], b) => ({at: [x[0] - b[0][0], b[2][1] - z[1], y[0] - b[1][0]], size: [x[1] - x[0], z[1] - z[0], y[1] - y[0]]}),
};
const order = (a, b) => a.at[2] - b.at[2] || a.at[0] - b.at[0] || a.at[1] - b.at[1];

function panels() {
  const all = house.objects.filter(o => WALL.test(o.path.join(' / ')) && /wall - |laundry closet - |fridge nook - /.test(o.path.at(-1)) && o.solids.length > 3 && !/^(cabinet|2x4|1x4)/.test(o.path.at(-1)));
  const found = [];
  for (const o of all) {
    const b = span(o.solids), long = b[0][1] - b[0][0] >= b[1][1] - b[1][0] ? 'x' : 'y', outside = !/int wall|closet|nook/.test(o.path.at(-1));
    const face = / - ceiling/.test(o.path.at(-1)) ? 'up' : long === 'x' ? outside && b[1][0] > 90 ? 'back' : 'front' : outside && b[0][0] < 90 ? 'left' : 'right';
    if (found.some(p => p.box.every((v, i) => near(v[0], b[i][0]) && near(v[1], b[i][1])) && p.count === o.solids.length)) continue; // the double door wall is in the model twice
    const pieces = o.solids.map(s => TURN[face]([0, 1, 2].map(i => [s.at[i], s.at[i] + s.size[i]]), b)).sort((p, q) => order({at: p.at.map(r)}, {at: q.at.map(r)}));
    found.push({name: o.path.at(-1), level: b[2][0] > 115 ? 2 : 1, outside, face, box: b, count: o.solids.length, pieces});
  }
  return found;
}

const same = (a, b) => a.length === b.length && a.every(p => b.some(q => p.at.every((v, i) => near(v, q.at[i])) && p.size.every((v, i) => near(v, q.size[i]))));

export function houseWalls() {
  const rank = p => [p.outside ? 0 : 1, p.level, ['front', 'right', 'back', 'left', 'up'].indexOf(p.face), p.box[0][0], p.box[1][0]];
  const list = panels().sort((a, b) => { const x = rank(a), y = rank(b), i = x.findIndex((v, n) => v !== y[n]); return i < 0 ? 0 : x[i] - y[i]; });
  const designs = [], count = {W: 0, P: 0};
  for (const p of list) {
    // The first floor walls between the kitchen and the bathroom are on the Utility Wall sheet.
    if (/^1st - int wall - (bathroom|kitchen) /.test(p.name)) { p.mark = 'ICHL-237'; continue; }
    let d = designs.find(d => d.outside === p.outside && d.up === (p.face === 'up') && same(d.pieces, p.pieces));
    if (!d) designs.push(d = {mark: '', outside: p.outside, up: p.face === 'up', pieces: p.pieces}), d.mark = `${p.outside ? 'W' : 'P'}${++count[p.outside ? 'W' : 'P']}`;
    p.mark = d.mark;
  }
  return {format: 'ose-house-walls/1', house: house.house, source: house.source, units: 'in',
    panels: list.map(p => ({mark: p.mark, level: p.level, face: p.face, outside: p.outside, at: p.box.map(b => r(b[0])), size: p.box.map(b => r(b[1] - b[0]))})),
    designs: designs.map(d => ({mark: d.mark, outside: d.outside, ...(d.up ? {up: true} : {}), pieces: d.pieces.map(p => [...p.at.map(r), ...p.size.map(r)])}))};
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const data = houseWalls(), text = `{${Object.entries(data).map(([k, v]) => `"${k}": ${Array.isArray(v) ? `[\n${v.map(x => JSON.stringify(x)).join(',\n')}\n]` : JSON.stringify(v)}`).join(',\n')}}\n`;
  if (process.argv.includes('--check')) { let old = ''; try { old = readFileSync(out, 'utf8'); } catch {} if (old !== text) { console.error('web/data/plans/walls.json is out of date. Run node scripts/house_walls.mjs.'); process.exitCode = 1; } }
  else { mkdirSync(new URL('.', out), {recursive: true}); writeFileSync(out, text); }
  console.log(`${data.panels.length} wall panels, ${data.designs.length} designs, ${data.panels.filter(p => p.mark.startsWith('ICHL')).length} on the Utility Wall sheet`);
}
