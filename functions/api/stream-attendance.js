// Authenticated, read-only view of confirmed stream attendance. No visit/RPG operations.
// The browser cannot choose an owner or address records by a public identifier.
import {json, sameOrigin} from './town-support.js';
import {currentSession, hash, randomToken} from './rpg-account.js';
import {readBody} from './rpg-info.js';

const DAY=86400000, LIMIT=128, TTL=365*DAY, JST=9*3600000;
const time=t=>new Date(t+JST).toISOString();
const month=(t,offset=0)=>{
  const d=new Date(t+JST);
  return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+offset,1)).toISOString().slice(0,7);
};
const days=m=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate();
const range=(t,n)=>Array.from({length:n},(_,i)=>month(t,-i));
const exact=(o,...keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const token=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const answer=(data,status=200)=>{
  const out=json(data,status);
  out.headers.set('Cache-Control','private, no-store, max-age=0');
  out.headers.set('CDN-Cache-Control','no-store');
  out.headers.set('Cloudflare-CDN-Cache-Control','no-store');
  out.headers.set('Vary','Cookie, Origin, X-RPG-CSRF, Authorization');
  return out;
};
const done=data=>answer({ok:true,...data});
const fail=n=>answer({error:({400:'invalid',401:'login',403:'forbidden',409:'stale',429:'capacity'})[n]||'unavailable'},n);
const roster=`SELECT json_extract(value,'$.id') pid,json_extract(value,'$.name') label
 FROM json_each((SELECT value FROM web_rpg_snapshot WHERE key='yuzu_rpg_public_v1'),'$.players')
 GROUP BY pid HAVING count(*)=1`;
const session=`SELECT a.version FROM rpg_accounts a JOIN rpg_account_sessions s ON a.public_id=s.public_id
 WHERE s.token_hash=? AND s.csrf=? AND s.expires_at>? AND a.version=s.version AND a.active=1 AND a.public_id=?`;
const live=` FROM stamp318_opt o JOIN rpg_accounts a ON a.public_id=o.public_id AND a.version=o.version AND a.active=1
 JOIN (${roster}) p ON p.pid=o.public_id`;
// Compare full JST day boundaries. Legacy month-only choices have no new consent.
const fromMonth=day=>day?.slice(0,7);
const dayOf=t=>time(t).slice(0,10);
const validStart=v=>v===null||typeof v==='string'&&/^20[0-9]{2}-(0[1-9]|1[012])-(0[1-9]|[12][0-9]|3[01])$/.test(v)&&+v.slice(8)<=days(fromMonth(v));
const fromDay=(v,m)=>fromMonth(v)===m?+v.slice(8):1;
const scopes="(o.card_from IS NULL OR length(o.card_from)=10) AND (o.rank_from IS NULL OR length(o.rank_from)=10)";
const enabled='EXISTS(SELECT 1 FROM stamp318_gate WHERE k=1 AND enabled=1)';
const validName=name=>typeof name==='string'&&name.trim()&&name.length<=100&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name)
  && !/^(?:nightbot|yuzukosyo07|柚胡椒07)$|(?:bot|ボット)$/iu.test(name.normalize('NFKC').trim());
const params=(me,t)=>[me.token_hash,me.csrf,t,me.public_id];
const tasks=(db,sql,...args)=>db.prepare(sql).bind(...args);
async function cleanup(db,t){
  // Visible windows are checked independently on every query, even while the PC is offline.
  // Use indexed endpoints for month rollover. No DELETE statements on a normal visit.
  const stale=await tasks(db,`SELECT
    EXISTS(SELECT 1 FROM stamp318_card WHERE ym<?) OR EXISTS(SELECT 1 FROM stamp318_card WHERE ym>?) OR
    EXISTS(SELECT 1 FROM stamp318_board WHERE ym<?) OR EXISTS(SELECT 1 FROM stamp318_board WHERE ym>?) OR
    EXISTS(SELECT 1 FROM stamp318_opt o WHERE o.expires<=? OR NOT EXISTS
    (SELECT 1 FROM rpg_accounts a WHERE a.public_id=o.public_id AND a.active=1 AND a.version=o.version)) AS dirty`,
    month(t,-1),month(t),month(t,-11),month(t),t).first();
  if(!stale?.dirty)return;
  await db.batch([
    tasks(db,'DELETE FROM stamp318_card WHERE ym<? OR ym>?',month(t,-1),month(t)),
    tasks(db,'DELETE FROM stamp318_board WHERE ym<? OR ym>?',month(t,-11),month(t)),
    tasks(db,`DELETE FROM stamp318_opt WHERE expires<=? OR NOT EXISTS
      (SELECT 1 FROM rpg_accounts a WHERE a.public_id=stamp318_opt.public_id AND a.active=1 AND a.version=stamp318_opt.version)`,t)
  ]);
}

async function member(db,me,d,t,writerReady){
  if(!hex(me.public_id))return fail(403);
  const q=(sql,...a)=>tasks(db,sql,...a);
  const auth=params(me,t);
  const state=async()=>q(`SELECT g.enabled,g.epoch,g.last_at,a.version,o.card_from,o.rank_from,o.updated,o.expires,
    CASE WHEN g.enabled=1 AND ?=1 THEN EXISTS(SELECT 1 FROM (${roster}) p WHERE p.pid=?) ELSE 0 END listed
    FROM stamp318_gate g JOIN (${session}) a LEFT JOIN stamp318_opt o ON o.public_id=? AND o.version=a.version AND o.expires>?
    WHERE g.k=1`,writerReady?1:0,me.public_id,...auth,me.public_id,t).first();
  const s=await state();
  if(!s)return fail(403);
  // During the safety hold never accept new consent, even if only one switch is set.
  const paused=s.enabled!==1||!writerReady;
  const active=!paused&&s.listed===1;
  const proof=await hash('attendance-form-v2:'+me.token_hash+':'+s.epoch+':'+dayOf(t));
  if(d.action==='settings'&&exact(d,'action')){
    return done({now:t,active,paused,listed:!!s.listed,proof,card:s.card_from,rank:s.rank_from,expires:s.expires,
      months:range(t,12),next:month(t,1),tomorrow:dayOf(t+DAY),synced:active?s.last_at||null:null});
  }
  if(d.action==='withdraw'&&exact(d,'action','proof')){
    if(proof!==d.proof)return fail(409);
    if(!s.expires)return done({removed:true});
    const row=await q(`DELETE FROM stamp318_opt WHERE public_id=? AND version=?
       AND EXISTS(${session}) AND EXISTS(SELECT 1 FROM stamp318_gate WHERE k=1 AND epoch=?) RETURNING 1 gone`,
       me.public_id,s.version,...params(me,Date.now()),s.epoch).first();
    return row?done({removed:true}):fail(409);
  }
  if(!active)return fail(403);
  if(d.action==='consent'&&exact(d,'action','proof','card','rank','policy','pastCard','pastRank')){
    if(d.proof!==proof)return fail(409);
    const scope=(v,old,past)=>{
      if(typeof past!=='boolean'||!validStart(v))return false;
      if(past)return !!v&&[month(t)+'-01',month(t,-1)+'-01'].includes(v);
      return v===null||v===old||v===dayOf(t+DAY)||v===month(t,1)+'-01';
    };
    if(d.policy!=='attendance-2'||!scope(d.card,s.card_from,d.pastCard)||!scope(d.rank,s.rank_from,d.pastRank)||(!d.card&&!d.rank))return fail(400);
    if(!s.expires&&(await db.prepare('SELECT count(*) n FROM stamp318_opt').first()).n>=LIMIT)return fail(429);
    const ticket=randomToken();
    const row=await q(`INSERT INTO stamp318_opt(public_id,version,ticket,card_from,rank_from,updated,expires)
      SELECT ?,?,?,?,?,?,? WHERE EXISTS(${session} AND a.version=? AND a.public_id IN (SELECT pid FROM (${roster})))
      AND EXISTS(SELECT 1 FROM stamp318_gate WHERE k=1 AND enabled=1 AND epoch=?)
      AND (EXISTS(SELECT 1 FROM stamp318_opt WHERE public_id=?) OR (SELECT count(*) FROM stamp318_opt)<?)
      ON CONFLICT(public_id) DO UPDATE SET version=excluded.version,ticket=excluded.ticket,
        card_from=excluded.card_from,rank_from=excluded.rank_from,updated=excluded.updated,expires=excluded.expires
      RETURNING 1 stored`,me.public_id,s.version,ticket,d.card,d.rank,t,t+TTL,...params(me,Date.now()),s.version,s.epoch,me.public_id,LIMIT).first();
    return row?done({stored:true}):fail(409);
  }
  if(!exact(d,'action','month')||typeof d.month!=='string')return fail(400);
  const ym=d.month;
  const check=` EXISTS(${session} AND a.public_id IN (SELECT pid FROM (${roster}))) AND ${enabled}`;
  if(['board','year','board-png','year-png'].includes(d.action)){
    const annual=d.action.startsWith('year'),span=range(t,12).filter(m=>annual?m.slice(0,4)===ym:m===ym);
    if(!span.length)return fail(400);
    // Sum every consenting participant before choosing ten. Never sum monthly top tens.
    // Year tie break uses the first available month then its eligible tie order only.
    const records=await q(`SELECT p.label,SUM(b.total) total,MAX(b.at) at,
      MIN(b.ym||printf('%03d',b.tie)) first_key,group_concat(b.ym) covered
      FROM (${roster}) p CROSS JOIN stamp318_opt o ON o.public_id=p.pid
      CROSS JOIN rpg_accounts a ON a.public_id=o.public_id AND a.version=o.version AND a.active=1
      CROSS JOIN stamp318_board b ON b.public_id=o.public_id AND b.ym BETWEEN ? AND ?
      WHERE o.expires>? AND ${scopes} AND substr(o.rank_from,1,7)<=b.ym AND ${check}
      GROUP BY o.public_id ORDER BY total DESC,first_key ASC,o.public_id ASC LIMIT 129`,
      span.at(-1),span[0],t,...params(me,Date.now())).all();
    if(!records.success||records.results.length>LIMIT)return fail(503);
    const rows=records.results.filter(r=>validName(r.label)).slice(0,10);
    if(d.action.endsWith('-png')&&!rows.length)return fail(409);
    const covered=[...new Set(rows.flatMap(r=>r.covered.split(',')))].sort();
    return done({month:ym,now:t,at:rows.length?Math.max(...rows.map(r=>r.at)):null,covered,
      rows:rows.map(r=>({name:r.label,total:r.total}))});
  }
  if(!['card','png'].includes(d.action)||!range(t,2).includes(ym))return fail(400);
  if(!s.card_from||!validStart(s.card_from)||fromMonth(s.card_from)>ym||s.card_from>dayOf(t))return fail(403);
  const card=await q(`SELECT c.bits,c.winner,c.at,
    EXISTS(SELECT 1 FROM stamp318_card prev WHERE prev.public_id=o.public_id AND prev.ym=? AND prev.winner=1 AND o.card_from<=(prev.ym||'-01')) prior ${live}
    JOIN stamp318_card c ON c.public_id=o.public_id
    WHERE o.public_id=? AND o.expires>? AND c.ym=? AND substr(o.card_from,1,7)<=c.ym AND ${scopes} AND ${check}`,
    month(t,-1),me.public_id,t,ym,...params(me,Date.now())).first();
  if(!card)return d.action==='png'?fail(409):done({month:ym,now:t,record:null});
  const dates=Array.from({length:days(ym)},(_,i)=>i+1).filter(n=>n>=fromDay(s.card_from,ym)&&card.bits&(1<<(n-1)));
  return done({month:ym,now:t,record:{dates,at:card.at,winner:!!card.winner,prior:ym===month(t)&&!!card.prior}});
}

async function allowed(db,at,now){
  const ok=await tasks(db,`SELECT o.public_id,o.ticket,o.card_from,o.rank_from ${live}
    WHERE o.expires>? AND o.updated<=? AND ${scopes} AND (o.card_from<=? OR o.rank_from<=?) ORDER BY o.ticket LIMIT 129`,
    now,at,dayOf(at),dayOf(at)).all();
  if(!ok.success||ok.results.length>LIMIT||!ok.results.every(o=>hex(o.public_id)&&token(o.ticket)&&validStart(o.card_from)&&validStart(o.rank_from)))throw Error('list');
  return ok.results;
}

function normalizeSnapshot(body,opt,now){
  const {at,months,entries}=body;
  const dates=range(at,2).filter(ym=>range(now,2).includes(ym));
  if(!Array.isArray(months)||!months.length||months.length>2||months.some((m,i)=>!dates.includes(m)||i>0&&m>=months[i-1]))return null;
  if(!Array.isArray(entries)||entries.length!==opt.length)return null;
  const keys=new Map(opt.map(row=>[row.ticket,row]));
  const seen=new Set(),ties=new Map(),rows=[],remove=[];
  for(const entry of entries){
    if(!exact(entry,'ticket','values')||!keys.has(entry.ticket)||seen.has(entry.ticket))return null;
    const o=keys.get(entry.ticket);
    seen.add(o.ticket);
    // One undifferentiated absence for blocked, unverified, missing, duplicate and excluded IDs.
    if(entry.values===null){remove.push(o.ticket);continue;}
    if(!Array.isArray(entry.values))return null;
    const expected=months.filter(m=>o.card_from&&o.card_from<=dayOf(at)&&m>=fromMonth(o.card_from)||o.rank_from&&o.rank_from<=dayOf(at)&&m>=fromMonth(o.rank_from));
    if(entry.values.length!==expected.length)return null;
    for(const [i,v] of entry.values.entries()){
      const m=expected[i], cap=m===month(at)?Number(time(at).slice(8,10)):days(m);
      const card=!!(o.card_from&&o.card_from<=dayOf(at)&&fromMonth(o.card_from)<=m),rank=!!(o.rank_from&&o.rank_from<=dayOf(at)&&fromMonth(o.rank_from)<=m);
      if(!exact(v,'ym',...(card?['bits','winner']:[]),...(rank?['total','tie']:[]))||v.ym!==m)return null;
      if(card&&(!integer(v.bits,0,2**cap-1)||typeof v.winner!=='boolean'||v.winner&&(m!==month(at,-1)||!v.bits)))return null;
      if(card&&(v.bits%(2**(fromDay(o.card_from,m)-1))!==0||v.winner&&fromDay(o.card_from,m)>1))return null;
      if(rank){
        if(!integer(v.total,0,cap-fromDay(o.rank_from,m)+1)||!integer(v.tie,v.total?1:0,v.total?LIMIT:0))return null;
        if(card){
          const a=fromDay(o.card_from,m),b=fromDay(o.rank_from,m);
          const shared=(v.bits>>>(Math.max(a,b)-1)).toString(2).split('1').length-1;
          if(v.total<shared||v.total>shared+Math.max(0,a-b))return null;
        }
        if(v.total){
          if(!ties.has(m))ties.set(m,[]);
          ties.get(m).push([v.tie,v.total]);
        }
      }
      rows.push({k:o.ticket,m,b:card?v.bits:null,w:card&&v.winner?1:0,n:rank?v.total:null,r:rank?v.tie:null});
    }
  }
  for(const set of ties.values()){
    set.sort((a,b)=>a[0]-b[0]);
    if(set.some(([order,n],i)=>order!==i+1||i>0&&set[i-1][1]<n))return null;
  }
  return {rows,remove};
}

async function writer(db,d,t){
  if(!integer(d.rev,0,Number.MAX_SAFE_INTEGER)||!integer(d.at,t-300000,t+15000))return fail(409);
  const q=(sql,...a)=>tasks(db,sql,...a);
  const gate=await db.prepare('SELECT * FROM stamp318_gate WHERE k=1').first();
  if(!gate?.enabled)return fail(403);
  if(d.action==='plan'&&exact(d,'action','at','rev')){
    if(d.at<=gate.last_at||d.rev<gate.last_rev)return fail(409);
    const opt=await allowed(db,d.at,t),nonce=randomToken();
    if(!opt.length)return done({nonce,now:t,at:d.at,rev:d.rev,list:[]});
    const fresh=await q(`UPDATE stamp318_gate SET nonce=?,issued=?,captured=?,ledger_rev=?
      WHERE k=1 AND enabled=1 AND epoch=? AND last_at<? AND last_rev<=? RETURNING 1 valid`,
      nonce,t,d.at,d.rev,gate.epoch,d.at,d.rev).first();
    if(!fresh)return fail(409);
    // Salt the existing numeric-ID proof anew on every request. No raw IDs or player names.
    const list=await Promise.all(opt.map(async o=>({
      ticket:o.ticket,tag:await hash('stream-attendance-1:'+nonce+':'+o.public_id),
      card:o.card_from,rank:o.rank_from
    })));
    return done({nonce,now:t,at:d.at,rev:d.rev,list});
  }
  if(d.action!=='commit'||!exact(d,'action','nonce','at','rev','months','entries')||!token(d.nonce))return fail(400);
  const digest=await hash(JSON.stringify(d));
  const ack=()=>done({saved:true,at:d.at,rev:d.rev});
  if(gate.last_nonce===d.nonce&&gate.last_digest===digest)return ack();
  if(gate.nonce!==d.nonce||gate.captured!==d.at||gate.ledger_rev!==d.rev||t-gate.issued>120000||
      gate.issued>t||gate.last_at>=d.at||gate.last_rev>d.rev)return fail(409);
  const opt=await allowed(db,d.at,t);
  const parsed=normalizeSnapshot(d,opt,gate.issued);
  if(!parsed)return fail(400);
  // A plan can span midnight JST. Keep the original ledger dates, discard expired daily rows.
  const validMonths=d.months.filter(m=>range(t,2).includes(m));
  if(!validMonths.length)return fail(409);
  const rows=JSON.stringify(parsed.rows.filter(r=>validMonths.includes(r.m))),remove=JSON.stringify(parsed.remove);
  // D1 batch is a single transaction. All statements repeat the same versioned precondition.
  const guard=`EXISTS(SELECT 1 FROM stamp318_gate WHERE k=1 AND enabled=1 AND nonce=? AND epoch=? AND last_at<?)`;
  const g=[d.nonce,gate.epoch,d.at];
  const discard=`public_id IN (SELECT public_id FROM stamp318_opt WHERE ticket IN (SELECT value FROM json_each(?)))`;
  // Probe the unique ticket index once per row. Check the roster set after this lookup.
  const apply=` FROM json_each(?) j CROSS JOIN stamp318_opt o ON o.ticket=json_extract(j.value,'$.k')
    CROSS JOIN rpg_accounts a ON a.public_id=o.public_id AND a.active=1 AND a.version=o.version
    WHERE CAST(o.public_id AS TEXT) IN (SELECT pid FROM (${roster})) AND o.expires>? AND ${guard}`;
  const result=await db.batch([
    q(`DELETE FROM stamp318_card WHERE ${discard} AND ${guard}`,remove,...g),
    q(`DELETE FROM stamp318_board WHERE ${discard} AND ${guard}`,remove,...g),
    q(`INSERT INTO stamp318_card(public_id,ym,bits,winner,at)
       SELECT o.public_id,json_extract(j.value,'$.m'),json_extract(j.value,'$.b'),json_extract(j.value,'$.w'),?
       ${apply} AND substr(o.card_from,1,7)<=json_extract(j.value,'$.m') AND json_extract(j.value,'$.b') IS NOT NULL
       ON CONFLICT(public_id,ym) DO UPDATE SET bits=excluded.bits,winner=excluded.winner,at=excluded.at`,
       d.at,rows,t,...g),
    q(`DELETE FROM stamp318_board WHERE ym IN (SELECT value FROM json_each(?)) AND ${guard}`,JSON.stringify(validMonths),...g),
    q(`INSERT INTO stamp318_board(public_id,ym,total,tie,at)
       SELECT o.public_id,json_extract(j.value,'$.m'),json_extract(j.value,'$.n'),json_extract(j.value,'$.r'),?
       ${apply} AND substr(o.rank_from,1,7)<=json_extract(j.value,'$.m') AND json_extract(j.value,'$.n')>0`,
       d.at,rows,t,...g),
    q(`UPDATE stamp318_gate SET last_at=?,last_rev=?,last_nonce=?,last_digest=?,nonce=NULL
      WHERE k=1 AND ${guard} RETURNING last_at`,d.at,d.rev,d.nonce,digest,...g)
  ]);
  return result.at(-1)?.results?.[0]?.last_at===d.at?ack():fail(409);
}

async function pcAuth(request,env){
  if(request.headers.get('X-Stamp-PC')!=='1'||['Cookie','Origin','Sec-Fetch-Site','X-RPG-CSRF'].some(h=>request.headers.has(h)))return false;
  const credential=request.headers.get('Authorization')||'';
  if(!/^Stamp [0-9a-f]{64}$/.test(credential)||!hex(env.STREAM_ATTENDANCE_WRITE_SHA256))return false;
  const digest=await hash('stream-pc-v1:'+credential.slice(6));
  const utf=new TextEncoder();
  return crypto.subtle.timingSafeEqual(utf.encode(digest),utf.encode(env.STREAM_ATTENDANCE_WRITE_SHA256));
}

export async function onRequest({request,env}){
  if(request.method!=='POST')return fail(405);
  if(new URL(request.url).search||request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail(400);
  const db=env.RPG_SUPPORT;
  if(!db)return fail(503);
  try{
    const pc=request.headers.has('X-Stamp-PC')||request.headers.has('Authorization');
    let me=null;
    if(pc){
      if(!await pcAuth(request,env))return fail(403);
    }else{
      if(!sameOrigin(request))return fail(403);
      me=await currentSession(request,db);
      if(!me)return fail(401);
      if(!me.csrf||me.csrf!==request.headers.get('X-RPG-CSRF'))return fail(403);
    }
    const body=await readBody(request,pc?60000:768).catch(()=>null);
    if(!body||typeof body.action!=='string'||Array.isArray(body))return fail(400);
    if(pc&&body.action==='status'&&exact(body,'action')){
      // Dedicated key only. Never return consent information or identities, never write.
      const row=await db.prepare('SELECT enabled FROM stamp318_gate WHERE k=1').first();
      return row?done({enabled:row.enabled===1}):fail(503);
    }
    const t=Date.now();
    if(pc||body.action==='settings'||body.action==='consent')await cleanup(db,t);
    return pc?await writer(db,body,t):await member(db,me,body,t,hex(env.STREAM_ATTENDANCE_WRITE_SHA256));
  }catch{return fail(503)}
}
