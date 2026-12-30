import {albums, lessonMedia, loadCatalog} from './lesson-media.js';
import {setupGallery} from './media-gallery.js';
import {schemaFile,wikitext,START,END} from './kickoff-core.js';
import {schemaFileName,saveFile} from './wiki-file.js';
import {consumeInvitation} from './workshop-invite.js';
const invitation = consumeInvitation();
const $ = id => document.getElementById(id);
const make = (tag,props={}) => Object.assign(document.createElement(tag),props);
const load = async path => {
  const response = await fetch(path);
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Unable to open collection.');
  return data;
};
const requested = new URLSearchParams(location.search).get('about');
const directoryOnly = !requested && location.hash === '#media';
const id = /^ICHL-\d{3}$/.test(requested) ? requested : 'ICHL-011';
const item = await load('data/kickoff/'+id+'.json');
const schemas = await load('data/kickoff/schemas.json');
if (requested === id) lessonMedia($('lesson-media'), id, {framesOnly: true});
if(id!=='ICHL-011') $('back').nextElementSibling.hidden=true;
$('back').textContent = id+' · '+item.name;
$('back').href = 'kickoff.html?about='+id;
$('workstation').href = 'http://127.0.0.1:8779/evidence.html?about='+id;
$('scope').textContent = item.known.find(k=>k.field==='boundary')?.text;
$('q').value = id==='ICHL-011'?'water meter assembly':item.name;
let visible = [], model, effort, page = 0, workshop = false;
const selection = new Map(), observations = new Map();
const selected = () => [...selection.values()].sort((a,b)=>a.path.localeCompare(b.path,undefined,{numeric:true}));
const title = x => x.metadata.photo ? x.path.split('/')[0]+' · '+x.metadata.sequence : x.path;
const note = text => $('status').textContent = text;
function render() {
  $('gallery').replaceChildren(...visible.map(x=>{
    const tile = make('label'), box = make('input',{type:'checkbox',checked:selection.has(x.id)});
    box.onchange = () => {
      if (box.checked) selection.set(x.id,x);
      else selection.delete(x.id);
      update();
    };
    tile.append(make('img',{src:x.src,alt:title(x),loading:'lazy'}),box,title(x));
    return tile;
  }));
  update();
}
function update() {
  const list = selected(), done = list.filter(x=>observations.has(x.id)).length;
  $('manifest').disabled = !list.length;
  $('inspect').disabled = done===list.length;
  $('export').hidden = !list.length || done!==list.length;
  note(list.length+' selected · '+done+' with notes. Review covers these frames only.');
  $('notes').replaceChildren(...list.map(x=>{
    const row = make('article'), a = make('a',{href:x.src,target:'_blank',rel:'noopener'});
    a.append(make('img',{src:x.src,alt:title(x),loading:'lazy'}));
    const info = make('div'), obs = observations.get(x.id);
    info.append(make('strong',{textContent:title(x)+' · '+x.metadata.kind}));
    if (obs) {
      for (const [k,label] of [['parts','Visible details'],['gap','Unresolved']]) {
        const field = make('label',{textContent:label}), input = make('textarea',{rows:4,value:obs[k]});
        input.oninput = ()=>obs[k]=input.value;
        field.append(input); info.append(field);
      }
    } else {
      const add = make('button',{textContent:'Write notes'});
      add.onclick = ()=>{observations.set(x.id,{parts:'',gap:'',by:'Reviewer'});update();};
      info.append(make('p'),add);
    }
    row.append(a,info);
    return row;
  }));
}
async function search(index=0){
  const data = await load('/api/media?'+new URLSearchParams({q:$('q').value,folder:$('folder').value,page:index}));
  page=index;
  $('prev').hidden=page===0;
  $('next').hidden=(page+1)*48>=data.total;
  model = data.model; effort = data.effort;
  visible = data.items.map(x=>({...x,src:'/api/frame/'+x.id}));
  $('count').textContent = (page*48+(visible.length?1:0))+'–'+(page*48+visible.length)+' of '+data.total+' unique indexed files in this filter. '+
    ($('q').value?'Ranked by visual similarity. ':'Sorted by path. ')+(model?model+' · '+effort:'Manual review');
  $('inspect').hidden = !model;
  $('local').hidden = false;
  render();
}
$('prev').onclick=()=>search(page-1).catch(err=>note(err.message));
$('next').onclick=()=>search(page+1).catch(err=>note(err.message));
$('search').onsubmit = e=>{e.preventDefault();search().catch(err=>note(err.message));};
$('files').onchange = ()=>{
  $('sample').hidden=true; selection.clear();
  visible = [...$('files').files].map(f=>({id:crypto.randomUUID(),path:f.name,src:URL.createObjectURL(f),metadata:{kind:'local file'}}));
  render();
};
$('choose').onclick = ()=>{for(const x of visible) selection.set(x.id,x);render();};
$('clear').onclick = ()=>{selection.clear();render();};
$('inspect').onclick = async ()=>{
  const todo = selected().filter(x=>!observations.has(x.id));
  const controls = [...document.querySelectorAll('button,input,textarea')];
  try {
    while(todo.length){
      controls.forEach(c=>c.disabled=true);
      note((workshop?'Reading images on the workshop server · ':'Reading images locally · ')+todo.length+' remaining');
      const ids = todo.splice(0,4).map(x=>x.id);
      const res = await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({module:id,ids})});
      const rows = await res.json().catch(()=>({error:'The server did not answer in time. Try fewer photos.'}));
      if(!res.ok||!Array.isArray(rows)) throw Error(rows.error);
      for(const row of rows) observations.set(row.id,{...row,by:model});
    }
    controls.forEach(c=>c.disabled=false);update();
  } catch(err) {
    controls.forEach(c=>c.disabled=false);update();note('Review paused. '+err.message);
  }
};
const frames = ()=>selected().map(({src,...x})=>({...x,observation:observations.get(x.id)}));
$('manifest').onclick = ()=>saveFile(id+'-selection.json',{module:id,query:$('sample').hidden?$('q').value:$('filter').value,frames:frames(),status:'Editorial shortlist only. Check rights, consent and original resolution before publication.'});
function write(kind) {
  const rows = [];
  for(const x of frames()){
    const clean = s=>String(s).replace(/\s+/g,' ').trim(), obs=x.observation;
    if(!clean(obs.parts)||!clean(obs.gap)) return note('Fill both fields for each frame before exporting.');
    const proof = [obs.by,x.metadata.album,x.metadata.photo||x.path,x.id].filter(Boolean).map(clean).join(' · ');
    rows.push({kind:'SEEN',field:'parts',text:(obs.by==='Reviewer'?'':'AI draft requiring verification — ')+clean(obs.parts),proof},
              {kind:'OPEN',field:'dimensions',text:title(x).replace(/\s+/g,' ')+' — '+clean(obs.gap),proof:''});
  }
  const all = {by:'Photo review',rows}, name = schemaFileName(item.name,all.by).replace('.json','_frames.json');
  if(kind==='schema') return saveFile(name,{...schemaFile(item,schemas,all),frames:frames()});
  const text = kind==='wiki'?wikitext(item,schemas,all,name):
    [START,'ABOUT: '+id+' '+item.name,'BY: '+all.by,...rows.map(r=>r.kind+' ['+r.field+']: '+r.text+(r.proof?' | where: '+r.proof:'')),END].join('\n');
  const url = URL.createObjectURL(new Blob([text],{type:'text/plain'}));
  make('a',{href:url,download:id+'-'+kind+'.txt'}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
for(const k of ['schema','wiki','draft']) $(k).onclick=()=>write(k);
async function album(){
  const rows = await load('data/water/setter/frames.json');
  const photos = rows.map(({parts,gap,...x})=>{
    observations.set(x.id,{parts,gap,by:'OSE photo review draft'});
    return {...x,collection:'SH4',src:'data/water/setter/'+x.path.split('/')[1]};
  });
  const show = list=>{
    visible=list;
    $('matches').textContent=list.length+' of '+photos.length+' photos shown';
    render();
  };
  $('filter').oninput=()=>{
    const words=$('filter').value.trim().toLowerCase().split(/\s+/);
    show(photos.filter(x=>{
      const {parts,gap}=observations.get(x.id);
      return words.every(word=>(title(x)+' '+parts+' '+gap).toLowerCase().includes(word));
    }));
  };
  $('compare').onclick=()=>{
    $('filter').value='';
    selection.clear();
    const views=photos.filter(x=>[4,5,11].includes(x.metadata.sequence));
    for(const x of views)selection.set(x.id,x);
    show(views);
  };
  $('reset').onclick=()=>{ $('filter').value=''; show(photos); };
  $('sample').hidden=false;
  show(photos);
}
$('join').onsubmit = async e=>{
  e.preventDefault();
  const code = $('invite').value; $('invite').value = '';
  try {
    const res = await fetch('/api/credits/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});
    if(!res.ok) throw Error((await res.json()).error);
    $('join').hidden = true;
    await openSearch();
    refreshGallery();
  } catch(err) { note(err.message); }
};
// A similarity search ranks the entire index, including images unrelated to the
// module. Start with the exact folder, or leave the broad search to the learner.
async function openSearch() {
  const data = await loadCatalog();
  const selected = new URLSearchParams(location.search).get('album');
  const folder = data && albums(data).find(row => row.modules.includes(id) && row.hosted_folder &&
    (!selected || row.id === selected))?.hosted_folder;
  if (folder) {
    $('q').value = '';
    $('folder').value = folder;
    return search();
  }
  // A local server can also be the static preview. Probe without showing matches.
  if (!workshop) await load('/api/media?folder=' + encodeURIComponent(id + '/'));
  $('local').hidden = false;
  $('prev').hidden = $('next').hidden = true;
  $('count').textContent = 'No indexed folder is linked here. Search the collection by description or path.';
}
try { workshop = (await load('deployment.json')).workshop===true; } catch { /* the workstation server has no deployment file */ }
if (directoryOnly) {
  document.querySelector('h1').textContent = 'OSE Video Gallery';
  $('back').textContent = 'Choose a module to document';
  $('back').href = 'kickoff.html';
  $('back').nextElementSibling.hidden = true;
  $('review-workspace').hidden = true;
  $('media-filter').querySelector('[value=module]').hidden = true;
} else if(workshop) {
  $('inspect').textContent = 'Review with workshop AI';
  try {
    if((await load('/api/credits/status')).authenticated) await openSearch();
    else { $('join').hidden=false; $('invite').value=invitation||''; note('Sign in with your workshop invitation to search photos.'); }
  } catch(err) { note(err.message); }
} else if(location.hostname==='127.0.0.1') {
  try { await openSearch(); } catch { $('offline').hidden=false; }
} else $('offline').hidden=false;
if(!$('offline').hidden) {
  if(id==='ICHL-011') await album().catch(()=>note('Could not load the meter sequence. You can still choose your own photos.'));
  $('offline').querySelector('details').open=$('sample').hidden;
}

const refreshGallery = setupGallery(directoryOnly ? '' : id, async album => {
  $('folder').value = album.hosted_folder || '';
  $('q').value = album.hosted_folder ? '' : album.title;
  $('local').scrollIntoView();
  try { await search(); }
  catch (err) { note(err.message); }
});
