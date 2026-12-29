import {openGuide} from './builder-guide.js';
import {practiceLog, suggestedPractice, unlocked, SKILLS, SKILL_KEY, skills, volatileSkills, portfolio, readPortfolio, restorePortfolio} from './skills.js';

import {PROJECT, snapshot, describeProject, nextLesson} from './builder-project.js';

function node(tag, text, attrs = {}) {
  const el = document.createElement(tag);
  el.textContent = text;
  for (const [key,value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}
function download(data, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}));
  node('a','',{href:url,download:filename || (data.feedback ? 'builder-review.json' : 'builder-portfolio.json')}).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function evidence(records) {
  const list = node('ol','');
  for (const [id,skill] of Object.entries(SKILLS)) {
    const row = records[id], item = node('li','');
    const locked = !unlocked(id,records);
    item.append(node('strong', (row ? '✓ ' : '') + skill.title),
      node('span',row ? row.name + ' · ' + row[skill.count] + ' ' + skill.count + ' · ' + new Date(row.date).toLocaleDateString() : locked ? 'Unlock with ' + skill.requires.map(k => SKILLS[k].title).join(' and ') : skill.goal));
    list.append(item);
  }
  return list;
}
function suggestion(log) {
  const focus = suggestedPractice(log);
  if (!focus) return '';
  const guidance = {
    bench:'Revisit Draw it. Use the shop feedback to locate the first missing or conflicting measurement.',
    reverse:'Use the measurements from Check the shape to work backward to the original sizes.',
    coach:'Replay the window wall and pause on this group. Retry the sequence without help.',
    plain:'Replay the plain wall and pause on this group. Retry the sequence without help.',
    scale:'Revisit the prediction exercise. Separate fixed offsets from center-based dimensions.',
    takeoff:'Count the stock for a single pair of panels before multiplying by the order size.',
  };
  return 'Practice ' + SKILLS[focus.skill].title + ' · ' + focus.topic + ' (' + focus.count + ' retries or hints). ' + (guidance[focus.skill] || '');
}
function openPortfolio() {
  const dialog = node('dialog','',{class:'builder-portfolio','aria-label':'Builder portfolio'});
  const close = node('button','Close');
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  const name = node('input','',{placeholder:'Builder name or alias',maxlength:'60','aria-label':'Builder name'});
  const save = node('button','Download portfolio');
  save.onclick = () => download(portfolio(name.value));
  const own = evidence(skills());
  const advice = node('p','',{class:'practice-advice'}), advanced = node('section','');
  function refresh() {
    own.replaceChildren(...evidence(skills()).children);
    advice.textContent = suggestion(practiceLog());
    advice.hidden = !advice.textContent;
  }
  refresh();
  const exercise = node('section','');
  for (const id of ['scale','takeoff']) {
    const button = node('button',SKILLS[id].title);
    button.disabled = !unlocked(id,skills());
    button.dataset.challenge = id;
    button.onclick = async () => {
      try {
        const {advancedExercise} = await import('./advanced-practice.js');
        await advancedExercise(id,exercise,node,refresh);
      } catch { exercise.textContent = 'Practice model unavailable. Try again when the library loads.'; }
    };
    advanced.append(button);
  }
  const log = node('details','');
  log.append(node('summary','Recent retries and hints'));
  log.ontoggle = () => {
    if (!log.open) return;
    const list = node('ul','');
    for (const item of practiceLog().reverse()) list.append(node('li',new Date(item.date).toLocaleDateString() + ' · ' + SKILLS[item.skill].title + ' · ' + item.topic));
    if (!list.childElementCount) list.append(node('li','No retries recorded.'));
    log.replaceChildren(log.firstElementChild,list);
  };
  dialog.append(close,node('h2','My skills'),advice,own,node('h3','Advanced challenges'),advanced,exercise,log,
    node('p','This summary includes your alias, milestone dates, project names, counts and recent practice history. Save drawings and designs separately in each tool.'),
    name,save,node('h2','Review or restore'),
    node('p','Open portfolios or builder projects to compare a class. Builder projects also include models for visual review. These records are self-reported. Files stay on this device.'));
  try {
    const project = snapshot(localStorage,portfolio(name.value));
    const {homes,summary} = describeProject(project);
    const box = node('section','',{class:'project-export'});
    box.append(node('h3','Builder project'),node('p',summary),node('p',nextLesson(project)));
    if (project.bench || project.village) {
      const choose = node('select','',{'aria-label':'House to open in CAD'});
      for (const home of homes) choose.append(node('option',home.name,{value:home.id}));
      if (homes.length) {
        choose.value = project.homeId;
        box.append(node('label','House to open in CAD '),choose);
      }
      const saveProject = node('button','Download builder project');
      saveProject.onclick = () => {
        project.portfolio = portfolio(name.value);
        if (homes.length) project.homeId = choose.value;
        download(project,'builder-project.json');
      };
      box.append(node('p','Includes saved work from this browser, including drawings, builder names, village notes, conversations and imported CAD designs. Open the same file in each editor to resume its section.'),saveProject);
    }
    save.after(box);
  } catch {
    save.after(node('p','Saved models unavailable. Use the individual editors to save your work.'));
  }
  const input = node('input','',{type:'file',multiple:'',accept:'.json','aria-label':'Open portfolios'});
  const status = node('p','',{role:'status'}), results = node('section','');
  dialog.append(input,status,results);
  input.onchange = async () => {
    results.replaceChildren();
    const files = Array.from(input.files);
    if (files.length > 100) { status.textContent = 'Choose up to 100 files.'; return; }
    const rows = [], errors = [];
    input.disabled = true;
    for (const file of files) {
      try {
        if (file.size > 16000000) throw Error('File too large');
        const raw = JSON.parse(await file.text());
        const project = raw?.schema === PROJECT ? raw : null;
        rows.push({...readPortfolio(project ? project.portfolio : raw),project});
      } catch { errors.push(file.name); }
    }
    input.disabled = false;
    status.textContent = rows.length + ' portfolios opened.' + (errors.length ? ' Could not open ' + errors.join(', ') : '');
    if (rows.length > 1) {
      results.append(node('h3','Class progress'));
      const groups = new Map();
      for (const row of rows) {
        const focus = suggestedPractice(row.practice);
        if (!focus) continue;
        const topic = SKILLS[focus.skill].title + ' · ' + focus.topic;
        if (!groups.has(topic)) groups.set(topic,[]);
        groups.get(topic).push(row.builder);
      }
      for (const [topic,builders] of groups) results.append(node('p','Review ' + topic + ' with ' + builders.join(', ')));
      for (const [id, skill] of Object.entries(SKILLS)) {
        const missing = rows.filter(p => !p.records[id]);
        results.append(node('p',skill.title + ' · ' + (rows.length-missing.length) + '/' + rows.length +
          (missing.length ? ' completed. Practice with ' + missing.map(p => p.builder).join(', ') : ' completed.')));
      }
    }
    for (const data of rows) {
      const panel = node('details','');
      panel.open = rows.length === 1;
      const note = node('textarea','',{maxlength:'1600',rows:'3','aria-label':'Feedback for ' + data.builder,placeholder:'Which detail worked? What should the builder try next?'});
      note.value = data.feedback;
      const send = node('button','Download review');
      send.onclick = () => {
        const review = portfolio(data.builder,data.records,note.value,data.practice);
        if (data.project) download({...data.project,portfolio:review},'reviewed-builder-project.json');
        else download(review);
      };
      panel.append(node('summary',data.builder + ' · ' + Object.keys(data.records).length + ' skills'),evidence(data.records));
      if (suggestion(data.practice)) panel.append(node('p',suggestion(data.practice)));
      if (data.project) {
        const preview = node('section','',{class:'project-review'});
        const show = node('button','Inspect project work');
        show.onclick = async () => {
          show.disabled = true;
          preview.textContent = 'Loading saved work…';
          try {
            const {renderProjectReview} = await import('./project-review.js');
            await renderProjectReview(preview,data.project,node);
          } catch { preview.textContent = 'Could not open this project.'; show.disabled = false; }
        };
        panel.append(show,preview,node('p','The downloaded review includes the full project and feedback.'));
      }
      panel.append(note,send);
      if (rows.length === 1) {
        const restore = node('button','Merge into my skills');
        restore.onclick = () => {
          restorePortfolio(data);
          refresh();
          for (const button of advanced.children) button.disabled = !unlocked(button.dataset.challenge,skills());
          name.value = data.builder;
          restore.disabled = true;
          status.textContent = volatileSkills() ? 'Restored for this tab only.' : 'Merged. The most recent record for each skill was retained.';
        };
        panel.append(restore);
      }
      results.append(panel);
    }
  };
  document.body.append(dialog);
  dialog.showModal();
}

export function mountJourney(header,file) {
  const village = new URL('village.html',location.href);
  const cad = ['localhost','127.0.0.1'].includes(location.hostname)
    ? 'http://127.0.0.1:8080/?villageUrl=' + encodeURIComponent(village.href)
    : 'https://opensourceecology.github.io/iconic-cad/';
  const stages = [
    ['bench','Part Bench','bench.html?part=side-stud&step=shape'],
    ['coach','Wall Coach','coach.html#coach-scrubber'],
    ['cad','Design Home ↗',cad],
    ['village','Place in Village','village.html'],
  ];
  const bar = node('nav','',{class:'journey-handoff-bar','aria-label':'Builder learning path'});
  header.insertAdjacentElement('afterend',bar);
  function render() {
    bar.replaceChildren();
    const earned = skills();
    stages.forEach(([id,label,href], i) => {
      const a = node('a',(earned[id] ? '✓ ' : '') + (i+1) + '. ' + label,{href,title:SKILLS[id].goal});
      if (href.startsWith(file)) a.setAttribute('aria-current','step');
      if (id === 'cad') { a.target = '_blank'; a.rel = 'noopener'; }
      bar.append(a);
    });
    const open = node('button','My portfolio · ' + Object.keys(earned).length + '/' + Object.keys(SKILLS).length);
    open.onclick = openPortfolio;
    const guide = node('a','Ask Tutor',{href:'#guide'});
    guide.onclick = e => { e.preventDefault(); openGuide(); };
    bar.append(guide,open);
    if (volatileSkills()) bar.append(node('small','Skills stored for this tab only. Download to keep them.'));
  }
  render();
  if (location.hash.startsWith('#guide=')) {
    const params = new URLSearchParams(location.hash.slice(1));
    const panels = Number(params.get('panels'));
    if (Number.isInteger(panels) && panels >= 0 && panels <= 10000) openGuide({goal:params.get('guide'),panels});
    history.replaceState(null,'',location.pathname+location.search);
  }
  window.addEventListener('iconic:skills',render);
  window.addEventListener('pageshow',render);
  window.addEventListener('storage', e => { if (!e.key || e.key === SKILL_KEY) render(); });
}
