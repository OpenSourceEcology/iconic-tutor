// Front, side and top views of a part: which edges show, which are hidden, and where to click.
// Edges are found on the solid itself. Along every line where two surfaces meet, a small ring of
// points around the line says whether material really turns a corner there; a ray toward the viewer
// says whether that corner can be seen.
import {extent, stations, shortPoint} from './part-model.js';

export const VIEWS = {
  front: {h: 'X', v: 'Z', depth: 'Y'},
  side: {h: 'Y', v: 'Z', depth: 'X'},
  top: {h: 'X', v: 'Y', depth: 'Z'},
};
const at = axis => 'XYZ'.indexOf(axis);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const move = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
const unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
const axisVector = (i, s = 1) => [0, 1, 2].map(k => k === i ? s : 0);

// right and up on the paper, and the direction toward the viewer
const FRAMES = {
  front: {right: [1, 0, 0], up: [0, 0, 1], toward: [0, -1, 0]},
  side: {right: [0, 1, 0], up: [0, 0, 1], toward: [1, 0, 0]},
  top: {right: [1, 0, 0], up: [0, 1, 0], toward: [0, 0, 1]},
  isometric: {right: unit([1, 1, 0]), up: unit([-1, 1, 2]), toward: unit([1, -1, 1])},
};
const ROUND = 48; // straight pieces in a full circle

// ---- the solid: bounded surfaces, and whether a point is inside the material ----
function solidOf(resolved) {
  const size = extent(resolved), scale = Math.max(...size), eps = scale * 1e-5, {base} = resolved;
  const whole = [[0, 0, 0], size], planes = [], cylinders = [];
  const plane = (n, c, box = whole) => planes.push({n, c, low: box[0].map(x => x - eps), high: box[1].map(x => x + eps)});
  const slabs = (min, max) => { for (let i = 0; i < 3; i++) { plane(axisVector(i), min[i], [min, max]); plane(axisVector(i), max[i], [min, max]); } };
  let inBase;
  if (base.type === 'block') {
    slabs(...whole);
    inBase = p => p[0] > 0 && p[1] > 0 && p[2] > 0 && p[0] < size[0] && p[1] < size[1] && p[2] < size[2];
  } else {
    const [u, v] = [...base.plane].map(at), w = 3 - u - v, points = base.points;
    plane(axisVector(w), 0); plane(axisVector(w), base.length);
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length], n = [0, 0, 0], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < eps * 1e-3) return;
      n[u] = (b[1] - a[1]) / l; n[v] = (a[0] - b[0]) / l;
      const low = [0, 0, 0], high = [...size];
      low[u] = Math.min(a[0], b[0]); high[u] = Math.max(a[0], b[0]); low[v] = Math.min(a[1], b[1]); high[v] = Math.max(a[1], b[1]);
      plane(n, n[u] * a[0] + n[v] * a[1], [low, high]);
    });
    inBase = p => {
      if (p[w] <= 0 || p[w] >= base.length) return false;
      let odd = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i], b = points[j];
        if ((a[1] > p[v]) !== (b[1] > p[v]) && p[u] < (b[0] - a[0]) * (p[v] - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd;
      }
      return odd;
    };
  }
  const removed = [];
  for (const cut of resolved.cuts) {
    if (cut.type === 'notch') {
      const {min, max} = cut;
      slabs(min, max);
      removed.push(p => p[0] > min[0] && p[1] > min[1] && p[2] > min[2] && p[0] < max[0] && p[1] < max[1] && p[2] < max[2]);
    } else if (cut.type === 'angle_cut') {
      const l = at(cut.along), w = at(cut.across), sign = cut.end === 'max' ? 1 : -1, slope = Math.tan(cut.angle * Math.PI / 180) * (cut.long_side === 'min' ? 1 : -1);
      const n = [0, 0, 0]; n[l] = sign; n[w] = slope;
      const c = (cut.end === 'max' ? size[l] : 0) * sign + (cut.long_side === 'max' ? size[w] : 0) * slope;
      plane(unit(n), c / Math.hypot(...n));
      removed.push(p => p[l] * sign + p[w] * slope > c);
    } else if (cut.type === 'hole') {
      const a = at(cut.through), [b, c] = [0, 1, 2].filter(i => i !== a), r = cut.diameter / 2;
      const center = [0, 0, 0]; center[b] = cut.at['xyz'[b]]; center[c] = cut.at['xyz'[c]];
      const low = [...center], high = [...center];
      low[b] -= r; low[c] -= r; high[b] += r; high[c] += r;
      low[a] = cut.depth != null && cut.from === 'max' ? size[a] - cut.depth : 0;
      high[a] = cut.depth != null && cut.from !== 'max' ? cut.depth : size[a];
      if (cut.depth != null) plane(axisVector(a), cut.from === 'max' ? low[a] : high[a], [low, high]);
      const open = cut.depth == null, bottom = low[a], top = high[a], fromMax = cut.from === 'max';
      cylinders.push({cut, a, b, c, r, center, low: low.map(x => x - eps), high: high.map(x => x + eps)});
      removed.push(p => (p[b] - center[b]) ** 2 + (p[c] - center[c]) ** 2 < r * r && (open || (fromMax ? p[a] > bottom : p[a] < top)));
    }
  }
  const inside = p => inBase(p) && !removed.some(gone => gone(p));
  const within = (s, p) => p[0] >= s.low[0] && p[1] >= s.low[1] && p[2] >= s.low[2] && p[0] <= s.high[0] && p[1] <= s.high[1] && p[2] <= s.high[2];
  // Where the line p + t·d meets a surface of the part, for t between t0 and t1.
  const breaks = (p, d, t0, t1) => {
    const out = [];
    const note = (surface, t) => { if (t > t0 && t < t1 && within(surface, move(p, d, t))) out.push(t); };
    for (const s of planes) { const across = dot(s.n, d); if (Math.abs(across) > 1e-9) note(s, (s.c - dot(s.n, p)) / across); }
    for (const s of cylinders) {
      const {b, c, center, r} = s, A = d[b] ** 2 + d[c] ** 2;
      if (A < 1e-18) continue;
      const pb = p[b] - center[b], pc = p[c] - center[c], B = pb * d[b] + pc * d[c], q = B * B - A * (pb * pb + pc * pc - r * r);
      if (q > 0) { note(s, (-B - Math.sqrt(q)) / A); note(s, (-B + Math.sqrt(q)) / A); }
    }
    return out.sort((x, y) => x - y);
  };
  // Does a ray from p in direction d stay out of the material?
  const clear = (p, d) => {
    const far = scale * 4, stops = [0, ...breaks(p, d, 0, far), far];
    for (let i = 1; i < stops.length; i++) if (stops[i] - stops[i - 1] > eps * 1e-3 && inside(move(p, d, (stops[i] + stops[i - 1]) / 2))) return false;
    return true;
  };
  return {size, scale, eps, planes, cylinders, inside, breaks, clear};
}

const around = d => { const u = unit(cross(d, Math.abs(d[0]) < .6 ? [1, 0, 0] : [0, 1, 0])); return [u, cross(d, u)]; };

// Does the material turn a corner along the line through p in direction d?
function isCorner(solid, p, d) {
  const {eps, inside} = solid, [u, w] = around(d), steps = 36, start = .0137;
  const filled = angle => inside(move(move(p, u, Math.cos(angle) * eps), w, Math.sin(angle) * eps));
  const ring = Array.from({length: steps}, (_, i) => filled(start + i * 2 * Math.PI / steps)), turns = [];
  for (let i = 0; i < steps; i++) {
    const next = ring[(i + 1) % steps];
    if (ring[i] === next) continue;
    if (turns.length > 1) return true;
    let low = start + i * 2 * Math.PI / steps, high = low + 2 * Math.PI / steps;
    for (let k = 0; k < 14; k++) { const mid = (low + high) / 2; if (filled(mid) === ring[i]) low = mid; else high = mid; }
    turns.push(low);
  }
  return turns.length === 2 && Math.abs(turns[1] - turns[0] - Math.PI) > .01;
}

// ---- every real edge of the solid: straight ones, and short pieces of the curved ones ----
function edgesOf(solid) {
  const {planes, cylinders, breaks, scale, eps} = solid, straight = [], curved = [];
  const line = (p, d, low, high) => { // keep the parts of a line that are real edges
    let t0 = -scale * 10, t1 = scale * 10;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-12) { if (p[i] < low[i] || p[i] > high[i]) return; continue; }
      const a = (low[i] - p[i]) / d[i], b = (high[i] - p[i]) / d[i];
      t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    }
    if (t1 - t0 < eps) return;
    const stops = [t0, ...breaks(p, d, t0, t1), t1];
    for (let i = 1; i < stops.length; i++) {
      if (stops[i] - stops[i - 1] < eps * 2.5) continue; // the slack around each surface's bounds
      if (isCorner(solid, move(p, d, (stops[i] + stops[i - 1]) / 2), d)) straight.push({a: move(p, d, stops[i - 1]), b: move(p, d, stops[i]), d});
    }
  };
  const shared = (s, t) => [s.low.map((x, i) => Math.max(x, t.low[i])), s.high.map((x, i) => Math.min(x, t.high[i]))];
  const apart = ([low, high]) => low.some((x, i) => x > high[i]);
  planes.forEach((s, i) => {
    for (let j = i + 1; j < planes.length; j++) {
      const t = planes[j], box = shared(s, t), d = cross(s.n, t.n), l = dot(d, d);
      if (l < 1e-12 || apart(box)) continue;
      const p = move(cross(t.n, d).map(x => x * s.c / l), cross(d, s.n), t.c / l);
      line(p, unit(d), ...box);
    }
  });
  cylinders.forEach((s, i) => {
    const {a, b, c, r, center} = s, on = (angle, height) => { const p = [0, 0, 0]; p[b] = center[b] + r * Math.cos(angle); p[c] = center[c] + r * Math.sin(angle); p[a] = height(p); return p; };
    const curve = (height, box) => {
      for (let k = 0; k < ROUND; k++) {
        const p = on(2 * Math.PI * k / ROUND, height), q = on(2 * Math.PI * (k + 1) / ROUND, height), m = on(2 * Math.PI * (k + .5) / ROUND, height);
        if (![...p, ...q, ...m].every(Number.isFinite) || m.some((x, n) => x < box[0][n] || x > box[1][n])) continue;
        const d = unit(q.map((x, n) => x - p[n]));
        if (isCorner(solid, m, d)) curved.push({a: p, b: q, m, d, owner: s});
      }
    };
    for (const t of planes) {
      const box = shared(s, t);
      if (apart(box)) continue;
      if (Math.abs(t.n[a]) > 1e-9) { curve(p => (t.c - t.n[b] * p[b] - t.n[c] * p[c]) / t.n[a], box); continue; }
      const gap = t.c - dot(t.n, center) + t.n[a] * center[a], half = Math.sqrt(r * r - gap * gap); // a flat side slicing along the hole
      if (half > 0) for (const sign of [1, -1]) {
        const p = [0, 0, 0]; p[b] = center[b] + t.n[b] * gap - t.n[c] * half * sign; p[c] = center[c] + t.n[c] * gap + t.n[b] * half * sign;
        line(p, axisVector(a), ...box);
      }
    }
    for (const t of cylinders) {
      if (t === s) continue;
      const box = shared(s, t);
      if (apart(box)) continue;
      if (t.a !== a) { // crossing holes: one curve, followed around the smaller hole
        if (t.r < r || (t.r === r && cylinders.indexOf(t) < i)) continue;
        const other = 3 - a - t.a;
        for (const sign of [1, -1]) curve(p => t.center[a] + sign * Math.sqrt(t.r * t.r - (p[other] - t.center[other]) ** 2), box);
      } else if (cylinders.indexOf(t) > i) { // overlapping holes side by side
        const db = t.center[b] - center[b], dc = t.center[c] - center[c], gap = Math.hypot(db, dc), x = (gap * gap + r * r - t.r * t.r) / (2 * gap), half = Math.sqrt(r * r - x * x);
        if (gap > eps && half > 0) for (const sign of [1, -1]) {
          const p = [0, 0, 0]; p[b] = center[b] + (db * x - dc * half * sign) / gap; p[c] = center[c] + (dc * x + db * half * sign) / gap;
          line(p, axisVector(a), ...box);
        }
      }
    }
  });
  return {straight, curved};
}

// ---- flatten the edges onto paper ----
function project(solid, edges, frame) {
  const {right, up, toward} = frame, {scale, eps, cylinders, inside, clear, breaks} = solid, tiny = scale * 1e-7;
  const flat = p => [dot(p, right), dot(p, up)];
  const seen = (p, d) => { // can the viewer see the open side of this edge?
    const [u, w] = around(d);
    for (let i = 0; i < 12; i++) {
      const angle = .0137 + i * Math.PI / 6, q = move(move(p, u, Math.cos(angle) * eps), w, Math.sin(angle) * eps);
      if (!inside(q) && clear(q, toward)) return true;
    }
    return false;
  };
  const lines = edges.straight.map(e => ({...e}));
  // The sides of a hole seen edge-on are not corners, but they are drawn.
  for (const s of cylinders) {
    if (Math.abs(toward[s.a]) > 1e-9) continue;
    const c = Math.abs(toward[s.b]) > .5 ? s.c : s.b, d = axisVector(s.a);
    if (Math.abs(toward[c]) > 1e-9) continue;
    for (const sign of [1, -1]) {
      const p = [...s.center]; p[s.a] = s.low[s.a]; p[c] += sign * s.r;
      const length = s.high[s.a] - s.low[s.a], stops = [0, ...breaks(p, d, 0, length), length];
      for (let i = 1; i < stops.length; i++) {
        if (stops[i] - stops[i - 1] < eps * 2.5) continue;
        const m = move(p, d, (stops[i] + stops[i - 1]) / 2), step = axisVector(c, sign * eps), hollow = move(m, step, -1);
        if (inside(move(m, step, 1)) && !inside(hollow)) lines.push({a: move(p, d, stops[i - 1]), b: move(p, d, stops[i]), d, look: q => clear(move(q, step, -1), toward)});
      }
    }
  }
  // Seen end-on, everything on a hole's wall falls on its circle. The hole's own rim is enough.
  const ends = cylinders.filter(s => Math.abs(toward[s.a]) > .5 && edges.curved.some(e => e.owner === s));
  const onRim = e => ends.some(s => s !== e.owner && [e.a, e.b, e.m].every(p => Math.abs(Math.hypot(p[s.b] - s.center[s.b], p[s.c] - s.center[s.c]) - s.r) < scale * 1e-6));
  for (const e of [...lines, ...edges.curved]) { e.p = flat(e.a); e.q = flat(e.b); e.length = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]); }
  const drawn = lines.filter(e => e.length > eps), curves = edges.curved.filter(e => e.length > tiny && !onRim(e)).map(e => ({...e, m2: flat(e.m)}));
  const pieces = [], rounds = [];
  const all = [...drawn, ...curves].map(e => ({...e, box: [Math.min(e.p[0], e.q[0]), Math.min(e.p[1], e.q[1]), Math.max(e.p[0], e.q[0]), Math.max(e.p[1], e.q[1])]}));
  for (const e of all) { // an edge can go from seen to hidden where another edge crosses it
    const ex = e.q[0] - e.p[0], ey = e.q[1] - e.p[1], stops = [0, 1], bent = e.m2 && Math.abs(ex * (e.m2[1] - e.p[1]) - ey * (e.m2[0] - e.p[0])) / e.length > tiny;
    if (!e.m2 || bent) for (const o of all) {
      if (o.box[0] > e.box[2] + eps || o.box[2] < e.box[0] - eps || o.box[1] > e.box[3] + eps || o.box[3] < e.box[1] - eps) continue;
      const ox = o.q[0] - o.p[0], oy = o.q[1] - o.p[1], area = ex * oy - ey * ox;
      if (Math.abs(area) < 1e-9 * e.length * o.length) continue;
      const dx = o.p[0] - e.p[0], dy = o.p[1] - e.p[1], t = (dx * oy - dy * ox) / area, s = (dx * ey - dy * ex) / area;
      if (t > 1e-6 && t < 1 - 1e-6 && s > -1e-6 && s < 1 + 1e-6) stops.push(t);
    }
    stops.sort((x, y) => x - y);
    for (let i = 1; i < stops.length; i++) {
      if ((stops[i] - stops[i - 1]) * e.length < (bent ? tiny : eps)) continue;
      const t = (stops[i] + stops[i - 1]) / 2, on = t => [e.p[0] + ex * t, e.p[1] + ey * t], rise = e.m ? 4 * t * (1 - t) : 0;
      const m = e.a.map((x, k) => x + (e.b[k] - x) * t + (e.m ? (e.m[k] - (x + e.b[k]) / 2) * rise : 0)), piece = {p: on(stops[i - 1]), q: on(stops[i]), visible: e.look ? e.look(m) : seen(m, e.d)};
      if (bent) rounds.push({...piece, m: flat(m)}); else pieces.push(piece);
    }
  }
  return {pieces: tidy(pieces, scale), rounds: single(rounds, scale), solid, frame};
}

// Join straight pieces that lie on one another. Where a visible and a hidden edge coincide, the visible one is drawn.
function tidy(pieces, scale) {
  const near = scale * 1e-6, rows = [], out = [];
  for (const {p, q, visible} of pieces) {
    let dx = q[0] - p[0], dy = q[1] - p[1];
    const l = Math.hypot(dx, dy); dx /= l; dy /= l;
    if (dx < -1e-7 || (Math.abs(dx) <= 1e-7 && dy < 0)) { dx = -dx; dy = -dy; }
    let row = rows.find(r => Math.abs(r.dx * dy - r.dy * dx) < 1e-6 && Math.abs((p[0] - r.o[0]) * r.dy - (p[1] - r.o[1]) * r.dx) < near && Math.abs((q[0] - r.o[0]) * r.dy - (q[1] - r.o[1]) * r.dx) < near);
    if (!row) rows.push(row = {o: p, dx, dy, spans: []});
    const s = (p[0] - row.o[0]) * row.dx + (p[1] - row.o[1]) * row.dy, t = (q[0] - row.o[0]) * row.dx + (q[1] - row.o[1]) * row.dy;
    row.spans.push([Math.min(s, t), Math.max(s, t), visible]);
  }
  for (const row of rows) {
    const stops = [...new Set(row.spans.flatMap(s => [s[0], s[1]]))].sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > near);
    for (let i = 1; i < stops.length; i++) {
      const m = (stops[i] + stops[i - 1]) / 2, over = row.spans.filter(s => s[0] < m && s[1] > m);
      if (!over.length) continue;
      const on = t => [row.o[0] + row.dx * t, row.o[1] + row.dy * t];
      out.push({p: on(stops[i - 1]), q: on(stops[i]), visible: over.some(s => s[2]), row});
    }
  }
  return out;
}
function single(rounds, scale) {
  const found = new Map(), key = p => p.map(x => Math.round(x / scale * 1e6)).join();
  for (const e of rounds) {
    const id = [key(e.p), key(e.q)].sort().join(' '), before = found.get(id);
    if (!before) found.set(id, e); else if (e.visible) before.visible = true;
  }
  return [...found.values()];
}
// Neighbouring pieces of one line with the same style become one line.
function join(pieces, near) {
  const out = [];
  for (const e of pieces) {
    const last = out.at(-1);
    if (last && last.row === e.row && last.visible === e.visible && Math.hypot(last.q[0] - e.p[0], last.q[1] - e.p[1]) < near) last.q = e.q;
    else out.push({...e});
  }
  return out;
}

// Closed loops around the material as the viewer sees it; through holes are loops of their own.
function outlineOf({pieces, rounds, solid, frame}) {
  const {scale, eps, clear} = solid, {right, up, toward} = frame, sides = [];
  const filled = (x, y) => !clear(move(move(move([0, 0, 0], right, x), up, y), toward, -scale * 2), toward);
  for (const e of [...pieces, ...rounds]) {
    const m = e.m || [(e.p[0] + e.q[0]) / 2, (e.p[1] + e.q[1]) / 2], dx = e.q[0] - e.p[0], dy = e.q[1] - e.p[1], l = Math.hypot(dx, dy);
    const nx = -dy / l * eps * 2, ny = dx / l * eps * 2, left = filled(m[0] + nx, m[1] + ny), other = filled(m[0] - nx, m[1] - ny);
    if (left !== other) sides.push(left ? [e.p, e.q] : [e.q, e.p]);
  }
  const loops = [];
  while (sides.length) {
    const loop = [...sides.pop()];
    for (;;) {
      const end = loop.at(-1), next = sides.findIndex(s => Math.hypot(s[0][0] - end[0], s[0][1] - end[1]) < scale * 1e-4);
      if (next < 0) break;
      loop.push(sides.splice(next, 1)[0][1]);
    }
    const ring = loop.slice(0, -1), n = ring.length; // drop points along a straight run
    const turns = ring.filter((b, i) => { const a = ring[(i + n - 1) % n], c = ring[(i + 1) % n]; return Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 1e-9 * scale * scale; });
    if (turns.length > 2) loops.push(turns);
  }
  return loops;
}

export function viewGeometry(resolved, view) {
  return viewsOf(resolved, [view])[view];
}
// Several views at once, sharing the slow step.
export function viewsOf(resolved, names) {
  const solid = solidOf(resolved), edges = edgesOf(solid);
  return Object.fromEntries(names.map(name => [name, name === 'isometric' ? isometric(solid, edges) : flatView(resolved, solid, edges, name)]));
}

function isometric(solid, edges) {
  const drawn = project(solid, edges, FRAMES.isometric), near = solid.scale * 1e-5;
  const lines = [...join(drawn.pieces, near), ...drawn.rounds].filter(e => e.visible).map(({p, q}) => ({x1: p[0], y1: p[1], x2: q[0], y2: q[1], style: 'visible'}));
  const xs = lines.flatMap(l => [l.x1, l.x2]), ys = lines.flatMap(l => [l.y1, l.y2]);
  const box = lines.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : [0, 0, 1, 1];
  return {lines, outline: outlineOf(drawn), box};
}

function flatView(resolved, solid, edges, name) {
  const {h, v, depth} = VIEWS[name], drawn = project(solid, edges, FRAMES[name]), {scale, size} = solid, near = scale * 1e-5;
  const circles = [], lines = [];
  let rounds = drawn.rounds;
  for (const {cut, r} of solid.cylinders.filter(s => s.cut.through === depth)) {
    const cx = cut.at[h.toLowerCase()], cy = cut.at[v.toLowerCase()], on = p => Math.abs(Math.hypot(p[0] - cx, p[1] - cy) - r) < r * .003;
    const mine = rounds.filter(e => on(e.p) && on(e.q) && on(e.m)), turn = new Set(mine.map(e => Math.floor((Math.atan2(e.m[1] - cy, e.m[0] - cx) / 2 / Math.PI + 1) % 1 * ROUND)));
    // A whole circle in one style is a circle. A hole that a cut runs into stays as the arcs that are left.
    if (turn.size === ROUND && mine.every(e => e.visible === mine[0].visible)) {
      circles.push({cx, cy, r, style: mine[0].visible ? 'visible' : 'hidden', feature: cut.id});
      rounds = rounds.filter(e => !mine.includes(e));
    }
  }
  for (const e of [...join(drawn.pieces, near), ...rounds]) lines.push({x1: e.p[0], y1: e.p[1], x2: e.q[0], y2: e.q[1], style: e.visible ? 'visible' : 'hidden'});
  const edgeLines = [...lines], centers = [];
  for (const cut of resolved.cuts) {
    if (cut.type !== 'hole') continue;
    const r = cut.diameter / 2, past = Math.max(r * .4, scale * .006);
    if (cut.through === depth) {
      const cx = cut.at[h.toLowerCase()], cy = cut.at[v.toLowerCase()];
      centers.push({x1: cx - r - past, y1: cy, x2: cx + r + past, y2: cy}, {x1: cx, y1: cy - r - past, x2: cx, y2: cy + r + past});
    } else {
      const long = size[at(cut.through)], low = cut.depth != null && cut.from === 'max' ? long - cut.depth : 0, high = cut.depth != null && cut.from !== 'max' ? cut.depth : long;
      if (cut.through === h) { const y = cut.at[v.toLowerCase()]; centers.push({x1: low - past, y1: y, x2: high + past, y2: y}); }
      else { const x = cut.at[h.toLowerCase()]; centers.push({x1: x, y1: low - past, x2: x, y2: high + past}); }
    }
  }
  for (const c of centers) if (!lines.some(l => l.style === 'center' && ['x1', 'y1', 'x2', 'y2'].every(k => Math.abs(l[k] - c[k]) < near))) lines.push({...c, style: 'center'});
  const width = size[at(h)], height = size[at(v)];
  return {width, height, lines, circles, picks: picksOf(resolved, [h, v], edgeLines, centers, width, height, near), outline: outlineOf(drawn)};
}

// What a student can click to start or end a dimension: the lines at a station, or its points when no line runs there.
function picksOf(resolved, axes, edges, centers, width, height, near) {
  const where = stations(resolved), picks = [];
  axes.forEach((axis, i) => {
    const [a1, a2, b1, b2] = i ? ['y1', 'y2', 'x1', 'x2'] : ['x1', 'x2', 'y1', 'y2'];
    for (const {id, value} of where[axis]) {
      const add = (low, high) => picks.push({station: id, axis, position: value, ...(i ? {x1: low, y1: value, x2: high, y2: value} : {x1: value, y1: low, x2: value, y2: high})});
      const on = x => Math.abs(x - value) < near, spans = [];
      const running = [...edges, ...centers].filter(l => on(l[a1]) && on(l[a2]) && Math.abs(l[b1] - l[b2]) > near).map(l => [Math.min(l[b1], l[b2]), Math.max(l[b1], l[b2])]).sort((p, q) => p[0] - q[0]);
      for (const [low, high] of running) { const last = spans.at(-1); if (last && low <= last[1] + near) last[1] = Math.max(last[1], high); else spans.push([low, high]); }
      if (!spans.length) {
        const points = edges.flatMap(l => [on(l[a1]) && l[b1], on(l[a2]) && l[b2]]).filter(x => x !== false).sort((p, q) => p - q);
        points.filter((x, n) => !n || x - points[n - 1] > near).forEach(x => spans.push([x, x]));
      }
      if (!spans.length) spans.push([0, i ? width : height]);
      spans.forEach(s => add(...s));
    }
  });
  return picks;
}

// The corner, short point and square line of an angle cut, in the view that shows its true shape.
export function anglePoints(resolved, cut, view) {
  const {h, v} = VIEWS[view], size = extent(resolved), l = at(cut.along), w = at(cut.across);
  const end = cut.end === 'min' ? 0 : size[l], long = cut.long_side === 'min' ? 0 : size[w], back = shortPoint(resolved, cut);
  const point = (along, across) => { const p = [0, 0, 0]; p[l] = along; p[w] = across; return [p[at(h)], p[at(v)]]; };
  return {corner: point(end, long), square: point(end, size[w] - long), short: point(back, size[w] - long)};
}
