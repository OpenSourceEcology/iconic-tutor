// The printable sheet for a drawing file: a landscape letter page with the views in third-angle layout at one
// scale, their dimensions, a small isometric and a title block. Colors match the house editor's fabrication card.
// Names, notes and title fields come from files people send each other, so every piece of text goes through esc().
import {extent, stations} from './part-model.js';
import {VIEWS, viewsOf, anglePoints} from './part-views.js';

const PAGE = {w: 1100, h: 850, inch: 100, edge: 24, block: 66};
const GREEN = '#0f8a57', INK = '#14110c', SOFT = '#6f6a60', RULE = '#d8d2c6';
const SANS = `'Helvetica Neue',Arial,sans-serif`, MONO = `'SF Mono',Menlo,Consolas,monospace`;
const TEXT = 11, ROW = 20, FIRST = 24, RAD = Math.PI / 180;

const clean = value => String(value ?? '').toWellFormed?.() ?? String(value ?? '');
export const esc = value => clean(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const n2 = x => String(Math.round(x * 100) / 100);

// Inches as fractions to 1/16 where that is exact, otherwise as decimals. Millimetres as decimals.
export function showLength(value, units) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '?';
  if (units === 'mm') return String(Number(value.toFixed(2)));
  const size = Math.abs(value), sixteenths = Math.round(size * 16), sign = value < 0 ? '−' : '';
  if (Math.abs(size * 16 - sixteenths) > 1e-4) return `${sign}${Number(size.toFixed(3))}″`;
  let top = sixteenths % 16, bottom = 16;
  const whole = (sixteenths - top) / 16;
  while (top && top % 2 === 0) { top /= 2; bottom /= 2; }
  return `${sign}${whole || !top ? whole : ''}${whole && top ? ' ' : ''}${top ? `${top}/${bottom}` : ''}″`;
}
export const showAngle = value => typeof value === 'number' && Number.isFinite(value) ? `${Number(value.toFixed(2))}°` : '?';

const line = (a, b, stroke, width, dash = '') => `<line x1="${n2(a[0])}" y1="${n2(a[1])}" x2="${n2(b[0])}" y2="${n2(b[1])}" stroke="${stroke}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const words = (x, y, text, {size = TEXT, fill = INK, anchor = 'start', font = SANS, weight = 400, extra = ''} = {}) => `<text x="${n2(x)}" y="${n2(y)}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${extra}>${esc(text)}</text>`;
function arrow(tip, from) { // a solid arrowhead with its point at tip, coming from the direction of from
  const l = Math.hypot(tip[0] - from[0], tip[1] - from[1]) || 1, dx = (tip[0] - from[0]) / l, dy = (tip[1] - from[1]) / l, back = [tip[0] - dx * 8, tip[1] - dy * 8];
  return `<polygon points="${[tip, [back[0] - dy * 2.4, back[1] + dx * 2.4], [back[0] + dy * 2.4, back[1] - dx * 2.4]].map(p => p.map(n2).join()).join(' ')}" fill="${GREEN}"/>`;
}
const wide = text => [...text].length * TEXT * .61 + 6;
const hit = (a, b, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const toSegment = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };

// Third-angle arrangements. "turned" views are rotated a quarter turn, together, so the long way of the part runs
// across the sheet. across and down say which side of the view its dimensions are stacked on.
const LAYOUTS = [
  {front: {col: 0, row: 1, across: 'below', down: 'left'}, side: {col: 1, row: 1, across: 'below', down: 'right'}, top: {col: 0, row: 0, across: 'above', down: 'left'}},
  {front: {col: 0, row: 0, across: 'above', down: 'left', turned: true}, side: {col: 0, row: 1, across: 'below', down: 'left', turned: true}, top: {col: 1, row: 0, across: 'above', down: 'right', turned: true}},
  {front: {col: 0, row: 1, across: 'below', down: 'left'}, side: {col: 1, row: 1, across: 'below', down: 'right'}, top: {col: 1, row: 0, across: 'above', down: 'right', turned: true}},
];

// Curves arrive as short lines. Joining them end to end lets the dashes run along the whole curve.
function runs(lines) {
  const out = [], same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6 * (1 + Math.abs(a[0]) + Math.abs(a[1]));
  for (const l of lines) {
    const a = [l.x1, l.y1], b = [l.x2, l.y2], run = out.find(r => same(r.at(-1), a) || same(r[0], b));
    if (!run) out.push([a, b]); else if (same(run.at(-1), a)) run.push(b); else run.unshift(a);
  }
  return out;
}

// ---- one view with everything around it, in page units, with its own upper left corner at 0, 0 ----
function drawView(resolved, drawing, view, spec, geometry, lines, k, fill) {
  const {h, v} = VIEWS[view], {turned} = spec, w = (turned ? geometry.height : geometry.width) * k, tall = (turned ? geometry.width : geometry.height) * k;
  const map = (a, b) => turned ? [b * k, a * k] : [a * k, tall - b * k];
  const part = [], green = [], text = [], boxes = [], labels = [];
  const label = (box, words, turn = false) => { boxes.push(box); labels.push({...box, text: words, turn}); };

  // the part
  if (geometry.outline.length) part.push(`<path d="${geometry.outline.map(loop => `M${loop.map(([a, b]) => map(a, b).map(n2).join(' ')).join('L')}Z`).join('')}" fill="${fill}" fill-rule="evenodd"/>`);
  const style = {visible: [INK, 1.2], hidden: [INK, .7, '4 2.5'], center: ['#8a8478', .6, '9 2.5 2 2.5']};
  for (const name of ['center', 'hidden', 'visible']) {
    for (const run of runs(geometry.lines.filter(l => l.style === name))) part.push(`<polyline points="${run.map(p => map(...p).map(n2).join()).join(' ')}" fill="none" stroke="${style[name][0]}" stroke-width="${style[name][1]}"${style[name][2] ? ` stroke-dasharray="${style[name][2]}"` : ''}/>`);
    for (const c of geometry.circles) if (c.style === name) { const [x, y] = map(c.cx, c.cy); part.push(`<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(c.r * k)}" fill="none" stroke="${INK}" stroke-width="${style[name][1]}"${style[name][2] ? ` stroke-dasharray="${style[name][2]}"` : ''}/>`); }
  }

  // linear dimensions, stacked outward by place
  const home = {}; // any name of a station → the station's own id
  for (const axis of [h, v]) for (const ids of lines[axis]) for (const id of ids) home[id] = ids[0];
  const where = Object.fromEntries([h, v].flatMap(axis => stations(resolved)[axis].map(s => [s.id, s.value])));
  const mine = drawing.dimensions.filter(d => d.view === view), stacks = {above: [], below: [], left: [], right: []};
  for (const d of mine) {
    if (d.kind !== 'linear') continue;
    const from = Object.hasOwn(home, d.from) && home[d.from], to = Object.hasOwn(home, d.to) && home[d.to];
    if (!from || !to || from === to || from[0] !== to[0]) continue;
    const flat = (from[0] === h) !== Boolean(turned), side = flat ? spec.across : spec.down, put = value => (from[0] === h ? map(value, 0) : map(0, value))[flat ? 0 : 1];
    const ends = [from, to].map(id => { // where the extension line leaves the part: the clickable line nearest this side
      const points = geometry.picks.filter(p => p.station === id).flatMap(p => [map(p.x1, p.y1), map(p.x2, p.y2)]).map(p => p[flat ? 1 : 0]);
      return {t: put(where[id]), s: side === 'above' || side === 'left' ? -Math.min(...points) : Math.max(...points) - (flat ? tall : w)};
    }).sort((a, b) => a.t - b.t);
    stacks[side].push({text: d.value > 0 ? showLength(d.value, resolved.units) : '?', place: Number.isFinite(d.place) ? d.place : 1, ends, span: ends[1].t - ends[0].t});
  }
  for (const [side, rows] of Object.entries(stacks)) {
    rows.sort((a, b) => a.place - b.place || a.span - b.span);
    const flat = side === 'above' || side === 'below', taken = [], on = (t, s) => side === 'above' ? [t, -s] : side === 'below' ? [t, tall + s] : side === 'left' ? [-s, t] : [w + s, t];
    const others = [...boxes], ranks = [...new Set(rows.map(d => d.place))], reaches = new Map(); // place 1 is the row nearest the part
    for (const d of rows) {
      const [a, b] = d.ends, room = wide(d.text), tight = d.span < 24, inside = !tight && d.span >= room;
      const tail = tight ? 14 : 3, choices = inside ? [[a.t, b.t, (a.t + b.t) / 2]] : [[a.t - (tight ? 14 : 0), b.t + tail + room, b.t + tail + room / 2], [a.t - tail - room, b.t + (tight ? 14 : 0), a.t - tail - room / 2]];
      const boxesOf = (row, [low, high, mid]) => { // the words and the line; both stay clear of the stack around the corner
        const s = FIRST + row * ROW, [x, y] = on(mid, s), [p, q] = [on(low, s), on(high, s)];
        return [flat ? {x: x - room / 2, y: y - 14, w: room, h: 12} : {x: x - 14, y: y - room / 2, w: 12, h: room},
          {x: Math.min(p[0], q[0]) - 2, y: Math.min(p[1], q[1]) - 2, w: Math.abs(p[0] - q[0]) + 4, h: Math.abs(p[1] - q[1]) + 4}];
      };
      const free = (row, choice) => !(taken[row] || []).some(([p, q]) => choice[0] < q - .5 && p < choice[1] - .5) && !boxesOf(row, choice).some(box => others.some(b => hit(box, b, 1)));
      let row = ranks.indexOf(d.place), choice;
      while (!(choice = choices.find(c => free(row, c)))) row++;
      (taken[row] ??= []).push([choice[0], choice[1]]);
      const s = FIRST + row * ROW, [low, high] = choice;
      for (const e of [a, b]) { const spot = Math.round(e.t * 10), r = reaches.get(spot) || {t: e.t, s: e.s, end: 0}; reaches.set(spot, {t: r.t, s: Math.min(r.s, e.s), end: Math.max(r.end, s + 5)}); }
      text.push(line(on(inside ? a.t : low, s), on(inside ? b.t : high, s), GREEN, .8), arrow(on(a.t, s), on(tight ? a.t - 9 : b.t, s)), arrow(on(b.t, s), on(tight ? b.t + 9 : a.t, s)));
      const [box, rule] = boxesOf(row, choice);
      label(box, d.text, !flat);
      boxes.push(rule);
    }
    for (const r of reaches.values()) green.push(line(on(r.t, r.s + 3), on(r.t, r.end), GREEN, .5));
    const deep = taken.length ? FIRST + (taken.length - 1) * ROW + 5 : 0; // keep notes off the extension lines
    if (deep) { const ts = rows.flatMap(d => d.ends.map(e => e.t)), p = on(Math.min(...ts), 0), q = on(Math.max(...ts), deep); boxes.push({x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(p[0] - q[0]), h: Math.abs(p[1] - q[1])}); }
  }

  // notes for hole sizes and cut angles
  const cuts = new Map(resolved.cuts.map(cut => [cut.id, cut])), notes = [];
  for (const d of mine) {
    if (d.kind !== 'size' || typeof d.size !== 'string') continue;
    const [, id, kind] = d.size.match(/^(.*)\.(diameter|depth|angle)$/) || [], cut = cuts.get(id);
    if (!cut || (kind === 'angle') !== (cut.type === 'angle_cut') || (kind !== 'angle' && cut.type !== 'hole')) continue;
    const covers = [...new Set([d.size, ...(Array.isArray(d.covers) ? d.covers : [])])].filter(c => typeof c === 'string' && c.endsWith(`.${kind}`) && cuts.get(c.slice(0, -kind.length - 1))?.type === cut.type).map(c => cuts.get(c.slice(0, -kind.length - 1)));
    const said = kind === 'angle' ? showAngle(d.value) : d.value > 0 ? showLength(d.value, resolved.units) : '?', key = covers.map(c => c.id).sort().join(' ');
    const twin = kind !== 'angle' && notes.find(o => o.key === key && o.kind !== 'angle' && !o[kind]);
    if (twin) { twin[kind] = said; continue; }
    notes.push({key, kind, covers, [kind]: said});
  }
  const edges = geometry.lines.filter(l => l.style !== 'center').map(l => [map(l.x1, l.y1), map(l.x2, l.y2)]);
  const holes = geometry.circles.map(c => ({id: c.feature, p: map(c.cx, c.cy), r: c.r * k})), leaders = [];
  for (const note of notes) {
    const said = `${note.covers.length > 1 ? `${note.covers.length}× ` : ''}${note.kind === 'angle' ? note.angle : [note.diameter && `Ø${note.diameter}`, note.depth && `${note.depth} deep`].filter(Boolean).join(', ')}`, room = wide(said);
    const targets = note.covers.map(cut => {
      if (cut.type === 'hole') {
        if (cut.through === VIEWS[view].depth) return {p: map(cut.at[h.toLowerCase()], cut.at[v.toLowerCase()]), r: cut.diameter / 2 * k, id: cut.id};
        const middle = extent(resolved)['XYZ'.indexOf(cut.through)] / 2, depth = cut.depth != null ? (cut.from === 'max' ? middle * 2 - cut.depth / 2 : cut.depth / 2) : middle;
        return {p: cut.through === h ? map(depth, cut.at[v.toLowerCase()]) : map(cut.at[h.toLowerCase()], depth), r: 0, id: cut.id};
      }
      if (![h, v].includes(cut.along) || ![h, v].includes(cut.across)) {
        const pick = geometry.picks.find(p => home[`${cut.along}:${cut.id}.short`] === p.station) || {x1: 0, y1: 0, x2: 0, y2: 0};
        return {p: map((pick.x1 + pick.x2) / 2, (pick.y1 + pick.y2) / 2), r: 0, id: cut.id};
      }
      const spots = anglePoints(resolved, cut, view), [corner, square, short] = [spots.corner, spots.square, spots.short].map(p => map(...p));
      const reach = Math.hypot(square[0] - corner[0], square[1] - corner[1]), start = Math.atan2(square[1] - corner[1], square[0] - corner[0]);
      let turn = Math.atan2(short[1] - corner[1], short[0] - corner[0]) - start;
      if (turn > Math.PI) turn -= 2 * Math.PI; if (turn < -Math.PI) turn += 2 * Math.PI;
      const r = Math.min(reach * .55, 46), point = (angle, d) => [corner[0] + Math.cos(angle) * d, corner[1] + Math.sin(angle) * d];
      return {p: point(start + turn / 2, r), r: 0, id: cut.id, wedge: {corner, square, start, turn, r, reach, point}};
    });
    let best = null;
    const consider = (box, score, target, from) => {
      if (boxes.some(b => hit(box, b, 3))) return;
      if (from) {
        for (const o of holes) if (o.id !== target.id && toSegment(o.p, from, target.p) < o.r + 2) score += 60;
        for (const l of labels) if (toSegment([l.x + l.w / 2, l.y + l.h / 2], from, target.p) < Math.min(l.w, l.h) / 2 + 3) score += 400;
        for (const [p, q] of leaders) { const turn = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); if (turn(p, q, from) !== turn(p, q, target.p) && turn(from, target.p, p) !== turn(from, target.p, q)) score += 200; }
      }
      if (!best || score < best.score) best = {box, score, target, from};
    };
    for (const target of targets) {
      if (target.wedge) { // inside the opening of the cut, when the words fit there
        const {wedge} = target;
        for (let d = wedge.r + 8; d < wedge.reach * 1.1; d += 4) for (const lean of [.5, .35, .65]) {
          const [x, y] = wedge.point(wedge.start + wedge.turn * lean, d), box = {x: x - room / 2, y: y - 6, w: room, h: 12};
          const clear = [0, 1].every(i => [0, 1].every(j => { const px = box.x + box.w * i - wedge.corner[0], py = box.y + box.h * j - wedge.corner[1]; let a = Math.atan2(py, px) - wedge.start; if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; const f = a / wedge.turn, margin = 3 / Math.hypot(px, py) / Math.abs(wedge.turn); return f > margin && f < 1 - margin && Math.hypot(px, py) > wedge.r + 3; }));
          if (clear && !edges.some(([p, q]) => toSegment([x, y], p, q) < 7)) consider(box, d / 10 - 100, target, null);
        }
      }
      const above = spec.across === 'below', right = spec.down === 'left';
      for (let row = 0; row < 40 && (row < 6 || !best); row++) {
        const y = above ? -22 - row * 16 : tall + 10 + row * 16;
        for (const dx of [14, -14, 30, -30, 60, -60, 100, -100, 160, -160]) {
          const x = target.p[0] + dx - (dx < 0 ? room : 0), box = {x, y, w: room, h: 12}, from = [dx < 0 ? x + room : x, y + 6];
          consider(box, Math.hypot(from[0] - target.p[0], from[1] - target.p[1]) + row, target, from);
        }
        const x2 = right ? w + 16 + row * 30 : -16 - row * 30 - room;
        for (const dy of [0, -16, 16, -32, 32, -64, 64]) {
          const box = {x: x2, y: target.p[1] + dy - 6, w: room, h: 12}, from = [right ? x2 : x2 + room, target.p[1] + dy];
          consider(box, Math.hypot(from[0] - target.p[0], from[1] - target.p[1]) + row + 4, target, from);
        }
      }
    }
    const {box, target, from} = best;
    label(box, said);
    if (target.wedge) {
      const {corner, square, start, turn, r, point} = target.wedge, a = point(start, r), b = point(start + turn, r), bend = Math.sign(turn), size = Math.abs(turn) * r;
      green.push(line(corner, square, GREEN, .6), `<path d="M${a.map(n2).join(' ')}A${n2(r)} ${n2(r)} 0 0 ${bend > 0 ? 1 : 0} ${b.map(n2).join(' ')}" fill="none" stroke="${GREEN}" stroke-width=".8"/>`);
      if (size > 22) text.push(arrow(a, point(start + bend * 8 / r, r)), arrow(b, point(start + turn - bend * 8 / r, r)));
    }
    if (from) {
      const l = Math.hypot(from[0] - target.p[0], from[1] - target.p[1]) || 1, tip = target.p.map((x, i) => x + (from[i] - x) * Math.min(1, target.r / l));
      leaders.push([from, tip]); text.push(line(from, tip, GREEN, .8), arrow(tip, from));
    }
  }
  const words2 = labels.map(l => {
    const x = l.x + l.w / 2, y = l.y + l.h / 2;
    return `<rect x="${n2(l.x + (l.turn ? 0 : 1))}" y="${n2(l.y + (l.turn ? 1 : 0))}" width="${n2(l.w - (l.turn ? 0 : 2))}" height="${n2(l.h - (l.turn ? 2 : 0))}" fill="#fff"/>${l.turn
      ? words(x + 4, y, l.text, {fill: GREEN, font: MONO, anchor: 'middle', extra: ` transform="rotate(-90 ${n2(x + 4)} ${n2(y)})"`}) : words(x, y + 4, l.text, {fill: GREEN, font: MONO, anchor: 'middle'})}`;
  });
  const all = [{x: 0, y: 0, w, h: tall}, ...boxes], low = [Math.min(...all.map(b => b.x)), Math.min(...all.map(b => b.y))], high = [Math.max(...all.map(b => b.x + b.w)), Math.max(...all.map(b => b.y + b.h))];
  const caption = {x: 0, y: high[1] + 6, w: 44, h: 11, text: view.toUpperCase()};
  return {view, w, h: tall, low, high: [Math.max(high[0], caption.w), high[1] + 18], labels: [...labels, caption],
    svg: [...part, ...green, ...words2, ...text, words(0, high[1] + 15, view.toUpperCase(), {size: 10, fill: '#8a8478', extra: ' letter-spacing="1.6"'})].join('')};
}

function scales(units) {
  const out = [];
  if (units === 'mm') for (let n = 4; n > -7; n--) for (const m of [5, 2, 1]) out.push(m * 10 ** n);
  else { for (let n = 12; n > -4; n--) out.push(2 ** n); out.push(1 / 12, 1 / 16, 1 / 24, 1 / 32, 1 / 48); for (let n = 1; n < 14; n++) out.push(1 / 48 / 2 ** n); }
  return out;
}
const ratio = s => s >= 1 ? `${Number(s.toPrecision(4))}:1` : `1:${Number((1 / s).toPrecision(4))}`;

// Try the largest standard scale first, in each arrangement, until everything fits on the page.
function arrange(resolved, drawing, views, lines, area, fill) {
  const unit = resolved.units === 'mm' ? PAGE.inch / 25.4 : PAGE.inch, names = Object.keys(VIEWS).filter(name => drawing.views.includes(name)), solid = views.isometric;
  const attempt = (layout, scale) => {
    const cells = names.map(name => ({...layout[name], ...drawView(resolved, drawing, name, layout[name], views[name], lines, scale * unit, fill)}));
    const cols = [0, 1].map(col => cells.filter(c => c.col === col)), rows = [0, 1].map(row => cells.filter(c => c.row === row)), GAP = 22, start = {x: [0, 0], y: [0, 0]};
    let x = 0, y = 0;
    cols.forEach((list, i) => { if (!list.length) return; if (x) x += GAP; const before = -Math.min(...list.map(c => c.low[0])); start.x[i] = x + before; x += before + Math.max(...list.map(c => c.high[0])); });
    rows.forEach((list, i) => { if (!list.length) return; if (y) y += GAP; const before = -Math.min(...list.map(c => c.low[1])); start.y[i] = y + before; y += before + Math.max(...list.map(c => c.high[1])); });
    return {cells, start, w: x, h: y, scale};
  };
  const isometric = (plan, left, top) => { // the largest open spot for the small picture
    const taken = plan.cells.map(c => ({x: left + plan.start.x[c.col] + c.low[0], y: top + plan.start.y[c.row] + c.low[1], w: c.high[0] - c.low[0], h: c.high[1] - c.low[1]}));
    const [x0, y0, x1, y1] = solid.box, w = x1 - x0 || 1, h = y1 - y0 || 1;
    for (const long of [230, 200, 170, 140, 115, 95]) {
      const k = Math.min(long / w, long * .8 / h), box = {w: Math.max(w * k, 70) + 8, h: h * k + 22};
      for (let y = area.y; y + box.h <= area.y + area.h; y += 12) for (let x = area.x + area.w - box.w; x >= area.x; x -= 12) if (!taken.some(t => hit({...box, x, y}, t, 14))) return {...box, x, y, k};
    }
    return null;
  };
  let fallback = null;
  for (const scale of names.length ? scales(resolved.units) : []) for (const layout of LAYOUTS) {
    const size = names.map(name => ({...layout[name], w: views[name].width, h: views[name].height})).map(c => c.turned ? {...c, w: c.h, h: c.w} : c);
    const least = (key, side) => [0, 1].reduce((sum, i) => sum + Math.max(0, ...size.filter(c => c[key] === i).map(c => c[side])), 0) * scale * unit;
    if (least('col', 'w') > area.w || least('row', 'h') > area.h) continue;
    const plan = attempt(layout, scale), over = Math.max(plan.w / area.w, plan.h / area.h);
    if (over > 1) { if (!fallback || over < fallback.over) fallback = {...plan, over}; continue; }
    for (const [fx, fy] of [[.5, .5], [0, .5], [.5, 1], [.5, 0], [0, 1], [0, 0]]) {
      const left = area.x + (area.w - plan.w) * fx, top = area.y + (area.h - plan.h) * fy, picture = isometric(plan, left, top);
      if (picture) return {...plan, left, top, picture, shrink: 1};
    }
    if (!fallback || fallback.over > 1) fallback = {...plan, over: 1};
  }
  if (!fallback) return {cells: [], start: {x: [0, 0], y: [0, 0]}, left: area.x, top: area.y, scale: null, shrink: 1, picture: isometric({cells: [], start: {x: [0, 0], y: [0, 0]}}, 0, 0)};
  const shrink = 1 / fallback.over; // more dimensions than a letter page holds at reading size
  return {...fallback, shrink, left: area.x + (area.w - fallback.w * shrink) / 2, top: area.y + (area.h - fallback.h * shrink) / 2, picture: null};
}

const FAR = 200;
function fitted(text, room, sizes, rows = 1, factor = .56) { // the largest size that fits, then more rows, then an ellipsis
  const value = clean(text).slice(0, FAR).replace(/\s+/g, ' ').trim();
  for (const size of sizes) if ([...value].length * size * factor <= room) return {rows: [value], size};
  const size = sizes.at(-1), most = Math.max(2, Math.floor(room / size / factor)), out = [];
  let rest = [...value];
  while (rest.length > most && out.length < rows - 1) {
    const space = rest.slice(0, most + 1).lastIndexOf(' '), cut = space > most / 3 ? space : most;
    out.push(rest.slice(0, cut).join('')); rest = [...rest.slice(cut).join('').trim()];
  }
  out.push(rest.length > most ? `${rest.slice(0, most - 1).join('')}…` : rest.join(''));
  return {rows: out, size};
}

// The sheet, and the page positions of all its words for tests.
export function layoutSheet(resolved, source, lines, options = {}) {
  const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const given = object(source), title = {...object(given.title), ...object(object(options).title)};
  const drawing = {views: Array.isArray(given.views) ? given.views : Object.keys(VIEWS), dimensions: Array.isArray(given.dimensions) ? given.dimensions.filter(d => d && typeof d === 'object') : []};
  const notes = (Array.isArray(given.notes) ? given.notes : []).map(n => typeof n === 'string' ? n : n?.text).filter(n => typeof n === 'string' && n.trim()).slice(0, 4);
  const fill = /lumber|wood|osb|timber|pine|fir\b|\d\s*[×x]\s*\d+ /i.test(String(resolved.material ?? '')) ? '#ece1c8' : '#eceae4';
  const {w, h, edge, block} = PAGE, floor = h - edge - block, area = {x: edge + 18, y: edge + 16, w: w - 2 * (edge + 18), h: floor - edge - 30 - (notes.length ? notes.length * 15 + 12 : 0)};
  const views = viewsOf(resolved, [...Object.keys(VIEWS), 'isometric']), plan = arrange(resolved, drawing, views, lines, area, fill), labels = [];
  const name = typeof title.name === 'string' && title.name.trim() ? title.name : resolved.name, out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="11in" height="8.5in" role="img" style="max-width:100%;height:auto"><title>${esc(`${clean(name).slice(0, FAR)}: fabrication drawing`)}</title>`,
    `<rect width="${w}" height="${h}" fill="#fff"/><rect x="${edge}" y="${edge}" width="${w - 2 * edge}" height="${h - 2 * edge}" fill="none" stroke="${INK}" stroke-width="1.4"/>`);
  for (const cell of plan.cells) {
    const x = plan.left + plan.start.x[cell.col] * plan.shrink, y = plan.top + plan.start.y[cell.row] * plan.shrink;
    out.push(`<g data-view="${cell.view}" transform="translate(${n2(x)} ${n2(y)})${plan.shrink < 1 ? ` scale(${plan.shrink.toFixed(4)})` : ''}">${cell.svg}</g>`);
    labels.push(...cell.labels.map(l => ({text: l.text, x: x + l.x * plan.shrink, y: y + l.y * plan.shrink, w: l.w * plan.shrink, h: l.h * plan.shrink})));
  }
  if (plan.picture) {
    const {x, y, k, w: room} = plan.picture, {lines: drawn, outline, box} = views.isometric, left = x + (room - (box[2] - box[0]) * k) / 2, map = (a, b) => [left + (a - box[0]) * k, y + 2 + (box[3] - b) * k];
    out.push(`<g data-view="isometric"><path d="${outline.map(loop => `M${loop.map(([a, b]) => map(a, b).map(n2).join(' ')).join('L')}Z`).join('')}" fill="${fill}" fill-rule="evenodd"/>`,
      ...drawn.map(l => line(map(l.x1, l.y1), map(l.x2, l.y2), INK, .8)), words(x + room / 2, y + plan.picture.h - 4, 'NOT TO SCALE', {size: 8.5, fill: '#8a8478', anchor: 'middle', extra: ' letter-spacing=".8"'}), '</g>');
    labels.push({text: 'NOT TO SCALE', x: x + room / 2 - 35, y: y + plan.picture.h - 12, w: 70, h: 10});
  }
  if (notes.length) {
    const y = floor - notes.length * 15 - 12;
    out.push(words(edge + 18, y, 'NOTES', {size: 10, fill: '#8a8478', extra: ' letter-spacing="1.6"'}));
    notes.forEach((note, i) => { const f = fitted(`${i + 1}. ${note}`, area.w, [11]); out.push(words(edge + 18, y + 15 * (i + 1), f.rows[0], {size: f.size})); });
  }
  // title block
  const metric = resolved.units === 'mm', cells = [['PART', name, 280], ['MATERIAL', resolved.material, 236], ['UNITS', metric ? 'Millimetres' : 'Inches', 94], ['SCALE', plan.scale === null ? '' : plan.shrink < 1 ? 'Not to scale' : ratio(plan.scale), 92], ['DRAWN BY', title.drawn_by, 160], ['DATE', title.date, 110], ['REVISION', title.revision, 80]];
  out.push(`<rect x="${edge}" y="${floor}" width="${w - 2 * edge}" height="${block}" fill="#faf8f4" stroke="${INK}" stroke-width="1.4"/>`);
  let x = edge;
  cells.forEach(([head, value, room], i) => {
    if (i) out.push(line([x, floor], [x, h - edge], RULE, 1));
    const f = fitted(value, room - 20, i ? [13, 11.5, 10] : [18, 16, 14, 12], 3), step = f.size * 1.12, first = floor + (f.rows.length > 2 ? 32 : f.rows.length > 1 ? 38 : 45);
    out.push(words(x + 11, floor + (f.rows.length > 2 ? 15 : 20), head, {size: 9, fill: '#8a8478', extra: ' letter-spacing="1.2"'}));
    f.rows.forEach((row, n) => {
      out.push(words(x + 11, first + n * step, row, {size: f.size, weight: i ? 400 : 700}));
      labels.push({text: row, x: x + 11, y: first + n * step - f.size * .8, w: Math.min(room - 20, [...row].length * f.size * .56), h: f.size});
    });
    x += room;
  });
  out.push(words(w - edge, h - 9, 'Third-angle projection', {size: 9, fill: SOFT, anchor: 'end'}), '</svg>');
  return {svg: out.join('\n'), labels, scale: plan.scale, shrink: plan.shrink};
}
