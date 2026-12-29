// A local reader for Iconic CAD contribution packets. Only the manifest and
// JPEGs are displayed. No HTML, scripts or drawings from the ZIP are embedded.
import {WALL_MODELS} from './coach-walls.js';

const fieldChecks = {
  bottom_plate:['Tape measure and square','Compare the layout marks with the stud locations in the drawing.'],
  studs:['Tape measure and square','Compare the stud count, spacing and orientation with the panel card.'],
  opening_frame:['Tape measure','Compare the opening width, height and sill location with the drawing.'],
  header:['Panel card and stock list','Identify the supporting members on each side of the opening.'],
  top_plates:['Straightedge and tape measure','Look for differences in plate lengths and joint locations.'],
  sheathing:['Square and tape measure','Compare sheet edges and cutouts with the drawing.'],
  fasteners:['Project fastening schedule','Compare the recorded pattern with the project specification.'],
};
async function read(zip,path,max) {
  const entry=zip.file(path);
  if (!entry) throw Error('Missing '+path);
  return new Promise((resolve,reject)=>{
    const chunks=[], stream=entry.internalStream('uint8array');
    stream.on('data',chunk=>{
      max-=chunk.length;
      if (max<0) { stream.pause(); reject(Error('Workshop item exceeds size limit.')); }
      else chunks.push(chunk);
    });
    stream.on('error',reject);
    stream.on('end',()=>resolve(new Blob(chunks,{type:'image/jpeg'})));
    stream.resume();
  });
}

export async function openPacket(file) {
  if (file.size>128*1024*1024) throw Error('Choose a CAD workshop ZIP under 128 MB.');
  const {default:JSZip}=await import('../vendor/jszip.min.mjs');
  const zip=await JSZip.loadAsync(await file.arrayBuffer());
  const data=JSON.parse(await (await read(zip,'field-log.json',8*1024*1024)).text());
  if (data.schema!=='iconic.field-log/1' || !Array.isArray(data.panels) || !data.panels.length ||
    !data.panels.every(p=>typeof p?.module==='string' && /^P-\d+$/.test(p.panel) &&
      Array.isArray(p.steps) && p.steps.length && p.steps.every(s=>typeof s?.title==='string' && typeof s.id==='string') &&
      Array.isArray(p.evidence) && p.evidence.length<=8 && p.evidence.every((e,i)=>e?.path===p.panel+'/photo-'+(i+1)+'.jpg'))) {
    throw Error('Choose an Iconic CAD workshop packet with recorded panels.');
  }
  return {data, photo:path=>read(zip,path,15*1024*1024)};
}

export function mountFieldViewer(host) {
  const field=document.createElement('details');
  field.className='field-viewer';
  field.innerHTML=`<summary>Workshop photos and checks</summary>
    <p>Follow the model or open a contribution ZIP from CAD’s Workshop log. Photos stay in this tab.</p>
    <input aria-label="Workshop ZIP" type="file" accept=".zip">
    <p role="status"></p><select aria-label="Logged panel" hidden></select>
    <select aria-label="Recorded stage" hidden></select>
    <div class="field-text"></div><div class="field-photos"></div>`;
  host.append(field);
  const [panel,stage]=field.querySelectorAll('select');
  const input=field.querySelector('input'), status=field.querySelector('[role=status]');
  const notes=field.querySelector('.field-text'), photos=field.querySelector('.field-photos');
  const slider=document.getElementById('cs-slider'),source=document.getElementById('cs-source');
  const watch=document.getElementById('cs-watch');
  let packet,revision=0;
  const urls=[];
  const selected=()=>packet?.data.panels[panel.selectedIndex];
  const models=Object.values(WALL_MODELS);
  function line(text) {
    const p=document.createElement('p');
    p.textContent=text;
    notes.append(p);
  }
  async function draw() {
    const current=++revision;
    urls.splice(0).forEach(url=>URL.revokeObjectURL(url));
    notes.replaceChildren();
    photos.replaceChildren();
    if (!field.open) return;
    if (watch.hidden) { line('Return to Watch mode to compare the steps.'); return; }
    const row=selected(), model=models.find(m=>m.id===source.textContent);
    const match=!row || model?.id===row.module;
    stage.hidden=match;
    const step=match ? model?.stages[Number(slider.value)] : row.steps[stage.selectedIndex];
    if (!step) return;
    if (!match) line('The recorded panel differs from the model above. Use the recorded stage menu to inspect its evidence.');
    const [tools,check]=fieldChecks[step.id] || ['Panel drawing','Compare against the original drawing.'];
    line(step.title+' · '+tools);
    line(check);
    if (!row) return;
    line('Observation · '+(row.notes || 'None recorded'));
    if (row.proposal) line('Proposed change · '+row.proposal);
    line('Review · '+row.decision+' '+(row.feedback||''));
    const items=row.evidence.filter(e=>e.stage===step.id);
    if (!items.length) line('No photo for this step.');
    for (const item of items) {
      try {
        const blob=await packet.photo(item.path);
        if (revision!==current) return;
        const img=new Image();
        img.src=URL.createObjectURL(blob);
        urls.push(img.src);
        img.alt=row.panel+' · '+step.title;
        photos.append(img);
      } catch (err) { if (revision===current) line(err.message); }
    }
  }
  panel.onchange=()=>{
    const row=selected();
    stage.replaceChildren(...row.steps.map(s=>new Option(s.title,s.id)));
    const type=Object.keys(WALL_MODELS).find(key=>WALL_MODELS[key].id===row.module);
    if (type) {
      const selector=document.getElementById('cs-catalog');
      selector.value=row.module;
      selector.dispatchEvent(new Event('change'));
    }
    const first=row.evidence[0]?.stage;
    const index=row.steps.findIndex(s=>s.id===first);
    stage.selectedIndex=Math.max(index,0);
    if (type) {
      slider.value=String(Math.max(0,WALL_MODELS[type].stages.findIndex(s=>s.id===first)));
      slider.dispatchEvent(new Event('input'));
    }
    draw();
  };
  input.onchange=async()=>{
    if (!input.files[0]) return;
    input.disabled=true;
    try {
      packet=await openPacket(input.files[0]);
      panel.replaceChildren(...packet.data.panels.map(p=>new Option(p.panel+' · '+p.module)));
      panel.hidden=false;
      status.textContent=packet.data.project+' · '+packet.data.panels.length+' logged panels';
      panel.onchange();
    } catch (err) { status.textContent=err.message; }
    finally { input.value=''; input.disabled=false; }
  };
  stage.onchange=field.ontoggle=draw;
  new MutationObserver(draw).observe(source,{childList:true});
  new MutationObserver(draw).observe(watch,{attributes:true,attributeFilter:['hidden']});
}
