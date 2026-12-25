// The printable sheets for an assembly: the first page is the drawing, the pages after it are the cut list,
// fastening, build order and open questions. Colors and title block match the part sheet.
import {esc, showLength} from './part-sheet.js';
import {bounds, contacts, cutList, heart, issued, others} from './assembly-model.js';

const PAGE = {w: 1100, h: 850, edge: 24, block: 62}, GREEN = '#0f8a57', INK = '#14110c', SOFT = '#6f6a60', RULE = '#d8d2c6', HOLD = '#b3261e';
const SANS = `'Helvetica Neue',Arial,sans-serif`, MONO = `'SF Mono',Menlo,Consolas,monospace`, SIZE = 11, WIDE = SIZE * .61, ROW = 30;
const FILL = [[/osb|plywood|beadboard|drywall|gypsum/i, '#f4ecd8'], [/^1x|trim|pine|mdf|oak/i, '#f3e3c3'], [/^2x|^4x|lumber/i, '#ead9b5'], [/concrete/i, '#e3e2de'], [/foam|insul/i, '#e6eef5'], [/^3\/8 sheet/, '#f4ecd8']];
const fillFor = m => FILL.find(([k]) => k.test(m.stock))?.[1] ?? '#ecebe7';
const n2 = x => String(Math.round(x * 100) / 100);
const round = v => Math.round(v * 16) / 16;

// Feet and inches from 4 feet up, to the nearest sixteenth.
export function shopLength(value) {
  const v = round(Math.abs(value)), feet = Math.floor(v / 12);
  return v < 48 ? showLength(v, 'in') : `${feet}′-${showLength(v - feet * 12, 'in')}`;
}

export const line = (a, b, stroke = GREEN, width = .8) => `<line x1="${n2(a[0])}" y1="${n2(a[1])}" x2="${n2(b[0])}" y2="${n2(b[1])}" stroke="${stroke}" stroke-width="${width}"/>`;
export const words = (x, y, text, {size = SIZE, fill = INK, anchor = 'start', font = SANS, weight = 400, extra = ''} = {}) => `<text x="${n2(x)}" y="${n2(y)}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${extra}>${esc(text)}</text>`;
export const VIEW = { // which axes the page shows, and which way the eye looks: near returns larger for closer
  top: {h: 0, v: 1, near: b => b.max[2], name: 'TOP VIEW'}, bottom: {h: 0, v: 1, flip: true, near: b => -b.min[2], name: 'SEEN FROM BELOW'},
  front: {h: 0, v: 2, near: b => -b.min[1], name: 'FRONT VIEW'}, back: {h: 0, v: 2, near: b => b.max[1], name: 'BACK VIEW, THROUGH THE FRONT'},
  rear: {h: 0, v: 2, flip: true, near: b => b.max[1], name: 'SEEN FROM THE BACK'}, // a true view from behind: left and right change places
  side: {h: 1, v: 2, near: b => b.max[0], name: 'SIDE VIEW'}};

function shapeIn(m, eye) { // the member's outline as this view sees it
  const b = bounds(m), [p, q] = m.outline ? others(m.along) : [];
  if (m.outline && p === eye.h && q === eye.v) return m.outline;
  return [[b.min[eye.h], b.min[eye.v]], [b.max[eye.h], b.min[eye.v]], [b.max[eye.h], b.max[eye.v]], [b.min[eye.h], b.max[eye.v]]];
}

// Runs of three or more equal gaps become one dimension: 22 × 2′-0″
function grouped(at) {
  const out = [], step = i => at[i + 1] - at[i];
  for (let i = 0; i < at.length - 1;) {
    let j = i + 1;
    while (j < at.length - 1 && Math.abs(step(j) - step(i)) < .02) j++;
    if (j - i >= 3) out.push({a: at[i], b: at[j], ticks: at.slice(i, j + 1), text: `${j - i} × ${shopLength(step(i))}`});
    else for (let k = i; k < j; k++) out.push({a: at[k], b: at[k + 1], ticks: [at[k], at[k + 1]], text: shopLength(step(k))});
    i = j;
  }
  return out;
}
function spread(wanted, room, low, high) { // move centres apart until each has its room, staying in order
  const order = wanted.map((v, i) => ({v, i})).sort((a, b) => a.v - b.v), at = [];
  order.forEach((o, n) => { at[n] = Math.max(o.v, n ? at[n - 1] + room : low); });
  for (let n = at.length - 1, top = high; n >= 0; n--) { at[n] = Math.min(at[n], top); top = at[n] - room; }
  const out = []; order.forEach((o, n) => { out[o.i] = at[n]; });
  return out;
}

// One view at scale k (page units per inch). Returns svg with its own origin, its extent and every label's box.
function drawView(assembly, view, marks, k) {
  const eye = VIEW[view.view], show = assembly.members.filter(m => !view.roles || view.roles.includes(m.role)), svg = [], labels = [];
  const boxes = show.map(m => ({m, b: bounds(m), shape: shapeIn(m, eye)})).sort((a, b) => eye.near(a.b) - eye.near(b.b));
  const gaps = view.openings ?? [], edge = (i, side) => i === eye.h ? gaps.map(o => o[side][0]) : i === eye.v ? gaps.map(o => o[side][1]) : [];
  const sized = i => (view.dims ?? []).filter(d => d.axis === NAMES[i]).flatMap(d => d.at); // a size may reach past the pieces drawn
  const low = i => Math.min(...boxes.map(x => x.b.min[i]), ...edge(i, 'from'), ...sized(i)), high = i => Math.max(...boxes.map(x => x.b.max[i]), ...edge(i, 'to'), ...sized(i));
  const [h0, h1, v0, v1] = [low(eye.h), high(eye.h), low(eye.v), high(eye.v)], w = (h1 - h0) * k, tall = (v1 - v0) * k;
  const X = h => (eye.flip ? h1 - h : h - h0) * k, Y = v => tall - (v - v0) * k, put = (x, y, bw, bh, text) => labels.push({x, y, w: bw, h: bh, text});
  const loop = pts => `M${pts.map(p => `${n2(X(p[0]))} ${n2(Y(p[1]))}`).join('L')}Z`;
  for (const {m, shape} of boxes) svg.push(`<path data-id="${esc(m.id)}" d="${[shape, ...(shape === m.outline ? m.holes ?? [] : [])].map(loop).join('')}" fill-rule="evenodd" fill="${fillFor(m)}" stroke="${INK}" stroke-width=".9"/>`);
  for (const o of gaps) { const x = [X(o.from[0]), X(o.to[0])].sort((a, b) => a - b); svg.push(`<rect data-opening="1" x="${n2(x[0])}" y="${n2(Y(o.to[1]))}" width="${n2(x[1] - x[0])}" height="${n2((o.to[1] - o.from[1]) * k)}" fill="none" stroke="${HOLD}" stroke-width="1.2" stroke-dasharray="7 4"/>`); }
  const visible = ({b}, n) => { // the middle of the piece, if nothing nearer covers it
    const h = (b.min[eye.h] + b.max[eye.h]) / 2, v = (b.min[eye.v] + b.max[eye.v]) / 2;
    return !boxes.slice(n + 1).some(o => o.b.min[eye.h] < h && h < o.b.max[eye.h] && o.b.min[eye.v] < v && v < o.b.max[eye.v]);
  };
  // Marks: a letter on the piece when there is room, otherwise in a row above the view with a leader.
  const lifted = [];
  for (const row of marks) {
    const seen = boxes.map((x, n) => ({...x, n})).filter(x => row.ids.includes(x.m.id) && visible(x, x.n));
    if (!seen.length) continue;
    const span = x => [(x.b.max[eye.h] - x.b.min[eye.h]) * k, (x.b.max[eye.v] - x.b.min[eye.v]) * k], center = x => [X((x.b.min[eye.h] + x.b.max[eye.h]) / 2), Y((x.b.min[eye.v] + x.b.max[eye.v]) / 2)];
    const shaped = x => x.m.outline && !others(x.m.along).some(i => i !== eye.h && i !== eye.v), tight = x => shaped(x) && heart(x.m).room * 2 * k < 12;
    const middle = x => { if (!shaped(x)) return center(x); const c = [], q = heart(x.m); others(x.m.along).forEach((i, n) => { c[i] = q[n]; }); return [X(c[eye.h]), Y(c[eye.v])]; };
    const best = seen.sort((a, b) => Math.min(...span(b)) - Math.min(...span(a)))[0], [cx, cy] = middle(best), room = row.mark.length * 9 + 8;
    if (!tight(best) && span(best)[0] >= room + 2 && span(best)[1] >= 17 && !labels.some(l => cx - room / 2 < l.x + l.w && l.x < cx + room / 2 && cy - 9 < l.y + l.h && l.y < cy + 9)) {
      svg.push(words(cx, cy + 5, row.mark, {size: 14, weight: 700, anchor: 'middle'})); put(cx - room / 2, cy - 8, room, 16, row.mark);
    } else { // point at the end nearest the row, just inside the piece
      const [x, n] = seen.map(o => [o, Y(o.b.max[eye.v])]).sort((p, q) => p[1] - q[1] || center(p[0])[0] - center(q[0])[0]).find(([o]) => Math.max(...span(o)) >= Math.max(...span(best)) * .5);
      const [mx, my] = middle(x);
      lifted.push(tight(x) ? {row, x: mx, y: my} : {row, x: center(x)[0], y: n + Math.min(span(x)[1] / 2, 12)});
    }
  }
  let up = 0, down = tall, left = 0, right = w;
  if (lifted.length) {
    const at = spread(lifted.map(l => l.x), 24, 0, Math.max(w, 24 * (lifted.length - 1)));
    lifted.forEach((l, i) => {
      svg.push(line([at[i], -20], [l.x, l.y], INK, .6), `<circle cx="${n2(l.x)}" cy="${n2(l.y)}" r="1.8" fill="${INK}"/>`, `<circle cx="${n2(at[i])}" cy="-30" r="10.5" fill="#fff" stroke="${INK}"/>`, words(at[i], -26, l.row.mark, {size: 12, weight: 700, anchor: 'middle'}));
      put(at[i] - 10.5, -40.5, 21, 21, l.row.mark); right = Math.max(right, at[i] + 12);
    });
    up = -44;
  }
  const slash = (x, y) => line([x - 3, y + 3], [x + 3, y - 3], INK, 1.1);
  for (const d of view.dims ?? []) {
    const flat = d.axis === NAMES[eye.h], at = [...new Set(d.at.map(v => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b), parts = d.group === false ? at.slice(1).map((b, i) => ({a: at[i], b, ticks: [at[i], b], text: shopLength(b - at[i])})) : grouped(at);
    const ends = at.map(v => flat ? X(v) : Y(v)).sort((a, b) => flat ? a - b : b - a);
    if (flat) {
      const fits = parts.map(p => (p.b - p.a) * k >= p.text.length * WIDE + 8), tightest = Math.max(0, ...parts.filter((_, i) => !fits[i]).map(p => p.text.length * WIDE)), above = d.side === 'above';
      const y = above ? up - 16 : down + 18;
      for (const x of ends) svg.push(line([x, above ? Math.min(-2, up + 40) : tall + 2], [x, y + (above ? -4 : 4)], GREEN, .45));
      svg.push(line([ends[0], y], [ends.at(-1), y]));
      parts.forEach((p, i) => { p.ticks.forEach(t => svg.push(slash(X(t), y))); if (fits[i]) { const c = (X(p.a) + X(p.b)) / 2, tw = p.text.length * WIDE; svg.push(`<rect x="${n2(c - tw / 2 - 2)}" y="${n2(y - 6)}" width="${n2(tw + 4)}" height="12" fill="#fff"/>`, words(c, y + 4, p.text, {fill: GREEN, font: MONO, anchor: 'middle'})); put(c - tw / 2, y - 6, tw, 12, p.text); } });
      const tight = parts.filter((_, i) => !fits[i]), centers = spread(tight.map(p => (X(p.a) + X(p.b)) / 2), 14, -6, w + 6);
      tight.forEach((p, i) => { const c = centers[i], tw = p.text.length * WIDE, y1 = above ? y - 14 : y + 14, mid = (X(p.a) + X(p.b)) / 2; svg.push(line([mid, y], [c, y1], GREEN, .5), `<rect x="${n2(c - 5)}" y="${n2(above ? y1 - 3 - tw : y1 + 1)}" width="11" height="${n2(tw + 2)}" fill="#fff"/>`, words(0, 0, p.text, {fill: GREEN, font: MONO, anchor: above ? 'start' : 'end', extra: ` transform="translate(${n2(c + 4)} ${n2(y1 + (above ? -2 : 2))}) rotate(-90)"`})); put(c - 6, above ? y1 - 2 - tw : y1 + 2, 12, tw, p.text); left = Math.min(left, c - 6); right = Math.max(right, c + 6); });
      const deep = tight.length ? tightest + 20 : 8;
      if (above) up = y - deep; else down = y + deep;
    } else {
      const wide = Math.max(...parts.map(p => p.text.length * WIDE)), onLeft = d.side !== 'right', x = onLeft ? left - 16 : right + 16;
      for (const y of ends) svg.push(line([onLeft ? -2 : w + 2, y], [x + (onLeft ? -4 : 4), y], GREEN, .45));
      svg.push(line([x, ends[0]], [x, ends.at(-1)]));
      const centers = spread(parts.map(p => (Y(p.a) + Y(p.b)) / 2), 14, 0, tall);
      parts.forEach((p, i) => { p.ticks.forEach(t => svg.push(slash(x, Y(t)))); const mid = (Y(p.a) + Y(p.b)) / 2, tw = p.text.length * WIDE, x1 = x + (onLeft ? -12 : 12); svg.push(line([x, mid], [x1, centers[i]], GREEN, .5), words(x1 + (onLeft ? -2 : 2), centers[i] + 4, p.text, {fill: GREEN, font: MONO, anchor: onLeft ? 'end' : 'start'})); put(onLeft ? x1 - 2 - tw : x1 + 2, centers[i] - 6, tw, 12, p.text); up = Math.min(up, centers[i] - 8); down = Math.max(down, centers[i] + 8); });
      if (onLeft) left = x - 16 - wide; else right = x + 16 + wide;
    }
  }
  const title = view.title ?? eye.name;
  down += 20; svg.push(words(left, down - 2, title, {size: 10, fill: SOFT, extra: ' letter-spacing="1.2"'})); put(left, down - 11, title.length * 7.6, 11, title); right = Math.max(right, left + title.length * 7.6);
  return {svg: svg.join(''), labels, x0: left, y0: up, w: right - left, h: down - up};
}
const NAMES = ['x', 'y', 'z'];

function wrap(text, chars) {
  const out = []; let row = '';
  for (const word of String(text).split(/\s+/)) { if (row && row.length + word.length + 1 > chars) { out.push(row); row = word; } else row = row ? `${row} ${word}` : word; }
  return row ? [...out, row] : out;
}
export function frame(assembly, body, page, pages, scale) { // status replaces the line that says whether to build
  const {w, h, edge, block} = PAGE, floor = h - edge - block, out = issued(assembly), n = assembly.questions.length;
  const cells = [['MODULE', `${assembly.id} · ${assembly.name}`, 400, 16], ['SCALE', scale, 110, 12], ['HOUSE', assembly.house ?? 'Seed Eco-Home 4', 170, 12], ['SHEET', `${page} of ${pages}`, 80, 12], ['STATUS', assembly.status ?? (out ? 'For building' : `Do not build. ${n} open question${n === 1 ? '' : 's'}`), 292, 13]];
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="11in" height="8.5in" role="img"><title>${esc(`${assembly.id} ${assembly.name}, sheet ${page}`)}</title><rect width="${w}" height="${h}" fill="#fff"/>`, body,
    `<rect x="${edge}" y="${edge}" width="${w - 2 * edge}" height="${h - 2 * edge}" fill="none" stroke="${INK}" stroke-width="1.4"/><rect x="${edge}" y="${floor}" width="${w - 2 * edge}" height="${block}" fill="${out ? '#faf8f4' : '#fff3ec'}" stroke="${INK}" stroke-width="1.4"/>`];
  let x = edge;
  cells.forEach(([head, value, room, size], i) => {
    if (i) svg.push(line([x, floor], [x, h - edge], RULE, 1));
    const fit = Math.min(size, (room - 20) / (String(value).length * .56));
    svg.push(words(x + 10, floor + 19, head, {size: 9, fill: '#8a8478', extra: ' letter-spacing="1.2"'}), words(x + 10, floor + 43, value, {size: fit, weight: i === 0 || i === 4 ? 700 : 400, fill: i === 4 && !out ? HOLD : INK})); x += room;
  });
  svg.push(words(edge, h - 8, 'Iconic CAD / Open Source Ecology · CC BY-SA 4.0', {size: 9, fill: SOFT}), '</svg>');
  return svg.join('\n');
}

// → [{svg, labels, shrink}], one entry per page. shrink below 1 means the drawing did not fit at reading size.
export function assemblySheets(assembly) {
  const {w, h, edge, block} = PAGE, area = {x: edge + 16, y: edge + 14, w: w - 2 * edge - 32, h: h - 2 * edge - block - 28}, marks = cutList(assembly), pages = [];
  const sheets = Math.max(...assembly.views.map(v => (v.page ?? 1)));
  for (let page = 1; page <= sheets; page++) {
    const views = assembly.views.filter(v => (v.page ?? 1) === page);
    const place = k => { // views side by side in rows, a new row when the page is full
      const cells = views.map(v => drawView(assembly, v, marks, k * (v.zoom ?? 1))); let x = 0, y = 0, deep = 0, wide = 0;
      for (const c of cells) { if (x && x + c.w > area.w) { x = 0; y += deep + 26; deep = 0; } c.x = x; c.y = y; x += c.w + 40; wide = Math.max(wide, x - 40); deep = Math.max(deep, c.h); }
      return {cells, w: wide, h: y + deep, k};
    };
    let best = null;
    for (let k = 40; k > .02; k *= .94) { const plan = place(k); if (plan.w <= area.w && plan.h <= area.h) { best = plan; break; } }
    best ??= {...place(.1), forced: true};
    const left = area.x + (area.w - best.w) / 2, top = area.y + (area.h - best.h) / 2, labels = [];
    const body = best.cells.map(c => { const x = left + c.x - c.x0, y = top + c.y - c.y0; labels.push(...c.labels.map(l => ({...l, x: l.x + x, y: l.y + y}))); return `<g transform="translate(${n2(x)} ${n2(y)})">${c.svg}</g>`; }).join('\n');
    pages.push({body, labels, scale: views.some(v => v.zoom) ? 'As noted, fit to page' : `1:${Math.round(100 / best.k)}`, forced: best.forced});
  }
  // tables: two columns of blocks that flow onto as many pages as they need
  const col = {w: (area.w - 34) / 2}, blocks = [], cell = (x, text, more) => ({x, text: String(text), ...more});
  // The stock column moves left to make room, and a size that still does not fit goes on a line of its own.
  const table = ms => {
    const size = m => m.cut.map(shopLength).join(' × ') + (m.shaped ? ', shaped' : ''), most = f => Math.max(...ms.map(m => String(f(m)).length)), at = Math.max(62 + most(m => m.name) * 6.1 + 10, Math.min(270, col.w - most(size) * WIDE - most(m => m.stock) * 6.1 - 10));
    return [at, ms.flatMap(m => { const end = cell(col.w, size(m), {anchor: 'end', font: MONO}), start = [cell(0, m.mark, {weight: 700}), cell(30, m.qty), cell(62, m.name), cell(at, m.stock, {fill: SOFT})]; return at + m.stock.length * 6.1 + 8 + size(m).length * WIDE > col.w ? [{cells: start}, {cells: [end]}] : [{cells: [...start, end]}]; })];
  };
  const listed = (title, ms, last) => { if (!ms.length) return; const [at, rows] = table(ms); block2(title, [{cells: [cell(0, 'Mark', {fill: SOFT}), cell(30, 'Qty', {fill: SOFT}), cell(62, 'Piece', {fill: SOFT}), cell(at, 'Stock', {fill: SOFT}), cell(col.w, last, {fill: SOFT, anchor: 'end'})]}, ...rows]); };
  const block2 = (title, rows) => rows.length && blocks.push({title, rows});
  const cut = marks.filter(m => !m.bought && !m.whole && !m.area), areas = marks.filter(m => m.area), whole = marks.filter(m => m.whole), bought = marks.filter(m => m.bought);
  listed('CUT LIST', cut, 'Cut to'); listed('AREAS TO COVER', areas, 'Size'); listed('MADE AS ONE PIECE', whole, 'Size'); listed('BUY. DO NOT CUT', bought, 'Size');
  const names = Object.fromEntries(assembly.members.map(m => [m.role, m.roleName ?? m.role.replaceAll('_', ' ')]));
  const para = (lead, text, more = {}) => wrap(text, Math.floor((col.w - 26) / 5.7)).map((row, i) => ({cells: [...(i ? [] : [cell(0, lead, {weight: 700, ...more})]), cell(26, row, more)], last: false}));
  // One line for each joint, or one line for a fastener that four or more joints share.
  const claims = new Map();
  for (const j of assembly.joints) { const how = `${/^\d+$/.test(j.count ?? '') ? `${j.count} ${j.fastener}` : [j.fastener, j.count].filter(Boolean).join(', ')}${j.spacing ? `, ${j.spacing}` : ''}${j.note ? `. ${j.note}` : ''}`; claims.set(how, [...(claims.get(how) ?? []), `${names[j.between[0]]} to ${names[j.between[1]]}`]); }
  block2('FASTENING', [...claims].flatMap(([how, where]) => where.length > 3 ? para('•', claims.size === 1 && contacts(assembly).every(c => assembly.joints.some(j => [...j.between].sort().join('|') === c.between.join('|'))) ? `every joint: ${how}` : `${how}: ${where.join('; ')}`) : where.flatMap(w => para('•', `${w}: ${how}`))));
  block2('ON OSE’S MATERIALS LIST', (assembly.materials ?? []).flatMap(m => para('•', m.text)));
  block2('BUILD ORDER', assembly.steps.flatMap((s, i) => para(`${i + 1}.`, s.text)));
  block2('NOTES', assembly.notes.flatMap(n => para('•', n)));
  block2('OPEN QUESTIONS', assembly.questions.flatMap((q, i) => para(`${i + 1}.`, q.ask, {fill: HOLD})));
  let body = [], labels = [], c = 0, y = area.y + 14;
  const flush = () => { pages.push({body: body.join('\n'), labels, scale: ' '}); body = []; labels = []; c = 0; y = area.y + 14; }, bottom = area.y + area.h - 6;
  const next = () => { if (c) flush(); else { c = 1; y = area.y + 14; } };
  for (const b of blocks) {
    if (y + 52 > bottom) next();
    const head = more => { const x = area.x + c * (col.w + 34); body.push(words(x, y, b.title + (more ? ', continued' : ''), {size: 12, weight: 700, fill: GREEN, extra: ' letter-spacing="1.2"'}), line([x, y + 6], [x + col.w, y + 6], RULE, 1)); y += 24; };
    head();
    for (const row of b.rows) {
      if (y > bottom) { next(); head(true); }
      const x = area.x + c * (col.w + 34);
      for (const {x: dx, text, ...more} of row.cells) { body.push(words(x + dx, y, text, more)); const tw = text.length * (more.font ? WIDE : 5.6); labels.push({x: more.anchor === 'end' ? x + dx - tw : x + dx, y: y - 9, w: tw, h: 11, text}); }
      y += 16;
    }
    y += 22;
  }
  if (body.length) flush();
  return pages.map((p, i) => ({svg: frame(assembly, p.body, i + 1, pages.length, p.scale), labels: p.labels, forced: !!p.forced}));
}

// Text that runs off the page or over other text, as messages.
export function sheetProblems(sheets) {
  const out = [];
  sheets.forEach(({labels, forced}, n) => {
    if (forced) out.push(`Sheet ${n + 1}: the views do not fit. Use fewer dimensions or put a view on another page.`);
    labels.forEach((a, i) => {
      if (a.x < PAGE.edge || a.y < PAGE.edge || a.x + a.w > PAGE.w - PAGE.edge || a.y + a.h > PAGE.h - PAGE.edge - PAGE.block) out.push(`Sheet ${n + 1}: "${a.text}" runs off the page.`);
      for (const b of labels.slice(i + 1)) if (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1) out.push(`Sheet ${n + 1}: "${a.text}" and "${b.text}" overlap.`);
    });
  });
  return out;
}
