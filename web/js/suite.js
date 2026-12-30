// Keep workshop work on its own origin. The Academy home and its lessons live on Pages.
const header = document.querySelector('.suite');
const nav = header.querySelector('nav');
const academy = nav.querySelector('a');
const file = location.pathname.split('/').pop() || (document.querySelector('.desk') ? 'parts.html' : document.querySelector('#lesson') ? 'coach.html' : 'academy.html');
const query = new URLSearchParams(location.search);
const isPart = file === 'coach.html' && query.has('part');
const groups = [
  ['Learn', [['kickoff.html','Add to the wiki'], ['studio.html','Studio lessons'], ['studio.html?lesson=machines&machine=LifeTrac#machine-media','Tractor and machine evidence'], ['village.html','Village design'], ['learn.html?track=freecad','FreeCAD lessons'],
    ['learn.html?track=wiki','Wiki and sharing'], ['parts.html#academy','Practice with a partner'], ['book.html','Mini OSE Book']]],
  ['Parts library', [['parts.html','Check a part'], ['parts.html#cad','Search CAD files'], ['parts.html#sources','Source libraries'],
    ['slide-icons.html','Slides to FreeCAD'], ['part-reviews.html','Part registry reviews']]],
  ['Module library', [['plans.html','House plans'], ['generators.html','House generators'], ['water.html','Water meter model'], ['evidence.html','Photo evidence'], ['evidence.html#media','Video Gallery'], ['markup.html','Mark up a drawing'], ['author.html','Build a module package'], ['extract.html','Module interview'],
    ['contribution.html','Document or improve'], ['contribute.html','Choose a contribution'], ['review.html','Submission review']]],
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

if (['academy.html', 'bench.html', 'coach.html', 'village.html'].includes(file)) {
  const {mountJourney} = await import('./journey.js');
  mountJourney(header, file);
}
