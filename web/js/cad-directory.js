// The catalog contains public source pages. No CAD runs in the browser.
let index;
export function loadCad() {
  return index ||= fetch('data/coach/cad-sources.json').then(response => {
    if (!response.ok) throw new Error('CAD index unavailable');
    return response.json();
  });
}

function fold(text) {
  return text.toLowerCase().replace(/[^a-z0-9]/g,'');
}
export async function setupCad(onPick) {
  const rows = await loadCad();
  const $ = id => document.getElementById(id);
  const search = $('cad-search'), format = $('cad-format'), group = $('cad-group');
  for (const [el,key] of [[format,'format'],[group,'library']]) {
    for (const value of [...new Set(rows.map(row => row[key]))].sort()) el.add(new Option(value,value));
  }
  const limit = 8;
  let offset = 0;
  function render() {
    const terms = search.value.split(/\s+/).map(fold).filter(Boolean);
    const matches = rows.filter(row => (!format.value || format.value === row.format) &&
      (!group.value || group.value === row.library) &&
      terms.every(word => fold(row.name + ' ' + row.library).includes(word)));
    $('cad-count').textContent = matches.length ?
      (offset+1) + '–' + Math.min(offset+limit,matches.length) + ' of ' + matches.length.toLocaleString('en-US') + ' files' :
      'No matches. Try a shorter name or clear the filters.';
    $('cad-prev').disabled = offset === 0;
    $('cad-next').disabled = offset + limit >= matches.length;
    $('cad-list').replaceChildren(...matches.slice(offset,offset+limit).map(row => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = row.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = row.name + ' ↗';
      const meta = document.createElement('small');
      meta.textContent = row.format + ' · ' + row.library + ' · ' + row.sha256.slice(0,10);
      const button = document.createElement('button');
      button.textContent = 'Use as source';
      button.setAttribute('aria-label','Use as source for a new record · ' + row.name);
      button.onclick = () => onPick(row);
      li.append(a,meta,button);
      return li;
    }));
  }
  $('cad-filters').oninput = () => { offset = 0; render(); };
  $('cad-clear').onclick = () => { search.value = group.value = format.value = ''; offset = 0; render(); search.focus(); };
  for (const [id,delta] of [['cad-prev',-limit],['cad-next',limit]]) {
    $(id).onclick = () => {
      offset += delta;
      render();
      $('cad-count').focus();
    };
  }
  render();
}
