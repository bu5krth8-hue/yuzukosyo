const cacheKey = 'yuzu-last-published-newspaper-v1';
const cacheAge = 24 * 60 * 60 * 1000;
const kinds = new Set(['boss','rescue','adventure','pvp','town','ranking','attendance']);
const order = (a, b) => a.at - b.at || a.id.localeCompare(b.id);
export const validDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const validArticle = e => e && kinds.has(e.kind) && validDay(e.day) &&
  Number.isSafeInteger(e.at) && e.at >= Date.UTC(2020,0,1) && e.at <= Date.now()+300000 &&
  new Date(e.at+32400000).toISOString().slice(0,10) === e.day &&
  typeof e.id === 'string' && /^[a-f0-9]{64}$/.test(e.id) &&
  typeof e.headline === 'string' && e.headline.trim() && e.headline.length <= 160 &&
  typeof e.text === 'string' && e.text.trim() && e.text.length <= 700 &&
  Array.isArray(e.names) && e.names.length <= 8 && e.names.every(n => typeof n === 'string' && n.length <= 80);

export function readIssues(body) {
  if (body?.configured !== true || (body.data !== null &&
      (body.data?.schema !== 1 || !Array.isArray(body.data.events) || body.data.events.length > 600))) {
    throw Error('newspaper_schema');
  }
  const archive = new Map();
  for (const e of (body.data?.events || [])) {
    if (!validArticle(e)) {
      if (e && typeof e.headline==='string' && typeof e.text==='string' && (!e.headline.trim()||!e.text.trim())) continue;
      throw Error('newspaper_article');
    }
    if (!archive.has(e.day)) archive.set(e.day, []);
    archive.get(e.day).push(e);
  }
  let latest = null;
  for (const [day, events] of archive) {
    events.sort(order);
    // Rollup articles exist only after Stream Offline. Live event updates are provisional.
    const completion = events.findLast(e => e.kind === 'attendance' || e.kind === 'ranking');
    if (!completion) continue; // Older issues remain available via explicit history selection.
    const issue = {day, issuedAt: completion.at, events: events.filter(e => e.at <= completion.at)};
    archive.set(day, issue.events);
    if (!latest || issue.issuedAt > latest.issuedAt) latest = issue;
  }
  if(!latest&&body.lastPublished){
    latest=readIssues({configured:true,data:body.lastPublished}).latest;
    if(latest)archive.set(latest.day,latest.events);
  }
  if(latest)for(const day of archive.keys())if(day>latest.day)archive.delete(day);
  return {archive, latest};
}

// Only the published text is retained in this browser tab, never private state or portraits.
export function saveLatest(issue) {
  try {
    if (!issue) { sessionStorage.removeItem(cacheKey); return; }
    const events = issue.events.map(({id,kind,at,day,headline,text,names}) => ({id,kind,at,day,headline,text,names}));
    const payload = JSON.stringify({savedAt:Date.now(),events});
    if (payload.length <= 300000) sessionStorage.setItem(cacheKey,payload);
    else sessionStorage.removeItem(cacheKey);
  } catch { /* The current page can still retain its in-memory snapshot. */ }
}

export function cachedLatest() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(cacheKey));
    if (!Number.isSafeInteger(stored.savedAt) || stored.savedAt > Date.now() || Date.now()-stored.savedAt > cacheAge) return null;
    return readIssues({configured:true,data:{schema:1,events:stored.events}}).latest;
  } catch { return null; }
}

export const issueDate = day => day.replaceAll('-', ' / ') + '（日本時間）';
export const leadArticle = issue => issue.events.findLast(e => e.kind !== 'ranking' && e.kind !== 'attendance') || issue.events.at(-1);
