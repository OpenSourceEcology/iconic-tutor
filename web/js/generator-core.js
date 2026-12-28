// The same family definitions feed the plan set, catalog and replay tests.
import {FAMILIES} from './plan-set.js';
import {makeAssembly} from './assembly-model.js';
import {assemblySheets, sheetProblems} from './assembly-sheet.js';

export const entries = FAMILIES.flatMap(family =>
  Object.entries({...family.HELD, ...family.MODULES}).map(([id, module]) => ({
    family, id, module, reference: family.MODULES[id] ? makeAssembly(family, id) : null
  })));

export function coverage({family, reference, module}) {
  const row = {family: family.KEY, module: module.name, questions: (reference || module).questions.length};
  if (!reference) return {...row, status: 'Held'};
  return {...row, status: 'Drawn', inputs: Object.keys(module.parameters).length,
    views: [...new Set(reference.views.map(v => v.view))].join(', '),
    outlines: reference.members.filter(m => m.outline).length,
    holes: reference.members.reduce((n, m) => n + (m.holes?.length || 0), 0),
    joints: reference.joints.length};
}

export const discrete = (key, p) => ['courses', 'risers', 'plies'].includes(key) || (p.min === 0 && p.max === 1);

export function preview(entry, values) {
  const {family, id, module, reference} = entry;
  if (!reference) throw new Error('No drawing yet.');
  if (!values || typeof values !== 'object' || Array.isArray(values) ||
      Object.keys(values).some(key => !Object.hasOwn(module.parameters, key))) throw new Error('Unknown input.');
  for (const [key, p] of Object.entries(module.parameters)) {
    const v = values[key];
    if (!Number.isFinite(v) || v < p.min || v > p.max || (discrete(key, p) && !Number.isInteger(v)))
      throw new Error(`Check the value for ${p.label}.`);
  }
  const assembly = makeAssembly(family, id, values);
  assembly.status = 'Review only. Do not build.';
  const sheets = assemblySheets(assembly);
  return {assembly, sheets, problems: sheetProblems(sheets)};
}

export function replay(record) {
  const entry = entries.find(e => e.id === record?.id);
  if (record?.schema !== 'ose.generator-case/1' || !entry || entry.family.KEY !== record.family ||
      (record.expectedPieces != null && (!Number.isSafeInteger(record.expectedPieces) || record.expectedPieces < 1)) ||
      typeof record.expected !== 'string' || !record.expected.trim()) throw new Error('Invalid generator case.');
  const result = preview(entry, record.values);
  const actual = result.assembly.members.length;
  if (record.expectedPieces != null && record.expectedPieces !== actual)
    result.problems.push(`Expected ${record.expectedPieces} piece${record.expectedPieces === 1 ? '' : 's'}, found ${actual}.`);
  return result;
}
