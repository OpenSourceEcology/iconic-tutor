import {membersFor, readIcons, readDeck, stock, presentationLink, validateIcon} from './slide-icons.js';
import {showModel} from './author-model.js';
const $ = id => document.getElementById(id);
const example='https://docs.google.com/presentation/d/1UWzIanNFRqPP5td7yyYe-ZYHQwtEC-d2u8VBY6wPIfs/edit#slide=id.h3f32c689cdc8225f_0_0';
let deck, deckSource, sequence=0, placed=[], members=[], instance;
const params=new URLSearchParams(location.search);
const projectId=params.get('project');
const projectRoute=/^[0-9a-f]{32}$/.test(projectId||'') ? '/api/authoring/projects/'+projectId : '';
if (params.has('part')) {
  const backParams = new URLSearchParams({part:params.get('part'),lesson:params.get('lesson') || 'geometry'});
  for (const key of ['used_in','initials','reference']) {
    if (params.get(key)) backParams.set(key,params.get(key));
  }
  if (projectRoute) backParams.set('project',projectId);
  $('back').href='coach.html?'+backParams;
  $('back').textContent='Return to part tutor';
}
const mode=await (await fetch('deployment.json')).json();
$('cad').hidden=mode.backend!=='same-origin';
function resetOutput(){ $('output').hidden=true; members=[]; }
function describe(icon){
  if(icon.kind==='stock') return icon.id+' · '+icon.size.join(' × ')+' in';
  return icon.count+' trusses · '+icon.span+' in span × '+icon.height+' in high · '+icon.pitch+' in on center · web '+icon.facing;
}
function render(){
  resetOutput(); $('icons').replaceChildren();
  for(const [index,row] of placed.entries()){
    const group=document.createElement('fieldset'), title=document.createElement('legend');
    title.textContent=describe(row.icon); group.append(title);
    for(const [i,axis] of ['X','Y','Z'].entries()){
      const label=document.createElement('label'), field=document.createElement('input');
      label.textContent=axis+' (in)'; field.type='number'; field.step='any'; field.value=row.origin[i];
      field.oninput=()=>{row.origin[i]=field.value;resetOutput();};
      label.append(field);group.append(label);
    }
    const remove=document.createElement('button'); remove.textContent='Remove';
    remove.onclick=()=>{placed.splice(index,1);render();};group.append(remove);
    $('icons').append(group);
  }
  $('preview').disabled=!placed.length;
}
function replaceIcons(icons, source){
  placed=icons.map((icon,i)=>({icon,source,origin:[i?'':'0','0','0']}));
  render();
  $('status').textContent=icons.length+' icon'+(icons.length===1?'':'s')+' read. Review the dimensions and origins.';
}
async function run(fn){
  try{ $('status').textContent='';await fn(); }
  catch(error){$('status').textContent=error.message;}
}
$('stock-form').onsubmit=e=>{e.preventDefault();run(()=>{
  placed.push({icon:stock($('stock').value),source:'Entered stock label',origin:[placed.length?'':'0','0','0']});render();
});};
$('example').onclick=()=>run(async()=>{
  const id=++sequence;
  const xml=await (await fetch('data/coach/truss-icons.xml')).text();
  if(id!==sequence)return;
  deck=null;$('slide-picker').hidden=true;$('pptx').value='';
  replaceIcons(readIcons(xml),example);
});
async function loadSlide(id){
  const index=$('slide').selectedIndex;
  placed=[];render();
  const xml=await deck.slide(index);
  if(id===sequence)replaceIcons(readIcons(xml),deckSource+' · slide '+(index+1));
}
async function openDeck(file,source,page,id){
  const incoming=await readDeck(file);
  const index=page ? await incoming.locate(page) : 0;
  if(id!==sequence)return;
  deck=incoming; deckSource=source;
  $('slide').replaceChildren(...Array.from({length:deck.count},(_,i)=>new Option(String(i+1),String(i+1))));
  $('slide-picker').hidden=false;
  $('slide').selectedIndex=index;
  if(index<0){$('status').textContent='Choose the slide to inspect from this export.';return;}
  await loadSlide(id);
}
function startImport(){
  placed=[];render();$('slide-picker').hidden=true;
  $('status').textContent='Reading the presentation…';
  return ++sequence;
}
$('pptx').onchange=()=>run(async()=>{
  const file=$('pptx').files[0]; if(!file)return;
  await openDeck(file,file.name,'',startImport());
});
$('link-form').onsubmit=e=>{e.preventDefault();run(async()=>{
  const link=presentationLink($('deck-url').value.trim()), id=startImport();
  let res;
  try {res=await fetch(link.exportUrl,{credentials:'omit',referrerPolicy:'no-referrer'});}
  catch {throw Error('Google could not serve this deck to the browser. Choose a PowerPoint export below.');}
  if(!res.ok || !res.headers.get('content-type')?.includes('presentation'))
    throw Error('Google did not return a public presentation. Choose a PowerPoint export below.');
  await openDeck(await res.blob(),link.source,link.page,id);
});};
$('link-form').inert = false;
$('stock-form').inert = false;
$('slide').onchange=()=>run(()=>loadSlide(++sequence));
$('preview').onclick=()=>run(()=>{
  resetOutput();
  const instances=placed.map(({icon,source,origin})=>{
    if(origin.some(s=>s.trim()===''||!Number.isFinite(Number(s))||Math.abs(Number(s))>90000)) throw Error('Give each icon a physical origin in inches before previewing.');
    return {icon,source,origin:origin.map(Number)};
  });
  members=instances.flatMap((r,i)=>membersFor(r.icon,r.origin,String(i+1)));
  if(members.length>1000) throw Error('Preview up to 1,000 solids at a time.');
  instance={schema:'ose-slide-icons/v1',units:'in',instances,members};
  showModel($('model'),members); $('output').hidden=false;$('cad-status').textContent='';
  $('status').textContent=members.length+' solids ready to inspect.';
});
function download(name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
$('instance').onclick=()=>download('slide-instance.json',new Blob([JSON.stringify(instance,null,2)],{type:'application/json'}));
$('macro').onclick=()=>run(async()=>{
  const data=JSON.stringify(members),res=await fetch('data/coach/stock_model.py');
  if(!res.ok)throw Error('Could not load the FreeCAD compiler.');
  const script=await res.text()+'\nmodel = build(json.loads('+JSON.stringify(data)+'))\nGui.activeDocument().activeView().viewAxonometric()\nGui.activeDocument().activeView().fitAll()\n';
  download('SlideIcons.FCMacro',new Blob([script],{type:'text/plain'}));
});
let project;
if(projectRoute && mode.backend==='same-origin') {
  const response=await fetch(projectRoute);
  if(response.ok) {
    project=await response.json();
    $('save-instance').hidden=!project.part || project.module_id!==params.get('part');
    const saved=project.instance?.slide_icons;
    if (!$('save-instance').hidden && saved?.schema==='ose-slide-icons/v1' && saved.units==='in') {
      try {
        if (!Array.isArray(saved.instances) || saved.instances.length>1000) throw Error();
        placed=saved.instances.map(row=>{
          if(!Array.isArray(row.origin)||row.origin.length!==3||!row.origin.every(Number.isFinite)) throw Error();
          return {icon:validateIcon(row.icon),source:String(row.source),origin:row.origin.map(String)};
        });
        render();$('status').textContent='Opened the icon inputs saved with '+project.module_id+'.';
      }catch{$('status').textContent='The saved icon inputs need review in the project editor.';}
    }
  }
}
if (!projectRoute && params.get('reference') === 'trimmer' && params.get('part') === 'MPL-01-2x6' && params.get('used_in') === 'ICHL-302') {
  const record = await (await fetch('data/coach/trimmer.json')).json();
  placed = record.instance.slide_icons.instances.map(row=>({
    icon:validateIcon(row.icon),source:row.source,origin:row.origin.map(String)
  }));
  render();
  $('preview').click();
}
$('save-instance').onclick=async()=>{
  const button=$('save-instance'); button.disabled=true;
  try {
    const response=await fetch(projectRoute+'/save',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({version:project.version,instance:{...project.instance,slide_icons:{schema:instance.schema,units:instance.units,instances:instance.instances}}})});
    const result=await response.json(); if(!response.ok)throw Error(result.error);
    project=result; $('cad-status').textContent='Saved icon inputs to '+project.module_id+' at revision '+project.version+'.';
  }catch(e){$('cad-status').textContent=e.message;}finally{button.disabled=false;}
};
$('cad').onclick=async()=>{
  $('cad').disabled=true;$('cad-status').textContent='Compiling in FreeCAD…';
  try{
    const res=await fetch('/api/slide-icons',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({members})});
    if(!res.ok)throw Error((await res.json()).error || 'Could not compile the model.');
    download('SlideIcons.FCStd',await res.blob());$('cad-status').textContent='Model generated. Open it in FreeCAD to inspect the solids.';
  }catch(e){$('cad-status').textContent=e.message;}finally{$('cad').disabled=false;}
};
