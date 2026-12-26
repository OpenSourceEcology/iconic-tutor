// Draws a panel with its rules applied. Labels are laid out after the rules run, so added pieces never land on old text.
import {bounds} from './assembly-model.js';
import {frame, line, shopLength, words} from './assembly-sheet.js';
import {esc} from './part-sheet.js';
import {VIEWS, applyRules, calloutText, isCover} from './drawing-rules.js';

const PAGE = {x: 40, y: 38, w: 1020, h: 698}, INK = '#14110c', SOFT = '#6f6a60', GREEN = '#0f8a57', SHEET = '#2f6f9f', SIZE = 11, CH = SIZE * .61, LANE = 19;
const n2 = v => String(Math.round(v * 100) / 100), AXES = ['x', 'y', 'z'];
export const decimalLength = v => `${Number(v.toFixed(3))}″`;

function wrap(text, chars) {
  const out = []; let row = '';
  for (const word of text.split(' ')) { if (row && row.length + word.length + 1 > chars) { out.push(row); row = word; } else row = row ? `${row} ${word}` : word; }
  return row ? [...out, row] : out;
}

// Put intervals into the fewest lanes, short ones nearest the panel.
function lanes(items) {
  const rows = [];
  for (const it of [...items].sort((a, b) => (a.hi - a.lo) - (b.hi - b.lo) || a.lo - b.lo)) {
    let n = rows.findIndex(r => r.every(o => it.from >= o.to + 3 || it.to <= o.from - 3));
    // a longer dimension stays outside every shorter one it covers
    rows.forEach((r, i) => { if (r.some(o => o.lo < it.hi - .5 && it.lo < o.hi - .5)) n = Math.max(n, i + 1); });
    if (n < 0) n = rows.length;
    (rows[n] ??= []).push(it);
  }
  return rows;
}

function drawView(assembly, view, result, k, show) {
  const eye = VIEWS[view], all = assembly.members.map(m => ({m, b: bounds(m)})), svg = [], labels = [];
  const low = i => Math.min(...all.map(p => p.b.min[i])), high = i => Math.max(...all.map(p => p.b.max[i]));
  const h0 = low(eye.h), h1 = high(eye.h), v0 = low(eye.v), v1 = high(eye.v), w = (h1 - h0) * k, tall = (v1 - v0) * k;
  const X = h => (eye.flip ? h1 - h : h - h0) * k, Y = v => tall - (v - v0) * k, put = (x, y, bw, bh, text) => labels.push({x, y, w: bw, h: bh, text});
  const nearness = p => eye.near === 'min' ? -p.b.min[eye.depth] : p.b.max[eye.depth];
  const rect = (p, extra) => { const x = [X(p.b.min[eye.h]), X(p.b.max[eye.h])].sort((a, b) => a - b); return `<rect data-part="${esc(p.m.id)}" x="${n2(x[0])}" y="${n2(Y(p.b.max[eye.v]))}" width="${n2(x[1] - x[0])}" height="${n2((p.b.max[eye.v] - p.b.min[eye.v]) * k)}" ${extra}/>`; };
  for (const p of all.filter(p => !isCover(p.m)).sort((a, b) => nearness(a) - nearness(b))) svg.push(rect(p, `fill="${p.m.role === 'block' ? '#dcc48f' : '#f0e4c9'}" stroke="${INK}" stroke-width=".9"`));
  // Sheets are see-through with a blue edge, so the frame behind them stays readable.
  for (const p of all.filter(p => isCover(p.m))) svg.push(rect(p, `fill="${SHEET}" fill-opacity=".09" stroke="${SHEET}" stroke-width="1.5" stroke-dasharray="9 4"`));

  const dimStart = svg.length; // leaders go in here, under the dimension text
  const dims = result.dims.filter(d => d.view === view), shown = {left: [], right: [], above: [], below: []}, inside = [];
  for (const d of dims) {
    const flat = d.axis === AXES[eye.h], P = flat ? X : Y, [lo, hi] = [P(d.a), P(d.b)].sort((a, b) => a - b), text = show(d.b - d.a), tw = text.length * CH, fits = tw + 6 <= hi - lo, mid = (lo + hi) / 2;
    const it = {d, lo, hi, mid, text, tw, fits, from: fits ? lo : Math.min(lo, mid - 7), to: fits ? hi : Math.max(hi, mid + 7)};
    if (d.side === 'inside' && d.beside && fits) inside.push(it); else shown[d.side === 'inside' ? (flat ? 'below' : 'left') : d.side].push(it);
  }
  const tag = it => `data-rule="${esc(it.d.rules.join(' '))}"`;
  // One dimension along a line. `out` is the direction away from the panel; text that does not fit points outward.
  const measure = (it, flat, pos, out) => {
    const at = v => flat ? [v, pos] : [pos, v], g = [line(at(it.lo), at(it.hi))];
    for (const v of [it.lo, it.hi]) { const [x, y] = at(v); g.push(line([x - 3, y + 3], [x + 3, y - 3], INK, 1.1)); }
    const [cx, cy] = at(it.mid), turned = flat !== it.fits, style = {fill: GREEN, font: "'SF Mono',Menlo,Consolas,monospace"};
    if (it.fits) {
      g.push(`<rect x="${n2(cx - (flat ? it.tw / 2 + 2 : 6))}" y="${n2(cy - (flat ? 6 : it.tw / 2 + 2))}" width="${n2(flat ? it.tw + 4 : 12)}" height="${n2(flat ? 12 : it.tw + 4)}" fill="#fff"/>`);
      put(cx - (flat ? it.tw / 2 : 6), cy - (flat ? 6 : it.tw / 2), flat ? it.tw : 12, flat ? 12 : it.tw, it.text);
      g.push(turned ? words(0, 0, it.text, {...style, anchor: 'middle', extra: ` transform="translate(${n2(cx + 4)} ${n2(cy)}) rotate(-90)"`}) : words(cx, cy + 4, it.text, {...style, anchor: 'middle'}));
    } else if (flat) {
      put(cx - 6, out > 0 ? cy + 6 : cy - 6 - it.tw, 12, it.tw, it.text);
      g.push(words(0, 0, it.text, {...style, anchor: out > 0 ? 'end' : 'start', extra: ` transform="translate(${n2(cx + 4)} ${n2(cy + 6 * out)}) rotate(-90)"`}));
    } else {
      const x = out > 0 ? cx + 6 : cx - 6 - it.tw; put(x, cy - 6, it.tw, 12, it.text); g.push(`<rect x="${n2(x - 1)}" y="${n2(cy - 6)}" width="${n2(it.tw + 2)}" height="12" fill="#fff"/>`);
      g.push(words(cx + 6 * out, cy + 4, it.text, {...style, anchor: out > 0 ? 'start' : 'end'}));
    }
    svg.push(`<g ${tag(it)}>${g.join('')}</g>`);
  };
  const edge = {left: 0, right: w, above: 0, below: tall};
  for (const side of ['above', 'below', 'left', 'right']) {
    const flat = side === 'above' || side === 'below', out = side === 'below' || side === 'right' ? 1 : -1;
    for (const row of lanes(shown[side])) {
      const pos = edge[side] + 15 * out;
      for (const it of row) for (const v of [it.lo, it.hi]) svg.push(flat ? line([v, (out > 0 ? tall : 0) + 2 * out], [v, pos + 4 * out], GREEN, .4) : line([(out > 0 ? w : 0) + 2 * out, v], [pos + 4 * out, v], GREEN, .4));
      for (const it of row) measure(it, flat, pos, out);
      edge[side] += out * Math.max(LANE, ...row.filter(it => !it.fits).map(it => it.tw + 24));
    }
  }
  const inUse = [];
  for (const it of inside) {
    const flat = it.d.axis === AXES[eye.h], Q = flat ? Y : X, [a, b] = it.d.beside.map(Q).sort((p, q) => p - q);
    let pos = a + (b - a) * (flat ? .62 : .5);
    while (inUse.some(u => u.flat === flat && Math.abs(u.pos - pos) < 15 && it.lo < u.hi && u.lo < it.hi) && pos > a + 15) pos -= 15;
    inUse.push({flat, pos, lo: it.lo, hi: it.hi}); measure(it, flat, pos, 1);
  }

  // Callouts stand in a column at the right, in the order of the pieces they point to.
  const calls = result.callouts.filter(c => c.view === view).map(c => {
    const spots = c.parts.map(id => all.find(p => p.m.id === id)).map(p => { const x = [X(p.b.min[eye.h]), X(p.b.max[eye.h])].sort((a, b) => a - b), y = [Y(p.b.max[eye.v]), Y(p.b.min[eye.v])]; return {x: x[1] - Math.min(7, (x[1] - x[0]) / 2), y: (y[0] + y[1]) / 2, y0: y[0], y1: y[1]}; }).sort((a, b) => b.x - a.x || a.y - b.y);
    return {c, spot: spots[0], rows: wrap(calloutText(c, v => show(v).replaceAll(' ', '\u00a0')), 23)};
  });
  const used = []; // leaders to tall pieces start at different heights
  for (const it of [...calls].sort((a, b) => (a.spot.y1 - a.spot.y0) - (b.spot.y1 - b.spot.y0))) {
    const {y0, y1} = it.spot; let y = it.spot.y;
    if (y1 - y0 > 60) { const tries = [.5, .4, .6, .3, .7, .2, .8].map(f => y0 + (y1 - y0) * f); y = tries.find(t => used.every(u => Math.abs(u - t) > 34)) ?? y; }
    it.spot.y = y; used.push(y);
  }
  let deep = 0;
  if (calls.length) {
    calls.sort((a, b) => a.spot.y - b.spot.y || b.spot.x - a.spot.x);
    const x = edge.right + 26, need = c => c.rows.length * 13 + 7, tops = [];
    calls.forEach((c, i) => { tops[i] = Math.max(c.spot.y - need(c) / 2, i ? tops[i - 1] + need(calls[i - 1]) : edge.above); });
    for (let i = calls.length - 1, floor = Math.max(edge.below, calls.reduce((s, c) => s + need(c), edge.above)); i >= 0; i--) { tops[i] = Math.min(tops[i], floor - need(calls[i])); floor = tops[i]; }
    calls.forEach((c, i) => {
      const y = tops[i] + 10, mid = tops[i] + (c.rows.length * 13) / 2, wide = Math.max(...c.rows.map(r => r.length)) * 5.9;
      svg.splice(dimStart, 0, `<g data-rule="${esc(c.c.rule)}">${line([x - 4, mid], [c.spot.x, c.spot.y], INK, .6)}<circle cx="${n2(c.spot.x)}" cy="${n2(c.spot.y)}" r="2.2" fill="${INK}"/>${c.rows.map((r, n) => words(x, y + n * 13, r, {weight: n ? 400 : 700})).join('')}</g>`);
      put(x, tops[i], wide, c.rows.length * 13, c.rows.join(' ')); deep = Math.max(deep, tops[i] + need(c));
    });
    edge.above = Math.min(edge.above, tops[0]); edge.right = x + Math.max(...calls.flatMap(c => c.rows.map(r => r.length))) * 5.9;
  }
  const title = view === 'side' ? 'SIDE, FROM THE RIGHT' : view === 'rear' ? 'FROM THE BACK' : 'FROM THE FRONT', bottom = Math.max(edge.below, deep) + 22;
  svg.push(words(0, bottom, title, {size: 10, fill: SOFT, extra: ' letter-spacing="1.1"'})); put(0, bottom - 9, title.length * 7.4, 11, title);
  return {view, svg: svg.join(''), labels, x0: edge.left, y0: edge.above - 4, w: Math.max(edge.right, title.length * 7.4) - edge.left, h: bottom + 4 - edge.above + 4, map: {h0, h1, v0, v1, k, flip: !!eye.flip}};
}

const GOOD = 3.4; // page units per inch. Below this the back view moves to a page of its own.
function fit(assembly, views, result, length) {
  for (let k = 30; ; k *= .95) {
    const cells = views.map(v => drawView(assembly, v, result, k, length)), up = Math.max(...cells.map(c => -c.y0)); // views share a floor line
    const plan = {k, cells, up, w: cells.reduce((s, c) => s + c.w, 0) + 34 * (cells.length - 1), h: up + Math.max(...cells.map(c => c.h + c.y0))};
    plan.forced = plan.w > PAGE.w || plan.h > PAGE.h;
    if (!plan.forced || k < .3) return plan;
  }
}

// {pages: [{svg, labels, forced, places}], result}. places: where each view sits on its page, for turning a click into a piece.
export function rulesSheet(assembly, set, {length = shopLength, views} = {}) {
  const result = applyRules(set, assembly), wanted = Object.keys(VIEWS).filter(v => views ? views.includes(v) : v === 'front' || result.dims.some(d => d.view === v) || result.callouts.some(c => c.view === v));
  let plans = [fit(assembly, wanted, result, length)];
  if (plans[0].k < GOOD && wanted.includes('rear') && wanted.length > 1) plans = [fit(assembly, wanted.filter(v => v !== 'rear'), result, length), fit(assembly, ['rear'], result, length)];
  const sheet = {id: assembly.id, name: assembly.name, house: assembly.house, questions: [], status: assembly.status ?? 'Drawing under review'};
  return {result, pages: plans.map((plan, n) => {
    let x = PAGE.x + (PAGE.w - plan.w) / 2; const labels = [], places = [];
    const body = plan.cells.map(c => {
      const dx = x - c.x0, dy = PAGE.y + (PAGE.h - plan.h) / 2 + plan.up; x += c.w + 34;
      labels.push(...c.labels.map(l => ({...l, x: l.x + dx, y: l.y + dy}))); places.push({view: c.view, dx, dy, ...c.map});
      return `<g data-view="${c.view}" transform="translate(${n2(dx)} ${n2(dy)})">${c.svg}</g>`;
    }).join('\n');
    return {svg: frame(sheet, body, n + 1, plans.length, `1:${Math.round(100 / plan.k)}`), labels, forced: plan.forced, places};
  })};
}

// The piece edge nearest a point on the page: {view, axis, edge, part, at}
export function edgeAt(assembly, places, x, y, reach = 9) {
  let best = null;
  for (const p of places) {
    const eye = VIEWS[p.view], tall = (p.v1 - p.v0) * p.k, h = p.flip ? p.h1 - (x - p.dx) / p.k : p.h0 + (x - p.dx) / p.k, v = p.v0 + (tall - (y - p.dy)) / p.k, near = reach / p.k;
    if (h < p.h0 - near || h > p.h1 + near || v < p.v0 - near || v > p.v1 + near) continue;
    for (const m of assembly.members) {
      const b = bounds(m);
      for (const [i, o, here, there] of [[eye.h, eye.v, h, v], [eye.v, eye.h, v, h]]) for (const edge of ['min', 'max']) {
        const off = Math.abs(b[edge][i] - here), out = Math.max(0, b.min[o] - there, there - b.max[o]);
        if (off > near || out > near) continue;
        const within = here >= b.min[i] - 1e-6 && here <= b.max[i] + 1e-6, score = off * p.k + out * p.k + (within ? 0 : 4) + (isCover(m) ? 2 : 0);
        if (!best || score < best.score) best = {view: p.view, axis: AXES[i], edge, part: m.id, score, at: b[edge][i], across: [b.min[o], b.max[o]]};
      }
    }
  }
  return best;
}
export function pieceAt(assembly, places, x, y) {
  for (const p of places) {
    const eye = VIEWS[p.view], h = p.flip ? p.h1 - (x - p.dx) / p.k : p.h0 + (x - p.dx) / p.k, v = p.v1 - (y - p.dy) / p.k;
    const hit = assembly.members.filter(m => { const b = bounds(m); return h >= b.min[eye.h] && h <= b.max[eye.h] && v >= b.min[eye.v] && v <= b.max[eye.v]; }).sort((a, b) => isCover(a) - isCover(b) || Math.min(a.size[eye.h], a.size[eye.v]) - Math.min(b.size[eye.h], b.size[eye.v]))[0];
    if (hit) return {view: p.view, part: hit.id};
  }
  return null;
}
