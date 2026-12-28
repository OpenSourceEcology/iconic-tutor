import {entries, coverage, discrete, preview, replay} from './generator-core.js';

const $ = id => document.getElementById(id);
const el = (tag, textContent, attrs = {}) => Object.assign(document.createElement(tag), {textContent, ...attrs});
const count = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const title = e => `${e.id} · ${e.module.name}`;
const rows = entries.map(coverage);
const families = [...new Set(rows.map(r => r.family))];
const drawn = entries.filter(e => e.reference).length;
$('counts').textContent = `Compare ${families.length} families · ${drawn} drawn · ${entries.length - drawn} held`;
for (const key of families) {
  $('family').append(new Option(key.replaceAll('-', ' '), key));
  const group = el('optgroup', '', {label: key.replaceAll('-', ' ')});
  for (const e of entries.filter(e => e.family.KEY === key)) group.append(new Option(title(e), e.id));
  $('module').append(group);
}

function filter() {
  $('rows').replaceChildren();
  rows.forEach((row, i) => {
    const e = entries[i];
    if (($('family').value && $('family').value !== row.family) ||
        ($('status').value && $('status').value !== row.status) ||
        !title(e).toLowerCase().includes($('search').value.trim().toLowerCase())) return;
    const tr = el('tr', ''), cell = el('td', '');
    cell.append(el('a', title(e), {href: '?module=' + e.id}));
    tr.append(cell);
    for (const value of [row.family.replaceAll('-', ' '), row.status, row.inputs, row.views, row.outlines, row.holes, row.joints, row.questions])
      tr.append(el('td', value ?? '—'));
    $('rows').append(tr);
  });
  $('matches').textContent = `${$('rows').childElementCount} modules`;
}
for (const key of ['family', 'status', 'search']) $(key).oninput = filter;
filter();

let current, rendered;
function clear(message) {
  rendered = null;
  $('state').textContent = message;
  $('sheets').replaceChildren();
  $('save').disabled = $('data').hidden = true;
  $('message').textContent = $('model').textContent = '';
}

function questions(list) {
  $('questions').replaceChildren(...list.map(q => el('p', q.ask + ' ' + q.why)));
  if (!list.length) $('questions').textContent = 'None recorded.';
}

function draw(result) {
  clear('');
  try {
    const values = Object.fromEntries([...$('params').querySelectorAll('input')].map(input => [input.name, input.valueAsNumber]));
    const {assembly, sheets, problems} = result || preview(current, values);
    $('state').textContent = [`${count(assembly.members.length, 'piece')} · ${count(assembly.joints.length, 'joint rule')} · ${count(assembly.questions.length, 'question')}.`, ...problems].join(' ');
    $('sheets').innerHTML = sheets.map(s => s.svg).join('');
    $('model').textContent = JSON.stringify(assembly, null, 2);
    questions(assembly.questions);
    $('save').disabled = $('data').hidden = false;
    rendered = assembly;
  } catch (error) { clear(error.message); }
}

function select(entry, result) {
  current = entry;
  $('module').value = entry.id;
  $('source').href = `https://github.com/opensourceecology/iconic-tutor/blob/main/web/js/families/${entry.family.KEY}.js`;
  history.replaceState(null, '', '?module=' + entry.id);
  $('inputs').hidden = !entry.reference;
  $('params').replaceChildren();
  $('report').reset();
  if (!entry.reference) {
    clear('Held for evidence. No drawing yet.');
    questions(entry.module.questions);
    return;
  }
  for (const [key, p] of Object.entries(entry.module.parameters)) {
    const label = el('label', ''), caption = el('span', p.label);
    const whole = discrete(key, p);
    caption.append(el('small', p.min === p.max ? 'Fixed' : `${p.min} to ${p.max}${whole ? ' · whole numbers' : ''}`));
    label.append(caption, el('input', '', {type: 'number', name: key, required: true, min: p.min, max: p.max,
      step: whole ? 1 : 'any', value: result?.assembly.values[key] ?? p.value, readOnly: p.min === p.max}));
    $('params').append(label);
  }
  draw(result);
}

$('module').onchange = () => select(entries.find(e => e.id === $('module').value));
$('reset').onclick = () => select(current);
$('inputs').oninput = () => clear('Redraw to see the new values.');
$('inputs').onsubmit = event => { event.preventDefault(); draw(); };
$('report').onsubmit = event => {
  event.preventDefault();
  const expected = $('expected').value.trim();
  if (!rendered || !expected) { $('message').textContent = 'Redraw and describe the expected result first.'; return; }
  const {id, family, values} = rendered;
  const record = {schema: 'ose.generator-case/1', id, family, values, expected,
    expectedPieces: $('pieces').valueAsNumber || null};
  const href = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], {type: 'application/json'}));
  el('a', '', {download: id + '-case.json', href}).click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};
$('load').onchange = async () => {
  const file = $('load').files[0];
  if (!file) return;
  try {
    const record = JSON.parse(await file.text()), result = replay(record);
    select(entries.find(e => e.id === record.id), result);
    $('expected').value = record.expected;
    $('pieces').value = record.expectedPieces ?? '';
    $('message').textContent = result.problems.join(' ') || 'Automated checks passed. Review the written request against the sheets.';
  } catch (error) { $('message').textContent = 'Cannot replay this case. ' + error.message; }
  $('load').value = '';
};

const id = new URLSearchParams(location.search).get('module');
select(entries.find(e => e.id === id) || entries.find(e => e.id === 'ICHL-268'));
