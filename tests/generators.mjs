import assert from 'node:assert/strict';
import {entries, coverage, preview, replay} from '../web/js/generator-core.js';
import {PARTS} from '../web/js/plan-set.js';

assert.deepEqual(entries.map(e => e.id).sort(), PARTS.flatMap(p => p.modules.map(n => 'ICHL-' + n)).sort());
for (const entry of entries) {
  const row = coverage(entry);
  if (!entry.reference) {
    assert.equal(row.status, 'Held');
    assert.ok(row.questions);
    assert.throws(() => preview(entry, {}));
    continue;
  }
  const {sheets, problems} = preview(entry, entry.reference.values);
  assert.equal(row.status, 'Drawn');
  assert.ok(sheets.length && sheets.every(s => s.svg.includes('Do not build')));
  assert.deepEqual(problems, []);
}
const roof = entries.find(e => e.id === 'ICHL-268');
const record = {schema: 'ose.generator-case/1', family: roof.family.KEY, id: roof.id,
  values: {...roof.reference.values, spacing: 16}, expected: 'Check closer joist spacing.'};
const result = replay(record);
assert.notDeepEqual(result.assembly.members, roof.reference.members);
assert.deepEqual(result.problems, []);
assert.deepEqual(replay({...record, expectedPieces: result.assembly.members.length}).problems, []);
assert.match(replay({...record, expectedPieces: 1}).problems.join(), /Expected 1/);
for (const values of [{}, {...record.values, spacing: 0}, {...record.values, spacing: '16'}, {...record.values, other: 1}])
  assert.throws(() => replay({...record, values}));
const toggle = entries.find(e => e.id === 'ICHL-272');
assert.throws(() => preview(toggle, {...toggle.reference.values, front_door: 0.5}));
console.log('Generator catalog, review sheets and case replay passed.');
