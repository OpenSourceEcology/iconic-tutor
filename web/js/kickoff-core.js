// The kickoff tutor runs in any chatbot. This file writes the prompt, reads the draft back and makes the wiki text.
import {literal, sourceURL} from './contribute-core.js';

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

export function promptFor(item, measured = {}) {
  const rows = (item.measure || []).map(m => {
    const value = inches(measured[m.id]);
    return `- ${m.label}: ${value === null ? 'NOT MEASURED YET' : value + ' in, measured by this person'}. How: ${m.how}`;
  });
  const about = item.id.startsWith('ICHL-') ? `${item.id} ${item.name}` : item.name;
  return [
    `You are helping one person add something useful to the Open Source Ecology (OSE) wiki. OSE publishes open designs for houses and machines so anyone can build them. The subject is: ${about}.`,
    ...(item.about ? [item.about] : []), ...(item.job ? ['The task: ' + item.job] : []),
    '', 'WHAT OSE HAS (each with its source)',
    ...(item.known.length ? item.known.map(k => `- ${k.text} [${k.source.title}: ${k.source.url}]`) : ['- Nothing with a source yet.']),
    ...(rows.length ? ['', 'SIZES TO MEASURE ON THE REAL PART', ...rows] : []),
    '', 'WHAT IS MISSING', ...item.open.map(q => '- ' + q),
    '', 'HOW TO RUN THE CONVERSATION',
    '1. Say in two short sentences what this thing is and what is missing. Then ask what the person has: the real part, a build they worked on, photos, or nothing yet.',
    '2. Pick the missing item that fits what they have. If they have nothing yet, pick one they can answer by looking around at home or by reading one of the sources above.',
    '3. Ask one question at a time, in plain words. Explain a building term the first time you use it. When a size is needed, say exactly where to put the tape or caliper.',
    '4. Never supply a size, price, fact or source yourself, and never fill a gap with a typical value. If the person is unsure, record it as an open question. If they do not say how or where they measured, ask; do not assume.',
    '5. If an answer disagrees with what OSE has, tell them, ask them to check once more, and keep both.',
    '6. This is a drawing and documentation task. If the person wants to work on live wiring, gas or a structure that is holding a load, tell them to stop and get a qualified person.',
    '7. After about five answers, or when they want to stop, read the answers back and ask what to fix. Ask what name to show on the public wiki. A nickname is fine.',
    '8. Then write the draft in exactly this form, one item per line, using only what the person told you. Do not repeat what OSE already has. Leave out lines you do not need.',
    '', START, 'ABOUT: ' + about, 'BY: name to show',
    'MEASURED: the size and what it is | how: tool used and on which part',
    'SEEN: what they saw | where: which build, place or photo',
    'SOURCE: what the source says | link: https://address',
    'OPINION: a suggestion', 'OPEN: a question nobody has answered yet', END,
    '', 'Start now with step 1.',
  ].join('\n');
}

// Chatbots add bullets, bold and code fences. Read past those. Report a line that cannot be read; never drop it quietly.
export function readDraft(text) {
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
    const m = /^([A-Za-z]+)\s*:\s*(.*)$/.exec(line), kind = m?.[1].toUpperCase();
    if (kind === 'ABOUT') { draft.about = m[2].slice(0, 200); continue; }
    if (kind === 'BY') { draft.by = m[2].slice(0, 100); continue; }
    if (!Object.hasOwn(KINDS, kind || '')) { say(`This line was not understood: “${line.slice(0, 120)}”`); continue; }
    const {needs, ask} = KINDS[kind];
    const parts = needs ? new RegExp(`^(.*?)\\s*\\|\\s*${needs}\\s*:\\s*(.*)$`, 'i').exec(m[2]) : null;
    const row = {kind, text: (parts ? parts[1] : m[2]).trim().slice(0, 1500), proof: (parts ? parts[2] : '').trim().slice(0, 1000)};
    const quote = `“${row.text.slice(0, 80)}”`;
    if (!row.text) continue;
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

export function wikitext(item, draft) {
  if (draft.problems.length) throw Error(draft.problems.join(' '));
  const lines = ['== Contribution: ' + literal(item.name) + ' ==', "'''From''' " + literal(draft.by) + '. For review.'];
  for (const [kind, {label}] of Object.entries(KINDS)) {
    const rows = draft.rows.filter(r => r.kind === kind);
    if (!rows.length) continue;
    lines.push('', "'''" + label + "'''");
    for (const r of rows) lines.push('* ' + literal(r.text) + (!r.proof ? '' : kind === 'SOURCE' ? ' [' + r.proof + ' Source]' : ' (' + literal(r.proof) + ')'));
  }
  return [...lines, '', '~~~~'].join('\n');
}

export const talkURL = item => 'https://wiki.opensourceecology.org/index.php?title=' +
  encodeURIComponent('Talk:' + item.wiki_page.replace(/ /g, '_')) + '&action=edit&section=new';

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
