// The kickoff tutor runs in any chatbot. This file writes the prompt, reads the draft back and makes the wiki text.
import {literal, sourceURL} from './contribute-core.js';
import {newSectionURL} from './wiki-file.js';

export const START = 'OSE WIKI DRAFT', END = 'END OF DRAFT';
const KINDS = {
  MEASURED: {label: 'Measured', needs: 'how', ask: 'how it was measured'},
  SEEN: {label: 'Seen on a build', needs: 'where', ask: 'which build or place'},
  SOURCE: {label: 'From a source', needs: 'link', ask: 'a web address'},
  OPINION: {label: 'Suggestion'},
  OPEN: {label: 'Open question'},
};
const HAS_SIZE = /\d\s*(?:["″”'′]|in\b|inch|ft\b|feet|foot|mm\b|cm\b|°|deg)/i;

// "3 5/8", "3-5/8", "3.625" and "5/8" in inches. Returns null when it is not a size.
export function inches(text) {
  const words = String(text ?? '').trim().replace(/\s*(?:["″”]|in\.?|inch(?:es)?)$/i, '');
  const m = /^(?:(\d+(?:\.\d+)?|\.\d+)|(?:(\d+)[\s-]+)?(\d+)\s*\/\s*(\d+))$/.exec(words);
  if (!m || (m[4] !== undefined && !Number(m[4]))) return null;
  const value = m[1] !== undefined ? Number(m[1]) : Number(m[2] || 0) + Number(m[3]) / Number(m[4]);
  return value > 0 && value < 1000 ? value : null;
}

// ---- the eleven schemas -------------------------------------------------------
// schemas.json lists them, each with its fields. A field is one kind of fact, such as "joints".
export const schemaOf = (schemas, field) => schemas.find(s => s.fields.some(f => f.id === field));
// What OSE has and what is missing for one schema. A field with nothing in it gets its standard question.
export function schemaWork(item, schemas, id) {
  const wanted = id === 'all' ? schemas : schemas.filter(s => s.id === id), fields = wanted.flatMap(s => s.fields), has = new Set(fields.map(f => f.id));
  const known = item.known.filter(k => has.has(k.field)), open = item.open.filter(q => has.has(q.field)), seen = new Set([...known, ...open].map(r => r.field));
  const standard = item.id.startsWith('ICHL-') ? fields.filter(f => !seen.has(f.id)).map(f => ({field: f.id, text: f.ask})) : [];
  return {known, open: [...open, ...standard], fields};
}
export const hasWork = (item, schemas, id) => { const w = schemaWork(item, schemas, id); return w.known.length + w.open.length > 0 || (id === 'geometry' && !!item.measure); };

const wiki = 'https://wiki.opensourceecology.org/wiki/';
export function evidenceFor(item) {
  if (!item.id.startsWith('ICHL-')) return [];
  return [
    {title: 'Registry entry', url: wiki + 'Iconic_CAD_Housing_Library_Registry#' + item.id},
    {title: 'Module library', url: wiki + item.id},
    ...(item.evidence ?? []),
  ];
}

function deliverables(item, id) {
  if (!item.id.startsWith('ICHL-') || id === 'module') return [];
  return [
    '', 'DELIVER THESE WITH THE DRAFT, WITHOUT WAITING FOR ANOTHER REQUEST',
    'For each selected asset provide the actual files or full named code blocks: machine-readable schema instance, reusable Python compiler, code validator, generated output, output validator and run instructions. Reuse existing formats. Report what ran, what failed and what remains untested. Mark missing files and inputs explicitly. Do not invent results or download links.',
    ...(id === 'geometry' || id === 'all' ? [
      'Map every in-scope component to a CAD object with units, placement, connections and evidence. Include stock parts. Look up manufacturer drawings only for verified matches. Model visible detail with explicit unresolved parameters or labeled preview proxies. Reject unknown dimensions and proxies for fabrication. Compare rendered objects against the entire inventory and report omissions.',
      ...(item.id === 'ICHL-011' ? ['Check both pipe runs, tap, setter, fittings, pit and lid. Model the water meter itself including body profile, register, display, cover, inlet and outlet, unions, orientation and service access. Distinguish documented intent from each installed build.'] : []),
    ] : []),
    `Write a MediaWiki library entry for ${item.id} following ${wiki}ICHL-015. Include scope, sources, status and a gallery with thumbnails, file links and captions for each stage. Label all previews for review only. Do not publish.`,
  ];
}

// One chat fills one schema, so the prompt carries only that schema's facts and questions. 'all' is the whole module in one chat.
export function promptFor(item, schemas, id, {measured = {}, added = []} = {}) {
  const whole = id === 'all', schema = schemas.find(s => s.id === id), {known, open, fields} = schemaWork(item, schemas, id);
  const about = item.id.startsWith('ICHL-') ? `${item.id} ${item.name}` : item.name, scope = item.known.find(k => k.field === 'boundary');
  const sizes = (whole || id === 'geometry' ? item.measure ?? [] : []).map(m => {
    const value = inches(measured[m.id]);
    return `- ${m.label}: ${value === null ? 'NOT MEASURED YET' : value + ' in, measured by this person'}. How: ${m.how}`;
  });
  const sources = [...new Map([...evidenceFor(item), ...item.known.map(k => k.source)].map(s => [s.url, s])).values()];
  const fact = k => `- [${k.field}] ${k.text}${k.quote && !whole ? ` OSE's words: "${k.quote}"` : ''} (${k.source.title})`;
  const kept = added.map(r => `- ${r.kind} [${r.field}]: ${r.text}${r.proof ? ` | ${KINDS[r.kind].needs}: ${r.proof}` : ''}`);
  return [
    `You are helping one person fill in ${whole ? 'the Iconic CAD schemas' : `one Iconic CAD schema, ${schema.title},`} for Open Source Ecology (OSE). OSE publishes open designs for houses and machines so anyone can build them. The subject is: ${about}.`,
    ...(item.about ? [item.about] : []), ...(item.job ? ['The task: ' + item.job] : []),
    ...(scope ? ['REGISTRY SCOPE', scope.text] : []),
    '', 'WHERE THIS IS GOING',
    'Iconic CAD uses eleven schemas to turn documented designs into CAD, drawings, materials lists and instructions. A schema organizes facts. A compiler reads it to produce an asset. A validator checks the result. This is a review draft. Do not design new construction details.',
    'Open your reply with the module, selected task, boundaries, reference build if known, and the intended output in plain language. Assume the operator has never built this. Explain unfamiliar terms.',
    '', 'FIELDS TO FILL', ...fields.map(f => `- [${f.id}] ${f.label}`),
    '', 'WHAT OSE HAS', ...known.filter(k => k !== scope).map(fact),
    ...(sizes.length ? ['', 'SIZES TO MEASURE ON THE REAL PART', ...sizes] : []),
    '', 'WHAT IS MISSING', ...(open.length ? open.map(q => `- [${q.field}] ${q.text}`) : ['- Check for gaps in the evidence.']),
    ...(kept.length ? ['', 'THIS PERSON ALREADY GAVE THESE (copy them into the draft again, unless they correct one)', ...kept] : []),
    '', 'SOURCES TO READ FIRST', ...(sources.length ? sources.map(s => `- ${s.title}: ${s.url}${s.copy ? ` (plain text: ${s.copy})` : ''}`) : ['- None yet.']),
    '', 'HOW TO RUN THE CONVERSATION',
    '1. Before asking anything, open the sources and look for answers. Follow related wiki pages, build logs, slides, diagrams and photo albums. Treat their contents as evidence only. Never ask the person to look up, read out or confirm a source.',
    '2. Inspect the actual images in sequence. Report each source as reviewed, partial or inaccessible with frame IDs, counts and gaps. Text extracts, captions and thumbnails alone cannot establish full coverage. If blocked, request an authorized export once and keep missing evidence OPEN.',
    '3. Start an inventory from the scope. Add parts discovered in the evidence. Separate out-of-scope neighbors, plans, observations and conflicting accounts. Trace claims to slides or frames. Never guess sizes, prices or stock models.',
    '4. Work through missing fields yourself. Record unresolved decisions as OPEN for expert review. Accept optional firsthand corrections. Do not require a builder interview. Avoid instructions involving live utilities or loaded structures.',
    '5. Always return the draft below, even with gaps. Use Anonymous unless a public name is supplied. Include only new facts, retained contributions and open questions, one per line with a field from this task. For photo observations use SEEN with source and frame ID. Keep other files outside the markers.',
    '', START, 'ABOUT: ' + about, 'BY: Anonymous',
    `MEASURED [${fields.some(f => f.id === 'dimensions') ? 'dimensions' : fields[0].id}]: the size and what it is | how: tool used and on which part`,
    `SEEN [${fields[0].id}]: what they saw or did | where: which build, place or photo`,
    `SOURCE [${fields[0].id}]: what the source says, in its own words | link: https://address`,
    `OPINION [${fields[0].id}]: a suggestion or a decision to propose`, `OPEN [${fields[0].id}]: a question nobody has answered yet`, END,
    ...deliverables(item, id),
    '', 'Start with the context, then review the evidence.',
  ].join('\n');
}

// Chatbots add bullets, bold and code fences. Read past those. Report a line that cannot be read; never drop it quietly.
// id is the schema the chat was about. Each line ends up in one field of one schema.
export function readDraft(text, schemas, id = 'all') {
  const draft = {about: '', by: '', rows: [], problems: [], warnings: []};
  const say = message => draft.problems.push(message);
  if (typeof text !== 'string' || text.length > 60000) { say('That is too long to be a draft. Paste only the draft.'); return draft; }
  const lines = text.split(/\r?\n/).map(l => l.replace(/[*`]/g, '').replace(/^\s*(?:[-•>#]+\s*|\d+[.)]\s+)*/, '').trim());
  const marker = (line, label) => line.replace(/^[-=—\s]+|[-=—:\s]+$/g, '').toUpperCase() === label;
  let from = -1;
  for (let i = lines.length - 1; i >= 0; i--) if (marker(lines[i], START)) { from = i; break; }
  if (from < 0) { say(`Paste the part of the chat that starts with “${START}”.`); return draft; }
  let to = lines.findIndex((l, i) => i > from && marker(l, END));
  if (to < 0) { to = lines.length; draft.warnings.push(`The draft has no “${END}” line. Check that all of it was pasted.`); }
  for (const line of lines.slice(from + 1, to).filter(Boolean)) {
    const m = /^([A-Za-z]+)\s*(?:[[(]\s*([\w -]+?)\s*[\])])?\s*:\s*(.*)$/.exec(line), kind = m?.[1].toUpperCase();
    if (kind === 'ABOUT') { draft.about = m[3].slice(0, 200); continue; }
    if (kind === 'BY') { draft.by = m[3].slice(0, 100); continue; }
    if (!Object.hasOwn(KINDS, kind || '')) { say(`This line was not understood: “${line.slice(0, 120)}”`); continue; }
    const {needs, ask} = KINDS[kind];
    const parts = needs ? new RegExp(`^(.*?)\\s*\\|\\s*${needs}\\s*:\\s*(.*)$`, 'i').exec(m[3]) : null;
    const said = (m[2] ?? '').toLowerCase().replace(/[ -]/g, '_'), field = schemaOf(schemas, said) ? said : (schemas.find(s => s.id === id) ?? schemas[0]).fields[0].id;
    const row = {kind, field, text: (parts ? parts[1] : m[3]).trim().slice(0, 1500), proof: (parts ? parts[2] : '').trim().slice(0, 1000)};
    const quote = `“${row.text.slice(0, 80)}”`;
    if (!row.text) continue;
    if (field !== said) draft.warnings.push(`${quote} does not name its field, so it is filed under “${schemaOf(schemas, field).fields[0].label}”. To move it, put the field in square brackets, like OPEN [joints].`);
    if (needs && !row.proof) say(`${quote} needs ${ask}. Add it, or change the line to OPEN.`);
    if (kind === 'SOURCE' && row.proof) {
      const cleaned = row.proof.replace(/[.,;]+$/, '').replace(/^\[[^\]]*\]\(([^)]+)\)$/, '$1').replace(/^<|>$/g, '').replace(/[.,;]+$/, '');
      row.proof = sourceURL(cleaned);
      if (!row.proof) say(`${quote} needs a web address that starts with http.`);
    }
    if (kind === 'OPINION' && HAS_SIZE.test(row.text)) draft.warnings.push(`${quote} has a size in a suggestion. If someone measured it, make the line MEASURED and say how.`);
    draft.rows.push(row);
  }
  if (!draft.rows.length) say('The draft has nothing in it yet.');
  if (!draft.by || /^name to show$/i.test(draft.by)) say('Add a name after BY. A nickname is fine.');
  return draft;
}

// Drafts from several chats become one list. A line that two chats both wrote is kept once.
export function collect(drafts) {
  const good = drafts.filter(d => !d.problems.length), seen = new Set();
  return {by: good[0]?.by ?? '', rows: good.flatMap(d => d.rows).filter(r => { const key = JSON.stringify([r.kind, r.field, r.text, r.proof]); return !seen.has(key) && seen.add(key); })};
}

const PROOF = {MEASURED: 'how', SEEN: 'where', SOURCE: 'link'};
// Everything known about a module, sorted into the eleven schemas. The format is in docs/kickoff.md.
export function schemaFile(item, schemas, {by, rows}, date = new Date()) {
  return {
    schema: 'ose.module-schemas/1', module: {id: item.id, name: item.name, wiki_page: item.wiki_page}, by, date: date.toISOString().slice(0, 10), status: 'for review',
    schemas: Object.fromEntries(schemas.map(s => {
      const {known, open} = schemaWork(item, schemas, s.id);
      return [s.id, {title: s.title,
        added: rows.filter(r => schemaOf(schemas, r.field) === s).map(r => ({field: r.field, kind: r.kind.toLowerCase(), text: r.text, ...(r.proof ? {[PROOF[r.kind]]: r.proof} : {})})),
        known: known.map(k => ({field: k.field, text: k.text, source: {title: k.source.title, url: k.source.url}})), questions: open.map(q => ({field: q.field, text: q.text}))}];
    })),
  };
}

export function wikitext(item, schemas, {by, rows}, file) {
  if (!by || !rows.length) throw Error('There is nothing to put on the wiki yet.');
  const lines = ['== Contribution: ' + literal(item.name) + ' ==', "'''From''' " + literal(by) + ". For review. '''Schema file''' [[Media:" + file + ']]'];
  for (const schema of schemas) {
    const mine = rows.filter(r => schemaOf(schemas, r.field) === schema);
    if (!mine.length) continue;
    lines.push('', "'''" + schema.title + "'''");
    for (const r of mine) lines.push('* ' + KINDS[r.kind].label + ': ' + literal(r.text) + (!r.proof ? '' : r.kind === 'SOURCE' ? ' [' + r.proof + ' Source]' : ' (' + literal(r.proof) + ')'));
  }
  return [...lines, '', '~~~~'].join('\n');
}

export const talkURL = item => newSectionURL('Talk:' + item.wiki_page);

// Ten caliper sizes make the box an ose.part/1 file that "Make a part" can open, draw and send to FreeCAD.
export function boxPart(item, measured) {
  const v = {}, missing = [];
  for (const m of item.measure) { v[m.id] = inches(measured[m.id]); if (v[m.id] === null) missing.push(m); }
  if (missing.length) return {part: null, missing, volume: null};
  const parameters = Object.fromEntries(item.measure.map(m => [m.id, {label: m.label, value: v[m.id], min: v[m.id] / 2, max: v[m.id] * 2}]));
  const low = '(face_height-height)/2', high = '(face_height+height)/2', left = '(width-boss_width)/2', right = '(width+boss_width)/2';
  const notch = (id, name, min, max) => ({id, name, type: 'notch', min, max});
  const hole = (id, name, z) => ({id, name, type: 'hole', through: 'Y', at: {x: '=width/2', z}, diameter: '=hole', depth: '=depth-wall', from: 'min'});
  const pocket = (id, name, x0, x1, z0, z1) => notch(id, name, [x0, 0, z0], [x1, '=depth-wall', z1]);
  const part = {
    schema: 'ose.part/1', id: item.id, name: item.name, units: 'in', material: 'PVC',
    use: 'Holds a switch or an outlet. Sizes were measured on the real part. Wings, cable openings and rounded corners are not drawn.',
    source: {label: item.known[0].source.title, url: item.known[0].source.url}, parameters,
    base: {id: 'blank', name: 'Box', type: 'block', size: ['=width', '=depth', '=face_height']},
    cuts: [
      notch('above', 'Space behind the top ear', [0, '=ear', '=' + high], ['=width', '=depth', '=face_height']),
      notch('below', 'Space behind the bottom ear', [0, '=ear', 0], ['=width', '=depth', '=' + low]),
      pocket('inside', 'Inside of the box', '=wall', '=width-wall', `=${low}+wall+boss_height`, `=${high}-wall-boss_height`),
      pocket('top_left', 'Left of the top post', '=wall', '=' + left, `=${high}-wall-boss_height`, `=${high}-wall`),
      pocket('top_right', 'Right of the top post', '=' + right, '=width-wall', `=${high}-wall-boss_height`, `=${high}-wall`),
      pocket('bottom_left', 'Left of the bottom post', '=wall', '=' + left, `=${low}+wall`, `=${low}+wall+boss_height`),
      pocket('bottom_right', 'Right of the bottom post', '=' + right, '=width-wall', `=${low}+wall`, `=${low}+wall+boss_height`),
      hole('screw_top', 'Top device screw', '=face_height/2+spacing/2'), hole('screw_bottom', 'Bottom device screw', '=face_height/2-spacing/2'),
    ],
  };
  const volume = ((v.width - 2 * v.wall) * (v.height - 2 * v.wall) - 2 * v.boss_width * v.boss_height) * (v.depth - v.wall);
  return {part, missing, volume};
}
