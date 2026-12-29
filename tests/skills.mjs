import {WALL_MODELS} from '../web/js/coach-walls.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {takeoff,resized} from '../web/js/advanced-practice.js';
import {portfolio,readPortfolio,suggestedPractice,unlocked} from '../web/js/skills.js';
import {practice} from '../web/js/wall-practice.js';
import {inspectModel} from '../web/js/reverse.js';

const stages = [{id:'bottom_plate',title:'Base',why:'Layout'},{id:'studs'}];
const guided = practice(stages);
assert.equal(guided.choose('studs').correct,false);
assert.equal(guided.index,0);
assert.equal(guided.hint().ghost,true);
assert.match(guided.hint().text,/Base/);
guided.choose('bottom_plate');
guided.choose('studs');
assert.ok(guided.complete && !guided.passed);
const solo = practice(stages);
for (const stage of stages) solo.choose(stage.id);
assert.ok(solo.passed);
const data = portfolio('Ada',{coach:{name:'Window wall',steps:6,date:new Date().toISOString()}},'Review');
assert.deepEqual(readPortfolio(JSON.parse(JSON.stringify(data))),data);
assert.throws(() => readPortfolio({}));
assert.throws(() => readPortfolio({...data, records:{coach:{...data.records.coach,steps:-1}}}));
for (const id of ['side-stud','angled-brace','motor-plate']) {
  const part = JSON.parse(readFileSync(new URL('../web/data/bench/'+id+'.json',import.meta.url)));
  const lesson = inspectModel(part,id);
  const values = lesson.fields.map(key => part.parameters[key].value);
  assert.ok(lesson.assess(values,lesson.answer,0).passed);
  assert.ok(!lesson.assess(values,-1,1).passed);
  values[0]++;
  const diff = lesson.assess(values,lesson.answer,1);
  assert.ok(!diff.passed);
  assert.ok(diff.text.includes(lesson.clues[0]));
}


const a = {skill:'coach',topic:'Header',date:new Date().toISOString(),passed:false};
const b = {...a,skill:'bench',topic:'Missing dimensions'};
assert.equal(suggestedPractice([a,b]).skill,'bench');
assert.equal(suggestedPractice([a,a,b]).skill,'coach');
assert.equal(suggestedPractice([a,a,b,{...a,passed:true}]).skill,'bench');
assert.equal(suggestedPractice([a,{...a,passed:true}]),undefined);
assert.equal(readPortfolio({...data,practice:Array(100).fill(a)}).practice.length,40);
assert.equal(readPortfolio({...data,practice:undefined}).practice.length,0);
assert.equal(unlocked('takeoff',{coach:true}),false);
assert.equal(unlocked('takeoff',{coach:true,plain:true}),true);
assert.deepEqual(takeoff(2).rows.map(row => row[1]),[8,4,40]);
const stud = JSON.parse(readFileSync(new URL('../web/data/bench/side-stud.json',import.meta.url)));
assert.deepEqual(resized(stud,91).rows.map(row => row[1]),[45.5,48.5,67]);
assert.equal(stud.parameters.length.value,91.5);

const {window:windowPanel, plain} = WALL_MODELS;
assert.deepEqual(windowPanel.opening, {type:'window',width:914.4,height:1219.2,sill:609.6});
assert.equal(plain.opening,null);
for (const wall of [windowPanel,plain]) {
  const boxes = wall.stages.flatMap(stage => stage.boxes);
  const area = boxes.filter(b => b.role === 'sheathing').reduce((sum,{box}) => sum + box[3]*box[5],0);
  const holeArea = wall.opening ? wall.opening.width*wall.opening.height : 0;
  assert.ok(Math.abs(area - (wall.width*wall.height-holeArea)) < 0.001);
  for (const {role,box:[x,y,z,w,d,h]} of boxes) {
    assert.ok(x >= 0 && z >= 0 && w > 0 && h > 0 && d > 0);
    assert.equal(role === 'sheathing' ? -wall.osb : 0, y);
    assert.ok(x+w <= wall.width+0.001 && z+h <= wall.height+0.001 && y+d <= wall.depth+0.001);
  }
}
assert.ok(windowPanel.stages.find(stage => stage.id==='opening_frame').boxes.some(b => b.role==='subheader'));
console.log('Practice grading, model extents, adaptive feedback and portfolio parsing passed.');

import {fitStud} from '../web/js/stud-fit.js';
const fitted=fitStud(stud,plain);
assert.ok(fitted.fits && fitted.holes===4 && fitted.mesh.positions.length>36);
const short=structuredClone(stud);
short.parameters.length.value=90;
assert.equal(fitStud(short,plain).fits,false);
assert.equal(fitStud(stud,WALL_MODELS.iwall_4x8_2x4_16oc).fits,false);
assert.equal(Object.keys(WALL_MODELS).length,17);
for (const m of Object.values(WALL_MODELS)) {
  assert.ok(m.stock.length && m.stages.length);
  assert.ok(m.stages.every(s=>s.boxes.every(b=>b.box.every(Number.isFinite))));
}
