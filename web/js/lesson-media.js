// The catalog points to candidate sources. Only locally reviewed frames have previews.
import {sourceURL} from './contribute-core.js';

const node = (tag, textContent, attrs = {}) => Object.assign(document.createElement(tag), {textContent}, attrs);
const external = (title, href) => node('a', title, {href, target: '_blank', rel: 'noopener noreferrer'});
const read = name => fetch('data/' + name + '.json').then(r => r.ok ? r.json() : null).catch(() => null);
let catalog, evidence;
export const loadCatalog = () => catalog ??= read('media-sources');
export const albums = data => [...data.albums, ...(data.supplements || [])];
export const sources = data => [...albums(data), ...data.resources].filter(row => sourceURL(row.url));
export const taskFor = (row, id) => row.module_tasks?.[id] || row.task;
export const machineFrames = name => frameList('machines', name);
export const buildFrames = id => frameList('modules', id);
async function frameList(group, id) {
  const index = await (evidence ??= read('build-evidence'));
  return (index?.[group]?.[id] || []).filter(row =>
    sourceURL(row.source) && /^data\/[\w./-]+\.(jpe?g|png|webp)$/i.test(row.src) && !row.src.includes('..'));
}

function view(frame) {
  if (frame.kind !== 'video') return 'Open photo source';
  const sec = Math.floor(frame.time_seconds);
  return Number.isFinite(sec) ? 'Watch at ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : 'Open video';
}

// Use the same source ID in kickoff, the lesson, and the gallery. In Coach a
// citation is added to field notes only after an explicit click.
export async function lessonMedia(host, id, {framesOnly = false, citationButton, chosen, onChoose} = {}) {
  if (!host) return;
  host.hidden = true;
  host.replaceChildren();
  host.dataset.module = id;
  if (!/^ICHL-\d{3}$/.test(id)) return;
  const [frames, data] = await Promise.all([buildFrames(id), framesOnly ? null : loadCatalog()]);
  if (host.dataset.module !== id) return; // Another module opened during the fetch.
  const matches = data ? sources(data).filter(a => a.modules?.includes(id)) : [];
  if (!frames.length && !matches.length) return;
  const action = row => {
    const citation = [row.title, row.kind === 'video' ? view(row) : '', row.source || row.url].filter(Boolean).join(' · ');
    const links=node('div','',{className:'frame-actions'});
    const target=new URLSearchParams({about:id,...(row.src?{frame:row.src}:{album:row.id})});
    links.append(node('a','Document or improve',{href:'contribution.html?'+target}));
    if (citationButton) {
      links.prepend(citationButton('Cite in field notes', citation));
      return links;
    }
    if (onChoose) {
      const selected = row === chosen;
      links.prepend(node('button', selected ? 'Remove from prompt' : 'Use in prompt', {
        type: 'button', onclick: () => onChoose(selected ? null : row)
      }));
      return links;
    }
    links.prepend(node('a', 'Use in kickoff', {href: 'kickoff.html?' + target + '#see-h'}));
    return links;
  };
  host.append(node('h3', 'Compare with a build · ' + id),
    node('p', 'Check the build and revision. Cite what you can see and flag any missing measurement.'));
  if (frames.length) {
    const strip = node('div', '', {className:'build-frames'});
    for (const frame of frames) {
      const figure = node('figure', '');
      const img = external('', frame.src);
      img.append(node('img', '', {alt: frame.alt || frame.title, src: frame.src, loading: 'lazy'}));
      const caption = node('figcaption', '');
      caption.append(node('strong', frame.title), node('span', frame.task),
        external(view(frame), sourceURL(frame.source)), node('small', frame.credit), action(frame));
      figure.append(img, caption);
      strip.append(figure);
    }
    host.append(strip);
  }
  for (const row of matches) {
    const line = node('div', '', {className:'build-source'});
    const title = external(row.title, sourceURL(row.url));
    const info = node('div', '');
    info.append(title, node('span', taskFor(row, id)));
    if (row.hosted_previews) {
      info.append(node('a', row.public_previews ? 'Review public photos' : 'Open workshop previews',
        {href:'evidence.html?about=' + id + '&album=' + row.id + '#media'}));
    }
    line.append(info, action(row));
    host.append(line);
  }
  if (citationButton) host.append(node('a', 'Review evidence for ' + id, {href:'evidence.html?about=' + id + '#media'}));
  host.hidden = false;
}
