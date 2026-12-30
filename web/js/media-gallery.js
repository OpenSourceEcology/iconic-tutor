// A directory of sources. Only the existing photo tools open previews.
import {sourceURL} from './contribute-core.js';

const $ = id => document.getElementById(id);
const node = (tag, textContent, props = {}) => Object.assign(document.createElement(tag), {textContent}, props);
const external = (title, href) => node('a', title, {href, target: '_blank', rel: 'noopener noreferrer'});

function card(album, moduleId, searchPhotos) {
  const article = node('article', '');
  const heading = node('h3', '');
  heading.append(external(album.title, sourceURL(album.url)));
  if (album.kind) {
    article.append(node('small', [album.kind, album.section].join(' · ')), heading);
    return article;
  }

  const access = album.public_previews && album.public_previews === album.hosted_previews
    ? album.public_previews + ' previews · public and workshop'
    : album.hosted_previews ? album.hosted_previews + ' workshop previews' +
      (album.public_previews ? ' · ' + album.public_previews + ' also public' : '')
    : album.public_previews ? album.public_previews + ' public previews' : 'Link only';
  const tags = [...new Set([album.project, ...album.topics, ...album.modules].filter(Boolean))];
  const actions = node('div', '', {className: 'actions'});
  const target = album.modules.includes(moduleId) ? moduleId : album.modules[0];
  const query = new URLSearchParams(target ? {about: target, album: album.id} : {album: album.id});
  actions.append(external(target ? 'Use in ' + target : 'Choose a module', 'kickoff.html?' + query));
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
  article.append(node('small', access), heading, node('small', tags.join(' · ')),
    node('p', album.task), actions);
  return article;
}

export function setupGallery(moduleId, load, searchPhotos) {
  const panel = $('media'), query = $('media-query'), filter = $('media-filter'), list = $('media-list');
  const count = $('media-count'), more = $('media-more');
  const selectedId = new URLSearchParams(location.search).get('album');
  let catalog, pending = false;
  function render() {
    const words = query.value.toLowerCase().trim().split(/\s+/);
    const scope = filter.value, resources = scope === 'resources';
    const hits = (resources ? catalog.resources : catalog.albums).filter(a => {
      if (!sourceURL(a.url)) return false;
      if (scope === 'module' && !a.modules.includes(moduleId)) return false;
      if (scope === 'public' && !a.public_previews) return false;
      if (scope === 'hosted' && !a.hosted_previews) return false;
      if (scope === 'links' && (a.hosted_previews || a.public_previews)) return false;
      const text = resources ? [a.title, a.section, a.kind] :
        [a.title, ...a.labels, ...a.topics, ...a.modules, a.project, ...a.sections];
      const index = text.join(' ').toLowerCase();
      return words.every(word => index.includes(word));
    });
    list.replaceChildren();
    function append() {
      const start = list.childElementCount;
      const batch = hits.slice(start, start + 6).map(a => card(a, moduleId, searchPhotos));
      list.append(...batch);
      more.hidden = list.childElementCount >= hits.length;
      count.textContent = hits.length ? list.childElementCount + ' of ' + hits.length +
        (resources ? ' sources' : ' albums' + (hits.some(a => a.modules.includes(moduleId)) ? ' · Suggested for ' + moduleId + ' first' : '')) :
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
      const data = await load('data/media-sources.json');
      if (data.schema !== 'ose.media/1') throw Error();
      const priority = a => Number(a.id === selectedId) * 4 + Number(a.modules.includes(moduleId)) * 2 + Number(!!a.hosted_previews);
      data.albums.sort((a,b) => priority(b) - priority(a));
      const selected = data.albums.find(a => a.id === selectedId);
      if (selected && !query.value) query.value = selected.title;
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
