// Check a module family and draw its sheets.
//   node scripts/check_family.mjs light-frame-panel [ICHL-269]
// Compares each module's reference build with the pieces OSE drew for the Maysville house, moves every parameter to
// its limits, and writes the sheets to reports/modules/<family>/<id>-<page>.svg.
import {mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {compareToHouse, issued, makeAssembly, validateAssembly} from '../web/js/assembly-model.js';
import {assemblySheets, sheetProblems} from '../web/js/assembly-sheet.js';

const root = new URL('../', import.meta.url), read = path => JSON.parse(readFileSync(new URL(path, root)));
const house = read('library/ichl/house/sh4-members.json');
export const solidsFor = pattern => house.objects.filter(o => new RegExp(pattern, 'i').test(o.path.join(' / '))).flatMap(o => o.solids);

// The words a claim and its quote share. A wrong quote id shows up as a pair about different things.
const SMALL = new Set('the and for with from that this each every all then not into out over under before after when where use put set one two three four are its has'.split(' '));
const stems = text => new Set((text.normalize('NFKC').replace(/⁄/g, '/').toLowerCase().match(/[a-z]{3,}|\d+(?:\.\d+)?/g) ?? []).filter(w => !SMALL.has(w)).map(w => w.replace(/(ing|ed|es|s|e)$/, '')));
const compared = (assembly, quotes) => [...[...assembly.steps, ...assembly.materials].map(s => [s.text, s.quote]), ...assembly.joints.map(j => [[j.fastener, j.count, j.spacing].filter(Boolean).join(' '), j.quote, j.also])]
  .filter(([, id]) => quotes[id]).map(([text, id, also]) => {
    const a = stems(text), b = stems(`${quotes[id].quote} ${quotes[also]?.quote ?? ''}`);
    return {text, id, says: quotes[id].quote, of: a.size, same: [...a].filter(w => b.has(w)).length};
  });
const unlike = c => c.same < Math.min(2, c.of);
export const unlikeQuotes = (assembly, quotes) => compared(assembly, quotes).filter(unlike).map(c => `"${c.text}" cites ${c.id}, which says "${c.says}". Wrong quote? Use OSE's own words for the claim.`);
// Less than half the claim's words are in its quote. Often only a rewording, so it is for a person to read, not a failure.
export const looseQuotes = (assembly, quotes) => compared(assembly, quotes).filter(c => !unlike(c) && c.same * 2 < c.of).map(c => `"${c.text}" cites ${c.id}: "${c.says}"`);

export function checkModule(family, id, quotes) {
  const module = family.MODULES[id], problems = [], reference = makeAssembly(family, id);
  problems.push(...validateAssembly(reference, quotes));
  if (problems.length) return {problems, reference};
  problems.push(...unlikeQuotes(reference, quotes));
  if (module.house) {
    const solids = solidsFor(module.house.objects).filter(s => !module.house.only || module.house.only(s));
    const result = compareToHouse(reference, solids, module.house.origin);
    if (!solids.length) problems.push('Nothing in the house model matches house.objects.');
    for (const s of result.missing.slice(0, 6)) problems.push(`Not generated: ${s.size.join(' × ')} at ${s.at.join(', ')}`);
    for (const m of result.extra.slice(0, 6)) problems.push(`Not in the house model: ${m}`);
    if (!result.match) problems.push(`${result.same} pieces match, ${result.missing.length} missing, ${result.extra.length} extra.`);
  } else if (!module.unmodeled) problems.push('It needs house, or unmodeled with the reason there is nothing to compare with.');
  const cases = [['reference', {}]];
  for (const [name, p] of Object.entries(module.parameters)) for (const end of ['min', 'max']) if (p[end] !== p.value) cases.push([`${name} = ${p[end]}`, {[name]: p[end]}]);
  for (const [label, values] of cases) {
    let made;
    try { made = makeAssembly(family, id, values); } catch (error) { problems.push(`${label}: ${error.message}`); continue; }
    if (label !== 'reference') {
      problems.push(...validateAssembly(made, quotes).map(p => `${label}: ${p}`));
      if (JSON.stringify(made.members) === JSON.stringify(reference.members)) problems.push(`${label}: nothing changed.`);
    }
    problems.push(...sheetProblems(assemblySheets(made)).slice(0, 4).map(p => `${label}: ${p}`));
  }
  return {problems, reference};
}

// Modules with nothing to draw yet: every one needs a name and questions with ask and why.
export const checkHeld = family => Object.entries(family.HELD ?? {}).flatMap(([id, row]) => [
  ...(id in family.MODULES ? [`${id} is both drawn and held.`] : []), ...(row.name && row.questions?.length ? [] : [`${id} needs a name and questions.`]),
  ...(row.questions ?? []).filter(q => !q.ask || !q.why).map(() => `${id}: a question needs ask and why.`)]);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [key, only] = process.argv.slice(2), family = await import(new URL(`web/js/families/${key}.js`, root)), quotes = {...read('library/ichl/house/quotes.json'), ...read('library/ichl/house/answers.json')};
  const out = new URL(`reports/modules/${key}/`, root); mkdirSync(out, {recursive: true});
  let failed = 0;
  for (const id of Object.keys(family.MODULES).filter(id => !only || id === only)) {
    const {problems, reference} = checkModule(family, id, quotes);
    if (problems.length) failed++;
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${id} ${reference.name}: ${reference.members.length} pieces, ${reference.joints.length} joints, ${reference.questions.length} open questions, ${issued(reference) ? 'issued' : 'held'}`);
    for (const p of problems.slice(0, 14)) console.log(`       ${p}`);
    for (const c of looseQuotes(reference, quotes)) console.log(`       read again: ${c}`);
    if (reference.members.length) assemblySheets(reference).forEach((s, i) => { if (!i) for (let n = 1; n < 40; n++) rmSync(new URL(`${id}-${n}.svg`, out), {force: true}); writeFileSync(new URL(`${id}-${i + 1}.svg`, out), s.svg); });
  }
  for (const [id, row] of Object.entries(family.HELD ?? {})) if (!only || id === only) console.log(`held ${id} ${row.name}: nothing drawn, ${row.questions?.length ?? 0} open questions`);
  for (const p of checkHeld(family)) { console.log(`FAIL ${p}`); failed++; }
  process.exitCode = failed ? 1 : 0;
}
