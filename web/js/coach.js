import {lessonMedia} from './lesson-media.js';
import {loadCad} from './cad-directory.js';
import {tasks, loadPairs} from './part-tasks.js';
import {partNoteImport,sendPartNotes} from './part-note-transfer.js';
import {consumeInvitation} from './workshop-invite.js';
import {contributionStorageKeys} from './contribute-core.js?v=review-1';
const $ = id => document.getElementById(id);
const invitation = consumeInvitation();
const params = new URLSearchParams(location.search);
const requestedPart = params.get('part') || '';
const partId = requestedPart.length <= 72 && /^MPL-(0[1-9]|[12][0-9]|3[0-8])-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(requestedPart) ? requestedPart : '';
const requestedModule = /^ICHL-\d{3}$/.test(params.get('module')) ? params.get('module') : '';
const moduleIntake = !partId && requestedModule && requestedModule !== 'ICHL-015';
const trimmer = partId === 'MPL-01-2x6' && params.get('used_in') === 'ICHL-302' && params.get('reference') === 'trimmer';
let workedRecord, cadSource;
if (partId && /^[a-f0-9]{64}$/.test(params.get('cad'))) {
  try { cadSource = (await loadCad()).find(r => r.sha256 === params.get('cad')); }
  catch { /* A missing source index must not prevent reading or saving notes. */ }
}
function citationButton(label, citation) {
  const cite = node('button', label);
  cite.onclick = () => {
    if (workshop && !workshopAccount) {
      notice('Sign in before citing a source in workshop notes.');
      $('join').elements.invite.focus();
      return;
    }
    const field = $('field-note');
    if (!field.value.includes(citation)) {
      field.value = [field.value.trimEnd(), citation].filter(Boolean).join('\n');
      field.dispatchEvent(new Event('input'));
    }
    field.focus();
  };
  return cite;
}
if (trimmer) workedRecord = await (await fetch('data/coach/trimmer.json')).json();
let entryBrief = null;
const guide = 'https://github.com/OpenSourceEcology/iconic-tutor/blob/main/docs/ichl-authoring.md';
let contributionTasks = [], lessons = [], lessonId = params.get('lesson') || 'welcome', state = null;
let credits, workshopAccount = null, workshop = false, live = false, busy = false, retry = null;

let transferUrl, incomingNotes;
function syncTransfer() {
  $('bring-notes').hidden = !transferUrl || !partId;
  if (transferUrl && partId) $('bring-notes').disabled = !Object.values(walkthroughNotes()).some(Boolean);
  if (workshop && incomingNotes) incomingNotes.update(workshopAccount,state?.project,state?.lessons || lessons,notes());
}
function walkthroughNotes() {
  const memo = {...notes(),[lessonId]:$('field-note').value};
  return Object.fromEntries(lessons.filter(l=>typeof memo[l.id] === 'string' && memo[l.id].trim()).map(l=>[l.id,memo[l.id]]));
}
function chatDefaults() {
  if (partId) return {module:partId, name:[partId,trimmer ? 'Maysville trimmer' : '',params.get('used_in'),params.get('initials')].filter(Boolean).join(' · ')};
  if (requestedModule) return {module:requestedModule,name:requestedModule + ' review'};
  return entryBrief ? {module:entryBrief.module_id,name:entryBrief.title} : {module:'ICHL-015',name:'My wall tutor chat'};
}
function savedChatProject(projects) {
  const defaults = chatDefaults();
  return projects.find(p=>p.module_id === defaults.module && p.name === defaults.name);
}
function node(tag, text) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  return element;
}
function link(parent, label, url) {
  if (!url) return;
  const dest = new URL(url, location.href);
  if (!['http:', 'https:'].includes(dest.protocol)) return;
  const a = node('a', label);
  a.href = dest.href;
  parent.append(a);
}
async function api(path, body) {
  const response = await fetch(path, body === undefined ? {cache:'no-store'} : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not open this project.');
  return data;
}
function notice(message = '', error = false) {
  $('feedback').textContent = message;
  $('feedback').dataset.error = String(error);
}
async function run(fn) {
  if (busy) return;
  busy = true;
  const lock = [$('outline'), $('lesson'), $('chat'), $('library'), $('join'), document.querySelector('.paging')];
  lock.forEach(el => { el.inert = true; });
  try { notice(); await fn(); }
  catch (e) { notice(e.message, true); }
  finally { busy = false; lock.forEach(el => { el.inert = false; }); }
}
function notesKey() { return 'ose-coach-notes/v1/' + (workshopAccount ? workshopAccount + '/' : '') + (state?.project.id || ((partId || requestedModule) && chatDefaults().name) || 'wall-example'); }
function notes() {
  try { return JSON.parse(localStorage.getItem(notesKey()) || '{}'); } catch { return {}; }
}
function fieldNote() {
  if (workshop && !workshopAccount) return '';
  return notes()[lessonId] ?? state?.project.notes?.[lessonId] ?? state?.project.lesson_notes?.[lessonId] ?? '';
}
function updateLocation() {
  const u = new URL(location.href);
  u.searchParams.set('lesson', lessonId);
  if (state) u.searchParams.set('project', state.project.id);
  history.replaceState(null, '', u);
}
function bind(value) {
  state = value;
  lessonId = value.lesson.id;
  updateLocation();
  render();
}
function route(action = '') {
  return '/api/coach/projects/' + encodeURIComponent(state.project.id) + (action ? '/' + action : '');
}
async function openProject(id, requestedLesson) {
  const path = '/api/coach/projects/' + encodeURIComponent(id);
  let result = await api(path);
  if (requestedLesson && requestedLesson !== result.lesson.id && result.lessons.some(l=>l.id === requestedLesson)) {
    result = await api(path + '/lesson',{version:result.project.version,lesson_id:requestedLesson});
  }
  bind(result);
  if (!Array.from($('resume').options).some(option=>option.value === id)) {
    $('resume').add(new Option(result.project.name + ' · ' + result.project.module_id,id));
  }
  $('resume').value = id;
  $('library').open = false;
}
async function selectLesson(id) {
  if (id === lessonId) return;
  if (state) bind(await api(route('lesson'), {version:state.project.version,lesson_id:id}));
  else { lessonId = id; updateLocation(); render(); }
}
function requestLesson(id) { return run(()=>selectLesson(id)); }
function drawMessages() {
  const list = $('messages');
  list.replaceChildren();
  for (const msg of state?.messages || []) {
    const item = node('div'); item.className = 'message';
    const names = {guided:'Lesson guide',free:'OSE AI',frontier:'Frontier AI · suggestion for review',confirmed:'Project result'};
    item.append(node('strong', msg.role === 'user' ? 'You' : names[msg.mode] || 'Tutor'));
    item.append(node('p',msg.text));
    for (const ref of msg.sources || []) {
      const src = typeof ref === 'string' ? state.sources?.find(s => s.id === ref) : ref;
      if (src) link(item,src.title || src.label || src.id,src.url);
    }
    list.append(item);
  }
  list.scrollTop = list.scrollHeight;
}
function drawActions() {
  $('actions').replaceChildren();
  for (const action of state?.actions || []) {
    const b = node('button', action.label); b.title = action.description || action.label;
    b.onclick = () => run(async () => {
      const text = action.id === 'save_note' ? ($('question').value.trim() || $('field-note').value.trim()) : action.label;
      if (!text) {
        notice('Write the observation or question you want to save first.');
        $('question').focus();
        return;
      }
      await message('guided',text,action.id);
    });
    $('actions').append(b);
  }
  const p = state?.pending;
  $('proposal').hidden = !p;
  $('proposal').replaceChildren();
  if (!p) return;
  $('proposal').append(node('strong',p.label), node('p',p.description));
  const fieldLabels = {spacing_in:'Stud spacing (inches)',drawing_dimensions:'Drawing dimensions',scope:'Project scope'};
  for (const change of p.changes || []) {
    const field = change.path.split('/').pop();
    const label = change.path.startsWith('/notes/') ? 'Workstream note' : fieldLabels[field] || field;
    const value = v => (Array.isArray(v) ? v.join(', ') : String(v ?? '')) || '(empty)';
    $('proposal').append(node('p',label + ' · ' + value(change.before) + ' → ' + value(change.after)));
  }
  for (const src of p.evidence || []) link($('proposal'),src.title,src.url);
  const confirm = node('button','Confirm ' + p.label);
  confirm.onclick = () => run(async ()=>{
    bind(await api(route('confirm'),{version:state.project.version,proposal_id:p.id}));
    notice('Saved. Review the result before continuing.');
  });
  $('proposal').append(confirm);
}
function render() {
  const rows = state?.lessons || lessons;
  const index = Math.max(0, rows.findIndex(l => l.id === lessonId));
  const current = state?.lesson || rows[index];
  lessonId = current.id;
  const moduleId = state?.project.module_id || chatDefaults().module;
  const part = moduleId.startsWith('MPL-');
  if ($('coach-scrubber')) $('coach-scrubber').hidden = moduleId !== 'ICHL-015';
  if ($('lesson-media').dataset.module !== moduleId) {
    lessonMedia($('lesson-media'), moduleId, {citationButton}).then(() => {
      if (location.hash === '#lesson-media') $('lesson-media').scrollIntoView();
    });
  }
  document.querySelector('h1').textContent = part ? 'Part authoring tutor' : 'Module authoring tutor';
  document.querySelector('.intro-text').textContent = part ? 'Document ' + moduleId + ' for the Master Part List. Walk through each schema and keep the evidence with your part.' : 'Follow a module from its source drawing through eleven schemas to a wiki handoff.';
  if (moduleId.startsWith('ICHL-') && moduleId !== 'ICHL-015')
    document.querySelector('.intro-text').textContent = 'Document '+moduleId+' from its source drawing through eleven schemas and prepare the wiki handoff.';
  $('position').textContent = 'Lesson ' + (index+1) + ' of ' + rows.length;
  $('title').textContent = current.title;
  $('prompt').textContent = current.prompt;
  $('steps').replaceChildren(...(current.steps || []).map(s=>node('li',s)));
  $('completion').textContent = current.completion || '';
  const task = tasks.find(t=>t.id === moduleId);
  const assignment = $('assignment');
  assignment.hidden = !task;
  assignment.replaceChildren();
  if (task) {
    const label = task.title + ' · SH4 master BOM · ' + task.sheet + ' row ' + task.row;
    link(assignment, label, task.bom);
    if (task.slide) {
      assignment.append(node('br'));
      link(assignment, 'Compare with slide ' + task.number, task.slide);
    }
    for (const a of assignment.querySelectorAll('a')) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    assignment.append(node('p', task.question || 'Which details show these are the same variant? Compare dimensions, material and use. Record differences or missing evidence.'));
    if (current.id === 'evidence' && (!workshop || workshopAccount)) {
      const citation = label + ' · ' + task.bom + (task.slide ? '\nSlide ' + task.number + ' · ' + task.slide : '');
      assignment.append(citationButton(task.slide ? 'Add both references to my notes' : 'Add row reference to my notes', citation));
    }
  }
  if (part && moduleId === partId && params.has('cad')) {
    assignment.hidden = false;
    if (cadSource) {
      const {name,url,sha256} = cadSource;
      const source = node('a', name + ' ↗');
      source.href = url;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      assignment.append(node('p','Which object in this file shows the part? Record its label and the dimensions you checked.'), source);
      if (!workshop || workshopAccount) {
        assignment.append(node('p',''),citationButton('Add CAD citation to my notes', name + ' · ' + url + '\nSHA-256 ' + sha256));
      }
    } else link(assignment,'Source unavailable · find a CAD file','parts.html#cad');
  }
  if (part && state) {
    const documented = rows.filter(l=>l.workstream && state.project.notes[l.workstream]?.trim()).length;
    const priority = rows.filter(l=>l.priority && state.project.notes[l.workstream]?.trim()).length;
    $('position').textContent += ' · Notes saved for '+priority+' of 6 priority schemas and '+documented+' of 11 overall';
  }
  $('save-part-note').hidden = !part || !live || (workshop && !workshopAccount);
  $('note-storage').textContent = part && live ? 'Edits stay in this browser until you save them to the part record.' : 'Saved in this browser for this walkthrough.';
  $('drawing').hidden = (moduleId !== 'ICHL-015') || !['welcome','geometry','drawings','variation','repair'].includes(lessonId);
  if (!$('drawing').hidden) {
    $('example').value = (state?.project.instance.spacing_in === 24 || (!state && ['variation','repair'].includes(lessonId))) ? 'OC24' : 'OC16';
    showDrawing();
  }
  const build = state?.project.build;
  const row = build?.manifest?.workstreams?.find(item=>item.id === current.workstream);
  $('result').hidden = !row;
  if (row) {
    const issues = [...(row.checks || []).filter(c=>!c.passed).map(c=>c.name), ...(row.gaps || [])];
    $('result').textContent = 'Generated revision ' + build.version + ' · ' + row.title + ' · ' + row.status.replaceAll('_',' ')
      + (issues.length ? '. ' + issues.join('. ') : '.');
  }
  $('outline').replaceChildren(); $('lesson').replaceChildren();
  for (const lesson of rows) {
    if (part && ['geometry','connections'].includes(lesson.id)) {
      $('outline').append(node('strong', lesson.priority ? 'Priority schemas' : 'Additional schemas'));
    }
    $('lesson').add(new Option(lesson.title,lesson.id));
    const b = node('button',lesson.title);
    if (lesson.id === lessonId) b.setAttribute('aria-current','step');
    b.onclick = () => requestLesson(lesson.id);
    $('outline').append(b);
  }
  $('lesson').value = lessonId;
  $('previous').disabled = index === 0;
  $('next').disabled = index === rows.length-1;
  $('previous').onclick = () => requestLesson(rows[index-1].id);
  $('next').onclick = () => requestLesson(rows[index+1].id);
  $('field-note').value = fieldNote();
  $('refs').replaceChildren();
  const context = state?.project.part || Object.fromEntries(params);
  const workbenchParams = new URLSearchParams({part:moduleId,lesson:lessonId});
  for (const key of ['used_in','initials','reference']) {
    if (context[key]) workbenchParams.set(key,context[key]);
  }
  if (state) workbenchParams.set('project',state.project.id);
  for (const r of current.resources || []) {
    const url = r.url === 'slide-icons.html' && part ? r.url + '?' + workbenchParams : r.url;
    link($('refs'),r.label,url);
  }
  const home = document.querySelector('#part-return');
  home.href = !part ? 'parts.html' : context.reference === 'trimmer' ? 'parts.html#trimmer' :
    task?.slide ? 'parts.html?compare=' + encodeURIComponent(moduleId) + '#compare' :
    task ? 'parts.html#first-task' : 'parts.html#start';
  if (part && (!task || cadSource) && context.reference !== 'trimmer') {
    const draft = new URLSearchParams({draft:moduleId, used_in:context.used_in || ''});
    if (cadSource && moduleId === partId) draft.set('cad',cadSource.sha256);
    home.href = 'parts.html?' + draft + '#start';
  }
  if (part) {
    for (const [label,path] of [['Find a CAD file','parts.html#cad'],['Search source libraries','parts.html#sources']]) {
      link($('refs'), label, path);
      const entry = $('refs').lastElementChild;
      entry.target = '_blank';
      entry.rel = 'noopener noreferrer';
    }
  }
  if (moduleId === 'ICHL-302') link($('refs'),'Inspect door framing variants','parts.html#doors');
  if (moduleId === 'ICHL-276') link($('refs'),'Inspect the Maysville garage opening','parts.html#garage-header');
  if (workedRecord && (!state || state.project.part?.reference === 'trimmer')) {
    if (workedRecord.notes[current.workstream]) $('refs').append(node('p', workedRecord.notes[current.workstream]));
    link($('refs'),'Download the original worked example','data/coach/trimmer.zip');
  }
  const urls = state?.links || {};
  if (state) {
    link($('refs'),'Open project workspace',urls.author || 'author.html?project=' + state.project.id);
    if (part && state.project.part?.used_in) link($('refs'),'Used in '+state.project.part.used_in,'https://wiki.opensourceecology.org/wiki/'+state.project.part.used_in);
    if (['export','wiki'].includes(lessonId)) {
      if (part) link($('refs'),'Submit this revision for registry review','part-reviews.html?project='+state.project.id);
      link($('refs'),'Open OSE wiki upload',urls.upload);
      link($('refs'),part ? 'Check the part registry or reviewed page' : 'Read current module page',urls.canonical);
      link($('refs'),'Review on the discussion page',urls.discussion);
      link($('refs'),'Download generated files for wiki upload',urls.publication);
      link($('refs'),'Download private project backup',urls.package);
      link($('refs'),'Download wiki draft',urls.wiki);
      link($('refs'),'Draft against the current wiki revision',urls.live_wiki);
    }
  }
  if (!current.resources?.length && moduleId === 'ICHL-015') {
    link($('refs'),'Inspect the wall example files','https://opensourceecology.github.io/iconic-tutor/ichl-015/');
  }
  for (const task of contributionTasks.filter(t=>t.module_id === moduleId && t.workstream === current.workstream)) {
    const query = new URLSearchParams({task:task.id});
    if (state) query.set('project',state.project.id);
    link($('refs'),task.title,'contribute.html?' + query);
  }
  const firstTask = (entryBrief?.module_id === moduleId ? entryBrief : null) || contributionTasks.find(t => t.module_id === moduleId);
  const entry = $('contribution');
  entry.hidden = !firstTask;
  if (firstTask) {
    const query = new URLSearchParams({task:firstTask.id});
    if (state) query.set('project',state.project.id);
    entry.href = 'contribute.html?' + query;
  }
  $('chat').hidden = !state && ($('library').hidden || params.has('project'));
  const brief = currentBrief();
  $('chat-context').textContent = brief ? brief.module_id + ' · ' + brief.title + '. ' + brief.question
    : state ? state.project.name + ' · ' + current.title
    : 'Your first question starts a saved conversation about ' + moduleId + '. You can choose another project below.';
  $('question').placeholder = brief ? 'What would you like to know about this task?' : 'What would you like to know about this module?';
  $('ask-link').hidden = $('chat').hidden;
  document.querySelector('.lesson-grid').hidden = !state && !part && !moduleIntake && moduleId !== 'ICHL-015';
  $('project-label').hidden = !state;
  if (state) $('project-label').textContent = state.project.module_id + ' · ' + state.project.name + ' · Revision ' + state.project.version;
  if (claimedTask()) $('project-label').textContent += ' · Frontier usage linked to “' + claimedTask().title + '”';
  document.getElementById('brief-link')?.remove();
  if (state?.brief) {
    const p = node('p'); p.id = 'brief-link';
    link(p, 'What the builders have said about this module', state.brief.url);
    p.append(' · ' + state.brief.first_done + ' of ' + state.brief.first_total + ' first facts settled');
    $('project-label').after(p);
  }
  drawMessages(); drawActions(); syncTransfer();
}
function currentBrief() {
  if (entryBrief && (!state || state.project.module_id === entryBrief.module_id) && entryBrief.workstream === lessonId) return entryBrief;
  return claimedTask();
}
function claimedTask() {
  if (!state || state.project.id !== params.get('project')) return null;
  return contributionTasks.find(task => task.id === params.get('task') && task.module_id === state.project.module_id &&
    task.workstream === state.lesson.workstream);
}
async function message(mode,text,actionId) {
  const body = {version:state.project.version, text, mode, lesson_id:lessonId};
  const brief = currentBrief();
  if (brief) body.contribution_task = brief.id;
  if (actionId) body.action_id = actionId;
  if (mode === 'frontier') {
    const task = claimedTask();
    if (task) {
      const storage = contributionStorageKeys(task.id,state.project.id,workshop,workshopAccount);
      let claim;
      try { claim = JSON.parse(localStorage.getItem(storage.claim)); } catch {}
      if (!claim?.token) throw Error('Reopen the coach from your current task claim before using frontier credit here.');
      body.pilot_task = task.id;
      body.pilot_claim_token = claim.token;
    }
    const key = JSON.stringify([state.project.id, body]);
    if (retry?.key !== key) retry = {key, id:crypto.randomUUID()};
    body.request_id = retry.id;
  }
  notice(mode === 'guided' ? 'Opening lesson guidance…' : 'Waiting for the model…');
  try {
    bind(await api(route('message'),body));
    if (!actionId) $('question').value = '';
    retry = null; notice();
  } finally { if (mode === 'frontier') await credits?.refresh(); }
}
function showDrawing() { $('frame').src = 'data/coach/' + $('example').value + '.svg'; }
$('example').onchange = showDrawing;
$('lesson').onchange = e => requestLesson(e.target.value);
function updateMode() {
  const frontier = $('mode').value === 'frontier';
  $('send').textContent = frontier ? 'Ask frontier AI' : 'Ask';
  $('paid-notice').hidden = !frontier;
  if (frontier) {
    const rates = credits?.status()?.rates;
    if (!rates?.configured) {
      $('paid-notice').textContent = 'Refresh credit status to see the current price.';
      return;
    }
    const markup = (rates.markup_bps ?? 0) / 100;
    $('paid-notice').textContent = 'Your question, recent conversation and current project evidence will go to '
      + rates.model + '. Model rates per million tokens: input $' + rates.input_usd_per_mtok
      + (rates.cached_input_usd_per_mtok == null ? '' : ', cached input $' + rates.cached_input_usd_per_mtok)
      + ', output $' + rates.output_usd_per_mtok + '. OSE support adds ' + markup + '% of model usage. Uses test credit.';
  }
}
$('mode').onchange = updateMode;
async function ensureProject(openDefault = false) {
  if (!state || openDefault) {
    const startChat = async () => {
      const saved = savedChatProject((await api('/api/authoring/projects')).projects);
      if (saved) await openProject(saved.id,lessonId);
      else {
        const defaults = chatDefaults();
        await createProject(defaults.module,defaults.name,lessonId);
      }
    };
    if (navigator.locks) await navigator.locks.request('ose-start-tutor-chat',startChat);
    else await startChat();
  }
}
$('ask').onsubmit = e => {e.preventDefault(); run(async ()=>{
  const question = $('question').value.trim();
  if (!question) { notice('Enter a question first.'); return; }
  await ensureProject();
  await message($('mode').value,question);
});};
$('field-note').oninput = () => {
  const memo = notes(); memo[lessonId] = $('field-note').value;
  try { localStorage.setItem(notesKey(),JSON.stringify(memo)); } catch { notice('Storage is full. Download your notes before leaving.',true); }
  syncTransfer();
};
$('save-part-note').onclick = () => run(async () => {
  const note = $('field-note').value;
  const schema = lessonId;
  await ensureProject();
  const bucket = state.lesson.workstream ? 'notes' : 'lesson_notes';
  await api('/api/authoring/projects/'+state.project.id+'/save',{version:state.project.version,[bucket]:{[schema]:note}});
  await openProject(state.project.id,schema);
  const memo=notes(); delete memo[schema];
  localStorage.setItem(notesKey(),JSON.stringify(memo)); $('field-note').value=fieldNote(); syncTransfer();
  notice('Saved to '+state.project.module_id+' · '+state.lesson.title+'.');
});
$('bring-notes').onclick = () => {
  const memo = walkthroughNotes();
  if (!transferUrl || !Object.keys(memo).length) return;
  if (Object.values(memo).some(v=>[...v].length > 8000)) {
    notice('Shorten each field note to 8,000 characters before bringing it into the workshop.',true); return;
  }
  const context = {part:partId,lesson:lessonId};
  for (const key of ['used_in','reference','initials']) {
    if (params.get(key)) context[key] = params.get(key);
  }
  sendPartNotes(transferUrl,context,memo);
};
$('review-notes').onclick = () => run(()=>ensureProject(true));
$('discard-handoff').onclick = () => incomingNotes?.dismiss();
$('apply-notes').onclick = () => run(async()=>{
  if (!state || !incomingNotes || !workshopAccount) return;
  const changes = incomingNotes.selected();
  const count = Object.keys(changes.notes).length + Object.keys(changes.lesson_notes).length;
  if (!count) return;
  const projectId = state.project.id;
  try {
    await api('/api/authoring/projects/'+projectId+'/save',{version:state.project.version,...changes});
  } catch(error) {
    await openProject(projectId,lessonId);
    throw error;
  }
  incomingNotes.dismiss();
  await openProject(projectId,lessonId);
  notice('Saved '+count+' walkthrough '+(count === 1 ? 'note' : 'notes')+' to '+state.project.name+'.');
});
$('download-notes').onclick = () => {
  const memo = {...state?.project.lesson_notes,...state?.project.notes,...notes(),[lessonId]:$('field-note').value};
  const lines = [state?.project.name || partId || 'ICHL-015 wall example', ...((state?.lessons || lessons)
    .filter(l=>memo[l.id]?.trim()).map(l=>l.title + '\n' + memo[l.id]))];
  const a = node('a'); a.download = (state?.project.part ? state.project.module_id : partId || 'ose-module') + '-field-notes.txt';
  a.href = URL.createObjectURL(new Blob([lines.join('\n\n')],{type:'text/plain'}));
  a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
async function createProject(moduleId,name,requestedLesson) {
  const p = await api('/api/authoring/projects',{module_id:moduleId,name,...(partId && moduleId === partId ? {used_in:params.get('used_in') || '',initials:params.get('initials') || '',...(trimmer ? {reference:'trimmer'} : {})} : {})});
  await openProject(p.id,requestedLesson);
}
$('start').onsubmit = e => {e.preventDefault();run(()=>createProject($('module').value,$('name').value));};
$('resume').onchange = e => { if(e.target.value) run(()=>openProject(e.target.value)); };
async function startLibrary() {
  const [catalog,saved] = await Promise.all([api('/api/authoring/modules'),api('/api/authoring/projects')]);
  for (const m of catalog.modules) $('module').add(new Option(m.id + ' · ' + m.title,m.id));
  const defaults = chatDefaults();
  if (partId) {
    $('module').add(new Option(partId,partId));
    $('name').value = defaults.name;
  }
  $('module').value = defaults.module;
  for (const p of saved.projects) $('resume').add(new Option(p.name + ' · ' + p.module_id,p.id));
  $('mode').querySelector('[value=free]').disabled = !catalog.ai_available;
  $('mode').value = catalog.ai_available ? 'free' : 'guided';
  $('availability').textContent = catalog.ai_available ? 'OSE AI is included with your workshop invitation.' : 'OSE AI is offline. The lesson guide is available.';
  $('library').hidden = false;
  const projectId = params.get('project') || savedChatProject(saved.projects)?.id;
  $('library').open = !!params.get('project');
  if (projectId) {
    try {
      await openProject(projectId,params.get('lesson') || entryBrief?.workstream);
    }
    catch (error) { $('library').open = true; notice(error.message + ' Choose a saved project below.',true); }
  }
  render();
  const {mountCredits} = await import('./coach-credits.js');
  credits = await mountCredits($('coach-credits'),status=>{
    if (workshop && status?.authenticated) {
      if (workshopAccount && workshopAccount !== status.account_storage_id) { location.replace('coach.html'); return; }
      workshopAccount = status.account_storage_id;
      $('field-note').value = fieldNote(); syncTransfer();
    }
    if (workshop && status && !status.authenticated) {
      location.replace('coach.html');
      return;
    }
    const option = $('mode').querySelector('[value=frontier]');
    option.disabled = !(status?.authenticated && status.rates?.configured && status.available_microusd > 0);
    if (option.disabled && $('mode').value === 'frontier') $('mode').value = catalog.ai_available ? 'free' : 'guided';
    updateMode();
  });
}
document.addEventListener('visibilitychange', () => {
  if (workshop && !document.hidden && workshopAccount) void credits?.refresh();
});
$('join').onsubmit = e => {e.preventDefault();run(async ()=>{
  await api('/api/credits/login',{code:$('join').elements.invite.value});
  $('join').reset(); $('join').hidden = true; await startLibrary(); $('notes').hidden = false;
});};
try {
  const catalogFile = partId ? 'parts' : moduleIntake ? 'module-intake' : 'lessons';
  const [catalog,deployment,briefs] = await Promise.all([api('data/coach/'+catalogFile+'.json'),api('deployment.json'),api('data/contributions/tasks.json?v=review-1')]);
  contributionTasks = briefs.tasks;
  entryBrief = contributionTasks.find(t=>t.id === params.get('brief'));
  if (entryBrief && !params.has('lesson')) lessonId = entryBrief.workstream;
  lessons = catalog.lessons;
  if (moduleIntake) {
    const wiki = {label:'Open the module page',url:'https://wiki.opensourceecology.org/wiki/'+requestedModule};
    lessons = lessons.map(row=>({...row,resources:[wiki,...row.resources]}));
  }
  const resumeRequested = deployment.backend === 'same-origin' && params.has('project');
  workshop = !!deployment.workshop;
  if (partId || resumeRequested) {
    try { tasks.push(...await loadPairs()); }
    catch { notice('Comparison references could not load. Reload to try again.', true); }
  }
  if (!resumeRequested) render();
  live = deployment.backend === 'same-origin';
  if (workshop) {
    incomingNotes = partNoteImport(params);
    const studio = 'https://opensourceecology.github.io/iconic-tutor/academy.html';
    $('back-to-studio').href = studio;
    $('studio-home').href = studio;
    const account = await api('/api/credits/status');
    workshopAccount = account.account_storage_id || null;
    $('notes').hidden = !account.authenticated;
    if (account.authenticated) $('field-note').value = fieldNote();
  }
  if (live && workshop && !workshopAccount) {
    $('join').hidden = false;
    if (invitation) $('join').elements.invite.value = invitation;
    $('availability').textContent = 'Sign in with your workshop invitation to chat with the AI tutor' +
      (entryBrief ? ' about “' + entryBrief.title + '”.' : '.');
  } else if (live) await startLibrary();
  else {
    $('availability').textContent = 'Public walkthrough · Read each lesson, inspect the example files and keep notes here. For conversation and CAD generation, ';
    if (partId) transferUrl = deployment.parts_workshop_url;
    const workshopUrl = ((partId || moduleIntake) && deployment.parts_workshop_url) || deployment.workshop_url;
    link($('availability'),workshopUrl ? 'Chat with the AI tutor in the workshop' : 'open your Studio',(workshopUrl || 'http://127.0.0.1:8766/coach.html') + ((partId || requestedModule) ? '?' + new URLSearchParams([...params].filter(([k])=>['module','part','used_in','initials','lesson','reference','cad'].includes(k))) : ''));
    $('availability').append(' or use the '); link($('availability'),'setup guide',guide); $('availability').append('.');
  }
} catch (e) { notice(e.message,true); }
finally { if (lessons.length && !state) render(); }
