// The whole Seed Eco-Home 4 plan set: every module sheet, wall panel and floor plan, in build order.
import {makeAssembly} from './assembly-model.js';
import {assemblySheets} from './assembly-sheet.js';
import {floorPlans, wallAssemblies} from './house-walls.js';
import * as doors from './families/doors-and-glazing.js';
import * as drywall from './families/drywall-and-interior-sheathing.js';
import * as drains from './families/dwv-drains.js';
import * as wiring from './families/electrical-rough-in.js';
import * as power from './families/electrical-service.js';
import * as insulation from './families/envelope-insulation-wrap.js';
import * as openings from './families/fire-and-penetrations.js';
import * as flooring from './families/flooring.js';
import * as foundation from './families/foundation-concrete.js';
import * as millwork from './families/interior-trim-and-millwork.js';
import * as planters from './families/landscape-and-hardscape.js';
import * as framing from './families/light-frame-panel.js';
import * as solar from './families/pv-system.js';
import * as roof from './families/roof-membrane-and-edge.js';
import * as siding from './families/siding-and-exterior-trim.js';
import * as sills from './families/sill-plates-and-connectors.js';
import * as stairs from './families/stairs.js';
import * as water from './families/water-rough-in.js';

export const FAMILIES = [foundation, sills, framing, stairs, roof, insulation, doors, siding, drywall, millwork, flooring, drains, water, power, wiring, solar, planters, openings];

// ICHL numbers in the order the house goes up. `walls` puts the floor plans and wall panels in that part.
export const PARTS = [
  {key: 'foundation', title: 'Foundation', modules: ['004', '005', '297', '006', '003', '137', '107', '136', '246', '249']},
  {key: 'sills', title: 'Sill plates', modules: ['241', '250', '251', '252', '258']},
  {key: 'walls', title: 'Floor plans and walls', walls: true, modules: ['237', '262', '261', '272']},
  {key: 'floor', title: 'Second floor', modules: ['263', '240', '259', '024', '265', '266', '267', '264']},
  {key: 'roof', title: 'Roof', modules: ['268', '269', '017', '239', '270', '030', '282', '278', '283', '284', '067', '287']},
  {key: 'garage', title: 'Garage and deck', modules: ['026', '277', '018', '019', '025', '279', '280', '295', '176', '207', '208']},
  {key: 'doors', title: 'Outside doors', modules: ['292', '081', '178', '195', '238']},
  {key: 'siding', title: 'Siding and outside trim', modules: ['084', '086', '274', '082', '281', '083', '029', '296']},
  {key: 'front', title: 'Canopy, trellis and front deck', modules: ['020', '285', '286', '085', '291']},
  {key: 'solar', title: 'Solar and power', modules: ['075', '074', '090', '094', '099']},
  {key: 'stairs', title: 'Stairs', modules: ['260', '198', '022', '197']},
  {key: 'inside', title: 'Inside walls and floors', modules: ['134', '243', '170', '196', '175', '303', '294', '202', '064']},
  {key: 'finish', title: 'Inside doors, trim and cabinets', modules: ['171', '177', '179', '200', '172', '173', '194', '183', '185', '186', '188', '189']},
];

// → [{key, title, items: [{id, name, questions, sheets: [svg]}]}]. An item with no sheets has no drawing yet.
export function planSet(walls) {
  const row = (assembly, id = assembly.id) => ({id, name: assembly.name, questions: assembly.questions.length, sheets: assemblySheets(assembly).map(s => s.svg)});
  return PARTS.map(part => ({key: part.key, title: part.title, items: [
    ...(part.walls ? [...floorPlans(walls).map(p => ({id: 'Plan', name: p.name, questions: 0, plan: true, sheets: [p.svg]})), ...wallAssemblies(walls).map(a => row(a))] : []),
    ...part.modules.map(number => {
      const id = `ICHL-${number}`, family = FAMILIES.find(f => f.MODULES[id] || f.HELD?.[id]);
      if (!family) throw new Error(`${id} is in no family.`);
      return family.MODULES[id] ? row(makeAssembly(family, id)) : {id, name: family.HELD[id].name, questions: family.HELD[id].questions.length, sheets: []};
    })]}));
}
