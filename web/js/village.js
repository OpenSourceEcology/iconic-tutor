import {FT,CABIN_ID,ICONS,SETS,STEPS,SOURCES,VILLAGE_MODULES,MODULE_BY_ICHL_ID,PATH_TYPES,moduleSpec,parseIconicCadHome,villageSystems,exportVillageObj,freshProject,validateProject,envelope,featureEnvelope,placeFeature,layout,review,viewProject,tutorAnswer,filterIcons,individualCabin,evaluateVillageMissions,buildVillageFlawChallenge} from './village-core.js?v=20261229-village-8';
import {createStudioView} from './studio-view.js?v=20261229-village-8';
const $=id=>document.getElementById(id), KEY='iconic-tutor-village-v1';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let asset,p,libraryIcons=[...ICONS],selected=null,view=null,mode='plan',navigationMode='pan',camera=null,drag=null,history=[],future=[],pathMode=null,pathStart=null,sunHour=13;

async function encodeVillageShare(obj){
  const raw=new TextEncoder().encode(JSON.stringify(obj));
  const toB64=b=>{let s='';for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
  if(typeof CompressionStream==='function'){
    const cs=new CompressionStream('deflate-raw');const w=cs.writable.getWriter();w.write(raw);w.close();
    const r=cs.readable.getReader();const chunks=[];let len=0;
    while(true){const {done,value}=await r.read();if(done)break;chunks.push(value);len+=value.length;}
    const out=new Uint8Array(len);let off=0;for(const c of chunks){out.set(c,off);off+=c.length;}
    return 'z.'+toB64(out);
  }
  return 'p.'+toB64(raw);
}
async function decodeVillageShare(token){
  const MAX_BYTES=250_000;
  const dot=token.indexOf('.');if(dot<1)throw Error('Invalid share link.');
  const m=token.slice(0,dot), s=token.slice(dot+1);
  if(m!=='z'&&m!=='p')throw Error('Unsupported share link encoding.');
  const pad=s.length%4===0?'':'='.repeat(4-s.length%4);
  const bin=atob(s.replace(/-/g,'+').replace(/_/g,'/')+pad);
  const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
  if(m==='z'){
    if(typeof DecompressionStream!=='function')throw Error('Browser cannot decode compressed share links.');
    const ds=new DecompressionStream('deflate-raw');const w=ds.writable.getWriter();w.write(bytes);w.close();
    const r=ds.readable.getReader();const chunks=[];let len=0;
    while(true){
      const {done,value}=await r.read();if(done)break;
      len+=value.length;
      if(len>MAX_BYTES){try{await r.cancel();}catch{}throw Error('Shared village link exceeds 250 KB limit.');}
      chunks.push(value);
    }
    const out=new Uint8Array(len);let off=0;for(const c of chunks){out.set(c,off);off+=c.length;}
    return JSON.parse(new TextDecoder().decode(out));
  }
  if(bytes.length>MAX_BYTES)throw Error('Shared village link exceeds 250 KB limit.');
  return JSON.parse(new TextDecoder().decode(bytes));
}
const copy=()=>structuredClone(p);
function notice(message,error=false){$('notice').textContent=message;$('notice').classList.toggle('error',error);}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(p));}catch{notice('Browser storage is unavailable. Use Save project to keep your layout.',true);}}
function commit(next,{fit=false}={}){validateProject(next,asset);history.push(copy());history=history.slice(-40);future=[];p=next;persist();render(fit);}
function update(fn,options){try{const n=copy();fn(n);commit(n,options);return true;}catch(e){notice(e.message,true);render();return false;}}
function select(id){selected=id;renderSelection();renderPlan();view?.select(id);}
function fitCamera(){camera=[-8,-8,p.site.width+16,p.site.depth+16];}
function planSvg(exporting=false){
  const issues=review(p,asset), bad=new Set([...issues.outside,...issues.overlaps.flat()]);
  const cabins=p.instances.map((i,n)=>{
    const a=envelope(i,asset), angle=i.rotation*Math.PI/180;
    // Source front is negative Y. SVG north points upward.
    const fx=i.x+Math.sin(angle)*(asset.bounds[4]/FT/2),fy=p.site.depth-i.y+Math.cos(angle)*(asset.bounds[4]/FT/2);
    return `<g data-cabin="${esc(i.id)}" tabindex="0" role="button" aria-label="Cabin ${n+1}, two stories" style="cursor:grab"><rect x="${a.x}" y="${p.site.depth-a.y-a.d}" width="${a.w}" height="${a.d}" rx=".5" fill="${bad.has(n+1)?'#ecd4bf':selected===i.id?'#dbe8ae':'#e1e7d3'}" stroke="${selected===i.id?'#41622b':'#7e8a69'}" stroke-width="${selected===i.id?.6:.25}"/><path d="M ${a.x+.8} ${p.site.depth-i.y} h ${a.w-1.6}" stroke="#8b987c" stroke-width=".15"/><text x="${i.x}" y="${p.site.depth-i.y-1}" text-anchor="middle" font-size="2.6" fill="#31472e" font-family="sans-serif">${String(n+1).padStart(2,'0')}</text><text x="${i.x}" y="${p.site.depth-i.y+2}" text-anchor="middle" font-size="1.6" fill="#526249" font-family="sans-serif">2 stories</text><path d="M -1.2 -.7 L 1.2 -.7 L 0 1.1 Z" transform="translate(${fx} ${fy}) rotate(${-i.rotation})" fill="#5c7141"/></g>`;
  }).join('');
  const badFeats=new Set([...(issues.featureOutside||[]),...(issues.featureOverlaps||[]).flat()]);
  const customHomes=p.customHomes||[];
  const paths=(p.paths||[]).map(seg=>{
    const pt=PATH_TYPES[seg.kind]||PATH_TYPES.walkway;
    const isSel=!exporting&&selected===seg.id;
    const hit=exporting?'':`<line x1="${seg.x1}" y1="${p.site.depth-seg.y1}" x2="${seg.x2}" y2="${p.site.depth-seg.y2}" stroke="transparent" stroke-width="3.2"/>`;
    return `<g ${exporting?'':`data-path-id="${esc(seg.id)}" style="cursor:pointer"`}>${hit}<line x1="${seg.x1}" y1="${p.site.depth-seg.y1}" x2="${seg.x2}" y2="${p.site.depth-seg.y2}" stroke="${isSel?'#41622b':pt.color}" stroke-width="${isSel?1.7:(seg.kind==='walkway'?1.1:.65)}" ${pt.dash?`stroke-dasharray="${pt.dash}"`:''} stroke-linecap="round" opacity="0.92"/></g>`;
  }).join('')+(!exporting&&pathStart?`<circle cx="${pathStart.x}" cy="${p.site.depth-pathStart.y}" r="1.2" fill="${(PATH_TYPES[pathMode]||PATH_TYPES.walkway).color}"/>`:'');
  const sb=p.setback||0;
  const setbackRect=sb>0?`<rect x="${sb}" y="${sb}" width="${Math.max(0,p.site.width-sb*2)}" height="${Math.max(0,p.site.depth-sb*2)}" fill="none" stroke="#9b402d" stroke-width=".35" stroke-dasharray="2 1.5" opacity="0.65"/>`:'';
  const features=(p.features||[]).map(f=>{
    const spec=moduleSpec(f.type,customHomes); if(!spec) return '';
    const a=featureEnvelope(f,customHomes), isSel=selected===f.id, isBad=badFeats.has(f.id);
    const sy=p.site.depth-a.y-a.d, fill=isBad?'#ecd4bf':spec.fill, stroke=isSel?'#41622b':(isBad?'#9b402d':spec.stroke), sw=isSel?.6:.3;
    let body='';
    if(spec.shape==='round'||spec.shape==='tree'){
      const rx=a.w/2, ry=a.d/2;
      body=`<ellipse cx="${f.x}" cy="${p.site.depth-f.y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`+
        (spec.shape==='tree'?`<circle cx="${f.x}" cy="${p.site.depth-f.y}" r="${Math.min(rx,ry)*0.3}" fill="${spec.roofColor}" opacity="0.5"/>`:`<ellipse cx="${f.x}" cy="${p.site.depth-f.y}" rx="${rx*0.72}" ry="${ry*0.72}" fill="none" stroke="${spec.stroke}" stroke-width=".16" stroke-dasharray=".8 .6"/>`);
    }else if(spec.shape==='solar'){
      const rotated=f.rotation%180!==0;
      const cols=rotated?2:4, rows=rotated?4:2; let lines='';
      for(let k=1;k<cols;k++) lines+=`<line x1="${a.x+a.w*k/cols}" y1="${sy}" x2="${a.x+a.w*k/cols}" y2="${sy+a.d}" stroke="${spec.stroke}" stroke-width=".18"/>`;
      for(let k=1;k<rows;k++) lines+=`<line x1="${a.x}" y1="${sy+a.d*k/rows}" x2="${a.x+a.w}" y2="${sy+a.d*k/rows}" stroke="${spec.stroke}" stroke-width=".18"/>`;
      body=`<rect x="${a.x}" y="${sy}" width="${a.w}" height="${a.d}" rx=".4" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>${lines}`;
    }else{
      body=`<rect x="${a.x}" y="${sy}" width="${a.w}" height="${a.d}" rx=".4" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${spec.shape==='canopy'?'stroke-dasharray="1.2 .6"':''}/>`;
    }
    const ang=f.rotation*Math.PI/180, tx=f.x+Math.sin(ang)*(a.d/2), ty=p.site.depth-f.y+Math.cos(ang)*(a.d/2);
    const tick=(spec.shape==='rect'||spec.shape==='solar'||spec.shape==='custom_home')?`<circle cx="${tx}" cy="${ty}" r=".55" fill="${stroke}"/>`:'';
    return `<g data-feature="${esc(f.id)}" tabindex="0" role="button" aria-label="${esc(spec.name)}" style="cursor:grab">${body}${tick}<text x="${f.x}" y="${p.site.depth-f.y+0.6}" text-anchor="middle" font-size="1.8" font-weight="600" fill="#23321f" font-family="sans-serif">${esc(spec.short)}</text></g>`;
  }).join('');
  const c=exporting?[-8,-8,p.site.width+16,p.site.depth+22]:camera;
  const featSummary=(p.features||[]).length?` · ${(p.features||[]).length} village module${(p.features||[]).length===1?'':'s'}`:'';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${c.join(' ')}" aria-label="${esc(p.name)} site plan"><defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 H 0 V 10" fill="none" stroke="#dbe1d1" stroke-width=".12"/></pattern></defs><rect x="0" y="0" width="${p.site.width}" height="${p.site.depth}" fill="#f3f5eb" stroke="#94a382" stroke-width=".35"/><rect width="${p.site.width}" height="${p.site.depth}" fill="url(#grid)"/>${setbackRect}<text x="0" y="-3" font-size="2.2" fill="#526249">${esc(p.name)} · ${p.instances.length}/12 two-story cabins${featSummary}</text><text x="${p.site.width}" y="-3" text-anchor="end" font-size="2.3" fill="#526249">N ↑</text>${paths}${features}${cabins}<text x="${p.site.width/2}" y="${p.site.depth+4}" text-anchor="middle" font-size="2.2" fill="#526249">${p.site.width} × ${p.site.depth} ft${sb?` · ${sb} ft setback`:''} · front = triangle</text>${exporting?`<text x="0" y="${p.site.depth+9}" font-size="1.8" fill="#526249">Concept layout · source CAD ${asset.source_revision.slice(0,12)} · engineering review pending</text>`:''}</svg>`;
}
function renderPlan(){if(!camera)fitCamera();$('plan').innerHTML=planSvg();}
function renderPalette(){
  const set=$('palette-set').value,q=$('search').value.trim().toLowerCase();
  $('palette').replaceChildren();
  if(['all','vcs','housing'].includes(set)&&(!q||'two-story campus cabin seed eco-home'.includes(q))){
    const b=document.createElement('button');b.className='icon-card cabin';b.id='cabin-icon';b.disabled=p.instances.length>=12;
    b.innerHTML='<img src="data/village/wiki-cabin.png" alt=""><span><strong>Two-story campus cabin</strong><small>Source CAD · place in village +</small></span>';
    if(b.disabled)b.querySelector('small').textContent='All 12 placed · remove one to add';
    b.onclick=addCabin;$('palette').append(b);
  }
  for(const h of (p.customHomes||[])){
    if(!['all','housing'].includes(set))continue;
    if(q&&!h.name.toLowerCase().includes(q))continue;
    const b=document.createElement('button');b.className='icon-card cabin placeable';b.dataset.moduleType=`custom:${h.id}`;
    b.innerHTML=`<div style="width:54px;height:54px;border-radius:5px;background:#e6dff2;border:1.5px solid #5b4885;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#5b4885;">CAD</div><span><strong>${esc(h.name)}</strong><small>${h.w}×${h.d} ft · Iconic CAD home +</small></span>`;
    b.onclick=()=>addFeature(`custom:${h.id}`);
    $('palette').append(b);
  }
  const icons=filterIcons(libraryIcons,set,q).sort((a,b)=>(b.available?1:0)-(a.available?1:0));
  for(const i of icons){
    const placeable=Boolean(i.available&&i.moduleType&&VILLAGE_MODULES[i.moduleType]);
    const spec=placeable?VILLAGE_MODULES[i.moduleType]:null;
    const b=document.createElement('button');
    b.className='icon-card'+(placeable?' placeable':'');
    b.disabled=!placeable;
    b.title=placeable?`${i.name} (${spec.w}×${spec.d} ft) — click to place in village`:`${i.name} — not available for placement yet`;
    b.innerHTML=`${i.image?`<img src="${esc(i.image)}" alt="" loading="lazy" width="120" height="120">`:`<span aria-hidden="true" class="sprite" style="background-position:${(i.index%8)/7*100}% ${Math.floor(i.index/8)/3*100}%"></span>`}<span>${esc(i.name)}<small>${placeable?`${spec.w}×${spec.d} ft · place +`:(i.id?esc(i.id)+' · ':'')+'Not available yet'}</small></span>`;
    if(placeable){b.dataset.moduleType=i.moduleType;b.onclick=()=>addFeature(i.moduleType);}
    if(i.id)b.dataset.registryId=i.id;
    if(i.source_url)b.title+=`\n${i.id} · ${i.wiki_target}\n${i.source_url}`;
    $('palette').append(b);
  }
  const totalPlaceable=1+libraryIcons.filter(i=>i.available&&i.moduleType).length+(p.customHomes||[]).length;
  $('palette-count').textContent=`${icons.length} of ${libraryIcons.length} icons · ${totalPlaceable} placeable in library`;
  if(!$('palette').children.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='No matching icons in this set. Try All library icons or another search.';$('palette').append(empty);}
}
function findSelected(doc=p){
  const cab=doc.instances.find(j=>j.id===selected);
  if(cab) return {kind:'cabin',item:cab,label:`Cabin ${doc.instances.indexOf(cab)+1}`};
  const feat=(doc.features||[]).find(j=>j.id===selected);
  if(feat) return {kind:'feature',item:feat,label:moduleSpec(feat.type,doc.customHomes||[])?.name||feat.type};
  const seg=(doc.paths||[]).find(j=>j.id===selected);
  if(seg) return {kind:'path',item:seg,label:(PATH_TYPES[seg.kind]?.label||'Path')+` (${Math.round(Math.hypot(seg.x2-seg.x1,seg.y2-seg.y1))} ft)`};
  return null;
}
function renderSelection(){
  const hit=findSelected();
  if(!hit){$('selection').innerHTML='<span>Select a cabin, village module, or path to edit or remove it.</span>';return;}
  if(hit.kind==='path'){
    $('selection').innerHTML=`<strong>${esc(hit.label)}</strong><button id="remove">Remove path</button>`;
    $('remove').onclick=()=>update(n=>{if(n.paths)n.paths=n.paths.filter(j=>j.id!==selected);selected=null;});
    return;
  }
  const i=hit.item;
  $('selection').innerHTML=`<strong>${esc(hit.label)}</strong><label>East (ft)<input id="pos-x" type="number" step="1" value="${Number(i.x.toFixed(2))}"></label><label>North (ft)<input id="pos-y" type="number" step="1" value="${Number(i.y.toFixed(2))}"></label><button id="rotate">Rotate · ${i.rotation}°</button><button id="remove">Remove</button>`;
  for(const axis of ['x','y'])$(`pos-${axis}`).onchange=e=>update(n=>{const h=findSelected(n);if(h)h.item[axis]=Number(e.target.value);});
  $('rotate').onclick=rotate;
  $('remove').onclick=()=>update(n=>{
    const removed=(n.features||[]).find(j=>j.id===selected);
    n.instances=n.instances.filter(j=>j.id!==selected);
    if(n.features)n.features=n.features.filter(j=>j.id!==selected);
    // Prune unused custom home definitions when their last placed instance is removed.
    if(removed&&typeof removed.type==='string'&&removed.type.startsWith('custom:')&&Array.isArray(n.customHomes)){
      const stillUsed=(n.features||[]).some(j=>j.type===removed.type);
      if(!stillUsed)n.customHomes=n.customHomes.filter(h=>`custom:${h.id}`!==removed.type);
    }
    selected=null;
  });
}
function renderChecks(){
  const r=review(p,asset);
  const fOut=r.featureOutside||[], fOv=r.featureOverlaps||[];
  $('review-summary').textContent=`· ${r.outside.length+r.overlaps.length+r.close.length+fOut.length+fOv.length} flags`;
  const rows=[`${r.count}/12 cabins placed · 2 stories per cabin`+((p.features||[]).length?` · ${(p.features||[]).length} village module${(p.features||[]).length===1?'':'s'}`:''),
    r.outside.length?`Outside site: cabin ${r.outside.join(', ')}`:'All cabin envelopes inside site',
    r.overlaps.length?`Overlapping pairs: ${r.overlaps.map(a=>a.join(' & ')).join('; ')}`:'No overlapping cabin envelopes',
    r.close.length?`Below ${p.gap} ft planning clearance: ${r.close.map(a=>a.join(' & ')).join('; ')}`:`All pairs meet your ${p.gap} ft planning clearance`,
    ...(fOut.length?[`Modules outside site: ${fOut.join(', ')}`]:[]),
    ...(fOv.length?[`Overlapping modules: ${fOv.map(a=>a.join(' & ')).join('; ')}`]:[]),
    p.shared.trim()?'Shared-space notes recorded':'Shared-space plan still to be described'];
  $('checks').innerHTML=`<ul>${rows.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`;
}
function renderChat(){
  $('chat-log').replaceChildren();
  for(const m of p.conversation){const div=document.createElement('div');div.className='chat-message'+(m.role==='user'?' user':'');const label=document.createElement('strong');label.textContent=m.role==='user'?'YOU':'VILLAGE GUIDE';div.append(label,document.createTextNode(m.content));$('chat-log').append(div);}
  $('chat-log').scrollTop=$('chat-log').scrollHeight;
}
function renderSystems(){
  const el=$('systems-dashboard'), sum=$('systems-summary');
  if(!el)return;
  const s=villageSystems(p);
  if(sum)sum.textContent=`· ${s.residentsMin}–${s.residentsMax} residents · ${s.pvKw} kW PV · ${s.waterGal.toLocaleString()} gal water`;
  el.innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;margin:8px 0;font-size:12px;">`+
    `<div style="padding:8px;border:1px solid var(--line);border-radius:6px;background:#f7faee;"><strong>Housing</strong><div>${s.cabins} cabins${s.customHomesPlaced?` + ${s.customHomesPlaced} CAD`:''}</div><small class="muted">${s.residentsMin}–${s.residentsMax} residents</small></div>`+
    `<div style="padding:8px;border:1px solid var(--line);border-radius:6px;background:#f3f7fc;"><strong>Energy</strong><div>${s.pvKw} kW PV (${s.pvCount}×)</div><small class="muted">${s.storageKwh} kWh battery · ~${s.estLoadKw} kW load</small></div>`+
    `<div style="padding:8px;border:1px solid var(--line);border-radius:6px;background:#f1f9fb;"><strong>Water &amp; Waste</strong><div>${s.waterGal.toLocaleString()} gal (${s.cisternCount}×)</div><small class="muted">${s.purificationCount} purif. · ${s.biodigesterCount} biodig.</small></div>`+
    `<div style="padding:8px;border:1px solid var(--line);border-radius:6px;background:#faf6ee;"><strong>Shared &amp; Food</strong><div>${s.kitchenCount} kit. · ${s.bathCount} bath</div><small class="muted">${s.growingSqFt} sq ft growing</small></div>`+
    `</div>`;
}
function renderMissions(){
  const el=$('village-missions');
  if(!el)return;
  const items=evaluateVillageMissions(p,asset);
  const done=items.filter(i=>i.done).length;
  const pct=items.length?Math.round((done/items.length)*100):0;
  const allDone=done===items.length&&items.length>0;
  const nextTodo=items.find(i=>!i.done);
  el.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;"><strong style="font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:${allDone?'#226630':'inherit'};">${allDone?'✓ Campus Mission Complete!':'Live Campus Mission'}</strong><span class="pill" style="font-size:11px;padding:1px 7px;">${pct}% · ${done}/${items.length}</span></div>`+
    `<div style="height:6px;background:#dde5d2;border-radius:99px;overflow:hidden;margin-bottom:7px;"><div style="height:100%;width:${pct}%;background:${allDone?'#2e7d32':'#4f8a4b'};transition:width 0.25s ease;"></div></div>`+
    `<ul style="list-style:none;margin:0;padding:0;font-size:12px;line-height:1.55;">`+
    items.map(i=>`<li style="color:${i.done?'#2a6f35':'inherit'};font-weight:${i.done?'600':'400'};">${i.done?'✓':'○'} ${esc(i.label)}</li>`).join('')+
    `</ul>`+
    (nextTodo?`<div style="margin-top:7px;padding:6px 8px;background:#eef4e2;border-left:3px solid #4f8a4b;border-radius:4px;font-size:11px;line-height:1.4;"><strong>Next:</strong> ${esc(nextTodo.hint)}`+(nextTodo.palette?` <button type="button" id="mission-open-palette" data-palette="${esc(nextTodo.palette)}" style="margin-left:4px;padding:2px 6px;font-size:10px;">Open ${esc(nextTodo.palette)} icons</button>`:'')+`</div>`:`<div style="margin-top:7px;padding:6px 8px;background:#e4f4e7;border-left:3px solid #2e7d32;border-radius:4px;font-size:11px;">All campus goals passed! Switch to <strong>3D village</strong> and try the Sun slider or Export 3D (.obj).</div>`);
  $('mission-open-palette')?.addEventListener('click',e=>{
    const pal=e.currentTarget.dataset.palette;
    if(pal&&SETS[pal])update(n=>{n.palette=pal;});
  });
}
function render(fit=false){
  if(fit)fitCamera();
  $('name').value=p.name;$('site-width').value=p.site.width;$('site-depth').value=p.site.depth;$('gap').value=p.gap;
  if($('setback')){
    $('setback').max=String(Math.max(0,Math.floor(Math.min(p.site.width,p.site.depth)/2-5)));
    $('setback').value=p.setback||0;
  }
  $('site-notes').value=p.notes;$('shared-notes').value=p.shared;$('palette-set').value=p.palette;
  const featCount=(p.features||[]).length;
  $('count').textContent=`${p.instances.length} / 12 cabins`+(featCount?` · ${featCount} module${featCount===1?'':'s'}`:'');$('add').disabled=p.instances.length>=12;
  $('undo').disabled=!history.length;$('redo').disabled=!future.length;
  $('step-title').textContent=STEPS[p.step].title;$('step-text').textContent=STEPS[p.step].text;
  $('next').textContent=p.step===3?'Review my layout':'Continue →';
  $('steps').innerHTML=STEPS.map((s,i)=>`<button data-step="${i}" aria-label="Step ${i+1}: ${s.title}" ${i===p.step?'aria-current="step"':''}>${i+1}</button>`).join('');
  $('steps').querySelectorAll('button').forEach(b=>b.onclick=()=>goStep(Number(b.dataset.step)));
  renderPalette();renderPlan();renderSelection();renderChecks();renderSystems();renderMissions();renderChat();
  const clearP=$('clear-paths');if(clearP)clearP.hidden=!(p.paths&&p.paths.length);
  if(view&&mode==='3d'){view.render(viewProject(p,asset),selected,{fitView:fit});if(typeof view.setSunHour==='function')view.setSunHour(sunHour);}
}
function goStep(step){update(n=>{n.step=step;n.palette=STEPS[step].set;});}
function addCabin(){
  const added=update(n=>{const cabin=individualCabin(n,asset);n.instances.push(cabin);selected=cabin.id;},{fit:true});
  if(added)notice(`Cabin ${p.instances.length} placed and selected. ${mode==='3d'?'Use Site plan to drag the cabin, or edit its East/North coordinates below.':'Drag it to refine its position.'}`);
}
function addFeature(type){
  const spec=moduleSpec(type,p.customHomes||[]);
  if(!spec)return;
  const isFirst=(p.instances.length+(p.features||[]).length)===0;
  const added=update(n=>{
    if(!Array.isArray(n.features))n.features=[];
    const feat=placeFeature(n,type,asset);
    n.features.push(feat);
    selected=feat.id;
  },{fit:isFirst});
  if(added){
    if(mode==='plan')$('plan').focus();
    notice(`${spec.name} (${spec.w}×${spec.d} ft) placed and selected. ${mode==='3d'?'Use Site plan to drag it, or edit its East/North coordinates below.':'Drag it on the site plan or press R to rotate.'}`);
  }
}
function renderNavigation(){
  $('navigation-3d').hidden=mode!=='3d';
  $('pan-view').setAttribute('aria-pressed',String(navigationMode==='pan'));
  $('orbit-view').setAttribute('aria-pressed',String(navigationMode==='orbit'));
  $('view-units').textContent=mode==='3d'?'3D · source cabin geometry':'Feet · north ↑ · triangle = porch/front';
  $('view-help').textContent=mode==='3d'?`Drag to ${navigationMode} · scroll or pinch to zoom`:'Drag cabin to place · drag background to pan · scroll to zoom';
  if(view && typeof view.setNavigationMode==='function')view.setNavigationMode(navigationMode);
  else if(view){
    // An older cached viewer can still render and orbit. Do not call a missing
    // method or misreport a script-version mismatch as missing WebGL support.
    $('pan-view').disabled=true;$('orbit-view').setAttribute('aria-pressed','true');
    $('pan-view').setAttribute('aria-pressed','false');
    $('view-help').textContent='Drag to orbit · scroll to zoom · reload for pan controls';
  }
}
function rotate(){update(n=>{const h=findSelected(n);if(h&&h.kind!=='path')h.item.rotation=(h.item.rotation+90)%360;});}
function addChat(role,content){p.conversation.push({role,content});p.conversation=p.conversation.slice(-30);persist();renderChat();}
function ask(text){
  addChat('user',text);const answer=tutorAnswer(text,p,asset);
  if(answer.palette){p.palette=answer.palette;$('palette-set').value=answer.palette;$('search').value='';renderPalette();}
  addChat('assistant',answer.reply);persist();
}
function download(data,name,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function point(e){const svg=$('plan').querySelector('svg');return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());}
function stopPathMode(){
  if(!pathMode&&!pathStart)return;
  pathMode=null;pathStart=null;
  document.querySelectorAll('[data-path]').forEach(b=>b.setAttribute('aria-pressed','false'));
  renderPlan();
}
function cancelDrag(){if(!drag)return;drag=null;renderPlan();}
function wire(){
  $('palette-set').onchange=e=>{p.palette=e.target.value;persist();renderPalette();};$('search').oninput=renderPalette;
  $('add').onclick=addCabin;
  for(const pattern of ['courtyard','rows'])$(pattern).onclick=()=>{stopPathMode();commit(layout(p,asset,pattern),{fit:true});notice('Twelve source cabins arranged. Drag to refine; Undo restores the previous layout.');};
  $('name').onchange=e=>update(n=>{n.name=e.target.value.trim();});
  for(const key of ['width','depth'])$(`site-${key}`).onchange=e=>update(n=>{
    n.site[key]=Number(e.target.value);
    const maxSb=Math.max(0,Math.floor(Math.min(n.site.width,n.site.depth)/2-5));
    if((n.setback||0)>maxSb)n.setback=maxSb;
  },{fit:true});
  $('gap').onchange=e=>update(n=>{n.gap=Number(e.target.value);});
  $('setback')?.addEventListener('change',e=>update(n=>{n.setback=Number(e.target.value);}));
  $('site-notes').onchange=e=>update(n=>{n.notes=e.target.value;});$('shared-notes').onchange=e=>update(n=>{n.shared=e.target.value;});
  $('next').onclick=()=>{
    if(p.step===1&&p.instances.length!==12){notice('Place all twelve cabins before continuing, or use an arrangement button.',true);return;}
    if(p.step===2&&!p.shared.trim()){notice('Describe your shared-space plan before continuing.',true);$('shared-notes').focus();return;}
    if(p.step===3){ask('Check my layout');$('checks').parentElement.open=true;}else goStep(p.step+1);
  };
  $('undo').onclick=()=>{if(!history.length)return;stopPathMode();future.push(copy());p=history.pop();persist();render();};
  $('redo').onclick=()=>{if(!future.length)return;stopPathMode();history.push(copy());p=future.pop();persist();render();};
  $('fit').onclick=()=>{fitCamera();renderPlan();view?.fit();if(view&&typeof view.setSunHour==='function')view.setSunHour(sunHour);};
  $('tab-plan').onclick=()=>{mode='plan';$('plan').hidden=false;$('village-3d').hidden=true;$('tab-plan').setAttribute('aria-pressed','true');$('tab-3d').setAttribute('aria-pressed','false');renderNavigation();};
  $('tab-3d').onclick=()=>{
    try{mode='3d';stopPathMode();$('plan').hidden=true;$('village-3d').hidden=false;$('tab-plan').setAttribute('aria-pressed','false');$('tab-3d').setAttribute('aria-pressed','true');
      if(!view)view=createStudioView($('village-3d'),select);
      renderNavigation();
      view.render(viewProject(p,asset),selected,{fitView:true});
      if(typeof view.setSunHour==='function')view.setSunHour(sunHour);
    }catch(e){console.error('Village 3D view could not open:',e);$('tab-plan').click();notice(`The 3D view could not open: ${e.message}. Reload the page to try again; your layout is saved.`,true);}
  };
  $('sun-hour')?.addEventListener('input',e=>{
    sunHour=Number(e.target.value);
    const hrs=Math.floor(sunHour), mins=Math.round((sunHour-hrs)*60);
    const lbl=$('sun-label');if(lbl)lbl.textContent=`${String(hrs).padStart(2,'0')}:${String(mins).padStart(2,'0')}`;
    if(view&&typeof view.setSunHour==='function')view.setSunHour(sunHour);
  });
  $('import-cad')?.addEventListener('click',()=>$('cad-file').click());
  $('cad-file')?.addEventListener('change',async e=>{
    const f=e.target.files[0];if(!f)return;
    try{
      if(f.size>1_000_000)throw Error('Iconic CAD files must be under 1 MB.');
      const raw=JSON.parse(await f.text());
      const home=parseIconicCadHome(raw,p.customHomes||[]);
      const ok=update(n=>{
        if(!Array.isArray(n.customHomes))n.customHomes=[];
        if(!Array.isArray(n.features))n.features=[];
        n.customHomes.push(home);
        const feat=placeFeature(n,`custom:${home.id}`,asset);
        n.features.push(feat);
        selected=feat.id;
      },{fit:true});
      if(ok)notice(`Imported Iconic CAD home "${home.name}" (${home.w}×${home.d} ft) and placed it on the site plan.`);
    }catch(err){notice(`Could not import Iconic CAD file: ${err.message}`,true);}
    finally{$('cad-file').value='';}
  });
  $('share-village')?.addEventListener('click',async ()=>{
    try{
      const token=await encodeVillageShare(p);
      const url=`${location.href.split('#')[0]}#share=${token}`;
      if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(url);notice('Shareable village link copied to clipboard!');}
      else window.prompt('Copy this shareable village link:',url);
    }catch(err){notice(`Could not build share link: ${err.message}`,true);}
  });
  document.querySelectorAll('[data-path]').forEach(btn=>btn.addEventListener('click',()=>{
    const k=btn.dataset.path;
    pathMode=pathMode===k?null:k;
    pathStart=null;
    document.querySelectorAll('[data-path]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.path===pathMode)));
    if(pathMode)notice(`Drawing ${PATH_TYPES[pathMode].label.toLowerCase()}: click start point, then end point on the site plan (Esc to stop).`);
    else notice('Path drawing off.');
    renderPlan();
  }));
  $('clear-paths')?.addEventListener('click',()=>{
    const hit=findSelected();
    if(hit&&hit.kind==='path')selected=null;
    update(n=>{n.paths=[];});
    notice('Cleared infrastructure paths.');
  });
  $('pan-view').onclick=()=>{navigationMode='pan';renderNavigation();};
  $('orbit-view').onclick=()=>{navigationMode='orbit';renderNavigation();};
  $('save').onclick=()=>download(JSON.stringify(p,null,2)+'\n','iconic-village.json','application/json');
  $('export').onclick=()=>download(planSvg(true),'iconic-village-plan.svg','image/svg+xml');
  $('export-obj')?.addEventListener('click',()=>{
    if(!p.instances.length&&!(p.features||[]).length){notice('Place at least one cabin or village module before exporting 3D.',true);return;}
    download(exportVillageObj(p,asset),'iconic-village.obj','text/plain');
    notice('Exported 3D village (.obj in meters). Open in Blender, FreeCAD, or MeshLab.');
  });
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>250000)throw Error('Village project files must be under 250 KB.');const next=validateProject(JSON.parse(await f.text()),asset);commit(next,{fit:true});selected=null;renderSelection();notice('Village project opened.');}catch(e){notice(e.message+' Your current layout is retained.',true);}finally{$('file').value='';}};
  $('chat-form').onsubmit=e=>{e.preventDefault();const text=$('question').value.trim();if(!text)return;$('question').value='';ask(text);};
  document.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>ask(b.dataset.question));
  $('plan').addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const start=point(e);
    if(pathMode){
      const pt={x:Math.round(start.x*2)/2,y:Math.round((p.site.depth-start.y)*2)/2};
      if(!pathStart){pathStart=pt;renderPlan();}
      else{
        const s=pathStart; pathStart=null;
        if(Math.hypot(pt.x-s.x,pt.y-s.y)<0.5){renderPlan();e.preventDefault();return;}
        update(n=>{
          if(!Array.isArray(n.paths))n.paths=[];
          let num=1;while(n.paths.some(x=>x.id===`path-${num}`))num++;
          n.paths.push({id:`path-${num}`,kind:pathMode,x1:s.x,y1:s.y,x2:pt.x,y2:pt.y});
        });
      }
      e.preventDefault();return;
    }
    const pathEl=e.target.closest('[data-path-id]');
    if(pathEl){select(pathEl.dataset.pathId);$('plan').focus();e.preventDefault();return;}
    const group=e.target.closest('[data-cabin],[data-feature]');
    if(group){
      const id=group.dataset.cabin||group.dataset.feature;
      selected=id;renderSelection();view?.select(selected);
      const hit=findSelected();
      if(hit)drag={id,kind:hit.kind,start,original:{...hit.item},pointer:e.pointerId};
    }
    else drag={start,camera:[...camera],pointer:e.pointerId};
    $('plan').setPointerCapture(e.pointerId);$('plan').focus();e.preventDefault();
  });
  $('plan').addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const pt=point(e);
    if(drag.id){const dx=pt.x-drag.start.x,dy=pt.y-drag.start.y;drag.delta=[dx,dy];const sel=drag.kind==='feature'?`[data-feature="${drag.id}"]`:`[data-cabin="${drag.id}"]`;$('plan').querySelector(sel)?.setAttribute('transform',`translate(${dx} ${dy})`);}
    else{const dx=pt.x-drag.start.x,dy=pt.y-drag.start.y;camera[0]-=dx;camera[1]-=dy;$('plan').querySelector('svg').setAttribute('viewBox',camera.join(' '));}
  });
  $('plan').addEventListener('pointerup',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;const d=drag;drag=null;
    if(d.id&&d.delta){update(n=>{const list=d.kind==='feature'?(n.features||[]):n.instances;const i=list.find(j=>j.id===d.id);if(i){i.x=Math.round((d.original.x+d.delta[0])*2)/2;i.y=Math.round((d.original.y-d.delta[1])*2)/2;}});}
    else renderPlan();
  });
  $('plan').addEventListener('pointercancel',()=>{if(drag?.camera)camera=drag.camera;cancelDrag();});
  window.addEventListener('blur',cancelDrag);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(drag?.camera)camera=drag.camera;
      cancelDrag();
      stopPathMode();
      return;
    }
    const tag=document.activeElement?.tagName;
    if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return;
    const hit=selected?findSelected():null;
    if(e.key.toLowerCase()==='r'&&hit&&hit.kind!=='path'){e.preventDefault();rotate();}
  });
  $('plan').addEventListener('keydown',e=>{
    const el=e.target.closest('[data-cabin],[data-feature]');
    const id=el?.dataset.cabin||el?.dataset.feature;if(id)selected=id;
    if(e.key==='Enter'||e.key===' '){e.preventDefault();select(selected);return;}
    const hit=selected?findSelected():null;
    if(!hit)return;
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    if(delta){e.preventDefault();update(n=>{
      const h=findSelected(n);if(!h)return;
      if(h.kind==='path'){h.item.x1+=delta[0];h.item.x2+=delta[0];h.item.y1+=delta[1];h.item.y2+=delta[1];}
      else{h.item.x+=delta[0];h.item.y+=delta[1];}
    });}
  });
  $('challenge-shaded-pv')?.addEventListener('click',()=>{
    const ch=buildVillageFlawChallenge('shaded_pv',asset);
    commit(ch,{fit:true});
    notice('Challenge loaded: Move the shaded PV array south into open sunlight, then draw a campus path! Switch to 3D village + Sun slider to inspect shadows.');
  });
  $('challenge-setback')?.addEventListener('click',()=>{
    const ch=buildVillageFlawChallenge('setback_overlap',asset);
    commit(ch,{fit:true});
    notice('Challenge loaded: Fix the setback violation and overlapping cabins, then add a cistern, kitchen, and path.');
  });
  $('plan').addEventListener('wheel',e=>{e.preventDefault();const pt=point(e),scale=e.deltaY>0?1.12:1/1.12;if(camera[2]*scale<20||camera[2]*scale>4000)return;camera=[pt.x+(camera[0]-pt.x)*scale,pt.y+(camera[1]-pt.y)*scale,camera[2]*scale,camera[3]*scale];$('plan').querySelector('svg').setAttribute('viewBox',camera.join(' '));},{passive:false});
}
async function boot(){
  try{
    const [res,registryRes]=await Promise.all([fetch('data/village/cabin.json'),fetch('data/village/ichl-registry.json')]);
    if(!res.ok||!registryRes.ok)throw Error('Village library could not be loaded.');
    asset=await res.json();const registry=await registryRes.json();
    const enrichedRegistry=registry.icons.map(ic=>MODULE_BY_ICHL_ID[ic.id]?{...ic,available:true,moduleType:MODULE_BY_ICHL_ID[ic.id]}:ic);
    libraryIcons=[...ICONS,...enrichedRegistry];p=freshProject(asset);
    let restoreError='';
    let importedHomeNotice='';
    const restoreLocal=()=>{
      try{const saved=localStorage.getItem(KEY);if(saved)p=validateProject(JSON.parse(saved),asset);}
      catch{restoreError='Saved village could not be restored. A fresh layout is open; use Open project for a saved file.';}
    };
    if(location.hash&&location.hash.startsWith('#importHome=')){
      restoreLocal();
      const token=location.hash.slice(12);
      try{
        const rawHome=await decodeVillageShare(token);
        const home=parseIconicCadHome(rawHome,p.customHomes||[]);
        if(!Array.isArray(p.customHomes))p.customHomes=[];
        p.customHomes.push(home);
        if(!Array.isArray(p.features))p.features=[];
        const feat=placeFeature(p,`custom:${home.id}`,asset);
        p.features.push(feat);
        selected=feat.id;
        persist();
        importedHomeNotice=`Imported your Iconic CAD home "${home.name}" (${home.w}×${home.d} ft) and placed it on the campus!`;
      }catch(err){
        restoreError=`Could not import Iconic CAD home from handoff link (${err.message}).`;
      }
      history.replaceState(null,'',location.pathname+location.search);
    }else if(location.hash&&location.hash.startsWith('#share=')){
      const token=location.hash.slice(7);
      try{
        const decoded=validateProject(await decodeVillageShare(token),asset);
        const hasLocal=Boolean(localStorage.getItem(KEY));
        if(!hasLocal||confirm('Open shared village link? This will replace your locally saved village.')){
          p=decoded;persist();
        }else{
          restoreLocal();
        }
        history.replaceState(null,'',location.pathname+location.search);
      }catch(err){
        restoreLocal();
        restoreError=`Shared village link could not be decoded (${err.message}). Kept your local layout.`;
        history.replaceState(null,'',location.pathname+location.search);
      }
    }else{
      restoreLocal();
    }
    $('palette-set').innerHTML=Object.entries(SETS).map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
    $('dimensions').textContent=`Full envelope: ${(asset.bounds[3]/FT).toFixed(2)} × ${(asset.bounds[4]/FT).toFixed(2)} ft; ${(asset.bounds[5]/FT).toFixed(2)} ft high. Nominal 12×12 VCS modules differ from this specific 13×13 implementation.`;
    $('sources').innerHTML=SOURCES.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)} ↗</a>`).join('');
    wire();render(true);
    if(!p.conversation.length)addChat('assistant','Let’s design a village of twelve two-story cabins. Begin with the site, then try a courtyard or rows. I’ll help you check placement and think through shared spaces. Ask me to show any icon set as you need it.');
    notice(importedHomeNotice||restoreError||'Source cabin loaded. Set up your site to begin.',!!restoreError);
  }catch(e){notice(e.message,true);document.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true);}
}
boot();
