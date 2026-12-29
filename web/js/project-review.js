// Read-only views of project data. Recompute the workbench checks locally.
import {validatePart,resolvePart} from './part-model.js';
import {cleanDrawing,sheetElement} from './part-file.js';
import {checkDrawing,compareParts,rebuildFromDrawing,sheetSVG} from './part-drawing.js';
import {isoSVG} from './bench-art.js';
import {validateProject,envelope,featureEnvelope,review,moduleSpec} from './village-core.js';

let asset;
function svgElement(parent,tag,attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  parent.append(el);
  return el;
}
function renderPart(host,bench,node) {
  if (validatePart(bench.part).length) throw Error('Invalid part');
  const part = resolvePart(bench.part), drawing = cleanDrawing(bench.drawing);
  host.append(node('h4',bench.part.name),sheetElement(isoSVG(part,'Part model').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '),document));
  if (!drawing) { host.append(node('p','No shop sheet attached.')); return; }
  const check = checkDrawing(part,drawing);
  const {part:built} = rebuildFromDrawing(part,drawing);
  const match = built && compareParts(part,built).match;
  host.append(node('p',drawing.dimensions.length+' dimensions · '+check.missing.length+' missing · '+check.redundant.length+' redundant · '+check.conflicts.length+' conflicts · '+check.wrong_view.length+' in the wrong view. '+(match ? 'Reconstruction matches.' : 'No matching reconstruction.')));
  const detail = node('details','');
  detail.append(node('summary','Inspect shop sheet'),sheetElement(sheetSVG(part,drawing),document));
  host.append(detail);
}
function renderHome(host,h,node) {
  const z = Math.min(...h.walls.map(w => w.z0));
  const walls = h.walls.filter(w => w.z0===z);
  const level = node('details','');
  level.append(node('summary',h.name+' · '+h.w+' × '+h.d+' ft · ground floor'));
  const plan = svgElement(level,'svg',{viewBox:'-200 -200 '+(h.w*304.8+400)+' '+(h.d*304.8+400),role:'img','aria-label':'Ground floor wall plan'});
  for (const wall of walls) {
    const {x0,y0,x1,y1,opening} = wall;
    svgElement(plan,'rect',{x:x0,y:y0,width:x1-x0,height:y1-y0,fill:wall.interior?'#798479':'#243822'});
    if (opening) {
      const width = opening.horizontal ? opening.width : x1-x0, height = opening.horizontal ? y1-y0 : opening.width;
      svgElement(plan,'rect',{x:(x0+x1-width)/2,y:(y0+y1-height)/2,width,height,fill:opening.kind==='door'?'#e3881e':'#50aadd'});
    }
  }
  level.append(node('p','Orange doors · blue windows · '+walls.length+' wall modules on the lowest level.'));
  host.append(level);
}
async function renderVillage(host,raw,node) {
  asset ||= await (await fetch('data/village/cabin.json')).json();
  const p = validateProject(raw,asset), report = review(p,asset);
  host.append(node('h4',p.name+' · '+p.site.width+' × '+p.site.depth+' ft'));
  const plan = svgElement(host,'svg',{viewBox:'0 0 '+p.site.width+' '+p.site.depth,role:'img','aria-label':'Campus plan'});
  svgElement(plan,'rect',{x:0,y:0,width:p.site.width,height:p.site.depth,fill:'#f1f5e9'});
  function footprint({x,y,w,d},fill,title) {
    const box = svgElement(plan,'rect',{x,y,width:w,height:d,fill,stroke:'#34452a','stroke-width':.3});
    svgElement(box,'title',{}).textContent=title;
  }
  for (const cabin of p.instances) footprint(envelope(cabin,asset),'#cbbb83',cabin.id);
  for (const f of p.features || []) footprint(featureEnvelope(f,p.customHomes),'#9ac893',moduleSpec(f.type,p.customHomes).name);
  for (const {x1,x2,y1,y2} of p.paths || []) svgElement(plan,'line',{x1,x2,y1,y2,stroke:'#17789e','stroke-width':.7});
  host.append(node('p',report.count+' cabins · '+(report.outside.length+(report.featureOutside?.length||0))+' outside setbacks · '+(report.overlaps.length+(report.featureOverlaps?.length||0))+' overlaps · '+report.close.length+' cabin clearance issues.'));
  for (const home of p.customHomes || []) renderHome(host,home,node);
}
export async function renderProjectReview(host,project,node) {
  host.replaceChildren();
  if (project.bench) {
    try { renderPart(host,project.bench,node); }
    catch { host.append(node('p','Part or drawing could not be verified.')); }
  }
  if (project.village) {
    try { await renderVillage(host,project.village,node); }
    catch { host.append(node('p','Village could not be verified with the current cabin library.')); }
  }
}
