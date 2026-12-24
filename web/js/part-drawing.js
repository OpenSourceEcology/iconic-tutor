// Drawing files (ose.drawing/1): what a drawing tells a shop, and what the shop would still have to guess.
//
// On each axis the stations are nodes and each linear dimension is an edge with a value. A station is known
// when a chain of dimensions ties it to the datum. An edge that closes a loop is redundant, and a conflict
// when its value disagrees with the chain. A cut angle is an edge too: it ties the short point to the end.
// The format is described in docs/part-format.md.
import {AXES, VIEW_FOR, resolvePart, stations, extent, shortPoint} from './part-model.js';
import {VIEWS, viewGeometry} from './part-views.js';
import {layoutSheet, showLength, showAngle} from './part-sheet.js';
export {VIEWS, viewGeometry};

const SAME = 1e-6, key = axis => axis.toLowerCase(), at = axis => AXES.indexOf(axis);
const RAD = Math.PI / 180, NAMES = ['front', 'side', 'top'];
// How far apart two numbers may be before they count as different. It leaves room for values
// that were rounded for the page, and is far tighter than any saw or drill.
export const TOLERANCE = {in: .005, mm: .05, angle: .01};
const slack = part => part.units === 'mm' ? TOLERANCE.mm : TOLERANCE.in;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const listOf = value => Array.isArray(value) ? value.filter(isObject) : [];

// ---- what a part needs, by structure alone: ids and directions, no numbers ----
const cutsOf = part => part.cuts || [];
const third = plane => AXES.find(axis => !plane.includes(axis));
const facing = cut => cut.type === 'hole' ? VIEW_FOR[cut.through] : VIEW_FOR[AXES.find(axis => axis !== cut.along && axis !== cut.across)];

// Every position a feature needs. The ids are the station ids of part-model.js before stations that line up are merged.
function placesOf(part) {
  const out = [], add = (axis, id, feature, kind, value) => out.push({axis, id: `${axis}:${id}`, feature, kind, value});
  for (const axis of AXES) {
    add(axis, 'blank.min', part.base, 'face', () => 0);
    add(axis, 'blank.max', part.base, 'overall', () => extent(part)[at(axis)]);
  }
  if (part.base.type === 'profile') part.base.points.forEach((_, n) => [...part.base.plane].forEach((axis, i) => add(axis, `corner_${n + 1}`, part.base, `corner ${n + 1}`, () => part.base.points[n][i])));
  for (const cut of cutsOf(part)) {
    if (cut.type === 'hole') { for (const axis of AXES) if (axis !== cut.through) add(axis, cut.id, cut, 'center', () => cut.at[key(axis)]); }
    else if (cut.type === 'notch') for (const axis of AXES) for (const end of ['min', 'max']) add(axis, `${cut.id}.${end}`, cut, end, () => cut[end][at(axis)]);
    else if (cut.type === 'angle_cut') add(cut.along, `${cut.id}.short`, cut, 'short', () => shortPoint(part, cut));
  }
  return out;
}
function sizesOf(part) {
  return cutsOf(part).flatMap(cut => cut.type === 'hole'
    ? [{id: `${cut.id}.diameter`, kind: 'diameter', cut}, ...(cut.depth != null ? [{id: `${cut.id}.depth`, kind: 'depth', cut}] : [])]
    : cut.type === 'angle_cut' ? [{id: `${cut.id}.angle`, kind: 'angle', cut}] : []);
}
const sizeValue = size => size.kind === 'diameter' ? size.cut.diameter : size.kind === 'depth' ? size.cut.depth : size.cut.angle;

// The order of the positions along each axis, with the ones that line up in one group: what the views
// show without any numbers. The first id of a group is its station id.
function linesOf(part) {
  const out = {X: [], Y: [], Z: []};
  for (const place of placesOf(part)) {
    const value = place.value(), group = out[place.axis].find(g => Math.abs(g.value - value) < SAME);
    if (group) group.ids.push(place.id); else out[place.axis].push({value, ids: [place.id]});
  }
  return Object.fromEntries(AXES.map(axis => [axis, out[axis].sort((a, b) => a.value - b.value).map(g => g.ids)]));
}
function fits(lines, part) { // is this a complete set of lines for this part?
  if (!isObject(lines) || !AXES.every(axis => Array.isArray(lines[axis]) && lines[axis].every(Array.isArray))) return false;
  const given = AXES.flatMap(axis => lines[axis].flat()), needed = placesOf(part);
  const seen = new Set(given);
  return seen.size === given.length && given.length === needed.length && needed.every(p => seen.has(p.id)) && AXES.every(axis => lines[axis].flat().every(id => String(id).startsWith(`${axis}:`)));
}

// ---- plain words ----
const lower = name => /^\S?[A-Z]/.test(name.slice(1)) ? name : name.slice(0, 1).toLowerCase() + name.slice(1);
function called(item, fallback = 'part') {
  const name = (typeof item?.name === 'string' && item.name.trim() || fallback).slice(0, 80).replace(/^the\s+/i, '');
  const [first, ...rest] = name.split(', ');
  return rest.length === 1 ? `${lower(rest[0])} ${lower(first)}` : lower(name); // “Motor hole, lower left” reads as “lower left motor hole”
}
const SIDES = {X: ['left', 'right'], Y: ['front', 'back'], Z: ['bottom', 'top']};
const FACE = {X: ['the left face', 'the right face'], Y: ['the front face', 'the back face'], Z: ['the bottom', 'the top']};
const OVERALL = {X: 'width', Y: 'depth', Z: 'height'};
const ACROSS = {X: 'from left to right', Y: 'from front to back', Z: 'from bottom to top'};
const FROM = {X: 'distance from the left face', Y: 'distance from the front face', Z: 'height from the bottom'};
const words = (items, link = 'and') => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${link} ${items.at(-1)}`;
const some = items => items.length > 4 ? [...items.slice(0, 3), `${items.length - 3} more`] : items;
function placeName(place) {
  const name = called(place.feature, 'cut');
  if (place.kind === 'face' || place.kind === 'overall') return FACE[place.axis][place.kind === 'face' ? 0 : 1];
  if (place.kind === 'center') return `the ${name}`;
  if (place.kind === 'short') return `the short point of the ${name}`;
  if (place.kind === 'min' || place.kind === 'max') return `the ${SIDES[place.axis][place.kind === 'min' ? 0 : 1]} edge of the ${name}`;
  return `${place.kind} of the ${name}`;
}
const viewsFor = axis => NAMES.filter(view => VIEWS[view].h === axis || VIEWS[view].v === axis);
const shown = drawing => Array.isArray(drawing?.views) ? NAMES.filter(view => drawing.views.includes(view)) : NAMES;
function inViews(views, drawing) {
  const ready = views.filter(view => shown(drawing).includes(view));
  return ready.length ? `in the ${words(ready, 'or')} view` : `in the ${views[0]} view. Add that view to the sheet first`;
}
const measure = (part, value, kind) => kind === 'angle' ? showAngle(value) : showLength(value, part.units) + (part.units === 'mm' ? ' mm' : '');

// The view that shows a position best: where its hole is round, its notch is open or its slope is true.
function bestView(part, axis, places) {
  const views = viewsFor(axis);
  for (const {feature, kind} of places) {
    if (kind === 'face' || kind === 'overall') continue;
    let view = views[0];
    if (kind.startsWith('corner')) view = VIEW_FOR[third(part.base.plane)];
    else if (feature.type !== 'notch') view = facing(feature);
    else {
      const size = extent(part), open = AXES.find(a => feature.min[at(a)] <= SAME && feature.max[at(a)] >= size[at(a)] - SAME && views.includes(VIEW_FOR[a]));
      if (open) view = VIEW_FOR[open];
    }
    return views.includes(view) ? view : views[0];
  }
  return views[0];
}

// ---- reading the drawing as a network of known distances ----
function network(part, drawing, lines) {
  const places = placesOf(part), sizes = new Map(sizesOf(part).map(s => [s.id, s])), views = shown(drawing);
  const group = new Map(), byId = new Map(places.map(p => [p.id, p]));
  for (const axis of AXES) lines[axis].forEach((ids, i) => ids.forEach(id => group.set(id, {axis, i})));
  const links = {X: [], Y: [], Z: []}, given = new Map(), extras = [], lost = [], wrong = [], blank = [], used = [];
  const idx = id => group.get(id).i;
  const reach = (axis, from) => { // every group tied to this one, with the links that lead there
    const paths = new Map([[from, []]]), queue = [from];
    for (const here of queue) for (const link of links[axis]) {
      const next = link.a === here ? link.b : link.b === here ? link.a : null;
      if (next !== null && !paths.has(next)) { paths.set(next, [...paths.get(here), {link, sign: link.a === here ? 1 : -1}]); queue.push(next); }
    }
    return paths;
  };
  const busy = new Set();
  const lengthOf = link => {
    if (!link.cut) return link.value;
    if (busy.has(link) || !(link.value < 90)) return null;
    busy.add(link);
    const width = position(`${link.cut.across}:blank.max`);
    busy.delete(link);
    return width === null ? null : width * Math.tan(link.value * RAD) * (link.cut.end === 'min' ? 1 : -1);
  };
  const total = path => { let sum = 0; for (const {link, sign} of path) { const length = lengthOf(link); if (length === null) return null; sum += length * sign; } return sum; };
  const position = id => { const {axis, i} = group.get(id), path = reach(axis, idx(`${axis}:blank.min`)).get(i); return path ? total(path) : null; };

  const order = listOf(drawing?.dimensions).map((d, n) => ({d, n, keep: d.reason === 'keep'})).sort((a, b) => a.keep - b.keep || a.n - b.n);
  for (const {d, keep} of order) {
    const statement = {d, keep, repeats: []};
    const number = typeof d.value === 'number' && Number.isFinite(d.value) ? d.value : null;
    if (d.kind === 'linear') {
      const a = group.get(d.from), b = group.get(d.to);
      if (!a || !b || a.axis !== b.axis || (d.axis !== undefined && d.axis !== a.axis) || a.i === b.i) { lost.push(statement); continue; }
      Object.assign(statement, {axis: a.axis, a: a.i, b: b.i});
      if (!views.includes(d.view) || !viewsFor(a.axis).includes(d.view)) { wrong.push(statement); continue; }
      if (!(number > 0)) { blank.push(statement); continue; }
      const path = reach(a.axis, a.i).get(b.i), value = b.i > a.i ? number : -number;
      if (path) statement.repeats.push({path, value}); else links[a.axis].push({d, a: a.i, b: b.i, value});
    } else if (d.kind === 'size') {
      const main = sizes.get(d.size);
      if (!main) { lost.push(statement); continue; }
      statement.covers = [...new Set([d.size, ...(Array.isArray(d.covers) ? d.covers : [])])].map(id => sizes.get(id)).filter(s => s?.kind === main.kind);
      if (!views.includes(d.view)) { wrong.push(statement); continue; }
      const hidden = statement.covers.filter(s => s.kind !== 'depth' && facing(s.cut) !== d.view);
      if (hidden.length) wrong.push({...statement, hidden});
      if (!(number > 0) && !(number === 0 && main.kind === 'angle')) { blank.push(statement); continue; }
      const mine = new Set();
      for (const size of statement.covers) {
        const before = given.get(size.id);
        if (size.kind === 'angle') {
          const {cut} = size, axis = cut.along, end = idx(`${axis}:blank.${cut.end}`), short = idx(`${axis}:${cut.id}.short`), path = reach(axis, end).get(short);
          if (before || (path && !mine.has(`${axis}${short}`))) statement.repeats.push({size, before, path, value: number});
          else if (!path) { links[axis].push({d, a: end, b: short, value: number, cut}); mine.add(`${axis}${short}`); }
        } else if (before) statement.repeats.push({size, before, value: number});
        if (!before) given.set(size.id, {d, value: number});
      }
    } else { lost.push(statement); continue; }
    used.push(statement);
    if (statement.repeats.length) extras.push(statement);
  }
  // Positions with no chain to the datum, one entry for each separate piece of the chain.
  const loose = () => AXES.flatMap(axis => {
    const tied = reach(axis, idx(`${axis}:blank.min`)), seen = new Set(tied.keys()), out = [];
    lines[axis].forEach((_, i) => {
      if (seen.has(i)) return;
      const piece = [...reach(axis, i).keys()].sort((x, y) => x - y);
      piece.forEach(j => seen.add(j));
      out.push({axis, groups: piece});
    });
    return out;
  });
  const placesAt = (axis, i) => lines[axis][i].map(id => byId.get(id));
  return {lines, sizes, given, extras, lost, wrong, blank, used, position, total, loose, placesAt, angleOf: cut => {
    const said = given.get(`${cut.id}.angle`);
    if (said) return said.value;
    const short = position(`${cut.along}:${cut.id}.short`), end = position(`${cut.along}:blank.${cut.end}`), width = position(`${cut.across}:blank.max`);
    return short === null || end === null || width === null ? null : Math.atan2(cut.end === 'min' ? short - end : end - short, width) / RAD;
  }};
}

// ---- what is missing ----
function locate(part, drawing, net, axis, i) {
  const places = net.placesAt(axis, i), overall = places.some(p => p.kind === 'overall'), station = net.lines[axis][i][0];
  const features = [...new Set(places.map(p => p.feature.id))], view = bestView(part, axis, places), where = inViews(viewsFor(axis), drawing);
  const row = {station, view, features};
  if (overall) return {...row, message: `The shop can’t tell how big the ${called(part.base)} is ${ACROSS[axis]}. Add its overall ${OVERALL[axis]} ${where}.`};
  const cuts = places.filter(p => p.kind === 'short');
  if (cuts.length === places.length) return {...row, size: `${cuts[0].feature.id}.angle`, message: `The shop can’t tell what angle to saw ${words(some(cuts.map(p => `the ${called(p.feature, 'cut')}`)))}. Add the angle or the distance to the short point ${inViews([view], drawing)}.`};
  const items = [...new Set(places.filter(p => p.kind !== 'face').map(placeName))], across = axis === 'Z' && places.some(p => p.kind === 'center') ? `up the ${called(part.base)}` : ACROSS[axis];
  const shared = items.length > 1 ? ' They line up, so one dimension places them all.' : '';
  return {...row, message: `The shop can’t locate ${words(some(items))} ${across}. Add ${items.length > 1 ? 'their' : 'its'} ${FROM[axis]} ${where}.${shared}`};
}
function unsized(part, drawing, size) {
  const view = facing(size.cut), name = called(size.cut, 'hole');
  return {size: size.id, view, features: [size.cut.id], message: size.kind === 'depth'
    ? `The shop can’t tell how deep to drill the ${name}. Add its depth ${inViews([view], drawing)}.`
    : `The shop can’t tell what size to drill the ${name}. Add its diameter ${inViews([view], drawing)}.`};
}
function missingFrom(part, drawing, net) {
  const out = [];
  const blankFor = (axis, groups) => net.blank.find(s => s.axis === axis && (groups.includes(s.a) || groups.includes(s.b)));
  const report = (axis, groups) => {
    const isShort = i => net.placesAt(axis, i).every(p => p.kind === 'short'), whole = groups.find(i => net.placesAt(axis, i).some(p => p.kind === 'overall'));
    const row = locate(part, drawing, net, axis, whole ?? groups.find(i => !isShort(i)) ?? groups[0]);
    const empty = blankFor(axis, groups) || (row.size && net.blank.find(s => s.covers?.some(c => c.id === row.size)));
    out.push(empty ? {...row, dimension: empty.d.id, message: `The dimension for ${whole === undefined ? words(some([...new Set(net.placesAt(axis, groups[0]).filter(p => p.kind !== 'face').map(placeName))])) : `the overall ${OVERALL[axis]}`} needs a number above zero. Type the measurement.`} : row);
  };
  for (const {axis, groups} of net.loose()) report(axis, groups);
  for (const size of net.sizes.values()) {
    if (size.kind === 'angle' || net.given.has(size.id)) continue;
    const row = unsized(part, drawing, size), empty = net.blank.find(s => s.covers?.includes(size));
    out.push(empty ? {...row, dimension: empty.d.id, message: `The ${size.kind} of the ${called(size.cut, 'hole')} needs a number above zero. Type the measurement.`} : row);
  }
  // Tied together, yet still without a number, such as two slopes that each need the other's length.
  if (!out.length) for (const axis of AXES) net.lines[axis].forEach((ids, i) => {
    if (net.placesAt(axis, i).some(p => p.kind !== 'short') && net.position(ids[0]) === null) report(axis, [i]);
  });
  return out;
}

// ---- checking ----
export function checkDrawing(resolved, drawing) {
  const lines = linesOf(resolved), net = network(resolved, drawing, lines), near = slack(resolved), show = (v, kind) => measure(resolved, Math.abs(v), kind);
  const missing = missingFrom(resolved, drawing, net), redundant = [], conflicts = [], wrong_view = [];
  const spanName = ({axis, a, b}) => {
    const ends = [Math.min(a, b), Math.max(a, b)].map(i => net.placesAt(axis, i)), pick = places => placeName(places.find(p => p.kind === 'face' || p.kind === 'overall') || places[0]);
    return ends[0].some(p => p.kind === 'face') && ends[1].some(p => p.kind === 'overall') ? `the overall ${OVERALL[axis]}` : `the distance from ${pick(ends[0])} to ${pick(ends[1])}`;
  };
  const chain = path => path.map(({link}) => link.d).filter((d, i, all) => all.indexOf(d) === i);
  const say = d => show(d.value, d.kind === 'size' && net.sizes.get(d.size)?.kind === 'angle' ? 'angle' : '');
  for (const s of net.extras) {
    const clash = [], again = [];
    for (const r of s.repeats) {
      let agrees = true, others = r.path ? chain(r.path) : [r.before.d], name, instead;
      if (!r.size) {
        const sum = net.total(r.path);
        agrees = sum === null || Math.abs(sum - r.value) <= near;
        name = spanName(s); instead = others.length > 1 ? `the other dimensions add up to ${sum === null ? 'something else' : show(sum)}` : others[0].kind === 'size' && sum !== null ? `the ${say(others[0])} angle makes it ${show(sum)}` : `another dimension says ${say(others[0])}`;
      } else {
        const {cut, kind} = r.size;
        name = `the ${kind} of the ${called(cut, 'cut')}`;
        if (r.before) { others = [r.before.d]; agrees = Math.abs(r.before.value - r.value) <= (kind === 'angle' ? TOLERANCE.angle : near); instead = `another note says ${show(r.before.value, kind)}`; }
        else {
          const back = net.total(r.path), width = net.position(`${cut.across}:blank.max`);
          if (back !== null && width) {
            const angle = Math.atan2(cut.end === 'min' ? back : -back, width) / RAD;
            agrees = Math.abs(angle - r.value) <= TOLERANCE.angle || (r.value < 90 && Math.abs(width * Math.tan(r.value * RAD) - Math.abs(back)) <= near);
            instead = `the short point is placed for ${showAngle(angle)}`;
          }
        }
      }
      (agrees ? again : clash).push({name, instead, others});
    }
    for (const c of clash) conflicts.push({dimensions: [...new Set([s.d.id, ...c.others.map(d => d.id)])], message: `Two answers for ${c.name}: this dimension says ${say(s.d)}, but ${c.instead}. Check the part and correct the wrong one.`});
    if (!clash.length && !s.keep) {
      const by = [...new Set(again.flatMap(r => r.others))], names = words(some([...new Set(again.map(r => r.name))]));
      const partly = s.covers && again.length < s.covers.length;
      redundant.push({dimension: s.d.id, message: partly
        ? `This note repeats ${names}, which the drawing already gives. Take ${again.length > 1 ? 'them' : 'it'} off this note, or keep it on purpose.`
        : `The drawing already gives ${names}${by.length ? ` through the ${words(some([...new Set(by.map(say))]))} dimension${by.length > 1 ? 's' : ''}` : ''}. Remove this ${say(s.d)} dimension, or keep it on purpose.`});
    }
  }
  for (const s of net.lost) redundant.push({dimension: s.d.id, message: s.d.kind === 'linear' && s.d.from === s.d.to && lines.X.concat(lines.Y, lines.Z).flat().includes(s.d.from)
    ? 'This dimension starts and ends on the same line, so it measures nothing. Remove it.' : 'This dimension points to lines or features that this part does not have. Remove it and place it again.'});
  // One note for several holes is only right when the holes are equal.
  for (const s of net.used) {
    if (!s.covers) continue;
    const main = net.sizes.get(s.d.size), limit = main.kind === 'angle' ? TOLERANCE.angle : near, odd = s.covers.filter(c => Math.abs(sizeValue(c) - sizeValue(main)) > limit);
    if (odd.length) conflicts.push({dimensions: [s.d.id], message: `One note can only cover equal ${main.kind}s. The ${words(some(odd.map(c => called(c.cut, 'cut'))))} ${odd.length > 1 ? 'are not the same size as' : 'is not the same size as'} the ${called(main.cut, 'cut')}. Give ${odd.length > 1 ? 'them their' : 'it its'} own note.`});
  }
  for (const s of net.wrong) {
    const {view} = s.d, seen = Object.hasOwn(VIEWS, view), name = seen ? `The ${view} view` : 'This view';
    let message;
    if (seen && !shown(drawing).includes(view)) message = `The ${view} view is not on this sheet. Add the view, or move this dimension to one that is.`;
    else if (!s.covers) message = `${name} can’t show ${spanName(s)}. Move this dimension to the ${words(viewsFor(s.axis), 'or')} view.`;
    else {
      const [first] = s.hidden || s.covers, right = facing(first.cut), all = words(some((s.hidden || s.covers).map(c => called(c.cut, 'cut'))));
      message = first.kind === 'angle' ? `${name} does not show the true slope of the ${all}. Move this angle to the ${right} view.` : `${name} shows the ${all} edge-on, not as a circle. Move this ${first.kind} to the ${right} view.`;
    }
    wrong_view.push({dimension: s.d.id, message});
  }
  return {complete: !missing.length && !conflicts.length && !wrong_view.length, missing, redundant, conflicts, wrong_view};
}

// ---- rebuilding from the drawing alone ----
function rebuildWith(resolved, drawing, lines) {
  const net = network(resolved, drawing, lines), unknown = [], add = ({station, size, message}) => unknown.push(station && !size ? {station, message} : {size, message});
  for (const axis of AXES) lines[axis].forEach((ids, i) => {
    if (net.position(ids[0]) !== null) return;
    if (net.placesAt(axis, i).every(p => p.kind === 'short')) return; // reported as an angle below
    add(locate(resolved, drawing, net, axis, i));
  });
  const angles = new Map();
  for (const size of net.sizes.values()) {
    if (size.kind !== 'angle') { if (!net.given.has(size.id)) add(unsized(resolved, drawing, size)); continue; }
    const angle = net.angleOf(size.cut);
    if (angle !== null) { angles.set(size.cut.id, angle); continue; }
    const {along, id} = size.cut, i = lines[along].findIndex(ids => ids.includes(`${along}:${id}.short`));
    add({size: size.id, message: net.placesAt(along, i).every(p => p.kind === 'short') ? locate(resolved, drawing, net, along, i).message : `The shop can’t tell what angle to saw the ${called(size.cut, 'cut')}. Add its angle ${inViews([facing(size.cut)], drawing)}.`});
  }
  if (unknown.length) return {part: null, unknown, net};
  const place = id => net.position(id), size = AXES.map(axis => place(`${axis}:blank.max`)), {base} = resolved;
  const text = (item, names) => Object.fromEntries(names.filter(n => item[n] !== undefined).map(n => [n, item[n]]));
  const cuts = cutsOf(resolved).map(cut => {
    const said = kind => net.given.get(`${cut.id}.${kind}`).value;
    if (cut.type === 'hole') return {...text(cut, ['id', 'name', 'type', 'through', 'from']), at: Object.fromEntries(AXES.filter(a => a !== cut.through).map(a => [key(a), place(`${a}:${cut.id}`)])), diameter: said('diameter'), ...(cut.depth != null ? {depth: said('depth')} : {})};
    if (cut.type === 'notch') return {...text(cut, ['id', 'name', 'type']), min: AXES.map(a => place(`${a}:${cut.id}.min`)), max: AXES.map(a => place(`${a}:${cut.id}.max`))};
    return {...text(cut, ['id', 'name', 'type', 'along', 'end', 'across', 'long_side']), angle: angles.get(cut.id)};
  });
  const rebuilt = base.type === 'profile'
    ? {...text(base, ['id', 'name', 'type', 'plane']), points: base.points.map((_, n) => [...base.plane].map(a => place(`${a}:corner_${n + 1}`))), length: size[at(third(base.plane))]}
    : {...text(base, ['id', 'name', 'type']), size};
  return {part: {...text(resolved, ['schema', 'id', 'name', 'units', 'material', 'use', 'source']), parameters: {}, base: rebuilt, cuts}, unknown, net};
}
export function rebuildFromDrawing(resolved, drawing) {
  // The drawing remembers which lines its views showed. If the part was changed and the drawing was then
  // corrected against the new views, those remembered lines no longer fit it, so the current ones are read.
  if (fits(drawing?.lines, resolved)) {
    const {part, unknown, net} = rebuildWith(resolved, drawing, drawing.lines), heads = new Set(AXES.flatMap(axis => drawing.lines[axis].map(ids => ids[0])));
    if (part && net.used.every(({d}) => d.kind !== 'linear' || (heads.has(d.from) && heads.has(d.to)))) return {part, unknown};
  }
  const {part, unknown} = rebuildWith(resolved, drawing, linesOf(resolved));
  return {part, unknown};
}

// ---- comparing ----
export function compareParts(original, rebuilt) {
  const differences = [], near = slack(original);
  if (!isObject(rebuilt)) return {match: false, differences};
  const note = (feature, what, expected, actual, limit = near) => {
    const difference = typeof expected === 'number' && typeof actual === 'number' ? actual - expected : null;
    if (difference === null ? expected === actual : Math.abs(difference) <= limit) return;
    differences.push({feature: feature.id, name: feature.name, what, expected, actual, difference});
  };
  const {base} = original, other = rebuilt.base;
  if (base.type !== other.type || base.plane !== other.plane || base.points?.length !== other.points?.length) note(base, 'shape', base.type, other.type === base.type ? 'a different outline' : other.type);
  else if (base.type === 'profile') {
    note(base, `overall ${OVERALL[third(base.plane)]}`, base.length, other.length);
    base.points.forEach((point, n) => [...base.plane].forEach((axis, i) => note(base, `corner ${n + 1}, ${FROM[axis]}`, point[i], other.points[n][i])));
  } else AXES.forEach((axis, i) => note(base, `overall ${OVERALL[axis]}`, base.size[i], other.size[i]));
  const size = extent(original), left = new Map(cutsOf(rebuilt).map(cut => [cut.id, cut]));
  for (const cut of cutsOf(original)) {
    const twin = left.get(cut.id);
    left.delete(cut.id);
    if (!twin || twin.type !== cut.type) { note(cut, 'feature', 'present', twin ? 'a different cut' : 'missing'); continue; }
    if (cut.type === 'hole') {
      note(cut, 'direction', cut.through, twin.through);
      if (cut.through !== twin.through) continue;
      for (const axis of AXES) if (axis !== cut.through) note(cut, FROM[axis], cut.at[key(axis)], twin.at[key(axis)]);
      note(cut, 'diameter', cut.diameter, twin.diameter);
      note(cut, 'depth', cut.depth ?? 'all the way through', twin.depth ?? 'all the way through');
      if (cut.depth != null && twin.depth != null) note(cut, 'drilled from', cut.from === 'max' ? 'max' : 'min', twin.from === 'max' ? 'max' : 'min');
    } else if (cut.type === 'notch') {
      for (const end of ['min', 'max']) AXES.forEach((axis, i) => note(cut, `${SIDES[axis][end === 'min' ? 0 : 1]} edge, ${FROM[axis]}`, cut[end][i], twin[end][i]));
    } else {
      for (const field of ['along', 'end', 'across', 'long_side']) note(cut, field.replace('_', ' '), cut[field], twin[field]);
      const width = size[at(cut.across)], shift = twin.angle < 90 ? Math.abs(width * (Math.tan(twin.angle * RAD) - Math.tan(cut.angle * RAD))) : Infinity;
      if (shift > near) note(cut, 'angle', cut.angle, twin.angle, TOLERANCE.angle);
    }
  }
  for (const cut of left.values()) note(cut, 'feature', 'not on the part', 'added');
  return {match: !differences.length, differences};
}

// The printable sheet as SVG text. options.title replaces fields of the drawing's own title block.
export const sheetSVG = (resolved, drawing, options) => layoutSheet(resolved, drawing, linesOf(resolved), options).svg;

// ---- new and worked drawings ----
export function newDrawing(part) {
  const lines = part.base ? linesOf(resolvePart(part)) : undefined;
  return {schema: 'ose.drawing/1', part_id: part.id, units: part.units, title: {name: part.name, drawn_by: '', date: '', revision: 'A'}, views: [...NAMES], lines, dimensions: [], notes: []};
}

export function suggestDrawing(resolved) {
  const drawing = newDrawing(resolved), {lines} = drawing, places = new Map(placesOf(resolved).map(p => [p.id, p])), where = stations(resolved);
  const tidy = value => Math.round(value * 1e6) / 1e6, rows = [], known = new Set();
  const group = id => { const axis = id[0]; return `${axis}${lines[axis].findIndex(ids => ids.includes(id))}`; };
  // Overall sizes go in the view that also places the most features on that axis.
  const views = Object.fromEntries(AXES.map(axis => {
    const count = {}, order = {X: ['front', 'top'], Y: ['side', 'top'], Z: ['front', 'side']}[axis];
    for (const ids of lines[axis]) { const list = ids.map(id => places.get(id)); if (list.every(p => p.kind !== 'face' && p.kind !== 'overall' && p.kind !== 'short')) { const view = bestView(resolved, axis, list); count[view] = (count[view] || 0) + 1; } }
    return [axis, order.reduce((best, view) => (count[view] || 0) > (count[best] || 0) ? view : best)];
  }));
  for (const axis of AXES) {
    const overall = lines[axis].find(ids => ids.includes(`${axis}:blank.max`));
    known.add(group(`${axis}:blank.min`)).add(group(overall[0]));
    rows.push({view: views[axis], kind: 'linear', axis, from: `${axis}:blank.min`, to: overall[0], value: tidy(extent(resolved)[at(axis)])});
  }
  const notes = new Map();
  for (const size of sizesOf(resolved)) {
    const view = facing(size.cut), value = tidy(sizeValue(size)), id = `${size.kind} ${view} ${value}`;
    if (size.kind === 'angle' && known.has(group(`${size.cut.along}:${size.cut.id}.short`))) continue; // already placed by another dimension
    if (!notes.has(id)) notes.set(id, {view, kind: 'size', size: size.id, value, covers: []});
    notes.get(id).covers.push(size.id);
  }
  for (const [id, note] of notes) { // two different slopes can meet at one short point; the first one places it
    const cuts = note.covers.map(size => cutsOf(resolved).find(cut => size === `${cut.id}.angle`));
    if (cuts[0]) {
      const spots = cuts.map(cut => group(`${cut.along}:${cut.id}.short`));
      note.covers = note.covers.filter((_, i) => !known.has(spots[i]));
      spots.forEach(spot => known.add(spot));
      if (!note.covers.length) { notes.delete(id); continue; }
      note.size = note.covers[0];
    }
    rows.push(note);
  }
  for (const axis of AXES) lines[axis].forEach((ids, i) => {
    if (known.has(`${axis}${i}`)) return;
    const {value} = where[axis].find(s => s.id === ids[0]);
    rows.push({view: bestView(resolved, axis, ids.map(id => places.get(id))), kind: 'linear', axis, from: `${axis}:blank.min`, to: ids[0], value: tidy(Math.abs(value))});
  });
  for (const view of NAMES) for (const axis of AXES) rows.filter(d => d.view === view && d.axis === axis).sort((a, b) => a.value - b.value).forEach((d, i) => { d.place = i + 1; });
  drawing.dimensions = rows.map((d, i) => ({id: `d${i + 1}`, ...d}));
  return drawing;
}
