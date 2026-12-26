import {json,sameOrigin} from './town-support.js';
import {currentSession,hash} from './rpg-account.js';
import {readBody} from './rpg-info.js';
import {lookIds} from '../../rpg-look-catalog.js';
import {friends} from '../../home-friends.js';

const DAY=86400000, HOUR=3600000;
const fail=(status=409)=>json({error:status===401?'login':status===403?'permission':status===429?'slow':status===503?'later':'refresh'},status);
const session=`EXISTS(SELECT 1 FROM rpg_account_sessions s JOIN rpg_accounts r ON s.public_id=r.public_id AND r.version=s.version AND r.active=1 WHERE s.token_hash=? AND s.public_id=? AND s.csrf=? AND s.expires_at>?)`;
const linked=`WITH links AS (
 SELECT b peer,edge FROM cottage311_edges WHERE a=? UNION ALL SELECT a,edge FROM cottage311_edges WHERE b=?
), people AS (
 SELECT peer,min(edge) edge FROM links GROUP BY peer
), pairs AS (
 SELECT b peer,p.* FROM cottage311_pair p WHERE a=? UNION ALL SELECT a,p.* FROM cottage311_pair p WHERE b=?
), roster AS MATERIALIZED (
 SELECT json_extract(value,'$.id') id,json_extract(value,'$.name') name FROM json_each((SELECT value FROM web_rpg_snapshot WHERE key='yuzu_rpg_public_v1'),'$.players')
), contacts AS (
 SELECT peer FROM people UNION SELECT peer FROM pairs WHERE ba=1 OR bb=1 OR state IN ('pending','visiting')
)
SELECT c.peer,l.edge,p.revision,p.state,p.expires,p.host,p.ba,p.bb,p.edge AS prior,p.va,p.vb,
 a.version av,b.version bv,r.name,w.sprite,w.color,w.accessory,
 EXISTS(SELECT 1 FROM cottage311_edges e WHERE e.a=p.a AND e.b=p.b AND e.edge=p.edge) kept
 FROM contacts c LEFT JOIN people l USING(peer) LEFT JOIN pairs p USING(peer)
 LEFT JOIN roster r ON r.id=c.peer
 LEFT JOIN rpg_accounts a ON a.public_id=min(?,c.peer) AND a.active=1
 LEFT JOIN rpg_accounts b ON b.public_id=max(?,c.peer) AND b.active=1
 LEFT JOIN web_character w ON w.public_id=c.peer AND substr(w.sprite,-7)=':public'
 WHERE c.peer<>? AND `+session+` ORDER BY r.name,c.peer`;
const visible=`EXISTS(SELECT 1 FROM web_character WHERE public_id=? AND substr(sprite,-7)=':public')`;
function costume(w){
 const sprite=w.sprite?.split(':')[0];
 if(!lookIds.has(sprite)||!['original','warm','cool','violet'].includes(w.color)||!['none','leaf','star','ribbon'].includes(w.accessory))return null;
 return {sprite,color:w.color,accessory:w.accessory};
}
async function inspect(db,s,now){
 const me=s.public_id,auth=[s.token_hash,me,s.csrf,now];
 const pref=await db.prepare(`SELECT p.stamp,p.revision,`+visible+` AS shown FROM (SELECT ? AS owner) u LEFT JOIN cottage311_prefs p USING(owner) WHERE `+session).bind(me,me,...auth).first();
 if(!pref)return null;
 const {results}=await db.prepare(linked).bind(me,me,me,me,me,me,me,...auth).all();
 const names=new Set(),dupes=new Set();
 for(const r of results)if(r.edge&&r.name){if(names.has(r.name))dupes.add(r.name);names.add(r.name);}
 const rows=[];
 for(const r of results){
  const first=me<r.peer,mine=first?r.ba:r.bb,blocked=r.ba||r.bb;
  const known=!!(r.edge&&r.av!=null&&r.bv!=null&&typeof r.name==='string'&&r.name&&!dupes.has(r.name));
  const out=r.host===me;
  const live=known&&r.kept&&!blocked&&r.va===r.av&&r.vb===r.bv&&r.expires>now&&(out?!!costume(r):!!pref.shown);
  const current=live&&['pending','visiting'].includes(r.state);
  const valid=r.state==='declined'&&r.expires>now&&known&&!blocked&&r.kept;
  const state=mine?'blocked':current?r.state:valid?'declined':'none';
  const actions=[];
  if(mine)actions.push('unblock');
  else{
   if(current){
    if(!out&&state==='pending')actions.push('accept','decline');
    else actions.push('cancel');
   }else if(known&&!blocked&&costume(r)&&!valid)actions.push('invite');
   if(known)actions.push('block');
   if(!current&&['pending','visiting'].includes(r.state)&&!blocked)actions.push('cancel');
  }
  if(!actions.length&&!known)continue;
  const name=known?r.name:'登録済みの相手';
  const key=await hash(JSON.stringify(['home311',s.token_hash,r.peer,r.av,r.bv,r.edge,r.revision,state,name,actions]));
  rows.push({raw:r,view:{name,key,state,out:!!out&&state!=='none'&&!mine,until:current?r.expires:null,actions,
   look:out&&state==='visiting'?costume(r):null}});
 }
 const prefKey=await hash('home311:'+s.token_hash+':'+(pref.revision||''));
 return {rows,public:{now,prefKey,stamp:pref.stamp||'',shown:!!pref.shown,people:rows.map(r=>r.view)}};
}

async function operate(db,s,d,current,now){
 const me=s.public_id,auth=[s.token_hash,me,s.csrf,now],rev=crypto.randomUUID();
 const act=d.action;
 if(act==='stamp'){
  if(d.key!==current.public.prefKey||!(d.value===''||friends.some(x=>x[0]===d.value)))return false;
  const prev=await db.prepare('SELECT revision FROM cottage311_prefs WHERE owner=?').bind(me).first();
  if(await hash('home311:'+s.token_hash+':'+(prev?.revision||''))!==d.key)return false;
  const q=await db.prepare(`INSERT INTO cottage311_prefs(owner,stamp,revision) SELECT ?,?,? WHERE `+session+` ON CONFLICT(owner) DO UPDATE SET stamp=excluded.stamp,revision=excluded.revision WHERE revision=?`).bind(me,d.value,rev,...auth,prev?.revision||'').run();
  return q.meta.changes===1;
 }
 const found=current.rows.find(i=>i.view.key===d.key);
 if(!found||!found.view.actions.includes(act))return false;
 const p=found.raw,A=me<p.peer?me:p.peer,B=A===me?p.peer:me;
 const blocking=act==='block',remove=act==='unblock',starting=act==='invite';
 const host=starting||!p.host?me:p.host,guest=A===host?B:A;
 let state='closed',expires=0,ba=p.ba||0,bb=p.bb||0;
 const edge=starting?p.edge:p.prior||'';
 const guards=[session],params=[...auth];
 if(blocking||remove){
  if(A===me)ba=Number(blocking);else bb=Number(blocking);
 }else if(starting||act==='accept'){
  // Authorization and the single host seat are checked again in the write statement.
  guards.push(`EXISTS(SELECT 1 FROM cottage311_edges e JOIN rpg_accounts a ON a.public_id=e.a AND a.active=1 AND a.version=? JOIN rpg_accounts b ON b.public_id=e.b AND b.active=1 AND b.version=? WHERE e.a=? AND e.b=? AND e.edge=?)`,visible,
   `EXISTS(SELECT 1 FROM idle270_state WHERE public_id=?)`);
  params.push(p.av,p.bv,A,B,edge,guest,host);
  if(starting){
   guards.push(`EXISTS(SELECT 1 FROM rpg_account_sessions s JOIN rpg_accounts a ON a.public_id=s.public_id AND a.version=s.version WHERE s.public_id=? AND s.expires_at>?)`,
    `NOT EXISTS(SELECT 1 FROM cottage311_active WHERE host=? AND expires>?)`);
   params.push(guest,now,me,now);state='pending';expires=now+DAY;
  }else{
   guards.push(`EXISTS(SELECT 1 FROM cottage311_active WHERE a=? AND b=? AND state='pending' AND guest=? AND expires>? AND revision=?)`,
    `NOT EXISTS(SELECT 1 FROM cottage311_active WHERE guest=? AND state='visiting' AND expires>?)`);
   params.push(A,B,me,now,p.revision,me,now);state='visiting';expires=now+HOUR;
  }
 }else if(act==='decline'){state='declined';expires=now+DAY;}
 else if(act!=='cancel')return false;
 const q=await db.prepare(`INSERT INTO cottage311_pair(a,b,host,guest,va,vb,edge,state,expires,revision,ba,bb)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE `+guards.join(' AND ')+`
 ON CONFLICT(a,b) DO UPDATE SET host=excluded.host,guest=excluded.guest,va=excluded.va,vb=excluded.vb,edge=excluded.edge,
 state=excluded.state,expires=excluded.expires,revision=excluded.revision,ba=excluded.ba,bb=excluded.bb WHERE revision=?`)
 .bind(A,B,host,guest,p.av||0,p.bv||0,edge,state,expires,rev,ba,bb,...params,p.revision||'').run();
 return q.meta.changes===1;
}
export async function onRequest({request,env}){
 const db=env.RPG_SUPPORT;if(!db)return fail(503);
 if(!['GET','POST'].includes(request.method))return fail(405);
 try{
  const s=await currentSession(request,db);
  if(!s)return fail(401);
  if(request.headers.get('X-RPG-CSRF')!==s.csrf||request.method==='POST'&&!sameOrigin(request))return fail(403);
  const now=Date.now();
  if(request.method==='GET'){
   const result=await inspect(db,s,now);return result?json(result.public):fail(401);
  }
  let d;try{d=await readBody(request,1024);}catch{return fail(400);}
  if(!d||typeof d!=='object'||typeof d.key!=='string'||!/^[a-f0-9]{64}$/.test(d.key)||
    Object.keys(d).sort().join()!==(d.action==='stamp'?'action,key,value':'action,key'))return fail(400);
  const v=await db.prepare(`INSERT INTO cottage311_rate(actor,bucket,hits) VALUES(?,?,1)
   ON CONFLICT(actor) DO UPDATE SET bucket=excluded.bucket,hits=CASE WHEN bucket=excluded.bucket THEN hits+1 ELSE 1 END
   WHERE bucket<>excluded.bucket OR hits<30 RETURNING hits`).bind(s.public_id,Math.floor(now/60000)).first();
  if(!v)return fail(429);
  const current=await inspect(db,s,now);
  if(!current)return fail(401);
  if(!await operate(db,s,d,current,Date.now()))return fail(409);
  return json({ok:true});
 }catch{return fail(503);}
}
