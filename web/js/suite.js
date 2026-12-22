// Keep workshop work on its own origin. Its design studio and lessons live on Pages.
const header = document.querySelector('.suite');
const nav = header.querySelector('nav');
const studio = nav.querySelector('a');
const file = location.pathname.split('/').pop() || (document.querySelector('.desk') ? 'parts.html' : document.querySelector('#lesson') ? 'coach.html' : 'studio.html');
const query = new URLSearchParams(location.search);
const isPart = file === 'coach.html' && query.has('part');
const groups = [
  ['Learn', [['village.html','Village design'], ['learn.html?track=wiki','Wiki & sharing'],
    ['learn.html?track=freecad','FreeCAD lessons'], ['book.html','Mini OSE Book']]],
  ['Make', [['parts.html#cad','Search CAD files'],['parts.html#sources','Source libraries'], ['extract.html','Module interview'],
    ['author.html','Build a module package'], ['slide-icons.html','Slides to FreeCAD']]],
  ['Contribute', [['contribute.html','Choose a task'], ['review.html','Submission review'],
    ['part-reviews.html','Part registry reviews']]],
  ['Iconic CAD', [['https://iconic-cad.goodancestor.com/','Project home ↗'],
    ['https://opensourceecology.github.io/iconic-cad/','House editor ↗'],
    ['https://opensourceecology.github.io/iconic-cad/machines.html','Machine workbench ↗'],
    ['https://starterkit.goodancestor.com/#files','Starter Kit ↗']]]
];
function link(href, label) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = label;
  return a;
}
const parts = link('parts.html','Parts');
const modules = link('coach.html','Modules');
const academy = link('parts.html#academy','Academy');
const menu = document.createElement('details');
const toggle = document.createElement('summary');
toggle.textContent = 'All tools';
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
nav.append(parts, modules, academy, menu);
function update() {
  menu.open = false;
  for (const a of nav.querySelectorAll('a')) a.removeAttribute('aria-current');
  const current = file === 'parts.html' && location.hash === '#academy' ? academy :
    isPart || file === 'parts.html' ? parts : file === 'coach.html' ? modules :
    file === 'studio.html' ? studio : [...panel.querySelectorAll('a')].find(a =>
      a.getAttribute('href') === file + (file === 'learn.html' ? location.search : ''));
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
    if (/^(studio|learn|village|book)\.html/.test(a.getAttribute('href'))) {
      a.href = 'https://opensourceecology.github.io/iconic-tutor/' + a.getAttribute('href');
    }
  }
  header.querySelector('.brand span').textContent = 'Workshop';
}).catch(() => {});
