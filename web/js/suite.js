// Keep workshop work on its own origin. The Academy home and its lessons live on Pages.
const header = document.querySelector('.suite');
const nav = header.querySelector('nav');
const academy = nav.querySelector('a');
const file = location.pathname.split('/').pop() || (document.querySelector('.desk') ? 'parts.html' : document.querySelector('#lesson') ? 'coach.html' : 'academy.html');
const query = new URLSearchParams(location.search);
const isPart = file === 'coach.html' && query.has('part');
const groups = [
  ['Learn', [['kickoff.html','Add to the wiki'], ['studio.html','Studio lessons'], ['village.html','Village design'], ['learn.html?track=freecad','FreeCAD lessons'],
    ['learn.html?track=wiki','Wiki and sharing'], ['parts.html#academy','Practice with a partner'], ['book.html','Mini OSE Book']]],
  ['Parts library', [['parts.html','Check a part'], ['parts.html#cad','Search CAD files'], ['parts.html#sources','Source libraries'],
    ['slide-icons.html','Slides to FreeCAD'], ['part-reviews.html','Part registry reviews']]],
  ['Module library', [['plans.html','House plans'], ['generators.html','House generators'], ['water.html','Water meter model'], ['evidence.html','Photo evidence'], ['markup.html','Mark up a drawing'], ['author.html','Build a module package'], ['extract.html','Module interview'],
    ['contribute.html','Choose a contribution'], ['review.html','Submission review']]],
  ['Iconic CAD', [['https://iconic-cad.goodancestor.com/','Project home'],
    ['https://opensourceecology.github.io/iconic-cad/machines.html','Machine workbench'],
    ['https://starterkit.goodancestor.com/#files','Starter Kit files']]]
];
function link(href, label) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = label;
  return a;
}
const bench = link('bench.html','Make a part');
const modules = link('coach.html','Make a module');
const house = link('https://opensourceecology.github.io/iconic-cad/','Design a house');
const menu = document.createElement('details');
const toggle = document.createElement('summary');
toggle.textContent = 'Library and tools';
const panel = document.createElement('div');
panel.className = 'tool-list';
for (const [heading, items] of groups) {
  const group = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = heading;
  group.append(title, ...items.map(item => link(...item)));
  panel.append(group);
}
menu.append(toggle, panel);
nav.append(bench, modules, house, menu);
function update() {
  menu.open = false;
  for (const a of nav.querySelectorAll('a')) a.removeAttribute('aria-current');
  const inMenu = [...panel.querySelectorAll('a')], here = file + location.hash;
  const current = file === 'academy.html' ? academy : file === 'bench.html' ? bench :
    file === 'coach.html' && !isPart ? modules : isPart ? inMenu.find(a => a.getAttribute('href') === 'parts.html') :
    inMenu.find(a => a.getAttribute('href') === here) || inMenu.find(a =>
      a.getAttribute('href') === file + (file === 'learn.html' ? '?track=' + (query.get('track') || 'wiki') : ''));
  current?.setAttribute('aria-current','page');
  toggle.classList.toggle('active',panel.contains(current || null));
}
update();
window.addEventListener('hashchange', update);
window.addEventListener('pageshow', update);
document.addEventListener('click', event => {
  if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    toggle.focus();
  }
});
document.addEventListener('focusin', e => {
  if (!menu.contains(e.target)) menu.open = false;
});
fetch('deployment.json').then(r => r.json()).then(({workshop}) => {
  if (!workshop) return;
  for (const a of header.querySelectorAll('a')) {
    if (/^(academy|studio|learn|village|book)\.html/.test(a.getAttribute('href'))) {
      a.href = 'https://opensourceecology.github.io/iconic-tutor/' + a.getAttribute('href');
    }
  }
  header.querySelector('.brand span').textContent = 'Workshop';
}).catch(() => {});

// Seamless Lesson Handoff Progression Bar:
// Part Bench -> Wall Coach -> Design Your Own Home (Iconic CAD) -> Place in Village
(function mountJourneyBar() {
  const JOURNEY_PAGES = new Set(['academy.html', 'bench.html', 'coach.html', 'village.html']);
  if (!JOURNEY_PAGES.has(file)) return;
  const KEY = 'iconic-tutor-journey-v1';
  let visited = [];
  try { visited = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { visited = []; }
  const stageMap = { 'bench.html': 'bench', 'coach.html': 'coach', 'village.html': 'village' };
  const curStage = stageMap[file] || null;
  if (curStage && !visited.includes(curStage)) {
    visited.push(curStage);
    try { localStorage.setItem(KEY, JSON.stringify(visited)); } catch {}
  }
  const cadHref = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? `http://127.0.0.1:8080/?villageUrl=${encodeURIComponent(location.origin + '/village.html')}`
    : 'https://opensourceecology.github.io/iconic-cad/';
  const stages = [
    { id: 'bench',   label: '1. Part Bench',    href: 'bench.html?part=side-stud&step=shape' },
    { id: 'coach',   label: '2. Wall Coach',    href: 'coach.html' },
    { id: 'cad',     label: '3. Design Home (Iconic CAD) ↗', href: cadHref, external: true },
    { id: 'village', label: '4. Place in Village', href: 'village.html' },
  ];
  const curIdx = stages.findIndex(s => s.id === curStage);
  const nextStage = curIdx >= 0 && curIdx < stages.length - 1 ? stages[curIdx + 1] : null;

  const bar = document.createElement('div');
  bar.className = 'journey-handoff-bar';
  bar.setAttribute('aria-label', 'Builder learning path');
  bar.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 16px;background:#f3f7ec;border-bottom:1px solid #d5dfc8;font-size:12px;';
  stages.forEach((st, i) => {
    const done = visited.includes(st.id) && st.id !== curStage;
    const active = st.id === curStage;
    const a = document.createElement('a');
    a.href = st.href;
    if (st.external) { a.target = '_blank'; a.rel = 'noopener'; }
    a.textContent = (done ? '✓ ' : '') + st.label;
    a.style.cssText = `text-decoration:none;padding:3px 9px;border-radius:999px;border:1px solid ${active ? '#2f6b3c' : done ? '#8ab38e' : '#cbd5c0'};background:${active ? '#2f6b3c' : done ? '#e5f2e6' : '#fff'};color:${active ? '#fff' : '#1f3322'};font-weight:${active ? '700' : '500'};`;
    if (st.id === 'cad') {
      a.addEventListener('click', () => {
        if (!visited.includes('cad')) {
          visited.push('cad');
          try { localStorage.setItem(KEY, JSON.stringify(visited)); } catch {}
        }
      });
    }
    bar.appendChild(a);
    if (i < stages.length - 1) {
      const sep = document.createElement('span');
      sep.textContent = '→';
      sep.style.color = '#7a8a74';
      bar.appendChild(sep);
    }
  });
  if (nextStage) {
    const cta = document.createElement('a');
    cta.href = nextStage.href;
    if (nextStage.external) { cta.target = '_blank'; cta.rel = 'noopener'; }
    cta.textContent = `Next: ${nextStage.label.replace(/^\d+\.\s*/, '')} →`;
    cta.style.cssText = 'margin-left:auto;text-decoration:none;padding:4px 11px;border-radius:6px;background:#2f6b3c;color:#fff;font-weight:700;font-size:11px;';
    bar.appendChild(cta);
  }
  header.insertAdjacentElement('afterend', bar);
})();
