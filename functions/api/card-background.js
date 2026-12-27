// The only upload accepted by this handler is a fixed 128x128 RGB565 plane.
// No original container, URL, name, arbitrary MIME, EXIF, alpha, script or file decoder.
import {json,sameOrigin} from './town-support.js';
import {currentSession,adminAuth,hash} from './rpg-account.js';
import {readBody} from './rpg-info.js';
import {friends} from '../../home-friends.js';
const patterns=new Set(['inherit','normal','spring','summer','autumn','winter','newyear','christmas',...friends.map(x=>'friend:'+x[0])]);
const id=x=>typeof x==='string'&&x.length===64&&/^[a-f0-9]{64}$/.test(x);
const exact=(d,...keys)=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
const fail=status=>json({error:({400:'invalid',401:'login',403:'permission',409:'refresh',429:'limit'})[status]||'unavailable'},status);
const ok=(v={})=>json({ok:true,...v});
const DAY=86400000,MAX=128;
const roster="SELECT json_extract(value,'$.id') FROM json_each((SELECT value FROM web_rpg_snapshot WHERE key='yuzu_rpg_public_v1'),'$.players')";
const live='a.active=1 AND a.public_id IN ('+roster+')';
const valid='s.token_hash=? AND s.csrf=? AND s.expires_at>? AND s.version=a.version AND a.active=1 AND a.public_id=?';
const on='EXISTS(SELECT 1 FROM card312_config WHERE k=1 AND enabled=1 AND revision=?)';
const pixel=data=>{
 if(typeof data!=='string'||data.length!==43692)return false;
 try{const b=atob(data);return b.length===32768&&btoa(b)===data}catch{return false}
};
const approved=(x,t)=>x.approved_rev&&x.valid_until>t;
const clean="pending=NULL,pending_rev=NULL,sent=NULL",reset=clean+",approved=NULL,approved_rev=NULL,valid_until=NULL";
function view(x,version,t){
 const r={revision:x?.revision||0,fallback:'inherit',outcome:'none',pending:null,approved:null};
 if(!x||x.version!==version)return r;
 r.fallback=x.fallback;r.outcome=x.outcome;
 if(x.pending_rev)r.pending={image:x.pending_rev,plane:x.pending,sent:x.sent};
 if(approved(x,t))r.approved={image:x.approved_rev,plane:x.approved,expires:x.valid_until};
 else if(x.approved_rev)r.outcome='expired';
 return r;
}
async function sync(request,db){
 if(request.headers.has('Origin')||request.headers.has('Cookie')||request.headers.has('Sec-Fetch-Site')||request.headers.get('X-Card-PC')!=='1')return fail(403);
 const auth=request.headers.get('Authorization')||'';
 if(!/^Card [0-9a-f]{64}$/.test(auth)||auth.length!==69)return fail(401);
 const digest=await hash('card-reader-v1:'+auth.slice(5));
 const cfg=await db.prepare('SELECT revision,enabled FROM card312_config WHERE k=1 AND reader=?').bind(digest).first();
 if(!cfg)return fail(401);
 const d=await readBody(request,512).catch(()=>null);
 if(!d||!exact(d,'want')||!Array.isArray(d.want)||d.want.length>4||!d.want.every(id)||new Set(d.want).size!==d.want.length)return fail(400);
 const now=Date.now(),base={schema:1,at:now,gate:cfg.revision,enabled:!!cfg.enabled};
 if(!cfg.enabled)return ok({...base,rows:[]});
 const where=' FROM card312_preference p JOIN rpg_accounts a ON a.public_id=p.public_id AND a.version=p.version WHERE '+live+
 ' AND EXISTS(SELECT 1 FROM card312_config WHERE k=1 AND enabled=1 AND revision=? AND reader=?)';
 // Separate batch download only for a currently released revision. Never return a pending plane.
 const q=d.want.length?
  db.prepare('SELECT approved_rev image,approved plane'+where+' AND valid_until>? AND approved_rev IN ('+d.want.map(()=>'?').join(',')+') LIMIT 4').bind(cfg.revision,digest,now,...d.want):
  db.prepare('SELECT slot,fallback,CASE WHEN valid_until>? THEN approved_rev END image,CASE WHEN valid_until>? THEN valid_until END expires'+where+
    " AND (fallback<>'inherit' OR valid_until>?) LIMIT 129").bind(now,now,cfg.revision,digest,now);
 const r=await q.all();
 if(!r.success||!Array.isArray(r.results)||r.results.length>MAX)return fail(503);
 return ok({...base,rows:r.results});
}
async function manage(db,d,cfg,t){
 const gate=cfg.revision;
 if(d.action==='list'&&exact(d,'action')){
  const list=await db.prepare("SELECT public_id id,revision,pending_rev IS NOT NULL pending,coalesce(valid_until>?,0) approved,fallback FROM card312_preference WHERE pending_rev IS NOT NULL OR approved_rev IS NOT NULL OR fallback<>'inherit' ORDER BY pending DESC,changed DESC LIMIT 128").bind(t).all();
  if(!list.success)return fail(503);
  return ok({enabled:!!cfg.enabled,gate,items:list.results});
 }
 if(d.action==='toggle'&&exact(d,'action','enabled','gate')&&typeof d.enabled==='boolean'&&Number.isSafeInteger(d.gate)){
  const row=await db.prepare('UPDATE card312_config SET revision=revision+1,enabled=? WHERE k=1 AND revision=? RETURNING revision').bind(+d.enabled,d.gate).first();
  return row?ok():fail(409);
 }
 if(!id(d.id))return fail(400);
 if(d.action==='review'&&exact(d,'action','id')){
  const row=await db.prepare('SELECT p.*,a.version currentVersion,('+live+') eligible FROM card312_preference p LEFT JOIN rpg_accounts a ON p.public_id=a.public_id WHERE p.public_id=?').bind(d.id).first();
  if(!row)return fail(409);
  const active=!!row.eligible&&row.currentVersion===row.version;
  return ok({gate,enabled:!!cfg.enabled,active,...view(row,active?row.version:null,t)});
 }
 if(!Number.isSafeInteger(d.revision)||d.revision<1||d.gate!==gate)return fail(409);
 const accept=d.action==='approve';
 let sql,params;
 if((accept||d.action==='reject')&&exact(d,'action','id','revision','image','gate')&&id(d.image)){
  if(accept&&!cfg.enabled)return fail(409);
  sql='UPDATE card312_preference SET '+(accept?'approved=pending,approved_rev=pending_rev,valid_until=?,':'')+clean+
    ",outcome=?,changed=?,revision=revision+1 WHERE public_id=? AND revision=? AND pending_rev=? AND pending IS NOT NULL"+
    (accept?' AND '+on+' AND EXISTS(SELECT 1 FROM rpg_accounts a WHERE a.public_id=card312_preference.public_id AND a.version=card312_preference.version AND '+live+')':'');
  params=[...(accept?[t+180*DAY]:[]),accept?'approved':'rejected',t,d.id,d.revision,d.image,...(accept?[gate]:[])];
 }else if(d.action==='remove'&&exact(d,'action','id','revision','gate')){
  sql="UPDATE card312_preference SET "+reset+",fallback='inherit',outcome='removed',revision=revision+1,changed=? WHERE public_id=? AND revision=?";
  params=[t,d.id,d.revision];
 }else return fail(400);
 return (await db.prepare(sql+' RETURNING revision').bind(...params).first())?ok():fail(409);
}
async function personal(db,d,cfg,me,t){
 if(d.id!==me.public_id||!id(d.id))return fail(403);
 const auth=()=>[me.token_hash,me.csrf,Date.now(),me.public_id];
 const guard='SELECT a.version FROM rpg_accounts a JOIN rpg_account_sessions s ON s.public_id=a.public_id WHERE '+valid+' AND '+live;
 const account=await db.prepare(guard).bind(...auth()).first();
 if(!account)return fail(403);
 const row=await db.prepare('SELECT * FROM card312_preference WHERE public_id=? AND EXISTS ('+guard+')').bind(d.id,...auth()).first();
 const gate=cfg.revision,day=Math.floor((t+32400000)/DAY);
 if(d.action==='read'&&exact(d,'action','id'))return ok({gate,enabled:!!cfg.enabled,...view(row,account.version,t)});
 if(!Number.isSafeInteger(d.revision)||d.revision!==(row?.revision||0)||d.gate!==gate)return fail(409);
 const base=['action','id','revision','gate'];
 const submit=d.action==='submit',choose=d.action==='choose',withdraw=d.action==='withdraw',cancel=d.action==='cancel';
 if(submit?(!exact(d,...base,'plane','rights','broadcast')||d.rights!==true||d.broadcast!==true||!pixel(d.plane)):
    choose?(!exact(d,...base,'fallback')||!patterns.has(d.fallback)):
    cancel?(!exact(d,...base,'image')||!id(d.image)):(!withdraw||!exact(d,...base)))return fail(400);
 if(cancel&&(row?.pending_rev!==d.image||row?.version!==account.version))return fail(409);
 if((submit||choose)&&!cfg.enabled)return fail(409);
 const quota=row?.day===day?row.uploads:0;
 if(submit&&quota>=4||!cancel&&!withdraw&&row&&t-row.changed<1000)return fail(429);
 const same=row?.version===account.version;
 const slot=await hash('card-slot-v1:'+d.id);
 const image=submit?await hash(slot+':'+d.plane):null;
 const persist=(submit||cancel)&&same;
 const fallback=choose?d.fallback:persist?row.fallback:'inherit';
 const previous=persist&&approved(row,t);
 const values=[d.id,slot,account.version,d.revision+1,fallback,submit?d.plane:null,image,submit?t:null,
  previous?row.approved:null,previous?row.approved_rev:null,previous?row.valid_until:null,
  submit?'pending':cancel?'cancelled':choose?'selected':'withdrawn',t,day,quota+Number(submit)];
 const cols='public_id,slot,version,revision,fallback,pending,pending_rev,sent,approved,approved_rev,valid_until,outcome,changed,day,uploads'.split(',');
 // The session, roster, current revision and capacity are checked in the same SQL statement as the write.
 const sql='INSERT INTO card312_preference('+cols.join(',')+') SELECT '+values.map(()=>'?').join(',')+
 ' WHERE EXISTS('+guard+' AND a.version=?) AND EXISTS (SELECT 1 FROM card312_config WHERE k=1 AND revision=?)'+
 ' AND coalesce((SELECT revision FROM card312_preference WHERE public_id=?),0)=?'+
 ' AND (?<>0 OR (SELECT count(*) FROM card312_preference)<128) ON CONFLICT(public_id) DO UPDATE SET '+
 cols.slice(2).map(c=>c+'=excluded.'+c).join(',')+' WHERE revision=? RETURNING revision';
 const result=await db.prepare(sql).bind(...values,...auth(),account.version,gate,d.id,d.revision,d.revision,d.revision).first();
 return result?ok():fail(409);
}
export async function onRequest({request,env}){
 if(request.method!=='POST')return fail(405);
 if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json'||!env.RPG_SUPPORT)return fail(400);
 const db=env.RPG_SUPPORT;
 try{
  if(request.headers.has('X-Card-PC'))return await sync(request,db);
  if(!sameOrigin(request))return fail(403);
  const admin=request.headers.has('Authorization');
  const me=admin?null:await currentSession(request,db);
  if(admin?!await adminAuth(request,env):!me||!me.csrf||me.csrf!==request.headers.get('X-RPG-CSRF'))return fail(403);
  const d=await readBody(request,admin?1024:45000).catch(()=>null);
  if(!d||typeof d.action!=='string'||Array.isArray(d))return fail(400);
  const cfg=await db.prepare('SELECT enabled,revision FROM card312_config WHERE k=1').first();
  if(!cfg)return fail(503);
  return admin?await manage(db,d,cfg,Date.now()):await personal(db,d,cfg,me,Date.now());
 }catch{return fail(503)}
}
