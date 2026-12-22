const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let project, selected;
async function api(url, body) {
  const res = await fetch(url, body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {cache:'no-store'});
  const data = await res.json();
  if (!res.ok) throw Error(data.error || 'Sign in to the workshop to open reviews.');
  return data;
}
async function queue() {
  const {reviews} = await api('/api/part-reviews');
  $('queue').replaceChildren();
  for (const r of reviews) {
    const li = document.createElement('li'), a = document.createElement('a');
    a.textContent = r.part_id + ' → ' + r.target + ' · revision ' + r.version + ' · ' + r.outcome.replaceAll('_',' ');
    a.href = 'part-reviews.html?review='+r.id; li.append(a); $('queue').append(li);
  }
  if (!reviews.length) $('queue').textContent = 'No submitted revisions yet.';
}
async function detail(id) {
  selected = await api('/api/part-reviews/'+encodeURIComponent(id));
  $('detail').hidden = false; $('heading').textContent = selected.part_id + ' → '+selected.target;
  $('outcome').textContent = [selected.outcome.replaceAll('_',' '),selected.reviewer,selected.reason].filter(Boolean).join(' · ');
  $('record').textContent = JSON.stringify(selected.snapshot,null,2);
  $('decision').hidden = !selected.can_decide; $('sources').replaceChildren();
  for (const [title,rev] of Object.entries(selected.evidence.revisions)) {
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = rev ? 'https://wiki.opensourceecology.org/index.php?oldid='+rev : 'https://wiki.opensourceecology.org/wiki/'+encodeURIComponent(title);
    a.textContent = title + (rev ? ' · revision '+rev : ' · page absent at check'); li.append(a); $('sources').append(li);
  }
  if (selected.evidence.related.length) {
    const li = document.createElement('li');li.textContent = 'Same-category IDs found: '+selected.evidence.related.join(', ');$('sources').append(li);
  }
}
function submit(form, action) {
  form.onsubmit = async e => {
    e.preventDefault(); const button=form.querySelector('button');button.disabled=true;
    $('status').textContent = 'Checking registry evidence…';
    try {await action();await queue();$('status').textContent='Saved.';}
    catch(error){$('status').textContent=error.message;}finally{button.disabled=false;}
  };
}
submit($('submit'),async()=>{
  const row=await api('/api/part-reviews',{project_id:project.id,version:project.version,target:$('target').value.trim()});
  await detail(row.id);
});
submit($('decision'),async()=>{
  await api('/api/part-reviews/'+selected.id+'/decision',{outcome:$('choice').value,reason:$('reason').value});
  await detail(selected.id);
});
try {
  const settings=await api('deployment.json');
  if(settings.backend!=='same-origin') {
    $('status').textContent='Open the invited workshop to submit or review a revision. ';
    const workshopUrl = settings.parts_workshop_url || settings.workshop_url;
    if(workshopUrl) {
      const a=document.createElement('a');a.textContent='Open workshop';a.href=workshopUrl;$('status').append(a);
    }
  } else {
    await queue();
    if (params.has('project')) {
      project=await api('/api/authoring/projects/'+encodeURIComponent(params.get('project')));
      if(project.part){$('submit-section').hidden=false;$('target').placeholder='MPL-ICHL-'+project.module_id.split('-')[1]+'-NNN';
        $('revision').textContent=project.name+' · revision '+project.version;}
    }
    if(params.has('review')) await detail(params.get('review'));
  }
} catch(error){$('status').textContent=error.message;}
