function element(tag, text) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
}

function directory(id, index) {
  const learning = id === 'learning';
  const target = document.getElementById(id);
  const filters = element('div');
  filters.className = 'source-filters';
  const search = element('input');
  search.type = 'search';
  search.placeholder = learning ? 'Try “plumbing” or “teaching”' : 'Try “plumbing” or “SH4”';
  search.setAttribute('aria-label', learning ? 'Search learning resources' : 'Search source libraries');
  const group = element('select');
  group.setAttribute('aria-label', learning ? 'Learning topic' : 'Library category');
  group.add(new Option(learning ? 'All topics' : 'All categories', ''));
  for (const value of new Set(index.items.map(item=>item.group))) group.add(new Option(value, value));
  filters.append(search, group);
  const short = element('input');
  short.type = 'checkbox';
  if (learning) {
    const label = element('label');
    label.append(short, ' Short pages (under 100 words)');
    filters.append(label);
  }
  const count = element('p');
  count.setAttribute('role', 'status');
  const list = element('ul');
  list.className = 'source-list';
  const more = element('button', 'Show all matches');
  const source = element('a', 'OSE wiki · revision ' + index.revision);
  source.href = 'https://wiki.opensourceecology.org/index.php?oldid=' + index.revision;
  target.append(filters, count, list, more, source);
  function render(all = false) {
    const query = search.value.trim().toLowerCase();
    const rows = index.items.filter(item => (!short.checked || item.words < 100) &&
      (!group.value || group.value === item.group) &&
      (item.title + ' ' + item.group).toLowerCase().includes(query));
    const shown = rows.slice(0, all ? rows.length : 6);
    count.textContent = rows.length ? 'Showing ' + shown.length + ' of ' + rows.length + ' matches' : 'No matches. Try a broader search.';
    more.hidden = shown.length === rows.length;
    list.replaceChildren(...shown.map(item => {
      const row = element('li');
      const a = element('a', item.title);
      a.href = item.url;
      const meta = [item.group];
      if (item.words != null) meta.push(item.words + ' words', item.links + ' external links');
      row.append(a, element('small', meta.join(' · ')));
      return row;
    }));
  }
  filters.oninput = () => render();
  more.onclick = () => render(true);
  render();
}

export async function showSources() {
  const data = await (await fetch('data/coach/ose-index.json')).json();
  for (const id of ['libraries', 'learning']) directory(id, data[id]);
}
