import {json,sameOrigin,botAuth} from './town-support.js';
import {currentSession,randomToken} from './rpg-account.js';
import {readBody} from './rpg-info.js';
import {familyStage} from '../../life-data.js';

const DAY=86400000, span=30*DAY, age=120000;
const id=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const text=x=>typeof x==='string'&&x.length<=100;
const fail=(status=403)=>json({error:'not_available'},status);
const ok=(v)=>json(v);
const only=(obj,names)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===names.length&&names.every(k=>Object.hasOwn(obj,k));
const match='SELECT 1 FROM rpg_account_sessions s JOIN rpg_accounts a ON a.public_id=s.public_id AND a.active=1 AND a.version=s.version WHERE s.token_hash=? AND s.public_id=? AND s.csrf=? AND s.expires_at>?';
const anchor="(SELECT captured_at FROM web_rpg_snapshot WHERE key='yuzu_rpg_public_v1')";
const source="coalesce((SELECT captured_at FROM web_rpg_snapshot WHERE key='yuzu_rpg_bonds_private_v307'),-1)";
const fresh='EXISTS(SELECT 1 FROM stage_beat WHERE one=1 AND ticket IS NOT NULL AND attempt=captured AND captured='+anchor+' AND source_at='+source+' AND captured BETWEEN ? AND ?)';
const roster="SELECT json_extract(value,'$.id') AS pid, json_extract(value,'$.name') AS name FROM json_each((SELECT value FROM web_rpg_snapshot WHERE key='yuzu_rpg_public_v1'),'$.players')";
const edge="SELECT generation FROM stage_link WHERE a=min(?,?) AND b=max(?,?)";
const household='SELECT id FROM stage_family WHERE ((a=? AND b=?) OR (a=? AND b=?)) AND formed_at<=?';
const peers=(a,b)=>[a,b,a,b];
function q(db){return(sql,...xs)=>db.prepare(sql).bind(...xs)}

// Reserve only the stage extension. Equal-timestamp replays cannot certify a
// different snapshot or let an earlier async completion re-enable the effects.
export async function reserveStage(db,stamp){
 const ticket=randomToken();
 const r=await q(db)(`INSERT INTO stage_beat(one,captured,source_at,attempt,ticket) VALUES(1,-1,-1,?,?)
 ON CONFLICT(one) DO UPDATE SET ticket=CASE WHEN excluded.attempt=attempt THEN NULL ELSE excluded.ticket END,
 attempt=excluded.attempt WHERE excluded.attempt>=attempt RETURNING ticket`,stamp,ticket).first();
 return r?.ticket===ticket?ticket:null;
}
// Called only after the game has saved its validated upload.
export async function syncStage(db,stamp,pairs,ticket){
 if(!ticket||!Number.isSafeInteger(stamp)||!Array.isArray(pairs)||pairs.length>5000)return;
 const sql=q(db);
 const src=await db.prepare('SELECT '+source+' AS s, (SELECT source_at FROM stage_beat WHERE one=1) AS prev, '+anchor+' AS latest').first();
 if(src.latest!==stamp||src.s<0||src.s>stamp)return;
 const ops=[];
 if(src.prev!==src.s||src.s===stamp){
  const data=JSON.stringify(pairs.map(p=>{
   if(!id(p.a)||!id(p.b)||p.a>=p.b||!Number.isSafeInteger(p.exp)||p.exp<1||p.exp>1500)throw Error('invalid');
   return [p.a,p.b,p.exp>=1500?'circle':p.exp>=300?'outing':'hello'];
  }));
  const ready=anchor+'=? AND '+source+'=? AND EXISTS (SELECT 1 FROM stage_beat WHERE one=1 AND ticket=?)';
  ops.push(sql("WITH incoming(a,b) AS MATERIALIZED (SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]') FROM json_each(?)) DELETE FROM stage_link WHERE "+ready+" AND (a,b) NOT IN (SELECT a,b FROM incoming)",data,stamp,src.s,ticket));
  ops.push(sql("INSERT INTO stage_link(a,b,generation,cue) SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),?,json_extract(value,'$[2]') FROM json_each(?) WHERE "+ready+" ON CONFLICT(a,b) DO UPDATE SET cue=excluded.cue WHERE cue<>excluded.cue",randomToken(),data,stamp,src.s,ticket));
 }
 ops.push(sql('UPDATE stage_beat SET captured=?,source_at=? WHERE one=1 AND ticket=? AND attempt=? AND '+anchor+'=? AND '+source+'=?',stamp,src.s,ticket,stamp,stamp,src.s));
 await db.batch(ops);
}

async function account(request,db){
 if(!['POST','GET'].includes(request.method))return fail(405);
 const s=await currentSession(request,db);
 if(!s||!id(s.public_id))return fail(401);
 const self=s.public_id,sql=q(db),now=Date.now();
 if(request.method==='GET'){
  const a=await sql(`WITH roster AS (${roster}), edges AS (
   SELECT b peer,generation FROM stage_link WHERE a=? UNION ALL SELECT a,generation FROM stage_link WHERE b=?
  ), family AS (SELECT CASE WHEN a=? THEN b ELSE a END peer,id FROM stage_family WHERE (a=? OR b=?) AND formed_at<=?),
  choices AS (SELECT peer FROM edges UNION SELECT peer FROM family UNION SELECT peer FROM stage_allow WHERE owner=?)
  SELECT c.peer,r.name,v.version,e.generation,f.id,p.play_key,p.pair_key,p.child,p.expires,raw.revision
  FROM choices c LEFT JOIN roster r ON r.pid=c.peer
  LEFT JOIN rpg_accounts v ON v.public_id=c.peer AND v.active=1
  LEFT JOIN edges e ON e.peer=c.peer LEFT JOIN family f ON f.peer=c.peer
  LEFT JOIN stage_current p ON p.owner=? AND p.peer=c.peer AND p.expires>?
  LEFT JOIN stage_allow raw ON raw.owner=? AND raw.peer=c.peer
  WHERE EXISTS (${match}) ORDER BY r.name,c.peer`,self,self,self,self,self,now,self,self,now,self,s.token_hash,self,s.csrf,now).all();
  const current=await sql('SELECT '+fresh+' AS ready',now-age,now+1000).first();
  return ok({viewer:self,csrf:s.csrf,ready:current?.ready===1,choices:a.results.map(row=>{
    const available=row.version!=null&&!!row.name;
    const pair=!!row.id&&row.id===row.pair_key&&available;
    return {peer:row.peer,name:row.name||'活動終了した仲間',rev:row.revision||'',version:row.version,
     edge:available?row.generation||'':'',family:available?row.id||'':'',play:!!row.generation&&row.play_key===row.generation&&available,pair,little:pair&&row.child===1,until:row.expires||0};
  })});
 }
 if(!sameOrigin(request)||request.headers.get('X-RPG-CSRF')!==s.csrf)return fail();
 const b=await readBody(request,1200).catch(()=>null);
 if(!id(b?.peer)||b.peer===self)return fail(400);
 const off=only(b,['peer','off'])&&b.off===true;
 const token=randomToken(),session=[s.token_hash,self,s.csrf,now];
 if(off){
  // Leave a tombstone to defeat requests still in flight. No fresh snapshot required.
  const res=await sql(`INSERT INTO stage_allow(owner,peer,owner_version,peer_version,play_key,pair_key,child,revision,expires)
  SELECT ?,?,0,0,NULL,NULL,0,?,0 WHERE EXISTS (${match}) AND (EXISTS(SELECT 1 FROM stage_allow WHERE owner=? AND peer=?) OR EXISTS (${edge}) OR EXISTS (${household}))
  ON CONFLICT(owner,peer) DO UPDATE SET play_key=NULL,pair_key=NULL,child=0,expires=0,revision=excluded.revision`,self,b.peer,token,...session,self,b.peer,...peers(self,b.peer),self,b.peer,b.peer,self,now).run();
  if(!res.meta.changes)return fail(409);
  return ok({off:true});
 }
 if(!only(b,['peer','rev','version','play','pair','little'])||!text(b.rev)||!Number.isSafeInteger(b.version)||!text(b.play)||!text(b.pair)||typeof b.little!=='boolean'||b.little&&!b.pair||(!b.play&&!b.pair))return fail(400);
 const tick=Math.floor(now/60000);
 const quota=await sql('INSERT INTO stage_quota(actor,tick,hits) VALUES(?,?,1) ON CONFLICT(actor) DO UPDATE SET tick=excluded.tick,hits=CASE WHEN tick=excluded.tick THEN hits+1 ELSE 1 END WHERE tick<>excluded.tick OR hits<20 RETURNING hits',self,tick).first();
 if(!quota)return fail(429);
 const r=await sql(`INSERT INTO stage_allow(owner,peer,owner_version,peer_version,play_key,pair_key,child,revision,expires)
 SELECT a.public_id,v.public_id,a.version,v.version,?,?,?, ?,? FROM rpg_accounts a,rpg_accounts v
 WHERE a.active=1 AND v.active=1 AND a.public_id=? AND v.public_id=? AND v.version=?
 AND EXISTS (${match}) AND ${fresh} AND coalesce((SELECT revision FROM stage_allow WHERE owner=? AND peer=?),'')=?
 AND (SELECT count(DISTINCT pid) FROM (${roster}) WHERE pid IN (a.public_id,v.public_id))=2
 AND (? IS NULL OR ?=(${edge})) AND (? IS NULL OR ?=(${household}))
 ON CONFLICT(owner,peer) DO UPDATE SET owner_version=excluded.owner_version,peer_version=excluded.peer_version,
 play_key=excluded.play_key,pair_key=excluded.pair_key,child=excluded.child,revision=excluded.revision,expires=excluded.expires`,
 b.play||null,b.pair||null,+b.little,token,now+span,self,b.peer,b.version,...session,now-age,now+1000,self,b.peer,b.rev,
 b.play||null,b.play,...peers(self,b.peer),b.pair||null,b.pair,self,b.peer,b.peer,self,now).run();
 if(r.meta.changes!==1)return fail(409);
 return ok({saved:true});
}

// Keep only public membership for a single authenticated RPG snapshot in this
// worker. The ticket changes on each upload. Consent, account state and family
// status are always checked in the database, including on a cache hit.
let recent=null;
async function publicMembers(db,row,now){
 if(!row?.ticket||!Number.isSafeInteger(row.stamp)||now>=row.stamp+age)return null;
 if(recent?.ticket===row.ticket&&recent.stamp===row.stamp)return recent.ids;
 const r=await q(db)(`SELECT (SELECT json_group_array(pid) FROM (${roster})) ids FROM stage_beat
 WHERE one=1 AND ticket=? AND captured=? AND ${fresh}`,row.ticket,row.stamp,now-age,now+1000).first();
 if(!r)return null;
 const values=JSON.parse(r.ids);
 if(!Array.isArray(values)||values.length>3000||!values.every(id))return null;
 const ids=new Set(values);
 if(ids.size!==values.length)return null;
 recent={ticket:row.ticket,stamp:row.stamp,ids};
 return ids;
}
async function signals(request,db,env){
 if(request.method!=='POST'||request.headers.has('Origin')||request.headers.has('Cookie')||
   !env.RPG_STAGE_TOKEN||env.RPG_STAGE_TOKEN===env.RPG_TOWN_TOKEN||env.RPG_STAGE_TOKEN===env.RPG_ACCOUNT_ADMIN_TOKEN||
   !await botAuth(request,{RPG_TOWN_TOKEN:env.RPG_STAGE_TOKEN}))return fail();
 const m=await readBody(request,3500).catch(()=>null),now=Date.now();
 if(!only(m,['slots','at','nonce'])||!Array.isArray(m.slots)||m.slots.length<2||m.slots.length>30||!m.slots.every(id)||
   new Set(m.slots).size!==m.slots.length||!Number.isSafeInteger(m.at)||m.at>now+200||now-m.at>1200||
   !text(m.nonce)||!/^[0-9a-f]{32}$/.test(m.nonce))return fail(400);
 // Look up the indexed grants first. Do not scan the full RPG roster once for each occupied seat.
 const rows=await q(db)(`WITH here AS MATERIALIZED (SELECT value pid,key ix FROM json_each(?))
 SELECT x.ix i,y.ix j,p.expires e1,q.expires e2,k.cue,f.formed_at,
 (p.child=1 AND q.child=1) kids, (SELECT captured FROM stage_beat WHERE one=1) stamp,
 (SELECT ticket FROM stage_beat WHERE one=1) ticket
 FROM here x
 CROSS JOIN stage_current p ON p.owner=x.pid
 CROSS JOIN stage_current q ON q.owner=p.peer AND q.peer=x.pid
 CROSS JOIN here y ON y.pid=p.peer AND x.ix<y.ix
 LEFT JOIN stage_link k ON k.a=min(x.pid,y.pid) AND k.b=max(x.pid,y.pid) AND k.generation=p.play_key AND k.generation=q.play_key
 LEFT JOIN stage_family f ON f.id=p.pair_key AND f.id=q.pair_key AND ((f.a=x.pid AND f.b=y.pid) OR (f.b=x.pid AND f.a=y.pid))
 WHERE p.expires>? AND q.expires>? AND (k.a IS NOT NULL OR f.id IS NOT NULL) AND ${fresh}`,
 JSON.stringify(m.slots),now,now,now-age,now+1000).all();
 let expires=Math.min(now+1800,m.at+1800);
 const moves=[];
 const members=await publicMembers(db,rows.results[0],now);
 for(const r of rows.results){
  if(!members?.has(m.slots[r.i])||!members.has(m.slots[r.j]))continue;
  let kind=r.cue;
  if(Number.isSafeInteger(r.formed_at)&&r.formed_at>0&&r.formed_at<=now){
   const f=familyStage({formed_at:r.formed_at,ended_at:null},now);
   kind=f.stage==='lovers'?'spark':f.born&&r.kids?'trail':'stroll';
  }
  if(kind){moves.push([r.i,r.j,kind]);expires=Math.min(expires,r.e1,r.e2,r.stamp+age)}
 }
 return ok({nonce:m.nonce,expires,moves});
}

export async function handle({request,env},service){
 if(env.RPG_STAGE_ENABLED!=='1'||!env.RPG_SUPPORT)return fail(503);
 try{return await (service?signals(request,env.RPG_SUPPORT,env):account(request,env.RPG_SUPPORT))}catch{return fail(503)}
}
