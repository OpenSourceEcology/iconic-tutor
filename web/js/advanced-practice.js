import {WALL_MODELS} from './coach-walls.js';
import {resolvePart} from './part-model.js';
import {recordSkill,logAttempt,skills,unlocked,SKILLS} from './skills.js';

export function takeoff(count) {
  const boxes = key => WALL_MODELS[key].stages.flatMap(s => s.boxes);
  const studs = boxes('plain').filter(b => b.role==='stud');
  const header = boxes('window').find(b => b.role==='header');
  const sheathing = boxes('window').filter(b => b.role==='sheathing');
  return {
    name:count + ' pairs of panels',
    brief:'Plan ' + count + ' identical pairs. Each pair has one 48 × 96 inch plain wall with four full studs, and one window wall with a 36 × 48 inch opening and a double header. Calculate totals for the entire order.',
    rows:[
      ['Full studs on plain panels',studs.length*count,'Count only the plain panels, four studs each.'],
      ['Header boards on window panels',header.plies*count,'The CAD header is one solid with two plies.'],
      ['Window panel sheathing area in ft², excluding openings',Math.round(sheathing.reduce((sum,b) => sum+b.box[3]*b.box[5],0)/304.8**2)*count,'Convert to feet. Subtract the 3 × 4 opening from each 4 × 8 panel.'],
    ],
  };
}
export function resized(source,length) {
  const copy = structuredClone(source);
  copy.parameters.length.value = length;
  const cuts = resolvePart(copy).cuts;
  const at = id => cuts.find(c => c.id === id).at.z;
  return {
    name:length+' inch side stud',
    brief:'The side stud now measures '+length+' inches. Predict each center height in decimal inches above the base. The middle bolt stays centered, the pin stays three inches above it and the upper bolt stays two feet below the top.',
    rows:[
      ['Middle bolt',at('bolt_mid'),'Divide the new length by two.'],
      ['Centering pin',at('pin'),'Add three to the new midpoint.'],
      ['Upper bolt',at('bolt_high'),'Subtract 24 inches from the full length.'],
    ],
  };
}
export async function advancedExercise(id,host,node,refresh) {
  if (!unlocked(id,skills())) return;
  const challenge = id === 'takeoff' ? takeoff(2+Math.floor(Math.random()*6)) :
    resized(await (await fetch('data/bench/side-stud.json')).json(),85+Math.floor(Math.random()*29));
  const form = node('form','',{class:'practice-advanced'});
  form.append(node('p',challenge.brief));
  const fields = challenge.rows.map(([prompt]) => {
    const field = node('input','',{type:'number',step:'any',required:'',min:0});
    const label = node('label',prompt+' ');
    label.append(field); form.append(label);
    return field;
  });
  const submit = node('button','Check answers'), result = node('p','',{role:'status'});
  form.append(submit,result);
  form.onsubmit = e => {
    e.preventDefault();
    const index = fields.findIndex((field,i) => field.valueAsNumber !== challenge.rows[i][1]);
    if (index >= 0) {
      const [prompt,,hint] = challenge.rows[index];
      logAttempt(id,prompt);
      result.textContent = prompt+' · '+hint;
      fields[index].focus();
    } else {
      recordSkill(id,{name:challenge.name,[SKILLS[id].count]:fields.length});
      result.textContent = 'All three answers match the model. Skill earned.';
      for (const field of fields) field.disabled = true;
      submit.disabled = true;
    }
    refresh();
  };
  host.replaceChildren(form);
  fields[0].focus();
}
