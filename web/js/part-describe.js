// "Describe a part": a student's words become a draft, then an ose.part/1 part (docs/part-format.md).
// Works offline. The draft holds only numbers the student gave; actual lumber sizes and
// formulas are worked out from it. scripts/part_describe.py reads the same draft.

export const LUMBER = {};
const WIDTHS = {2: 1.5, 3: 2.5, 4: 3.5, 6: 5.5, 8: 7.25, 10: 9.25, 12: 11.25};
for (const [t, actual] of [[1, 0.75], [2, 1.5]]) for (const [w, width] of Object.entries(WIDTHS)) LUMBER[`${t}x${w}`] = [actual, width];
LUMBER['4x4'] = [3.5, 3.5];

// ---- numbers ----
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const PARTS = {half: 2, halves: 2, quarter: 4, quarters: 4, fourth: 4, fourths: 4, eighth: 8, eighths: 8, sixteenth: 16, sixteenths: 16};
const UNITS = {inch: 'in', inches: 'in', in: 'in', foot: 'ft', feet: 'ft', ft: 'ft', mm: 'mm', millimeter: 'mm', millimeters: 'mm', millimetre: 'mm', millimetres: 'mm', cm: 'cm', centimeter: 'cm', centimeters: 'cm', degree: 'deg', degrees: 'deg', deg: 'deg'};
const GLYPHS = {'½': '1/2', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅓': '1/3', '⅔': '2/3'};
const has = (table, key) => Object.hasOwn(table, key);
const round = n => Math.round(n * 1e4) / 1e4;

function words(text) {
  const clean = String(text).toLowerCase()
    .replace(/[½¼¾⅛⅜⅝⅞⅓⅔]/g, g => ` ${GLYPHS[g]} `)
    .replace(/[″”“]/g, '"').replace(/[′’‘]/g, "'")
    .replace(/(\d|\/\d+)\s*(?:''|")/g, '$1 inch ').replace(/(\d)\s*'\s*-?/g, '$1 feet ')
    .replace(/(\d)\s*-\s*(\d+\/\d+)/g, '$1 $2').replace(/[×*]/g, ' x ').replace(/[⌀ø]/g, ' diameter ')
    .replace(/°/g, ' degrees ').replace(/\bo\.\s?c\.?/g, ' oc ')
    .replace(/([a-z])-(?=[a-z])/g, '$1 ').replace(/(\d)-(?=[a-z])/g, '$1 ')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\b(by|x) (two|four|six|eight|ten|twelve)e?s\b/g, '$1 $2').replace(/\b(by|x) sixe\b/g, '$1 six')
    .replace(/\b(from|off) one (end|side|edge)\b/g, '$1 an $2').replace(/\b(first|second|third|other|last|that|this) one\b/g, '$1');
  return clean.match(/\d+\/\d+|\d*\.\d+|\d+|[a-z]+|[.,;!?](?!\d)/g) || [];
}

// Reads one number (digits, fraction, mixed or spoken) starting at w[i].
function number(w, i) {
  let j = i, value = null;
  const digit = t => /^(\d*\.\d+|\d+)$/.test(t || '');
  const ratio = t => /^\d+\/[1-9]\d*$/.test(t || '');
  const small = t => ONES.indexOf(t);
  if (ratio(w[j])) { const [a, b] = w[j].split('/').map(Number); return {value: a / b, end: j + 1}; }
  if (digit(w[j])) value = Number(w[j++]);
  else if (small(w[j]) >= 0 || TENS.includes(w[j]) || (w[j] === 'hundred') || (w[j] === 'a' && w[j + 1] === 'hundred')) {
    value = 0;
    if (w[j] === 'a') j++;
    if (small(w[j]) > 0 && w[j + 1] === 'hundred') value = small(w[j++]) * 100, j++;
    else if (w[j] === 'hundred') value = 100, j++;
    if (value && w[j] === 'and' && (small(w[j + 1]) >= 0 || TENS.includes(w[j + 1])) && !has(PARTS, w[j + 2])) j++;
    if (TENS.includes(w[j])) {
      value += (TENS.indexOf(w[j++]) + 2) * 10;
      if (small(w[j]) > 0 && small(w[j]) < 10 && !has(PARTS, w[j + 1])) value += small(w[j++]);
    } else if (small(w[j]) >= 0) value += small(w[j++]);
  }
  const denominator = k => (w[k] === 'thirty' && /^seconds?$/.test(w[k + 1] || '')) ? {d: 32, end: k + 2} : has(PARTS, w[k]) ? {d: PARTS[w[k]], end: k + 1} : null;
  if (value === null) {
    if ((w[j] === 'a' || w[j] === 'an') && denominator(j + 1)) j++;
    const part = denominator(j);
    return part && !/s$/.test(w[part.end - 1]) ? {value: 1 / part.d, end: part.end, article: j > i} : null;
  }
  const part = denominator(j); // "three eighths", "three quarter"
  if (part && Number.isInteger(value) && value > 0 && value < part.d) return {value: value / part.d, end: part.end};
  if (w[j] === 'point' && (digit(w[j + 1]) || small(w[j + 1]) >= 0)) {
    let tail = ''; j++;
    while (digit(w[j]) || (small(w[j]) >= 0 && small(w[j]) < 10)) tail += digit(w[j]) ? w[j++] : small(w[j++]);
    value += Number(`0.${tail}`);
  }
  if (ratio(w[j]) && Number.isInteger(value)) { const [a, b] = w[j++].split('/').map(Number); value += a / b; }
  const more = and(w, j);
  if (more) value += more.value, j = more.end;
  return {value, end: j};
}

// "and a half", "and three eighths", "and 1/2"
function and(w, j) {
  if (w[j] !== 'and') return null;
  const next = number(w, j + 1);
  return next && next.value < 1 && next.value > 0 ? next : null;
}

// A number with its unit. Feet and inches together become inches.
function measure(w, i) {
  let found = number(w, i);
  if (!found && (w[i] === 'a' || w[i] === 'an') && ['inch', 'foot'].includes(w[i + 1])) found = {value: 1, end: i + 1, article: true};
  if (!found) return null;
  let {value, end} = found, unit = null;
  if ((w[end] === 'a' || w[end] === 'an') && UNITS[w[end + 1]]) end++;
  else if (w[end] === 'of' && (w[end + 1] === 'an' || w[end + 1] === 'a') && UNITS[w[end + 2]]) end += 2;
  const word = w[end];
  if (has(UNITS, word) && !(word === 'in' && ['the', 'a', 'an'].includes(w[end + 1]))) unit = UNITS[word], end++;
  if (unit) { const more = and(w, end); if (more) value += more.value, end = more.end; }
  if (unit === 'cm') unit = 'mm', value *= 10;
  if (unit === 'ft') {
    unit = 'in'; value *= 12;
    const k = w[end] === 'and' ? end + 1 : end, rest = measure(w, k);
    if (rest && rest.value < 12 && (rest.unit === 'in' || (!rest.unit && !['x', 'by', 'hole', 'holes', 'notch', 'inch'].includes(w[rest.end])))) value += rest.value, end = rest.end;
  }
  return {value, unit, end, article: found.article};
}

// Words become a searchable string: numbers are #n, lumber names are $n.
function read(text) {
  const w = words(text), nums = [], tokens = [];
  const flat = /\b(plate|plywood|osb|sheet|panel)\b/.test(w.join(' '));
  for (let i = 0; i < w.length;) {
    const m = measure(w, i);
    if (!m) { tokens.push({t: w[i], raw: w[i]}); i++; continue; }
    const after = measure(w, m.end);
    if (!m.unit && m.value >= 20 && Number.isInteger(m.value) && after && after.value < 1 && ['long', 'wide', 'thick'].includes(w[after.end])) {
      // "ninety one half inch long" could be two different sizes, so neither is used.
      const raw = w.slice(i, after.end).join(' ');
      tokens.push({t: 'unclear', raw}); i = after.end; continue;
    }
    if (m.article) tokens.push({t: 'a', raw: ''});
    const raw = w.slice(i, m.end).join(' ');
    if (!m.unit && (w[m.end] === 'x' || w[m.end] === 'by')) {
      const next = measure(w, m.end + 1), name = next && `${m.value}x${next.value}`;
      if (next && has(LUMBER, name) && !next.unit && !(flat && w[m.end + 1 + 0] && /\b(by|x)\b/.test(w[m.end]) && m.value === 4)) {
        tokens.push({t: `$${nums.length}`, raw: w.slice(i, next.end).join(' ')}); nums.push({stock: name}); i = next.end; continue;
      }
    }
    tokens.push({t: `#${nums.length}`, raw}); nums.push({value: round(m.value), unit: m.unit}); i = m.end;
  }
  let s = ' ';
  for (const token of tokens) { token.from = s.length; s += token.t + ' '; token.to = s.length - 1; }
  return {s, tokens, nums};
}

// ---- the draft ----
export const emptyDraft = () => ({units: 'in', kind: null, stock: null, noun: null, material: null, upright: null, length: null, width: null, thickness: null, features: [], either: {}, unread: [], pick: null});
const fresh = (type, id) => type === 'hole'
  ? {id, type, count: 1, diameter: null, face: null, u: null, v: null, spacing: null, pattern: null, inset: null, su: null, sv: null, blind: false, depth: null, from: null}
  : type === 'notch' ? {id, type, u: null, length: null, depth: null, into: null, side: null}
    : {id, type, end: null, angle: null, long: 'max'};
const nextId = (draft, type) => { let n = 1; while (draft.features.some(f => f.id === `${type}${n}`)) n++; return `${type}${n}`; };
const lookup = (draft, path) => {
  const [head, key, sub] = path.split('.');
  if (!key) return [draft, head];
  const feature = draft.features.find(f => f.id === head);
  if (!feature) return null;
  if (sub) { feature[key] ||= {ref: null, value: null}; return [feature[key], sub]; }
  return [feature, key];
};

// ---- reading a description ----
const N = '([#]\\d+)';
const END = '(both ends|each end|the ends|ends|the other end|one end|the end|(?:the )?(?:top|bottom|left|right)(?: hand)?(?: end| side)?)';
const CUT = '(?:cut|cuts|miter|mitre|mitered|mitred|miters|angle|angled|angles|bevel|beveled)';
const DET = '(a|an|another|the|that|this|these|those|both|all|each)';
const WHICH = '(first|second|third|fourth|fifth|last|top|bottom|upper|lower|middle|left|right|other)';
const FILLER = new Set('down a an the and then with it its is are be i im we you want need needs make made making there that this these those of to for on in at into from has have having should please can could would like one piece part so also plus one s um uh ok okay just put add drill drilled bore do does of which where will going gonna some my our me get give go goes going be been being no not actually instead change now make move set lumber wood stock size sized each all both them they as is was by inch inches long end ends side edge face cut cuts . , ; ! ?'.split(' '));
const CORRECTS = /\b(actually|instead|change|changed|make|should be|now|move|no|correct|rather|sorry)\b/;
const ORDER = {first: 0, second: 1, third: 2, fourth: 3, fifth: 4};
const lowRefs = ['left', 'bottom', 'front', 'lower'], highRefs = ['right', 'top', 'back', 'upper', 'rear'];
const refOf = word => lowRefs.includes(word) ? 'min' : highRefs.includes(word) ? 'max' : null;

function patterns() {
  const rows = [];
  const on = (source, kind, make) => rows.push({re: new RegExp(`(?<= )${source}(?= )`, 'g'), kind, make});
  // end cuts
  on(`(?:(${CUT.slice(3, -1)}) )?(?:off )?${END}(?: (?:is|are|get|gets|to be|should be))?((?: (?:a|an|at|to|with|${CUT}))*) ${N}((?: ${CUT})*)`, 'cut', (m, c) => {
    const angle = c.num(m[4]);
    const asked = m[1] || /cut|mit|ang|bevel/.test(m[3] + m[5]) || angle.unit === 'deg' || /\b(cut|miter|mitre|mitered)\b/.test(c.before);
    return asked && !/\b(from|off of)\s$/.test(c.before) && angle.unit !== 'mm' && !/^ (from|long|apart|deep|wide|thick)\b/.test(c.after) ? {end: m[2], angle} : null;
  });
  on(`${N}((?: ${CUT})+)(?: (?:on|at|of))? ${END}`, 'cut', (m, c) => ({end: m[3], angle: c.num(m[1])}));
  on(`${N}((?: ${CUT})+)`, 'cut', (m, c) => ({end: null, angle: c.num(m[1])}));
  on(`(?:mitered|mitred|angled|beveled|cut)(?: off)? ${END}(?: (?:at an angle|on an angle))?`, 'cut', m => ({end: m[1], angle: null}));
  on(`${END} (?:is |are )?(?:mitered|mitred|angled|beveled)`, 'cut', m => ({end: m[1], angle: null}));
  on(`parallel(?: cuts)?`, 'long', () => ({value: 'parallel'}));
  on(`long (?:point|side|edge) (?:is )?(?:on |at )?(?:the )?(top|bottom|front|back)`, 'long', m => ({value: refOf(m[1])}));
  // patterns of holes
  on(`(?:(?:on|in) (?:a|an) )?${N} (?:by|x) ${N} (?:rectangle|rectangular pattern|pattern|bolt pattern)`, 'rect', (m, c) => ({su: c.num(m[1]), sv: c.num(m[2])}));
  on(`(?:(?:on|in) (?:a|an) )?${N} (?:square(?: pattern)?|bolt square)`, 'rect', (m, c) => ({su: c.num(m[1]), sv: c.num(m[1])}));
  on(`${N} apart (?:in|as) a square`, 'rect', (m, c) => ({su: c.num(m[1]), sv: c.num(m[1])}));
  on(`(?:(?:in )?(?:the |each |all four )?corners? )?${N}(?: in)? (?:from|off) (?:each|every|both|all) (?:the )?(?:edges?|sides?)`, 'corners', (m, c) => ({inset: c.num(m[1])}));
  on(`(?:(?:one )?(?:in|at|near) )?(?:the |each |all |all four |every )corners?(?: ${N}(?: in)? from (?:the )?(?:edges?|sides?))?`, 'corners', (m, c) => ({inset: m[1] ? c.num(m[1]) : null}));
  // spacing
  on(`(?:at )?${N} centers`, 'spacing', (m, c) => ({num: c.num(m[1])}));
  on(`(?:spaced(?: out)?|spacing(?: of| is)?|every) (?:at )?${N}(?: apart| on center| on centers| oc)?`, 'spacing', (m, c) => ({num: c.num(m[1])}));
  on(`${N} (?:apart|on center|on centers|oc|between (?:centers|them|each))`, 'spacing', (m, c) => ({num: c.num(m[1])}));
  // positions
  on(`${N} (?:in )?(?:from|off) (?:each|both) ends?`, 'bothends', (m, c) => ({num: c.num(m[1])}));
  on(`${N} (?:(?:up|down|over|in) )?(above|below|past|off|left of|right of) (?:the )?(?:center|middle)`, 'pos', (m, c) => ({num: c.num(m[1]), ref: 'center', sign: /below|left/.test(m[2]) ? -1 : 1}));
  on(`(?:(?:the )?first (?:one |hole )?(?:is )?)?(?:(?:move|moved) (?:it |the hole )?to |at ((?:[#]\\d+(?: ,)?(?: and)? )+)|at )?${N} (?:(?:up|down|over|in) )?(?:from|off|above|below) (?:the |an |either |that )?(top|bottom|left|right|front|back|lower|upper|rear)?(?: hand)? ?(end|edge|side|face)?`, 'pos', (m, c) => ({num: c.num(m[2]), ref: refOf(m[3]), word: m[3], what: m[4], list: m[1] && [...m[1].match(/#\d+/g), m[2]].map(c.num)}));
  on(`${N} up`, 'pos', (m, c) => ({num: c.num(m[1]), ref: 'min', word: 'bottom'}));
  on(`(?:the )?(?:first(?: one| hole)? (?:is )?)?(?:(?:move|moved)(?: it| the hole)? to|at|starting at|located at|first(?: one| hole)?(?: at)?) ${N}((?:(?: ,)?(?: and)? [#]\\d+)*)(?! degrees)`, 'at', (m, c) => ({nums: [m[1], ...(m[2].match(/#\d+/g) || [])].map(c.num)}));
  // things that are not read, so they are reported instead of skipped over
  on(`not (?:centered|centred|in the (?:center|middle))`, 'unread', () => ({}));
  on(`(?:into|through|in) the end(?: grain)?(?! of)`, 'unread', () => ({}));
  // centering
  on(`(?:(?:dead )?(?:centered|centred|center|centre)|(?:in|at|down) the (?:center|middle|centre)|halfway)(?: (?:on|along|in|across|of|up)(?: the)?(?: (length|width|face|edge|board|plate|part|stud|post|sheet|panel|thickness|way))?)?`, 'center', (m, c) => ({of: m[1] || (/halfway/.test(m[0]) ? 'length' : null)}));
  // faces, depth
  on(`(?:(?:through|in|on|into) )?(?:the )?(wide|wider|broad|big|flat|narrow|narrower|thin|skinny|small) (?:face|side|edge)`, 'face', m => ({face: /wide|broad|big|flat/.test(m[1]) ? 'wide' : 'narrow'}));
  on(`(?:through|in|into) the (face|edge)`, 'face', m => ({face: m[1] === 'face' ? 'wide' : 'narrow'}));
  on(`(?:drilled |bored )?from the (top|bottom|left|right|front|back) (?:face|side)`, 'from', m => ({from: refOf(m[1])}));
  on(`${N} deep`, 'depth', (m, c) => ({num: c.num(m[1])}));
  on(`(?:depth(?: of| is)?|deep) ${N}`, 'depth', (m, c) => ({num: c.num(m[1])}));
  on(`(?:all the way )?(?:through|thru)(?: it)?`, 'through', () => ({}));
  // overall sizes
  on(`(?:(?:the )?(?:overall )?length(?: is| of| to| should be| =)?|(?<=cut(?: (?:it|a|the|[$]\\d+|board|stud|piece))*(?: down)? to)|(?:its|it is|that is) (?=[#]\\d+(?: (?:[.,]|with|and)| $))) ?${N}`, 'dim', (m, c) => ({field: 'length', num: c.num(m[1])}));
  on(`${N} (?:long|tall|high|in length|length)`, 'dim', (m, c) => ({field: 'length', num: c.num(m[1])}));
  on(`(?:the )?width(?: is| of| to| should be)? ${N}`, 'dim', (m, c) => ({field: 'width', num: c.num(m[1])}));
  on(`${N} (?:wide|in width|width)`, 'dim', (m, c) => ({field: 'width', num: c.num(m[1])}));
  on(`(?:the )?thickness(?: is| of| to| should be)? ${N}`, 'dim', (m, c) => ({field: 'thickness', num: c.num(m[1])}));
  on(`${N} (?:thick|thickness)`, 'dim', (m, c) => ({field: 'thickness', num: c.num(m[1])}));
  on(`${N} (?:by|x) ${N}(?= (?:(?:inch|mm) )?notch)`, 'box', (m, c) => ({a: c.num(m[1]), b: c.num(m[2])}));
  on(`(?:by|x) ${N}(?: (?:by|x) ${N})?|${N} (?:by|x) ${N}(?: (?:by|x) ${N})?`, 'by', (m, c) => ({nums: m.slice(1).filter(Boolean).map(c.num), lead: /^(by|x)/.test(m[0])}));
  // a size said right beside the stock: "half inch plywood", "8 foot 2x4"
  const beside = key => (m, c) => { const n = c.num(m[1]); return n.unit && n.unit !== 'deg' ? {field: key, num: n} : null; };
  on(`${N}(?= (?:(?:thick )?(?:steel |aluminum )?(?:plywood|osb|plate|steel|aluminum|sheet|panel))(?! (?:\\w+ )?hole))`, 'dim', beside('thickness'));
  on(`${N}(?: of)?(?= (?:[$]\\d+|stud|post|brace|board)(?! (?:\\w+ )?hole))`, 'dim', beside('length'));
  on(`(?<=(?:[$]\\d+|stud|post|brace|board) )${N}(?= (?:[.,] |with |and |$))`, 'dim', beside('length'));
  // diameters, holes, notches
  on(`(?:(?:the )?(?:hole )?diameter(?: is| of| to| should be)? )${N}`, 'diameter', (m, c) => ({num: c.num(m[1])}));
  on(`${N}(?: in)? (?:diameter|dia)(?! holes?)`, 'diameter', (m, c) => ({num: c.num(m[1])}));
  on(`(?:${DET} )?(?:${WHICH} )?(?:${N} )?(?:${N} )?(?:(?:diameter|dia) )?(?:(?:round|bolt|pin|pilot|screw|peg|wire|motor|mounting|frame|drilled|blind|dowel|centering|centered) )*(holes?)(?: (?:(?:that )?(?:is|are|should be|to be|of|size|sized|to) )?${N}(?! (?:from|apart|deep|up|above|below|on|off|in from|diameter|dia)\\b))?`, 'hole', (m, c) => ({det: m[1], which: m[2], a: m[3] && c.num(m[3]), b: m[4] && c.num(m[4]), plural: m[5] === 'holes', after: m[6] && c.num(m[6]), blind: /\bblind\b/.test(m[0]), centered: /\bcentered\b/.test(m[0])}));
  on(`(?:blind|part way|partway|not all the way(?: through)?)`, 'blind', () => ({}));
  on(`(?:drill|drilled|bore) (?:a |an )?${N}`, 'hole', (m, c) => ({det: 'a', b: c.num(m[1])}));
  on(`(?:${DET} )?(?:${N} )?(?:(?:square|rectangular) )?(notch|notches|notched|dado)`, 'notch', (m, c) => ({det: m[1], a: m[2] && c.num(m[2]), dado: m[3] === 'dado'}));
  on(`(?:on|in|into|at) (?:the )?(top|bottom|left|right|front|back)(?: (edge|face|side|end))?`, 'side', m => ({word: m[1], what: m[2]}));
  // the piece
  on(`[$](\\d+)`, 'stock', (m, c) => ({name: c.nums[Number(m[1])].stock}));
  on(`(plywood|osb)`, 'material', m => ({material: m[1], stockKind: 'sheet'}));
  on(`(?:(steel|aluminum|aluminium|metal|plastic|acrylic) )?(?:flat )?(plate)`, 'material', m => ({material: m[1] || null, stockKind: 'plate'}));
  on(`(sheet|panel)`, 'material', () => ({material: null, stockKind: 'sheet'}));
  on(`(steel|aluminum|aluminium|plastic|acrylic)`, 'material', m => ({material: m[1], stockKind: null}));
  on(`(stud|post|brace|board|joist|rail|header|rafter|blocking|cleat|sill)s?`, 'noun', m => ({noun: m[1]}));
  on(`(upright|vertical|standing|horizontal|laying flat|lying flat)`, 'upright', m => ({upright: /upright|vertical|standing/.test(m[1])}));
  return rows;
}
const PATTERNS = patterns();

function events(source) {
  const {s, nums} = source, used = new Array(s.length).fill(false), found = [];
  const num = key => nums[Number(key.slice(1))];
  for (const {re, kind, make} of PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(s))) {
      const from = m.index, to = from + m[0].length;
      const data = used.slice(from, to).some(Boolean) ? null : make(m, {num, nums, before: s.slice(0, from), after: s.slice(to)});
      if (!data) { re.lastIndex = s.indexOf(' ', from) + 1; continue; }
      used.fill(true, from, to);
      found.push({kind, at: from, to, ...data});
    }
  }
  return {found: found.sort((a, b) => a.at - b.at), used};
}

export function describePart(text, previous = null, options = {}) {
  const draft = structuredClone(previous || emptyDraft());
  draft.unread = [];
  const source = read(String(text).slice(0, 4000)), {found, used} = events(source);
  const unread = [], setNow = new Set(), corrects = CORRECTS.test(source.s);
  const old = new Set(draft.features.map(f => f.id));
  const lumber = () => draft.kind === 'lumber';
  const flat = () => draft.kind === 'sheet' || draft.kind === 'plate';
  const phrase = event => source.tokens.filter(t => t.from >= event.at && t.to <= event.to).map(t => t.raw).join(' ').trim();
  const lost = event => unread.push(phrase(event));

  // What the piece is comes first, since it decides how the rest is read.
  for (const e of found) {
    if (e.kind === 'stock') {
      if (flat() || (draft.stock && draft.stock !== e.name && !corrects && setNow.has('stock'))) draft.either.stock = [draft.stock || draft.material || draft.kind, e.name], draft.stock = null, draft.kind = null;
      else draft.kind = 'lumber', draft.stock = e.name, delete draft.either.stock;
      setNow.add('stock');
    } else if (e.kind === 'material') {
      if (e.material) draft.material = e.material === 'aluminium' ? 'aluminum' : e.material;
      if (e.stockKind && !lumber() && found.every(x => x.kind !== 'stock')) draft.kind = ['plywood', 'osb'].includes(draft.material) ? 'sheet' : e.stockKind;
    } else if (e.kind === 'noun') {
      draft.noun = e.noun;
      if (e.noun === 'stud' || e.noun === 'post') draft.upright = true;
      else if (['brace', 'joist', 'rail', 'header', 'sill'].includes(e.noun)) draft.upright = false;
    } else if (e.kind === 'upright') draft.upright = e.upright;
  }
  const mm = source.nums.some(n => n.unit === 'mm');
  if (mm && !lumber() && draft.length === null && draft.width === null && draft.thickness === null && !draft.features.length) draft.units = 'mm';
  const value = n => round(n.unit === 'mm' && draft.units === 'in' ? n.value / 25.4 : n.unit === 'in' && draft.units === 'mm' ? n.value * 25.4 : n.value);

  // A number given twice in one description, without a correction, becomes a question.
  const set = (path, next) => {
    const slot = lookup(draft, path);
    if (!slot) return;
    const [object, key] = slot, now = object[key];
    if (draft.either[path]) { if (!corrects) return; delete draft.either[path]; }
    if (setNow.has(path) && now !== null && now !== next && !corrects) draft.either[path] = [now, next], object[key] = null;
    else object[key] = next;
    setNow.add(path);
  };

  let targets = options.target ? draft.features.filter(f => f.id === options.target) : [];
  let pending = [], lastWasNotch = targets[0]?.type === 'notch';
  const holes = () => draft.features.filter(f => f.type === 'hole');
  const add = type => { const f = fresh(type, nextId(draft, type)); draft.features.push(f); return f; };

  // Attributes of holes and notches. Returns false when the feature already has that one.
  const apply = (e, f, take) => {
    const id = f.id, taken = path => !take && setNow.has(path);
    const position = (axis, ref, v) => {
      if (taken(`${id}.${axis}.value`) || (ref === 'center' && v === null && taken(`${id}.${axis}.ref`))) return false;
      f[axis] ||= {ref: null, value: null};
      if (ref === 'center') { set(`${id}.${axis}.ref`, 'center'); f[axis].value = v; }
      else { if (ref) set(`${id}.${axis}.ref`, ref); if (v !== null) set(`${id}.${axis}.value`, v); }
      return true;
    };
    if (f.type === 'hole') {
      if (e.list) {
        if (taken(`${id}.u.value`)) return false;
        const each = {...e, list: null};
        apply({...each, num: e.list[0]}, f, take);
        for (const num of e.list.slice(1)) {
          const copy = add('hole');
          Object.assign(copy, {diameter: f.diameter, face: f.face, blind: f.blind, depth: f.depth, from: f.from, v: f.v && {...f.v}, u: {ref: f.u?.ref ?? null, value: value(num)}});
          targets.push(copy);
        }
        f.count = 1;
        return true;
      }
      if (e.kind === 'bothends') {
        if (taken(`${id}.u.value`)) return false;
        position('u', 'min', value(e.num));
        const copy = add('hole');
        Object.assign(copy, {diameter: f.diameter, face: f.face, blind: f.blind, depth: f.depth, from: f.from, v: f.v && {...f.v}, u: {ref: 'max', value: value(e.num)}});
        targets.push(copy);
        f.count = 1;
        return true;
      }
      if (e.kind === 'pos') {
        const across = flat() ? ['front', 'back', 'top', 'bottom', 'upper', 'lower', 'rear'].includes(e.word) : ['edge', 'side'].includes(e.what) || ['front', 'back', 'rear'].includes(e.word);
        if (lumber() && !across && (e.word === 'top' || e.word === 'bottom') && draft.upright === null) draft.upright = true;
        if (lumber() && !across && (e.word === 'left' || e.word === 'right') && draft.upright === null) draft.upright = false;
        return position(across ? 'v' : 'u', e.ref, e.ref === 'center' ? e.sign * value(e.num) : value(e.num));
      }
      if (e.kind === 'at') {
        if (taken(`${id}.u.value`)) return false;
        position('u', null, value(e.nums[0]));
        for (const extra of e.nums.slice(1)) {
          if (f.spacing !== null || f.count === e.nums.length || f.count === 1 || f.count === null) {
            f.count = 1;
            const copy = add('hole');
            Object.assign(copy, {diameter: f.diameter, face: f.face, blind: f.blind, depth: f.depth, from: f.from, u: {ref: f.u?.ref ?? null, value: value(extra)}, v: f.v && {...f.v}});
            targets.push(copy);
          }
        }
        return true;
      }
      if (e.kind === 'center') {
        const along = e.of === 'length', across = ['width', 'face', 'edge', 'thickness'].includes(e.of);
        const both = !along && !across && (flat() || ['board', 'plate', 'part', 'stud', 'post', 'sheet', 'panel'].includes(e.of));
        let done = false;
        if (along || (both && !f.u)) done = position('u', 'center', null) || done;
        if (across || (!along && (!f.v || !both))) done = position('v', 'center', null) || done;
        return done || (both && Boolean(f.u));
      }
      if (e.kind === 'face') { if (taken(`${id}.face`)) return false; set(`${id}.face`, e.face); return true; }
      if (e.kind === 'spacing') { if (taken(`${id}.spacing`)) return false; set(`${id}.spacing`, value(e.num)); return true; }
      if (e.kind === 'diameter') { if (taken(`${id}.diameter`)) return false; set(`${id}.diameter`, value(e.num)); return true; }
      if (e.kind === 'depth') { f.blind = true; set(`${id}.depth`, value(e.num)); return true; }
      if (e.kind === 'blind') { f.blind = true; return true; }
      if (e.kind === 'through') { if (setNow.has(`${id}.depth`)) f.askThrough = true; else f.blind = false, f.depth = null; return true; }
      if (e.kind === 'from') { set(`${id}.from`, e.from); return true; }
      if (e.kind === 'rect') { f.pattern = 'rect'; f.count = 4; set(`${id}.su`, value(e.su)); set(`${id}.sv`, value(e.sv)); f.u = {ref: 'center', value: null}; f.v = {ref: 'center', value: null}; return true; }
      if (e.kind === 'corners') { f.pattern = 'corners'; f.count = 4; f.u = f.v = null; if (e.inset) set(`${id}.inset`, value(e.inset)); return true; }
      if (e.kind === 'side') { if (e.what === 'face' || e.what === 'side') { if (f.blind) set(`${id}.from`, refOf(e.word)); else return false; return true; } return false; }
    }
    if (f.type === 'notch') {
      if (e.kind === 'pos' || e.kind === 'at') {
        const num = e.kind === 'at' ? e.nums[0] : e.num;
        if (taken(`${id}.u.value`)) return false;
        f.u ||= {ref: null, value: null};
        if (e.list) return false;
        if (e.ref) set(`${id}.u.ref`, e.ref);
        set(`${id}.u.value`, value(num));
        if ((e.word === 'top' || e.word === 'bottom') && draft.upright === null) draft.upright = true;
        return true;
      }
      if (e.kind === 'dim' && (e.field === 'length' || e.field === 'width')) { if (taken(`${id}.length`)) return false; set(`${id}.length`, value(e.num)); return true; }
      if (e.kind === 'depth') { if (taken(`${id}.depth`)) return false; set(`${id}.depth`, value(e.num)); return true; }
      if (e.kind === 'box') {
        const pair = [value(e.a), value(e.b)];
        for (const key of ['length', 'depth']) if (f[key] === null) draft.either[`${id}.${key}`] = pair;
        return true;
      }
      if (e.kind === 'face') { f.into = e.face === 'wide' ? 'face' : 'edge'; return true; }
      if (e.kind === 'side') {
        if (e.what === 'end' || (!e.what && draft.upright && /top|bottom/.test(e.word))) { f.u = {ref: refOf(e.word), value: 0}; return true; }
        if (e.what) f.into = e.what === 'face' ? 'face' : 'edge';
        set(`${id}.side`, refOf(e.word)); return true;
      }
    }
    return false;
  };

  const cut = e => {
    const word = e.end || '';
    let ends = /both|each|ends/.test(word) ? ['min', 'max'] : /other/.test(word) ? ['other'] : [refOf(word.replace(/^the /, '').split(' ')[0])];
    if (/\b(top|bottom)\b/.test(word) && draft.upright === null) draft.upright = true;
    const cuts = () => draft.features.filter(f => f.type === 'cut');
    for (let end of ends) {
      if (end === 'other') end = cuts().some(f => f.end === 'min') ? 'max' : 'min';
      let f = cuts().find(x => x.end === end) || (end === null && cuts().length === 1 ? cuts()[0] : null);
      if (!f && end && cuts().length === 1 && cuts()[0].end === null) f = cuts()[0], f.end = end;
      if (!f && end === null && cuts().length > 1) { if (e.angle) for (const x of cuts()) set(`${x.id}.angle`, e.angle.value); continue; }
      if (!f) f = add('cut'), f.end = end;
      if (e.angle) {
        if (e.angle.value === 0) draft.features.splice(draft.features.indexOf(f), 1);
        else set(`${f.id}.angle`, e.angle.value);
      }
    }
  };

  const pickTargets = e => {
    const list = holes(), which = e.which;
    if (which && has(ORDER, which)) return list.slice(ORDER[which], ORDER[which] + 1);
    if (which === 'last') return list.slice(-1);
    if (['top', 'upper', 'bottom', 'lower', 'middle'].includes(which)) {
      const length = draft.length, at = f => f.u?.value == null && f.u?.ref !== 'center' ? null : f.u.ref === 'max' ? length - f.u.value : f.u.ref === 'center' ? length / 2 + (f.u.value || 0) : f.u.value;
      const placed = list.filter(f => at(f) !== null).sort((a, b) => at(a) - at(b));
      return which === 'middle' ? placed.slice(Math.floor(placed.length / 2), Math.floor(placed.length / 2) + 1) : /top|upper/.test(which) ? placed.slice(-1) : placed.slice(0, 1);
    }
    return list;
  };

  for (const e of found) {
    if (['stock', 'material', 'noun', 'upright'].includes(e.kind)) continue;
    if (e.kind === 'cut') { cut(e); targets = []; continue; }
    if (e.kind === 'unread') { lost(e); continue; }
    if (e.kind === 'long') {
      const cuts = draft.features.filter(f => f.type === 'cut');
      if (e.value === 'parallel') cuts.forEach(f => f.long = f.end === 'max' ? 'min' : 'max');
      else if (e.value) cuts.forEach(f => f.long = e.value);
      else lost(e);
      continue;
    }
    if (e.kind === 'hole') {
      if (e.det === 'all' || e.det === 'both' || (e.det && /^(the|that|this|these|those)$/.test(e.det))) e.existing = true;
      const nums = [e.a, e.b].filter(Boolean);
      let count = null, diameter = e.after || null;
      if (nums.length === 2) [count, diameter] = [nums[0].value, nums[1]];
      else if (nums.length === 1) {
        const [n] = nums, whole = !n.unit && Number.isInteger(n.value);
        if (whole && (e.plural || (n.value === 1 && !e.det))) count = n.value; else diameter = n;
      }
      if ((e.existing || e.which === 'other') && holes().length && count === null) {
        const chosen = pickTargets(e);
        if (chosen.length > 1 && !e.plural && !e.det?.match(/all|both/) && diameter) {
          draft.pick = {field: 'diameter', value: value(diameter), ids: chosen.map(f => f.id)};
          targets = []; continue;
        }
        targets = chosen.length > 1 && !e.plural ? [chosen.at(-1)] : chosen;
        if (diameter) for (const f of targets) set(`${f.id}.diameter`, value(diameter));
      } else {
        const f = add('hole');
        const before = holes().at(-2);
        f.count = count ?? (e.plural ? null : 1);
        if (diameter) set(`${f.id}.diameter`, value(diameter));
        if (e.blind) f.blind = true;
        if (e.centered) pending.push({kind: 'center', of: null});
        targets = [f];
        pending = pending.filter(p => !apply(p, f, false));
        f.inherit = before?.id || null;
      }
      lastWasNotch = false;
      continue;
    }
    if (e.kind === 'notch') {
      const existing = draft.features.filter(f => f.type === 'notch');
      if (e.det && /^(the|that|this)$/.test(e.det) && existing.length) targets = existing.slice(-1);
      else {
        targets = [add('notch')];
        if (e.dado) targets[0].into = 'face';
        if (e.a) lost(e); // "a 3/4 dado" may mean wide or deep, so both are asked
        pending = pending.filter(p => !apply(p, targets[0], false));
      }
      lastWasNotch = true;
      continue;
    }
    if (e.kind === 'dim') {
      if (lastWasNotch && targets[0]?.type === 'notch' && apply(e, targets[0], false)) continue;
      set(e.field, value(e.num));
      continue;
    }
    if (e.kind === 'by') {
      const [a, b, c] = e.nums;
      if (flat() && !e.lead && b) { set('width', value(a)); set('length', value(b)); if (c) set('thickness', value(c)); }
      else if (lumber() && e.lead && !b) {
        if (!a.unit && a.value <= 24) draft.either.length = [a.value, a.value * 12];
        else set('length', value(a));
      } else lost(e);
      continue;
    }
    if (!targets.length && draft.features.filter(f => f.type !== 'cut').length === 1) {
      const only = draft.features.find(f => f.type !== 'cut');
      if (old.has(only.id)) targets = [only];
    }
    if (targets.length) {
      const done = targets.map(f => apply(e, f, corrects && old.has(f.id) || options.target === f.id)).some(Boolean);
      if (done) continue;
    }
    pending.push({...e});
  }

  // Anything said without a hole or notch beside it goes to the one that is still missing it.
  for (const p of pending) {
    const open = draft.features.filter(f => f.type !== 'cut' && (p.kind !== 'pos' || f.u?.value == null) && (p.kind !== 'diameter' || f.diameter === null));
    const all = draft.features.filter(f => f.type !== 'cut');
    const target = open.length === 1 ? open[0] : all.length === 1 ? all[0] : null;
    if (target && apply(p, target, corrects || !old.has(target.id))) continue;
    if (p.kind === 'through') continue;
    if (p.kind === 'pos' && p.what === 'end' && !all.length && draft.features.length) continue;
    if (p.kind === 'center' && !all.length) continue;
    lost(p);
  }

  // Holes described later share the face of the one before, shown back to the student.
  for (const f of draft.features) {
    if (f.inherit) { const before = draft.features.find(x => x.id === f.inherit); if (before && !f.face) f.face = before.face; }
    delete f.inherit;
  }

  // Words that nothing claimed.
  let run = [];
  const flush = () => {
    while (run.length && FILLER.has(run[0].t)) run.shift();
    while (run.length && FILLER.has(run.at(-1).t)) run.pop();
    if (run.length) unread.push(run.map(t => t.raw).join(' '));
    run = [];
  };
  for (const token of source.tokens) {
    if (used[token.from] || /^[.,;!?]$/.test(token.t)) flush();
    else run.push(token);
  }
  flush();
  draft.unread = [...new Set(unread.filter(Boolean))].slice(0, 12);
  return reply(draft);
}

// ---- showing it back ----
export function amount(n, units) {
  if (units === 'mm') return `${round(n)} mm`;
  const sign = n < 0 ? '-' : '', v = Math.abs(n), whole = Math.floor(v), sixteenths = (v - whole) * 16;
  if (Math.abs(sixteenths - Math.round(sixteenths)) > 1e-3) return `${sign}${round(v)} in`;
  const k = Math.round(sixteenths);
  if (!k) return `${sign}${whole} in`;
  let top = k, bottom = 16;
  while (top % 2 === 0) top /= 2, bottom /= 2;
  const glyph = Object.keys(GLYPHS).find(g => GLYPHS[g] === `${top}/${bottom}`) || `${whole ? ' ' : ''}${top}/${bottom}`;
  return `${sign}${whole || ''}${glyph} in`;
}

const flatKind = d => d.kind === 'sheet' || d.kind === 'plate';
const square = d => d.stock && LUMBER[d.stock][0] === LUMBER[d.stock][1];
// Size of the face a hole goes through (across), and of the material it passes through.
function faceSizes(d, f) {
  if (flatKind(d)) return {across: d.width, through: d.thickness};
  const [t, w] = LUMBER[d.stock] || [null, null];
  return f.face === 'narrow' ? {across: t, through: w} : {across: w, through: t};
}
const endName = (d, ref) => ref === 'min' ? (d.upright ? 'bottom' : 'left end') : d.upright ? 'top' : 'right end';
const sideNames = (d, into) => flatKind(d) ? ['left', 'right'] : (into === 'face') === Boolean(d.upright) ? ['left', 'right'] : d.upright ? ['front', 'back'] : into === 'face' ? ['front', 'back'] : ['bottom', 'top'];
const title = (d, f) => {
  const same = d.features.filter(x => x.type === f.type);
  const base = f.type === 'hole' ? 'Hole' : f.type === 'notch' ? 'Notch' : 'End cut';
  if (f.type === 'cut') return f.end ? `Cut at the ${endName(d, f.end).replace(' end', '')} end` : 'End cut';
  return same.length > 1 ? `${base} ${same.indexOf(f) + 1}` : base;
};
const place = (d, pos, axis) => {
  if (!pos) return null;
  const names = axis === 'u' ? (flatKind(d) ? ['left edge', 'right edge'] : [endName(d, 'min'), endName(d, 'max')]) : flatKind(d) ? ['bottom edge', 'top edge'] : ['first edge', 'far edge'];
  if (pos.ref === 'center') return pos.value ? `${amount(Math.abs(pos.value), d.units)} ${pos.value > 0 ? 'past' : 'before'} the middle` : 'centered';
  if (pos.value === null) return pos.ref ? `from the ${names[pos.ref === 'min' ? 0 : 1]}` : null;
  return `${amount(pos.value, d.units)}${pos.ref ? ` from the ${names[pos.ref === 'min' ? 0 : 1]}` : ''}`;
};

function understood(d) {
  const out = [], a = n => amount(n, d.units), say = (label, value) => out.push({label, value});
  if (d.kind === 'lumber' && d.stock) {
    const [t, w] = LUMBER[d.stock];
    say('Lumber', `${d.stock.replace('x', '×')}, actual ${amount(t, 'in').replace(' in', '')} × ${amount(w, 'in')}`);
  } else if (flatKind(d)) say('Stock', [d.material, d.kind === 'plate' ? 'flat plate' : 'sheet'].filter(Boolean).join(' '));
  if (d.length !== null) say('Length', a(d.length));
  if (d.width !== null && flatKind(d)) say('Width', a(d.width));
  if (d.thickness !== null && flatKind(d)) say('Thickness', a(d.thickness));
  for (const f of d.features) {
    const bits = [];
    if (f.type === 'hole') {
      if (f.count > 1) bits.push(`${f.count} holes`);
      if (f.diameter !== null) bits.push(`${a(f.diameter)} across`);
      if (f.face && !flatKind(d)) bits.push(`${f.face} face`);
      bits.push(f.blind ? (f.depth !== null ? `${a(f.depth)} deep` : 'partway') : 'all the way through');
      if (f.pattern === 'corners') bits.push(f.inset !== null ? `one in each corner, ${a(f.inset)} from the edges` : 'one in each corner');
      else if (f.pattern === 'rect') { if (f.su !== null && f.sv !== null) bits.push(`${a(f.su)} by ${a(f.sv)} pattern in the middle`); }
      else {
        const u = place(d, f.u, 'u'), v = place(d, f.v, 'v');
        if (u) bits.push(f.u.ref === 'center' && !f.u.value ? 'middle of the length' : u);
        if (v) bits.push(f.v.ref === 'center' && !f.v.value ? 'centered across' : v);
        if (f.spacing !== null) bits.push(`${a(f.spacing)} apart`);
      }
    } else if (f.type === 'notch') {
      if (f.length !== null) bits.push(`${a(f.length)} long`);
      if (f.depth !== null) bits.push(`${a(f.depth)} deep`);
      if (f.u) bits.push(f.u.value === 0 && f.u.ref ? `at the ${endName(d, f.u.ref)}` : place(d, f.u, 'u'));
      if (f.side) bits.push(`${sideNames(d, f.into)[f.side === 'min' ? 0 : 1]} ${f.into === 'face' ? 'face' : 'edge'}`);
    } else {
      if (f.angle !== null) bits.push(`${f.angle}°`);
      bits.push(`long side ${f.long === 'max' ? (d.upright ? 'at the back' : 'on top') : d.upright ? 'at the front' : 'on the bottom'}`);
    }
    if (bits.filter(Boolean).length) say(title(d, f), bits.filter(Boolean).join(', '));
  }
  for (const phrase of d.unread) say('Not understood', `“${phrase}”`);
  return out;
}

const LENGTH_HINT = 'Like 92, 7 ft 6, or 91 1/2.';
function questions(d) {
  const out = [], a = n => amount(n, d.units);
  const ask = (id, text, hint) => {
    const two = d.either[id];
    if (two && typeof two[0] === 'number') text = `${text} You gave ${a(two[0])} and ${a(two[1])}.`;
    out.push({id, ask: text, hint});
  };
  const unit = d.units === 'mm' ? 'millimeters' : 'inches';
  if (!d.kind) {
    ask('stock', d.either.stock ? 'You named two kinds of material. Which one is this part?' : 'What is the part made from?', 'Like 2×4, 2×6, plywood, or flat plate.');
    return out;
  }
  if (d.length === null) ask('length', 'How long is the part?', LENGTH_HINT);
  else if (d.length <= 0) ask('length', 'The length has to be more than zero. How long is it?', LENGTH_HINT);
  if (flatKind(d)) {
    if (!(d.width > 0)) ask('width', 'How wide is the part?', `In ${unit}.`);
    if (!(d.thickness > 0)) ask('thickness', 'How thick is the material?', d.units === 'mm' ? 'Like 3 mm.' : 'Like 1/2 or 3/4.');
  }
  if (d.pick) out.push({id: 'pick', ask: `Which hole should be ${a(d.pick.value)}?`, hint: 'Say first, second, or all.'});
  for (const f of d.features) {
    const name = title(d, f).toLowerCase(), q = (key, text, hint) => ask(`${f.id}.${key}`, text.replace(/\bthe ((?:hole|notch|cut) \d)/, '$1'), hint);
    if (f.type === 'cut') {
      if (!f.end) q('end', 'Which end gets the angle cut?', d.upright ? 'Top, bottom, or both.' : 'Left, right, or both.');
      if (f.angle === null || !(f.angle > 0 && f.angle < 80)) q('angle', `What is the angle of the ${name.replace('cut at the ', 'cut at the ')}?`, 'Degrees away from a square cut, like 45.');
      continue;
    }
    const along = d.length, ends = d.upright ? 'Top or bottom.' : 'Left or right.';
    const where = (axis, size, what) => {
      const pos = f[axis];
      const edges = axis === 'u' ? (flatKind(d) ? 'left or right edge' : 'end') : flatKind(d) ? 'top or bottom edge' : 'edge';
      if (!pos || (pos.ref !== 'center' && pos.value === null)) {
        q(`${axis}.value`, `Where is the ${what} ${axis === 'u' ? (flatKind(d) ? 'from left to right' : 'along the length') : flatKind(d) ? 'from bottom to top' : 'across the face'}?`, `Give a distance from an ${edges === 'end' ? 'end' : 'edge'}, or say centered.`);
        return;
      }
      if (!pos.ref) {
        q(`${axis}.ref`, `${a(pos.value)} from which ${axis === 'v' ? 'edge' : 'end'}?`, axis === 'u' ? (flatKind(d) ? 'Left or right.' : ends) : flatKind(d) ? 'Top or bottom.' : sideNames(d, f.face === 'narrow' ? 'face' : 'edge').join(' or ') + '.');
        return;
      }
      if (size === null) return;
      const at = pos.ref === 'center' ? size / 2 + (pos.value || 0) : pos.ref === 'max' ? size - pos.value : pos.value;
      if (at < 0 || at > size || (f.type === 'hole' && (at <= 0 || at >= size))) q(`${axis}.value`, `The ${what} would be off the part, which is ${a(size)} that way. Where should it go?`, 'Give a smaller distance.');
    };
    if (f.type === 'hole') {
      if (f.count === null || !(f.count >= 1 && f.count <= 40 && Number.isInteger(f.count))) q('count', 'How many holes?', 'A whole number, like 3.');
      if (!flatKind(d) && !f.face && !square(d)) q('face', `Which face does the ${name} go through?`, 'Wide or narrow.');
      const sizes = faceSizes(d, f);
      if (f.pattern === 'corners') {
        if (!(f.inset > 0)) q('inset', 'How far are the corner holes from the edges?', `In ${unit}.`);
      } else if (f.pattern === 'rect') {
        if (!(f.su > 0)) q('su', 'How far apart are the holes from left to right?', `In ${unit}.`);
        if (!(f.sv > 0)) q('sv', 'How far apart are the holes from bottom to top?', `In ${unit}.`);
      } else {
        where('u', flatKind(d) ? d.width : along, name);
        if (f.count > 1 && !(f.spacing > 0)) q('spacing', 'How far apart are the holes, center to center?', `In ${unit}.`);
        where('v', flatKind(d) ? d.length : sizes.across, name);
        if (f.count > 1 && f.spacing > 0 && along !== null && f.u?.ref && f.u.value !== null) {
          const span = f.spacing * (f.count - 1), size = flatKind(d) ? d.width : along;
          const first = f.u.ref === 'center' ? size / 2 + f.u.value - span / 2 : f.u.ref === 'max' ? size - f.u.value - span : f.u.value;
          if (first <= 0 || first + span >= size) q('spacing', `${f.count} holes that far apart do not fit. How far apart are they?`, 'Give a smaller distance.');
        }
      }
      const limit = sizes.across;
      if (!(f.diameter > 0)) q('diameter', `What size is the ${name}?`, 'The distance across, like 1/2.');
      else if (limit !== null && f.diameter >= limit) q('diameter', `A ${a(f.diameter)} hole is too big for that face. What size should it be?`, `Less than ${a(limit)}.`);
      if (f.askThrough) q('depth', `Does the ${name} go all the way through, or how deep is it?`, 'Say through, or give a depth.');
      else if (f.blind) {
        if (!(f.depth > 0) || (sizes.through !== null && f.depth >= sizes.through)) q('depth', `How deep is the ${name}?`, sizes.through === null ? `In ${unit}.` : `Less than ${a(sizes.through)}.`);
        if (!f.from) q('from', `Which side is the ${name} drilled from?`, flatKind(d) ? 'Top or bottom.' : `${sideNames(d, f.face === 'narrow' ? 'edge' : 'face').join(' or ')}.`);
      }
    } else {
      where('u', along, name);
      if (!(f.length > 0) || (along !== null && f.length >= along)) q('length', `How long is the ${name}, measured along the part?`, `In ${unit}.`);
      if (!f.into) q('into', `Is the ${name} cut into an edge or into a wide face?`, 'Edge or face.');
      else {
        const deep = d.stock ? LUMBER[d.stock][f.into === 'face' ? 0 : 1] : d.width;
        if (!(f.depth > 0) || (deep !== null && f.depth >= deep)) q('depth', `How deep is the ${name}?`, deep === null ? `In ${unit}.` : `Less than ${a(deep)}.`);
        if (!f.side) q('side', `Which ${f.into} is the ${name} on?`, `${sideNames(d, f.into).join(' or ')}.`);
      }
      if (!f.into && !(f.depth > 0)) q('depth', `How deep is the ${name}?`, `In ${unit}.`);
    }
  }
  return out;
}
const reply = draft => ({draft, understood: understood(draft), questions: questions(draft)});

// ---- answers ----
export function answerQuestion(previous, id, text) {
  const draft = structuredClone(previous || emptyDraft());
  draft.unread = [];
  const said = ` ${words(text).join(' ')} `, source = read(text);
  const [featureId, key, sub] = id.split('.'), feature = draft.features.find(f => f.id === featureId);
  const done = () => { delete draft.either[id]; return reply(draft); };
  const nope = () => { draft.unread = [String(text).trim().slice(0, 200)]; return reply(draft); };
  const word = list => list.find(w => said.includes(` ${w} `));
  const sideRef = refOf(word([...lowRefs, ...highRefs]) || '');
  if (id === 'pick') {
    const n = /\b(all|both|every)\b/.test(said) ? null : ORDER[word(Object.keys(ORDER))] ?? (source.nums[0]?.value ?? 0) - 1;
    const ids = n === null ? draft.pick?.ids : draft.pick?.ids.slice(n, n + 1);
    if (!ids?.length) return nope();
    for (const f of draft.features) if (ids.includes(f.id)) f.diameter = draft.pick.value;
    draft.pick = null;
    return reply(draft);
  }
  if (id === 'stock') {
    delete draft.either.stock;
    draft.stock = draft.kind = null;
    return describePart(text, draft);
  }
  if (key === 'face') {
    const face = /wide|broad|big|flat/.test(said) || said.trim() === 'face' ? 'wide' : /narrow|thin|skinny|small|edge/.test(said) ? 'narrow' : null;
    if (!face) return nope();
    feature.face = face; return done();
  }
  if (key === 'into') {
    const into = /edge/.test(said) ? 'edge' : /face|wide|flat/.test(said) ? 'face' : null;
    if (!into) return nope();
    feature.into = into; return done();
  }
  if (key === 'end') {
    if (/\b(both|each)\b/.test(said)) {
      feature.end = 'min';
      if (!draft.features.some(f => f.type === 'cut' && f.end === 'max')) draft.features.push({...feature, id: nextId(draft, 'cut'), end: 'max'});
      return done();
    }
    if (!sideRef) return nope();
    if (/\b(top|bottom)\b/.test(said) && draft.upright === null) draft.upright = true;
    if (draft.features.some(f => f !== feature && f.type === 'cut' && f.end === sideRef)) draft.features.splice(draft.features.indexOf(feature), 1);
    else feature.end = sideRef;
    return done();
  }
  if (key === 'from' || key === 'side' || sub === 'ref') {
    let ref = sideRef;
    if (!ref && /\bfar\b/.test(said)) ref = 'max';
    if (!ref && /\bfirst\b/.test(said)) ref = 'min';
    if (!ref) return nope();
    if (sub === 'ref') {
      feature[key] ||= {ref: null, value: null}; feature[key].ref = ref;
      if (key === 'u' && /\b(top|bottom)\b/.test(said) && draft.upright === null && draft.kind === 'lumber') draft.upright = true;
    } else feature[key] = ref;
    return done();
  }
  if ((key === 'u' || key === 'v') && /\b(center|centered|centred|middle|halfway)\b/.test(said) && !source.nums.length) {
    feature[key] = {ref: 'center', value: null}; return done();
  }
  if (key === 'depth' && feature?.askThrough && /\b(through|thru)\b/.test(said)) { delete feature.askThrough; feature.blind = false; feature.depth = null; return done(); }
  // A plain number answers the question. Anything longer is read as a description.
  const rest = source.tokens.filter(t => !t.t.startsWith('#') && !FILLER.has(t.t) && !['mm', 'degrees', 'about', 'holes', 'hole', 'deep', 'wide', 'thick', 'apart', 'across', 'its'].includes(t.t));
  if (source.nums.length === 1 && !rest.length && !source.nums[0].stock) {
    const n = source.nums[0];
    let next = round(n.unit === 'mm' && draft.units === 'in' ? n.value / 25.4 : n.unit === 'in' && draft.units === 'mm' ? n.value * 25.4 : n.value);
    if (key === 'angle') next = n.value;
    const slot = lookup(draft, id);
    if (!slot) return nope();
    slot[0][slot[1]] = next;
    if (key === 'depth' && feature.type === 'hole') feature.blind = true, delete feature.askThrough;
    return done();
  }
  const out = describePart(text, draft, {target: feature?.id});
  if (JSON.stringify({...out.draft, unread: []}) === JSON.stringify(draft)) return nope();
  return out;
}

// ---- the finished part ----
export function finishPart(draft) {
  if (!draft || questions(draft).length) throw new Error('Answer every question before making the part.');
  const d = draft, flat = flatKind(d), parameters = {}, cuts = [];
  const param = (name, label, value) => (parameters[name] = {label, value, min: round(value / 2), max: round(value * 2)}, `=${name}`);
  const plus = (base, n) => n ? `${base}${n > 0 ? '+' : '-'}${round(Math.abs(n))}` : base;
  const [t, w] = flat ? [] : LUMBER[d.stock];
  const hasCut = d.features.some(f => f.type === 'cut');
  const length = param('length', hasCut ? 'Long side length' : 'Length', d.length);
  const width = flat ? param('width', 'Width', d.width) : null;
  const thick = flat ? param('thickness', 'Thickness', d.thickness) : null;
  const upright = !flat && d.upright === true;
  // Axis names: along the length, across the width, through the thickness.
  const [L, W, T] = flat ? ['Y', 'X', 'Z'] : upright ? ['Z', 'Y', 'X'] : ['X', 'Z', 'Y'];
  const size = flat ? [width, length, thick] : upright ? [t, w, length] : [length, t, w];
  // A position on an axis: a number when the size is fixed, a formula when it can change.
  const at = (pos, total, offset = 0) => {
    if (typeof total === 'number') {
      return round((pos.ref === 'center' ? total / 2 + (pos.value || 0) : pos.ref === 'max' ? total - pos.value : pos.value) + offset);
    }
    const name = total.slice(1);
    if (pos.ref === 'center') return plus(`=${name}/2`, round((pos.value || 0) + offset));
    if (pos.ref === 'max') return plus(`=${name}`, round(offset - pos.value));
    return round(pos.value + offset);
  };
  const lower = key => key.toLowerCase();
  let holeCount = 0;
  for (const f of d.features.filter(x => x.type === 'hole')) {
    // uAxis and vAxis are the two axes the hole does not go through.
    const narrow = f.face === 'narrow';
    const through = flat ? 'Z' : narrow ? W : T;
    const uAxis = flat ? 'X' : L, vAxis = flat ? 'Y' : narrow ? T : W;
    const uSize = flat ? width : length, vSize = flat ? length : narrow ? t : w;
    const spots = [];
    if (f.pattern === 'corners') {
      for (const v of ['min', 'max']) for (const u of ['min', 'max']) spots.push([at({ref: u, value: f.inset}, uSize), at({ref: v, value: f.inset}, vSize)]);
    } else if (f.pattern === 'rect') {
      for (const v of [-1, 1]) for (const u of [-1, 1]) spots.push([at({ref: 'center'}, uSize, u * f.su / 2), at({ref: 'center'}, vSize, v * f.sv / 2)]);
    } else {
      for (let i = 0; i < f.count; i++) {
        const step = f.count > 1 ? f.spacing : 0;
        const offset = f.u.ref === 'center' ? (i - (f.count - 1) / 2) * step : f.u.ref === 'max' ? -i * step : i * step;
        spots.push([at(f.u, uSize, offset), at(f.v, vSize)]);
      }
    }
    for (const [u, v] of spots) {
      holeCount++;
      const cut = {id: `hole_${holeCount}`, name: `Hole ${holeCount}`, type: 'hole', through, at: {[lower(uAxis)]: u, [lower(vAxis)]: v}, diameter: f.diameter};
      if (f.blind) cut.depth = f.depth, cut.from = f.from;
      cuts.push(cut);
    }
  }
  d.features.filter(x => x.type === 'notch').forEach((f, n) => {
    const depthAxis = flat ? 'X' : f.into === 'face' ? T : W, fullAxis = flat ? 'Z' : f.into === 'face' ? W : T;
    const depthSize = flat ? width : f.into === 'face' ? t : w, fullSize = flat ? thick : f.into === 'face' ? w : t;
    const lengthAxis = flat ? 'Y' : L;
    const near = f.u.ref === 'max' ? [at(f.u, length, -f.length), at(f.u, length)] : [at(f.u, length), at(f.u, length, f.length)];
    const deep = f.side === 'min' ? [0, f.depth] : [at({ref: 'max', value: f.depth}, depthSize), depthSize];
    const min = [], max = [];
    for (const [axis, range] of [[lengthAxis, near], [depthAxis, deep], [fullAxis, [0, fullSize]]]) {
      const i = 'XYZ'.indexOf(axis);
      [min[i], max[i]] = range;
    }
    cuts.push({id: `notch_${n + 1}`, name: `Notch ${n + 1}`, type: 'notch', min, max});
  });
  const ends = d.features.filter(x => x.type === 'cut');
  const oneAngle = ends.length && ends.every(f => f.angle === ends[0].angle);
  if (oneAngle) parameters.angle = {label: 'End angle', value: ends[0].angle, min: 0, max: Math.max(60, ends[0].angle)};
  for (const f of ends) {
    cuts.push({id: `${f.end === 'min' ? 'first' : 'last'}_end`, name: `${endName(d, f.end).replace(' end', '')} end cut`.replace(/^./, c => c.toUpperCase()), type: 'angle_cut', along: flat ? 'Y' : L, end: f.end, across: flat ? 'X' : W, long_side: f.long, angle: oneAngle ? '=angle' : f.angle});
  }
  const stock = flat ? null : d.stock.replace('x', '×');
  const noun = d.noun || (flat ? (d.kind === 'plate' ? 'plate' : 'panel') : 'board');
  const name = flat ? [d.material, noun].filter(Boolean).join(' ') : `${stock} ${noun}`;
  const material = flat
    ? `${d.kind === 'plate' ? [d.material, 'flat plate'].filter(Boolean).join(' ') : d.material === 'osb' ? 'OSB' : d.material || 'sheet'}, ${amount(d.thickness, d.units)}`
    : `${stock} lumber, actual ${amount(t, 'in').replace(' in', '')} × ${amount(w, 'in').replace(' in', '')}`;
  return {
    schema: 'ose.part/1',
    id: name.toLowerCase().replace('×', 'x').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name: name.replace(/^./, c => c.toUpperCase()),
    units: d.units,
    material: material.replace(/^./, c => c.toUpperCase()),
    use: '',
    source: null,
    parameters,
    base: {id: 'blank', name: noun.replace(/^./, c => c.toUpperCase()), type: 'block', size},
    cuts,
  };
}
