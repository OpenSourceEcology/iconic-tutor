// Part and drawing files come from other people. Keep only known fields, with known types.
const VIEWS = {front: ['X', 'Z'], side: ['Y', 'Z'], top: ['X', 'Y']};
const words = (value, limit) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, limit) : '';

// The browser's own parser decides what a link is. Pages in this folder are allowed by file name.
export function safeLink(url) {
  if (typeof url !== 'string') return null;
  if (/^[\w-]+\.html(?:[?#][\w=&.%-]*)?$/.test(url)) return url;
  try { const link = new URL(url); return ['http:', 'https:'].includes(link.protocol) ? link.href : null; } catch { return null; }
}

// Returns a rebuilt drawing, or null when the file is not a drawing.
export function cleanDrawing(data) {
  if (data?.schema !== 'ose.drawing/1' || !Array.isArray(data.dimensions) || data.dimensions.length > 500) return null;
  const seen = new Set(), dimensions = [], title = data.title || {};
  for (const row of data.dimensions) {
    const value = row?.value, id = `d${dimensions.length + 1}`;
    if (!row || !Object.hasOwn(VIEWS, row.view) || typeof value !== 'number' || !Number.isFinite(value) || value <= 0) continue;
    const kept = {id, view: row.view, kind: row.kind, value};
    if (row.kind === 'linear') {
      if (!VIEWS[row.view].includes(row.axis) || !words(row.from, 120) || !words(row.to, 120) || row.from === row.to) continue;
      const place = Number.isInteger(row.place) ? Math.min(Math.max(row.place, 1), 40) : 1;
      Object.assign(kept, {axis: row.axis, from: words(row.from, 120), to: words(row.to, 120), place});
    } else if (row.kind === 'size') {
      if (!words(row.size, 120)) continue;
      const covers = (Array.isArray(row.covers) ? row.covers : []).map(id => words(id, 120)).filter(Boolean).slice(0, 200);
      Object.assign(kept, {size: words(row.size, 120), covers: covers.length ? covers : [words(row.size, 120)]});
    } else continue;
    if (words(row.reason, 200)) kept.reason = words(row.reason, 200);
    const key = JSON.stringify({...kept, id: 0}); if (seen.has(key)) continue;
    seen.add(key); dimensions.push(kept);
  }
  return {schema: 'ose.drawing/1', part_id: words(data.part_id, 120), units: data.units === 'mm' ? 'mm' : 'in',
    title: {name: words(title.name, 120), drawn_by: words(title.drawn_by, 60), date: /^\d{4}-\d{2}-\d{2}$/.test(title.date) ? title.date : '', revision: words(title.revision, 12) || 'A'},
    views: Object.keys(VIEWS), dimensions, notes: (Array.isArray(data.notes) ? data.notes : []).map(note => words(note, 300)).filter(Boolean).slice(0, 20)};
}

// Puts a generated sheet in a document as inert drawing elements.
export function sheetElement(svg, page) {
  const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
  if (root.localName !== 'svg') throw new Error('The sheet could not be drawn.');
  for (const node of [root, ...root.querySelectorAll('*')]) {
    if (['script', 'foreignobject', 'iframe', 'image', 'use', 'a', 'animate', 'set'].includes(node.localName.toLowerCase())) { node.remove(); continue; }
    for (const {name} of [...node.attributes]) if (/^on|href$/i.test(name)) node.removeAttribute(name);
  }
  return page.importNode(root, true);
}
