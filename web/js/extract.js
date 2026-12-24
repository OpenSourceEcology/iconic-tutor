// One question at a time. The server decides the order; this page shows the question,
// takes a spoken or typed answer, and shows what was recorded.
import {consumeInvitation} from './workshop-invite.js';

const $ = id => document.getElementById(id);
const invitation = consumeInvitation();
const params = new URLSearchParams(location.search);
const KIND = {conflict: 'Sources differ', gap: 'Not written down yet', confirm: 'Please confirm'};
const STREAMS = [['module', 'The module'], ['geometry', 'Parametric CAD Geometry'], ['connections', 'Connections and Connectors'],
  ['rationale', 'Semantics and Design Rationale'], ['bom', 'Bill of Materials'], ['instructions', 'Build Instructions'],
  ['drawings', 'Fabrication Drawings'], ['cheatsheet', 'Construction Cheat Sheets'], ['cuts', 'Cut Lists'],
  ['qc', 'Quality Control Procedures'], ['interfaces', 'Interface Specifications'], ['icons', 'Parametric Icons']];

let catalog = [], fields = [], view = null, question = null, lastRecorded = [], preferred = null, listening = null;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(child => child != null));
  return node;
}

async function api(url, body) {
  const res = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(Error(data.error || 'That did not work. Try again.'), {status: res.status});
  return data;
}

function say(text, error = false) {
  $('status').textContent = text;
  $('status').dataset.error = error;
}

async function run(work) {
  try { say(''); await work(); } catch (error) {
    say(error.message, true);
    if (error.status === 409 && view) await open(view.key, false).catch(() => {});
  }
}

const path = (key, rest = '') => '/api/briefs/' + encodeURIComponent(key) + rest;
const field = id => fields.find(row => row.id === id) || {label: id};

// ---- module list ----
function renderList() {
  const text = $('filter').value.trim().toLowerCase(), onlyOpen = $('only-open').checked;
  const match = row => (!text || (row.title + ' ' + row.key).toLowerCase().includes(text)) && (!onlyOpen || !row.coverage.ready);
  const groups = [['Families (ask these first)', catalog.filter(row => row.is_family && match(row))],
    ['Modules', catalog.filter(row => !row.is_family && match(row))]];
  $('list').replaceChildren();
  $('jump').replaceChildren();
  for (const [label, rows] of groups) {
    if (!rows.length) continue;
    $('list').append(el('li', {className: 'group', textContent: label}));
    const options = el('optgroup', {label});
    for (const row of rows) {
      const cover = row.coverage;
      const count = el('span', {className: 'count', textContent: cover.ready ? 'Ready' : cover.first_done + ' of ' + cover.first_total});
      count.dataset.ready = cover.ready;
      count.dataset.conflict = cover.conflicts > 0;
      count.title = cover.conflicts ? cover.conflicts + (cover.conflicts === 1 ? ' point' : ' points') + ' where sources differ' : '';
      const button = el('button', {type: 'button'},
        el('span', {className: 'name'}, row.title, el('span', {className: 'key', textContent: row.is_family ? row.members + ' modules' : row.key})), count);
      if (view && row.key === view.key) button.setAttribute('aria-current', 'true');
      button.onclick = () => run(() => open(row.key));
      $('list').append(el('li', {}, button));
      options.append(el('option', {value: row.key, textContent: row.title + (row.is_family ? '' : ' · ' + row.key) + (cover.ready ? ' · ready' : ''), selected: !!view && row.key === view.key}));
    }
    $('jump').append(options);
  }
  if (!$('list').children.length) $('list').append(el('li', {className: 'group', textContent: 'Nothing matches.'}));
}

// ---- one statement ----
function claim(statement, {takeBack = false} = {}) {
  const box = el('div', {className: 'claim'}, el('p', {textContent: statement.text}));
  box.dataset.status = statement.status;
  const foot = el('p', {className: 'origin'});
  if (statement.status === 'expert') foot.textContent = statement.by + ' · ' + statement.at.slice(0, 10);
  else if (statement.status === 'draft') foot.textContent = (statement.by ? statement.by + ' · ' : '') + (statement.confirmed_by ? 'confirmed by ' + statement.confirmed_by : 'suggestion, not confirmed');
  else if (statement.sources?.length) {
    const source = statement.sources[0];
    foot.append('From ', /^https?:\/\//.test(source.url) ? el('a', {href: source.url, target: '_blank', rel: 'noopener', textContent: source.title}) : source.title);
    if (statement.confirmed_by) foot.append(' · confirmed by ' + statement.confirmed_by);
  }
  if (statement.inherited) foot.append(' · from the family');
  if (takeBack && !statement.inherited && (view.can_confirm || view.yours.includes(statement.id))) {
    const button = el('button', {type: 'button', className: 'take-back', textContent: 'Wrong'});
    button.title = 'Remove this statement';
    button.onclick = () => run(async () => {
      show(await api(path(view.key, '/retract'), {version: view.version, statement_id: statement.id, reason: ''}));
      say('Removed. The question is open again.');
    });
    box.prepend(button);
  }
  box.append(foot);
  const quote = statement.status === 'sourced' && statement.sources?.[0]?.quote;
  if (quote && quote !== statement.text) box.append(el('blockquote', {textContent: quote}));
  if (statement.verbatim) box.append(el('blockquote', {textContent: statement.verbatim}));
  return box;
}

// ---- the sitting ----
function show(next, {keepAnswer = false} = {}) {
  view = next;
  const brief = view.brief, cover = view.coverage, family = view.family;
  const isFamily = view.key.startsWith('family:');
  $('kind-line').textContent = isFamily ? 'Family · ' + (brief.members?.length || 0) + ' modules share these answers' : view.key;
  $('title').textContent = brief.title;
  $('family-line').replaceChildren();
  if (family) {
    const go = el('button', {type: 'button', textContent: 'Open the family'});
    go.onclick = () => run(() => open(family.key));
    $('family-line').append('Shares technique with ' + family.title + '. Answers given there apply here.', go);
  } else if (isFamily && brief.why) $('family-line').textContent = brief.why;
  $('meter').replaceChildren(...Array.from({length: cover.first_total}, (_, i) => {
    const pip = el('span'); pip.dataset.done = i < cover.first_done; return pip;
  }));
  $('meter').setAttribute('aria-label', cover.first_done + ' of ' + cover.first_total + ' first facts settled');
  const missing = cover.missing_first.map(id => field(id).label.toLowerCase());
  $('meter-text').textContent = cover.ready
    ? 'Ready. The ' + cover.first_total + ' facts a contributor needs first are settled.'
    : cover.first_done + ' of ' + cover.first_total + ' first facts settled. ' + (missing.length ? 'Still needed: ' + missing.join(', ') + '.' : 'A point where sources differ is still open.');

  question = view.queue.find(row => row.id === preferred) || view.queue[0] || null;
  preferred = null;
  $('question').hidden = !question;
  $('done').hidden = !!question;
  if (question) {
    const spec = field(question.field), position = view.queue.indexOf(question) + 1;
    $('question').dataset.kind = question.kind;
    $('q-eyebrow').textContent = [KIND[question.kind], spec.label, 'Question ' + position + ' of ' + view.queue.length].join(' · ');
    $('q-prompt').textContent = question.kind === 'confirm' && question.about.length ? 'Is this right?' : question.prompt;
    $('q-why').textContent = question.why || spec.unlocks || '';
    const about = brief.statements.filter(row => question.about.includes(row.id));
    $('q-about').replaceChildren(...about.map(row => claim(row)));
    if (question.kind !== 'confirm' && about.length === 0) $('q-about').replaceChildren();
    const known = (view.by_field[question.field] || []).filter(row => !question.about.includes(row.id));
    $('q-known').hidden = !known.length;
    $('q-known').open = known.length > 0 && known.length <= 2;
    $('q-known-body').replaceChildren(...known.map(row => claim(row)));
    $('confirm').hidden = !(question.kind === 'confirm' && view.can_confirm);
    $('save').textContent = question.kind === 'confirm' ? 'Save a correction' : 'Save answer';
    if (!keepAnswer) $('answer').value = '';
    $('answer').placeholder = question.kind === 'conflict' ? 'Which is right for what we build, and where does the other come from?' : 'Say it the way you would tell a new crew member.';
    $('hint').textContent = (view.can_confirm ? '' : 'Your answer is saved as a suggestion until a reviewer confirms it. ') + (view.model ? 'Your words are kept exactly. A short restatement is added beside them.' : 'Your words are kept exactly as you give them.');
  } else {
    $('done-text').textContent = cover.ready
      ? 'Contributors can start on this module. Pick another from the list.'
      : 'Some questions were skipped or set aside. They stay in the list below until someone answers them.';
  }

  $('known-body').replaceChildren();
  for (const [stream, label] of STREAMS) {
    const rows = fields.filter(row => row.stream === stream);
    if (!rows.length) continue;
    const list = el('dl');
    for (const spec of rows) {
      const statements = view.by_field[spec.id] || [];
      list.append(el('dt', {textContent: spec.label}));
      if (statements.length) list.append(el('dd', {}, ...statements.map(row => claim(row, {takeBack: true}))));
      else {
        const open = view.queue.find(row => row.field === spec.id);
        const cell = el('dd', {className: 'empty'});
        if (open) {
          const jump = el('button', {type: 'button', textContent: 'Answer this'});
          jump.onclick = () => { preferred = open.id; show(view); $('question').scrollIntoView({behavior: 'smooth', block: 'start'}); $('answer').focus({preventScroll: true}); };
          cell.append('Nothing yet. ', jump);
        } else cell.textContent = family ? 'Asked on the family.' : 'Set aside for now.';
        list.append(cell);
      }
    }
    $('known-body').append(el('div', {className: 'stream'}, el('h4', {textContent: label}), list));
  }
  $('download').href = path(view.key, '/export?format=json');
  $('download').download = view.key.replace(':', '_') + '.json';
  const row = catalog.find(item => item.key === view.key);
  if (row) row.coverage = {...row.coverage, ...cover};
  renderList();
}

async function open(key, push = true) {
  stopListening();
  $('receipt').hidden = true;
  show(await api(path(key)));
  if (push) history.replaceState(null, '', '?key=' + encodeURIComponent(key));
}

function receipt(result) {
  lastRecorded = result.recorded || [];
  const rows = result.brief.statements.filter(row => lastRecorded.includes(row.id));
  $('receipt').hidden = !rows.length;
  $('receipt-list').replaceChildren(...rows.map(row => el('li', {},
    el('strong', {textContent: field(row.field).label + ': '}), row.text,
    row.verbatim ? el('small', {textContent: 'You said: ' + row.verbatim}) : null)));
  $('undo').hidden = !rows.some(row => row.status !== 'sourced');
}

async function act(route, body, {note} = {}) {
  stopListening();
  const result = await api(path(view.key, route), {version: view.version, question_id: question.id, ...body});
  if (result.follow_up) preferred = result.follow_up.id;
  show(result);
  receipt(result);
  if (note) say(note);
  if (question) $('answer').focus({preventScroll: true});
}

$('answer-form').onsubmit = event => {
  event.preventDefault();
  const text = $('answer').value.trim();
  if (!text) return say('Say or type an answer first, or choose Skip.', true);
  $('save').disabled = true;
  run(() => act('/answer', {text}, {note: 'Saved.'})).finally(() => { $('save').disabled = false; });
};
$('confirm').onclick = () => run(() => act('/answer', {text: 'Yes.', tidy: false}, {note: 'Confirmed.'}));
$('skip').onclick = () => run(() => act('/set-aside', {state: 'skipped'}, {note: 'Skipped. It stays in the list below.'}));
$('park').onclick = () => run(() => act('/set-aside', {state: 'parked', note: $('answer').value.trim().slice(0, 600)}, {note: 'Set aside. Anything you typed was kept as a note.'}));
$('undo').onclick = () => run(async () => {
  let result = view;
  for (const id of lastRecorded) {
    const row = result.brief.statements.find(item => item.id === id);
    if (row && !row.retracted) result = await api(path(view.key, '/retract'), {version: result.version, statement_id: id, reason: 'Taken back right after saving.'});
  }
  $('receipt').hidden = true;
  show(result);
  say('Taken back. The question is open again.');
});
$('answer').addEventListener('keydown', event => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) $('answer-form').requestSubmit();
});

// ---- voice ----
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
function stopListening() {
  if (!listening) return;
  const active = listening; listening = null;
  active.onend = null; active.stop();
  $('mic').setAttribute('aria-pressed', 'false'); $('mic').textContent = 'Speak'; $('interim').textContent = '';
}
if (Recognition) {
  $('mic').hidden = false;
  $('mic').onclick = () => {
    if (listening) return stopListening();
    const session = new Recognition();
    session.continuous = true; session.interimResults = true; session.lang = navigator.language || 'en-US';
    session.onresult = event => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const heard = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          const box = $('answer');
          box.value = (box.value && !/\s$/.test(box.value) ? box.value + ' ' : box.value) + heard.trim();
          box.scrollTop = box.scrollHeight;
        } else interim += heard;
      }
      $('interim').textContent = interim;
    };
    session.onerror = event => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') say('The browser blocked the microphone. Allow it for this page, or use your keyboard’s dictation key.', true);
    };
    // Browsers end a session after a pause. Keep going until the person stops it.
    session.onend = () => { if (listening === session) { try { session.start(); } catch { stopListening(); } } };
    listening = session;
    session.start();
    $('mic').setAttribute('aria-pressed', 'true'); $('mic').textContent = 'Listening. Tap to stop';
  };
} else {
  $('interim').textContent = 'To answer by voice, use your keyboard’s dictation key in the box above.';
}

// ---- take it elsewhere ----
async function copy(format, done) {
  const {text} = await api(path(view.key, '/export?format=' + format));
  await navigator.clipboard.writeText(text);
  say(done);
}
$('copy-packet').onclick = () => run(() => copy('packet', 'Interview copied. Paste it into ChatGPT or Claude and answer out loud.'));
$('copy-wiki').onclick = () => run(() => copy('wiki', 'Wiki section copied.'));
$('import').onclick = () => run(async () => {
  const text = $('import-text').value.trim();
  if (!text) return say('Paste the answers block first.', true);
  const result = await api(path(view.key, '/import'), {version: view.version, text});
  $('import-problems').replaceChildren(...(result.problems || []).map(problem => el('li', {textContent: problem})));
  if (!(result.problems || []).length) $('import-text').value = '';
  show(result);
  const done = result.imported || {};
  say('Added ' + (done.answered || 0) + ' answers' + (done.new ? ' and ' + done.new + ' extra notes' : '') + '.' + ((result.problems || []).length ? ' Some lines need a look, listed under the box.' : ''));
});

$('filter').oninput = renderList;
$('only-open').onchange = renderList;
$('jump').onchange = () => run(() => open($('jump').value));

// ---- start ----
async function start() {
  const data = await api('/api/briefs');
  fields = data.fields;
  // Largest families first: one answer there settles the most modules.
  catalog = [...data.briefs].sort((a, b) => (b.is_family - a.is_family) || (a.is_family ? b.members - a.members : 0));
  $('join').hidden = true;
  $('workspace').hidden = false;
  $('sitting').insertBefore($('status'), $('question'));  // keep messages beside the question being answered
  const wanted = params.get('key');
  const first = catalog.find(row => row.key === wanted)
    || catalog.find(row => row.is_family && !row.coverage.ready)
    || catalog.find(row => !row.coverage.ready) || catalog[0];
  renderList();
  if (first) await open(first.key, !!wanted);
}

$('join').onsubmit = event => {
  event.preventDefault();
  run(async () => { await api('/api/credits/login', {code: $('join').elements.invite.value}); $('join').reset(); await start(); });
};

(async () => {
  let settings = {};
  try { settings = await (await fetch('deployment.json', {cache: 'no-store'})).json(); } catch { /* a local Studio has no deployment file */ }
  if ('backend' in settings && settings.backend !== 'same-origin') {
    say('Interviews run on the invited workshop. ');
    if (settings.workshop_url) $('status').append(el('a', {href: new URL('extract.html', settings.workshop_url).href, textContent: 'Open the workshop'}));
    return;
  }
  try { await start(); } catch (error) {
    if (!settings.workshop) return say(error.message, true);
    $('join').hidden = false;
    if (invitation) $('join').elements.invite.value = invitation;
    say('Enter your workshop invitation to begin.');
  }
})();
