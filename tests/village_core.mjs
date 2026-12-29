import assert from 'node:assert/strict';
import fs from 'node:fs';
import {winterGoals,simulateCampus,campusNetworks,ICONS,FT,VILLAGE_MODULES,PATH_TYPES,parseIconicCadHome,villageSystems,exportVillageObj,freshProject,validateProject,layout,review,envelope,featureEnvelope,placeFeature,viewProject,tutorAnswer,filterIcons,SETS,individualCabin,pvShadedByCabins,evaluateVillageMissions,buildVillageFlawChallenge} from '../web/js/village-core.js';
const asset=JSON.parse(fs.readFileSync(new URL('../web/data/village/cabin.json',import.meta.url)));
const p=freshProject(asset);
assert.equal(ICONS.length,31);assert.equal(ICONS.filter(i=>i.available).length,Object.values(VILLAGE_MODULES).filter(v=>!v.ichlId).length);
const registry=JSON.parse(fs.readFileSync(new URL('../web/data/village/ichl-registry.json',import.meta.url)));
assert.equal(registry.icons.length,301);assert.equal(new Set(registry.icons.map(i=>i.id)).size,301);
for(const i of registry.icons){assert.equal(i.available,false);assert(i.sets.every(s=>Object.hasOwn(SETS,s)));assert(fs.existsSync(new URL('../web/'+i.image,import.meta.url)));assert(i.source_url.startsWith('https://wiki.opensourceecology.org/wiki/'));}
const combined=[...ICONS,...registry.icons];assert.equal(filterIcons(combined,'all').length,332);assert.equal(filterIcons(combined,'ichl').length,301);assert.equal(filterIcons(combined,'vcs').length,31);
const mailbox=filterIcons(combined,'ichl','ICHL-301');assert.equal(mailbox.length,1);assert.equal(mailbox[0].image_file,'302_Mailbox_with_Address.webp');
assert(filterIcons(combined,'framing','wall').length>0);assert.equal(filterIcons(combined,'all','not-a-real-icon').length,0);
assert.equal(asset.stories,2);assert(asset.bounds[5]>6000);assert(asset.parts.length>20);
for(const pattern of ['rows','courtyard']){
  const n=layout(p,asset,pattern),r=review(n,asset);
  assert.equal(n.instances.length,12);assert.equal(new Set(n.instances.map(i=>i.id)).size,12);
  assert.deepEqual(r,{count:12,outside:[],overlaps:[],close:[]},pattern);
  assert.deepEqual(validateProject(n,asset),n);
  const scene=viewProject(n,asset);
  for(const [index,i] of n.instances.entries()){
    const a=envelope(i,asset), inst=scene.instances[index],r=i.rotation*Math.PI/180;
    // Independently project all four CAD corners and compare with plan envelope.
    const corners=[[0,0],[asset.bounds[3],0],[0,asset.bounds[4]],[asset.bounds[3],asset.bounds[4]]].map(([x,y])=>[(inst.position[0]+Math.cos(r)*x-Math.sin(r)*y)/FT,(inst.position[1]+Math.sin(r)*x+Math.cos(r)*y)/FT]);
    assert(Math.abs(Math.min(...corners.map(c=>c[0]))-a.x)<1e-8);
    assert(Math.abs(Math.max(...corners.map(c=>c[1]))-a.y-a.d)<1e-8);
  }
}
const collision=layout(p,asset,'rows');collision.instances[1]={...collision.instances[0],id:'cabin-other'};
assert(review(collision,asset).overlaps.length);collision.instances[0].x=-10;assert(review(collision,asset).outside.length);
for(const mutate of [p=>p.site.width=NaN,p=>p.gap=-1,p=>p.instances[0].rotation=45,p=>p.instances[0].id=p.instances[1].id,p=>p.source_revision='other',p=>p.conversation=[{role:'system',content:'x'}]]){const n=layout(p,asset,'rows');mutate(n);assert.throws(()=>validateProject(n,asset));}
assert.equal(tutorAnswer('Show energy icons',p,asset).palette,'energy');
assert.equal(tutorAnswer('Show all icons',p,asset).palette,'all');
assert.equal(tutorAnswer('Show 301 ICHL icons',p,asset).palette,'ichl');
assert.equal(tutorAnswer('Show framing icons',p,asset).palette,'framing');
assert.equal(tutorAnswer('Show plumbing icons',p,asset).palette,'water');
assert.match(tutorAnswer('check my layout',collision,asset).reply,/overlapping/);
assert.equal(p.instances.length,0,'arrangements do not mutate original');
const manual=freshProject(asset);
for(let n=0;n<12;n++)manual.instances.push(individualCabin(manual,asset));
assert.deepEqual(review(manual,asset),{count:12,outside:[],overlaps:[],close:[]});
assert.throws(()=>individualCabin(manual,asset),/twelve/);
manual.instances.splice(3,1);manual.instances.push(individualCabin(manual,asset));assert.equal(new Set(manual.instances.map(i=>i.id)).size,12);
const small=freshProject(asset);small.site={width:40,depth:40};small.instances.push(individualCabin(small,asset));assert.throws(()=>individualCabin(small,asset),/No free placement/);assert.equal(small.instances.length,1);

// Placeable village modules (solar PV, kitchen, cistern, tree, etc.)
const withMods=layout(p,asset,'courtyard');
const pv=placeFeature(withMods,'pv',asset);
withMods.features.push(pv);
const tree=placeFeature(withMods,'tree_module',asset);
withMods.features.push(tree);
assert.deepEqual(validateProject(withMods,asset),withMods);
const modScene=viewProject(withMods,asset);
assert.equal(modScene.instances.length,14,'12 cabins + 2 village modules');
assert.equal(modScene.assets.length,3,'cabin + pv + tree assets');
assert(featureEnvelope(pv).w===16&&featureEnvelope(pv).d===10);
assert(featureEnvelope({...pv,rotation:90}).w===10&&featureEnvelope({...pv,rotation:90}).d===16);
// placeFeature works on Rows · 12 without colliding with cabins
const rowsWithKit=layout(p,asset,'rows');
const kit=placeFeature(rowsWithKit,'production_kitchen',asset);
rowsWithKit.features.push(kit);
assert.equal(review(rowsWithKit,asset).featureOverlaps.length,0,'Production Kitchen placed cleanly on Rows 12');
assert.equal(review(rowsWithKit,asset).featureOutside.length,0);
// individualCabin avoids existing features
const solo=freshProject(asset);
solo.features.push(placeFeature(solo,'pv',asset));
solo.instances.push(individualCabin(solo,asset));
assert.equal(review(solo,asset).featureOverlaps.length,0,'individualCabin does not overlap placed feature');
// Invalid features rejected by validateProject
for (const badFeat of [
  {id:'bad-id',type:'pv',x:50,y:50,rotation:0},
  {id:'feat-1',type:'unknown',x:50,y:50,rotation:0},
  {id:'feat-1',type:'pv',x:50,y:50,rotation:45},
  {id:'feat-1',type:'pv',x:NaN,y:50,rotation:0},
]) {
  const n=freshProject(asset); n.features=[badFeat];
  assert.throws(()=>validateProject(n,asset));
}
// Heat Pump appears in climate palette
assert(filterIcons(ICONS,'climate','heat').some(i=>i.available),'Heat Pump is placeable in climate set');
// Iconic CAD home import + infrastructure paths
const cadJson={version:2,units:'mm',project:{name:'My Eco Home'},entities:[
  {id:'wall_0',kind:'wall',direction:'north',x_mm:0,y_mm:0,width_mm:2438.4,depth_mm:150.8,level:'L1'},
  {id:'wall_1',kind:'wall',direction:'south',x_mm:0,y_mm:2438.4,width_mm:2438.4,depth_mm:150.8,level:'L1'},
  {id:'wall_2',kind:'wall',direction:'west',x_mm:0,y_mm:150.8,width_mm:2287.6,depth_mm:150.8,level:'L1'},
  {id:'wall_3',kind:'wall',direction:'east',x_mm:2287.6,y_mm:150.8,width_mm:2287.6,depth_mm:150.8,level:'L1'},
]};
const imported=parseIconicCadHome(cadJson);
assert.equal(imported.name,'My Eco Home');
assert.ok(imported.w>=7&&imported.d>=7&&imported.walls.length===4);
const withCad=freshProject(asset);
withCad.customHomes.push(imported);
withCad.features.push(placeFeature(withCad,`custom:${imported.id}`,asset));
withCad.paths.push({id:'path-1',kind:'water',x1:10,y1:10,x2:60,y2:60});
assert.deepEqual(validateProject(withCad,asset),withCad);
const cadScene=viewProject(withCad,asset);
assert.equal(cadScene.instances.length,2,'imported home + 1 infrastructure path');
assert.equal(cadScene.assets.length,3,'cabin + imported home + path strip');
assert.ok(cadScene.assets[1].parts.length>=5,'imported home has 4 walls + slab');
// Campus systems dashboard, setbacks, and 3D .OBJ export
const sysProj=layout(p,asset,'courtyard');
sysProj.features.push(placeFeature(sysProj,'pv',asset));
sysProj.features.push(placeFeature(sysProj,'water_storage',asset));
sysProj.features.push(placeFeature(sysProj,'grow_box',asset));
const sys=villageSystems(sysProj);
assert.equal(sys.cabins,12);
assert.equal(sys.pvKw,3.2);
assert.equal(sys.waterGal,2500);
assert.equal(sys.growingSqFt,72);
sysProj.setback=25;
assert.ok(review(sysProj,asset).outside.length>0,'25 ft setback flags perimeter cabins');
const obj=exportVillageObj(sysProj,asset);
assert.ok(obj.includes('o cabin-1')&&obj.includes('\nv ')&&obj.includes('\nf '),'valid Wavefront OBJ output');
// Backward compatibility: v1 project without features field still validates
const legacyV1=layout(p,asset,'rows');delete legacyV1.features;
assert.deepEqual(validateProject(legacyV1,asset),legacyV1);
// Live auto-checking missions, PV shadow detection, flaw challenges & richer 3D campus meshes
const shadedChallenge=buildVillageFlawChallenge('shaded_pv',asset);
assert.ok(pvShadedByCabins(shadedChallenge,asset).length>=1,'shaded_pv challenge starts with PV inside cabin shadow');
const shadedMissions=evaluateVillageMissions(shadedChallenge,asset);
assert.equal(shadedMissions.find(m=>m.id==='pv_unshaded').done,false,'shaded PV fails pv_unshaded mission');
// Move PV south into open sunlight. A disconnected path cannot earn the walkway goal.
shadedChallenge.features[0].y=10;
shadedChallenge.paths.push({id:'path-1',kind:'walkway',x1:20,y1:20,x2:80,y2:20});
const fixedMissions=evaluateVillageMissions(shadedChallenge,asset);
assert.equal(fixedMissions.find(m=>m.id==='pv_unshaded').done,true,'unshaded PV passes pv_unshaded');
assert.equal(fixedMissions.find(m=>m.id==='shared_infra').done,false);
const cabin=shadedChallenge.instances[0];
shadedChallenge.paths=[
  {id:'path-1',kind:'walkway',x1:124,y1:24,x2:75,y2:75},
  {id:'path-2',kind:'walkway',x1:75,y1:75,x2:cabin.x,y2:cabin.y},
];
assert.ok(evaluateVillageMissions(shadedChallenge,asset).find(m=>m.id==='shared_infra').done);
shadedChallenge.paths[1].kind='water';
assert.equal(campusNetworks(shadedChallenge,asset).walkway.length,0,'mixed path types never join');
const net=freshProject(asset);
net.instances=[{id:'cabin-1',x:30,y:30,rotation:0}];
net.features=[{id:'feat-a',type:'water_storage',x:100,y:70,rotation:0},
  {id:'feat-b',type:'ichl_pv_array',x:110,y:10,rotation:0}];
net.paths=[{id:'path-1',kind:'water',x1:100,y1:70,x2:10,y2:70},
  {id:'path-2',kind:'water',x1:30,y1:30,x2:30,y2:90}];
assert.equal(campusNetworks(net,asset).water.length,0,'crossing without junction');
net.paths[1].y2=70;
assert.deepEqual(campusNetworks(net,asset).water,['cabin-1'],'T junction');
net.scenario={people:10,water:25,rain:0,days:20,sun:5};
assert.match(tutorAnswer('Check my connections',net,asset).reply,/cabin 1/);
assert.match(tutorAnswer('Check my water network',net,asset).reply,/1 of 1/);
assert.match(tutorAnswer('Explain my scenario',net,asset).reply,/10 people over 20 days/);
const drought=simulateCampus(net,asset);
assert.equal(drought.water.firstShortDay,11);
assert.equal(drought.water.shortage,2500);
assert.equal(drought.energy.supply,0,'isolated PV cannot supply homes');
net.paths.push({id:'path-3',kind:'power',x1:110,y1:10,x2:30,y2:30});
assert.equal(simulateCampus(net,asset).energy.supply,12.8);
const island=structuredClone(net);
island.instances.push({id:'cabin-2',x:75,y:90,rotation:0});
island.scenario.demand=1;
const separate=simulateCampus(island,asset);
assert.equal(separate.energy.shortage,100,'isolated cabin cannot use another network’s surplus');
assert.equal(separate.energy.firstShortDay,1);
assert.equal(separate.energy.service[0].firstShortDay,null);
assert.equal(separate.stages[1].hours,16);
assert.equal(separate.buildDays,separate.stages.reduce((sum,t)=>sum+t.days,0));
const winter=buildVillageFlawChallenge('winter',asset);
assert.equal(winterGoals(winter,asset).filter(g=>!g.done).length,2);
winter.scenario={people:1,demand:0,water:0};
assert.equal(winterGoals(winter,asset).filter(g=>!g.done).length,2,'sandbox cannot bypass challenge');
for(const [kind,x1,y1,y2] of [['power',210,136,52],['power',228,14,52],['water',30,136,62],['water',40,36,62]]){
  winter.paths.push({id:'path-'+(winter.paths.length+1),kind,x1,y1,x2:x1,y2});
}
assert.ok(winterGoals(validateProject(winter,asset),asset).every(g=>g.done),'winter is solvable');
winter.features=winter.features.filter(f=>f.id!=='feat-tank-0');
assert.equal(winterGoals(winter,asset).find(g=>g.id==='water').done,false,'storage matters');
net.scenario.offline=1;
assert.equal(simulateCampus(net,asset).energy.supply,0);
assert.throws(()=>validateProject({...net,scenario:{crew:0}},asset));
assert.throws(()=>validateProject({...net,scenario:{days:NaN}},asset));
assert.deepEqual(validateProject(net,asset),net);
const source=structuredClone(cadJson);
source.project.roof={style:'gable',pitch:6};
source.entities[0].module='window_4x8_2x6_36x48';
source.entities[2].aperture={type:'door',ro_w_in:38,ro_h_in:83,sill_in:0};
const custom=parseIconicCadHome(source);
assert.deepEqual(custom.source,source);
assert.equal(custom.walls[0].opening.kind,'window');
assert.equal(custom.walls[2].opening.horizontal,false);
withCad.customHomes=[custom];
const parts=viewProject(validateProject(withCad,asset),asset).assets[1].parts;
assert.ok(parts.some(pt=>pt.id==='window_glass_0'));
assert.ok(parts.some(pt=>pt.id==='door_2'));
assert.equal(parts.filter(pt=>pt.id.startsWith('roof_')).length,2);
custom.walls[0].opening.sill=-1;
assert.throws(()=>validateProject(withCad,asset),/opening/);
const setbackChallenge=buildVillageFlawChallenge('setback_overlap',asset);
assert.ok(review(setbackChallenge,asset).overlaps.length>=1,'setback_overlap challenge starts with overlaps');
// Richer 3D campus meshes: layered tree canopy, cistern ribs, greenhouse glazing, PV steel rack, production kitchen
const richProj=layout(p,asset,'courtyard');
richProj.features=[
  {id:'t1',type:'tree_module',x:15,y:15,rotation:0},
  {id:'c1',type:'water_storage',x:30,y:15,rotation:0},
  {id:'g1',type:'grow_box',x:50,y:15,rotation:0},
  {id:'p1',type:'pv',x:75,y:15,rotation:0},
  {id:'k1',type:'production_kitchen',x:105,y:15,rotation:0},
];
const richScene=viewProject(richProj,asset);
const byId=new Map(richScene.assets.map(a=>[a.id,a]));
assert.ok(byId.get('vcs_mod_tree_module').parts.length>=4,'layered 3D tree has trunk + 3 canopy tiers');
assert.ok(byId.get('vcs_mod_water_storage').parts.length>=6,'detailed cistern has pad, ribs, lid, hatch & valve');
assert.ok(byId.get('vcs_mod_grow_box').parts.some(pt=>pt.id.includes('glazing')),'greenhouse has glazing parts');
assert.ok(byId.get('vcs_mod_pv').parts.some(pt=>pt.id==='solar_panel'),'PV rack has solar_panel sheen part');
assert.ok(byId.get('vcs_mod_production_kitchen').parts.some(pt=>pt.id==='exhaust_hood'),'production kitchen has exhaust hood');
console.log('Village core: arrangements, CAD transforms, collision checks, palette routing, placeable modules and project validation passed.');
