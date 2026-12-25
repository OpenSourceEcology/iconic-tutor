import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {bounds, compareToHouse, contacts, cutList, cutSize, issued, makeAssembly, openContacts, validateAssembly} from '../web/js/assembly-model.js';
import {assemblySheets, sheetProblems, shopLength} from '../web/js/assembly-sheet.js';
import {checkHeld, checkModule} from '../scripts/check_family.mjs';
const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)));
const quotes = {q: {quote: 'x'}}, source = {model: 'x'};
const piece = (id, role, at, size, more = {}) => ({id, role, name: role, stock: '2x6', at, size, ...more});
const make = (members, extra = {}) => ({id: 'ICHL-000', name: 'Test', parameters: {}, joints: [], steps: [], questions: [], notes: [], members, views: [{view: 'top'}], ...extra});
const says = (assembly, text) => assert.ok(validateAssembly(assembly, quotes).some(m => m.includes(text)), `${text}: ${validateAssembly(assembly, quotes)}`);

const plate = piece('plate', 'plate', [0, 0, 0], [96, 5.5, 1.5]), stud = piece('stud', 'stud', [0, 0, 1.5], [1.5, 5.5, 90]);
const nailed = {between: ['stud', 'plate'], fastener: '3 in nail', count: '2', quote: 'q'};
assert.deepEqual(validateAssembly(make([plate, stud], {joints: [nailed]}), quotes), []);

// Touching pieces are found by face, and need an answer or a question.
assert.equal(contacts(make([plate, stud])).length, 1);
assert.equal(contacts(make([plate, piece('far', 'stud', [0, 0, 2], [1.5, 5.5, 90])])).length, 0);
assert.equal(contacts(make([plate, piece('corner', 'stud', [96, 5.5, 0], [1.5, 5.5, 90])])).length, 0, 'an edge is not a face');
says(make([plate, stud]), 'nothing says how they are fastened');
assert.equal(openContacts(make([plate, stud], {questions: [{between: ['plate', 'stud'], ask: 'a', why: 'b'}]})).length, 0);
assert.equal(openContacts(make([plate, stud], {questions: [{between: [['plate', 'plate'], ['stud', 'plate']], ask: 'a', why: 'b'}]})).length, 0, 'one question, several joints');
says(make([plate, stud], {joints: [{...nailed, quote: 'made-up'}]}), 'needs a fastener and a quote');
says(make([plate, stud], {joints: [{...nailed, count: undefined}]}), 'no count or spacing');
says(make([plate, stud], {joints: [nailed], steps: [{text: 'Nail it.', quote: 'made-up'}]}), 'needs a quote');
says(make([plate, piece('inside', 'plate', [10, 0, 1], [20, 5.5, 1.5])], {joints: [{...nailed, between: ['plate', 'plate']}]}), 'same space');
says(make([plate, {...stud, id: 'plate'}]), 'Two pieces are called');
says(make([piece('flat', 'plate', [0, 0, 0], [96, 5.5, 0])]), 'no thickness');
says(make([piece('nan', 'plate', [0, 0, NaN], [96, 5.5, 1.5])]), 'not a number');
says(make([plate], {parameters: {length: {label: 'Length', value: 96, min: 48, max: 120}}}), 'no source');
assert.ok(!issued(make([plate], {questions: [{ask: 'a', why: 'b'}]})) && issued(make([plate])));

// The comparison with the house notices a moved, resized, missing, extra or reshaped piece.
const drawn = [{size: [96, 5.5, 1.5], at: [10, 20, 30]}, {size: [1.5, 5.5, 90], at: [10, 20, 31.5]}], origin = [10, 20, 30];
assert.ok(compareToHouse(make([plate, stud]), drawn, origin).match);
for (const members of [[plate], [plate, stud, {...stud, id: 's2', at: [24, 0, 1.5]}], [plate, {...stud, at: [0.25, 0, 1.5]}], [plate, {...stud, size: [1.5, 5.5, 89.75]}]]) assert.ok(!compareToHouse(make(members), drawn, origin).match);
const taper = {id: 't', role: 'taper', name: 'Taper', stock: '2x6', along: 'x', from: 0, thickness: 1.5, outline: [[0, 0], [100, 0], [100, 5]]};
const slope = [{size: [1.5, 100, 5], at: [0, 0, 0], fill: .5, along: 'x', outline: [[100, 0], [0, 0], [100, 5]]}];
assert.deepEqual(bounds(taper), {min: [0, 0, 0], max: [1.5, 100, 5]});
assert.ok(compareToHouse(make([taper]), slope).match);
assert.ok(!compareToHouse(make([{...taper, outline: [[0, 0], [100, 0], [0, 5]]}]), slope).match, 'a taper the wrong way round');

assert.deepEqual(cutList(make([plate, stud, {...stud, id: 's2'}, {...stud, id: 's3', size: [1.5, 5.5, 80]}])).map(r => [r.mark, r.qty]), [['A', 1], ['B', 2], ['C', 1]]);
assert.deepEqual([47.25, 48, 189, 528, 143.99].map(shopLength), ['47 1/4″', '4′-0″', '15′-9″', '44′-0″', '12′-0″']);
assert.ok(sheetProblems([{labels: [{x: 100, y: 100, w: 50, h: 10, text: 'a'}, {x: 120, y: 105, w: 50, h: 10, text: 'b'}, {x: 1060, y: 100, w: 50, h: 10, text: 'c'}]}]).length === 2);
const hostile = assemblySheets(make([{...plate, name: '<img src=x onerror=alert(1)>'}]))[1].svg;
assert.ok(hostile.includes('&lt;img') && !hostile.includes('<img'));
assert.ok(assemblySheets(make([plate], {questions: [{ask: 'Which?', why: 'b'}]}))[0].svg.includes('Do not build'));

assert.equal(checkHeld({MODULES: {a: {}}, HELD: {a: {name: 'A', questions: [{ask: 'x', why: 'y'}]}, b: {name: 'B', questions: []}, c: {name: 'C', questions: [{ask: 'x'}]}}}).length, 3);

// Shaped pieces are checked by shape: a post through a wedge is caught, one in the empty corner beside it is not.
const wedge = {id: 'w', role: 'taper', name: 'Wedge', stock: '2x6', along: 'x', from: 0, thickness: 1.5, outline: [[0, 0], [100, 0], [100, 40]]};
const clash = at => validateAssembly(make([wedge, piece('post', 'post', at, [1.5, 5.5, 8])]), quotes).filter(m => m.includes('same space')).length;
assert.equal(clash([0, 90, 10]), 1);
assert.equal(clash([0, 5, 30]), 0);

// The cut list prints every size the stock does not already set.
assert.deepEqual([cutSize('2x6', [96, 5.5, 1.5]), cutSize('2x10', [1.5, 4, 9.25]), cutSize('2x6', [1.5, 5, 60]), cutSize('3/4 OSB', [48, 96, .75])], [[96], [4], [5, 60], [48, 96]]);

// Bought parts are listed apart from the cut list, and only parts that arrive together skip the joint.
const frameParts = [piece('left', 'unit', [0, 0, 0], [1, 4, 80], {bought: true}), piece('head', 'unit', [0, 0, 80], [30, 4, 1], {bought: true})];
says(make(frameParts), 'nothing says how they are fastened');
assert.deepEqual(validateAssembly(make(frameParts.map(m => ({...m, unit: 'door'}))), quotes), []);
const buying = assemblySheets(make(frameParts)).map(x => x.svg).join('');
assert.ok(buying.includes('BUY. DO NOT CUT') && !buying.includes('CUT LIST'));

// From below, left and right swap. An opening is drawn at its own size.
const across = view => assemblySheets(make([piece('long', 'plate', [0, 0, 0], [96, 5.5, 1.5]), piece('mark', 'block', [0, 20, 0], [6, 5.5, 1.5])], {views: [{view}]}))[0].svg.match(/data-id="mark" d="M([\d.-]+)/)[1];
assert.ok(Number(across('top')) < Number(across('bottom')));
assert.ok(assemblySheets(make([plate], {views: [{view: 'front', openings: [{from: [-1, 0], to: [97, 10]}]}]}))[0].svg.includes('data-opening'));

// Every family module: matches the house, holds at its limits, prints cleanly.
const kept = read('library/ichl/house/quotes.json');
for (const file of readdirSync(new URL('../web/js/families/', import.meta.url)).filter(f => f.endsWith('.js'))) {
  const family = await import(`../web/js/families/${file}`);
  assert.equal(`${family.KEY}.js`, file);
  assert.deepEqual(checkHeld(family), []);
  for (const id of Object.keys(family.MODULES)) assert.deepEqual(checkModule(family, id, kept).problems, [], `${id} in ${file}`);
}
console.log('assembly: ok');
