import {tasks, loadPairs} from './part-tasks.js';
import {showSources} from './part-sources.js';
const $ = id => document.getElementById(id);
for (const task of tasks) {
  const a = document.createElement('a');
  a.href = 'coach.html?' + new URLSearchParams({part:task.id, lesson:'evidence'});
  const label = document.createElement('strong');
  label.textContent = task.title;
  a.append(label, '6-Walls · Row ' + task.row + ' →');
  $('assignments').append(a);
}
loadPairs().then(pairs => {
  for (const pair of pairs) $('pair').add(new Option(pair.title, pair.id));
  $('compare-form').onsubmit = event => {
    event.preventDefault();
    location.href = 'coach.html?' + new URLSearchParams({part:$('pair').value, lesson:'evidence'});
  };
  $('compare').hidden = false;
}).catch(() => {
  $('compare').hidden = false;
  $('compare').textContent = 'The comparison list could not load. Reload to try again.';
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
  location.href='coach.html?'+new URLSearchParams({part:update(),used_in:$('parent').value,initials:$('initials').value.trim()});
};
update();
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
const deployment=await (await fetch('deployment.json')).json();
if (deployment.workshop) {
  $('storage').textContent = 'Use your workshop invitation to save notes and submit a revision for review.';
  for (const home of document.querySelectorAll('.masthead a[href="studio.html"]')) {
    home.href='https://opensourceecology.github.io/iconic-tutor/studio.html';
  }
}
if (deployment.backend==='same-origin') {
  const res=await fetch('/api/authoring/modules');
  if(res.ok){registry=(await res.json()).parts || [];update();}
}
