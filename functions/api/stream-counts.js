// Login-only activity rankings. No attendance ledger, PC source ID, text or visitor writes.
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
const fromMonth=day=>day?.slice(0,7);
const dayOf=t=>time(t).slice(0,10);
const validStart=v=>v===null||typeof v==='string'&&/^20[0-9]{2}-(0[1-9]|1[012])-(0[1-9]|[12][0-9]|3[01])$/.test(v)&&+v.slice(8)<=days(fromMonth(v));
const validName=name=>typeof name==='string'&&name.trim()&&name.length<=100&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name)
  && !/^(?:nightbot|yuzukosyo07|柚胡椒07)$|(?:bot|ボット)$/iu.test(name.normalize('NFKC').trim());
const params=(me,t)=>[me.token_hash,me.csrf,t,me.public_id];
const tasks=(db,sql,...args)=>db.prepare(sql).bind(...args);
const cats=['comments','points'];
// A legacy 32-byte unpadded base64url ticket never ends in "2".
// Keep 40 random characters and a separate policy tag, with the same
// ticket length, protocol and schema. Existing consents are never upgraded.
const changes=ticket=>token(ticket)&&ticket.endsWith('-v2');
const issue=cat=>cat==='points'?randomToken().slice(0,40)+'-v2':randomToken();
const terms=cat=>cat==='points'?'redemptions-2':'activity-1';
const scope=k=>k==='comments'?'human':'custom-confirmed';
const gate="public_id='!' AND category='gate'";
const exists="EXISTS(SELECT 1 FROM count_opt WHERE "+gate+" AND version=1 AND updated=?)";
const source='SELECT version,updated FROM count_opt WHERE '+gate;
const listed='SELECT pid FROM ('+roster+')';
const restrict="o.category IN('comments','points') AND o.expires>? AND o.updated<=? AND o.since_day<=?";
async function clean(db,t){
 const q=(sql,...a)=>tasks(db,sql,...a);
 const dead="category!='gate' AND (expires<=? OR NOT EXISTS(SELECT 1 FROM rpg_accounts a WHERE a.public_id=count_opt.public_id AND a.active=1 AND a.version=count_opt.version) OR CAST(public_id AS TEXT) NOT IN (SELECT pid FROM ("+roster+") WHERE pid IS NOT NULL))";
 const wide='ym<? OR ym>?',span=[month(t,-11),month(t)];
 const found=await q('SELECT EXISTS(SELECT 1 FROM count_opt WHERE '+dead+') bad,EXISTS(SELECT 1 FROM count_month WHERE '+wide+') outside',t,...span).first();
 const batch=[];
 if(found?.bad)batch.push(q('DELETE FROM count_opt WHERE '+dead,t));
 if(found?.outside)batch.push(q('DELETE FROM count_month WHERE '+wide,...span));
 if(batch.length)await db.batch(batch);
}
async function member(db,me,d,t,ready){
 if(!hex(me.public_id)||!cats.includes(d.metric))return fail(400);
 const q=(sql,...a)=>tasks(db,sql,...a),id=me.public_id,cat=d.metric;
 const s=await q('SELECT g.version enabled,g.updated epoch,u.version,o.ticket,o.since_day,o.expires,EXISTS(SELECT 1 FROM ('+roster+') WHERE pid=?) listed FROM ('+source+') g CROSS JOIN ('+session+') u LEFT JOIN count_opt o ON o.public_id=? AND o.category=? AND o.version=u.version AND o.expires>?',id,...params(me,t),id,cat,t).first();
 if(!s)return fail(403);
 const paused=!ready||s.enabled!==1, active=!paused&&s.listed===1;
 const proof=await hash([cat==='points'?'counts-opt-v2':'counts-opt-v1',me.token_hash,cat,dayOf(t),s.epoch,s.ticket||''].join(':'));
 if(d.action==='settings'&&exact(d,'action','metric')){
   return done({now:t,active,paused,enabled:!!s.ticket,...(cat==='points'?{followup:!!s.ticket&&changes(s.ticket)}:{}),from:s.since_day||null,expires:s.expires||null,proof,tomorrow:dayOf(t+DAY),months:range(t,12)});
 }
 if(d.action==='withdraw'&&exact(d,'action','metric','proof')){
   if(d.proof!==proof)return fail(409);
   if(!s.ticket)return done({removed:true});
   const row=await q('DELETE FROM count_opt WHERE public_id=? AND category=? AND ticket=? AND version=? AND EXISTS('+session+') RETURNING 1 AS ok',
     id,cat,s.ticket,s.version,...params(me,Date.now())).first();
   return row?.ok?done({removed:true}):fail(409);
 }
 if(!active)return fail(403);
 if(d.action==='consent'&&exact(d,'action','metric','proof','start','agreed','policy')){
   if(d.proof!==proof||s.ticket)return fail(409);
   // No retrospective imports. Any future policy change requires fresh opt-in.
   if(d.policy!==terms(cat)||d.agreed!==true||d.start!==dayOf(t+DAY))return fail(400);
   const row=await q('INSERT INTO count_opt(public_id,category,version,ticket,since_day,updated,expires) SELECT ?,?,?,?,?,?,? WHERE EXISTS('+session+') AND '+exists+' AND ? IN ('+listed+') AND (SELECT COUNT(*) FROM count_opt WHERE category=?)<? ON CONFLICT(public_id,category) DO NOTHING RETURNING 1 AS ok',
     id,cat,s.version,issue(cat),d.start,t,t+TTL,...params(me,Date.now()),s.epoch,id,cat,LIMIT).first();
   return row?.ok?done({saved:true}):fail(409);
 }
 if(!exact(d,'action','metric','month')||!['board','year','board-png','year-png'].includes(d.action))return fail(400);
 const yr=d.action.startsWith('year'),span=range(t,12).filter(m=>(yr?m.slice(0,4):m)===d.month);
 if(!span.length)return fail(400);
 const raw=await q('SELECT p.label name,SUM(b.total) total,MAX(o.last_sync) latest,group_concat(b.ym) covered FROM ('+roster+') p CROSS JOIN count_opt o ON o.public_id=p.pid AND o.category=? CROSS JOIN rpg_accounts a ON a.public_id=o.public_id AND a.active=1 AND a.version=o.version CROSS JOIN count_month AS b INDEXED BY count_user ON b.public_id=o.public_id AND b.category=o.category WHERE b.ym BETWEEN ? AND ? AND o.expires>? AND b.ym>=substr(o.since_day,1,7) AND '+exists+' AND EXISTS('+session+') GROUP BY o.public_id ORDER BY total DESC,name COLLATE NOCASE ASC,o.public_id ASC LIMIT 129',
     cat,span.at(-1),span[0],t,s.epoch,...params(me,Date.now())).all();
 if(!raw.success||raw.results.length>LIMIT)return fail(503);
 const visible=raw.results.filter(r=>validName(r.name)&&r.total>0).slice(0,10);
 if(!visible.length&&d.action.endsWith('-png'))return fail(409);
 return done({now:t,month:d.month,metric:cat,scope:scope(cat),at:visible.length?Math.max(...visible.map(v=>v.latest)):null,
   covered:[...new Set(visible.flatMap(v=>v.covered.split(',')))].sort(),rows:visible.map(({name,total})=>({name,total})),state:visible.length?'verified':'unavailable'});
}

async function sig(secret,at,issued,epoch,nonce,cat,list){
 const encoder=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const value=JSON.stringify([at,issued,epoch,nonce,cat,list.map(v=>v.ticket)]);
 const out=await crypto.subtle.sign('HMAC',key,encoder.encode(value));
 return Array.from(new Uint8Array(out),v=>v.toString(16).padStart(2,'0')).join('');
}
async function grants(db,t,at){
 const data=await tasks(db,'SELECT o.ticket,o.public_id,o.category,o.since_day,o.last_sync FROM count_opt o CROSS JOIN rpg_accounts a ON a.public_id=o.public_id AND a.active=1 AND o.version=a.version WHERE '+restrict+' AND CAST(o.public_id AS TEXT) IN ('+listed+') ORDER BY o.ticket LIMIT 257',t,at,dayOf(at)).all();
 if(!data.success||data.results.length>2*LIMIT||data.results.some(v=>!token(v.ticket)||!hex(v.public_id)||!validStart(v.since_day)||!v.since_day))throw Error('eligibility');
 return data.results;
}
async function writer(db,d,t,secret){
 const q=(sql,...a)=>tasks(db,sql,...a),g=await db.prepare(source).first();
 if(!g||g.version!==1)return fail(403);
 if(!integer(d.at,t-300000,t+15000))return fail(409);
 if(d.action==='plan'&&exact(d,'action','at')){
   const group=await grants(db,t,d.at),nonce=randomToken(),scopes={};
   for(const cat of cats){
     const list=group.filter(v=>v.category===cat);
     if(!list.length)continue;
     if(list.length>LIMIT||list.some(v=>v.last_sync>=d.at))return fail(409);
     scopes[cat]={seal:await sig(secret,d.at,t,g.updated,nonce,cat,list),
       list:await Promise.all(list.map(async p=>({ticket:p.ticket,start:p.since_day,
         tag:await hash('hp-counts-1:'+nonce+':'+p.public_id)})))};
   }
   return done({at:d.at,issued:t,nonce,scopes});
 }
 if(d.action!=='commit'||!exact(d,'action','metric','at','issued','nonce','seal','entries')||!cats.includes(d.metric)
    ||!token(d.nonce)||!hex(d.seal)||!Array.isArray(d.entries)||!integer(d.issued,t-120000,t))return fail(400);
 const cat=d.metric,group=(await grants(db,t,d.at)).filter(v=>v.category===cat);
 if(group.length===0||group.length>LIMIT||group.length!==d.entries.length)return fail(409);
 const expected=await sig(secret,d.at,d.issued,g.updated,d.nonce,cat,group);
 const u=new TextEncoder();
 if(!crypto.subtle.timingSafeEqual(u.encode(d.seal),u.encode(expected)))return fail(409);
 // Only a full, freshly reviewed snapshot is legal. A null entry erases that person's totals.
 const rows=[],retained=range(t,12);
 for(const [i,entry] of d.entries.entries()){
   const p=group[i];
   if(!exact(entry,'ticket','values')||entry.ticket!==p.ticket)return fail(400);
   const values=entry.values;
   if(values===null)continue;
   if(!Array.isArray(values)||values.length<1||values.length>12)return fail(400);
   const seen=new Set();
   for(const v of values){
     if(!exact(v,'ym','total')||!integer(v.total,1,5000000)||seen.has(v.ym)||!range(d.at,12).includes(v.ym)
        ||v.ym<p.since_day.slice(0,7))return fail(400);
     seen.add(v.ym);
     if(retained.includes(v.ym))rows.push([p.ticket,v.ym,v.total]);
   }
 }
 const ack=()=>done({saved:true,metric:cat,at:d.at});
 if(group.every(x=>x.last_sync===d.at))return ack();
 if(group.some(x=>x.last_sync>=d.at))return fail(409);
 const packed=JSON.stringify(rows);
 // At most 1,536 rows. Re-use the unique ticket and per-user month indexes.
 const tickets=JSON.stringify(group.map(o=>o.ticket));
 const guard=exists+' AND ?=(SELECT COUNT(*) FROM json_each(?) j CROSS JOIN count_opt o ON o.ticket=j.value CROSS JOIN rpg_accounts a ON a.public_id=o.public_id AND o.version=a.version AND a.active=1 WHERE o.category=? AND o.last_sync<? AND o.expires>? AND CAST(o.public_id AS TEXT) IN ('+listed+'))';
 const pars=[g.updated,group.length,tickets,cat,d.at,Date.now()];
 const byTicket=" FROM json_each(?) j CROSS JOIN count_opt o ON o.ticket=json_extract(j.value,'$[0]') ";
 const remove='DELETE FROM count_month WHERE category=? AND public_id IN (SELECT public_id FROM count_opt WHERE ticket IN (SELECT value FROM json_each(?))) AND (public_id,ym) NOT IN (SELECT o.public_id,json_extract(j.value,\'$[1]\')'+byTicket+') AND '+guard;
 const upsert="INSERT INTO count_month(category,ym,public_id,total,updated) SELECT o.category,json_extract(j.value,'$[1]'),o.public_id,json_extract(j.value,'$[2]'),?"+byTicket+
   "WHERE o.category=? AND "+guard+" ON CONFLICT(category,ym,public_id) DO UPDATE SET total=excluded.total,updated=excluded.updated WHERE excluded.total<>count_month.total";
 const record="UPDATE count_opt SET last_sync=? WHERE ticket IN (SELECT value FROM json_each(?)) AND "+guard+" RETURNING 1 AS updated";
 const res=await db.batch([q(remove,cat,tickets,packed,...pars),q(upsert,d.at,packed,cat,...pars),q(record,d.at,tickets,...pars)]);
 return res.length===3&&res.every(r=>r.success)&&res[2].results?.length===group.length?ack():fail(409);
}
async function pcAuth(request,env){
  if(request.headers.get('X-Counts-PC')!=='1'||['Cookie','Origin','Sec-Fetch-Site','X-RPG-CSRF'].some(h=>request.headers.has(h)))return false;
  const credential=request.headers.get('Authorization')||'';
  if(!/^Count [0-9a-f]{64}$/.test(credential)||!hex(env.STREAM_COUNTS_WRITE_SHA256))return false;
  const digest=await hash('counts-pc-v1:'+credential.slice(6));
  const utf=new TextEncoder();
  return crypto.subtle.timingSafeEqual(utf.encode(digest),utf.encode(env.STREAM_COUNTS_WRITE_SHA256));
}

export async function onRequest({request,env}){
  if(request.method!=='POST')return fail(405);
  if(new URL(request.url).search||request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail(400);
  const db=env.RPG_SUPPORT;
  if(!db)return fail(503);
  try{
    const pc=request.headers.has('X-Counts-PC')||request.headers.has('Authorization');
    let me=null;
    if(pc){
      if(!await pcAuth(request,env))return fail(403);
    }else{
      if(!sameOrigin(request))return fail(403);
      me=await currentSession(request,db);
      if(!me)return fail(401);
      if(!me.csrf||me.csrf!==request.headers.get('X-RPG-CSRF'))return fail(403);
    }
    const body=await readBody(request,pc?82000:768).catch(()=>null);
    if(!body||typeof body.action!=='string'||Array.isArray(body))return fail(400);
    if(pc&&body.action==='status'&&exact(body,'action')){
      // Dedicated key only. Never return consent information or identities, never write.
      const row=await db.prepare(source).first();
      return row?done({enabled:row.version===1}):fail(503);
    }
    const t=Date.now();
    if((pc&&body.action==='plan')||(!pc&&['settings','consent'].includes(body.action)))await clean(db,t);
    return pc?await writer(db,body,t,env.STREAM_COUNTS_WRITE_SHA256):await member(db,me,body,t,hex(env.STREAM_COUNTS_WRITE_SHA256));
  }catch{return fail(503)}
}
