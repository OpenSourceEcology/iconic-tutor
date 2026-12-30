// Pick a part or a house module, talk it through with any chatbot, and check the draft it writes.
import {boxPart, collect, evidenceFor, hasWork, inches, promptFor, readDraft, schemaFile, schemaOf, schemaWork, talkURL, wikitext} from './kickoff-core.js';
import {accepted} from './contribution-record.js';
import {buildFrames, lessonMedia, loadCatalog, sources, taskFor} from './lesson-media.js';
import {validatePart} from './part-model.js';
import {safeLink} from './part-file.js';
import {saveFile, schemaFileName, uploadURL} from './wiki-file.js';

const $ = id => document.getElementById(id), make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const say = (text, bad = false) => { $('status').textContent = text; $('status').classList.toggle('bad', bad); clearTimeout(say.timer); if (text && !bad) say.timer = setTimeout(() => say(''), 5000); };
const get = async name => { const r = await fetch(`data/kickoff/${name}.json`); if (!r.ok) throw Error(name); return r.json(); };
let item, measured = {}, drafts = {}, chosen = '', part = null, turn = 0;

const key = () => 'ose.kickoff.' + item.id;
const remember = () => { try { localStorage.setItem(key(), JSON.stringify({measured, drafts, chosen})); } catch { /* the page still works without it */ } };
const recall = () => { try { return JSON.parse(localStorage.getItem(key())) || {}; } catch { return {}; } };

// Letters match the size list. The picture is not to scale.
const BOX = `<svg viewBox="0 0 520 330" role="img" aria-label="Front and side of the box with lettered sizes"><g fill="#ece1c8" stroke="#27382d" stroke-width="2">
<path d="M70 45h110v240H70z"/><path d="M78 73h94v184H78z" fill="#fff"/><path d="M107 73h36v30h-36zM107 227h36v30h-36z"/><circle cx="125" cy="88" r="6" fill="#fff"/><circle cx="125" cy="242" r="6" fill="#fff"/>
<path d="M330 45h9v20h131v200H339v20h-9z"/></g><path d="M339 73h123v184H339M339 103h123M339 227h123" fill="none" stroke="#27382d" stroke-dasharray="6 4"/>
<g fill="none" stroke="#0f7a4e" stroke-width="1.5"><path d="M70 308h110M70 302v12M180 302v12M40 45v240M34 45h12M34 285h12M205 88v154M199 88h12M199 242h12M178 88h21M178 242h21M330 308h140M330 302v12M470 302v12M495 65v200M489 65h12M489 265h12M78 165h-34M107 118h36M107 112v12M143 112v12M152 73v30M147 73h10M147 103h10M326 36l8 14M131 92l22 38"/></g>
<g fill="#0f7a4e" font-family="sans-serif" font-size="17" font-weight="700" text-anchor="middle"><text x="125" y="327">A</text><text x="509" y="171">B</text><text x="400" y="327">C</text><text x="55" y="160">D</text><text x="27" y="171">E</text><text x="322" y="33">F</text><text x="217" y="171">G</text><text x="160" y="145">H</text><text x="117" y="134">J</text><text x="164" y="94">K</text></g>
<g fill="#27382d" font-family="sans-serif" font-size="14" text-anchor="middle"><text x="125" y="25">Front</text><text x="400" y="25">Side</text></g></svg>`;

function check() {
  const bad = [];
  for (const input of $('sizes').querySelectorAll('input')) {
    const wrong = input.value.trim() !== '' && inches(input.value) === null;
    input.setAttribute('aria-invalid', wrong); if (wrong) bad.push(input);
  }
  if (chosen) writePrompt();
  part = null;
  let text = bad.length ? 'Type sizes in inches, like 3 5/8 or 3.625.' : '';
  if (item.label_volume && !bad.length) {
    const box = boxPart(item, measured), left = box.missing.length;
    if (left) text = left === item.measure.length ? '' : `${left} size${left === 1 ? '' : 's'} left to measure before the part can be drawn.`;
    else {
      const wrong = validatePart(box.part);
      if (wrong.length) text = 'These sizes do not make a box. ' + wrong[0].message;
      else {
        part = box.part;
        const off = Math.abs(box.volume / item.label_volume - 1);
        text = `These sizes hold ${box.volume.toFixed(1)} cubic inches. The label says ${item.label_volume}. ` + (off > .1 ? 'Measure the inside again, starting with depth and wall thickness.' : 'That is close enough to trust the measurements.');
      }
    }
  }
  $('check').textContent = text;
  $('save-part').hidden = $('bench').hidden = !part;
}

const read = id => readDraft(drafts[id], schemas, id), finished = () => collect(Object.keys(drafts).filter(id => drafts[id].trim()).map(read));
const titleOf = id => id === 'all' ? 'The whole module' : schemas.find(s => s.id === id).title, some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const addedTo = (rows, id) => rows.filter(r => id === 'all' || schemaOf(schemas, r.field).id === id);

function writePrompt() { $('prompt').value = promptFor(item, schemas, chosen, {measured, added: addedTo(finished().rows, chosen)}); }

// The page remembers what each chat brought back, so every chat can start small.
function listSchemas() {
  const {rows} = finished();
  $('schemas').replaceChildren(...[...schemas.map(s => s.id).filter(id => hasWork(item, schemas, id)), 'all'].map(id => {
    const {known, open} = schemaWork(item, schemas, id), mine = addedTo(rows, id).length;
    const b = make('button', {type: 'button', onclick: () => { choose(id); $('schemas').querySelector(`[data-id="${id}"]`).focus(); }}, make('strong', {textContent: titleOf(id)}), id === 'all' ? 'One long chat for everything. The short ones go better.' : `OSE has ${some(known.length, 'fact')}. ${some(open.length, 'question')}.`, ...(mine && id !== 'all' ? [make('b', {textContent: `${mine} added`})] : []));
    b.dataset.id = id; b.setAttribute('aria-pressed', id === chosen); return b;
  }));
}
function choose(id) {
  $('assets').hidden = !item.id.startsWith('ICHL-') || id === 'module';
  chosen = id; $('draft').value = drafts[id] ?? '';
  $('chat-name').textContent = $('draft-name').textContent = titleOf(id);
  $('asks').replaceChildren(...schemaWork(item, schemas, id).open.slice(0, 5).map(q => make('li', {textContent: q.text})));
  remember(); review();
}

function review() {
  const text = $('draft').value;
  $('problems').replaceChildren(); writePrompt(); listSchemas();
  if (text.trim()) {
    const draft = read(chosen);
    $('problems').append(...draft.problems.map(t => make('li', {className: 'bad', textContent: t})), ...draft.warnings.map(t => make('li', {textContent: t})),
      ...(draft.problems.length ? [] : [make('li', {className: 'good', textContent: `${some(draft.rows.length, 'line')} added to the schema file. Pick another schema in step 3, or go on to step 5.`})]));
  }
  const all = finished(); $('ready').hidden = !all.rows.length; $('not-ready').hidden = !!all.rows.length;
  if (!all.rows.length) return;
  const name = schemaFileName(item.name, all.by);
  $('file-name').textContent = name; $('upload').href = uploadURL(name);
  $('wiki').value = wikitext(item, schemas, all, name); $('talk').href = talkURL(item);
}

function show(next, selected) {
  item = next;
  const kept = recall();
  measured = kept.measured && typeof kept.measured === 'object' ? kept.measured : {};
  $('name').textContent = item.name; $('about').textContent = item.about || ''; $('job').textContent = item.job || '';
  const links = evidenceFor(item), scope = links.length && item.known.find(k => k.field === 'boundary');
  $('context').hidden = !links.length;
  const query = new URLSearchParams({about:item.id});
  if (item.frame) query.set('frame',item.frame);
  if (item.album) query.set('album',item.album);
  $('record-link').href='contribution.html?'+query;
  const prior=accepted(item.id);
  const box=$('prior-review');
  box.hidden=!prior;
  if (prior) {
    const {record,review}=prior;
    box.replaceChildren(
      make('h3',{textContent:'Reviewed in this browser · '+record.area}),
      make('p',{textContent:record.after}),
      make('p',{textContent:'Next question · '+record.next}),
      make('small',{textContent:record.author+' · Reviewed by '+review.by+' · '+record.verdict+' · '}),
      make('a',{href:safeLink(record.source)||$('record-link').href,textContent:record.reference,target:'_blank',rel:'noopener noreferrer'}),
      make('p',{},make('a',{href:$('record-link').href+'&revision='+record.id,textContent:'Read the report and continue'})));
  }
  $('scope').textContent = scope?.text ?? '';
  $('water-example').hidden = item.id !== 'ICHL-011';
  $('evidence-tool').href = 'evidence.html?about=' + encodeURIComponent(item.id);
  $('browse-media').href = $('evidence-tool').getAttribute('href') + (item.album ? '&album=' + item.album : '') + '#media';
  $('evidence-links').replaceChildren(...links.flatMap(({url, title}, i) => [
    ...(i ? [' · '] : []), make('a', {href: safeLink(url), target: '_blank', rel: 'noopener noreferrer', textContent: title}),
  ]));
  lessonMedia($('lesson-media'), item.id, {chosen: selected, onChoose: choice => pick(item.id, choice)});
  const facts = item.known.filter(k => k !== scope);
  $('known').replaceChildren(...facts.slice(0, 8).map(k => {
    const link = safeLink(k.source.url);
    return make('li', {textContent: k.text}, make('small', {}, link ? make('a', {href: link, target: '_blank', rel: 'noopener noreferrer', textContent: k.source.title}) : k.source.title));
  }));
  if (!facts.length) $('known').append(make('li', {textContent: 'No other sourced facts yet. Check the build records first.'}));
  const more = item.open.length - 6, moreKnown = facts.length - 8;
  if (moreKnown > 0) $('known').append(make('li', {textContent: `${some(moreKnown, 'more fact')} in the prompts below.`}));
  $('open').replaceChildren(...item.open.slice(0, 6).map(q => make('li', {textContent: q.text})), ...(more > 0 ? [make('li', {textContent: `${more} more questions after these.`})] : []));
  $('download').replaceChildren(...(item.download ? [make('a', {href: item.download.url, download: '', textContent: item.download.label}), '. ' + item.download.note] : []));
  $('measure').hidden = !item.measure;
  $('picture').innerHTML = item.label_volume ? BOX : '';
  $('sizes').replaceChildren(...(item.measure || []).map(m => make('label', {}, make('b', {textContent: m.letter || ''}), make('span', {textContent: m.label}), make('small', {textContent: m.how}),
    make('input', {type: 'text', value: String(measured[m.id] ?? ''), oninput: e => { measured[m.id] = e.target.value.slice(0, 20); remember(); check(); }}))));
  const ids = [...schemas.map(x => x.id), 'all'], old = typeof kept.draft === 'string' ? {all: kept.draft} : {};
  drafts = Object.fromEntries(Object.entries(kept.drafts && typeof kept.drafts === 'object' ? kept.drafts : old).filter(([id, t]) => ids.includes(id) && typeof t === 'string'));
  // Start with the schema that holds the most important open question.
  const first = item.measure || item.id === 'ICHL-011' ? 'geometry' : schemaOf(schemas, (item.open.find(q => schemaOf(schemas, q.field).id !== 'module') ?? {field: 'parts'}).field).id;
  const start = ids.includes(kept.chosen) && (kept.chosen === 'all' || hasWork(item, schemas, kept.chosen)) ? kept.chosen : first;
  chosen = '';
  for (const b of $('parts').children) b.setAttribute('aria-pressed', b.dataset.id === item.id);
  $('chosen').hidden = false;
  history.replaceState(null, '', '?about=' + item.id + (item.album ? '&album=' + item.album : item.frame ? '&frame=' + encodeURIComponent(item.frame) : ''));
  check(); choose(start); say('');
}

async function pick(id, choice) {
  const mine = ++turn;
  try {
    const next = parts.find(p => p.id === id) || await get(id);
    const params = new URLSearchParams(location.search);
    const explicit = choice !== undefined;
    const fromLink = !explicit && (!params.has('about') || params.get('about') === id);
    const fromAlbum = fromLink && params.has('album');
    const fromFrame = fromLink && params.has('frame');
    if (id.startsWith('ICHL-')) {
      if (fromAlbum) {
        const data = await loadCatalog();
        choice = data && sources(data).find(a => a.id === params.get('album'));
      }
      else if (fromFrame) choice = (await buildFrames(id)).find(row => row.src === params.get('frame'));
      if (choice) {
        const url = choice.source || choice.url;
        if (choice.src) next.frame = choice.src;
        else next.album = choice.id;
        next.job = [next.job, 'Check whether the selected source applies to this module.', taskFor(choice, id)].filter(Boolean).join(' ');
        next.evidence = [{title: choice.title, url}, ...(next.evidence ?? []).filter(s => s.url !== url)];
      }
    }
    if (mine === turn) {
      $('gallery-choice').hidden = true;
      show(next, choice);
      if ((fromAlbum || fromFrame) && !choice) say('The selected source is unavailable. The module is open with its usual sources.', true);
      else if (explicit) say(choice ? 'Source and task added to the prompt in step 3.' : 'The prompt now uses the usual module sources.');
      return true;
    }
  }
  catch { if (mine === turn) say('That one could not be loaded. Check your connection and try again.', true); }
  return false;
}
async function copy(box, what) {
  try { await navigator.clipboard.writeText(box.value); say(what + ' copied.'); }
  catch { const d = box.closest('details'); if (d) d.open = true; box.focus(); box.select(); say('This browser would not copy it. The text is selected, so copy it yourself.', true); }
}

// Resolve only source IDs from the shared catalog. A URL cannot supply a task or a source.
const params = new URLSearchParams(location.search);
const asked = params.get('about');
const catalog = params.has('album') ? await loadCatalog() : null;
const album = catalog && sources(catalog).find(a => a.id === params.get('album'));
const [{parts}, modules, schemas] = await Promise.all([get('parts'), get('modules'), get('schemas')]).catch(e => { say('The list could not be loaded. Reload the page.', true); throw e; });
$('parts').append(...parts.map(p => { const b = make('button', {type: 'button', onclick: async () => { if (await pick(p.id)) $('see-h').scrollIntoView(); }}, make('strong', {textContent: p.name}), p.job); b.dataset.id = p.id; b.setAttribute('aria-pressed', 'false'); return b; }));
$('modules').append(...modules.map(m => make('option', {value: `${m.name} (${m.id})`})));
$('find').onsubmit = async e => {
  e.preventDefault();
  const words = $('module').value.trim().toLowerCase();
  const found = words && (modules.find(m => words === m.name.toLowerCase() || words.includes(m.id.toLowerCase())) || modules.find(m => m.name.toLowerCase().includes(words)));
  if (!found) return say('No module has that name. Pick one from the list.', true);
  if (await pick(found.id)) $('see-h').scrollIntoView();
};
$('measure').onsubmit = e => e.preventDefault();
$('draft').oninput = () => { drafts[chosen] = $('draft').value; remember(); review(); };
$('copy-prompt').onclick = () => copy($('prompt'), 'Prompt');
$('copy-wiki').onclick = () => copy($('wiki'), 'Wiki text');
$('save-schemas').onclick = () => { const all = finished(), name = schemaFileName(item.name, all.by); saveFile(name, schemaFile(item, schemas, all)); say(`Saved ${name}.`); };
$('save-part').onclick = () => {
  saveFile(part.id + '.json', part); say('Part file saved. Open it in Make a part to draw it and send it to FreeCAD.');
};
$('bench').onclick = event => {
  if (!part) return;
  let saved = null; try { saved = JSON.parse(localStorage.getItem('iconic.bench'))?.part; } catch { /* nothing saved */ }
  if (saved && JSON.stringify(saved) === JSON.stringify(part)) return; // same part: keep its drawing
  if (saved && !confirm(`Make a part already has “${saved.name || 'another part'}” in it. Replace it? To keep it, choose Cancel, then open Make a part and save it first.`)) { event.preventDefault(); return; }
  try { localStorage.setItem('iconic.bench', JSON.stringify({part, step: 'shape', done: {describe: true}, starter: ''})); }
  catch { /* bench.html can still open the saved part file */ }
};
if (!asked && album) {
  $('gallery-choice').textContent = 'Find a house module below to review “' + album.title + '” as a possible source.';
  $('gallery-choice').hidden = false;
}
if (parts.some(p => p.id === asked) || modules.some(m => m.id === asked)) await pick(asked);
document.documentElement.dataset.ready = 'true';
