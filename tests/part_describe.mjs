import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describePart, answerQuestion, finishPart, LUMBER} from '../web/js/part-describe.js';
import {resolvePart, stations, sizes, extent} from '../web/js/part-model.js';

const load = name => JSON.parse(readFileSync(new URL(`../web/data/bench/${name}.json`, import.meta.url)));
const asked = result => result.questions.map(q => q.id);
const shown = result => result.understood.map(row => `${row.label}: ${row.value}`).join(' | ');
const unread = result => result.draft.unread;
const talk = (...lines) => lines.reduce((result, line) => describePart(line, result?.draft), null);
const hole = (result, n = 0) => result.draft.features.filter(f => f.type === 'hole')[n];

// Every number a draft holds, leaving out the ids.
function numbers(value, out = []) {
  if (typeof value === 'number') out.push(value);
  else if (value && typeof value === 'object') Object.values(value).forEach(v => numbers(v, out));
  return out;
}
// The draft may hold only numbers the student said (or 1 for "a hole", 4 for corners, 0 for "at the end").
const phrasings = [];
function says(text, said, check) {
  const result = describePart(text);
  phrasings.push(text);
  const allowed = new Set([0, 1, 4, ...said]);
  for (const n of numbers(result.draft)) assert.ok(allowed.has(Math.abs(n)), `${text}: ${n} was never said`);
  assert.deepEqual(unread(result), [], `${text}: ${unread(result)}`);
  check?.(result);
  return result;
}
const stud = (result, length = 91.5) => {
  assert.equal(result.draft.stock, '2x6');
  assert.equal(result.draft.length, length);
  assert.deepEqual(asked(result), []);
};

const example = 'a two by six stud, ninety one and a half long, with a half inch hole through the wide face 24 inches from the bottom, centered';
says(example, [91.5, 0.5, 24], result => {
  stud(result);
  assert.match(shown(result), /2×6, actual 1½ × 5½ in/);
  const part = finishPart(result.draft);
  assert.deepEqual(part.base.size, [1.5, 5.5, '=length']);
  assert.deepEqual(part.cuts[0], {id: 'hole_1', name: 'Hole 1', type: 'hole', through: 'X', at: {z: 24, y: 2.75}, diameter: 0.5});
});
for (const text of [
  example.replaceAll(',', ''),
  'two by six ninety one and a half inches long half inch hole through the wide face twenty four inches up from the bottom centered',
  '2x6 stud 91 1/2 long with a 1/2 hole through the wide face 24 from the bottom centered',
  '2×6 stud 91½" long, ½" hole through the wide face 24" from the bottom, centered',
  '2 by 6 stud 91-1/2 long with a .5 inch hole through the wide face 24 inches from the bottom, centred',
  'Two-by-six stud, length 91.5, 0.5 diameter hole through the flat face, 24 from the bottom, centered on the face',
  "a 2x6 stud 7'-7 1/2\" long with a half inch hole through the broad side 2 feet from the bottom centered",
  'um so i need a two by six stud that is ninety one point five long and it has a half inch hole through the wide face twenty four inches from the bottom in the middle of the face',
]) says(text, [91.5, 0.5, 24], stud);

// ---- numbers ----
for (const [words, value] of [['92', 92], ['92.625', 92.625], ['92 5/8', 92.625], ['92⅝', 92.625], ['92-5/8', 92.625], ['ninety two and five eighths', 92.625], ['a hundred and twenty', 120],
  ['one hundred four', 104], ['two foot six', 30], ['two feet six inches', 30], ["2'6\"", 30], ['2 ft 6 in', 30], ['eight feet', 96], ["8'", 96], ['six and a quarter feet', 75], ['ninety one and a half', 91.5]]) {
  says(`a 2x4 stud ${words} long`, [value], r => assert.equal(r.draft.length, value, words));
}
for (const [words, value] of [['three eighths', 0.375], ['3/8', 0.375], ['⅜', 0.375], ['a quarter inch', 0.25], ['three quarter inch', 0.75], ['three quarters of an inch', 0.75], ['half an inch', 0.5],
  ['an inch and a half', 1.5], ['one and a quarter inch', 1.25], ['five sixteenths', 0.3125], ['point five inch', 0.5]]) {
  const text = words.startsWith('point') ? 'zero point five inch' : words;
  says(`make a 2x6 with a ${text} diameter hole`, [value], r => assert.equal(hole(r).diameter, value, words));
}

// ---- lumber and sheets ----
for (const [name, [t, w]] of Object.entries(LUMBER)) assert.equal(describePart(`${name} 10 long`).draft.stock, name, `${name} ${t} ${w}`);
says('eight foot two by four', [96], r => assert.equal(r.draft.length, 96));
says('a four by four post 36 inches tall', [36], r => assert.deepEqual(finishPart(r.draft).base.size, [3.5, 3.5, '=length']));
says('half inch plywood 24 by 48', [0.5, 24, 48], r => { assert.deepEqual(asked(r), []); assert.deepEqual(finishPart(r.draft).base.size, ['=width', '=length', '=thickness']); });
says('an osb panel 24 wide 48 long 7/16 thick', [0.4375, 24, 48], r => assert.deepEqual(asked(r), []));
says('a steel plate 100 by 60 mm, 3 mm thick', [100, 60, 3], r => { assert.equal(r.draft.units, 'mm'); assert.deepEqual(asked(r), []); });
assert.deepEqual(asked(describePart('a plywood panel')), ['length', 'width', 'thickness']); // largest first
assert.deepEqual(asked(describePart('a stud with a hole')), ['stock']);

// ---- holes, repeats, notches, cuts ----
says('2x4 stud 92 long with three half inch holes through the wide face 16 inches apart first at 24 from the bottom centered', [92, 3, 0.5, 16, 24], r => {
  assert.deepEqual(asked(r), []);
  assert.deepEqual(finishPart(r.draft).cuts.map(c => c.at.z), [24, 40, 56]);
});
says('2x4 stud 92 long with three half inch holes 16 inches apart first at 24', [92, 3, 0.5, 16, 24], r => assert.deepEqual(asked(r), ['hole1.face', 'hole1.u.ref', 'hole1.v.value']));
says('2x6 stud 92 long half inch holes through the wide face at 12 24 and 36 from the bottom centered', [92, 0.5, 12, 24, 36], r => { assert.deepEqual(asked(r), []); assert.deepEqual(finishPart(r.draft).cuts.map(c => c.at.z), [12, 24, 36]); });
says('2x6 stud 96 long with a one inch hole 1 inch deep in the wide face 20 from the top 2 inches from the front edge', [96, 1, 20, 2], r => assert.deepEqual(asked(r), ['hole1.from']));
says('2x6 board 40 long, blind hole 3/4 diameter through the wide face 10 from the left end centered', [40, 0.75, 10], r => assert.deepEqual(asked(r), ['hole1.depth', 'hole1.from']));
says('2x6 stud 40 long with a hole through the narrow face halfway up centered', [40], r => assert.deepEqual(asked(r), ['hole1.diameter']));
says('2x4 stud 92 long with a notch 1 1/2 long 3/4 deep on the front edge 12 from the bottom', [92, 1.5, 0.75, 12], r => {
  assert.deepEqual(asked(r), []);
  assert.deepEqual(finishPart(r.draft).cuts[0].min, [0, 0, 12]);
  assert.deepEqual(finishPart(r.draft).cuts[0].max, [1.5, 0.75, 13.5]);
});
says('2x4 stud 92 long with a notch at the top end', [92], r => assert.ok(asked(r).includes('notch1.length') && asked(r).includes('notch1.depth')));
for (const text of ['a 2x4 brace 24 inches long with both ends cut at 45', 'two by four brace twenty four long cut both ends at forty five degrees',
  '2x4 brace 24 long with a 45 degree miter on each end', '2x4 brace 24 long, ends mitered 45°']) {
  says(text, [24, 45], r => { assert.deepEqual(asked(r), [], text); assert.deepEqual(finishPart(r.draft).cuts.map(c => [c.end, c.angle]), [['min', '=angle'], ['max', '=angle']]); });
}
says('2x4 board 30 long left end cut at 30 and right end at 45', [30, 45], r => assert.deepEqual(finishPart(r.draft).cuts.map(c => c.angle), [30, 45]));
says('2x4 brace 30 long with mitered ends', [30]);

says('two foot six two by four', [30], r => assert.equal(r.draft.length, 30));
says('half inch plywood 24 by 48 with two one inch holes 12 inches from each end', [0.5, 24, 48, 2, 1, 12], r => assert.ok(asked(r).length));
says('a 2x6 stud 92 long with two half inch holes 12 inches from each end through the wide face centered', [92, 2, 0.5, 12], r => assert.deepEqual(finishPart(r.draft).cuts.map(c => c.at.z), [12, '=length-12']));
says('i have a two by six its eight foot', [96], r => assert.equal(r.draft.length, 96));
says('a 2x6 stud 91 long with a one inch hole halfway through the wide face', [91, 1], r => assert.deepEqual(asked(r), ['hole1.v.value']));

says('2x4 stud 92 long with two half inch holes through the wide face at 16 inch centers first at 24 from the bottom centered', [92, 2, 0.5, 16, 24], r => assert.deepEqual(asked(r), []));

// ---- nothing is dropped; contradictions ask ----
assert.match(shown(describePart('2x4 stud 92 long with a half inch hole not centered')), /Not understood: “not centered”/);
assert.match(shown(describePart('2x4 stud 92 long with a half inch hole drilled into the end')), /Not understood: “into the end”/);
assert.equal(hole(describePart('2x6 92 long with a half inch hole 3 inches to the left of the first one')).u?.value ?? 3, 3);
assert.equal(describePart('2x6 92 long with a hole left of the first one').draft.features[0].u, null);
assert.equal(describePart('a stud ninety one half inch long').draft.length, null);
assert.match(shown(describePart('a 2x4 92 long with a 3/4 inch dado')), /Not understood: “a 3\/4 inch dado”/);
assert.deepEqual(unread(describePart('a 2x6 stud 91 long painted purple')), ['painted purple']);
assert.match(shown(describePart('a 2x6 stud 91 long with a flux capacitor')), /Not understood: “flux capacitor”/);
let result = describePart('a 2x6 stud 90 long, length 92');
assert.deepEqual(asked(result), ['length']);
assert.match(result.questions[0].ask, /90 in and 92 in/);
assert.equal(answerQuestion(result.draft, 'length', 'ninety two').draft.length, 92);
assert.deepEqual(asked(describePart('a 2x4x8')), ['length']);
assert.equal(answerQuestion(describePart('a 2x4x8').draft, 'length', '8 feet').draft.length, 96);
assert.deepEqual(asked(describePart('2x4 stud 20 long with a half inch hole through the wide face 30 from the bottom centered')), ['hole1.u.value']);
assert.deepEqual(asked(describePart('2x4 stud 40 long with a 5 inch hole through the wide face 30 from the bottom centered')), ['hole1.diameter']);
assert.throws(() => finishPart(describePart('a 2x4').draft));

// ---- follow-ups and corrections ----
const first = 'a 2x6 stud 91 1/2 long with a half inch hole through the wide face 24 from the bottom centered';
assert.equal(hole(talk(first, 'make the hole five eighths')).diameter, 0.625);
assert.equal(talk(first, 'the length is 92').draft.length, 92);
assert.equal(talk(first, 'make it 92 inches long').draft.length, 92);
assert.equal(talk(first, 'move the hole to 30').draft.features[0].u.value, 30);
assert.equal(talk(first, 'actually the hole is 36 from the top').draft.features[0].u.ref, 'max');
assert.equal(talk(first, 'add another half inch hole 24 from the top centered').draft.features.length, 2);
assert.equal(talk('a 2x6 stud', '92 long', 'put a half inch hole in it', 'through the wide face', '24 from the bottom', 'centered').questions.length, 0);
const pair = talk('2x6 stud 92 long with a half inch hole through the wide face 24 from the bottom centered and a half inch hole 24 from the top centered', 'make the hole one inch');
assert.deepEqual(asked(pair), ['pick']);
assert.equal(hole(answerQuestion(pair.draft, 'pick', 'the second one'), 1).diameter, 1);
assert.equal(hole(talk(first, 'add a one inch hole 24 from the top centered', 'make the top hole three quarter inch'), 1).diameter, 0.75);

// ---- answers, one question at a time ----
result = describePart('two by six stud with a hole');
const replies = {length: 'ninety one and a half', 'hole1.face': 'the wide one', 'hole1.u.value': '24 inches from the bottom', 'hole1.u.ref': 'bottom', 'hole1.v.value': 'centered', 'hole1.diameter': 'half an inch'};
const order = [];
while (result.questions.length) {
  const {id, ask, hint} = result.questions[0];
  assert.ok(ask && hint && id in replies, id);
  order.push(id);
  assert.ok(order.length < 10, order.join(' '));
  result = answerQuestion(result.draft, id, replies[id]);
}
assert.deepEqual(order, ['length', 'hole1.face', 'hole1.u.value', 'hole1.v.value', 'hole1.diameter']);
assert.deepEqual(finishPart(result.draft).cuts[0].at, {z: 24, y: 2.75});
result = answerQuestion(describePart('2x4 stud').draft, 'length', 'no idea');
assert.deepEqual([result.draft.length, unread(result)], [null, ['no idea']]);

// ---- the three starter parts ----
const shape = part => {
  const r = resolvePart(part);
  const cuts = r.cuts.map(c => c.type === 'hole' ? [c.type, c.through, ...Object.keys(c.at).sort().map(k => `${k}${c.at[k]}`), c.diameter] : [c.type, c.along, c.end, c.across, c.long_side, c.angle]);
  return {units: r.units, size: extent(r), cuts: cuts.map(String).sort(), stations: Object.values(stations(r)).map(axis => axis.map(s => s.value)), sizes: sizes(r).length};
};
for (const [name, text] of [
  ['side-stud', 'a two by six stud ninety one and a half long with a half inch hole through the wide face 24 inches from the bottom centered and a half inch hole 24 inches from the top centered and a half inch hole in the middle of the length centered and a one inch hole 3 inches above the middle centered'],
  ['angled-brace', 'a two by four brace twenty four inches long with both ends cut at 45'],
  ['motor-plate', 'a flat plate 3 mm thick 90 mm wide 60 mm tall with a 23 mm hole in the center four 3.4 mm holes on a 31 mm square and four 5.5 mm holes 7 mm from each edge'],
]) {
  const made = says(text, name === 'side-stud' ? [91.5, 0.5, 24, 3] : name === 'angled-brace' ? [24, 45] : [3, 90, 60, 23, 3.4, 31, 5.5, 7]);
  assert.deepEqual(asked(made), [], name);
  assert.deepEqual(shape(finishPart(made.draft)), shape(load(name)), name);
}
// Centered and from-the-top positions follow the length.
const adapted = resolvePart(finishPart(describePart('2x6 stud 90 long with a half inch hole through the wide face 24 from the top centered and a half inch hole in the middle of the length centered').draft), {length: 100});
assert.deepEqual(adapted.cuts.map(c => c.at.z), [76, 50]);

// ---- no unstated number ever appears ----
for (const text of ['a stud', 'a 2x6 with a hole', 'a plate with four holes in the corners', 'a 2x4 brace with angled ends', 'some holes in a 2x4 stud', 'a notch in a two by eight', 'plywood with a hole in the middle']) {
  const r = describePart(text);
  phrasings.push(text);
  for (const n of numbers(r.draft)) assert.ok([0, 1, 4].includes(n), `${text}: ${n}`);
  assert.ok(r.questions.length, text);
}
assert.ok(new Set(phrasings).size >= 40, String(phrasings.length));
console.log(`part describe: ok (${new Set(phrasings).size} phrasings)`);
{
  const {questions} = describePart('2x6 stud 90 long with half inch holes 20 from each end');
  for (const {ask} of questions) assert.ok(!/the hole \d/.test(ask), ask);
}
