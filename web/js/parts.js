import {setupCad, loadCad} from './cad-directory.js';
import {tasks, loadPairs} from './part-tasks.js';
import {showSources} from './part-sources.js';
const $ = id => document.getElementById(id);
let cadReady = false, selectedFile;
function selectFile(row) {
  selectedFile = row;
  $('selected-file').hidden = !row;
  if (!row) return;
  const a = $('selected-file').querySelector('a');
  a.href = row.url;
  a.textContent = row.name;
}
$('selected-file').querySelector('button').onclick = () => selectFile(null);
const picker = $('view-picker');
const tabs = [...document.querySelectorAll('.part-rail nav a')];
for (const a of tabs) picker.add(new Option(a.textContent, a.hash));
picker.onchange = () => { location.hash = picker.value; };
function showView(moveFocus = false) {
  const target = $(location.hash.slice(1));
  const section = target?.closest('.part-body > section') || $('first-task');
  for (const a of tabs) {
    const active = a.hash === '#' + section.id;
    $(a.hash.slice(1)).hidden = !active;
    if (active) {
      a.setAttribute('aria-current', 'location');
      picker.value = a.hash;
      document.title = a.textContent + ' · Parts library tutor';
    } else a.removeAttribute('aria-current');
  }
  if (section.id === 'cad' && !cadReady) {
    cadReady = true;
    setupCad(row => {
      selectFile(row);
      if ($('slug').value === '2x6' && $('parent').value === 'ICHL-302') {
        $('slug').value = '';
        $('parent').value = '';
        update();
      }
      location.hash = 'start';
    }).catch(() => {
      $('cad-count').textContent = 'The file index could not load. Reload to try again.';
    });
  }
  const deep = target && target !== section && section.contains(target);
  if (deep && target.matches('details')) target.open = true;
  if (moveFocus || deep) {
    const anchor = deep ? target : section.querySelector('h2');
    anchor.tabIndex = -1;
    anchor.focus({preventScroll:true});
    if (deep) anchor.scrollIntoView();
    else window.scrollTo(0,0);
  }
}
window.addEventListener('hashchange', () => showView(true));
for (const task of tasks) {
  const a = document.createElement('a');
  a.href = 'coach.html?' + new URLSearchParams({part:task.id, lesson:'evidence'});
  const label = document.createElement('strong');
  label.textContent = task.title;
  const row = document.createElement('span');
  row.textContent = 'Row ' + task.row;
  const art = document.createElement('img');
  art.alt = '';
  art.src = 'data/coach/item-' + task.row + '.svg';
  a.append(art,row,label);
  $('assignments').append(a);
}
loadPairs().then(pairs => {
  for (const pair of pairs) $('pair').add(new Option(pair.title, pair.id));
  const selected = new URLSearchParams(location.search).get('compare');
  if (pairs.some(pair => pair.id === selected)) $('pair').value = selected;
  $('compare-form').onsubmit = event => {
    event.preventDefault();
    location.href = 'coach.html?' + new URLSearchParams({part:$('pair').value, lesson:'evidence'});
  };
}).catch(() => {
  $('compare-form').textContent = 'The comparison list could not load. Reload to try again.';
});
showSources().catch(() => {
  $('libraries').textContent = $('learning').textContent = 'The source index could not load. Reload to try again.';
});
const data = await (await fetch('data/coach/part-categories.json')).json();
Object.entries(data.categories).sort(([a],[b])=>a.localeCompare(b)).forEach(([id,label]) => $('category').add(new Option(id+' · '+label,id)));
$('parent').add(new Option('Select later',''));
data.parents.forEach((rows,i) => {
  const group=document.createElement('optgroup');
  group.label=['Foundations','Wall types','Truss types','Related framing'][i];
  for (const row of rows) group.append(new Option(row.id+' · '+row.name,row.id));
  $('parent').append(group);
});
$('parent').value='ICHL-302';
let registry=[];
const params = new URLSearchParams(location.search);
const draft = /^MPL-(0[1-9]|[12][0-9]|3[0-8])-([a-z0-9-]{1,62})$/.exec(params.get('draft'));
if (draft) {
  $('category').value=draft[1];
  $('slug').value=draft[2];
  $('parent').value=params.get('used_in') || '';
}
if (params.has('cad')) loadCad().then(rows => selectFile(rows.find(r => r.sha256 === params.get('cad'))))
  .catch(() => { $('identity').textContent='The cited file could not load. Search the CAD index again.'; });
function update(){
  const slug=$('slug').value.trim().toLowerCase().replaceAll('×','x').replace(/\s+/g,'-');
  const valid=/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
  $('slug').setCustomValidity(valid?'':'Use letters, digits and hyphens for the part name.');
  const parent=$('parent').value;
  for(const id of ['module-tutor','module-wiki']) $(id).hidden=!parent;
  $('module-tutor').href='coach.html?'+new URLSearchParams({module:parent});
  $('module-wiki').href='https://wiki.opensourceecology.org/wiki/'+parent;
  const prefix='MPL-'+$('category').value+'-';
  $('known').replaceChildren(...registry.filter(row=>row.id.startsWith(prefix)).map(row=>new Option(row.id.slice(prefix.length))));
  const id=prefix+slug;
  const known=registry.find(row=>row.id===id);
  $('identity').textContent=valid ? id + (known?' · Workshop part '+known.number+(known.wiki_id?' · reviewed wiki identity '+known.wiki_id:''):' · Draft part ID') : '';
  return id;
}
$('category').onchange = () => {
  $('slug').value = '';
  $('parent').value = '';
  update();
};
$('start-part').oninput=update;
$('start-part').onsubmit=e=>{
  e.preventDefault();
  location.href='coach.html?'+new URLSearchParams({part:update(),used_in:$('parent').value,initials:$('initials').value.trim(),...(selectedFile ? {cad:selectedFile.sha256,lesson:'evidence'} : {})});
};
update();
showView();
const receipt=await (await fetch('data/coach/maysville.json')).json();
for (const variant of receipt.variants) {
  const panel = document.createElement('details');
  panel.id = variant.id;
  const summary = document.createElement('summary');
  summary.textContent = variant.title + ' · ' + variant.members.length + ' source solids';
  panel.append(summary);
  const source = document.createElement('p');
  source.textContent = variant.object + ' · ' + variant.label;
  panel.append(source);
  const members = document.createElement('table');
  const head = members.createTHead().insertRow();
  for (const label of ['Source solid', 'XYZ extents (in)', 'Stock family by measured section']) {
    const th = document.createElement('th'); th.scope = 'col'; th.textContent = label; head.append(th);
  }
  const body = members.createTBody();
  for (const m of variant.members) {
    const row = body.insertRow();
    row.insertCell().textContent = 'Solid' + m.solid;
    row.insertCell().textContent = m.size_in.join(' × ');
    const cell = row.insertCell();
    if (m.proposed_part) {
      const a = document.createElement('a');
      a.href = 'coach.html?' + new URLSearchParams({part:m.proposed_part, used_in:variant.parent});
      a.textContent = m.proposed_part; cell.append(a);
    } else cell.textContent = m.valid ? 'Unclassified' : 'Invalid source solid';
  }
  panel.append(members); $('variants').append(panel);
  if (location.hash === '#' + panel.id) panel.open = true;
}
const table=document.createElement('table');
for (const r of receipt.measurements) {
  const row=table.insertRow(), th=document.createElement('th');
  th.scope='row'; th.textContent=r.label; row.append(th);
  row.insertCell().textContent=Number(r.inches.toFixed(2))+' in';
}
$('measurements').append(table);
const datum=document.createElement('p');
datum.textContent='Double-door frame top in model coordinates: Z = '+receipt.wall_top.z_mm+' mm. A matching elevation in another file still needs a common origin and reference face.';
$('measurements').append(datum);
if (location.hash) showView();
const deployment=await (await fetch('deployment.json')).json();
if (deployment.workshop) {
  $('storage').textContent = 'Use your workshop invitation to save notes and submit a revision for review.';
}
if (deployment.backend==='same-origin') {
  const res=await fetch('/api/authoring/modules');
  if(res.ok){registry=(await res.json()).parts || [];update();}
}
