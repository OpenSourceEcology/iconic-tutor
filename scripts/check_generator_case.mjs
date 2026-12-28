// Usage: node scripts/check_generator_case.mjs ICHL-268-case.json
import {readFileSync} from 'node:fs';
import {replay} from '../web/js/generator-core.js';
import {validateAssembly} from '../web/js/assembly-model.js';

const read = path => JSON.parse(readFileSync(path));
const house = new URL('../library/ichl/house/', import.meta.url);
const quotes = {...read(new URL('quotes.json', house)), ...read(new URL('answers.json', house))};
const record = read(process.argv[2]);
const {assembly, problems} = replay(record);
problems.push(...validateAssembly(assembly, quotes));
console.log(assembly.id, assembly.name, '·', assembly.members.length, 'pieces');
console.log('Review manually:', record.expected);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else console.log('Assembly, sheet layout and any supplied piece count passed.');
