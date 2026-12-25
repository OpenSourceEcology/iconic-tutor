import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {assemblySheets, sheetProblems} from '../web/js/assembly-sheet.js';
import {validateAssembly} from '../web/js/assembly-model.js';
import {wallAssemblies} from '../web/js/house-walls.js';
import {FAMILIES, PARTS, planSet} from '../web/js/plan-set.js';
import {houseWalls} from '../scripts/house_walls.mjs';
const walls = JSON.parse(readFileSync(new URL('../web/data/plans/walls.json', import.meta.url)));

// Every module that has a sheet or a question is in the set once, and every family is loaded.
const numbers = PARTS.flatMap(p => p.modules.map(n => `ICHL-${n}`)), known = FAMILIES.flatMap(f => [...Object.keys(f.MODULES), ...Object.keys(f.HELD ?? {})]);
assert.deepEqual([...numbers].sort(), [...known].sort());
assert.equal(new Set(numbers).size, numbers.length);
assert.equal(FAMILIES.length, readdirSync(new URL('../web/js/families/', import.meta.url)).filter(f => f.endsWith('.js')).length);

// The wall data is what the house model gives, and each panel sheet is sound and readable.
assert.deepEqual(walls, JSON.parse(JSON.stringify(houseWalls())), 'run node scripts/house_walls.mjs');
const drawn = wallAssemblies(walls);
for (const a of drawn) { assert.deepEqual(validateAssembly(a, {}), [], a.id); assert.deepEqual(sheetProblems(assemblySheets(a)), [], a.id); }
const marks = new Set(drawn.map(a => a.id.split(' ')[1]));
assert.ok(walls.panels.every(p => marks.has(p.mark) || p.mark === 'ICHL-237'));

// The outside walls close: on each floor the front and back add up to the house length, the ends to its width.
for (const level of [1, 2]) {
  const side = (face, i) => walls.panels.filter(p => p.outside && p.level === level && p.face === face).reduce((sum, p) => sum + p.size[i], 0);
  assert.deepEqual([side('front', 0), side('back', 0), side('left', 1), side('right', 1)], [528, 528, 181, 181], `level ${level}`);
}

// Seen from outside, the garage door (front to back, at the right end) keeps its hinge side; the inside view is its mirror.
const door = drawn.find(a => a.id === 'Wall W8'), xs = svg => [...svg.matchAll(/data-id="(piece-\d+)" d="M([\d.-]+) /g)].map(m => [m[1], +m[2]]);
const [near, far] = [0, 1].map(n => Object.fromEntries(xs(assemblySheets(door)[0].svg.split('</g>')[n])));
const left = door.members.find(m => m.at[0] === 0 && m.role === 'stud').id, right = door.members.find(m => m.at[0] > 46 && m.role === 'stud').id;
assert.ok(near[left] < near[right] && far[left] > far[right], 'the second view is a mirror of the first');

const set = planSet(walls), sheets = set.flatMap(p => p.items.flatMap(i => i.sheets));
assert.ok(sheets.length > 280 && sheets.every(s => s.startsWith('<svg')));
console.log(`plan set: ${sheets.length} sheets, ${drawn.length} wall panel designs`);
