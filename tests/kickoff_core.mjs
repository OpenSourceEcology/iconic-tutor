import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {START, END, boxPart, collect, hasWork, inches, promptFor, readDraft as readFor, schemaFile, schemaOf, schemaWork, talkURL, wikitext as wikiFor} from '../web/js/kickoff-core.js';
import {schemaFileName, uploadURL} from '../web/js/wiki-file.js';
import {validatePart, partVolume, resolvePart, freecadMacro} from '../web/js/part-model.js';
const dir = new URL('../web/data/kickoff/', import.meta.url), load = n => JSON.parse(readFileSync(new URL(n, dir)));
const {parts} = load('parts.json'), modules = load('modules.json').map(m => load(m.id + '.json')), box = parts[0], schemas = load('schemas.json');
const readDraft = (text, id) => readFor(text, schemas, id), FILE = 'ICHL_box_schema_sam_122626.json', wikitext = (item, draft) => wikiFor(item, schemas, collect([draft]), FILE);

for (const [text, value] of [['3 5/8', 3.625], ['3-5/8"', 3.625], ['5/8', .625], ['.156', .156], ['2.5 in', 2.5], ['3 1/0', null], ['about 3', null], ['', null], ['0', null], ['-2', null]])
  assert.equal(inches(text), value, text);

let longest = 0;
for (const item of [...parts, ...modules]) {
  for (const r of [...item.known, ...item.open]) assert(r.text && schemaOf(schemas, r.field), item.id + ' has a line that belongs to no schema');
  assert(item.wiki_page && item.open.length, item.id);
  for (const k of item.known) assert(k.text && k.source.title && /^https?:/.test(k.source.url), item.id + ' has a fact without a source');
  for (const id of [...schemas.map(s => s.id), 'all']) {
    const prompt = promptFor(item, schemas, id);
    if (item.id.startsWith('ICHL-')) {
      const scope = item.known.find(k => k.field === 'boundary')?.text;
      assert(scope && !scope.endsWith('…') && prompt.includes(scope), item.id + ' needs its full registry scope');
      assert(prompt.includes('operator has never built') && prompt.includes('actual images in sequence'));
      if (id !== 'module') for (const term of ['schema instance', 'Python compiler', 'code validator', 'output validator', 'ICHL-015', 'gallery']) assert(prompt.includes(term), term);
    }
    longest = Math.max(longest, prompt.length);
    assert(prompt.includes(START) && prompt.includes(END) && !/undefined|\[object/.test(prompt), item.id + ' ' + id);
    if (item.id.startsWith('ICHL-')) assert(hasWork(item, schemas, id) && schemaWork(item, schemas, id).open.length + schemaWork(item, schemas, id).known.length, item.id + ' has nothing to do for ' + id);
  }
  assert(new URL(talkURL(item)).searchParams.get('title').startsWith('Talk:'));
}
assert.equal(schemas.length, 12, 'the module itself and the eleven schemas');
assert(longest < 16000, 'longest prompt is ' + longest);
assert(promptFor(box, schemas, 'geometry', {measured: {width: '2 1/4'}}).includes('Width of the box body: 2.25 in, measured by this person'));

const chat = `Sure! Here is the draft:\n\`\`\`\n**${START}**\n- **ABOUT:** Electrical box\nBY: Sam\n* **MEASURED [dimensions]:** The body is 2 1/4 in wide | how: caliper, P005 box\nSEEN [neighbors]: Boxes sit flush | where: Seed Eco-Home 4\nSOURCE [materials]: 18 cu in | link: [page](https://example.org/a_b)\nOPINION (What): Add a photo\nOPEN [Dimensions]: What is the ear thickness?\n${END}\n\`\`\`\nAnything else?`;
const draft = readDraft(chat);
assert.deepEqual([draft.problems, draft.warnings, draft.by, draft.rows.map(r => r.field)], [[], [], 'Sam', ['dimensions', 'neighbors', 'materials', 'what', 'dimensions']]);
const wiki = wikitext(box, draft);
for (const t of ['== Contribution:', '(<nowiki>caliper, P005 box</nowiki>)', '[https://example.org/a_b Source]', '~~~~']) assert(wiki.includes(t), t);
assert(wiki.includes(`[[Media:${FILE}]]`) && wiki.indexOf("'''Parametric CAD Geometry'''") < wiki.indexOf("'''Interface Specifications'''"));

// Common chatbot decorations around headers and trailing punctuation after links.
const decorated = readDraft(`--- OSE Wiki Draft: ---\nBY: Sam\nSOURCE: Spec sheet | link: [pdf](https://example.org/spec.pdf).\nSOURCE: Bare url | link: https://example.org/page.\n=== End of Draft ===`, 'bom');
assert.deepEqual(decorated.problems, []);
assert.equal(decorated.warnings.length, 2); assert(decorated.rows.every(r => r.field === 'materials'), 'a line with no field goes to the schema the chat was about');
assert.deepEqual(decorated.rows.map(r => r.proof), ['https://example.org/spec.pdf', 'https://example.org/page']);

const problems = body => readDraft(`${START}\nBY: Sam\n${body}\n${END}`);
assert.match(problems('MEASURED: 3 in deep').problems[0], /how it was measured/);
assert.match(problems('SOURCE: x | link: javascript:alert(1)').problems[0], /web address/);
assert.match(problems('The box is 3 in deep').problems[0], /not understood/);
assert.match(problems('OPINION [dimensions]: make it 3 in deep').warnings[0], /size in a suggestion/);
assert.match(readDraft('hello').problems[0], /Paste the part/);
assert.match(readDraft(`${START}\nBY: name to show\nOPEN: x\n${END}`).problems[0], /name after BY/);
assert.match(readDraft(`${START}\nBY: Sam\nOPEN: x`).warnings[0], /all of it was pasted/);
assert.throws(() => wikitext(box, problems('MEASURED: 3 in deep')));
const hostile = wikitext(box, problems('OPEN: </nowiki>{{delete}} <script>'));
assert(!hostile.includes('</nowiki>{{') && !hostile.includes('<script>'));

// The water meter chat of December 2026: the chatbot had a person read OSE's own slide aloud, then ended in loose notes.
const meter = load('ICHL-011.json'), first = promptFor(meter, schemas, 'geometry');
assert(/plain text: https:\/\/raw\.githubusercontent\.com\/OpenSourceEcology\/wiki-linked-documents\/HEAD\/google-documents\/presentation\/\S+\.txt/.test(first));
assert(/open the sources and look for answers/.test(first) && /Never ask the person to look up, read out or confirm/.test(first) && /eleven schemas/.test(first));
assert(!first.includes('[joints]') && promptFor(meter, schemas, 'connections').includes('screwing down 1.5 turns') && !first.includes('screwing down 1.5 turns'), 'a chat gets only its own schema');
for (const term of ['municipal water-service tap', 'downstream water distribution', 'water meter itself', 'orientation and service access', 'Seed_Eco-Home_4_Data_Collection#Water', 'frame IDs', 'WITHOUT WAITING']) assert(first.includes(term), term);
assert.equal(first.match(/https:\/\/photos\.app\.goo\.gl\//g).length, 2);
assert(!first.includes('Do not draw'));
const geometry = readDraft(`${START}\nBY: Sam\nSEEN [parts]: made-up piece | where: made-up build\n${END}`, 'geometry'), joints = readDraft(`${START}\nBY: Sam\nOPEN [joints]: made-up question\nSEEN [parts]: made-up piece | where: made-up build\n${END}`, 'connections');
const sum = collect([geometry, joints, readDraft('half a draft')]), file = schemaFile(meter, schemas, sum, new Date('2026-12-26T12:00:00Z'));
assert.deepEqual([sum.by, sum.rows.length], ['Sam', 2], 'the same line from two chats is kept once');
assert.deepEqual([file.schema, file.module.id, file.date, Object.keys(file.schemas).length], ['ose.module-schemas/1', 'ICHL-011', '2026-12-26', 12]);
assert.deepEqual(file.schemas.geometry.added, [{field: 'parts', kind: 'seen', text: 'made-up piece', where: 'made-up build'}]);
assert(file.schemas.geometry.known.length && file.schemas.icons.questions.length && file.schemas.connections.added[0].kind === 'open');
assert(promptFor(meter, schemas, 'geometry', {added: sum.rows.slice(0, 1)}).includes('- SEEN [parts]: made-up piece | where: made-up build'));
assert.equal(schemaFileName(meter.name, 'Marcin J.', new Date(2026, 7, 7)), 'ICHL_water_meter_schema_marcin_j_080726.json');
assert.equal(new URL(uploadURL(FILE)).searchParams.get('wpDestFile'), FILE);

// Made-up sizes, chosen only to exercise the shape. They are not the size of any real box.
const sizes = {width: '2', height: '3', depth: '3', wall: '0.1', face_height: '4', ear: '0.1', spacing: '2.6', hole: '0.1', boss_width: '0.4', boss_height: '0.3'};
const made = boxPart(box, sizes);
assert.deepEqual(validatePart(made.part), []);
const solid = 2 * 3 * 3 + 2 * 1 * .1 - ((1.8 * 2.8 - 2 * .4 * .3) * 2.9) - 2 * Math.PI * .05 ** 2 * 2.9;
assert(Math.abs(partVolume(resolvePart(made.part)) - solid) < .01, `${partVolume(resolvePart(made.part))} ${solid}`);
assert(Math.abs(made.volume - (1.8 * 2.8 - .24) * 2.9) < 1e-9 && freecadMacro(made.part).includes('FCStd'));
assert.deepEqual(boxPart(box, {...sizes, wall: ''}).missing.map(m => m.id), ['wall']);
assert(readdirSync(dir).length === modules.length + 3);
console.log(`kickoff: ${parts.length} parts, ${modules.length} modules, longest prompt ${longest} characters`);
