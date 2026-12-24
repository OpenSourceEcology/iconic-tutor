// The solid of a part (ose.part/1): checking it, meshing it, and writing it as a FreeCAD macro.
// Import these from part-model.js, which re-exports them.
import {safeLink} from './part-file.js';
import {AXES, evaluate, resolvePart} from './part-model.js';

const SIDES = 48; // sides of a meshed hole
const LIMIT = {cuts: 60, points: 100, parameters: 60, formula: 200, small: 0.001, big: 100000};
const xyz = axis => 'XYZ'.indexOf(axis);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const along = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
const tan = degrees => Math.tan(degrees * Math.PI / 180);

// ---- the solid as convex pieces: material is (inside any base piece) and (inside no cut) ----
// A piece is {planes: [{n, d}], box}; a point p is inside when n·p <= d for every plane.
function box(min, max) {
  const planes = [];
  for (let i = 0; i < 3; i++) {
    const n = [0, 0, 0], m = [0, 0, 0];
    n[i] = 1; m[i] = -1;
    planes.push({n, d: max[i]}, {n: m, d: -min[i]});
  }
  return {planes, box: [[...min], [...max]]};
}

// A convex polygon in the (u, v) axes, extruded along axis w from low to high.
function prism(u, v, w, points, low, high) {
  const min = [0, 0, 0], max = [0, 0, 0];
  min[w] = low; max[w] = high;
  min[u] = Math.min(...points.map(p => p[0])); max[u] = Math.max(...points.map(p => p[0]));
  min[v] = Math.min(...points.map(p => p[1])); max[v] = Math.max(...points.map(p => p[1]));
  const planes = box(min, max).planes.filter(p => p.n[w] !== 0);
  const turn = Math.sign(area2(points));
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length], n = [0, 0, 0];
    n[u] = (b[1] - a[1]) * turn; n[v] = (a[0] - b[0]) * turn;
    const l = Math.hypot(...n);
    if (l === 0) return;
    const m = n.map(x => x / l);
    planes.push({n: m, d: m[u] * a[0] + m[v] * a[1]});
  });
  return {planes, box: [min, max]};
}

// Twice the signed area of a polygon.
const area2 = points => points.reduce((sum, a, i) => {
  const b = points[(i + 1) % points.length];
  return sum + a[0] * b[1] - b[0] * a[1];
}, 0);
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

function triangulate(points) {
  const ring = area2(points) > 0 ? [...points] : [...points].reverse(), out = [];
  while (ring.length > 3) {
    const n = ring.length;
    let ear = -1;
    for (let i = 0; i < n && ear < 0; i++) {
      const a = ring[(i + n - 1) % n], b = ring[i], c = ring[(i + 1) % n];
      if (side(a, b, c) <= 0) continue;
      if (!ring.some(p => p !== a && p !== b && p !== c && side(a, b, p) >= 0 && side(b, c, p) >= 0 && side(c, a, p) >= 0)) ear = i;
    }
    if (ear >= 0) out.push([ring[(ear + n - 1) % n], ring[ear], ring[(ear + 1) % n]]);
    else { // only straight-line corners are left to remove
      ear = ring.findIndex((b, i) => Math.abs(side(ring[(i + n - 1) % n], b, ring[(i + 1) % n])) < 1e-9);
      if (ear < 0) break;
    }
    ring.splice(ear, 1);
  }
  if (ring.length === 3 && Math.abs(area2(ring)) > 1e-12) out.push(ring);
  return out;
}

const profileAxes = plane => { const u = xyz(plane[0]), v = xyz(plane[1]); return [u, v, 3 - u - v]; };

function baseSize(base) {
  if (base.type === 'block') return [...base.size];
  const [u, v, w] = profileAxes(base.plane), size = [0, 0, 0];
  size[u] = Math.max(...base.points.map(p => p[0]));
  size[v] = Math.max(...base.points.map(p => p[1]));
  size[w] = base.length;
  return size;
}

function basePieces(base) {
  if (base.type === 'block') return [box([0, 0, 0], base.size)];
  const [u, v, w] = profileAxes(base.plane);
  return triangulate(base.points).map(t => prism(u, v, w, t, 0, base.length));
}

function cutPiece(cut, size) {
  if (cut.type === 'notch') return box(cut.min, cut.max);
  if (cut.type === 'hole') {
    const w = xyz(cut.through), [u, v] = [0, 1, 2].filter(i => i !== w), r = cut.diameter / 2;
    const at = [cut.at['xyz'[u]], cut.at['xyz'[v]]];
    const ring = Array.from({length: SIDES}, (_, k) => {
      const a = 2 * Math.PI * k / SIDES;
      return [at[0] + r * Math.cos(a), at[1] + r * Math.sin(a)];
    });
    let low = -1 - size[w], high = 2 * size[w] + 1;
    if (cut.depth != null) {
      if (cut.from === 'max') low = size[w] - cut.depth;
      else high = cut.depth;
    }
    return prism(u, v, w, ring, low, high);
  }
  // An angle cut removes everything past one slanted plane.
  const L = xyz(cut.along), W = xyz(cut.across), slope = tan(cut.angle), n = [0, 0, 0];
  const toEnd = cut.end === 'max' ? 1 : -1, fromLong = cut.long_side === 'min' ? 1 : -1;
  // Removed: toEnd·(p[L] - end) + slope·t > 0, where t is the distance from the long edge.
  n[L] = toEnd; n[W] = slope * fromLong;
  const limit = (cut.end === 'max' ? size[L] : 0) * toEnd + (cut.long_side === 'max' ? size[W] : 0) * slope * fromLong;
  const l = Math.hypot(...n);
  return {planes: [{n: n.map(x => -x / l), d: -limit / l}], box: null};
}

// ---- meshing ----
function clip(polygon, a, b, c, eps) { // the part of a convex polygon where a·x + b·y <= c
  const out = [];
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i], q = polygon[(i + 1) % polygon.length];
    const dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
    if (dp <= eps) out.push(p);
    if ((dp < -eps && dq > eps) || (dp > eps && dq < -eps)) {
      const s = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]);
    }
  }
  return out;
}

const thin = (polygon, tol) => {
  if (polygon.length < 3) return true;
  const around = polygon.reduce((sum, p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    return sum + Math.hypot(...p.map((x, k) => q[k] - x));
  }, 0);
  return Math.abs(area2(polygon)) / around < tol;
};

// Boundary faces of the solid as convex polygons [{points, normal}].
function surface(pieces, cuts, size) {
  const scale = Math.max(...size), eps = scale * 1e-10, sliver = scale * 1e-9, step = scale * 2e-8;
  const bounds = box([0, 0, 0], size), planes = [];
  for (const piece of [...pieces, ...cuts]) {
    for (const {n, d} of piece.planes) {
      const sign = Math.sign(n.find(x => Math.abs(x) > 1e-9));
      const m = n.map(x => x * sign + 0), e = d * sign;
      if (!planes.some(p => Math.abs(p.d - e) < eps * 4 && p.n.every((x, i) => Math.abs(x - m[i]) < 1e-9))) planes.push({n: m, d: e});
    }
  }
  const inside = (piece, p) => piece.planes.every(({n, d}) => dot(n, p) <= d);
  const solid = p => pieces.some(piece => inside(piece, p)) && !cuts.some(cut => inside(cut, p));
  const faces = [];
  for (const {n, d} of planes) {
    const u = unit(cross(n, Math.abs(n[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0])), v = cross(n, u);
    const point = ([a, b]) => along(along(n.map(x => x * d), u, a), v, b);
    // The piece's cross section on this plane, as 2D half-planes. null when they do not meet.
    const section = piece => {
      if (piece.box) {
        let low = 0, high = 0;
        for (let i = 0; i < 3; i++) {
          low += n[i] * piece.box[n[i] > 0 ? 0 : 1][i];
          high += n[i] * piece.box[n[i] > 0 ? 1 : 0][i];
        }
        if (d < low - eps * 4 || d > high + eps * 4) return null;
      }
      const lines = [];
      for (const plane of piece.planes) {
        const a = dot(plane.n, u), b = dot(plane.n, v), c = plane.d - d * dot(plane.n, n), l = Math.hypot(a, b);
        if (l < 1e-9) { if (c < -eps * 4) return null; } else lines.push([a / l, b / l, c / l]);
      }
      return lines;
    };
    const far = scale * 4 + Math.abs(d);
    let start = [[-far, -far], [far, -far], [far, far], [-far, far]];
    for (const [a, b, c] of section(bounds) || [[1, 0, -far * 2]]) start = clip(start, a, b, c, eps);
    if (thin(start, sliver)) continue;
    const bounding = polygon => [0, 1].map(k => [Math.min(...polygon.map(p => p[k])), Math.max(...polygon.map(p => p[k]))]);
    let cells = [start];
    for (const piece of [...pieces, ...cuts]) {
      const lines = section(piece);
      if (!lines?.length) continue;
      let shape = start;
      for (const [a, b, c] of lines) shape = clip(shape, a, b, c, eps);
      if (shape.length < 3) continue;
      const reach = bounding(shape);
      const next = [];
      for (const cell of cells) {
        if (bounding(cell).some(([low, high], k) => low >= reach[k][1] - eps || high <= reach[k][0] + eps)) { next.push(cell); continue; }
        let within = cell;
        for (const [a, b, c] of lines) within = clip(within, a, b, c, eps);
        if (thin(within, sliver)) { next.push(cell); continue; }
        let rest = cell;
        for (const [a, b, c] of lines) {
          const out = clip(rest, -a, -b, -c, eps);
          if (!thin(out, sliver)) next.push(out);
          rest = clip(rest, a, b, c, eps);
        }
        next.push(rest);
      }
      cells = next;
    }
    for (const cell of cells) {
      // An uneven average: a point inside the cell that does not land on a line where two shapes only touch.
      const weights = cell.map((_, i) => 1 + (i + 1) * 0.6180339887 % 1), total = weights.reduce((sum, w) => sum + w, 0);
      const middle = point([0, 1].map(k => cell.reduce((sum, p, i) => sum + p[k] * weights[i], 0) / total));
      const below = solid(along(middle, n, -step)), above = solid(along(middle, n, step));
      if (below === above) continue;
      const points = cell.map(point);
      faces.push(below ? {points, normal: n} : {points: points.reverse(), normal: n.map(x => -x + 0)});
    }
  }
  return faces;
}

// Shared corners, and no corner of one face sitting in the middle of another's edge.
function stitch(faces, scale) {
  const tol = scale * 1e-8, grid = new Map(), corners = [];
  const weld = p => {
    // Only the grid cells within tol of p can hold a match, and that is nearly always one.
    const size = tol * 64, cell = p.map(x => Math.floor(x / size));
    const [across, up, out] = p.map(x => { const low = Math.floor((x - tol) / size), high = Math.floor((x + tol) / size); return low === high ? [low] : [low, high]; });
    for (const i of across) for (const j of up) for (const k of out) {
      for (const id of grid.get(`${i},${j},${k}`) || []) {
        if (Math.hypot(...sub(corners[id], p)) <= tol) return id;
      }
    }
    const key = cell.join(',');
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(corners.length);
    return corners.push(p.map(x => Math.abs(x) <= tol ? 0 : x)) - 1;
  };
  const tidy = ids => { // drop repeats and out-and-back spikes
    for (let i = 0; i < ids.length && ids.length > 2; i++) {
      const n = ids.length, before = ids[(i + n - 1) % n];
      if (ids[i] === before || ids[(i + 1) % n] === before) { ids.splice(i, 1); i = -1; }
    }
    return ids;
  };
  const rough = faces.map(f => ({ids: tidy(f.points.map(weld)), normal: f.normal})).filter(f => f.ids.length > 2);
  const order = corners.map((_, i) => i).sort((a, b) => corners[a][0] - corners[b][0]);
  const xs = order.map(i => corners[i][0]);
  const first = x => {
    let low = 0, high = xs.length;
    while (low < high) { const mid = (low + high) >> 1; if (xs[mid] < x) low = mid + 1; else high = mid; }
    return low;
  };
  const between = (a, b) => {
    const p = corners[a], e = sub(corners[b], p), length2 = dot(e, e), found = [];
    const low = Math.min(p[0], corners[b][0]) - 2 * tol, high = Math.max(p[0], corners[b][0]) + 2 * tol;
    for (let i = first(low); i < xs.length && xs[i] <= high; i++) {
      const id = order[i];
      if (id === a || id === b) continue;
      const w = sub(corners[id], p), s = dot(w, e) / length2;
      if (s > 0 && s < 1 && Math.hypot(...along(w, e, -s)) <= 2 * tol) found.push([s, id]);
    }
    return found.sort((x, y) => x[0] - y[0]).map(x => x[1]);
  };
  const triangles = [];
  for (const {ids, normal} of rough) {
    const [o] = ids.map(i => corners[i]);
    const twice = ids.slice(1, -1).reduce((sum, id, i) => sum + dot(cross(sub(corners[id], o), sub(corners[ids[i + 2]], o)), normal), 0);
    if (Math.abs(twice) < tol * tol) continue;
    const full = ids.flatMap((id, i) => [id, ...between(id, ids[(i + 1) % ids.length])]);
    if (full.length === 3) { triangles.push({ids: full, normal}); continue; }
    const middle = corners.push([0, 1, 2].map(k => full.reduce((sum, id) => sum + corners[id][k], 0) / full.length)) - 1;
    full.forEach((id, i) => triangles.push({ids: [middle, id, full[(i + 1) % full.length]], normal}));
  }
  return {corners, triangles};
}

function solidOf(base, cutList) {
  const size = baseSize(base);
  const cuts = cutList.filter(c => !(c.type === 'angle_cut' && c.angle === 0)).map(c => cutPiece(c, size));
  return stitch(surface(basePieces(base), cuts, size), Math.max(...size));
}

export function partMesh(resolved) {
  const {corners, triangles} = solidOf(resolved.base, resolved.cuts || []);
  const positions = new Float32Array(triangles.length * 9), normals = new Float32Array(triangles.length * 9);
  triangles.forEach(({ids, normal}, t) => ids.forEach((id, k) => {
    positions.set(corners[id], t * 9 + k * 3);
    normals.set(normal, t * 9 + k * 3);
  }));
  return {positions, normals};
}

const tetra = (a, b, c) => dot(a, cross(b, c)) / 6;

export function partVolume(resolved) {
  const {positions: p} = partMesh(resolved);
  let total = 0;
  for (let i = 0; i < p.length; i += 9) total += tetra(p.subarray(i, i + 3), p.subarray(i + 3, i + 6), p.subarray(i + 6, i + 9));
  return total;
}

// Volume of each separate body in a stitched solid; an enclosed hollow comes out negative.
function bodies({corners, triangles}) {
  const parent = corners.map((_, i) => i);
  const root = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (const {ids} of triangles) for (const id of ids) parent[root(id)] = root(ids[0]);
  const volumes = new Map();
  for (const {ids} of triangles) {
    const key = root(ids[0]);
    volumes.set(key, (volumes.get(key) || 0) + tetra(...ids.map(i => corners[i])));
  }
  return [...volumes.values()];
}
const volumeOf = (base, cuts) => bodies(solidOf(base, cuts)).reduce((a, b) => a + b, 0);

// ---- checking a part file ----
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const NAME = /^[A-Za-z_]\w{0,39}$/;
const WORDS = {X: ['left', 'wide'], Y: ['front', 'deep'], Z: ['bottom', 'tall']};
const lower = text => /^[A-Z](?![A-Z])/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;

function measure(value, units) {
  if (units === 'mm') return `${Number(value.toFixed(2))} mm`;
  const sixteenths = Math.round(value * 16);
  if (Math.abs(value * 16 - sixteenths) > 1e-6 || value < 0) return `${Number(value.toFixed(3))} in`;
  let top = sixteenths % 16, bottom = 16;
  while (top && top % 2 === 0) { top /= 2; bottom /= 2; }
  const whole = Math.floor(sixteenths / 16);
  const glyph = {'1/2': '½', '1/4': '¼', '3/4': '¾', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞'}[`${top}/${bottom}`];
  if (!top) return `${whole} in`;
  return glyph ? `${whole || ''}${glyph} in` : `${whole ? `${whole} ` : ''}${top}/${bottom} in`;
}

export function validatePart(part) {
  const problems = [];
  const say = (path, message) => problems.push({path, message});
  try {
    check(part, say);
  } catch {
    say('', 'This part file could not be read. Start again from a starter part, or ask your instructor to look at the file.');
  }
  return problems;
}

function check(part, say) {
  let count = 0;
  const bad = (path, message) => { count++; say(path, message); };
  if (!isObject(part)) return bad('', 'This is not a part file. A part file is a set of named fields inside { }.');
  if (part.schema !== 'ose.part/1') bad('schema', 'The file must say "schema": "ose.part/1" so this tool knows it is a part.');
  const text = (value, path, what) => {
    if (typeof value !== 'string' || !value.trim() || value.length > 200 || value.startsWith('=')) bad(path, `Give ${what} as a short piece of text that does not start with “=”.`);
  };
  if (typeof part.id !== 'string' || !ID.test(part.id)) bad('id', 'Give the part an id made of letters, numbers, - or _ (no spaces).');
  text(part.name, 'name', 'the part a name');
  if (part.units !== 'in' && part.units !== 'mm') bad('units', 'Set units to "in" (inches) or "mm" (millimetres).');
  for (const key of ['material', 'use']) if (part[key] != null && typeof part[key] !== 'string') bad(key, `Write “${key}” as text.`);
  if (part.source != null) {
    const {label, url} = isObject(part.source) ? part.source : {};
    if (typeof label !== 'string' || !safeLink(url)) bad('source', 'A source needs a label and a web address (http or https), or set source to null.');
  }

  const names = {};
  const parameters = part.parameters ?? {};
  if (!isObject(parameters) || Object.keys(parameters).length > LIMIT.parameters) bad('parameters', 'Write parameters as a set of named values inside { }.');
  else for (const [name, row] of Object.entries(parameters)) {
    const path = `parameters.${name}`;
    if (!NAME.test(name) || name === '__proto__') { bad(path, `“${name.slice(0, 40)}” cannot be a variable name. Start with a letter and use only letters, numbers and _.`); continue; }
    if (!isObject(row) || ![row.value, row.min, row.max].every(Number.isFinite)) { bad(path, `The variable “${name}” needs a value, a min and a max, all plain numbers.`); continue; }
    text(row.label, `${path}.label`, 'the variable a label');
    names[name] = row.value;
    if (row.min > row.max) bad(path, `The smallest allowed “${name}” (${row.min}) is larger than the largest (${row.max}). Swap them.`);
    else if (row.value < row.min || row.value > row.max) bad(`${path}.value`, `${typeof row.label === 'string' && row.label || name} is ${row.value}, but it has to be from ${row.min} to ${row.max}.`);
  }

  // A number or formula. Returns undefined, after saying why, when it cannot be used.
  const number = (value, path, what, positive = false) => {
    let result;
    if (typeof value === 'string' && value.length > LIMIT.formula) return void bad(path, `The formula for ${what} is too long.`);
    try { result = evaluate(value, names); } catch (error) {
      return void bad(path, typeof value === 'string' && value.startsWith('=') ? `Check ${what}. ${error.message}` : `Enter a number for ${what}.`);
    }
    if (typeof result !== 'number' || Math.abs(result) > LIMIT.big) return void bad(path, `The number for ${what} is too large. Check the measurement and the units.`);
    if (positive && !(result >= LIMIT.small)) return void bad(path, `${what[0].toUpperCase()}${what.slice(1)} is ${Number(result.toFixed(4))}. It has to be more than zero.`);
    return result;
  };

  const ids = new Set();
  const identity = (item, path, what) => {
    if (typeof item.id !== 'string' || !ID.test(item.id) || /^corner_\d+$/.test(item.id)) bad(`${path}.id`, `Give ${what} an id made of letters, numbers, - or _ (not “corner_1” and the like).`);
    else if (ids.has(item.id)) bad(`${path}.id`, `Two things use the id “${item.id}”. Give each one its own id.`);
    else ids.add(item.id);
    text(item.name, `${path}.name`, `${what} a name`);
  };

  const base = part.base;
  if (!isObject(base)) return bad('base', 'The part needs a base: the block or profile you start from.');
  identity(base, 'base', 'the base');
  if (base.type === 'block') {
    if (!Array.isArray(base.size) || base.size.length !== 3) return bad('base.size', 'A block needs three sizes: width (X), depth (Y) and height (Z).');
    base.size.forEach((value, i) => number(value, `base.size[${i}]`, `the ${['width', 'depth', 'height'][i]} of the block`, true));
  } else if (base.type === 'profile') {
    if (!['XY', 'XZ', 'YZ'].includes(base.plane)) return bad('base.plane', 'Set the profile plane to "XY", "XZ" or "YZ".');
    if (!Array.isArray(base.points) || base.points.length < 3 || base.points.length > LIMIT.points) return bad('base.points', `A profile needs from 3 to ${LIMIT.points} corners.`);
    base.points.forEach((point, i) => {
      if (!Array.isArray(point) || point.length !== 2) return bad(`base.points[${i}]`, `Corner ${i + 1} needs exactly two numbers.`);
      point.forEach((value, k) => number(value, `base.points[${i}][${k}]`, `corner ${i + 1} of the profile`));
    });
    number(base.length, 'base.length', 'the profile length', true);
  } else return bad('base.type', 'Set the base type to "block" or "profile".');

  const cuts = part.cuts ?? [];
  if (!Array.isArray(cuts) || cuts.length > LIMIT.cuts) return bad('cuts', `Write cuts as a list [ ] of no more than ${LIMIT.cuts} cuts.`);
  cuts.forEach((cut, n) => {
    const path = `cuts[${n}]`;
    if (!isObject(cut)) return bad(path, `Cut ${n + 1} is not filled in.`);
    identity(cut, path, `cut ${n + 1}`);
    const label = typeof cut.name === 'string' ? lower(cut.name.slice(0, 80)) : `cut ${n + 1}`;
    if (cut.type === 'hole') {
      if (!AXES.includes(cut.through)) return bad(`${path}.through`, `Say which way the ${label} is drilled: "X", "Y" or "Z".`);
      const keys = AXES.filter(a => a !== cut.through).map(a => a.toLowerCase());
      if (!isObject(cut.at)) return bad(`${path}.at`, `Say where the ${label} is: give ${keys.join(' and ')}.`);
      for (const key of keys) number(cut.at[key], `${path}.at.${key}`, `the ${key} position of the ${label}`);
      number(cut.diameter, `${path}.diameter`, `the diameter of the ${label}`, true);
      if (cut.depth != null) number(cut.depth, `${path}.depth`, `the depth of the ${label}`, true);
      if (cut.from != null && cut.from !== 'min' && cut.from !== 'max') bad(`${path}.from`, `Set “from” on the ${label} to "min" or "max": the face you drill from.`);
    } else if (cut.type === 'notch') {
      for (const key of ['min', 'max']) {
        if (!Array.isArray(cut[key]) || cut[key].length !== 3) return bad(`${path}.${key}`, `The ${label} needs three numbers for “${key}”: X, Y and Z.`);
        cut[key].forEach((value, i) => number(value, `${path}.${key}[${i}]`, `the ${AXES[i]} edge of the ${label}`));
      }
    } else if (cut.type === 'angle_cut') {
      if (!AXES.includes(cut.along) || !AXES.includes(cut.across) || cut.along === cut.across) bad(path, `The ${label} needs two different directions for “along” and “across”, each "X", "Y" or "Z".`);
      for (const key of ['end', 'long_side']) if (cut[key] !== 'min' && cut[key] !== 'max') bad(`${path}.${key}`, `Set “${key}” on the ${label} to "min" or "max".`);
      const angle = number(cut.angle, `${path}.angle`, `the angle of the ${label}`);
      if (angle !== undefined && (angle < 0 || angle > 80)) bad(`${path}.angle`, `The ${label} is set to ${Number(angle.toFixed(2))}°. Use an angle from 0° (a square cut) to 80°.`);
    } else bad(`${path}.type`, `Cut ${n + 1} must be a "hole", a "notch" or an "angle_cut".`);
  });
  if (count) return;
  checkShape(resolvePart(part), bad);
}

// The numbers are all usable; now see whether the shape they describe makes sense.
function checkShape(part, bad) {
  const {base, cuts = []} = part, units = part.units, size = baseSize(base), show = v => measure(v, units);
  const scale = Math.max(...size), near = scale * 1e-6, stock = lower(base.name.slice(0, 80));
  if (base.type === 'profile') {
    const p = base.points, n = p.length, [u, v] = profileAxes(base.plane);
    if (p.some((a, i) => Math.hypot(a[0] - p[(i + 1) % n][0], a[1] - p[(i + 1) % n][1]) <= near)) return bad('base.points', 'Two corners in a row are at the same spot. Remove one of them.');
    const on = (a, b, c) => Math.abs(side(a, b, c)) <= near * scale && Math.min(a[0], b[0]) - near <= c[0] && c[0] <= Math.max(a[0], b[0]) + near && Math.min(a[1], b[1]) - near <= c[1] && c[1] <= Math.max(a[1], b[1]) + near;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = p[i], b = p[(i + 1) % n], c = p[j], d = p[(j + 1) % n];
      let hit;
      if (j === i + 1) hit = on(a, b, d) || on(c, d, a);
      else if (i === 0 && j === n - 1) hit = on(a, b, c) || on(c, d, b);
      else hit = (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) || on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b);
      if (hit) return bad('base.points', 'The outline of the profile crosses or touches itself. List the corners in order as you walk around the edge.');
    }
    const low = [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1]))];
    if (low.some(x => Math.abs(x) > near)) return bad('base.points', `The lowest corner of the profile is at ${AXES[u]} ${show(low[0])}, ${AXES[v]} ${show(low[1])}. Shift every corner so the outline starts at 0, 0.`);
  }
  if (Math.min(...size) < scale * 1e-4) return bad('base', `The ${stock} is far thinner than it is long. Check the sizes and the units.`);
  let broken = 0;
  const fail = (path, message) => { broken++; bad(path, message); };
  const angles = cuts.filter(c => c.type === 'angle_cut');
  const notches = cuts.filter(c => c.type === 'notch');
  cuts.forEach((cut, n) => {
    const path = `cuts[${n}]`, label = lower(cut.name.slice(0, 80));
    if (cut.type === 'hole') checkHole(part, cut, angles, notches, size, (where, message) => fail(`${path}${where}`, message), show);
    else if (cut.type === 'notch') {
      const flat = AXES.findIndex((_, i) => cut.max[i] - cut.min[i] < LIMIT.small);
      if (flat >= 0) return fail(`${path}.max`, `The ${label} has no size along ${AXES[flat]}. Its “max” has to be larger than its “min”.`);
      if (AXES.some((_, i) => cut.min[i] >= size[i] - near || cut.max[i] <= near)) return fail(path, `The ${label} is completely off the ${stock}, so it removes nothing. Check its corners.`);
    } else {
      const length = size[xyz(cut.along)], back = size[xyz(cut.across)] * tan(cut.angle);
      if (back >= length - near) fail(`${path}.angle`, `The ${label} takes ${show(back)} off the short side, but the ${stock} is only ${show(length)} long. Use a smaller angle or a longer piece.`);
      else for (const other of angles) {
        if (other === cut) break;
        if (other.along === cut.along && other.across === cut.across && other.long_side === cut.long_side && other.end !== cut.end
          && back + size[xyz(cut.across)] * tan(other.angle) >= length - near) fail(`${path}.angle`, `The two angle cuts meet, so nothing is left of the short side. Use smaller angles or a longer piece.`);
      }
    }
  });
  if (broken) return;
  // A cut that shares space with an earlier one may find nothing left to remove.
  const pieces = cuts.map(c => cutPiece(c, size));
  const meet = (a, b) => !a.box || !b.box || [0, 1, 2].every(i => a.box[0][i] < b.box[1][i] && b.box[0][i] < a.box[1][i]);
  const whole = volumeOf(base, []);
  const all = solidOf(base, cuts), parts = bodies(all), left = parts.reduce((a, b) => a + b, 0);
  if (!(left > whole * 1e-6)) return bad('cuts', `The cuts remove the whole ${stock}. Make a cut smaller.`);
  cuts.forEach((cut, n) => {
    if (cut.type === 'angle_cut' && cut.angle === 0) return;
    const earlier = cuts.slice(0, n).filter((_, i) => meet(pieces[i], pieces[n]));
    if (!earlier.length && !(cut.type === 'notch' && base.type === 'profile')) return;
    if (volumeOf(base, earlier) - volumeOf(base, [...earlier, cut]) <= whole * 1e-9) bad(`cuts[${n}]`, `The ${lower(cut.name.slice(0, 80))} removes nothing: there is no material where it is. Move it or delete it.`);
  });
  if (parts.filter(v => v > 0).length > 1) bad('cuts', `The cuts split the ${stock} into separate pieces. Leave some material joining them.`);
  if (parts.some(v => v < 0)) bad('cuts', 'A cut is buried inside the part with no opening to the outside. Extend it to a face.');
}

function checkHole(part, cut, angles, notches, size, fail, show) {
  const {base} = part, T = xyz(cut.through), r = cut.diameter / 2, near = Math.max(...size) * 1e-6;
  const label = lower(cut.name.slice(0, 80)), stock = lower(base.name.slice(0, 80));
  const across = [0, 1, 2].filter(i => i !== T), at = i => cut.at['xyz'[i]];
  let ok = true;
  const stop = (where, message) => { ok = false; fail(where, message); };
  for (const i of across) {
    const [from, extent] = WORDS[AXES[i]], key = 'xyz'[i];
    if (at(i) < 0 || at(i) > size[i]) stop(`.at.${key}`, `The ${label} is ${show(at(i))} from the ${from}, but the ${stock} is only ${show(size[i])} ${extent}. Move it or check the measurement.`);
    else if (at(i) - r <= near || at(i) + r >= size[i] - near) stop(`.at.${key}`, `The ${label} breaks out of the edge: it is ${show(cut.diameter)} across and its center is ${show(at(i))} from the ${from} of a ${stock} ${show(size[i])} ${extent}. Move it inward or make it smaller.`);
  }
  if (cut.depth != null && cut.depth >= size[T] - near) stop('.depth', `The ${label} is ${show(cut.depth)} deep, but the ${stock} is only ${show(size[T])} that way. Use a smaller depth, or remove the depth to drill right through.`);
  if (!ok) return;
  const outline = () => stop('.at', `The ${label} misses the ${stock} or breaks out of its outline. Move it or make it smaller.`);
  if (base.type === 'profile') {
    const [u, v, w] = profileAxes(base.plane), p = base.points, n = p.length;
    if (T === w) {
      const c = [at(u), at(v)];
      let inside = false, clear = true;
      p.forEach((a, i) => {
        const b = p[(i + 1) % n], e = [b[0] - a[0], b[1] - a[1]];
        const s = Math.max(0, Math.min(1, ((c[0] - a[0]) * e[0] + (c[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1])));
        if (Math.hypot(c[0] - a[0] - e[0] * s, c[1] - a[1] - e[1] * s) <= r + near) clear = false;
        if ((a[1] > c[1]) !== (b[1] > c[1]) && c[0] < a[0] + e[0] * (c[1] - a[1]) / e[1]) inside = !inside;
      });
      if (!inside || !clear) return outline();
    } else {
      // Drilled from the side: k runs along the hole, m across it, within the profile.
      const k = T === u ? 0 : 1, m = 1 - k, c = at(T === u ? v : u);
      const stepped = p.some((a, i) => {
        const before = p[(i + n - 1) % n], after = p[(i + 1) % n];
        if (Math.abs(a[m] - c) >= r - near) return false;
        return Math.abs(a[m] - after[m]) <= near || (before[m] - a[m]) * (after[m] - a[m]) > 0;
      });
      if (stepped) return outline();
      if (cut.depth != null) {
        const hits = p.flatMap((a, i) => {
          const b = p[(i + 1) % n];
          return (a[m] > c) !== (b[m] > c) ? [a[k] + (b[k] - a[k]) * (c - a[m]) / (b[m] - a[m])] : [];
        }).sort((a, b) => a - b);
        const [low, high] = cut.from === 'max' ? [size[T] - cut.depth, size[T]] : [0, cut.depth];
        if (!hits.some((x, i) => i % 2 === 0 && Math.min(hits[i + 1], high) - Math.max(x, low) > near)) return stop('.depth', `The ${label} is not deep enough to reach the ${stock}. Make it deeper or drill from the other face.`);
      }
    }
  }
  for (const angle of angles) {
    const L = xyz(angle.along), W = xyz(angle.across);
    if (T === L || angle.angle === 0) continue;
    const slope = tan(angle.angle), width = size[W];
    // How far the center is inside the cut face, measured along the length.
    const fromEnd = angle.end === 'max' ? size[L] - at(L) : at(L);
    let room;
    if (T === W) room = fromEnd - width * slope - r;
    else {
      const t = angle.long_side === 'min' ? at(W) : width - at(W);
      room = (fromEnd - t * slope) * Math.cos(angle.angle * Math.PI / 180) - r;
    }
    if (room <= near) return stop('.at', `The ${label} runs into the ${lower(angle.name.slice(0, 80))}. Move it away from that end or make it smaller.`);
  }
  for (const notch of notches) {
    const reach = cut.depth == null ? [0, size[T]] : cut.from === 'max' ? [size[T] - cut.depth, size[T]] : [0, cut.depth];
    if (Math.min(notch.max[T], reach[1]) - Math.max(notch.min[T], reach[0]) <= near) continue;
    const nearest = across.map(i => Math.max(notch.min[i], Math.min(notch.max[i], at(i))) - at(i));
    const within = across.every(i => (at(i) - r >= notch.min[i] - near || notch.min[i] <= near) && (at(i) + r <= notch.max[i] + near || notch.max[i] >= size[i] - near));
    if (!within && Math.hypot(...nearest) < r - near) return stop('.at', `The ${label} breaks into the edge of the ${lower(notch.name.slice(0, 80))}. Move the hole or change the notch.`);
  }
}

// ---- FreeCAD macro ----
const RESERVED = new Set(('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case '
  + 'math os App FreeCAD Part Gui float int str len max min abs print range globals list dict set tuple open RuntimeError Exception').split(' '));

// Python string literal in plain ASCII, so no text from a part can end the string.
const quote = text => `"${[...String(text)].map(ch => {
  const code = ch.codePointAt(0);
  if (ch === '"' || ch === '\\') return `\\${ch}`;
  if (code >= 32 && code < 127) return ch;
  if (code >= 0xd800 && code <= 0xdfff) return '?';
  return code > 0xffff ? `\\U${code.toString(16).padStart(8, '0')}` : `\\u${code.toString(16).padStart(4, '0')}`;
}).join('')}"`;

export function freecadMacro(part) {
  const problems = validatePart(part);
  if (problems.length) throw new Error(`Fix the part first. ${problems[0].message}`);
  const variables = new Map(), taken = new Set();
  for (const name of Object.keys(part.parameters || {})) {
    let safe = RESERVED.has(name) || name.startsWith('_') ? `param_${name}` : name;
    while (taken.has(safe) || (safe !== name && Object.hasOwn(part.parameters, safe))) safe += '_';
    taken.add(safe);
    variables.set(name, safe);
  }
  // Only numbers, operators and the variables above reach the macro.
  const py = value => typeof value === 'number' ? String(value) : value.slice(1).match(/\d+\.?\d*|\.\d+|[A-Za-z_]\w*|[-+*/()]/g)
    .map(token => /^[\d.]/.test(token) ? String(Number(token)) : variables.get(token) ?? token).join(' ');
  const list = values => `[${values.map(py).join(', ')}]`;
  const lines = [
    '# FreeCAD 1.1 macro. Change a value under "Variables" and run the macro again.',
    'import math', 'import os', 'import FreeCAD as App', 'import Part', '',
    '# Variables',
    ...[...variables].map(([name, safe]) => `${safe} = ${part.parameters[name].value}  # from ${part.parameters[name].min} to ${part.parameters[name].max}`),
    '',
    `_MM = ${part.units === 'in' ? 25.4 : 1}  # millimetres in one part unit`,
    `_NAME = ${quote(part.name)}`,
    `_ID = ${quote(part.id)}`,
    '_V = lambda p: App.Vector(p[0] * _MM, p[1] * _MM, p[2] * _MM)',
    '',
    'def _box(low, high):',
    '    if min(high[i] - low[i] for i in range(3)) <= 0:',
    '        raise RuntimeError("A block or notch has no size. Check the variables.")',
    '    d = [(high[i] - low[i]) * _MM for i in range(3)]',
    '    return Part.makeBox(d[0], d[1], d[2], _V(low))',
    '',
    'def _prism(u, v, points, low, high):',
    '    w = 3 - u - v',
    '    corners = []',
    '    for a, b in points + points[:1]:',
    '        p = [0.0, 0.0, 0.0]',
    '        p[u], p[v], p[w] = a, b, low',
    '        corners.append(_V(p))',
    '    step = [0.0, 0.0, 0.0]',
    '    step[w] = high - low',
    '    return Part.Face(Part.makePolygon(corners)).extrude(_V(step))',
    '',
    'def _hole(axis, u_at, v_at, diameter, depth, from_max):',
    '    over = 1.0',
    '    low, high = -over, _SIZE[axis] + over',
    '    if depth is not None:',
    '        low, high = (_SIZE[axis] - depth, high) if from_max else (low, depth)',
    '    start = [u_at, v_at]',
    '    start.insert(axis, low)',
    '    along = [0, 0, 0]',
    '    along[axis] = 1',
    '    return Part.makeCylinder(diameter / 2 * _MM, (high - low) * _MM, _V(start), App.Vector(*along))',
    '',
    'def _angle_cut(length, width, max_end, long_at_min, angle):',
    '    slope = math.tan(math.radians(angle))',
    '    over = max(_SIZE) + 1.0',
    '    def face(t):',
    '        at = _SIZE[length] - t * slope if max_end else t * slope',
    '        return [at, t if long_at_min else _SIZE[width] - t]',
    '    first, last = face(-over), face(_SIZE[width] + over)',
    '    far = _SIZE[length] + over * (slope + 1) if max_end else -over * (slope + 1)',
    '    third = 3 - length - width',
    '    return _prism(length, width, [first, last, [far, last[1]], [far, first[1]]], -over, _SIZE[third] + over)',
    '',
    '# Base'
  ];
  const {base} = part;
  if (base.type === 'block') lines.push(`_shape = _box([0, 0, 0], ${list(base.size)})`);
  else {
    const [u, v] = profileAxes(base.plane);
    lines.push(`_shape = _prism(${u}, ${v}, [${base.points.map(list).join(', ')}], 0, ${py(base.length)})`);
  }
  lines.push('_SIZE = [_shape.BoundBox.XMax / _MM, _shape.BoundBox.YMax / _MM, _shape.BoundBox.ZMax / _MM]', '', '# Cuts');
  for (const cut of part.cuts || []) {
    if (cut.type === 'hole') {
      const keys = ['x', 'y', 'z'].filter((_, i) => i !== xyz(cut.through));
      lines.push(`_shape = _shape.cut(_hole(${xyz(cut.through)}, ${keys.map(k => py(cut.at[k])).join(', ')}, ${py(cut.diameter)}, ${cut.depth == null ? 'None' : py(cut.depth)}, ${cut.from === 'max' ? 'True' : 'False'}))`);
    } else if (cut.type === 'notch') lines.push(`_shape = _shape.cut(_box(${list(cut.min)}, ${list(cut.max)}))`);
    else lines.push(`_shape = _shape.cut(_angle_cut(${xyz(cut.along)}, ${xyz(cut.across)}, ${cut.end === 'max' ? 'True' : 'False'}, ${cut.long_side === 'min' ? 'True' : 'False'}, ${py(cut.angle)}))`);
  }
  lines.push(
    '',
    'if _shape.isNull():',
    '    raise RuntimeError("Nothing is left of the part. Check the variables.")',
    'if not _shape.isValid():',
    '    raise RuntimeError("FreeCAD reports an invalid shape. Check the variables.")',
    'if len(_shape.Solids) != 1:',
    '    raise RuntimeError("Expected one solid, got %d. Check the variables." % len(_shape.Solids))',
    '',
    '_doc = App.newDocument("Part")',
    '_doc.Label = _ID',
    '_feature = _doc.addObject("Part::Feature", "Body")',
    '_feature.Label = _NAME',
    '_feature.Shape = _shape.Solids[0]',
    '_doc.recompute()',
    '_folder = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()',
    '_path = os.path.join(_folder, _ID + ".FCStd")',
    '_doc.saveAs(_path)',
    'print("Saved " + _path)',
    ''
  );
  return lines.join('\n');
}
