import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {START, END, inches, promptFor, readDraft, wikitext, talkURL, boxPart} from '../web/js/kickoff-core.js';
import {validatePart, partVolume, resolvePart, freecadMacro} from '../web/js/part-model.js';
const dir = new URL('../web/data/kickoff/', import.meta.url), load = n => JSON.parse(readFileSync(new URL(n, dir)));
const {parts} = load('parts.json'), modules = load('modules.json').map(m => load(m.id + '.json')), box = parts[0];

for (const [text, value] of [['3 5/8', 3.625], ['3-5/8"', 3.625], ['5/8', .625], ['.156', .156], ['2.5 in', 2.5], ['3 1/0', null], ['about 3', null], ['', null], ['0', null], ['-2', null]])
  assert.equal(inches(text), value, text);

let longest = 0;
for (const item of [...parts, ...modules]) {
  const prompt = promptFor(item);
  longest = Math.max(longest, prompt.length);
  assert(item.wiki_page && item.open.length, item.id);
  for (const k of item.known) assert(k.text && k.source.title && /^https?:/.test(k.source.url), item.id + ' has a fact without a source');
  assert(prompt.includes(START) && prompt.includes(END) && !/undefined|\[object/.test(prompt), item.id);
  assert(new URL(talkURL(item)).searchParams.get('title').startsWith('Talk:'));
}
assert(longest < 9000, 'longest prompt is ' + longest);
assert(promptFor(box, {width: '2 1/4'}).includes('Width of the box body: 2.25 in, measured by this person'));

const chat = `Sure! Here is the draft:\n\`\`\`\n**${START}**\n- **ABOUT:** Electrical box\nBY: Sam\n* MEASURED: The body is 2 1/4 in wide | how: caliper, P005 box\nSEEN: Boxes sit flush | where: Seed Eco-Home 4\nSOURCE: 18 cu in | link: [page](https://example.org/a_b)\nOPINION: Add a photo\nOPEN: What is the ear thickness?\n${END}\n\`\`\`\nAnything else?`;
const draft = readDraft(chat);
assert.deepEqual([draft.problems, draft.warnings, draft.by, draft.rows.length], [[], [], 'Sam', 5]);
const wiki = wikitext(box, draft);
for (const t of ['== Contribution:', '(<nowiki>caliper, P005 box</nowiki>)', '[https://example.org/a_b Source]', '~~~~']) assert(wiki.includes(t), t);

// Common chatbot decorations around headers and trailing punctuation after links.
const decorated = readDraft(`--- OSE Wiki Draft: ---\nBY: Sam\nSOURCE: Spec sheet | link: [pdf](https://example.org/spec.pdf).\nSOURCE: Bare url | link: https://example.org/page.\n=== End of Draft ===`);
assert.deepEqual(decorated.problems, []);
assert.deepEqual(decorated.warnings, []);
assert.deepEqual(decorated.rows.map(r => r.proof), ['https://example.org/spec.pdf', 'https://example.org/page']);

const problems = body => readDraft(`${START}\nBY: Sam\n${body}\n${END}`);
assert.match(problems('MEASURED: 3 in deep').problems[0], /how it was measured/);
assert.match(problems('SOURCE: x | link: javascript:alert(1)').problems[0], /web address/);
assert.match(problems('The box is 3 in deep').problems[0], /not understood/);
assert.match(problems('OPINION: make it 3 in deep').warnings[0], /size in a suggestion/);
assert.match(readDraft('hello').problems[0], /Paste the part/);
assert.match(readDraft(`${START}\nBY: name to show\nOPEN: x\n${END}`).problems[0], /name after BY/);
assert.match(readDraft(`${START}\nBY: Sam\nOPEN: x`).warnings[0], /all of it was pasted/);
assert.throws(() => wikitext(box, problems('MEASURED: 3 in deep')));
const hostile = wikitext(box, problems('OPEN: </nowiki>{{delete}} <script>'));
assert(!hostile.includes('</nowiki>{{') && !hostile.includes('<script>'));

// Made-up sizes, chosen only to exercise the shape. They are not the size of any real box.
const sizes = {width: '2', height: '3', depth: '3', wall: '0.1', face_height: '4', ear: '0.1', spacing: '2.6', hole: '0.1', boss_width: '0.4', boss_height: '0.3'};
const made = boxPart(box, sizes);
assert.deepEqual(validatePart(made.part), []);
const solid = 2 * 3 * 3 + 2 * 1 * .1 - ((1.8 * 2.8 - 2 * .4 * .3) * 2.9) - 2 * Math.PI * .05 ** 2 * 2.9;
assert(Math.abs(partVolume(resolvePart(made.part)) - solid) < .01, `${partVolume(resolvePart(made.part))} ${solid}`);
assert(Math.abs(made.volume - (1.8 * 2.8 - .24) * 2.9) < 1e-9 && freecadMacro(made.part).includes('FCStd'));
assert.deepEqual(boxPart(box, {...sizes, wall: ''}).missing.map(m => m.id), ['wall']);
assert(readdirSync(dir).length === modules.length + 2);
console.log(`kickoff: ${parts.length} parts, ${modules.length} modules, longest prompt ${longest} characters`);
