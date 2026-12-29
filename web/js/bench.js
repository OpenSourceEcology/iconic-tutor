// The Academy bench: describe a part, check its shape, draw it, use it in a wall, print the house set.
import {inspectModel} from './reverse.js';
import {recordSkill,logAttempt} from './skills.js';
import {validatePart, resolvePart, stations, sizes, extent, partMesh, freecadMacro} from './part-model.js';
import {VIEWS, viewGeometry, newDrawing, checkDrawing, rebuildFromDrawing, compareParts, sheetSVG} from './part-drawing.js';
import {describePart, answerQuestion, finishPart} from './part-describe.js';
import {safeLink, cleanDrawing, sheetElement} from './part-file.js';
import {createPartView} from './bench-view.js';
import {isoSVG, wallSVG, houseSVG} from './bench-art.js';

const $ = id => document.getElementById(id), KEY = 'iconic.bench';
const STEPS = [['describe', 'Describe'], ['shape', 'Check the shape'], ['draw', 'Draw it'], ['wall', 'Use it in a wall'], ['house', 'Print the house set']];
const STARTERS = [['side-stud', 'Left side stud'], ['angled-brace', 'Angled brace'], ['motor-plate', 'Motor mounting plate']];
const SVG = 'http://www.w3.org/2000/svg';
const state = {part: null, drawing: null, draft: null, said: '', done: {}, step: 'describe', view: 'front', from: null, verdict: null, starter: ''};
let viewer = null, listening = null;

// ---- small helpers ----
function el(tag, props = {}, ...children) {
  const {on = {}, attrs = {}, ...rest} = props, node = Object.assign(document.createElement(tag), rest);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  for (const [name, fn] of Object.entries(on)) node.addEventListener(name, fn);
  node.append(...children.filter(child => child != null && child !== false));
  return node;
}
function mark(tag, attrs, parent, words) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (words != null) node.textContent = words;
  parent?.append(node);
  return node;
}
const button = (words, fn, main = false) => el('button', {type: 'button', textContent: words, className: main ? 'main' : '', on: {click: fn}});
function say(words = '', bad = false) { $('status').textContent = words; $('status').classList.toggle('bad', bad); }
export function show(value, units) {
  if (units === 'mm') return `${Math.round(value * 100) / 100} mm`;
  const whole = Math.floor(value + 1e-9), rest = Math.round((value - whole) * 16);
  if (Math.abs(value - whole - rest / 16) > 1e-4) return `${Math.round(value * 1000) / 1000}″`;
  if (!rest) return `${whole}″`;
  if (rest === 16) return `${whole + 1}″`;
  let top = rest, under = 16;
  while (top % 2 === 0) { top /= 2; under /= 2; }
  return `${whole ? whole + ' ' : ''}${top}/${under}″`;
}
// Reads 91.5, 91 1/2, 1/2 or 5 1/2".
export function read(words) {
  const found = String(words).trim().replace(/["″]|in$|mm$/g, '').trim().match(/^(?:(\d+(?:\.\d+)?|\.\d+)|(?:(\d+)[\s-]+)?(\d+)\/(\d+))$/);
  if (!found || found[4] === '0') return NaN;
  return found[1] != null ? Number(found[1]) : Number(found[2] || 0) + found[3] / found[4];
}
function download(name, words, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([words], {type}));
  el('a', {href: url, download: name}).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function save() {
  const {part, drawing, done, step, starter, draft, said} = state;
  try { localStorage.setItem(KEY, JSON.stringify({part, drawing, done, step, starter, draft, said})); } catch { say('This browser is not keeping your work. Use “Save part and drawing” before you leave.', true); }
}
function usePart(part, {drawing = null, starter = '', done = {}} = {}) {
  Object.assign(state, {part, drawing: drawing || newDrawing(part), starter, done, from: null, verdict: null, view: firstView(part)});
  lineUp();
}
// Start on the view that shows the most holes and cuts.
function firstView(part) {
  const count = {front: 0, side: 0, top: 0};
  for (const size of sizes(resolvePart(part))) count[size.view]++;
  return Object.keys(count).reduce((best, view) => count[view] > count[best] ? view : best, 'front');
}
// The drawing records which positions line up. Take that from the part whenever the part changes.
const lineUp = () => { state.drawing.lines = newDrawing(state.part).lines; };
function changed() { lineUp(); state.verdict = null; state.done.draw = false; state.done.shape = false; }
function go(step) {
  if (!state.part && step !== 'describe') { say('Describe a part first, or pick one from the list above.', true); return; }
  stopListening(); state.step = step; state.from = null; say();
  history.replaceState(null, '', `bench.html?step=${step}${state.starter ? '&part=' + state.starter : ''}`);
  save(); render();
}

// ---- 1. describe ----
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
function stopListening() { const active = listening; listening = null; if (active) { active.onend = null; active.stop(); } }
function listen(box, toggle) {
  if (listening) { stopListening(); toggle.textContent = 'Speak'; toggle.setAttribute('aria-pressed', 'false'); return; }
  const session = new Recognition();
  session.continuous = true; session.interimResults = false; session.lang = navigator.language || 'en-US';
  session.onresult = event => {
    for (let i = event.resultIndex; i < event.results.length; i++) if (event.results[i].isFinal) box.value = `${box.value.trim()} ${event.results[i][0].transcript.trim()}`.trim();
    state.said = box.value;
  };
  session.onerror = event => { if (/not-allowed/.test(event.error)) { stopListening(); toggle.textContent = 'Speak'; say('The browser blocked the microphone. Allow it for this page, or type instead.', true); } };
  session.onend = () => { if (listening === session) try { session.start(); } catch { stopListening(); } };
  listening = session; session.start(); toggle.textContent = 'Stop listening'; toggle.setAttribute('aria-pressed', 'true');
}
function take(result) {
  state.draft = result; save();
  if (!result.questions.length) {
    try {
      const part = finishPart(result.draft), problems = validatePart(part);
      if (!problems.length) { usePart(part, {done: {describe: true}}); fillPicker(); save(); }
      else state.draft = {...result, problems};
    } catch (error) { state.draft = {...result, problems: [{message: error.message}]}; }
  }
  render();
}
function describeStep(panel, canvas) {
  const box = el('textarea', {id: 'words', value: state.said, placeholder: 'A two by six stud, 91 and a half inches long, with a half inch hole through the wide face, centered, 24 inches from the bottom', on: {input: () => { state.said = box.value; }}});
  const speak = Recognition && button('Speak', () => listen(box, speak));
  const submit = () => {
    stopListening();
    if (!box.value.trim()) { say('Say or type a description first.', true); box.focus(); return; }
    say(); take(describePart(box.value));
  };
  panel.append(el('h2', {textContent: 'Describe the part'}),
    el('p', {textContent: 'Start with the biggest piece and its size. Then go through the holes and cuts: how big, which face, and how far from an edge.'}),
    el('label', {htmlFor: 'words', className: 'quiet', textContent: 'Your description'}), box,
    el('div', {className: 'row'}, button('Read my description', submit, true), speak));
  const result = state.draft;
  if (result) {
    if (result.understood.length) panel.append(el('h3', {textContent: 'What the tutor read'}), el('table', {className: 'facts'}, el('tbody', {}, ...result.understood.map(row => el('tr', {}, el('th', {scope: 'row', textContent: row.label}), el('td', {textContent: row.value}))))));
    const question = result.questions[0];
    if (question) {
      const answer = el('input', {id: 'answer', autocomplete: 'off'});
      const send = event => { event.preventDefault(); if (answer.value.trim()) take(answerQuestion(result.draft, question.id, answer.value)); };
      panel.append(el('form', {className: 'question', on: {submit: send}}, el('label', {htmlFor: 'answer', textContent: question.ask}), question.hint && el('small', {textContent: question.hint}), el('div', {className: 'row'}, answer, el('button', {className: 'main', textContent: 'Answer'})),
        result.questions.length > 1 && el('small', {textContent: `${result.questions.length - 1} more after this`})));
    } else if (result.problems) panel.append(problemList(result.problems));
    else panel.append(el('div', {className: 'verdict good'}, el('h3', {textContent: 'Every size is accounted for'}), button('Check the shape', () => go('shape'), true)));
  }
  if (state.part && (!result || (!result.questions.length && !result.problems))) solid(canvas);
  else canvas.append(el('div', {className: 'stage3d', innerHTML: ''}, el('p', {style: 'padding:1.5rem;max-width:30rem', textContent: result ? 'The solid appears here when the last question is answered.' : 'The solid appears here once the tutor has every size.'})));
}
const problemList = problems => el('div', {className: 'verdict'}, el('h3', {textContent: 'This part can’t be made yet'}), el('ul', {}, ...problems.map(problem => el('li', {textContent: problem.message}))));

// ---- 2. shape ----
function solid(canvas) {
  const tools = el('div', {className: 'tools'}), stage = el('div', {className: 'stage3d'});
  canvas.append(tools, stage);
  viewer = createPartView(stage);
  if (!viewer) { tools.remove(); stage.innerHTML = isoSVG(resolvePart(state.part), 'The part'); return; }
  for (const [name, words] of [['turn', 'Corner view'], ['front', 'Front'], ['side', 'Side'], ['top', 'Top']]) tools.append(button(words, () => viewer.look(name)));
  tools.append(el('span', {textContent: 'Drag to turn it. Scroll to zoom.'}));
  viewer.show(partMesh(resolvePart(state.part)));
}
function shapeStep(panel, canvas) {
  const part = state.part, resolved = resolvePart(part), size = extent(resolved), units = part.units;
  const facts = [['Left to right', size[0]], ['Front to back', size[1]], ['Bottom to top', size[2]], ...sizes(resolved).filter(row => row.kind !== 'angle').map(row => [row.name, row.value])];
  const problems = el('div');
  panel.append(el('h2', {textContent: 'Does it match the real part?'}), el('p', {textContent: part.use || 'Compare the solid with the part in your hand, a photo or a drawing.'}));
  const source = safeLink(part.source?.url);
  if (source) panel.append(el('p', {className: 'quiet'}, 'Source: ', el('a', {href: source, textContent: part.source.label || source})));
  if (STARTERS.some(([id]) => id === state.starter)) {
    panel.append(button('Reverse engineer this part', () => reverseExercise(panel, canvas)));
  }
  const table = el('tbody');
  const list = rows => table.replaceChildren(...rows.map(([name, value]) => el('tr', {}, el('th', {scope: 'row', textContent: name}), el('td', {textContent: show(value, units)}))),
    ...sizes(resolvePart(state.part)).filter(row => row.kind === 'angle').map(row => el('tr', {}, el('th', {scope: 'row', textContent: row.name}), el('td', {textContent: `${Math.round(row.value * 100) / 100}°`}))));
  list(facts);
  const variables = Object.entries(part.parameters || {});
  if (variables.length) {
    panel.append(el('h3', {textContent: 'Change a size'}), el('p', {className: 'quiet', textContent: 'Everything that depends on it moves too.'}));
    for (const [name, row] of variables) {
      const field = el('input', {id: 'v-' + name, value: show(row.value, 'mm').replace(' mm', ''), inputMode: 'decimal'});
      field.addEventListener('change', () => {
        const value = read(field.value), next = structuredClone(state.part);
        next.parameters[name].value = value;
        const wrong = Number.isFinite(value) ? validatePart(next) : [{message: `“${field.value}” is not a size. Type it like 91.5 or 91 1/2.`}];
        problems.replaceChildren(...(wrong.length ? [problemList(wrong)] : []));
        if (wrong.length) return;
        state.part = next; changed(); save(); renderRoute();
        const now = resolvePart(next), s = extent(now);
        list([['Left to right', s[0]], ['Front to back', s[1]], ['Bottom to top', s[2]], ...sizes(now).filter(r => r.kind !== 'angle').map(r => [r.name, r.value])]);
        viewer?.show(partMesh(now), true);
        say(state.drawing.dimensions.length ? 'Size changed. Your drawing still has the old number, so check it again.' : '');
      });
      panel.append(el('div', {className: 'row'}, el('label', {htmlFor: field.id, textContent: `${row.label || name} (${/angle/i.test(name) ? 'degrees' : units})`}), field));
    }
  }
  panel.append(problems, el('h3', {textContent: 'Every size on this part'}), el('table', {className: 'facts'}, table),
    el('div', {className: 'row'}, button('It matches. Draw it', () => { state.done.shape = true; go('draw'); }, true), button('Download for FreeCAD', () => download(`${state.part.id}.py`, freecadMacro(state.part), 'text/x-python'))),
    el('p', {className: 'quiet', textContent: 'To open it in FreeCAD, choose Macro, then Macros, and run the downloaded file.'}));
  solid(canvas);
}

function reverseExercise(panel, canvas) {
  const part = state.part, lesson = inspectModel(part,state.starter);
  if (!lesson) return;
  let attempts = 0;
  const fields = lesson.fields.map(key => el('input', {id:'rebuild-' + key, inputMode:'decimal'}));
  const reason = el('select', {id:'rebuild-reason'}, new Option('Choose an explanation',''),
    ...lesson.choices.map((text,index) => new Option(text,String(index))));
  const feedback = el('p',{attrs:{role:'status'}});
  const preview = el('figure');
  canvas.append(preview);
  panel.replaceChildren(el('h2',{textContent:'Reverse engineer the model'}),
    el('p',{textContent:'Inspect the reference and reconstruct its controlling dimensions. Your saved part stays unchanged.'}),
    el('table',{className:'facts'},el('tbody',{},...lesson.measurements.map(([name,value,unit]) => el('tr',{},
      el('th',{textContent:name}),el('td',{textContent:value + (unit || ' ' + part.units)}))))),
    ...fields.map((field,index) => {
      const key = lesson.fields[index];
      return el('div',{className:'row'},el('label',{htmlFor:field.id,textContent:part.parameters[key].label + ' (' + (key === 'angle' ? 'degrees' : part.units) + ')'}),field);
    }),
    el('label',{htmlFor:reason.id,textContent:lesson.question}),reason,feedback,
    el('div',{className:'row'},button('Compare my model', () => {
      const result = lesson.assess(fields.map(field => read(field.value)),parseInt(reason.value,10),attempts++);
      if (!result.passed) logAttempt('reverse',part.name + (result.text.startsWith('The shapes match') ? ' · parameter relationships' : ' · dimensions'));
      feedback.className = result.passed ? 'verdict good' : 'verdict';
      feedback.textContent = result.text;
      preview.replaceChildren();
      if (result.built) {
        preview.append(el('figcaption',{textContent:'Your reconstruction'}),el('div',{innerHTML:isoSVG(resolvePart(result.built))}));
      }
      if (result.passed) {
        recordSkill('reverse',{name:part.name,parameters:fields.length});
        feedback.append(' Skill earned. ',button('Download reconstruction',() => download(part.id+'-rebuilt.json',JSON.stringify(result.built,null,2))));
      }
    },true),button('Back to shape',render)),
    el('p',{className:'quiet'}, 'Cross-check the model with ',
      el('a',{href:'data/bench/'+state.starter+'.json',target:'_blank',rel:'noopener',textContent:'the original part file'}),
      ' or ', el('a',{href:'evidence.html',target:'_blank',rel:'noopener',textContent:'review your own photos'}), '.'));
  fields[0].focus();
}

// ---- 3. draw ----
const VIEW_NAMES = {front: 'Front', side: 'Side', top: 'Top'};
const cutOf = (resolved, size) => resolved.cuts.find(cut => cut.id === size.feature);
// Long parts lie on their side so small holes stay large enough to work with.
function layout(resolved, view) {
  const {h, v} = VIEWS[view], size = extent(resolved), at = {X: 0, Y: 1, Z: 2}, w = size[at[h]], t = size[at[v]], turned = t > 1.8 * w;
  const across = turned ? v : h, up = turned ? h : v, wide = turned ? t : w, tall = turned ? w : t;
  const scale = Math.min(720 / wide, 250 / tall), left = 140, base = 330;
  const place = (a, b) => turned ? [left + b * scale, base - (w - a) * scale] : [left + a * scale, base - b * scale];
  return {h, v, turned, across, up, wide, tall, scale, left, base, place, w};
}
function board(resolved, view, {interactive = false} = {}) {
  const L = layout(resolved, view), {left, base, scale, wide, tall, place} = L, geometry = viewGeometry(resolved, view), top = base - tall * scale;
  const svg = mark('svg', {class: 'board', viewBox: '0 0 1000 560', role: 'group', 'aria-label': `${VIEW_NAMES[view]} view`});
  mark('path', {d: geometry.outline.map(loop => `M${loop.map(([x, y]) => place(x, y).join(' ')).join('L')}Z`).join(''), fill: '#f1e8d3', 'fill-rule': 'evenodd'}, svg);
  for (const line of geometry.lines) {
    const [x1, y1] = place(line.x1, line.y1), [x2, y2] = place(line.x2, line.y2);
    mark('line', {x1, y1, x2, y2, stroke: line.style === 'center' ? '#0f7a4e' : '#27382d', 'stroke-width': line.style === 'visible' ? 2 : 1, 'stroke-dasharray': line.style === 'hidden' ? '6 4' : line.style === 'center' ? '14 3 3 3' : 'none', opacity: line.style === 'center' ? .5 : 1}, svg);
  }
  for (const circle of geometry.circles) { const [cx, cy] = place(circle.cx, circle.cy); mark('circle', {cx, cy, r: Math.max(circle.r * scale, 1.5), fill: circle.style === 'hidden' ? 'none' : '#fff', stroke: '#27382d', 'stroke-width': 1.6, 'stroke-dasharray': circle.style === 'hidden' ? '5 3' : 'none'}, svg); }
  if (interactive) {
    const rows = drawDimensions(svg, resolved, view, L); drawHandles(svg, resolved, view, L);
    // Keep the part centered, with room for a few dimensions before anything has to move.
    const up = Math.max(rows.across, 3) * 27 + 34, side = Math.max(rows.up, 2) * 58 + 44, box = {x: left - 104, y: top - up, w: wide * scale + 104 + side, h: tall * scale + up + 142};
    svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);
  }
  return svg;
}
const spot = (L, axis, value) => axis === L.across ? L.left + value * L.scale : L.turned ? L.base - (L.w - value) * L.scale : L.base - value * L.scale;
function drawDimensions(svg, resolved, view, L) {
  const where = stations(resolved), units = state.part.units, top = L.base - L.tall * L.scale, right = L.left + L.wide * L.scale;
  const rows = {across: [], up: []};
  const linear = state.drawing.dimensions.filter(d => d.view === view && d.kind === 'linear').map(d => {
    const find = id => where[d.axis].find(s => s.id === id), a = find(d.from), b = find(d.to);
    return a && b && {d, a: spot(L, d.axis, a.value), b: spot(L, d.axis, b.value), across: d.axis === L.across};
  }).filter(Boolean).sort((p, q) => Math.abs(p.a - p.b) - Math.abs(q.a - q.b));
  for (const {d, a, b, across} of linear) {
    const lo = Math.min(a, b), hi = Math.max(a, b), taken = across ? rows.across : rows.up, words = show(d.value, units);
    const need = across ? Math.max(0, words.length * 9 + 8 - (hi - lo)) / 2 : 0;
    let row = 0; while (taken[row]?.some(([p, q]) => lo - need < q && hi + need > p)) row++;
    (taken[row] ??= []).push([lo - need, hi + need]); d.place = row + 1;
    const g = mark('g', {stroke: '#0f7a4e', 'stroke-width': 1.3, fill: 'none'}, svg);
    if (across) {
      const y = top - 24 - row * 27;
      mark('path', {d: `M${lo} ${top - 4}V${y - 5}M${hi} ${top - 4}V${y - 5}`, opacity: .55}, g);
      mark('path', {d: `M${lo} ${y}H${hi}M${lo - 4} ${y + 4}l8 -8M${hi - 4} ${y + 4}l8 -8`}, g);
      mark('text', {x: (lo + hi) / 2, y: y - 5, 'text-anchor': 'middle', 'font-size': 15, fill: '#0f7a4e', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke'}, svg, words);
    } else {
      const x = right + 24 + row * 58;
      mark('path', {d: `M${right + 4} ${lo}H${x + 5}M${right + 4} ${hi}H${x + 5}`, opacity: .55}, g);
      mark('path', {d: `M${x} ${lo}V${hi}M${x - 4} ${lo + 4}l8 -8M${x - 4} ${hi + 4}l8 -8`}, g);
      mark('text', {x: x + 7, y: (lo + hi) / 2 + 5, 'font-size': 15, fill: '#0f7a4e', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke'}, svg, words);
    }
  }
  const all = sizes(resolved);
  state.drawing.dimensions.filter(d => d.view === view && d.kind === 'size').forEach((d, i) => {
    const size = all.find(s => s.id === d.size); if (!size) return;
    const [x, y] = sizeSpot(resolved, size, L), covers = d.covers?.length || 1, ty = L.base + 104 + (i % 2) * 24;
    mark('path', {d: `M${x} ${y}L${x + 18} ${ty - 14}`, stroke: '#0f7a4e', 'stroke-width': 1.2, fill: 'none'}, svg);
    mark('text', {x: x + 12, y: ty, 'font-size': 15, fill: '#0f7a4e', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke'}, svg, `${covers > 1 ? covers + '× ' : ''}${size.kind === 'diameter' ? '⌀' : ''}${size.kind === 'angle' ? d.value + '°' : show(d.value, units)}${size.kind === 'depth' ? ' deep' : ''}`);
  });
  return {across: rows.across.length, up: rows.up.length};
}
function sizeSpot(resolved, size, L) {
  const cut = cutOf(resolved, size), {h, v} = L;
  if (cut.type === 'hole') return L.place(cut.at[h.toLowerCase()], cut.at[v.toLowerCase()]);
  const full = extent(resolved), at = {X: 0, Y: 1, Z: 2}, end = cut.end === 'max' ? full[at[cut.along]] : 0;
  const short = stations(resolved)[cut.along].find(s => s.id === size.insteadOf).value, along = (end + short) / 2, across = full[at[cut.across]] / 2;
  return cut.along === h ? L.place(along, across) : L.place(across, along);
}
const wanted = () => {
  const row = state.verdict?.focus; return row ? row.station || row.size : null;
};
function press(node, fn) {
  node.addEventListener('click', fn);
  node.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fn(); } });
}
function drawHandles(svg, resolved, view, L) {
  const where = stations(resolved);
  for (const axis of [L.across, L.up]) {
    const across = axis === L.across; let last = -99, level = 0;
    const row = where[axis].map(s => ({s, p: spot(L, axis, s.value)})).sort((a, b) => a.p - b.p);
    for (const {s, p} of row) {
      level = p - last < 26 ? (level + 1) % 3 : 0; last = p;
      const x = across ? p : L.left - 26 - level * 26, y = across ? L.base + 26 + level * 24 : p, from = state.from?.station === s.id && state.from.axis === axis;
      mark('path', {d: across ? `M${p} ${L.base + 3}V${y - 10}` : `M${L.left - 3} ${p}H${x + 10}`, stroke: '#0f7a4e', 'stroke-width': 1, opacity: .45}, svg);
      const g = mark('g', {class: `handle${from ? ' from' : ''}${wanted() === s.id ? ' wanted' : ''}`, tabindex: 0, role: 'button', 'data-station': s.id, 'aria-label': s.names.join(', '), 'aria-pressed': String(Boolean(from))}, svg);
      mark('title', {}, g, s.names.join(', ')); mark('circle', {cx: x, cy: y, r: 9}, g);
      press(g, () => pick(axis, s, view));
      g.addEventListener('mouseenter', () => { $('hint').textContent = s.names.join(', '); });
      g.addEventListener('focus', () => { $('hint').textContent = s.names.join(', '); });
    }
  }
  for (const size of sizes(resolved).filter(s => s.view === view)) {
    const [cx, cy] = sizeSpot(resolved, size, L), cut = cutOf(resolved, size), depth = size.kind === 'depth';
    const node = mark('circle', {class: `mark${wanted() === size.id ? ' wanted' : ''}`, cx: cx + (depth ? 20 : 0), cy: cy - (depth ? 14 : 0), r: Math.max(cut.type === 'hole' && !depth ? cut.diameter / 2 * L.scale + 4 : 8, 9), tabindex: 0, role: 'button', 'data-size': size.id, 'aria-label': `Give the ${size.name.toLowerCase()}`}, svg);
    mark('title', {}, node, `Give the ${size.name.toLowerCase()}`);
    press(node, () => giveSize(size));
    node.addEventListener('mouseenter', () => { $('hint').textContent = `Give the ${size.name.toLowerCase()}`; });
  }
}
const newId = () => { let i = 1; while (state.drawing.dimensions.some(d => d.id === 'd' + i)) i++; return 'd' + i; };
function pick(axis, station, view) {
  const first = state.from;
  if (!first || first.axis !== axis) { state.from = {axis, station: station.id}; redraw(); refocus(station.id); $('hint').textContent = `From ${station.names[0]}. Now pick where the dimension ends.`; return; }
  state.from = null;
  if (first.station !== station.id) {
    const row = stations(resolvePart(state.part))[axis], value = Math.abs(row.find(s => s.id === first.station).value - station.value);
    state.drawing.dimensions.push({id: newId(), view, kind: 'linear', axis, from: first.station, to: station.id, value: Math.round(value * 1e6) / 1e6, place: 1});
    edited();
  } else redraw();
  refocus(station.id);
}
function refocus(id) { document.querySelector(`[data-station="${CSS.escape(id)}"]`)?.focus(); }
function giveSize(size) {
  const all = sizes(resolvePart(state.part)), given = new Set(state.drawing.dimensions.filter(d => d.kind === 'size').flatMap(d => d.covers || [d.size]));
  const same = all.filter(s => s.kind === size.kind && s.view === size.view && Math.abs(s.value - size.value) < 1e-6 && !given.has(s.id) && s.kind !== 'angle');
  const covers = given.has(size.id) || same.length < 2 ? [size.id] : same.map(s => s.id);
  state.drawing.dimensions.push({id: newId(), view: size.view, kind: 'size', size: size.id, value: Math.round(size.value * 1e6) / 1e6, covers}); edited();
}
function edited() { state.verdict = null; state.done.draw = false; save(); renderRoute(); redraw(); }
function nameOf(d) {
  const resolved = resolvePart(state.part);
  if (d.kind === 'size') { const s = sizes(resolved).find(row => row.id === d.size); return `${s ? s.name : 'A size that is no longer on the part'}${d.covers?.length > 1 ? ` and ${d.covers.length - 1} equal` : ''}`; }
  const find = id => stations(resolved)[d.axis].find(s => s.id === id)?.names[0] || 'a feature that is no longer on the part';
  const end = find(d.to), words = `${find(d.from)} to ${end[0].toLowerCase()}${end.slice(1)}`; return words[0].toUpperCase() + words.slice(1);
}
function redraw() {
  const resolved = resolvePart(state.part), tools = el('div', {className: 'tools'});
  for (const [view, words] of Object.entries(VIEW_NAMES)) { const b = button(words, () => { state.view = view; state.from = null; redraw(); }); b.setAttribute('aria-pressed', String(state.view === view)); tools.append(b); }
  const turned = layout(resolved, state.view).turned;
  tools.append(el('span', {id: 'hint', textContent: turned ? 'Laid on its side. The bottom is at the left.' : ''}));
  $('canvas').replaceChildren(tools, board(resolved, state.view, {interactive: true}));
  if (state.verdict) $('canvas').append(builtBeside(resolved));
  const list = $('dims'); if (!list) return;
  list.replaceChildren(...state.drawing.dimensions.map(d => {
    const field = el('input', {value: d.kind === 'size' && /\.angle$/.test(d.size) ? d.value : show(d.value, state.part.units).replace(/″| mm/, ''), attrs: {'aria-label': `Value of ${nameOf(d)}`}});
    field.addEventListener('change', () => { const value = read(field.value); if (!(value > 0)) { say(`“${field.value}” is not a size. Type it like 24 or 5 1/2.`, true); return; } d.value = value; say(); edited(); });
    return el('li', {className: state.verdict?.hot?.includes(d.id) ? 'hot' : ''}, el('span', {textContent: `${nameOf(d)} (${d.view})`}), field, el('button', {type: 'button', textContent: 'Remove', attrs: {'aria-label': `Remove ${nameOf(d)}`}, on: {click: () => { state.drawing.dimensions = state.drawing.dimensions.filter(row => row !== d); edited(); }}}));
  }));
  $('none').hidden = state.drawing.dimensions.length > 0;
  const old = $('verdict'); old.replaceChildren(...verdict());
}
function builtBeside(resolved) {
  const {rebuilt} = state.verdict, thumb = part => { const svg = board(part, state.view); svg.classList.remove('board'); const L = layout(part, state.view); svg.setAttribute('viewBox', `${L.left - 12} ${L.base - L.tall * L.scale - 12} ${L.wide * L.scale + 24} ${L.tall * L.scale + 24}`); return svg; };
  let built = null;
  // A wrong number can describe a shape nobody can make, such as a hole past the end of the part.
  try { built = rebuilt && !validatePart(rebuilt).length && thumb(rebuilt); } catch { /* explained below */ }
  const why = rebuilt ? 'The shop can’t make this. A number on the drawing puts a hole or a cut outside the part.' : 'Nothing yet. The shop is still missing a size or a position.';
  return el('div', {className: 'compare'}, el('figure', {}, el('figcaption', {textContent: 'Your part'}), thumb(resolved)),
    el('figure', {}, el('figcaption', {textContent: 'What the shop built from your drawing'}), built || el('p', {className: 'quiet', textContent: why})));
}
function sendToShop() {
  const resolved = resolvePart(state.part), check = checkDrawing(resolved, state.drawing), {part: rebuilt} = rebuildFromDrawing(resolved, state.drawing);
  const compared = rebuilt ? compareParts(resolved, rebuilt) : {match: false, differences: []};
  state.verdict = {check, rebuilt, differences: compared.differences, passed: check.complete && compared.match && !check.redundant.length && !check.conflicts.length && !check.wrong_view.length,
    hot: [...check.redundant.map(r => r.dimension), ...check.wrong_view.map(r => r.dimension), ...check.conflicts.flatMap(r => r.dimensions)]};
  if (!state.verdict.passed) logAttempt('bench',check.missing.length ? 'Missing dimensions' : check.conflicts.length ? 'Conflicting dimensions' : check.redundant.length ? 'Redundant dimensions' : check.wrong_view.length ? 'Drawing view' : 'Dimension values');
  if (state.verdict.passed) recordSkill('bench', {name:state.part.name || state.part.id, dimensions:state.drawing.dimensions.length});
  state.done.draw = state.verdict.passed; save(); renderRoute(); redraw(); $('verdict').firstElementChild?.scrollIntoView({block: 'nearest'});
}
function verdict() {
  if (!state.verdict) return [];
  const {check, differences, passed} = state.verdict;
  if (passed) return [el('div', {className: 'verdict good'}, el('h3', {textContent: 'The shop built your part'}), el('p', {textContent: 'Every size and position came from your drawing. Nothing had to be guessed.'}), titleBlock(),
    el('div', {className: 'row'}, button('Print the sheet', printSheet, true), button('Use it in a wall', () => go('wall'))))];
  const items = [], focus = row => () => { state.view = row.view || state.view; state.verdict.focus = row; redraw(); };
  for (const row of check.missing) items.push(el('li', {}, row.message, el('br'), button('Show me where', focus(row))));
  for (const row of check.conflicts) items.push(el('li', {textContent: row.message}));
  for (const row of check.wrong_view) items.push(el('li', {textContent: row.message}));
  for (const row of check.redundant) items.push(el('li', {}, row.message, el('br'), button('Remove it', () => { state.drawing.dimensions = state.drawing.dimensions.filter(d => d.id !== row.dimension); edited(); }), button('Keep it on purpose', () => {
    state.drawing.dimensions.find(d => d.id === row.dimension).reason = 'keep'; edited(); sendToShop(); })));
  if (!check.conflicts.length) for (const row of differences) items.push(el('li', {textContent: `${row.name}: the shop made ${row.what} ${row.what === 'angle' ? row.actual + '°' : show(row.actual, state.part.units)}. The part needs ${row.what === 'angle' ? row.expected + '°' : show(row.expected, state.part.units)}.`}));
  const guesses = check.missing.length;
  return [el('div', {className: 'verdict'}, el('h3', {textContent: guesses ? `The shop would have to guess ${guesses === 1 ? 'one thing' : guesses + ' things'}` : 'The drawing needs a correction'}), el('ul', {}, ...items))];
}
function titleBlock() {
  const title = state.drawing.title, field = (key, words, type = 'text') => el('div', {className: 'row'}, el('label', {htmlFor: 't-' + key, textContent: words}), el('input', {id: 't-' + key, type, value: title[key] || '', maxLength: 60, on: {input: event => { title[key] = event.target.value; save(); }}}));
  if (!title.date) { const now = new Date(); title.date = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  return el('div', {}, field('drawn_by', 'Drawn by'), field('date', 'Date', 'date'), field('revision', 'Revision'));
}
function printSheet() {
  const svg = sheetSVG(resolvePart(state.part), state.drawing), page = window.open('', '_blank');
  if (!page) { download(`${state.part.id}-drawing.svg`, svg, 'image/svg+xml'); say('The browser blocked the print window, so the sheet was downloaded instead.'); return; }
  const style = page.document.createElement('style');
  style.textContent = '@page{size:letter landscape;margin:0}body{margin:0}svg{width:100vw;height:auto;display:block}';
  page.document.title = 'Shop drawing'; page.document.head.append(style); page.document.body.replaceChildren(sheetElement(svg, page.document));
  page.focus(); page.print();
}
function drawStep(panel) {
  panel.append(el('h2', {textContent: 'Draw it for someone who has never seen it'}),
    el('p', {textContent: 'Pick two round handles to place a dimension between them. Click a dashed circle to give a hole’s diameter or a cut’s angle. Give each size and position once.'}),
    el('div', {className: 'row'}, button('Send it to the shop', sendToShop, true), button('Clear', () => { state.drawing = {...newDrawing(state.part), title: state.drawing.title}; edited(); })), el('div', {id: 'verdict'}),
    el('h3', {textContent: 'On your drawing'}), el('p', {id: 'none', className: 'quiet', textContent: 'No dimensions yet. Start with the overall length.'}), el('ul', {id: 'dims', className: 'dims'}));
  redraw();
}

// ---- 4. wall ----
function wallStep(panel, canvas) {
  const resolved = resolvePart(state.part), size = extent(resolved).slice().sort((a, b) => a - b), units = state.part.units, needs = [1.5, 5.5, 91.5];
  const lumber = units === 'in' && size[0] === 1.5 && size[1] === 5.5, fits = lumber && Math.abs(size[2] - needs[2]) < 1 / 32;
  panel.append(el('h2', {textContent: 'Where it goes'}));
  if (fits) panel.append(el('p', {textContent: 'It fits. A 4 × 8 ft OSE wall panel needs four studs, each 1 1/2 × 5 1/2 × 91 1/2 in. One bottom plate and two top plates add 4 1/2 in, which makes 96 in.'}));
  else if (lumber) panel.append(el('div', {className: 'verdict'}, el('h3', {textContent: size[2] < needs[2] ? 'Too short for this panel' : 'Too long for this panel'}), el('p', {textContent: `Your stud is ${show(size[2], 'in')}. This panel is 96″ tall with three plates, so it needs 91 1/2″. ${size[2] < needs[2] ? 'The gap at the top is ' : 'It would push the plates up by '}${show(Math.abs(size[2] - needs[2]), 'in')}.`}), button('Change the length', () => go('shape'), true)));
  else panel.append(el('p', {textContent: state.starter === 'motor-plate' ? 'This plate belongs to a machine, so it has its own lesson with the motor and the frame rails.' : 'The standard wall panel is made of 2×6 studs and plates, so this part isn’t one of its pieces. Take the side stud through this step to see how a panel goes together.'}),
    state.starter === 'motor-plate' ? el('p', {}, el('a', {href: 'studio.html?lesson=machines', textContent: 'Mount the motor'})) : button('Use the side stud', () => openStarter('side-stud', 'wall')));
  if (lumber && resolved.cuts.some(c => c.type === 'hole')) panel.append(el('p', {textContent: 'The holes in a side stud line up with the holes in the next panel. Bolts through them pull the two panels together.'}));
  panel.append(el('h3', {textContent: 'Go further with the wall'}), el('ul', {}, el('li', {}, el('a', {href: fits && state.part.id==='side-stud-left' ? 'coach.html?panel=wall_4x8_2x6_16oc&bench=stud#coach-scrubber' : 'coach.html', textContent: 'Work through the whole wall module'})), el('li', {}, el('a', {href: 'author.html', textContent: 'Compare 16 in and 24 in stud spacing'}))),
    el('div', {className: 'row'}, button('Print the house set', () => { state.done.wall = true; go('house'); }, true)));
  canvas.innerHTML = wallSVG({highlight: lumber || !fits ? 'left' : '', gap: lumber && size[2] < needs[2] ? Math.min(needs[2] - size[2], 40) : 0});
  Object.assign(canvas.firstElementChild.style, {height: '620px', maxWidth: '100%', margin: 'auto', padding: '1rem'});
}
// ---- 5. house ----
function houseStep(panel, canvas) {
  const editor = 'https://opensourceecology.github.io/iconic-cad/';
  panel.append(el('h2', {textContent: 'Print one sheet for every panel'}), el('p', {textContent: 'The house editor uses the same panels. Lay out a building and it writes the shop sheets and the cut list for the whole job.'}),
    el('ol', {}, ...['Choose Design Eco Home and name your project.', 'Place walls, windows and doors until the outside is closed.', 'Open the Export Menu.', 'Choose Export Fab Drawings for the panel sheets, or Generate Build Summary for the build map and cut list.'].map(words => el('li', {textContent: words}))),
    el('p', {}, el('a', {className: 'go', href: editor, textContent: 'Open the house editor', on: {click: () => { state.done.wall = state.done.house = true; save(); renderRoute(); }}})),
    el('h3', {textContent: 'Check a sheet before you cut'}), el('p', {textContent: 'Give one panel sheet to a partner. Ask them to list the pieces and mark the stud positions on a plate without your help.'}));
  canvas.innerHTML = houseSVG();
  Object.assign(canvas.firstElementChild.style, {width: '100%', height: '560px', padding: '1.5rem'});
}

// ---- page ----
function renderRoute() {
  $('route').replaceChildren(...STEPS.map(([id, words], i) => el('li', {}, el('button', {type: 'button', className: state.done[id] ? 'done' : '', attrs: id === state.step ? {'aria-current': 'step'} : {}, on: {click: () => go(id)}}, el('b', {textContent: state.done[id] ? '✓' : String(i + 1)}), words))));
}
function render() {
  viewer = null; renderRoute();
  $('part-name').textContent = state.part && !(state.step === 'describe' && state.draft?.questions?.length) ? state.part.name : 'Make a part';
  const panel = $('panel'), canvas = $('canvas'); panel.replaceChildren(); canvas.replaceChildren();
  ({describe: describeStep, shape: shapeStep, draw: drawStep, wall: wallStep, house: houseStep})[state.step](panel, canvas);
}
function fillPicker() {
  const picker = $('part-picker'); picker.replaceChildren(...STARTERS.map(([id, name]) => new Option(name, id)));
  if (!state.starter) picker.prepend(new Option(state.part ? state.part.name : 'Choose a starter', ''));
  picker.value = state.starter;
}
async function openStarter(id, step) {
  const part = await (await fetch(`data/bench/${id}.json`)).json();
  usePart(part, {starter: id, done: {describe: true}}); state.draft = null; state.said = ''; fillPicker(); go(step);
}
$('part-picker').onchange = event => { if (event.target.value) openStarter(event.target.value, state.step === 'describe' ? 'shape' : state.step); };
$('save-file').onclick = () => state.part ? download(`${state.part.id}.json`, JSON.stringify({part: state.part, drawing: state.drawing}, null, 2)) : say('There is no part to save yet.', true);
$('open-file').onclick = () => $('file').click();
$('file').onchange = async event => {
  const [file] = event.target.files; event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 16000000) throw new Error();
    const raw = JSON.parse(await file.text());
    const data = raw?.schema === 'iconic.builder/1' ? raw.bench : raw;
    if (!data || JSON.stringify(data).length > 1e6) throw new Error();
    const part = data.part || data, problems = validatePart(part);
    if (problems.length) { say(problems[0].message, true); return; }
    const drawing = cleanDrawing(data.drawing);
    usePart(part, {drawing, done: {describe: true}}); state.draft = null; fillPicker(); go(drawing ? 'draw' : 'shape');
  } catch { say('That file is not a part. Choose a .json file saved from this page.', true); }
};

const query = new URLSearchParams(location.search);
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* start fresh */ }
if (saved?.part && !validatePart(saved.part).length) Object.assign(state, saved, {drawing: cleanDrawing(saved.drawing) || newDrawing(saved.part), from: null, verdict: null, view: firstView(saved.part)}), lineUp();
const step = STEPS.some(([id]) => id === query.get('step')) ? query.get('step') : state.step, starter = query.get('part');
if (query.has('new')) { Object.assign(state, {part: null, drawing: null, draft: null, said: '', done: {}, starter: ''}); fillPicker(); go('describe'); }
else if (STARTERS.some(([id]) => id === starter) && state.starter !== starter) await openStarter(starter, step);
else { fillPicker(); go(state.part ? step : 'describe'); }
