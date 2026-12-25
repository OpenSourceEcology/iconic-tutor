// A module made of several pieces: walls, floors, plates, stairs, trim. Sizes are inches.
// The format is in docs/assembly-format.md.
const AXIS = {x: 0, y: 1, z: 2}, NAMES = ['x', 'y', 'z'];
export const others = along => NAMES.filter(n => n !== along).map(n => AXIS[n]);

// The space a member takes up: {min: [x, y, z], max: [x, y, z]}
export function bounds(member) {
  if (!member.outline) return {min: [...member.at], max: member.at.map((v, i) => v + member.size[i])};
  const min = [], max = [], [a, b] = others(member.along), i = AXIS[member.along];
  min[a] = Math.min(...member.outline.map(p => p[0])); max[a] = Math.max(...member.outline.map(p => p[0]));
  min[b] = Math.min(...member.outline.map(p => p[1])); max[b] = Math.max(...member.outline.map(p => p[1]));
  min[i] = member.from; max[i] = member.from + member.thickness;
  return {min, max};
}
export const sizeOf = member => { const {min, max} = bounds(member); return max.map((v, i) => v - min[i]); };

// Fill in a module's parameters and build it. overrides is {name: value}.
export function makeAssembly(family, id, overrides = {}) {
  const module = family.MODULES[id], values = {};
  if (!module) throw new Error(`${id} is not in this family.`);
  for (const [name, p] of Object.entries(module.parameters)) values[name] = overrides[name] ?? p.value;
  for (const name of Object.keys(overrides)) if (!(name in module.parameters)) throw new Error(`${id} has no parameter ${name}.`);
  const made = module.build(values);
  return {schema: 'ose.assembly/1', id, name: module.name, sheet: module.sheet, family: family.KEY, units: 'in', values, parameters: module.parameters,
    members: made.members, views: made.views, joints: made.joints ?? module.joints ?? [], steps: made.steps ?? module.steps ?? [], questions: once(made.questions ?? module.questions ?? []), materials: made.materials ?? module.materials ?? [], notes: made.notes ?? module.notes ?? []};
}

// The same question on several joints is one question.
function once(list) {
  const pairs = q => !q.between ? [] : Array.isArray(q.between[0]) ? q.between : [q.between], found = new Map();
  for (const q of list) { const seen = found.get(q.ask), all = [...(seen ? pairs(seen) : []), ...pairs(q)]; found.set(q.ask, {...(seen ?? q), ...(all.length ? {between: all} : {})}); }
  return [...found.values()];
}

const GAP = 1 / 16; // pieces drawn this close are touching
const overlap = (a, b, i) => Math.min(a.max[i], b.max[i]) - Math.max(a.min[i], b.min[i]);

// Pairs of roles that touch, face to face, with one example of each: [{between: [role, role], example: [id, id]}]
export function contacts(assembly) {
  const boxes = assembly.members.map(m => ({m, ...bounds(m)})), found = new Map();
  boxes.forEach((a, n) => boxes.slice(n + 1).forEach(b => {
    const o = [0, 1, 2].map(i => overlap(a, b, i));
    if (a.m.unit && a.m.unit === b.m.unit || a.m.whole && a.m.whole === b.m.whole) return; // comes assembled, or is one piece
    if (o.some(v => v < -GAP) || o.filter(v => v > GAP).length < 2) return;
    const between = [a.m.role, b.m.role].sort(), key = between.join('|');
    if (!found.has(key)) found.set(key, {between, example: [a.m.id, b.m.id]});
  }));
  return [...found.values()];
}

// Is a point inside a member, at least t from its surface?
function inside(m, box, p, t) {
  if ([0, 1, 2].some(i => p[i] < box.min[i] + t || p[i] > box.max[i] - t)) return false;
  if (!m.outline) return true;
  const [a, b] = others(m.along), [u, v] = [p[a], p[b]];
  let odd = false;
  for (const pts of [m.outline, ...(m.holes ?? [])]) for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length], l = Math.hypot(x2 - x1, y2 - y1), k = l && Math.max(0, Math.min(1, ((u - x1) * (x2 - x1) + (v - y1) * (y2 - y1)) / l ** 2));
    if (Math.hypot(x1 + k * (x2 - x1) - u, y1 + k * (y2 - y1) - v) < t) return false;
    if (y1 > v !== y2 > v && u < (x2 - x1) * (v - y1) / (y2 - y1) + x1) odd = !odd;
  }
  return odd;
}
// The middle of a member as [u, v] on the two axes it is outlined on. When that lands outside the shape or on its edge, the roomiest point inside.
const hearts = new WeakMap();
export function heart(m) {
  if (hearts.has(m)) return hearts.get(m);
  const box = bounds(m), [a, b] = others(m.along), mid = [a, b].map(i => (box.min[i] + box.max[i]) / 2), at = ([u, v]) => { const p = [0, 1, 2].map(i => (box.min[i] + box.max[i]) / 2); p[a] = u; p[b] = v; return p; };
  const room = q => { let t = 0; for (let step = Math.max(box.max[a] - box.min[a], box.max[b] - box.min[b]) / 4, n = 0; n < 9; n++, step /= 2) if (inside({...m, thickness: 1e9}, {min: box.min.map((v, i) => i === AXIS[m.along] ? -1e9 : v), max: box.max.map((v, i) => i === AXIS[m.along] ? 1e9 : v)}, at(q), t + step)) t += step; return t; };
  // No point has more room than half the narrow side, so a middle close to that is the answer.
  const half = Math.min(box.max[a] - box.min[a], box.max[b] - box.min[b]) / 2, there = room(mid);
  if (there > 0.02 && there >= half * .85) { hearts.set(m, Object.assign(mid, {room: there})); return mid; }
  const tries = [mid, ...[...Array(23 * 23)].map((_, n) => [box.min[a] + (n % 23 + 1) / 24 * (box.max[a] - box.min[a]), box.min[b] + (Math.floor(n / 23) + 1) / 24 * (box.max[b] - box.min[b])])].map(q => [q, room(q)]);
  const most = Math.max(...tries.map(t => t[1])), far = ([q]) => Math.hypot(q[0] - mid[0], q[1] - mid[1]);
  const longest = m.outline.map((p, i) => [p, m.outline[(i + 1) % m.outline.length]]).sort((p, q) => Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) - Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]))[0];
  // Sheet metal has no room inside: point at the middle of its longest side.
  const best = most > 0.02 ? tries.filter(t => t[1] >= most * .85).sort((p, q) => far(p) - far(q))[0][0] : [0, 1].map(i => (longest[0][i] + longest[1][i]) / 2);
  hearts.set(m, Object.assign(best, {room: most}));
  return hearts.get(m);
}
function sameSpace(a, b) { // boxes are compared exactly, shaped pieces at a grid of points in the space they might share
  const o = [0, 1, 2].map(i => overlap(a, b, i));
  if (o.some(v => v <= 0.02)) return false;
  if (!a.m.outline && !b.m.outline) return true;
  const low = [0, 1, 2].map(i => Math.max(a.min[i], b.min[i])), steps = [1, 3, 5, 7, 9, 11, 13, 15].map(n => n / 16);
  return steps.some(x => steps.some(y => steps.some(z => { const p = [x, y, z].map((f, i) => low[i] + f * o[i]); return inside(a.m, a, p, 0.03) && inside(b.m, b, p, 0.03); })));
}

const pair = roles => [...roles].sort().join('|');
const asked = q => !q.between ? [] : (Array.isArray(q.between[0]) ? q.between : [q.between]).map(pair); // one question may cover several joints
export function openContacts(assembly) { // touching roles that no joint and no question covers
  const covered = new Set([...assembly.joints.map(j => pair(j.between)), ...assembly.questions.flatMap(asked)]);
  return contacts(assembly).filter(c => !covered.has(pair(c.between)));
}

// Everything wrong with an assembly, as plain messages. quotes is library/ichl/house/quotes.json.
export function validateAssembly(assembly, quotes) {
  const out = [], ids = new Set(), roles = new Set(assembly.members.map(m => m.role)), ok = v => typeof v === 'number' && Number.isFinite(v);
  if (!assembly.members.length) out.push('It has no pieces.');
  for (const m of assembly.members) {
    if (!m.id || ids.has(m.id)) out.push(`Two pieces are called ${m.id}.`);
    ids.add(m.id);
    if (!m.role || !m.name || !m.stock) out.push(`${m.id} needs a role, a name and a stock.`);
    const numbers = m.outline ? [...m.outline.flat(), m.from, m.thickness] : [...(m.at ?? []), ...(m.size ?? [])];
    if (numbers.length < 6 || !numbers.every(ok)) out.push(`${m.id} has a position or size that is not a number.`);
    else if (sizeOf(m).some(v => v < 0.01)) out.push(`${m.id} has no thickness, width or length.`);
    if (m.drawnPlain && !(m.outline && quotes[m.drawnPlain])) out.push(`${m.id} is shaped where the house model is plain: that needs an outline and OSE's words.`);
  }
  if (out.length) return out;
  const boxes = assembly.members.map(m => ({m, ...bounds(m)}));
  boxes.forEach((a, n) => boxes.slice(n + 1).forEach(b => {
    if (sameSpace(a, b)) out.push(`${a.m.id} and ${b.m.id} take up the same space.`);
  }));
  for (const [name, p] of Object.entries(assembly.parameters)) {
    if (!p.label || !ok(p.value) || !ok(p.min) || !ok(p.max) || p.min > p.value || p.max < p.value) out.push(`Parameter ${name} needs a label and a value between its limits.`);
    if (!p.source || !(p.source.model || quotes[p.source.quote])) out.push(`Parameter ${name} has no source.`);
  }
  for (const j of assembly.joints) {
    if (!(j.between?.length === 2) || !j.between.every(r => roles.has(r))) out.push(`A joint names a role that is not here: ${j.between}.`);
    if (!j.fastener || !quotes[j.quote]) out.push(`The joint between ${j.between?.join(' and ')} needs a fastener and a quote.`);
    if (j.also && !quotes[j.also]) out.push(`The joint between ${j.between?.join(' and ')} cites a second quote that is not kept.`);
    if (!j.count && !j.spacing && !assembly.questions.some(q => asked(q).includes(pair(j.between)))) out.push(`The joint between ${j.between?.join(' and ')} has no count or spacing, and no question asks for it.`);
  }
  for (const s of assembly.steps) if (!s.text || !quotes[s.quote]) out.push(`Step "${s.text}" needs a quote.`);
  for (const m of assembly.materials ?? []) if (!m?.text || !quotes[m.quote]) out.push(`Material "${m?.text}" needs a quote.`);
  for (const q of assembly.questions) if (!q.ask || !q.why) out.push(`A question needs ask and why: ${q.ask}`);
  for (const c of openContacts(assembly)) out.push(`${c.between[0]} touches ${c.between[1]} (${c.example.join(', ')}) and nothing says how they are fastened.`);
  if (!assembly.views?.length) out.push('It has no views.');
  return out;
}

// A sheet is issued to builders only when nothing about it is still a question.
export const issued = assembly => assembly.questions.length === 0;

const near = (a, b, t = 0.02) => Math.abs(a - b) <= t;
function flatShape(m, pts = m.outline) { // an outline moved to the origin, for comparing shapes
  const u = Math.min(...m.outline.map(p => p[0])), v = Math.min(...m.outline.map(p => p[1]));
  return pts.map(p => [p[0] - u, p[1] - v]);
}
export function samePolygon(a, b, t = 0.05) { // the same corners in the same order, starting anywhere, either way round
  if (a.length !== b.length) return false;
  return [b, [...b].reverse()].some(c => c.some((_, s) => a.every((p, i) => { const q = c[(i + s) % c.length]; return near(p[0], q[0], t) && near(p[1], q[1], t); })));
}
const area = pts => Math.abs(pts.reduce((sum, p, i) => sum + p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1], 0)) / 2;
// The same shape, whether or not a straight run has extra points on it: every corner of each lies on the other's edge.
export function sameOutline(a, b, t = 0.06) {
  const off = ([u, v], pts) => Math.min(...pts.map(([x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length], l = (x2 - x1) ** 2 + (y2 - y1) ** 2, k = l && Math.max(0, Math.min(1, ((u - x1) * (x2 - x1) + (v - y1) * (y2 - y1)) / l)); return Math.hypot(x1 + k * (x2 - x1) - u, y1 + k * (y2 - y1) - v); }));
  const size = pts => Math.max(...[0, 1].map(i => Math.max(...pts.map(p => p[i])) - Math.min(...pts.map(p => p[i]))));
  return a.every(p => off(p, b) <= t) && b.every(p => off(p, a) <= t) && Math.abs(area(a) - area(b)) <= Math.min(t * size(a), area(a) * .08);
}
function alike(a, b) {
  if (a.stock !== b.stock || !!a.outline !== !!b.outline || (a.holes?.length ?? 0) !== (b.holes?.length ?? 0)) return false;
  if (a.holes?.length && (a.along !== b.along || !a.holes.every((h, i) => samePolygon(flatShape(a, h), flatShape(b, b.holes[i]))))) return false;
  const [x, y] = [a, b].map(m => sizeOf(m).sort((p, q) => q - p));
  return x.every((v, i) => near(v, y[i])) && (!a.outline || a.along === b.along && samePolygon(flatShape(a), flatShape(b)) || a.along !== b.along && samePolygon(flatShape(a), flatShape(b)));
}

// What to cut from the stock: [length], or [width, length] when the width is not the stock's own. Actual lumber sizes.
const WIDTHS = {2: 1.5, 3: 2.5, 4: 3.5, 6: 5.5, 8: 7.25, 10: 9.25, 12: 11.25}, THICKS = {1: .75, 2: 1.5, 4: 3.5};
export function cutSize(stock, size) {
  const [, t, w] = /^(\d+)x(\d+)\b/.exec(stock) ?? [], left = [...size].sort((a, b) => a - b), take = v => { const i = left.findIndex(x => near(x, v)); if (i >= 0) left.splice(i, 1); return i >= 0; };
  if (!w || !take(THICKS[t])) return t ? left : left.slice(1); // sheet goods: width and length
  take(WIDTHS[w]);
  return left;
}

// The board a shaped piece is cut from: [thick, wide, long]. A piece drawn at a slant, such as a stringer, is measured along its own edge.
export function boardSize(m) {
  if (!m.outline) return sizeOf(m);
  const spans = m.outline.map((p, i) => {
    const q = m.outline[(i + 1) % m.outline.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, c = (q[0] - p[0]) / l, s = (q[1] - p[1]) / l;
    const span = f => { const v = m.outline.map(f); return Math.max(...v) - Math.min(...v); };
    return [span(([x, y]) => x * c + y * s), span(([x, y]) => y * c - x * s)];
  });
  const flat = sizeOf(m).filter((_, i) => i !== AXIS[m.along]), best = spans.sort((a, b) => a[0] * a[1] - b[0] * b[1])[0];
  return [m.thickness, ...(best[0] * best[1] < 0.8 * flat[0] * flat[1] ? best : flat)];
}

// Four square corners, at any slant: a plain board or sheet set on the roof slope.
const rectangle = pts => pts.length === 4 && pts.every((p, i) => { const [a, b] = [pts[(i + 3) % 4], pts[(i + 1) % 4]].map(q => [q[0] - p[0], q[1] - p[1]]); return Math.abs(a[0] * b[0] + a[1] * b[1]) < .004 * Math.hypot(...a) * Math.hypot(...b); });

// Pieces that are cut the same share a mark: [{mark, qty, name, stock, size: [thick, wide, long], shaped, ids}]
export function cutList(assembly) {
  const groups = [];
  for (const m of assembly.members) {
    const group = groups.find(g => g.name === m.name && alike(g.first, m));
    if (group) group.ids.push(m.id); else groups.push({first: m, name: m.name, stock: m.stock, ids: [m.id]});
  }
  const letters = n => (n >= 26 ? letters(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + n % 26);
  return groups.map((g, n) => ({mark: letters(n), qty: g.ids.length, name: g.name, stock: g.stock, size: sizeOf(g.first).sort((a, b) => a - b), cut: cutSize(g.stock, boardSize(g.first)), shaped: !!g.first.outline && (!!g.first.holes?.length || !rectangle(g.first.outline)), area: !!g.first.area, bought: !!(g.first.unit || g.first.bought), whole: !!g.first.whole, ids: g.ids}));
}

// Compare with the solids OSE drew. solids come from library/ichl/house/sh4-members.json, origin is where this
// module's 0, 0, 0 sits in the house. → {match, missing: [solid], extra: [member id], same: n}
// One solid of the house against the members that make it up: the same bounds, the same volume, and the same shape
// where the house was cut, 47% of the way through in each direction.
function sameSolid(s, parts, origin, tolerance) {
  const boxes = parts.map(m => ({m, ...bounds(m)})), move = p => p.map((v, i) => v - origin[i]);
  const low = [0, 1, 2].map(i => Math.min(...boxes.map(b => b.min[i])) + origin[i]), size = [0, 1, 2].map(i => Math.max(...boxes.map(b => b.max[i])) + origin[i] - low[i]);
  if (!low.every((v, i) => near(v, s.at[i], tolerance)) || !size.every((v, i) => near(v, s.size[i], tolerance))) return false;
  const volume = parts.reduce((sum, m) => sum + (m.outline ? (area(m.outline) - (m.holes ?? []).reduce((all, hole) => all + area(hole), 0)) * m.thickness : m.size[0] * m.size[1] * m.size[2]), 0), box = s.size[0] * s.size[1] * s.size[2];
  if (Math.abs(volume / box - (s.fill ?? 1)) > 0.004 || s.fill && !s.outline && !s.sections) return false;
  return Object.entries(s.sections ?? {}).every(([axis, loops]) => {
    const i = NAMES.indexOf(axis), [a, b] = others(axis), steps = [...Array(37)].map((_, n) => (n + .4137) / 37);
    return steps.every(u => steps.every(v => {
      const p = []; p[i] = s.at[i] + s.size[i] * .47; p[a] = s.at[a] + u * s.size[a]; p[b] = s.at[b] + v * s.size[b];
      const cut = loops.filter(loop => inside({along: axis, outline: loop}, {min: [0, 0, 0].map(() => -1e9), max: [0, 0, 0].map(() => 1e9)}, p, 0)).length % 2 === 1;
      return cut === boxes.some(x => inside(x.m, x, move(p), 0));
    }));
  });
}

export function compareToHouse(assembly, solids, origin = [0, 0, 0], tolerance = 0.06) {
  const left = solids.map(s => ({...s})), extra = [], wholes = Map.groupBy(assembly.members.filter(m => m.whole), m => m.whole);
  let same = 0;
  for (const [name, parts] of wholes) {
    const n = left.findIndex(s => sameSolid(s, parts, origin, tolerance));
    if (n < 0) extra.push(name); else { left.splice(n, 1); same++; }
  }
  for (const m of assembly.members.filter(m => !m.whole)) {
    const {min} = bounds(m), size = sizeOf(m), at = min.map((v, i) => v + origin[i]);
    const n = left.findIndex(s => s.at.every((v, i) => near(v, at[i], tolerance)) && s.size.every((v, i) => near(v, size[i], tolerance)) && !!s.fill === (!!m.outline && !m.drawnPlain)
      && (!s.fill || s.outline || sameSolid(s, [m], origin, tolerance)) && (!s.outline || !m.outline || s.along === m.along && sameOutline(s.outline, m.outline.map(p => p.map((v, i) => v + origin[others(m.along)[i]])), tolerance)));
    if (n < 0) extra.push(m.id); else { left.splice(n, 1); same++; }
  }
  return {match: !left.length && !extra.length, missing: left, extra, same};
}
