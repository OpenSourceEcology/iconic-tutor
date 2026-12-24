import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvePart, stations, sizes, extent} from '../web/js/part-model.js';
import {VIEWS, TOLERANCE, viewGeometry, newDrawing, checkDrawing, rebuildFromDrawing, compareParts, suggestDrawing, sheetSVG} from '../web/js/part-drawing.js';
import {layoutSheet, showLength} from '../web/js/part-sheet.js';
const load = name => resolvePart(JSON.parse(readFileSync(new URL(`../web/data/bench/${name}.json`, import.meta.url))));
const near = (a, b) => Math.abs(a - b) < 1e-6;
const copy = structuredClone;

const stud = load('side-stud'), brace = load('angled-brace'), plate = load('motor-plate');
const bracket = resolvePart({
  schema: 'ose.part/1', id: 'bracket', name: 'Gusset bracket', units: 'in', material: 'Steel', source: null, parameters: {high: {label: 'Height', value: 8, min: 6, max: 12}},
  base: {id: 'blank', name: 'Bracket', type: 'profile', plane: 'XZ', points: [[0, 0], [10, 0], [10, 2], [4, '=high'], [0, '=high']], length: 3},
  cuts: [
    {id: 'slot', name: 'Cable notch', type: 'notch', min: [0, 1, 3], max: [1.5, 2, 5]},
    {id: 'dowel', name: 'Dowel hole', type: 'hole', through: 'Z', at: {x: 7, y: 1.5}, diameter: .75, depth: 1.25, from: 'min'},
    {id: 'bolt', name: 'Bolt hole', type: 'hole', through: 'Y', at: {x: 3, z: 6}, diameter: .5},
  ],
});
const gable = resolvePart({ // a slope on the long way up, a notch on the front, and a hole drilled from the back
  schema: 'ose.part/1', id: 'gable', name: 'Gable stud', units: 'in', material: '2×6 lumber', source: null, parameters: {},
  base: {id: 'stock', name: 'Stud', type: 'block', size: [1.5, 5.5, 30]},
  cuts: [
    {id: 'slope', name: 'Top slope', type: 'angle_cut', along: 'Z', end: 'max', across: 'Y', long_side: 'max', angle: 30},
    {id: 'ledger', name: 'Ledger notch', type: 'notch', min: [0, 0, 10], max: [1.5, 1.5, 17.25]},
    {id: 'pilot', name: 'Pilot hole', type: 'hole', through: 'Y', at: {x: .75, z: 4}, diameter: .3333, depth: 2, from: 'max'},
  ],
});
const parts = [stud, brace, plate, bracket, gable];

// ---- each part: the worked drawing, then every way to spoil it ----
for (const part of parts) {
  const drawing = suggestDrawing(part), where = stations(part), all = sizes(part), check = checkDrawing(part, drawing);
  assert.deepEqual(check, {complete: true, missing: [], redundant: [], conflicts: [], wrong_view: []}, part.id);
  const built = rebuildFromDrawing(part, drawing);
  assert.deepEqual(built.unknown, []);
  assert.deepEqual(compareParts(part, built.part), {match: true, differences: []}, part.id);

  const featuresOf = d => d.kind === 'size' ? d.covers.map(id => all.find(s => s.id === id).feature)
    : [d.from, d.to].filter(id => !id.endsWith(':blank.min')).flatMap(id => where[d.axis].find(s => s.id === id).features);
  for (const d of drawing.dimensions) {
    // Without this dimension the shop has to guess, and the message names what it is guessing about.
    const less = {...copy(drawing), dimensions: drawing.dimensions.filter(x => x.id !== d.id)}, short = checkDrawing(part, less);
    assert.equal(short.complete, false, `${part.id} without ${d.id}`);
    assert.equal(short.missing.length, d.kind === 'size' ? d.covers.length : 1);
    for (const row of short.missing) {
      assert.ok(row.features.some(id => featuresOf(d).includes(id)));
      if (d.kind === 'linear') assert.equal(row.station, d.to); else assert.ok(d.covers.includes(row.size));
      const named = [part.base, ...part.cuts].filter(f => row.features.includes(f.id)).map(f => f.name.toLowerCase().split(', ')[0]);
      assert.ok(named.some(name => row.message.toLowerCase().includes(name)), row.message);
      assert.match(row.message, /^The shop can’t .* view/);
    }
    const partial = rebuildFromDrawing(part, less);
    assert.equal(partial.part, null);
    assert.ok(partial.unknown.length && partial.unknown.every(row => row.message && (row.station || row.size)));

    // A wrong value is not an error. It builds a different part, and the difference is on that feature.
    const wrong = copy(drawing);
    wrong.dimensions.find(x => x.id === d.id).value *= 1.07;
    const off = compareParts(part, rebuildFromDrawing(part, wrong).part);
    assert.equal(off.match, false);
    for (const id of featuresOf(d)) assert.ok(off.differences.some(row => row.feature === id), `${part.id} ${d.id} should change ${id}`);
    assert.ok(off.differences.every(row => row.name && row.what && row.difference !== 0 && near(row.actual - row.expected, row.difference)));
  }

  // Anything added to a complete drawing repeats it, whichever two lines or feature it uses.
  for (const [view, {h, v}] of Object.entries(VIEWS)) for (const axis of [h, v]) for (const a of where[axis]) for (const b of where[axis]) {
    if (a.value >= b.value) continue;
    const more = copy(drawing), extra = {id: 'extra', view, kind: 'linear', axis, from: b.id, to: a.id, value: b.value - a.value};
    more.dimensions.push(extra);
    const result = checkDrawing(part, more);
    assert.deepEqual(result.redundant.map(r => r.dimension), ['extra']);
    assert.deepEqual([result.complete, result.conflicts.length, result.missing.length], [true, 0, 0]);
    extra.reason = 'keep';
    assert.deepEqual(checkDrawing(part, more).redundant, []);
    extra.value += .5; // a reason never excuses two different answers
    const clash = checkDrawing(part, more);
    assert.equal(clash.complete, false);
    assert.ok(clash.conflicts.some(c => c.dimensions.includes('extra') && c.dimensions.length > 1));
  }
  for (const size of all) {
    const more = copy(drawing);
    more.dimensions.push({id: 'extra', view: size.view, kind: 'size', size: size.id, value: size.value});
    assert.deepEqual(checkDrawing(part, more).redundant.map(r => r.dimension), ['extra']);
    more.dimensions.at(-1).value *= 1.2;
    assert.ok(checkDrawing(part, more).conflicts[0].dimensions.includes('extra'));
  }

  // The rebuilt part comes from the drawing alone. Change every number in the original and nothing moves.
  let n = 0;
  for (const change of [x => x * 3 + 1, () => 7, () => 0, () => NaN, () => (n = (n * 73 + 41) % 997)]) {
    const spoiled = JSON.parse(JSON.stringify(part), (key, value) => typeof value === 'number' ? change(value) : value);
    if (Number.isNaN(change(1))) spoiled.cuts.forEach(cut => { if (cut.diameter !== undefined) cut.diameter = NaN; });
    assert.deepEqual(rebuildFromDrawing(spoiled, drawing), built, part.id);
  }
  assert.ok(!JSON.stringify(built.part.parameters).match(/\d/));
}

// ---- messages a first-week student reads ----
const without = (part, find) => { const d = suggestDrawing(part); d.dimensions = d.dimensions.filter(x => !find(x)); return checkDrawing(part, d).missing; };
assert.equal(without(stud, d => d.to === 'Z:bolt_low')[0].message, 'The shop can’t locate the lower bolt hole up the stud. Add its height from the bottom in the front or side view.');
assert.match(without(stud, d => d.to === 'Y:bolt_low')[0].message, /lower bolt hole, the middle bolt hole, the upper bolt hole and the centering pin hole from front to back.*one dimension places them all/);
assert.equal(without(bracket, d => d.size === 'dowel.depth')[0].message, 'The shop can’t tell how deep to drill the dowel hole. Add its depth in the top view.');
assert.match(without(brace, d => d.kind === 'size')[0].message, /what angle to saw the left end cut.*angle or the distance to the short point in the front view/);
assert.match(without(plate, d => d.to === 'X:frame_lower_right')[0].message, /lower right frame hole/);
assert.deepEqual([45.75, .5, 91.5, 3.3125, 24, .333333, 0].map(x => showLength(x, 'in')), ['45 3/4″', '1/2″', '91 1/2″', '3 5/16″', '24″', '0.333″', '0″']);
assert.deepEqual([29.5, 3.4, 90, 1 / 3].map(x => showLength(x, 'mm')), ['29.5', '3.4', '90', '0.33']);

// ---- chains, angles, notes and views ----
const chain = suggestDrawing(stud), low = chain.dimensions.find(d => d.to === 'Z:bolt_low'), mid = chain.dimensions.find(d => d.to === 'Z:bolt_mid');
Object.assign(mid, {from: 'Z:bolt_mid', to: 'Z:bolt_low', value: 21.75}); // measured from the hole below, picked in either order
assert.equal(checkDrawing(stud, chain).complete, true);
assert.equal(compareParts(stud, rebuildFromDrawing(stud, chain).part).match, true);
low.value = 25; // one wrong link moves everything hung from it
assert.deepEqual(compareParts(stud, rebuildFromDrawing(stud, chain).part).differences.map(d => [d.feature, d.expected, d.actual]), [['bolt_low', 24, 25], ['bolt_mid', 45.75, 46.75]]);
chain.dimensions = chain.dimensions.filter(d => d !== low); // one missing link is one thing to fix
assert.deepEqual(checkDrawing(stud, chain).missing.map(m => m.station), ['Z:bolt_low']);
assert.deepEqual(rebuildFromDrawing(stud, chain).unknown.map(m => m.station), ['Z:bolt_low', 'Z:bolt_mid']);

const byShort = suggestDrawing(brace);
byShort.dimensions = byShort.dimensions.filter(d => d.kind !== 'size');
byShort.dimensions.push({id: 's1', view: 'front', kind: 'linear', axis: 'X', from: 'X:blank.min', to: 'X:left_end.short', value: 3.5}, {id: 's2', view: 'front', kind: 'linear', axis: 'X', from: 'X:blank.max', to: 'X:right_end.short', value: 3.5});
assert.deepEqual(checkDrawing(brace, byShort), {complete: true, missing: [], redundant: [], conflicts: [], wrong_view: []});
assert.equal(compareParts(brace, rebuildFromDrawing(brace, byShort).part).match, true);
byShort.dimensions.push({id: 'a', view: 'front', kind: 'size', size: 'left_end.angle', value: 45});
assert.deepEqual(checkDrawing(brace, byShort).redundant.map(r => r.dimension), ['a']);
byShort.dimensions.at(-1).value = 40;
assert.deepEqual(checkDrawing(brace, byShort).conflicts[0].dimensions, ['a', 's1']);

const grouped = suggestDrawing(stud), note = grouped.dimensions.find(d => d.covers?.length === 3);
assert.deepEqual(note.covers, ['bolt_low.diameter', 'bolt_mid.diameter', 'bolt_high.diameter']);
grouped.dimensions = grouped.dimensions.filter(d => d.size !== 'pin.diameter');
note.covers.push('pin.diameter'); // a 1″ hole does not belong in the 1/2″ note
const unequal = checkDrawing(stud, grouped);
assert.equal(unequal.complete, false);
assert.match(unequal.conflicts[0].message, /centering pin hole is not the same size/);
assert.deepEqual(compareParts(stud, rebuildFromDrawing(stud, grouped).part).differences.map(d => [d.feature, d.what, d.actual]), [['pin', 'diameter', .5]]);

const edgeOn = suggestDrawing(stud);
edgeOn.dimensions.find(d => d.size === 'pin.diameter').view = 'front';
assert.match(checkDrawing(stud, edgeOn).wrong_view[0].message, /front view shows the centering pin hole edge-on.*side view/);
edgeOn.dimensions.find(d => d.to === 'Z:bolt_low').view = 'top'; // the top view has no height
const unseen = checkDrawing(stud, edgeOn);
assert.equal(unseen.wrong_view.length, 2);
assert.equal(unseen.missing[0].station, 'Z:bolt_low');
const fewer = suggestDrawing(stud);
fewer.views = ['front', 'top'];
assert.match(checkDrawing(stud, fewer).missing.find(m => m.size === 'pin.diameter').message, /side view\. Add that view/);

for (const value of [null, '', 'abc', NaN, 0, -3, Infinity]) { // nothing usable typed yet
  const blank = suggestDrawing(stud), d = blank.dimensions.find(x => x.to === 'Z:bolt_low');
  d.value = value;
  const [row] = checkDrawing(stud, blank).missing;
  assert.deepEqual([row.station, row.dimension], ['Z:bolt_low', d.id]);
  assert.match(row.message, /lower bolt hole needs a number/);
  assert.equal(rebuildFromDrawing(stud, blank).part, null);
}
assert.equal(compareParts(stud, null).match, false);
const rounded = suggestDrawing(gable);
rounded.dimensions.forEach(d => { d.value = Math.round(d.value * 1000) / 1000; });
assert.ok(TOLERANCE.in < 1 / 64 && compareParts(gable, rebuildFromDrawing(gable, rounded).part).match);

// The part changes after it is drawn: the old drawing still builds the old part until it is corrected.
const two = x => resolvePart({schema: 'ose.part/1', id: 'two', name: 'Two holes', units: 'mm', parameters: {x: {label: 'x', value: x, min: 0, max: 50}}, base: {id: 'blank', name: 'Bar', type: 'block', size: [60, 10, 10]},
  cuts: [{id: 'a', name: 'Hole A', type: 'hole', through: 'Y', at: {x: 20, z: 5}, diameter: 3}, {id: 'b', name: 'Hole B', type: 'hole', through: 'Z', at: {x: '=x', y: 5}, diameter: 3}]});
const old = suggestDrawing(two(20)), moved = two(30);
assert.deepEqual(compareParts(moved, rebuildFromDrawing(moved, old).part).differences.map(d => d.feature), ['b']);
assert.deepEqual(checkDrawing(moved, old).missing.map(m => m.station), ['X:b']);
old.dimensions.push({id: 'fix', view: 'top', kind: 'linear', axis: 'X', from: 'X:blank.min', to: 'X:b', value: 30});
assert.equal(checkDrawing(moved, old).complete, true);
assert.equal(compareParts(moved, rebuildFromDrawing(moved, old).part).match, true);

// ---- views ----
const has = (g, style, ...want) => g.lines.some(l => l.style === style && ([[l.x1, l.y1, l.x2, l.y2], [l.x2, l.y2, l.x1, l.y1]]).some(p => p.every((x, i) => near(x, want[i]))));
const side = viewGeometry(stud, 'side'), front = viewGeometry(stud, 'front');
assert.deepEqual([side.width, side.height, front.width, front.height], [5.5, 91.5, 1.5, 91.5]);
assert.deepEqual(side.circles.map(c => [c.feature, c.cx, c.cy, c.r, c.style]), [['bolt_low', 2.75, 24, .25, 'visible'], ['bolt_mid', 2.75, 45.75, .25, 'visible'], ['bolt_high', 2.75, 67.5, .25, 'visible'], ['pin', 2.75, 48.75, .5, 'visible']]);
assert.equal(front.circles.length, 0);
assert.ok(has(front, 'hidden', 0, 23.75, 1.5, 23.75) && has(front, 'hidden', 0, 24.25, 1.5, 24.25));
assert.ok(front.lines.some(l => l.style === 'center' && near(l.y1, 24) && near(l.y2, 24)));
assert.ok(has(viewGeometry(brace, 'front'), 'visible', 0, 3.5, 3.5, 0) && has(viewGeometry(brace, 'front'), 'visible', 3.5, 0, 20.5, 0));
assert.ok(has(viewGeometry(brace, 'top'), 'hidden', 3.5, 0, 3.5, 1.5)); // the short point is underneath
const top = viewGeometry(bracket, 'top'), face = viewGeometry(bracket, 'front');
assert.deepEqual(top.circles.map(c => [c.feature, c.style]), [['dowel', 'hidden']]); // drilled from below
assert.ok(has(top, 'visible', 4, 0, 4, 3)); // where the slope starts
assert.ok(has(face, 'hidden', 1.5, 3, 1.5, 5)); // the notch is buried inside
assert.ok(has(face, 'hidden', 6.625, 1.25, 7.375, 1.25)); // the flat bottom of the blind hole
assert.ok(has(viewGeometry(gable, 'side'), 'visible', 1.5, 10, 1.5, 17.25) && has(viewGeometry(gable, 'front'), 'visible', 0, 10, 1.5, 10));
assert.deepEqual(viewGeometry(gable, 'front').circles.map(c => c.style), ['hidden']);
for (const part of parts) for (const [view, {h, v}] of Object.entries(VIEWS)) {
  const g = viewGeometry(part, view), size = extent(part);
  assert.deepEqual([g.width, g.height], [size['XYZ'.indexOf(h)], size['XYZ'.indexOf(v)]]);
  for (const axis of [h, v]) for (const s of stations(part)[axis]) {
    const picks = g.picks.filter(p => p.station === s.id && p.axis === axis);
    assert.ok(picks.length, `${part.id} ${view} ${s.id}`);
    assert.ok(picks.every(p => p.position === s.value && (axis === h ? p.x1 === s.value && p.x2 === s.value : p.y1 === s.value && p.y2 === s.value)));
  }
}

// ---- the sheet ----
const overlaps = labels => labels.flatMap((a, i) => labels.slice(i + 1).filter(b => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1).map(b => `${a.text} / ${b.text}`));
for (const part of parts) {
  const drawing = suggestDrawing(part), {svg, labels, scale, shrink} = layoutSheet(part, drawing, drawing.lines);
  assert.deepEqual(overlaps(labels), [], part.id);
  assert.ok(labels.every(l => l.x >= 24 && l.y >= 24 && l.x + l.w <= 1076 && l.y + l.h <= 826));
  assert.equal(shrink, 1);
  assert.ok(scale > 0 && !/NaN|undefined|Infinity/.test(svg));
  for (const d of drawing.dimensions) if (d.kind === 'linear') assert.ok(labels.some(l => l.text === showLength(d.value, part.units)), `${part.id} ${d.value}`);
}
assert.ok(layoutSheet(stud, chain, newDrawing(stud).lines).scale >= 1 / 12); // the long stud lies across the page
assert.match(sheetSVG(stud, suggestDrawing(stud)), />3× Ø1\/2″</);
assert.match(sheetSVG(stud, suggestDrawing(stud), {title: {drawn_by: 'Ada', date: '2026-12-24', revision: 'C'}}), />Ada<[\s\S]*>2026-12-24<[\s\S]*>C</);
const slim = resolvePart({schema: 'ose.part/1', id: 'slim', name: 'Slim bar', units: 'in', parameters: {}, base: {id: 'blank', name: 'Bar', type: 'block', size: [93.5, 2, 6]}, // short edges on both sides of a corner
  cuts: [{id: 'a', name: 'Hole A', type: 'hole', through: 'X', at: {y: 1, z: 1.2}, diameter: 1.125, depth: 46.75, from: 'max'}, {id: 'b', name: 'End cut', type: 'angle_cut', along: 'Z', end: 'min', across: 'Y', long_side: 'max', angle: 10}, {id: 'c', name: 'Hole C', type: 'hole', through: 'X', at: {y: .8, z: .6}, diameter: .375}]});
assert.deepEqual(overlaps(layoutSheet(slim, suggestDrawing(slim), suggestDrawing(slim).lines).labels), []);
const crowded = suggestDrawing(plate); // everything on place 1 still does not overlap
crowded.dimensions.forEach(d => { d.place = 1; });
assert.deepEqual(overlaps(layoutSheet(plate, crowded, crowded.lines).labels), []);

// ---- hostile files ----
const nasty = '"><script>alert(1)</script><image href=x onerror=alert(1)>\'&\u0000\u0007', evil = copy(stud), sheet = suggestDrawing(stud);
evil.name = evil.material = evil.base.name = nasty;
evil.cuts.forEach(cut => { cut.name = nasty; });
Object.assign(sheet, {title: {name: nasty, drawn_by: nasty, date: nasty, revision: nasty}, notes: [nasty, {text: nasty}, 7, null]});
sheet.dimensions.push({id: nasty, view: nasty, kind: nasty, axis: nasty, from: nasty, to: nasty, value: nasty, place: nasty}, {id: 'v', view: 'front', kind: 'linear', axis: 'Z', from: 'Z:pin', to: 'Z:bolt_low', value: nasty, place: nasty}, {id: 'w', view: 'side', kind: 'size', size: 'pin.diameter', covers: [nasty, {}, 'constructor.diameter'], value: 1});
const safe = sheetSVG(evil, sheet), tags = new Set([...safe.matchAll(/<\/?([^\s>/]*)/g)].map(m => m[1]));
assert.deepEqual([...tags].sort(), ['circle', 'g', 'line', 'path', 'polygon', 'polyline', 'rect', 'svg', 'text', 'title']);
assert.ok(!/[\u0000-\u0008]/.test(safe) && !/&(?!amp;|lt;|gt;|quot;|#39;)/.test(safe) && !/<[^>]*\son\w+=/i.test(safe));
assert.equal(checkDrawing(evil, sheet).missing.length, 0);
for (const junk of [null, 5, 'x', [], {}, {dimensions: 'x', views: 3, notes: {}, title: 7, lines: {X: 3}}, {dimensions: [null, 4, [], {}, {kind: 'size', size: '__proto__', covers: 'x', view: 'constructor'}, {kind: 'linear', from: 'toString', to: {}}], lines: {X: [[1]], Y: [], Z: []}}]) {
  assert.equal(checkDrawing(stud, junk).complete, false);
  assert.equal(rebuildFromDrawing(stud, junk).part, null);
  assert.ok(!/undefined|NaN|\[object/.test(sheetSVG(stud, junk)));
}
console.log('part drawing: ok');
