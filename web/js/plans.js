// The house plan page. Everything shown is what prints.
import {planSet} from './plan-set.js';

const $ = id => document.getElementById(id), make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const state = item => !item.sheets.length ? 'No drawing yet' : item.plan ? '' : item.questions ? plural(item.questions, 'open question') : 'For building';

try {
  const answer = await fetch('data/plans/walls.json');
  if (!answer.ok) throw new Error(`walls.json: ${answer.status}`);
  const set = planSet(await answer.json());
  for (const part of set) {
    $('part').append(make('option', {value: part.key, textContent: part.title}));
    const list = make('ul'), block = make('div', {}, make('h2', {textContent: part.title}), list), group = make('section', {ariaLabel: part.title});
    block.dataset.part = group.dataset.part = part.key;
    for (const item of part.items) {
      const id = `${item.id} ${item.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      list.append(make('li', {}, make('span', {textContent: item.id}), item.sheets.length ? make('a', {href: `#${id}`, textContent: item.name}) : make('span', {textContent: item.name}), make('span', {textContent: state(item)})));
      item.sheets.forEach((svg, n) => group.append(make('figure', {className: 'sheet', id: n ? `${id}-${n + 1}` : id, innerHTML: svg})));
    }
    $('contents').append(block); $('sheets').append(group);
  }
  const show = () => {
    const key = $('part').value;
    for (const e of document.querySelectorAll('[data-part]')) e.hidden = !!key && e.dataset.part !== key;
    $('count').textContent = plural(document.querySelectorAll('#sheets>section:not([hidden]) .sheet').length, 'sheet');
    history.replaceState(null, '', key ? `?part=${key}${location.hash}` : location.pathname + location.hash);
  };
  $('part').value = set.some(p => p.key === new URLSearchParams(location.search).get('part')) ? new URLSearchParams(location.search).get('part') : '';
  $('part').onchange = show; show();
  $('print').onclick = () => print(); $('print').disabled = false;
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
} catch (error) { console.error(error); $('count').textContent = 'The sheets could not be drawn. Reload the page to try again.'; }
