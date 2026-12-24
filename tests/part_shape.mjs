import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolvePart, validatePart, partMesh, partVolume, freecadMacro} from '../web/js/part-model.js';
const load = name => JSON.parse(readFileSync(new URL(`../web/data/bench/${name}.json`, import.meta.url)));

// Area of a meshed (48-sided) hole.
const disc = d => 48 / 2 * (d / 2) ** 2 * Math.sin(2 * Math.PI / 48);
const close = (actual, expected, what, tolerance = 2e-6) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * tolerance, `${what}: ${actual} is not ${expected}`);
const make = (base, cuts = [], extra = {}) => ({schema: 'ose.part/1', id: 'test', name: 'Test', units: 'mm', parameters: {}, base, cuts, ...extra});
const block = (x, y, z) => ({id: 'blank', name: 'Block', type: 'block', size: [x, y, z]});
const profile = (plane, points, length) => ({id: 'blank', name: 'Profile', type: 'profile', plane, points, length});
const hole = (id, through, at, diameter, more = {}) => ({id, name: `Hole ${id}`, type: 'hole', through, at, diameter, ...more});
const notch = (id, min, max) => ({id, name: `Notch ${id}`, type: 'notch', min, max});
const angle = (id, along, end, across, long_side, degrees) => ({id, name: `Cut ${id}`, type: 'angle_cut', along, end, across, long_side, angle: degrees});

// Every edge is used once in each direction, and every triangle faces the way its normal says.
function watertight(resolved, what) {
  const {positions: p, normals} = partMesh(resolved), edges = new Map();
  assert.ok(p instanceof Float32Array && normals instanceof Float32Array && p.length === normals.length && p.length % 9 === 0 && p.length > 0, what);
  for (let i = 0; i < p.length; i += 9) {
    const corners = [0, 3, 6].map(k => [p[i + k], p[i + k + 1], p[i + k + 2]]);
    const keys = corners.map(String);
    keys.forEach((key, k) => edges.set(`${key}>${keys[(k + 1) % 3]}`, (edges.get(`${key}>${keys[(k + 1) % 3]}`) || 0) + 1));
    const [a, b, c] = corners, e = [0, 1, 2].map(k => b[k] - a[k]), f = [0, 1, 2].map(k => c[k] - a[k]);
    const facing = (e[1] * f[2] - e[2] * f[1]) * normals[i] + (e[2] * f[0] - e[0] * f[2]) * normals[i + 1] + (e[0] * f[1] - e[1] * f[0]) * normals[i + 2];
    // 32-bit coordinates can tip a needle-thin triangle by a rounding step.
    assert.ok(facing > -1e-5 * Math.max(Math.hypot(...e), Math.hypot(...f)), `${what}: a triangle faces inward`);
  }
  for (const [edge, count] of edges) assert.equal(edges.get(edge.split('>').reverse().join('>')), count, `${what}: open edge ${edge}`);
}
function solid(part, volume, what) {
  assert.deepEqual(validatePart(part), [], what);
  const resolved = resolvePart(part);
  watertight(resolved, what);
  close(partVolume(resolved), volume, what);
}

// ---- starter parts ----
solid(load('side-stud'), 1.5 * 5.5 * 91.5 - 1.5 * (3 * disc(0.5) + disc(1)), 'side stud');
solid(load('angled-brace'), 1.5 * 3.5 * (24 - 3.5), 'angled brace'); // each 45° end removes a 3.5 by 3.5 triangle
solid(load('motor-plate'), 3 * (90 * 60 - disc(23) - 4 * disc(3.4) - 4 * disc(5.5)), 'motor plate');

// ---- each cut type ----
solid(make(block(10, 20, 30)), 6000, 'plain block');
for (const [through, at, size] of [['X', {y: 10, z: 15}, 10], ['Y', {x: 5, z: 15}, 20], ['Z', {x: 5, y: 10}, 30]]) {
  solid(make(block(10, 20, 30), [hole('a', through, at, 4)]), 6000 - disc(4) * size, `through ${through}`);
  for (const from of ['min', 'max']) solid(make(block(10, 20, 30), [hole('a', through, at, 4, {depth: 3, from})]), 6000 - disc(4) * 3, `blind ${through} from ${from}`);
}
const drilled = partMesh(resolvePart(make(block(10, 20, 30), [hole('a', 'Z', {x: 5, y: 10}, 4, {depth: 3, from: 'max'})])));
const zs = new Set(drilled.positions.filter((_, i) => i % 3 === 2));
assert.ok(zs.has(27) && !zs.has(3), 'a hole from max starts at the top');

solid(make(block(10, 20, 30), [notch('a', [0, 0, 20], [4, 20, 30])]), 6000 - 800, 'corner notch');
solid(make(block(10, 20, 30), [notch('a', [-1, -1, 10], [4, 21, 15])]), 6000 - 400, 'overshooting notch');
solid(make(block(10, 20, 30), [notch('a', [0, 0, 0], [5, 20, 10]), notch('b', [3, 0, 5], [8, 20, 15])]), 6000 - 20 * (50 + 50 - 10), 'overlapping notches');
{ // crossing holes remove less than the two drilled separately
  const part = make(block(10, 20, 30), [hole('a', 'Z', {x: 5, y: 10}, 4), hole('b', 'X', {y: 10, z: 15}, 2)]);
  assert.deepEqual(validatePart(part), []);
  watertight(resolvePart(part), 'crossing holes');
  const removed = 6000 - partVolume(resolvePart(part));
  assert.ok(removed > disc(4) * 30 && removed < disc(4) * 30 + disc(2) * 10, `crossing holes removed ${removed}`);
}
{ // two equal overlapping holes: union of discs is less than their sum and more than one
  const part = make(block(20, 20, 5), [hole('a', 'Z', {x: 8, y: 10}, 6), hole('b', 'Z', {x: 11, y: 10}, 6)]);
  assert.deepEqual(validatePart(part), []);
  watertight(resolvePart(part), 'overlapping holes');
  const removed = 2000 - partVolume(resolvePart(part));
  assert.ok(removed > disc(6) * 5 * 1.3 && removed < disc(6) * 5 * 1.9, `overlapping holes removed ${removed}`);
}
solid(make(block(40, 20, 30), [notch('a', [0, 0, 20], [20, 20, 30]), hole('b', 'Z', {x: 10, y: 10}, 4)]), 24000 - 4000 - disc(4) * 20, 'hole through a notch floor');

// Angle cuts: both ends, each pair of axes, either long side.
const size = [60, 40, 50];
for (const along of ['X', 'Y', 'Z']) for (const across of ['X', 'Y', 'Z']) {
  if (along === across) continue;
  const L = 'XYZ'.indexOf(along), W = 'XYZ'.indexOf(across);
  for (const end of ['min', 'max']) for (const long of ['min', 'max']) {
    const removed = size[W] ** 2 * Math.tan(20 * Math.PI / 180) / 2 * size[3 - L - W];
    const part = make(block(...size), [angle('a', along, end, across, long, 20)]);
    solid(part, 120000 - removed, `angle ${along} ${across} ${end} ${long}`);
    // The long edge keeps the full length.
    const {positions: p} = partMesh(resolvePart(part));
    let reach = false;
    for (let i = 0; i < p.length; i += 3) reach ||= Math.abs(p[i + L] - (end === 'max' ? size[L] : 0)) < 1e-4 && Math.abs(p[i + W] - (long === 'max' ? size[W] : 0)) < 1e-4;
    assert.ok(reach, `long side ${along} ${across} ${end} ${long}`);
  }
}
solid(make(block(60, 4, 10), [angle('a', 'X', 'min', 'Z', 'min', 80)]), 60 * 4 * 10 - 4 * 100 * Math.tan(80 * Math.PI / 180) / 2, '80 degrees');
solid(make(block(60, 4, 10), [angle('a', 'X', 'max', 'Z', 'min', 0)]), 2400, 'square cut');

// ---- profiles ----
const ell = [[0, 0], [30, 0], [30, 10], [10, 10], [10, 40], [0, 40]]; // area 600
for (const plane of ['XY', 'XZ', 'YZ']) solid(make(profile(plane, ell, 5)), 3000, `profile ${plane}`);
solid(make(profile('XZ', [...ell].reverse(), 5)), 3000, 'clockwise profile');
solid(make(profile('XY', ell, 8), [hole('a', 'Z', {x: 5, y: 30}, 4, {depth: 3, from: 'max'})]), 4800 - disc(4) * 3, 'profile with blind hole');
solid(make(profile('XY', ell, 8), [hole('a', 'X', {y: 30, z: 4}, 4)]), 4800 - disc(4) * 10, 'side hole in a profile');
solid(make(profile('XY', ell, 8), [notch('a', [20, 0, 4], [30, 10, 8])]), 4800 - 400, 'notched profile');
const comb = [[0, 0], [50, 0], [50, 30], [40, 30], [40, 10], [30, 10], [30, 30], [20, 30], [20, 10], [10, 10], [10, 30], [0, 30]];
solid(make(profile('YZ', comb, 6)), (50 * 30 - 2 * 200) * 6, 'comb profile');

// A hole that only touches a face must not make that face disappear.
for (const cuts of [[hole('a', 'Z', {x: 7.5, y: 9.5}, 5), hole('b', 'Z', {x: 8, y: 7.5}, 2)], [hole('a', 'Z', {x: 5, y: 10}, 4), hole('b', 'Z', {x: 9, y: 10}, 4)]]) {
  watertight(resolvePart(make(block(15, 12, 6), cuts)), 'touching hole');
}

// ---- broken parts ----
const stud = () => load('side-stud');
const edit = change => { const part = stud(); change(part); return part; };
const says = (part, pattern, what = String(pattern)) => {
  const found = validatePart(part);
  assert.ok(found.some(p => pattern.test(p.message)), `${what}: ${JSON.stringify(found)}`);
  assert.ok(found.every(p => typeof p.path === 'string' && typeof p.message === 'string'));
};
assert.deepEqual(validatePart(edit(p => { p.cuts[0].at.y = 6; })), [{path: 'cuts[0].at.y',
  message: 'The lower bolt hole is 6 in from the front, but the stud is only 5½ in deep. Move it or check the measurement.'}]);
says(edit(p => { p.cuts[0].at.y = 5.4; }), /breaks out of the edge/);
says(edit(p => { p.cuts[1].id = 'bolt_low'; }), /own id/);
says(edit(p => { p.base.size[1] = 0; }), /more than zero/);
says(edit(p => { p.cuts[0].diameter = -1; }), /more than zero/);
says(edit(p => { p.parameters.length.value = 200; }), /has to be from 84 to 120/);
says(edit(p => { p.cuts[0].at.z = '=lenght/2'; }), /not one of the part’s variables/);
says(edit(p => { p.cuts[0].at.z = '=1/0'; }), /does not give a number/);
says(edit(p => { p.cuts[0].depth = 2; }), /deep, but the stud is only/);
says(edit(p => { p.schema = 'x'; }), /ose\.part\/1/);
says(edit(p => { p.units = 'ft'; }), /units/);
says(edit(p => { p.id = '../../x'; }), /id made of letters/);
for (const url of ['javascript:alert(1)', 'java\nscript:alert(1)', '\u0001javascript:alert(1)']) says(edit(p => { p.source.url = url; }), /web address/);
says(make(block(10, 10, 10), [notch('a', [20, 0, 0], [30, 10, 10])]), /removes nothing/);
says(make(block(10, 10, 10), [notch('a', [2, 0, 0], [2, 10, 10])]), /no size along X/);
says(make(block(10, 10, 10), [notch('a', [-1, -1, -1], [11, 11, 11])]), /whole block/);
says(make(block(10, 10, 10), [notch('a', [4, -1, -1], [6, 11, 11])]), /separate pieces/);
says(make(block(10, 10, 10), [notch('a', [3, 3, 3], [6, 6, 6])]), /buried/);
says(make(block(10, 10, 10), [notch('a', [0, 0, 0], [5, 10, 5]), notch('b', [1, 0, 0], [4, 10, 4])]), /removes nothing/);
says(make(block(20, 20, 20), [notch('a', [0, 0, 0], [20, 10, 10]), hole('b', 'X', {y: 5, z: 5}, 4)]), /removes nothing/);
says(make(block(20, 20, 20), [notch('a', [0, 0, 0], [20, 10, 10]), hole('b', 'X', {y: 10, z: 5}, 4)]), /breaks into the edge/);
says(make(block(24, 2, 4), [angle('a', 'X', 'max', 'Z', 'max', 45), hole('b', 'Y', {x: 23, z: 1}, 1)]), /runs into the cut a/);
says(make(block(24, 2, 4), [angle('a', 'X', 'max', 'Z', 'max', 85)]), /from 0°/);
says(make(block(24, 2, 4), [angle('a', 'X', 'max', 'Z', 'max', -5)]), /from 0°/);
says(make(block(3, 2, 4), [angle('a', 'X', 'max', 'Z', 'max', 45)]), /short side/);
says(make(block(7, 2, 4), [angle('a', 'X', 'min', 'Z', 'max', 45), angle('b', 'X', 'max', 'Z', 'max', 45)]), /meet/);
says(make(block(24, 2, 4), [angle('a', 'X', 'max', 'X', 'max', 45)]), /two different directions/);
says(make(profile('XY', [[0, 0], [10, 10], [10, 0], [0, 10]], 5)), /crosses or touches/);
says(make(profile('XY', [[0, 0], [10, 0], [5, 0]], 5)), /crosses or touches/);
says(make(profile('XY', [[1, 0], [10, 0], [10, 10]], 5)), /starts at 0, 0/);
says(make(profile('XY', ell, 8), [hole('a', 'Z', {x: 20, y: 30}, 4)]), /outline/);
says(make(profile('XY', ell, 8), [hole('a', 'X', {y: 10, z: 4}, 4)]), /outline/);
says(make(profile('XY', ell, 8), [notch('a', [15, 15, 0], [30, 40, 8])]), /removes nothing/);

// Whatever JSON arrives, a list comes back.
const junk = [null, 0, 'part', [], {}, true, {schema: 'ose.part/1'}, make(null), make({type: 'block'}), make(block('=', {}, [])), make(block(1, 2, 3), [null, 1, {}, {type: 'hole'}]),
  make(block(1, 2, 3), 'cuts'), make(profile('XY', [null, 1, 2], 1)), make(block(1, 1, 1), [], {parameters: {a: null}}), make(block(`=${'('.repeat(100000)}`, 1, 1)),
  make(block(1, 1, 1), [], {name: {toString: 1}}), JSON.parse('{"__proto__": {"a": 1}, "parameters": {"__proto__": {"value": 1}}}')];
for (const value of junk) assert.ok(validatePart(value).length > 0, JSON.stringify(value)?.slice(0, 80));
const nasty = stud();
nasty.cuts[0].extra = JSON.parse(`${'['.repeat(20000)}${']'.repeat(20000)}`);
assert.ok(Array.isArray(validatePart(nasty)));

// A variable named like a built-in property keeps its value.
const odd = make(block('=constructor', 2, 3), [], {parameters: {constructor: {label: 'C', value: 5, min: 1, max: 9}}});
assert.equal(resolvePart(odd).base.size[0], 5);
assert.deepEqual(validatePart(odd), []);

// ---- FreeCAD macro ----
const macro = freecadMacro(stud());
assert.match(macro, /^length = 91\.5 {2}# from 84 to 120$/m);
assert.match(macro, /_MM = 25\.4/);
assert.match(macro, /length \/ 2 \+ 3/);
assert.match(macro, /makeCylinder/);
assert.match(macro, /len\(_shape\.Solids\) != 1/);
const hostile = stud();
hostile.name = 'x"\n\'); import os; os.system("id") #\\';
hostile.parameters.import = {label: 'i', value: 1, min: 0, max: 2};
const safe = freecadMacro(hostile);
assert.ok(safe.includes('_NAME = "x\\"\\u000a\'); import os; os.system(\\"id\\") #\\\\"\n'));
assert.match(safe, /^param_import = 1 /m);
assert.throws(() => freecadMacro(edit(p => { p.id = 'a"b'; })), /Fix the part first/);
console.log('part shape: ok');
