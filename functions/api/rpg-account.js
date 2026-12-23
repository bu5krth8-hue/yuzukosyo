import {snapshotGet} from './rpg-snapshot.js';
import {json,cookie,cookies,sameOrigin,botAuth,sign,verify} from './town-support.js';
import {readBody} from './rpg-info.js';
const COOKIE='__Host-yuzu-rpg-session',AGE=2592000,KEY='yuzu_rpg_public_v1';
export function randomToken(){const b=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
export async function hash(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');}
const validToken=t=>typeof t==='string'&&/^[A-Za-z0-9_-]{43}$/.test(t);
function response(data,status=200,sessionValue){const r=json(data,status);if(sessionValue!==undefined)r.headers.set('Set-Cookie',cookie(COOKIE,sessionValue,sessionValue?AGE:0));return r;}
export async function currentSession(request,db){const token=cookies(request)[COOKIE];if(!validToken(token))return null;return db.prepare('SELECT s.token_hash,s.public_id,s.csrf,s.expires_at FROM rpg_account_sessions s JOIN rpg_accounts a ON a.public_id=s.public_id WHERE s.token_hash=? AND s.expires_at>? AND a.active=1 AND a.version=s.version').bind(await hash('session:'+token),Date.now()).first();}
export async function onRequest({request,env}){
 const db=env.RPG_SUPPORT;if(!db||!env.RPG_TOWN)return json({error:'not_configured'},503);
 const action=new URL(request.url).searchParams.get('action')||'me';
 try{
  if(['badge','renew','visit','visit-history','visit-import'].includes(action))return await visits(request,db,action,env);
  if(action==='me'&&request.method==='GET'){
   const s=await currentSession(request,db);if(!s)return response({authenticated:false},200,'');
   const data=await snapshotGet(env,KEY),profile=data?.players?.find(p=>p.id===s.public_id)||null;
   return response({authenticated:true,csrf:s.csrf,expiresAt:s.expires_at,profile,capturedAt:data?.capturedAt||null});
  }
  if(request.method!=='POST')return json({error:'method'},405);
  if(!sameOrigin(request))return json({error:'origin'},403);
  if(action==='login'){
   // Cloudflare supplies this header. Keep only a keyed hash of it in short-lived rate buckets.
   const ip=request.headers.get('CF-Connecting-IP'),secret=env.RPG_ACCOUNT_ADMIN_TOKEN;
   if(!ip||typeof secret!=='string'||secret.length<32)return json({error:'login_not_configured'},503);
   const now=Date.now(),bucket=Math.floor(now/900000),key=await hash(secret+':login-rate:'+ip+':'+bucket);
   await db.prepare('DELETE FROM rpg_login_limits WHERE expires_at<?').bind(now).run();
   const quota=await db.prepare('INSERT INTO rpg_login_limits(bucket_key,attempts,expires_at) VALUES(?,1,?) ON CONFLICT(bucket_key) DO UPDATE SET attempts=attempts+1 WHERE attempts<20 RETURNING attempts').bind(key,(bucket+2)*900000).first();
   if(!quota)return json({error:'too_many_attempts'},429);
   const d=await readBody(request,1024),pass=typeof d.pass==='string'?d.pass.trim():'';
   if(!validToken(pass))return json({error:'invalid_login'},401);
   const a=await db.prepare('SELECT public_id,version FROM rpg_accounts WHERE pass_hash=? AND active=1').bind(await hash('pass:'+pass)).first();
   if(!a)return json({error:'invalid_login'},401);
   const token=randomToken(),csrf=randomToken(),old=cookies(request)[COOKIE],expires=now+AGE*1000;
   const statements=[];if(validToken(old))statements.push(db.prepare('DELETE FROM rpg_account_sessions WHERE token_hash=?').bind(await hash('session:'+old)));
   statements.push(db.prepare('INSERT INTO rpg_account_sessions(token_hash,public_id,version,csrf,expires_at) SELECT ?,public_id,version,?,? FROM rpg_accounts WHERE public_id=? AND active=1 AND version=?').bind(await hash('session:'+token),csrf,expires,a.public_id,a.version));
   statements.push(db.prepare('DELETE FROM rpg_account_sessions WHERE expires_at<?').bind(now));
   const result=await db.batch(statements),insert=result[statements.length-2];if(insert.meta.changes!==1)return json({error:'invalid_login'},401);
   return response({ok:true},200,token);
  }
  if(action==='logout'){
   const s=await currentSession(request,db);if(s&&request.headers.get('X-RPG-CSRF')!==s.csrf)return json({error:'csrf'},403);
   if(s)await db.prepare('DELETE FROM rpg_account_sessions WHERE token_hash=?').bind(s.token_hash).run();return response({ok:true},200,'');
  }
  return json({error:'action'},400);
 }catch{return json({error:'account_storage_unavailable'},503);}
}
// Separate authority from the Streamer.bot public-snapshot token.
export async function adminAuth(request,env){return botAuth(request,{RPG_TOWN_TOKEN:env.RPG_ACCOUNT_ADMIN_TOKEN});}

// Visit records never participate in inventory, permissions, or the public snapshot.
const DAY=86400000;
function windowJST(ms){
 const d=new Date(ms+9*3600000);
 return [new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-23,1)).toISOString().slice(0,10),d.toISOString().slice(0,10)];
}
function validDay(day,lo,hi){
 if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)||day<lo||day>hi)return false;
 const d=new Date(day+'T00:00:00Z');
 return !isNaN(+d)&&d.toISOString().slice(0,10)===day;
}
// Legacy devices had no receipts. Preserve the existing one-time, untrusted import
// only through rollout day. Never promote these dates to RPG records.
async function validTransfer(env,body,days,today){
 if(!/^[a-f0-9]{64}$/.test(body.source||'')||typeof body.source!=='string')return false;
 const tickets=body.receipts??{};
 if(typeof tickets!=='object'||Array.isArray(tickets)||Object.keys(tickets).length>732)return false;
 for(const d of days){
  if(d<'2026-12-25'||d===today)continue;
  const tag=await hash('visit-day-v1:'+body.source+':'+d);
  const verified=await verify(env,tickets[d],'visit-day-v1:'+tag);
  if(verified?.day!==d)return false;
 }
 return true;
}
async function visits(request,db,action,env){
 const me=await currentSession(request,db),now=Date.now(),[lo,today]=windowJST(now);
 const due=me&&me.expires_at<now+AGE*1000-DAY;
 if(action==='badge'&&request.method==='GET'){
  if(me)return json({authenticated:true,csrf:me.csrf,renew:due,expiresAt:me.expires_at});
  const tag=request.headers.get('X-Visit-Day');
  const out={authenticated:false,today};
  // Only sign the server's current day. No guest history or permanent identifier is sent.
  if(/^[a-f0-9]{64}$/.test(tag||'')){
   try{out.receipt=await sign(env,{day:today,exp:now+737*DAY},'visit-day-v1:'+tag)}catch{/* Guest stamps still work locally. */}
  }
  return json(out);
 }
 if(request.method!=='POST')return json({error:'method'},405);
 if(!sameOrigin(request))return json({error:'origin'},403);
 if(!me)return json({error:'login'},401);
 if(request.headers.get('X-RPG-CSRF')!==me.csrf)return json({error:'csrf'},403);
 let body;
 try{body=await readBody(request,action==='visit-import'?142000:11000)}catch{return json({error:'body'},400)}
 const importing=action==='visit-import';
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!importing||!['days','source','receipts'].includes(k)))return json({error:'input'},400);
 let days=[];
 if(importing){
  if(!Array.isArray(body.days)||!body.days.length||body.days.length>732||!body.days.every(d=>validDay(d,lo,today)))return json({error:'dates'},400);
  days=[...new Set(body.days)].sort();
 }
 const q=(sql,...a)=>db.prepare(sql).bind(...a);
 const bucket=Math.floor(now/60000),id=me.public_id;
 const quota=await q('INSERT INTO rpg_login_limits(bucket_key,attempts,expires_at) VALUES(?,1,?) ON CONFLICT(bucket_key) DO UPDATE SET attempts=attempts+1 WHERE attempts<20 RETURNING attempts',await hash('visit:'+id+':'+bucket),(bucket+2)*60000).first();
 if(!quota)return json({error:'rate'},429);
 if(importing&&!await validTransfer(env,body,days,today))return json({error:'unverified_dates'},400);
 const sql='SELECT s.public_id FROM rpg_account_sessions s JOIN rpg_accounts a ON a.public_id=s.public_id WHERE s.token_hash=? AND s.expires_at>? AND s.csrf=? AND a.active=1 AND a.version=s.version';
 const auth=[me.token_hash,Date.now(),me.csrf],ops=[q(sql,...auth)];
 if(quota.attempts===1){
  ops.push(q('DELETE FROM rpg_login_limits WHERE expires_at<?',now),
    q('DELETE FROM rpg_visit_ceiling WHERE until_ms<=?',now),
    q('DELETE FROM rpg_visit_days WHERE (public_id,day) IN (SELECT public_id,day FROM rpg_visit_days WHERE day<? LIMIT 500)',lo));
 }
 let renewal=-1,claim=-1;
 if(due){
  ops.push(q('INSERT OR IGNORE INTO rpg_visit_ceiling(token_hash,until_ms) SELECT ?,? WHERE EXISTS ('+sql+')',me.token_hash,me.expires_at+60*DAY,...auth));
  renewal=ops.length;
  ops.push(q('UPDATE rpg_account_sessions SET expires_at=min(?,(SELECT until_ms FROM rpg_visit_ceiling WHERE token_hash=?)) WHERE token_hash=? AND expires_at=? AND public_id=('+sql+') RETURNING expires_at',now+AGE*1000,me.token_hash,me.token_hash,me.expires_at,...auth));
 }
 if(importing){
  // One atomic batch, one import per account AND per local book. A replay cannot add dates.
  const ticket=await hash('visit-book-v1:'+body.source);
  ops.push(q("INSERT OR IGNORE INTO rpg_visit_days(public_id,day,origin) SELECT s.public_id,j.value,'local' FROM ("+sql+") s,json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM rpg_visit_claim c WHERE c.public_id=s.public_id OR c.claim=?)",...auth,JSON.stringify(days),ticket));
  claim=ops.length;
  ops.push(q('INSERT OR IGNORE INTO rpg_visit_claim(public_id,claim) SELECT public_id,? FROM ('+sql+')',ticket,...auth));
 }
 if(action==='visit')
  ops.push(q("INSERT INTO rpg_visit_days(public_id,day,origin) SELECT public_id,?,'visit' FROM ("+sql+") WHERE 1 ON CONFLICT(public_id,day) DO UPDATE SET origin='visit' WHERE origin='local'",today,...auth));
 if(action!=='renew'){
  ops.push(q("SELECT 1 AS done FROM rpg_visit_claim WHERE public_id=("+sql+")",...auth),
   q("SELECT day FROM rpg_visit_days WHERE public_id=("+sql+") AND day BETWEEN ? AND ? ORDER BY day",...auth,lo,today));
 }
 const result=await db.batch(ops);
 if(!result[0].results.length)return json({error:'login'},401);
 const renewed=renewal<0?null:result[renewal].results[0]?.expires_at;
 const out={today,expiresAt:renewed||me.expires_at};
 if(action==='visit')out.added=result.at(-3).meta.changes===1;
 if(action!=='renew')Object.assign(out,{days:result.at(-1).results.map(r=>r.day),claimed:!!result.at(-2).results.length});
 if(importing)out.accepted=result[claim].meta.changes===1;
 const r=json(out);
 if(renewed>me.expires_at)r.headers.set('Set-Cookie',cookie(COOKIE,cookies(request)[COOKIE],Math.floor((renewed-now)/1000)));
 return r;
}
