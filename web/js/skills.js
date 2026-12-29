// Milestones are earned by checks in the workbenches, never by opening a page.
// Local records are learning aids. They are not authenticated credentials.
export const SKILLS = {
  bench: {title:'Part Bench', goal:'Send a drawing to the shop that rebuilds the part exactly.', count:'dimensions'},
  reverse: {title:'Reverse engineering', goal:'Inspect a starter in Check the shape, reconstruct it and explain a dependency.', count:'parameters'},
  plain: {title:'Plain wall', goal:'Build the plain wall in order without hints or retries.', count:'steps'},
  coach: {title:'Window wall', goal:'Build the window wall in order without hints or retries.', count:'steps'},
  scale: {title:'Resize a part', goal:'Predict three positions after editing the model.', count:'predictions', requires:['reverse']},
  takeoff: {title:'Framing takeoff', goal:'Read the CAD panels and count the stock.', count:'checks', requires:['plain','coach']},
  cad: {title:'Design Home', goal:'Finish a CAD mission and send the home to Village.', count:'walls'},
  village: {title:'Village', goal:'Complete every campus goal together.', count:'goals'},
};
export const SKILL_KEY = 'iconic-tutor-skills-v1';
const FORMAT = 'iconic-tutor-portfolio-v1';
let memory;
function cleanRecords(input) {
  const result = {};
  for (const [id, {count}] of Object.entries(SKILLS)) {
    const row = input?.[id];
    if (!row) continue;
    if (typeof row.name !== 'string' || !Number.isSafeInteger(row[count]) || row[count] < 1 ||
      typeof row.date !== 'string' || !Number.isFinite(Date.parse(row.date))) throw Error('Invalid milestone.');
    result[id] = {name: row.name.slice(0,100), [count]:row[count], date:new Date(row.date).toISOString()};
  }
  return result;
}
export function skills() {
  if (memory) return structuredClone(memory);
  try { return cleanRecords(JSON.parse(localStorage.getItem(SKILL_KEY))); } catch { return {}; }
}
function save(records) {
  try { localStorage.setItem(SKILL_KEY, JSON.stringify(records)); memory = null; }
  catch { memory = records; }
  window.dispatchEvent(new Event('iconic:skills'));
}
export function volatileSkills() { return Boolean(memory || tempLog); }
export function recordSkill(id, data) {
  logAttempt(id,'Completed',true);
  const records = skills();
  const next = cleanRecords({[id]:{...data,date:new Date().toISOString()}})[id];
  if (!next) return;
  const count = SKILLS[id].count;
  if (records[id]?.name === next.name && records[id][count] === next[count]) return;
  records[id] = next;
  save(records);
}
export function portfolio(builder, records = skills(), feedback = '', practice = practiceLog()) {
  if (typeof builder !== 'string' || typeof feedback !== 'string') throw Error('Invalid portfolio.');
  return {format:FORMAT, builder:builder.trim().slice(0,60) || 'Anonymous', records:cleanRecords(records), practice:cleanLog(practice), feedback:feedback.slice(0,1600)};
}
export function readPortfolio(raw) {
  if (raw?.format !== FORMAT || !raw.records || typeof raw.builder !== 'string') throw Error('Choose a Tutor portfolio JSON file.');
  return portfolio(raw.builder, raw.records, raw.feedback, raw.practice || []);
}
export function restorePortfolio(raw) {
  const {records,practice} = readPortfolio(raw);
  const merged = skills();
  for (const [id, record] of Object.entries(records)) {
    if (!merged[id] || merged[id].date < record.date) merged[id] = record;
  }
  const byDate = new Map([...practice,...practiceLog()].map(row => [row.date+row.skill+row.topic,row]));
  storeLog([...byDate.values()].sort((a,b) => a.date.localeCompare(b.date)).slice(-40));
  save(merged);
}

const LOG_KEY = 'iconic-tutor-attempts-v1';
let tempLog;
function cleanLog(log) {
  if (!Array.isArray(log)) throw Error('Invalid practice log.');
  return log.slice(-40).map(row => {
    if (!Object.hasOwn(SKILLS,row?.skill) || typeof row.topic !== 'string' ||
      typeof row.date !== 'string' || !Number.isFinite(Date.parse(row.date))) throw Error('Invalid attempt.');
    return {skill:row.skill,topic:row.topic.slice(0,80),date:new Date(row.date).toISOString(),passed:row.passed === true};
  });
}
export function practiceLog() {
  if (typeof window === 'undefined') return [];
  if (tempLog) return structuredClone(tempLog);
  try { return cleanLog(JSON.parse(localStorage.getItem(LOG_KEY) || '[]')); } catch { return []; }
}
function storeLog(rows) {
  try { localStorage.setItem(LOG_KEY,JSON.stringify(rows)); tempLog = null; }
  catch { tempLog = rows; }
}
export function logAttempt(skill,topic,passed = false) {
  const log = practiceLog();
  if (passed && !log.some(r => r.skill === skill && !r.passed)) return;
  if (passed && log.findLast(r => r.skill === skill)?.passed) return;
  storeLog(cleanLog([...log,{skill,topic,passed,date:new Date().toISOString()}]));
}
export function suggestedPractice(log) {
  const cleared = new Set(), topics = new Map();
  for (const row of [...log].reverse()) {
    if (row.passed) cleared.add(row.skill);
    else if (!cleared.has(row.skill)) {
      const key = row.skill + '/' + row.topic;
      const prior = topics.get(key);
      topics.set(key,{...row,count:(prior?.count || 0)+1});
    }
  }
  return [...topics.values()].sort((a,b) => b.count-a.count)[0];
}
export function unlocked(id,records) {
  return (SKILLS[id].requires || []).every(skill => records[skill]);
}
