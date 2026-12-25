// Every open question in the family files, once each, ready for OSE's question queue.
//   node scripts/export_questions.mjs [family ...]  > questions.json
// The same words asked by several modules become one entry. A drawing goes with it when the module has one.
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {makeAssembly} from '../web/js/assembly-model.js';
import {assemblySheets} from '../web/js/assembly-sheet.js';
import {esc} from '../web/js/part-sheet.js';

const at = path => new URL(`../${path}`, import.meta.url);
export const TOPICS = {
  'foundation-concrete': 'Foundation', 'sill-plates-and-connectors': 'Sill plates and connectors', 'light-frame-panel': 'Framing, deck and trellis', stairs: 'Stairs',
  'roof-membrane-and-edge': 'Roof membrane and edge', 'envelope-insulation-wrap': 'Roof insulation', 'doors-and-glazing': 'Doors', 'siding-and-exterior-trim': 'Siding and exterior trim',
  'drywall-and-interior-sheathing': 'Drywall and interior sheathing', 'interior-trim-and-millwork': 'Interior trim and cabinets', flooring: 'Flooring', 'dwv-drains': 'Drains', 'water-rough-in': 'Water',
  'electrical-service': 'Electrical service', 'electrical-rough-in': 'Electrical rough-in', 'pv-system': 'Solar', 'landscape-and-hardscape': 'Window boxes', 'fire-and-penetrations': 'Fire protection and penetrations'};
export const questionKey = ask => `ask-${createHash('sha1').update(ask).digest('hex').slice(0, 10)}`;

export async function collect(only = []) {
  const files = readdirSync(at('web/js/families/')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort((a, b) => Object.keys(TOPICS).indexOf(a) - Object.keys(TOPICS).indexOf(b));
  const out = new Map();
  for (const key of files) {
    if (only.length && !only.includes(key)) continue;
    const family = await import(at(`web/js/families/${key}.js`));
    const rows = [...Object.keys(family.MODULES).map(id => ({id, assembly: makeAssembly(family, id)})), ...Object.entries(family.HELD ?? {}).map(([id, held]) => ({id, held}))];
    for (const {id, assembly, held} of rows) for (const q of (assembly ?? held).questions) {
      const k = questionKey(q.ask), row = out.get(k) ?? {key: k, topic: `Seed Eco-Home 4: ${TOPICS[key] ?? key}`, ask: q.ask, why: q.why, options: q.options ?? [], modules: []};
      if (!row.modules.some(m => m.id === id)) row.modules.push({id, name: (assembly ?? held).name});
      if (!row.drawing && assembly) row.drawing = assemblySheets(assembly)[q.sheet ? q.sheet - 1 : 0].svg;
      out.set(k, row);
    }
  }
  return [...out.values()].map(({drawing, ...row}) => ({...row, title: [...new Set(row.modules.map(m => m.name))].join(', '),
    body_html: `<p>${esc(row.why)}</p>${drawing ?? ''}<p>${row.modules.map(m => esc(`${m.id} ${m.name}`)).join(' · ')}</p>`}));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.stdout.write(JSON.stringify(await collect(process.argv.slice(2)), null, 1));
