// Module links open a short list of candidates. The library menu opens the full directory.
import {sourceURL} from './contribute-core.js';
import {albums, loadCatalog, sources, taskFor} from './lesson-media.js';

const $ = id => document.getElementById(id);
const node = (tag, textContent, props = {}) => Object.assign(document.createElement(tag), {textContent}, props);
const external = (title, href) => node('a', title, {href, target: '_blank', rel: 'noopener noreferrer'});

function card(album, moduleId, searchPhotos) {
  const article = node('article', '');
  const heading = node('h3', '');
  heading.append(external(album.title, sourceURL(album.url)));
  const access = album.kind ? [album.kind, album.section].join(' · ')
    : album.public_previews && album.public_previews === album.hosted_previews
    ? album.public_previews + ' previews · public and workshop'
    : album.hosted_previews ? album.hosted_previews + ' workshop previews' +
      (album.public_previews ? ' · ' + album.public_previews + ' also public' : '')
    : album.public_previews ? album.public_previews + ' public previews' : 'Link only';
  const tags = [...new Set([album.project, ...(album.topics || []), ...(album.modules || []), ...(album.machines || [])].filter(Boolean))];
  const actions = node('div', '', {className: 'actions'});
  const target = album.modules?.includes(moduleId) ? moduleId : album.modules?.[0];
  const machine = album.machines?.[0];
  const query = new URLSearchParams(target ? {about: target, album: album.id} : {album: album.id});
  if (machine) {
    const params = new URLSearchParams({lesson: 'machines', machine, album: album.id});
    actions.append(external('Open machine lesson', 'studio.html?' + params + '#machine-media'));
  }
  if (target || (!machine && !album.kind)) {
    actions.append(external(target ? 'Use in ' + target : 'Choose a module', 'kickoff.html?' + query));
  }
  if (album.public_previews) {
    const href = moduleId === 'ICHL-011' && !$('sample').hidden ? '#sample' :
      'https://opensourceecology.github.io/iconic-tutor/evidence.html?about=ICHL-011#sample';
    actions.append(href === '#sample' ? node('a', 'Review previews', {href}) : external('Review previews', href));
  }
  if (album.hosted_previews) {
    if (!$('local').hidden && moduleId === target) {
      actions.append(node('button', 'Search photos here', {onclick: () => searchPhotos(album)}));
    } else if (!$('local').hidden) {
      actions.append(external('Review in ' + target, 'evidence.html?' + query + '#media'));
    } else if (!$('join').hidden) {
      actions.append(node('a', 'Sign in for photos', {href: '#join'}));
    } else {
      actions.append(external('Open workshop', 'https://ose-tutor.goodancestor.com/evidence.html?' + query + '#media'));
    }
  }
  article.append(node('small', access), heading, node('small', tags.join(' · ')));
  if (album.source_url && sourceURL(album.source_url)) {
    article.append(external('Source page · revision ' + album.source_revision, sourceURL(album.source_url)));
  }
  if (taskFor(album, target)) article.append(node('p', taskFor(album, target)));
  article.append(actions);
  return article;
}

export function setupGallery(moduleId, searchPhotos) {
  const panel = $('media'), query = $('media-query'), filter = $('media-filter'), list = $('media-list');
  const count = $('media-count'), more = $('media-more');
  const params = new URLSearchParams(location.search);
  const selectedId = params.get('album');
  let catalog, pending = false;
  function render() {
    const words = query.value.toLowerCase().trim().split(/\s+/);
    const scope = filter.value;
    const candidates = scope === 'resources' ? catalog.resources :
      scope === 'module' ? sources(catalog) : albums(catalog);
    const hits = candidates.filter(a => {
      if (!sourceURL(a.url)) return false;
      if (scope === 'module' && !a.modules?.includes(moduleId)) return false;
      if (scope === 'public' && !a.public_previews) return false;
      if (scope === 'hosted' && !a.hosted_previews) return false;
      if (scope === 'links' && (a.hosted_previews || a.public_previews)) return false;
      const index = [a.title, a.section, a.kind, a.project, a.labels, a.topics, a.modules, a.machines, a.sections]
        .flat().join(' ').toLowerCase();
      return words.every(word => index.includes(word));
    });
    const priority = a => Number(a.id === selectedId) * 8 + (moduleId ?
      Number(a.modules?.includes(moduleId) || false) * 4 + Number(!!a.public_previews) * 2 + Number(!!a.hosted_previews) : 0);
    hits.sort((a,b) => priority(b) - priority(a));
    list.replaceChildren();
    function append() {
      const start = list.childElementCount;
      const batch = hits.slice(start, start + 6).map(a => card(a, moduleId, searchPhotos));
      list.append(...batch);
      more.hidden = list.childElementCount >= hits.length;
      count.textContent = hits.length ? list.childElementCount + ' of ' + hits.length +
        (['resources','module'].includes(scope) ? ' sources' : ' albums') :
        scope === 'module' ? 'No matching gallery links for ' + moduleId + '. Browse all albums or add your own evidence below.' :
        'No matches. Try a shorter term or reset the filters.';
      if (start) batch[0].querySelector('a').focus();
    }
    more.onclick = append;
    append();
  }
  async function open() {
    if (!panel.open || pending) return;
    if (catalog) return render();
    count.textContent = 'Loading the gallery…';
    pending = true;
    try {
      const data = await loadCatalog();
      if (data?.schema !== 'ose.media/1') throw Error();
      const selected = sources(data).find(a => a.id === selectedId);
      if (selected) {
        filter.value = selected.kind ? 'resources' : 'all';
        query.value = selected.title;
      } else if (params.get('about') === moduleId) filter.value = 'module';
      $('media-credit').replaceChildren('Labels adapted from OSE wiki contributors · ',
        external(data.source.license, sourceURL(data.source.license_url)), ' · revision ' + data.source.revision + ' · ');
      catalog = data;
      render();
      query.oninput = filter.onchange = render;
      $('media-reset').onclick = () => { query.value = ''; filter.value = 'all'; render(); query.focus(); };
    } catch {
      catalog = null;
      count.textContent = 'The catalog could not load. Open the wiki below or close and reopen this panel to retry.';
    } finally { pending = false; }
  }
  panel.ontoggle = open;
  const followLink = () => { if (location.hash === '#media') panel.open = true; };
  window.addEventListener('hashchange', followLink);
  followLink();
  return () => { if (panel.open && catalog) render(); };
}
