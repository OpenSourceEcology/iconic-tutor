import {resolvePart} from './part-model.js';
import {isoSVG, stageSVG} from './bench-art.js';
const starters = ['side-stud', 'angled-brace', 'motor-plate'];
const parts = Object.fromEntries(await Promise.all(starters.map(async id => [id, await (await fetch(`data/bench/${id}.json`)).json()])));
for (const figure of document.querySelectorAll('[data-stage]')) figure.innerHTML = stageSVG(figure.dataset.stage, resolvePart(parts['side-stud']));
for (const id of starters.slice(1)) {
  const part = parts[id], item = document.createElement('li'), link = document.createElement('a'), text = document.createElement('div');
  link.href = `bench.html?part=${id}&step=shape`;
  link.innerHTML = isoSVG(resolvePart(part));
  const name = document.createElement('strong'), use = document.createElement('span');
  name.textContent = part.name; use.textContent = part.use;
  text.append(name, use); link.append(text); item.append(link);
  document.getElementById('starters').append(item);
}
try {
  const saved = JSON.parse(localStorage.getItem('iconic.bench'));
  if (saved?.part?.name) {
    const line = document.getElementById('resume'), link = document.createElement('a');
    link.href = 'bench.html'; link.textContent = `Carry on with “${saved.part.name}”`;
    line.append(link); line.hidden = false;
  }
} catch { /* no saved work */ }
