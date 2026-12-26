// Mark up a drawing: click edges or pieces on one panel, keep the result as rules, and see it on every other panel.
import {bounds} from './assembly-model.js';
import {applyRules, calloutText, isLimit, ruleWords, rulesProblems, rulesWikitext, sameRule, suggest, suggestCallout, suggestSkip, SCHEMA, VIEWS, withId} from './drawing-rules.js';
import {decimalLength, edgeAt, pieceAt, rulesSheet} from './drawing-rules-sheet.js';
import {exteriorWall24, interiorWall4, withBlocks} from './drawing-samples.js';
import {shopLength} from './assembly-sheet.js';
import {wallAssemblies} from './house-walls.js';
import {sheetElement} from './part-file.js';
import {newSectionURL, saveFile, schemaFileName, uploadURL} from './wiki-file.js';

const $ = id => document.getElementById(id), make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const NS = 'http://www.w3.org/2000/svg', KEY = 'ose-drawing-rules', AXES = ['x', 'y', 'z'], plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const copy = value => JSON.parse(JSON.stringify(value));
let starter, set, panels, base, panel, pages = [], result, mode = 'dimension', first = null, history = [];
const length = () => $('units').value === 'decimal' ? decimalLength : shopLength;
const say = (text, bad = false) => { $('status').textContent = text; $('status').classList.toggle('bad', bad); };

function remember() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { say('This browser is not keeping your rules. Use Save rules before you close the page.', true); } }
function change(next, text) { history.push(copy(set)); if (history.length > 50) history.shift(); set = next; remember(); draw(); say(text); }

// ---- the sheet ------------------------------------------------------------
function draw() {
  const sheet = rulesSheet(panel, set, {length: length()});
  pages = sheet.pages; result = sheet.result;
  $('sheets').replaceChildren(...pages.map((p, n) => {
    const svg = sheetElement(p.svg, document), over = document.createElementNS(NS, 'g');
    svg.removeAttribute('width'); svg.removeAttribute('height'); svg.dataset.page = n; over.setAttribute('class', 'overlay'); svg.append(over);
    svg.addEventListener('pointermove', e => hover(svg, e)); svg.addEventListener('pointerleave', () => paint(svg)); svg.addEventListener('click', e => press(svg, e));
    return svg;
  }));
  first = null; $('choices').replaceChildren(); $('undo').disabled = !history.length; prompt(); listRules(); listForm(); others(); forWiki();
}
const where = (svg, e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
const pageOf = svg => pages[+svg.dataset.page];
function edgeLine(page, hit, kind) {
  const p = page.places.find(v => v.view === hit.view), eye = VIEWS[hit.view], X = h => p.dx + (p.flip ? p.h1 - h : h - p.h0) * p.k, Y = v => p.dy + (p.v1 - v) * p.k, e = document.createElementNS(NS, 'line');
  const flat = AXES.indexOf(hit.axis) === eye.h, a = flat ? [X(hit.at), Y(hit.across[0])] : [X(hit.across[0]), Y(hit.at)], b = flat ? [X(hit.at), Y(hit.across[1])] : [X(hit.across[1]), Y(hit.at)];
  for (const [k, v] of Object.entries({x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: kind})) e.setAttribute(k, v);
  return e;
}
function pieceBox(page, hit) {
  const p = page.places.find(v => v.view === hit.view), eye = VIEWS[hit.view], b = bounds(panel.members.find(m => m.id === hit.part)), X = h => p.dx + (p.flip ? p.h1 - h : h - p.h0) * p.k, xs = [X(b.min[eye.h]), X(b.max[eye.h])].sort((m, n) => m - n), e = document.createElementNS(NS, 'rect');
  for (const [k, v] of Object.entries({x: xs[0], y: p.dy + (p.v1 - b.max[eye.v]) * p.k, width: xs[1] - xs[0], height: (b.max[eye.v] - b.min[eye.v]) * p.k, class: 'piece'})) e.setAttribute(k, v);
  return e;
}
function paint(svg, hit) {
  const over = svg.querySelector('.overlay'), marks = [];
  if (first && first.page === +svg.dataset.page) marks.push(edgeLine(pageOf(svg), first.hit, 'picked'));
  if (hit) marks.push(mode === 'label' ? pieceBox(pageOf(svg), hit) : edgeLine(pageOf(svg), hit, 'hot'));
  over.replaceChildren(...marks);
}
function find(svg, e) {
  const reach = e.pointerType === 'touch' ? 16 : 9, [x, y] = where(svg, e), page = pageOf(svg);
  if (mode === 'label') return pieceAt(panel, page.places, x, y);
  const hit = edgeAt(panel, first && first.page === +svg.dataset.page ? page.places.filter(p => p.view === first.hit.view) : page.places, x, y, reach);
  return hit;
}
const hover = (svg, e) => { if (e.pointerType !== 'touch') paint(svg, find(svg, e)); };
function press(svg, e) {
  const mark = e.target.closest('[data-rule]'), hit = find(svg, e);
  if (!hit) { if (mark) light(mark.dataset.rule.split(' ')); return; }
  if (mode === 'label') return offer([...suggestCallout(panel, hit.view, hit.part), suggestSkip(panel, hit.view, hit.part)]);
  if (!first || first.page !== +svg.dataset.page || first.hit.view !== hit.view) { first = {hit, page: +svg.dataset.page}; $('choices').replaceChildren(); paint(svg); return prompt(); }
  const from = first.hit, made = suggest(panel, hit.view, from, hit);
  if (!made.length) { say(from.axis !== hit.axis ? 'Those two edges run different ways. Pick two upright edges or two level edges.' : 'Those two edges line up, so there is nothing to measure. Pick another edge.', true); return; }
  svg.querySelector('.overlay').append(edgeLine(pageOf(svg), hit, 'picked')); first = null; offer(made);
}
function prompt() {
  const name = first && panel.members.find(m => m.id === first.hit.part).name.toLowerCase();
  $('prompt').textContent = mode === 'label' ? 'Click a piece on the drawing. The label goes on every piece of that kind.' : first ? `Picked an edge of a ${name}. Now click the edge to measure to.` : 'Click two edges on the drawing. The dimension is kept as a rule about those pieces, so it follows them onto other panels.';
}

// ---- choosing what a click meant ---------------------------------------------
const reachOf = rule => { let here = 0, elsewhere = 0; const one = {...set, rules: [rule]}; for (const p of [panel, ...panels.filter(q => q.id !== panel.id)]) { const r = applyRules(one, p), n = r.dims.length + r.callouts.length; if (p === panel) here = n; else if (n) elsewhere++; } return {here, elsewhere}; };
function add(rule) {
  if (set.rules.some(r => r.view === rule.view && sameRule(r, rule))) return say('That rule is already on the drawing.', true);
  const made = withId(rule, set); change({...set, rules: [...set.rules, made]}, `Added: ${ruleWords(made, panel)}.`); light([made.id]);
  const why = result.absent.find(a => a.rule === made.id)?.why;
  if (/already|another rule/.test(why ?? '')) say(`Added, but it draws nothing here: ${why}. Remove the other rule to use this one.`);
}
function offer(rules) {
  say('');
  $('prompt').textContent = 'What should the rule say?';
  $('choices').replaceChildren(...rules.map(rule => {
    if (isLimit(rule)) {
      const before = result.callouts.length + result.dims.length, after = applyRules({...set, rules: [...set.rules, withId(rule, set)]}, panel);
      return make('button', {type: 'button', onclick: () => add(rule)}, ruleWords(rule, panel), make('small', {textContent: `From this view. Takes ${plural(before - after.callouts.length - after.dims.length, 'label')} off this panel.`}));
    }
    const r = withId(rule, set), {here, elsewhere} = reachOf(r), made = applyRules({...set, rules: [r]}, panel);
    const shown = rule.kind === 'callout' ? made.callouts.map(c => calloutText(c, length())) : [...new Set(made.dims.map(d => length()(d.b - d.a)))];
    return make('button', {type: 'button', onclick: () => add(rule)}, rule.kind === 'callout' ? shown[0] : ruleWords(rule, panel), make('small', {textContent: `${rule.kind === 'callout' ? plural(here, 'label') : shown.slice(0, 4).join(', ')} here. Also fits ${plural(elsewhere, 'other panel')}.`}));
  }), make('button', {type: 'button', textContent: 'Cancel', onclick: () => { first = null; $('choices').replaceChildren(); prompt(); for (const svg of $('sheets').children) paint(svg); }}));
}

// The same rules without a pointer.
function listForm() {
  const kinds = [...new Map(panel.members.map(m => [m.role, m.name])).entries()], pick = (name, options) => make('select', {name}, ...options.map(([value, textContent]) => make('option', {value, textContent})));
  const what = pick('what', [['z', 'Height of each one'], ['x', 'Width of each one'], ['up', 'Height up to each one'], ['in', 'Distance from the left end to each one'], ['gaps', 'Clear space between them'], ['label', 'Label them'], ['no-callout', 'Do not label them'], ['no-dimension', 'Do not dimension them'], ['once-callout', 'Label every piece in one place only'], ['once-dimension', 'Give every size in one view only']]), view = pick('view', [['front', 'From the front'], ['rear', 'From the back']]), role = pick('role', kinds);
  $('list-form').replaceChildren(make('label', {}, 'Pieces', role), make('label', {}, 'Show', what), make('label', {}, 'View', view), make('button', {type: 'submit', textContent: 'Add to the drawing'}));
  $('list-form').onsubmit = e => {
    e.preventDefault(); const of = {roles: [role.value]}, v = view.value, dim = {view: v, axis: ['x', 'in', 'gaps'].includes(what.value) ? 'x' : 'z', side: ['x', 'in', 'gaps'].includes(what.value) ? 'below' : 'left'};
    const [limit, kind] = what.value.split('-');
    if (limit === 'no') return add({kind: 'skip', what: kind, view: v, of});
    if (limit === 'once') return add({kind: 'once', what: kind});
    if (what.value === 'label') return add(suggestCallout(panel, v, panel.members.find(m => m.role === role.value).id)[0]);
    if (what.value === 'gaps') return add({...dim, kind: 'gaps', of});
    if (what.value === 'up' || what.value === 'in') return add({...dim, kind: 'distance', from: {group: 'frame', edge: 'min'}, to: {...of, edge: 'min'}});
    add({...dim, kind: 'size', of});
  };
}

// ---- the rule list ---------------------------------------------------------------
function light(ids) {
  for (const li of $('rules').children) { const on = ids.includes(li.dataset.id); li.classList.toggle('lit', on); if (on) $('rules').scrollTop = li.offsetTop - $('rules').offsetTop - 60; }
  for (const g of $('sheets').querySelectorAll('[data-rule]')) g.classList.toggle('lit', g.dataset.rule.split(' ').some(id => ids.includes(id)));
}
function listRules() {
  $('rules-heading').textContent = plural(set.rules.length, 'rule');
  $('rules').replaceChildren(...set.rules.map(rule => {
    if (isLimit(rule)) {
      const n = result.held[rule.id] ?? 0, says = ruleWords(rule, panel), li = make('li', {className: n ? '' : 'none'}, make('span', {}, says, make('br'), make('small', {textContent: `${rule.view ? {front: 'From the front', side: 'Side', rear: 'From the back'}[rule.view] : 'Every view'}. ${n ? `Took off ${n} here` : 'Nothing to take off here'}.`})),
        make('button', {type: 'button', textContent: 'Remove', ariaLabel: `Remove: ${says}`, onclick: () => change({...set, rules: set.rules.filter(r => r.id !== rule.id)}, `Removed: ${says}.`)}));
      li.dataset.id = rule.id; return li;
    }
    const n = result.dims.filter(d => d.rules.includes(rule.id)).length + result.callouts.filter(c => c.rule === rule.id).length, why = result.absent.find(a => a.rule === rule.id)?.why, says = ruleWords(rule, panel);
    const li = make('li', {className: n ? '' : 'none'}, make('span', {}, says, make('br'), make('small', {textContent: `${{front: 'From the front', side: 'Side', rear: 'From the back'}[rule.view]}. ${n ? `${n} on this panel` : `Not on this panel: ${why}`}.`})),
      make('button', {type: 'button', textContent: 'Remove', ariaLabel: `Remove: ${says}`, onclick: () => change({...set, rules: set.rules.filter(r => r.id !== rule.id)}, `Removed: ${says}.`)}));
    li.dataset.id = rule.id; li.onmouseenter = () => light([rule.id]);
    if (rule.kind === 'callout') li.append(make('input', {value: rule.text, maxLength: 300, ariaLabel: `Words for: ${says}`, title: 'Fill-ins: {count} {name} {stock} {length} {lengths} {width} {thickness} {up} {side}. A | starts a new piece of text.', onchange: e => {
      const next = {...set, rules: set.rules.map(r => r.id === rule.id ? {...r, text: e.target.value} : r)}, problems = rulesProblems(next);
      if (problems.length) { say(problems[0], true); e.target.value = rule.text; } else change(next, 'Label changed on every panel.');
    }}));
    return li;
  }));
}

// ---- the wiki ---------------------------------------------------------------------
const wikiName = () => schemaFileName(`${set.name} fab drawing`, $('wiki-by').value);
function forWiki() {
  const by = $('wiki-by').value.trim(), name = wikiName();
  for (const id of ['wiki-save', 'wiki-copy']) $(id).disabled = !by;
  $('wiki-name').textContent = by ? name : 'Type your name first.'; $('wiki-upload').href = uploadURL(name); $('wiki-page').href = newSectionURL('Fabrication Drawing Rules');
  $('wiki-text').value = by ? rulesWikitext(set, by, name, panel) : '';
}

// ---- other panels ------------------------------------------------------------------
let drawing = 0;
function others() {
  const run = ++drawing, mix = ['Interiorwall4', 'Exteriorwall24', 'Wall W2', 'Wall W5', 'Wall P8', 'Wall W1', 'Wall P4'].filter(id => id !== base.id).slice(0, 6);
  setTimeout(() => {
    if (run !== drawing) return;
    $('others').replaceChildren(...mix.map(id => {
      const p = panels.find(q => q.id === id), sheet = rulesSheet(p, set, {length: length()}), missing = sheet.result.unlabeled;
      return make('button', {type: 'button', onclick: () => { choose(id); scrollTo({top: 0}); }}, sheetElement(sheet.pages[0].svg, document), make('span', {textContent: `${p.id}: ${plural(sheet.result.dims.length, 'dimension')}, ${plural(sheet.result.callouts.length, 'label')}.${missing.length ? ` No label yet: ${missing.join(', ').toLowerCase()}.` : ''}`}));
    }));
  }, 30);
}

function choose(id) {
  base = panels.find(p => p.id === id) ?? panels[0]; panel = base;
  $('panel-picker').value = base.id; $('blocks-reset').hidden = true; draw(); say('');
}

// ---- start -----------------------------------------------------------------------------
async function load(path) { const answer = await fetch(path); if (!answer.ok) throw new Error(`${path}: ${answer.status}`); return answer.json(); }
try {
  const [house, rules] = await Promise.all([load('data/plans/walls.json'), load('data/annotations/wall-panel.json')]), walls = wallAssemblies(house).filter(a => a.id.startsWith('Wall'));
  starter = rules; panels = [interiorWall4(), exteriorWall24(walls.find(a => a.id === 'Wall W16')), ...walls];
  let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* start from the starter rules */ }
  set = kept && !rulesProblems(kept).length ? kept : copy(starter);
  const groups = [['Marcin’s examples', panels.slice(0, 2)], ['Outside walls', walls.filter(a => a.id.startsWith('Wall W'))], ['Inside walls', walls.filter(a => a.id.startsWith('Wall P'))]];
  $('panel-picker').append(...groups.map(([label, list]) => make('optgroup', {label}, ...list.map(p => make('option', {value: p.id, textContent: `${p.id}: ${p.name}`})))));
  choose(new URLSearchParams(location.search).get('panel') ?? 'Interiorwall4');
  $('panel-picker').onchange = e => choose(e.target.value);
  $('units').onchange = draw;
  const setMode = next => { mode = next; for (const m of ['dimension', 'label']) $(`mode-${m}`).setAttribute('aria-pressed', String(m === mode)); first = null; $('choices').replaceChildren(); prompt(); for (const svg of $('sheets').children) paint(svg); };
  $('mode-dimension').onclick = () => setMode('dimension'); $('mode-label').onclick = () => setMode('label');
  $('undo').onclick = () => { set = history.pop(); remember(); draw(); say('Undone.'); };
  $('blocks').onsubmit = e => {
    e.preventDefault(); const height = +$('block-height').value, next = withBlocks(panel, height, $('block-face').value);
    if (!next) return say(`Blocks do not fit at ${length()(height)} on that face. Another piece is there, or there are no studs to hold them.`, true);
    panel = next; draw(); $('blocks-reset').hidden = false; say(`Blocks added at ${length()(height)}. The rules measured and labeled them.`);
  };
  $('blocks-reset').onclick = () => choose(base.id);
  $('starter').onclick = () => change(copy(starter), 'Back to the starter rules. Undo brings yours back.');
  $('clear').onclick = () => change({schema: SCHEMA, name: set.name, rules: []}, 'All rules removed. Undo brings them back.');
  $('save').onclick = () => { const a = make('a', {href: URL.createObjectURL(new Blob([`${JSON.stringify(set, null, 2)}\n`], {type: 'application/json'})), download: 'drawing-rules.json'}); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); say('Saved drawing-rules.json.'); };
  $('open').onclick = () => $('file').click();
  $('file').onchange = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try { if (file.size > 1e6) throw new Error('The file is too large to be drawing rules.'); const next = JSON.parse(await file.text()), problems = rulesProblems(next); if (problems.length) throw new Error(problems[0]); change(next, `Opened ${file.name}.`); }
    catch (error) { say(error instanceof SyntaxError ? 'That file is not JSON. Your rules have not changed.' : `${error.message} Your rules have not changed.`, true); }
  };
  $('wiki-by').oninput = forWiki;
  $('wiki-save').onclick = () => { saveFile(wikiName(), set); say(`Saved ${wikiName()}.`); };
  $('wiki-copy').onclick = async () => { try { await navigator.clipboard.writeText($('wiki-text').value); say('Wiki text copied.'); } catch { $('wiki-text').focus(); $('wiki-text').select(); say('This browser would not copy it. The text is selected, so copy it yourself.', true); } };
  $('print').onclick = () => print();
} catch (error) { console.error(error); say('The drawing could not be loaded. Reload the page to try again.', true); }
