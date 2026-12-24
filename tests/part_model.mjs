import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluate, resolvePart, stations, sizes, extent} from '../web/js/part-model.js';
const load = name => JSON.parse(readFileSync(new URL(`../web/data/bench/${name}.json`, import.meta.url)));

assert.equal(evaluate('=length/2+3', {length: 91.5}), 48.75);
assert.equal(evaluate('=-(2+4)*3/2'), -9);
for (const bad of ['=length', '=2+', '=(2', '=2;3', 'hello', '=1/0', NaN]) assert.throws(() => evaluate(bad));

const stud = resolvePart(load('side-stud'));
assert.deepEqual(extent(stud), [1.5, 5.5, 91.5]);
assert.deepEqual(stations(stud).Z.map(s => [s.id, s.value]), [['Z:blank.min', 0], ['Z:bolt_low', 24], ['Z:bolt_mid', 45.75], ['Z:pin', 48.75], ['Z:bolt_high', 67.5], ['Z:blank.max', 91.5]]);
assert.equal(stations(stud).Y.length, 3); // four holes share one center line
assert.equal(stations(stud).Y[1].features.length, 4);
assert.equal(sizes(stud).length, 4);
assert.ok(sizes(stud).every(s => s.view === 'side'));
assert.equal(stations(resolvePart(load('side-stud'), {length: 96})).Z.find(s => s.id === 'Z:bolt_high').value, 72);

const brace = resolvePart(load('angled-brace'));
assert.deepEqual(stations(brace).X.map(s => Math.round(s.value * 1e6) / 1e6), [0, 3.5, 20.5, 24]);
assert.deepEqual(sizes(brace).map(s => [s.id, s.view, s.insteadOf]), [['left_end.angle', 'front', 'X:left_end.short'], ['right_end.angle', 'front', 'X:right_end.short']]);

const plate = resolvePart(load('motor-plate'));
assert.deepEqual(stations(plate).X.map(s => s.value), [0, 7, 29.5, 45, 60.5, 83, 90]);
assert.deepEqual(stations(plate).Y.map(s => s.value), [0, 7, 14.5, 30, 45.5, 53, 60]);
console.log('part model: ok');
