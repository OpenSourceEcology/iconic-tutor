import {snapshot,nextLesson} from './builder-project.js';
import {portfolio,skills,suggestedPractice} from './skills.js';

const historyKey = 'iconic.guide/1';
const lessons = {
  close_shell:'Locate the two amber ends. Preview the missing panel, then check the perimeter again.',
  shell:'Look for an amber wall end. Join the run before adding the foundation.',
  shell_ok:'Restore the perimeter so that the exterior forms a continuous loop.',
  fix_oc:'Compare the stud spacing on the north run. Find the 24″ panel among the 16″ panels.',
  fix_idoor:'Trace a route from the entrance to each room. Add an interior door on the dividing wall. Keep both rooms.',
  zero_issues:'Review the Design Check rows in the estimate. Each warning describes an unresolved condition.',
  two_windows:'Replace two plain exterior panels with windows. Use the compass to choose one facing south.',
  interior:'Place a bed, kitchen run or bath fixture and look for the automatic room name.',
  foundation:'Advance to the foundation trade, generate the foundation, then advance to 3D.',
};
function houseHelp(context,project) {
  if (context) {
    const {goal,panels} = context;
    const tip = lessons[goal] || (goal === 'complete' ? 'Use Place in Village to carry your home into the site plan.' :
      ['south_solar','south_win'].includes(goal) ? 'Find true south on the compass and replace a plain panel on that edge with a window.' :
      'Replace a plain exterior panel with an entry door. A window alone does not provide an entry.');
    return 'CAD snapshot · ' + panels + ' panels. ' + tip;
  }
  const home = project.village?.customHomes?.at(-1);
  if (!home) return 'In CAD, open a challenge and choose Ask Tutor. It brings the current goal here without sending the full design.';
  const openings = home.walls.filter(w=>w.opening);
  return home.name + ' has ' + home.walls.length + ' panels and ' + openings.length +
    ' openings. Select the home in Village and use Open in CAD to inspect its framing.';
}

async function answer(question,project,context) {
  const q=question.toLowerCase();
  if (/budget|cost|labor|price/.test(q)) return 'In CAD, open Build budget. Choose Whole build and review the sample rates, crew and days. Pin a design to compare alternatives. Save rates in project to carry the estimate into Village.';
  if (/part|drawing|dimension|bench/.test(q)) {
    if (!project.bench?.drawing) return 'Start a drawing in Part Bench, then come back for a dimension check.';
    const {resolvePart}=await import('./part-model.js');
    const {checkDrawing}=await import('./part-drawing.js');
    const check=checkDrawing(resolvePart(project.bench.part),project.bench.drawing);
    return project.bench.part.name + ' · ' + check.missing.length + ' missing, ' + check.conflicts.length +
      ' conflicting, ' + check.redundant.length + ' redundant, ' + check.wrong_view.length +
      ' misplaced. Send the drawing to the practice shop to inspect the reconstruction.';
  }
  if (/village|water|power|solar|energy|food|rain|campus|path|network/.test(q)) {
    if (!project.village) return 'Start a Village layout and place a dwelling before trying the scenario controls.';
    const {tutorAnswer}=await import('./village-core.js?v=20261229-village-10');
    const asset=await fetch('data/village/cabin.json').then(r=>r.json());
    return tutorAnswer(question,project.village,asset).reply;
  }
  if (/wall coach|assembly|header|stud/.test(q)) return project.portfolio.records.plain ?
    'Compare the full studs with the shorter jacks in Wall Coach. Which pieces support the ends of the header above the opening?' :
    'Try the plain panel in Wall Coach. Start from the base plate, then add the full studs. Ask for two hints to see a ghost of the next group.';
  if (/house|home|cad|room|door|window|shell|fix/.test(q) || (context && /next/.test(q))) return houseHelp(context,project);
  const retry=suggestedPractice(project.portfolio.practice);
  if (retry) return 'Try '+retry.topic+' again. You needed help '+retry.count+' time(s) on this topic. '+nextLesson(project);
  return nextLesson(project);
}

const snapshotKey='iconic.guide-cad/1';
async function studioAnswer(question,project,cad,messages,tip) {
  const retry=suggestedPractice(project.portfolio.practice);
  const context={
    cad:houseHelp(cad,project),
    bench:project.bench ? await answer('My drawing',project,cad) : 'No saved part',
    village:project.village ? await answer('Village power',project,cad) : 'No saved campus',
    skills:Object.keys(project.portfolio.records).join(', '),
    practice:retry ? retry.topic+' · '+retry.count+' tries' : 'No unresolved practice',
    tip:tip.slice(0,1000),
  };
  const history=messages.slice(-3).map(m=>({q:m.q.slice(0,240),a:m.a.slice(0,600)}));
  const response=await fetch('/api/studio/builder',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({question,context,history}),signal:AbortSignal.timeout(48000)});
  if (!response.ok) throw Error('Studio unavailable');
  const reply=await response.json();
  if (!reply.answer) throw Error('No answer');
  return reply.answer;
}

export function openGuide(context) {
  const fresh=!!context;
  try {
    if (context) localStorage.setItem(snapshotKey,JSON.stringify(context));
    else context=JSON.parse(localStorage.getItem(snapshotKey));
  } catch {}
  const dialog=document.createElement('dialog');
  dialog.className='builder-portfolio';
  dialog.setAttribute('aria-label','Builder guide');
  dialog.innerHTML=`<button>Close</button><h2>Ask Tutor</h2>
    <p>Guided answers use saved work in this browser and the latest CAD snapshot you opened here. Guided mode keeps your history on this device.</p>
    <label hidden><input type="checkbox"> Use Studio AI for new questions. This sends your question, three recent exchanges and design summaries to the configured model.</label>
    <p role="status"></p>
    <div class="guide-topics"></div><div role="log" class="guide-log"></div>
    <form><input aria-label="Question" placeholder="Ask about your design" maxlength="240" required><button>Ask</button></form>
    <button class="clear-guide">Clear history</button>`;
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  const log=dialog.querySelector('[role=log]'), form=dialog.querySelector('form');
  const toggle=dialog.querySelector('input[type=checkbox]'),status=dialog.querySelector('[role=status]');
  if (location.hostname !== 'opensourceecology.github.io') {
    fetch('/api/studio/status').then(r=>r.ok ? r.json() : null).then(s=>{
      if (s?.tutor) toggle.parentElement.hidden=false;
    }).catch(()=>{});
  }
  let messages=[];
  try {
    const saved=JSON.parse(localStorage.getItem(historyKey));
    if (Array.isArray(saved)) messages=saved.slice(-10).filter(m=>typeof m?.q==='string' && typeof m.a==='string');
  } catch {}
  function draw() {
    log.replaceChildren();
    for(const m of messages) {
      const q=document.createElement('strong'), a=document.createElement('p');
      q.textContent=m.q;
      a.textContent=m.a;
      log.append(q,a);
    }
    log.scrollTop=log.scrollHeight;
  }
  function save() {
    try { localStorage.setItem(historyKey,JSON.stringify(messages)); } catch {}
    draw();
  }
  async function ask(q) {
    if (form.inert) return;
    form.inert=true;
    status.textContent=toggle.checked ? 'Asking Studio…' : '';
    try {
      const project=snapshot(localStorage,portfolio('',skills()));
      const guide=await answer(q,project,context);
      let a=guide;
      if (toggle.checked) {
        try {
          a='Studio AI · '+await studioAnswer(q,project,context,messages,guide);
          status.textContent='';
        } catch { status.textContent='Studio AI unavailable. Showing guided feedback.'; }
      }
      if (!dialog.open) return;
      messages=[...messages.slice(-9),{q,a}];
      save();
    } catch {
      log.append('Could not read this project. Open the saved design in its editor to check it.');
    } finally { form.inert=false; }
  }
  for (const topic of ['Next step','My drawing','Wall Coach','My house','Budget','Village power']) {
    const b=document.createElement('button');
    b.textContent=topic;
    b.onclick=()=>ask(topic);
    dialog.querySelector('.guide-topics').append(b);
  }
  dialog.querySelector('.clear-guide').onclick=()=>{
    if (form.inert) return;
    messages=[];context=null;
    try { localStorage.removeItem(snapshotKey); } catch {}
    save();
  };
  form.onsubmit=e=>{e.preventDefault();const input=form.querySelector('input');ask(input.value);input.value='';};
  document.body.append(dialog);
  dialog.showModal();
  draw();
  if (fresh) ask('My house');
  else if (!messages.length) ask('Next step');
}
