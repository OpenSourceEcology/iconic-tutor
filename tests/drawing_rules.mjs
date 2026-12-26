import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sheetProblems} from '../web/js/assembly-sheet.js';
import {applyRules, calloutText, ruleWords, rulesProblems, sameRule, suggest, suggestCallout, withId} from '../web/js/drawing-rules.js';
import {decimalLength, edgeAt, pieceAt, rulesSheet} from '../web/js/drawing-rules-sheet.js';
import {exteriorWall24, interiorWall4, withBlocks} from '../web/js/drawing-samples.js';
import {wallAssemblies} from '../web/js/house-walls.js';
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const set = read('../web/data/annotations/wall-panel.json'), walls = wallAssemblies(read('../web/data/plans/walls.json'));
const wall = mark => walls.find(a => a.id === `Wall ${mark}`), inside = interiorWall4(), outside = exteriorWall24(wall('W16'));
const values = (a, s = set) => new Set(applyRules(s, a).dims.map(d => Math.round((d.b - d.a) * 1000) / 1000));
const texts = (a, s = set) => applyRules(s, a).callouts.map(c => calloutText(c, decimalLength));

assert.deepEqual(rulesProblems(set), []);

// One rules file gives the sizes printed on both of the drawings it was modelled on.
const has = (a, list) => { const got = values(a); for (const v of list) assert.ok(got.has(v), `${a.id} is missing ${v}: ${[...got]}`); };
has(inside, [48, 7.75, 10.75, 20.625, 104.625, 118.375, 13.75, 14.5, 82.5, 32, 2.25, 3.5, 9.133, 5.25, 11.625, .375]);
has(outside, [47.25, 96, 22, 5.5, .5, .75, 10.375, 42.5, 107.625, 13.75, 14.5, 8.25, 3.5, 9.75, 19.75]);

// What Interiorwall4 lacks: which face the beadboard is on. It is labeled once, in the view that looks at it.
assert.ok(!texts(inside).some(t => /Beadboard.*far side/.test(t)) && texts(inside).includes('Beadboard, 48″ × 96″, on this side'), texts(inside).join(' | '));
assert.equal(texts(outside).filter(t => /^OSB.*on this side$/.test(t)).length, 1);

// Rules that take something off.
const plus = (...rules) => ({...set, rules: [...set.rules, ...rules]}), without = id => ({...set, rules: set.rules.filter(r => r.id !== id)});
for (const a of [inside, outside, ...walls]) { const parts = applyRules(set, a).callouts.flatMap(c => c.parts); assert.equal(new Set(parts).size, parts.length, `${a.id} labels a piece twice`); }
assert.ok(texts(inside, without('label-once')).some(t => /Beadboard.*far side/.test(t)), 'without the rule both views label the sheet');
const again = {id: 'again', kind: 'callout', view: 'rear', of: {roles: ['stud']}, text: '{name}'};
assert.equal(applyRules(plus(again), outside).absent.find(a => a.rule === 'again').why, 'already labeled in another place');
const noBlocks = {id: 'no-blocks', kind: 'skip', what: 'callout', of: {roles: ['block']}}, bare = applyRules(plus(noBlocks), outside);
assert.ok(!bare.callouts.some(c => c.rule === 'label-blocks') && bare.held['no-blocks'] > 0 && !bare.unlabeled.length);
assert.deepEqual(applyRules(plus({...noBlocks, view: 'rear'}), outside).callouts, applyRules(set, outside).callouts, 'a rule for the back leaves the front alone');
const noDims = applyRules(plus({...noBlocks, what: 'dimension'}), outside), blocks = new Set(outside.members.filter(m => m.role === 'block').map(m => m.id));
assert.ok(!noDims.dims.some(d => d.rules.some(r => r.startsWith('block'))) && noDims.dims.some(d => d.rules.includes('frame-width')) && noDims.absent.some(a => a.rule === 'block-up'));
assert.ok(!noDims.dims.some(d => d.parts.every(id => blocks.has(id))));
const rearWidth = {id: 'rear-width', kind: 'size', view: 'rear', axis: 'x', side: 'below', of: {group: 'frame'}}, sizeOnce = {id: 'size-once', kind: 'once', what: 'dimension'};
const from = (rules, id) => applyRules(plus(...rules), outside).dims.filter(d => d.rules.includes(id)).length;
assert.deepEqual([from([rearWidth], 'rear-width'), from([rearWidth, sizeOnce], 'rear-width'), from([rearWidth, sizeOnce], 'frame-width')], [1, 0, 1]);
assert.equal(ruleWords(noBlocks, outside), 'Do not label blocks'); assert.equal(ruleWords(set.rules.at(-1)), 'Label each piece in one place only');
assert.deepEqual(rulesProblems(plus(noBlocks, sizeOnce)), []);
assert.equal(rulesProblems(plus({id: 'a', kind: 'skip', what: 'everything', of: {roles: ['stud']}}, {id: 'b', kind: 'skip', what: 'callout'}, {...noBlocks, view: 'top'})).length, 3);

assert.ok(texts(inside).includes('2 × Block, 2x4, 9.133″ up, this side, cut 7.75″ and 2.25″'), 'a short block keeps its real length');
assert.ok(texts(wall('W12')).includes('2 × Header board, 2x12, 45″'), 'boards face to face are counted together');

// More blocks: labeled and dimensioned with no change to the rules.
const more = withBlocks(withBlocks(wall('W16'), 48, 'front'), 72, 'back'), count = a => texts(a).filter(t => /Block/.test(t));
assert.equal(count(wall('W16')).length, 2);
assert.equal(count(more).length, 4);
assert.ok(count(more).some(t => t.includes('48″ up, this side')) && count(more).some(t => t.includes('72″ up, far side')));
assert.ok(values(more).has(48) && values(more).has(72));
assert.equal(withBlocks(wall('W16'), 10, 'back'), null, 'a row that runs into another row is refused');
assert.ok(withBlocks(inside, 40).members.every(m => !m.id.startsWith('added') || m.at[0] + m.size[0] <= 10.75 || m.at[0] >= 42.75), 'no blocks across the door');

// Every block in every real wall is labeled, and nothing on any sheet overlaps or runs off.
const cases = [...walls.filter(a => a.id.startsWith('Wall')), inside, outside, more, withBlocks(outside, 48)];
for (const a of cases) {
  const named = new Set(applyRules(set, a).callouts.flatMap(c => c.parts));
  assert.ok(a.members.every(m => m.role !== 'block' || named.has(m.id)), a.id);
  assert.deepEqual(applyRules(set, a).unlabeled, [], a.id);
  for (const length of [undefined, decimalLength]) { const {pages} = rulesSheet(a, set, {length}); assert.deepEqual(sheetProblems(pages), [], a.id); for (const p of pages) assert.ok(p.places[0].k > 3, `${a.id} is drawn too small: ${p.places[0].k}`); }
}

// Two clicks become a rule about the kind of piece, and the rule carries to a wall it was not made on.
const w = wall('W16'), byX = (a, role) => a.members.filter(m => m.role === role).sort((p, q) => p.at[0] - q.at[0]), [s1, s2] = byX(w, 'stud'), low = w.members.find(m => m.role === 'block' && m.at[2] < 12), plate = w.members.find(m => m.role === 'bottom_plate');
const click = (m, axis, edge) => ({part: m.id, axis, edge}), one = rule => ({...set, rules: [withId(rule, {rules: []})]});
const bay = suggest(w, 'front', click(s2, 'x', 'min'), click(s1, 'x', 'max'))[0];
assert.equal(ruleWords(bay, w), 'Clear space between studs');
assert.deepEqual([...values(wall('P3'), one(bay))].sort(), [...values(wall('P3'), {...set, rules: set.rules.filter(r => r.id === 'bays')})].sort());
const rise = suggest(w, 'front', click(plate, 'z', 'min'), click(low, 'z', 'min'));
assert.equal(ruleWords(rise[0], w), 'Bottom of the whole frame to bottom of every block');
assert.deepEqual([...values(more, one(rise[0]))].sort((a, b) => a - b), [9.75, 19.75, 48, 72]);
assert.deepEqual([...values(more, one(rise[1]))], [9.75], 'the narrower choice stays with the first row');
assert.equal(ruleWords(suggest(w, 'front', click(plate, 'x', 'min'), click(plate, 'x', 'max'))[0], w), 'Width of the whole frame');
assert.deepEqual(suggest(w, 'front', click(s1, 'x', 'min'), click(plate, 'z', 'min')), []);
assert.ok(!JSON.stringify([bay, ...rise]).match(/\d+\.\d+/), 'no measurement is stored in a rule');
assert.deepEqual(applyRules(one(suggestCallout(w, 'front', low.id)[0]), more).callouts.flatMap(c => c.parts).length, more.members.filter(m => m.role === 'block').length);
assert.ok(sameRule({id: 'a', side: 'left', kind: 'x'}, {id: 'b', side: 'right', kind: 'x'}));

// A rule with nothing to measure says so.
const absent = applyRules(set, wall('W1')).absent;
assert.ok(absent.some(a => a.rule === 'opening-height' && a.why === 'no head'));

// A click finds the edge under it, also in the mirrored back view.
for (const page of rulesSheet(outside, set).pages) for (const p of page.places.filter(p => p.view !== 'side')) {
  const m = byX(outside, 'stud')[1], h = m.at[0], x = p.dx + (p.flip ? p.h1 - h : h - p.h0) * p.k, y = p.dy + (p.v1 - 60) * p.k, hit = edgeAt(outside, page.places, x + (p.flip ? -1 : 1), y);
  assert.deepEqual([hit.view, hit.axis, hit.edge, hit.part], [p.view, 'x', 'min', m.id]);
}
// In side view, pieceAt prefers a narrow block over a wider stud behind it along Y/Z.
{
  const page = rulesSheet(outside, set).pages[0], side = page.places.find(p => p.view === 'side');
  const block = outside.members.find(m => m.role === 'block');
  const cx = side.dx + (block.at[1] + block.size[1] / 2 - side.h0) * side.k;
  const cy = side.dy + (side.v1 - (block.at[2] + block.size[2] / 2)) * side.k;
  assert.deepEqual(pieceAt(outside, page.places, cx, cy), {view: 'side', part: block.id});
}

// Files from other people are checked before they are used.
assert.ok(rulesProblems({}).length && rulesProblems({...set, rules: [{id: 'a', kind: 'size', view: 'front', axis: 'y', side: 'left', of: {roles: ['stud']}}]}).length);
assert.ok(rulesProblems({...set, rules: [{id: 'a', kind: 'callout', view: 'front', of: {roles: ['stud']}, text: 'Stud 104.625″'}]})[0].includes('holds a size'));
assert.ok(rulesProblems({...set, rules: [{id: 'a', kind: 'size', view: 'constructor', axis: 'x', side: 'below', of: {roles: ['stud']}}]}).length);
console.log(`drawing rules: ${cases.length} walls from one file of ${set.rules.length} rules`);
