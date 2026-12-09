const $ = id => document.getElementById(id);

export function sendPartNotes(workshop, context, notes) {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = new URL('/part-note-handoff',workshop).href;
  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'draft';
  input.value = JSON.stringify({...context,notes});
  form.append(input);
  document.body.append(form);
  form.submit();
  form.remove();
}

export function partNoteImport(params) {
  const token = params.get('handoff');
  if (!/^[0-9a-f]{32}$/.test(token || '')) return null;
  const key = 'ose-part-handoff/'+token;
  let incoming;
  try { incoming = JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
  if (!incoming || incoming.part !== params.get('part') || !incoming.notes) return null;
  let preview = '', choices = [];
  const element = (tag,text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  function dismiss() {
    incoming = null;
    sessionStorage.removeItem(key);
    const url = new URL(location.href);
    url.searchParams.delete('handoff');
    history.replaceState(null,'',url);
    $('import-notes').hidden = true;
  }
  function selected() {
    const result = {notes:{},lesson_notes:{}};
    for (const {select,lesson,saved,text} of choices) {
      if (select.value === 'skip') continue;
      result[lesson.workstream ? 'notes' : 'lesson_notes'][lesson.id] =
        select.value === 'append' ? saved+'\n\n'+text : text;
    }
    return result;
  }
  function update(account,project,lessons,drafts) {
    if (!incoming) return;
    if (account && incoming.account && incoming.account !== account) { dismiss(); return; }
    if (account && !incoming.account) {
      incoming.account = account;
      sessionStorage.setItem(key,JSON.stringify(incoming));
    }
    $('import-notes').hidden = false;
    const match = project?.module_id === incoming.part &&
      (project.part?.used_in || '') === (params.get('used_in') || '') &&
      (project.part?.reference || '') === (params.get('reference') || '');
    if (!account || !match) {
      preview = ''; choices = []; $('import-rows').replaceChildren();
      $('apply-notes').hidden = true;
      $('review-notes').hidden = !account;
      $('import-context').textContent = !account ? 'Sign in with your invitation to review your notes for '+incoming.part+'.' :
        project ? 'Open the matching part project to review these notes.' :
        'Open or create your '+incoming.part+' project to compare its notes.';
      return;
    }
    const identity = JSON.stringify([project.id,project.version,drafts]);
    if (identity === preview) return;
    preview = identity; choices = [];
    $('review-notes').hidden = true;
    $('import-rows').replaceChildren();
    $('import-context').textContent = project.name+' · revision '+project.version+'. Choose the notes to save. Skipped notes stay in the public walkthrough.';
    for (const lesson of lessons) {
      const text = incoming.notes[lesson.id];
      if (!text) continue;
      const saved = (lesson.workstream ? project.notes : project.lesson_notes)?.[lesson.id] || '';
      const field = document.createElement('fieldset');
      field.append(element('legend',lesson.title));
      const select = document.createElement('select');
      select.setAttribute('aria-label',lesson.title+' import action');
      select.add(new Option('Skip this note','skip'));
      if (saved === text || saved.endsWith('\n\n'+text)) {
        field.append(element('p','Already in your project.'));
      } else if (drafts[lesson.id] !== undefined && drafts[lesson.id] !== saved) {
        field.append(element('p','Save your workshop field note for this lesson first, then review the import.'));
      } else {
        if (saved) field.append(element('strong','Current project note'),element('pre',saved));
        field.append(element('strong','From your walkthrough'),element('pre',text));
        if (saved && [...(saved+'\n\n'+text)].length <= 8000)
          select.add(new Option('Append to the current note','append'));
        select.add(new Option(saved ? 'Replace the current note' : 'Add to project','add'));
        select.value = saved ? 'skip' : 'add';
        field.append(select);
        choices.push({select,lesson,saved,text});
        select.onchange = syncButton;
      }
      $('import-rows').append(field);
    }
    $('apply-notes').hidden = false;
    syncButton();
  }
  function syncButton() {
    $('apply-notes').disabled = !choices.some(row=>row.select.value !== 'skip');
  }
  return {update,selected,dismiss};
}
