// Dimensions and callouts saved as rules about named pieces, so one set of rules draws every panel of a kind.
// A rule never holds a measurement. It says which pieces to find and what to measure between them.
// The format is in docs/drawing-rules.md.
import {bounds, cutSize} from './assembly-model.js';
import {literal} from './contribute-core.js';

export const SCHEMA = 'ose.drawing-rules/1';
const AXES = ['x', 'y', 'z'], T = .02;
export const VIEWS = {
  front: {h: 0, v: 2, depth: 1, near: 'min', name: 'FRONT'},
  side: {h: 1, v: 2, depth: 0, near: 'max', name: 'SIDE'},
  rear: {h: 0, v: 2, depth: 1, near: 'max', flip: true, name: 'BACK'}};
const COVER = /sheet|osb|plywood|beadboard|drywall|gypsum/i;
export const isCover = m => COVER.test(m.stock) || m.role === 'cover' || m.role === 'sheet';
const plural = name => /(s|sh|ch|x)$/.test(name) ? `${name}es` : `${name}s`;
const lower = text => /^[A-Z]{2}/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);
const list = words => words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? '';
const span = (parts, i) => [Math.min(...parts.map(p => p.b.min[i])), Math.max(...parts.map(p => p.b.max[i]))];
const same = (a, b) => Math.abs(a - b) < T;

const boxes = assembly => assembly.members.map(m => ({m, b: bounds(m)}));

// ---- finding pieces -------------------------------------------------------
// of: {roles: [...]} or {group: 'frame' | 'cover' | 'all'}. pick: each | whole | first | last | a number.
// first, last and numbers count places along the axis from the low end, so a row of five blocks is one place.
function find(all, of) {
  if (of.roles) return all.filter(p => of.roles.includes(p.m.role));
  return all.filter(p => of.group === 'all' || isCover(p.m) === (of.group === 'cover'));
}
function choose(parts, of, i) {
  const pick = of.pick ?? (of.group ? 'whole' : 'each');
  if (!parts.length) return [];
  if (pick === 'whole') { const [min, max] = span(parts, i); return [{min, max, parts}]; }
  const places = [];
  for (const p of [...parts].sort((a, b) => a.b.min[i] - b.b.min[i] || a.b.max[i] - b.b.max[i])) {
    const spot = places.find(s => same(s.min, p.b.min[i]) && same(s.max, p.b.max[i]));
    if (spot) spot.parts.push(p); else places.push({min: p.b.min[i], max: p.b.max[i], parts: [p]});
  }
  if (pick === 'each') return places;
  const at = pick === 'first' ? 0 : pick === 'last' ? places.length - 1 : pick - 1;
  return places[at] ? [places[at]] : [];
}

function gaps(parts, i, across) { // clear space from each piece to the next one that stands beside it
  const out = [], beside = (p, q) => p.b.min[across] < q.b.max[across] - T && q.b.min[across] < p.b.max[across] - T;
  for (const p of parts) {
    const next = parts.filter(q => q !== p && q.b.min[i] > p.b.min[i] + T && beside(p, q)).sort((a, b) => a.b.min[i] - b.b.min[i])[0];
    if (next && next.b.min[i] - p.b.max[i] > T) out.push({a: p.b.max[i], b: next.b.min[i], parts: [p, next], ends: [[p], [next]]});
  }
  return out;
}

// ---- rules that take something off -------------------------------------------
// skip: leave these pieces without a label or a dimension, in one view or in all of them.
// once: a piece labeled in one place, or a size given in one view, is not repeated.
export const isLimit = rule => rule.kind === 'skip' || rule.kind === 'once';
const LIMITS = ['callout', 'dimension'];
const skipOf = (set, all, what, view, p) => set.rules.find(r => r.kind === 'skip' && r.what === what && (!r.view || r.view === view) && find(all, r.of).includes(p));
const labels = (rule, all) => choose(find(all, rule.of), {pick: 'each', ...rule.of}, VIEWS[rule.view].v).flatMap(place => place.parts);
// The one label a piece keeps: the view that looks straight at its face, or the first rule in the list.
function labelOwners(set, all) {
  const owners = new Map();
  for (const rule of set.rules.filter(r => r.kind === 'callout')) for (const p of labels(rule, all)) {
    if (skipOf(set, all, 'callout', rule.view, p)) continue;
    const eye = VIEWS[rule.view], near = eye.h !== 1 && faceOf(p, all, eye) === 'this side', has = owners.get(p);
    if (!has || (near && !has.near)) owners.set(p, {rule: rule.id, near});
  }
  return owners;
}

const namesOf = (of, all) => of.roles ? of.roles.map(r => all.find(p => p.m.role === r)?.m.name ?? r.replaceAll('_', ' ')) : [of.group];

// ---- applying rules to one panel -------------------------------------------
// Returns {dims, callouts, absent, unlabeled, held}. absent: rules with nothing to measure here, and why.
// held: how many labels or dimensions each skip or once rule took off, by rule id.
export function applyRules(set, assembly) {
  const all = boxes(assembly), dims = [], callouts = [], absent = [], held = {}, hold = id => { held[id] = (held[id] ?? 0) + 1; };
  const once = what => set.rules.find(r => r.kind === 'once' && r.what === what), oneLabel = once('callout'), oneSize = once('dimension'), owners = oneLabel && labelOwners(set, all);
  for (const rule of set.rules) {
    if (isLimit(rule)) continue;
    const eye = VIEWS[rule.view], miss = why => absent.push({rule: rule.id, why});
    if (rule.kind === 'callout') {
      let why = `no ${list(namesOf(rule.of, all).map(lower))}`;
      const made = callout(rule, all, eye, p => {
        const skip = skipOf(set, all, 'callout', rule.view, p);
        if (skip) { hold(skip.id); why = 'another rule leaves these without a label'; return false; }
        if (owners && owners.get(p).rule !== rule.id) { hold(oneLabel.id); why = 'already labeled in another place'; return false; }
        return true;
      });
      made.length ? callouts.push(...made) : miss(why); continue;
    }
    const i = AXES.indexOf(rule.axis), across = i === eye.h ? eye.v : eye.h, found = [];
    const lacking = [rule.of, rule.from, rule.to].filter(Boolean).find(of => !find(all, of).length);
    if (lacking) { miss(`no ${list(namesOf(lacking, all).map(lower))}`); continue; }
    if (rule.kind === 'size') found.push(...choose(find(all, rule.of), rule.of, i).map(s => ({a: s.min, b: s.max, parts: s.parts, ends: [s.parts]})));
    if (rule.kind === 'gaps') found.push(...gaps(find(all, rule.of), i, across));
    if (rule.kind === 'distance') {
      const from = choose(find(all, rule.from), rule.from, i), to = choose(find(all, rule.to), rule.to, i);
      if (!from.length || !to.length) { miss('fewer pieces than the rule counts to'); continue; }
      for (const f of from) for (const t of to) { const [a, b] = [f[rule.from.edge], t[rule.to.edge]]; found.push({a: Math.min(a, b), b: Math.max(a, b), parts: [...f.parts, ...t.parts], ends: [f.parts, t.parts]}); }
    }
    const real = found.filter(d => d.b - d.a > T);
    if (!real.length) { miss(rule.kind === 'gaps' ? 'no clear space between them' : 'the edges line up'); continue; }
    let off = '';
    for (const d of real) {
      // A dimension goes when everything at one of its ends is skipped.
      const skips = d.ends.map(end => end.map(p => skipOf(set, all, 'dimension', rule.view, p))).find(end => end.every(Boolean));
      if (skips) { hold(skips[0].id); off = 'another rule leaves these without a dimension'; continue; }
      const twin = dims.find(o => o.view === rule.view && o.axis === rule.axis && same(o.a, d.a) && same(o.b, d.b));
      if (twin) { if (!twin.rules.includes(rule.id)) twin.rules.push(rule.id); continue; }
      const ids = d.parts.map(p => p.m.id).sort().join(' ');
      if (oneSize && dims.some(o => o.view !== rule.view && o.axis === rule.axis && same(o.a, d.a) && same(o.b, d.b) && [...o.parts].sort().join(' ') === ids)) { hold(oneSize.id); off = 'already given in another view'; continue; }
      const reach = d.parts.map(p => [p.b.min[across], p.b.max[across]]), low = Math.max(...reach.map(r => r[0])), high = Math.min(...reach.map(r => r[1]));
      dims.push({rules: [rule.id], view: rule.view, axis: rule.axis, a: d.a, b: d.b, side: rule.side, beside: low < high ? [low, high] : null, parts: d.parts.map(p => p.m.id)});
    }
    if (off && !dims.some(d => d.rules.includes(rule.id))) miss(off);
  }
  const named = new Set(callouts.flatMap(c => c.parts));
  const meant = p => Object.keys(VIEWS).every(view => skipOf(set, all, 'callout', view, p)); // left without a label on purpose
  return {dims, callouts, absent, held, unlabeled: [...new Set(all.filter(p => !named.has(p.m.id) && !meant(p)).map(p => p.m.name))]};
}

// Which face a piece is on, for someone looking at this view.
function faceOf(p, all, eye) {
  const frame = all.filter(q => !isCover(q.m)), [low, high] = span(frame.length ? frame : all, eye.depth), i = eye.depth;
  const onLow = p.b.min[i] <= low + T, onHigh = p.b.max[i] >= high - T, nearLow = eye.near === 'min';
  if (onLow === onHigh) return '';
  return onLow === nearLow ? 'this side' : 'far side';
}
// Length, width and thickness. A board's length is the size its stock does not fix, so a 2 1/4" block is 2 1/4" long.
function pieceSize(m, size) {
  const sorted = [...size].sort((a, b) => b - a), cut = cutSize(m.stock, size);
  return [cut.at(-1) ?? sorted[0], cut.length > 1 ? cut[0] : sorted[1], sorted[2]];
}
function callout(rule, all, eye, keep) {
  const out = [], bottom = span(all.filter(p => !isCover(p.m)).length ? all.filter(p => !isCover(p.m)) : all, 2)[0];
  for (const place of choose(find(all, rule.of), {pick: 'each', ...rule.of}, eye.v)) for (const p of place.parts.filter(keep)) {
    const s = p.b.max.map((v, i) => v - p.b.min[i]), side = eye.h === 1 ? '' : faceOf(p, all, eye), sorted = pieceSize(p.m, s);
    const values = {name: p.m.name, stock: p.m.stock, side, length: sorted[0], width: sorted[1], thickness: sorted[2], up: p.b.min[2] - bottom};
    const key = JSON.stringify([rule.text.includes('{side}') ? side : '', p.m.name, p.m.stock, ...(rule.text.match(/\{(length|width|thickness|up)\}/g) ?? []).map(t => Math.round(values[t.slice(1, -1)] * 16)), rule.apart ? p.m.id : '']);
    const twin = out.find(o => o.key === key);
    if (twin) { twin.parts.push(p.m.id); twin.values.count++; if (!twin.values.lengths.some(v => same(v, values.length))) twin.values.lengths.push(values.length); } else out.push({key, rule: rule.id, view: rule.view, text: rule.text, parts: [p.m.id], values: {...values, lengths: [values.length], count: 1}});
  }
  return out;
}
// Fill a callout's words. A blank value takes its separator with it.
export function calloutText(c, show) {
  return c.text.split('|').map(piece => {
    let blank = false;
    const text = piece.replace(/\{(\w+)\}/g, (_, k) => { const v = c.values[k]; if (v === '' || v === undefined) blank = true; return Array.isArray(v) ? list(v.map(show)) : typeof v === 'number' && k !== 'count' ? show(v) : v ?? ''; });
    return blank ? '' : text.trim();
  }).filter(Boolean).join(', ');
}

// ---- from two clicks to a rule ----------------------------------------------
// A click is {part: member id, axis, edge: 'min' | 'max'}. The first suggestion is the one that carries furthest.
export function suggest(assembly, view, one, two) {
  const all = boxes(assembly), eye = VIEWS[view], i = AXES.indexOf(one.axis), side = i === eye.h ? 'below' : 'left', out = [];
  if (one.axis !== two.axis) return [];
  const get = c => all.find(p => p.m.id === c.part), at = c => get(c).b[c.edge][i];
  let [a, b] = at(one) <= at(two) ? [one, two] : [two, one];
  if (at(b) - at(a) < T) return [];
  const p = get(a), q = get(b), base = {view, axis: one.axis, side}, add = (rule) => { if (!out.some(r => JSON.stringify(r) === JSON.stringify(rule))) out.push(rule); };
  const cover = isCover(p.m), roles = x => ({roles: [x.m.role]});
  const count = x => choose(find(all, roles(x)), {pick: 'each'}, i), place = x => { const places = count(x), n = places.findIndex(s => s.parts.includes(x)); return places.length < 2 ? 'each' : n === 0 ? 'first' : n === places.length - 1 ? 'last' : n + 1; };
  if (p === q) {
    const group = cover ? 'cover' : 'frame', [lo, hi] = span(find(all, {group}), i);
    if (same(at(a), lo) && same(at(b), hi) && !cover) add({...base, kind: 'size', of: {group}});
    add({...base, kind: 'size', of: roles(p)});
    if (place(p) !== 'each') add({...base, kind: 'size', of: {...roles(p), pick: place(p)}});
    return out;
  }
  const end = (x, c) => { // an outside edge belongs to the whole frame, whatever piece was clicked
    if (isCover(x.m)) return {group: 'cover', edge: c.edge};
    const [lo, hi] = span(find(all, {group: 'frame'}), i);
    return same(at(c), c.edge === 'min' ? lo : hi) ? {group: 'frame', edge: c.edge} : null;
  };
  const upright = x => x.b.max[2] - x.b.min[2] > x.b.max[0] - x.b.min[0], ea = end(p, a), eb = end(q, b);
  if (ea && eb && ea.group === eb.group && ea.edge !== eb.edge) add({...base, kind: 'size', of: {group: ea.group}});
  else {
    if (a.edge === 'max' && b.edge === 'min' && (p.m.role === q.m.role || (i === 0 && upright(p) && upright(q)))) add({...base, kind: 'gaps', of: {roles: [...new Set([p.m.role, q.m.role])].sort()}});
    const each = (x, c, e) => e ?? {...roles(x), pick: 'each', edge: c.edge}, just = (x, c, e) => e ?? {...roles(x), pick: place(x), edge: c.edge};
    if (ea || eb) add({...base, kind: 'distance', from: each(p, a, ea), to: each(q, b, eb)});
    add({...base, kind: 'distance', from: just(p, a, ea), to: just(q, b, eb)});
  }
  return out;
}

// The callouts a click on one piece can start. Text pieces between bars drop out when they have nothing to say.
export function suggestCallout(assembly, view, part) {
  const m = assembly.members.find(x => x.id === part), base = {kind: 'callout', view, of: {roles: [m.role]}};
  return [{...base, text: isCover(m) ? '{name}|{width} × {length}|on {side}' : m.role === 'block' ? '{count} × {name}|{stock}|{up} up|{side}|cut {lengths}' : '{count} × {name}|{stock}|{length} long|{side}'}, {...base, text: '{name}|{stock}'}];
}

export const suggestSkip = (assembly, view, part) => ({kind: 'skip', what: 'callout', view, of: {roles: [assembly.members.find(m => m.id === part).role]}});

export function withId(rule, set) {
  const word = rule.kind === 'once' ? `${rule.what} once` : rule.kind === 'skip' ? `no ${rule.what} ${rule.of.roles?.join(' ') ?? rule.of.group}` : rule.kind === 'callout' ? `label ${rule.of.roles?.[0] ?? rule.of.group}` : [rule.kind, rule.axis, ...[rule.of, rule.from, rule.to].filter(Boolean).map(o => o.roles?.join(' ') ?? o.group)].join(' ');
  const stem = word.replace(/[^a-z0-9]+/gi, '-').toLowerCase(), used = new Set(set.rules.map(r => r.id));
  let id = stem; for (let n = 2; used.has(id); n++) id = `${stem}-${n}`;
  return {id, ...rule};
}
export const sameRule = (a, b) => { const bare = ({id, side, ...r}) => JSON.stringify(r); return bare(a) === bare(b); };

// ---- a rule in words ---------------------------------------------------------
const EDGE = {x: {min: 'left edge', max: 'right edge'}, y: {min: 'front', max: 'back'}, z: {min: 'bottom', max: 'top'}};
const SIZE = {x: 'Width', y: 'Depth', z: 'Height'};
const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
export function ruleWords(rule, assembly) {
  const all = assembly ? boxes(assembly) : [], who = (of, many) => {
    if (of.group) return {frame: 'the whole frame', cover: 'the sheet', all: 'the whole panel'}[of.group];
    const names = namesOf(of, all).map(lower), pick = of.pick ?? 'each';
    if (many) return list(names.map(plural));
    const from = rule.axis === 'z' ? ' from the bottom' : rule.axis === 'x' ? ' from the left' : '';
    return pick === 'each' ? `every ${list(names)}` : pick === 'whole' ? `all ${list(names.map(plural))} together` : pick === 'last' ? `the last ${list(names)}${from}` : `the ${pick === 'first' ? 'first' : NTH[pick] ?? `number ${pick}`} ${list(names)}${from}`;
  };
  if (rule.kind === 'once') return rule.what === 'callout' ? 'Label each piece in one place only' : 'Give each size in one view only';
  if (rule.kind === 'skip') return `Do not ${rule.what === 'callout' ? 'label' : 'dimension'} ${rule.of.group ? who(rule.of) : who(rule.of, true)}`;
  if (rule.kind === 'callout') return `Label ${rule.of.group ? who(rule.of) : who({...rule.of, pick: 'each'})}`;
  if (rule.kind === 'size') return `${SIZE[rule.axis]} of ${who(rule.of)}`;
  if (rule.kind === 'gaps') return `Clear space between ${who(rule.of, true)}`;
  const e = EDGE[rule.axis];
  return `${e[rule.from.edge][0].toUpperCase()}${e[rule.from.edge].slice(1)} of ${who(rule.from)} to ${e[rule.to.edge]} of ${who(rule.to)}`;
}

// The rules as a section of a wiki page: the file, then every rule in words.
export function rulesWikitext(set, by, file, assembly) {
  const view = r => r.view ? {front: 'front', side: 'side', rear: 'back'}[r.view] : 'every view', row = r => `* ${literal(ruleWords(r, assembly))} (${view(r)})${r.kind === 'callout' ? `: ${literal(r.text)}` : ''}`;
  const part = (title, rules) => rules.length ? ['', `'''${title}'''`, ...rules.map(row)] : [];
  return [`== ${literal(`${set.name} fabrication drawing rules`)} ==`, `'''File''' [[Media:${file}]], format ${set.schema}. '''From''' ${literal(by)}. Open the file with "Open rules" at [https://opensourceecology.github.io/iconic-tutor/markup.html Mark up a drawing] to draw every wall panel with these rules.`,
    ...part('Dimensions', set.rules.filter(r => !isLimit(r) && r.kind !== 'callout')), ...part('Labels', set.rules.filter(r => r.kind === 'callout')), ...part('Leave out', set.rules.filter(isLimit)), '', '~~~~'].join('\n');
}

// ---- checking a file ----------------------------------------------------------
export function rulesProblems(set) {
  const out = [], bad = (r, why) => out.push(`Rule ${r?.id ?? '?'}: ${why}`), ids = new Set();
  if (!set || set.schema !== SCHEMA) return [`This is not a drawing rules file (${SCHEMA}).`];
  if (typeof set.name !== 'string' || !set.name) out.push('The rules need a name.');
  if (!Array.isArray(set.rules) || set.rules.length > 300) return [...out, 'The file needs a list of at most 300 rules.'];
  const selector = (r, of, edge) => {
    if (!of || typeof of !== 'object') return bad(r, 'does not say which pieces.');
    const roles = Array.isArray(of.roles) && of.roles.length && of.roles.every(x => typeof x === 'string' && /^[\w-]{1,60}$/.test(x));
    if (!!of.group === !!of.roles || (of.roles && !roles) || (of.group && !['frame', 'cover', 'all'].includes(of.group))) bad(r, 'needs roles, or one of the groups frame, cover, all.');
    if (of.pick !== undefined && !['each', 'whole', 'first', 'last'].includes(of.pick) && !(Number.isInteger(of.pick) && of.pick > 0)) bad(r, 'pick must be each, whole, first, last or a counting number.');
    if (edge && !['min', 'max'].includes(of.edge)) bad(r, 'edge must be min or max.');
  };
  for (const r of set.rules) {
    if (!r || typeof r.id !== 'string' || !/^[\w-]{1,120}$/.test(r.id) || ids.has(r.id)) { bad(r, 'needs its own id of letters, numbers and dashes.'); continue; }
    ids.add(r.id);
    if (isLimit(r)) {
      if (!LIMITS.includes(r.what)) bad(r, 'what must be callout or dimension.');
      if (r.kind === 'skip') selector(r, r.of);
      if (r.kind === 'skip' && r.view !== undefined && !Object.hasOwn(VIEWS, r.view)) bad(r, 'view must be front, side or rear, or left out for all three.');
      continue;
    }
    const eye = Object.hasOwn(VIEWS, r.view) ? VIEWS[r.view] : null;
    if (!eye) { bad(r, 'view must be front, side or rear.'); continue; }
    if (r.kind === 'callout') { selector(r, r.of); if (typeof r.text !== 'string' || !r.text.trim() || r.text.length > 300) bad(r, 'needs words.'); if (/\d+(\.\d+)?\s*(″|"|in\b)/.test(r.text)) bad(r, 'holds a size. Use {length}, {lengths}, {width}, {thickness} or {up} so it follows the piece.'); continue; }
    const i = AXES.indexOf(r.axis);
    if (i !== eye.h && i !== eye.v) bad(r, 'measures along an axis this view does not show.');
    else if (!(i === eye.h ? ['above', 'below', 'inside'] : ['left', 'right', 'inside']).includes(r.side)) bad(r, 'is on a side that does not suit its axis.');
    if (r.kind === 'distance') { selector(r, r.from, true); selector(r, r.to, true); }
    else if (r.kind === 'size' || r.kind === 'gaps') selector(r, r.of);
    else bad(r, 'kind must be size, gaps, distance, callout, skip or once.');
  }
  return out;
}
