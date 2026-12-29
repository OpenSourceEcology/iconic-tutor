import {resolvePart,validatePart,partMesh} from './part-model.js';

// Match the actual local axes. A rotated or shorter part must never be stretched
// to make it look like the catalog member.
export function fitStud(part,model) {
  if (!part || part.id!=='side-stud-left' || validatePart(part).length) return;
  const resolved=resolvePart(part);
  if (resolved.base.type!=='block') return;
  const scale=part.units==='in' ? 25.4 : 1;
  const dimensions=resolved.base.size.map(v=>v*scale);
  const member=model.stages.flatMap(s=>s.boxes).find(({role,box})=>
    ['stud','king'].includes(role) && box[0]===0 && box[1]===0);
  if (!member) return;
  const delta=dimensions.map((n,i)=>n-member.box[3+i]);
  const fits=delta.every(v=>Math.abs(v)<0.01);
  return {fits,delta,member,scale,mesh:fits?partMesh(resolved):null,
    holes:resolved.cuts.filter(c=>c.type==='hole').length};
}
