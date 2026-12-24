// Part files (ose.part/1): formulas, and the positions and sizes a drawing must give.
// The format is described in docs/part-format.md.
export {validatePart, partMesh, partVolume, freecadMacro} from './part-shape.js';

export const AXES = ['X', 'Y', 'Z'];
export const VIEW_FOR = {X: 'side', Y: 'front', Z: 'top'}; // the view that looks along each axis
const SAME = 1e-6;
const index = axis => AXES.indexOf(axis);

// ---- formulas: numbers, parameter names, + - * / and parentheses ----
export function evaluate(value, names = {}) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string' || !value.startsWith('=')) throw new Error(`“${value}” is not a number or a formula.`);
  const source = value.slice(1), tokens = source.match(/\d+\.?\d*|\.\d+|[A-Za-z_]\w*|[-+*/()]/g) || [];
  if (tokens.join('') !== source.replace(/\s+/g, '')) throw new Error(`The formula “${value}” has a character that is not allowed.`);
  let at = 0;
  const atom = () => {
    const token = tokens[at++];
    if (token === '-') return -atom();
    if (token === '(') {
      const inner = sum();
      if (tokens[at++] !== ')') throw new Error(`The formula “${value}” is missing a closing parenthesis.`);
      return inner;
    }
    if (/^[\d.]/.test(token || '')) return Number(token);
    if (/^[A-Za-z_]/.test(token || '') && Object.hasOwn(names, token)) return names[token];
    throw new Error(token ? `The formula “${value}” uses “${token}”, which is not one of the part’s variables.` : `The formula “${value}” is unfinished.`);
  };
  const product = () => {
    let total = atom();
    while (tokens[at] === '*' || tokens[at] === '/') total = tokens[at++] === '*' ? total * atom() : total / atom();
    return total;
  };
  const sum = () => {
    let total = product();
    while (tokens[at] === '+' || tokens[at] === '-') total = tokens[at++] === '+' ? total + product() : total - product();
    return total;
  };
  const result = sum();
  if (at < tokens.length || !Number.isFinite(result)) throw new Error(`The formula “${value}” does not give a number.`);
  return result;
}

export function resolvePart(part, overrides = {}) {
  const names = {};
  for (const [name, row] of Object.entries(part.parameters || {})) names[name] = (Object.hasOwn(overrides, name) ? overrides[name] : null) ?? row.value;
  const walk = (value, key) => {
    if (typeof value === 'string' && value.startsWith('=')) return evaluate(value, names);
    if (Array.isArray(value)) return value.map(item => walk(item, key));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k)]));
    return value;
  };
  const parameters = Object.fromEntries(Object.entries(part.parameters || {}).map(([name, row]) => [name, {...row, value: names[name]}]));
  return {...part, parameters, base: walk(part.base), cuts: (part.cuts || []).map(cut => walk(cut))};
}

// Overall size of the base on X, Y and Z.
export function extent(resolved) {
  const {base} = resolved;
  if (base.type === 'block') return [...base.size];
  const [u, v] = [...base.plane].map(index), size = [0, 0, 0];
  size[u] = Math.max(...base.points.map(p => p[0]));
  size[v] = Math.max(...base.points.map(p => p[1]));
  size[3 - u - v] = base.length;
  return size;
}

export function shortPoint(resolved, cut) {
  const size = extent(resolved), length = size[index(cut.along)];
  const back = size[index(cut.across)] * Math.tan(cut.angle * Math.PI / 180);
  return cut.end === 'min' ? back : length - back;
}

// ---- positions a fabricator must be told, by axis ----
export function stations(resolved) {
  const size = extent(resolved), found = {X: [], Y: [], Z: []};
  const add = (axis, value, id, name, feature) => {
    const row = found[axis].find(s => Math.abs(s.value - value) < SAME);
    if (row) {
      if (!row.names.includes(name)) row.names.push(name);
      if (!row.features.includes(feature)) row.features.push(feature);
    } else found[axis].push({id: `${axis}:${id}`, value, names: [name], features: [feature]});
  };
  const faces = {X: ['left face', 'right face'], Y: ['front face', 'back face'], Z: ['bottom', 'top']};
  AXES.forEach((axis, i) => {
    add(axis, 0, 'blank.min', faces[axis][0], resolved.base.id);
    add(axis, size[i], 'blank.max', faces[axis][1], resolved.base.id);
  });
  if (resolved.base.type === 'profile') {
    resolved.base.points.forEach((point, n) => [...resolved.base.plane].forEach((axis, i) =>
      add(axis, point[i], `corner_${n + 1}`, `corner ${n + 1}`, resolved.base.id)));
  }
  for (const cut of resolved.cuts) {
    if (cut.type === 'hole') {
      for (const axis of AXES) if (axis !== cut.through) add(axis, cut.at[axis.toLowerCase()], cut.id, `${cut.name} center`, cut.id);
    } else if (cut.type === 'notch') {
      AXES.forEach((axis, i) => {
        add(axis, cut.min[i], `${cut.id}.min`, `${cut.name}, ${faces[axis][0].replace(' face', '')} edge`, cut.id);
        add(axis, cut.max[i], `${cut.id}.max`, `${cut.name}, ${faces[axis][1].replace(' face', '')} edge`, cut.id);
      });
    } else if (cut.type === 'angle_cut') {
      add(cut.along, shortPoint(resolved, cut), `${cut.id}.short`, `${cut.name}, short point`, cut.id);
    }
  }
  for (const axis of AXES) found[axis].sort((a, b) => a.value - b.value);
  return found;
}

// ---- sizes a fabricator must be told ----
export function sizes(resolved) {
  const out = [], where = stations(resolved);
  for (const cut of resolved.cuts) {
    if (cut.type === 'hole') {
      out.push({id: `${cut.id}.diameter`, kind: 'diameter', feature: cut.id, name: `${cut.name} diameter`, value: cut.diameter, view: VIEW_FOR[cut.through], insteadOf: null});
      if (cut.depth != null) out.push({id: `${cut.id}.depth`, kind: 'depth', feature: cut.id, name: `${cut.name} depth`, value: cut.depth, view: VIEW_FOR[cut.through], insteadOf: null});
    } else if (cut.type === 'angle_cut') {
      const facing = AXES.find(axis => axis !== cut.along && axis !== cut.across);
      const value = shortPoint(resolved, cut);
      out.push({id: `${cut.id}.angle`, kind: 'angle', feature: cut.id, name: `${cut.name} angle`, value: cut.angle, view: VIEW_FOR[facing],
        insteadOf: where[cut.along].find(s => Math.abs(s.value - value) < SAME).id});
    }
  }
  return out;
}
