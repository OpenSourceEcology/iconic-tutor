// Evidence and validation belong to a specific revision. Reviews stay in this browser.
export const checks = [
  ['Functional', 'What file opened or regenerated? Cite the check and result.'],
  ['Engineering', 'Name the qualified reviewer and reference the calculation or decision.'],
  ['Independent reproduction', 'Who repeated the work? Cite their result.'],
  ['Physical test', 'Identify the specimen, procedure, date and result.']
];
export const verdicts = ['Consistent with the view','Discrepancy observed','Cannot tell from this view'];
export const format = 'ose.contribution/1';
const storageKey = subject => 'ose.review.1.' + subject;
export function historyFor(subject) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(subject)) || '[]');
    return Array.isArray(stored) ? stored.filter(entry => entry.record?.subject === subject) : [];
  } catch { return []; }
}
export function saveEntry(record, review = null) {
  const entries = historyFor(record.subject);
  const old = entries.find(e => e.record.id === record.id);
  if (old && JSON.stringify(old.record) !== JSON.stringify(record)) throw Error('Revision ID conflict. Keep both files for comparison.');
  if (old && !review) return old;
  const entry = {record, review};
  localStorage.setItem(storageKey(record.subject), JSON.stringify([entry, ...entries.filter(e => e !== old)]));
  return entry;
}
export function accepted(subject) {
  return historyFor(subject).find(e => e.review?.decision === 'reuse');
}
export function validateRecord(r, subject, areas) {
  const check = (s,n=2000) => typeof s === 'string' && s.trim() && s.length <= n;
  if (r?.format !== format || r.subject !== subject || !areas.includes(r.area) ||
      !['Document','Improve'].includes(r.mode) || !verdicts.includes(r.verdict) ||
      typeof r.id !== 'string' || typeof r.localPhoto !== 'boolean' || typeof r.date !== 'string' ||
      !/^[a-z0-9-]{8,64}$/i.test(r.id || '') || !Number.isFinite(Date.parse(r.date)) ||
      ![r.before,r.after,r.observation,r.next,r.source,r.reference,r.author].every(s=>check(s)) ||
      r.before.trim() === r.after.trim() || !Array.isArray(r.checks) || r.checks.length !== checks.length ||
      !r.checks.every(x=>x === '' || check(x)) ||
      !(r.pin === null || (Array.isArray(r.pin) && r.pin.length === 2 && r.pin.every(x=>Number.isFinite(x)&&x>=0&&x<=100)))) {
    throw Error('Check the subject, fields and evidence. The proposed text must differ from the starting point.');
  }
  if (subject==='ICHL-015' ? !['OC16','OC24'].includes(r.drawing) : r.drawing!==null) throw Error('Wrong drawing for this subject.');
  if (r.parent !== null && (typeof r.parent !== 'string' || !/^[a-z0-9-]{8,64}$/i.test(r.parent))) throw Error('Invalid parent revision.');
  return r;
}
