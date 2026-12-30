import {loadCatalog, sources, buildFrames, machineFrames, taskFor} from './lesson-media.js';
import {checks, verdicts, format, historyFor, saveEntry, validateRecord} from './contribution-record.js';
import {saveFile, slug} from './wiki-file.js';

const $ = id => document.getElementById(id);
const text = (id,value) => { $(id).textContent = value; };
const el = (tag,value,props={}) => Object.assign(document.createElement(tag),{textContent:value},props);
const get = async name => (await fetch('data/kickoff/' + name + '.json')).json();
const params = new URLSearchParams(location.search);
const machine = params.get('machine');
const subject = machine || params.get('about') || 'ICHL-015';
const say = message => { text('status',message); if (message) $('status').scrollIntoView({block:'nearest'}); };
const value = id => $(id).value.trim();
const external = (title,href) => el('a',title,{href,target:'_blank',rel:'noopener noreferrer'});

async function start() {
  const catalog = await loadCatalog();
  const items = catalog ? sources(catalog) : [];
  const matches = items.filter(r => (machine ? r.machines : r.modules)?.includes(subject));
  if (machine ? !matches.length : !/^ICHL-\d{3}$/.test(subject)) throw Error('Choose a listed module or machine.');
  const lesson = machine ? {name:subject,known:[],open:[]} : await get(subject);
  const frames = await (machine ? machineFrames(subject) : buildFrames(subject));
  const chosen = items.find(a => a.id === params.get('album'));
  if (!machine && chosen && !matches.includes(chosen)) matches.push(chosen);
  const rows = [...frames,...matches];
  const areas = (await get('schemas')).map(s => s.title);
  const recordURL = r => r.source || r.url;
  const task = r => machine ? r.machine_task || r.task : taskFor(r,subject);
  if (!machine) rows.push({title:'Module documentation',url:'https://wiki.opensourceecology.org/wiki/'+subject,
    task:'Use the cited specification or a local build photo. Record exactly which revision or view you checked.'});
  const target = machine ? 'studio.html?lesson=machines&machine='+encodeURIComponent(subject) : 'kickoff.html?about='+subject;
  const selected = params.get('frame') || params.get('album');
  const requested = rows.findIndex(r => (r.src || r.id) === selected);
  text('subject', machine ? 'Machine library' : subject + '   /   Field notes');
  text('name',lesson.name);
  document.title=lesson.name+' · Document or improve';
  $('view').replaceChildren(...rows.map((r,i)=>new Option(r.title,i)));
  $('area').replaceChildren(...areas.map(x=>new Option(x,x)));
  $('verdict').append(...verdicts.map(x=>new Option(x,x)));
  const fields=checks.map(([title,question])=>{
    const input=el('textarea','',{rows:2,maxLength:1500});
    const label=el('label',title);
    label.append(el('small',' · '+question),input);
    $('checks').append(label);
    return input;
  });
  const wall=subject==='ICHL-015';
  $('reference-design').hidden=!wall;
  function draw(host, drawing) {
    host.replaceChildren();
    host.hidden=!drawing;
    if(!drawing)return;
    const src='data/coach/'+drawing+'.svg';
    const link=external('',src);
    link.append(el('img','',{src,alt:'Example wall framing drawing '+drawing}));
    host.append(link,el('small','ICHL-015 · '+drawing+' · Open drawing'));
  }
  $('drawing').onchange=()=>draw($('drawing-view'),value('drawing'));
  if(['ICHL-011','ICHL-109'].includes(subject))$('model').append(external('Compare with the meter cutaway ↗','water.html'));
  if(wall)$('model').append(external('Inspect the wall model ↗','coach.html?module=ICHL-015&lesson=evidence'));
  if(machine)$('model').append(external('Compare with the machine lesson ↗',target+'#machine-media'));
  const current=()=>rows[$('view').selectedIndex];
  let mode, pin, displayed, parent, localURL, localRecord;
  const defaultArea = areas.find(x=>x.includes('Build Instructions'))||areas[0];
  function setMode(next) {
    mode=next;
    for(const button of $('mode').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.textContent===mode));
    const improve=mode==='Improve';
    text('purpose',improve ? 'Correct a specific claim and explain the difference.' : 'Fill a gap with a traceable observation.');
    text('before-label',improve ? 'Existing claim or instruction' : 'Missing information');
    text('after-label',improve ? 'Suggested revision' : 'Proposed addition');
    const candidates = improve ? lesson.known : lesson.open;
    $('baseline').hidden=!candidates.length;
    $('fact').replaceChildren(new Option(improve ? 'Choose an existing claim' : 'Choose a question', ''),
      ...candidates.map((r,i)=>new Option(r.text.slice(0,120),i)));
    $('fact').onchange=()=>{
      const entry=candidates[value('fact')];
      if(entry) $('before').value=entry.text;
    };
  }
  for(const button of $('mode').querySelectorAll('button'))button.onclick=()=>setMode(button.textContent);
  function picture(host,row,point,edit=false) {
    host.replaceChildren();
    const url=edit && localURL || row.src;
    if(!url)return;
    const figure=el('figure',''), wrap=el(edit?'button':'div','',{className:'shot'});
    const marker=el('i','',{hidden:!point});
    const mark=pair=>{
      marker.hidden=false;
      marker.style.left=pair[0]+'%'; marker.style.top=pair[1]+'%';
    };
    if(point)mark(point);
    wrap.append(el('img','',{src:url,alt:edit && localURL?'Local comparison photo':row.alt}),marker);
    const caption=el('figcaption',edit && localURL?'Local photo · include a file reference below':row.credit);
    figure.append(wrap,caption);
    if(edit){
      wrap.type='button';
      wrap.setAttribute('aria-label','Mark the detail in this view. Keyboard selection marks the center.');
      const clear=el('button','Remove marker',{type:'button',hidden:!point});
      wrap.onclick=e=>{
        const box=wrap.getBoundingClientRect();
        pin=e.detail?[Math.round((e.clientX-box.left)*100/box.width),Math.round((e.clientY-box.top)*100/box.height)]:[50,50];
        mark(pin); clear.hidden=false;
      };
      clear.onclick=()=>{marker.hidden=true;clear.hidden=true;pin=null;};
      figure.append(el('small','Select a detail in the image to mark it in the report.'),clear);
    }
    host.append(figure);
  }
  function changeView() {
    const row=current();
    pin=null;
    if(localURL) URL.revokeObjectURL(localURL);
    localURL=null; $('photo').value='';
    picture($('visual'),row,pin,true);
    $('original').href=recordURL(row);
    text('original',row.kind==='video' ? 'Watch at '+row.time_seconds+' seconds ↗' : 'Open reference ↗');
    text('task',task(row));
    $('reference').value=row.src?row.title+(row.kind==='video'?' · '+row.time_seconds+' s':''):'';
    $('back').href=target+(row.src?'&frame='+encodeURIComponent(row.src):row.id?'&album='+row.id:'')+(machine?'#machine-media':'#see-h');
    $('verdict').value=''; $('observation').value='';
  }
  $('photo').onchange=()=>{
    const f=$('photo').files[0];
    if(!f)return;
    if (!['image/jpeg','image/png','image/webp'].includes(f.type))return say('Choose a JPEG, PNG or WebP image.');
    changeView(); localURL=URL.createObjectURL(f);
    $('reference').value='';picture($('visual'),current(),null,true);
  };
  $('view').onchange=changeView;
  function renderQueue() {
    const log=historyFor(subject);
    $('queue').hidden=!log.length || !$('report').hidden;
    $('history').replaceChildren(...log.map(entry=>{
      const {record,review}=entry;
      const state=review?.decision==='reuse'?'Reviewed':review?'Changes requested':'Awaiting review';
      const line=el('div','');
      const msg=review?.decision==='return'?review.reason:record.next;
      line.append(el('span',state+' · '+record.author+' · '+msg),el('button','Open report',{type:'button',onclick:()=>report(entry)}));
      return line;
    }));
  }
  function edit(r) {
    say(''); $('editor').hidden=false; $('report').hidden=true; $('editor').reset();
    $('view').selectedIndex=r ? Math.max(0,rows.findIndex(row=>recordURL(row)===r.source)) : Math.max(0,requested);
    $('area').value=defaultArea;
    if(wall){
      $('drawing').value=r?.drawing||'OC16';
      draw($('drawing-view'),value('drawing'));
    }
    changeView(); setMode(r?'Improve':'Document');
    parent=r?.id || null;
    if(r){
      $('before').value=r.after;
      $('next').value=r.next;
      $('area').value=r.area;
      text('purpose','Recheck the proposed text. Prior review and validation stay with the earlier revision.');
    }
    renderQueue();
  }
  function report(entry) {
    const {record:r,review}=entry;
    const row=rows.find(x=>recordURL(x)===r.source);
    if(!row)return say('This source is missing from the current catalog. Keep the original file for comparison.');
    displayed=entry;
    $('editor').hidden=true; $('report').hidden=false;
    draw($('comparison'),r.drawing);
    text('by',[r.mode,r.area,r.author,new Date(r.date).toLocaleDateString(), 'Revision '+r.id.slice(0,8),r.parent?'Follows '+r.parent.slice(0,8):''].filter(Boolean).join(' · '));
    text('decision',review?.decision==='reuse'?'Reviewed for local reuse':review?'Changes requested':'Awaiting review');
    text('prior',r.before); text('change',r.after); text('seen',r.observation);text('result',r.verdict);
    text('question',r.next);
    text('feedback',review?'Review by '+review.by+' · '+review.reason:'');
    $('cite').replaceChildren(external(r.reference,r.source));
    if(r.localPhoto && localURL && localRecord===r.id){
      picture($('plate'),{src:localURL,alt:'Local evidence',credit:'Local image · excluded from JSON, included in print'},r.pin);
    } else if(r.localPhoto){
      $('plate').replaceChildren(el('p','Local photo · request the original from the contributor.'));
      if(r.pin)$('plate').append(el('small','Marked at '+r.pin.join('%, ')+'% from the top left.'));
    } else picture($('plate'),row,r.pin);
    $('levels').replaceChildren(...['Record structure',...checks.map(x=>x[0])].map((title,i)=>{
      const line=el('li','');
      const detail=i===0?'Required fields and source checked':r.checks[i-1];
      line.append(el(detail?'strong':'span',title),el('small',detail||'No result recorded'));
      return line;
    }));
    $('review').reset();$('review').hidden=!!review;
    $('back').href=target+(machine?'#machine-media':'#see-h');
    renderQueue();$('report').scrollIntoView({block:'start'});
  }
  function receive(record) {
    validateRecord(record,subject,areas);
    if(!rows.some(row=>recordURL(row)===record.source))throw Error('Choose a source listed for this subject.');
    try {report(saveEntry(record));}
    catch(e){
      if(e.name==='QuotaExceededError'||e.name==='SecurityError'){
        report({record});say('Browser storage unavailable. Download your JSON before leaving.');
      } else throw e;
    }
  }
  $('editor').onsubmit=e=>{
    e.preventDefault();say('');
    const r={format,subject,id:crypto.randomUUID(),parent,date:new Date().toISOString(),mode,pin,
      localPhoto:!!localURL,drawing:wall?value('drawing'):null,source:recordURL(current()),checks:fields.map(input=>input.value.trim())};
    for(const id of ['before','after','observation','area','verdict','next','author','reference'])r[id]=value(id);
    localRecord=localURL?r.id:null;
    try{ receive(r); }catch(err){say(err.message);}
  };
  $('review').onsubmit=e=>{
    e.preventDefault();say('');
    const by=value('reviewer'),reason=value('reason');
    if(!reason || !by || by.toLowerCase()===displayed.record.author.trim().toLowerCase())return say('A different reader must supply a name and feedback.');
    try {
      const review={by,reason,decision:e.submitter.value,date:new Date().toISOString()};
      report(saveEntry(displayed.record,review));
      say(review.decision==='reuse'?'Reviewed reference available in the next lesson on this browser.':'Feedback saved. Start a revision to address it.');
    }catch(err){say(err.message);}
  };
  $('save').onclick=()=>saveFile(slug(subject)+'-'+displayed.record.id.slice(0,8)+'.json',displayed);
  $('print').onclick=()=>window.print();
  $('new').onclick=()=>edit();
  $('revise').onclick=()=>{const r=displayed.record;edit(r);$('editor').scrollIntoView();};
  $('load-report').onclick=()=>$('import').click();
  $('import').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    try {
      if(file.size>100000)throw Error('Choose a contribution JSON under 100 KB.');
      const {record,review}=JSON.parse(await file.text());
      if(record?.subject!==subject)throw Error('Open the matching module or machine before importing this report.');
      receive(record);
      if(review)say('The file includes feedback from another browser. Review it locally before reuse. '+String(review.reason||'').slice(0,1500));
      else say('Imported for local review.');
    }catch(err){say(err.message);}
  };
  edit();
  $('work').hidden=false;
  const resume=historyFor(subject).find(e=>e.record.id===params.get('revision'));
  if(resume)report(resume);
  if(selected && requested<0)say('That reference is unavailable. Select a source before recording your observation.');
}
start().catch(err=>say('Unable to open the contribution. '+err.message));
