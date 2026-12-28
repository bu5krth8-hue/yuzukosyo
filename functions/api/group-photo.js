import {json} from './town-support.js';
import {readBody} from './rpg-info.js';
// Separate opt-in for anonymous stream souvenirs. No relationship, account or profile lookup by a visitor.
// Named public-chat photos have their own policy. Any existing profile is protected,
 // including old anonymous-only grants. Never change a viewer's consent or account.
const protected28="SELECT public_id FROM web_character UNION SELECT public_id FROM rpg_accounts WHERE active IS NOT 1 UNION SELECT substr(key,16) FROM web_rpg_snapshot WHERE key GLOB 'yuzu_photo_opt_*'";
async function protectedSet28(db){
 const rows=await db.prepare(protected28+" LIMIT 2001").all();
 if(!Array.isArray(rows.results)||rows.results.length>2000)throw Error();
 return new Set(rows.results.map(r=>r.public_id));
}
const prefix='yuzu_photo_album_', text=new TextEncoder();
const sql=" FROM web_rpg_snapshot o JOIN rpg_accounts a ON o.key='yuzu_photo_opt_'||a.public_id JOIN web_character c ON c.public_id=a.public_id WHERE o.key GLOB 'yuzu_photo_opt_*' AND a.active=1 AND c.sprite LIKE '%:public' AND o.value!='null'";
const clean=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const no=s=>json({ok:false},s);
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',text.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const day=t=>new Date(t+32400000).toISOString().slice(0,10);
async function auth(req,env){
 if(req.headers.has('Origin')||req.headers.has('Cookie')||req.headers.get('Content-Type')!=='application/json'||typeof env.RPG_TOWN_TOKEN!=='string'||env.RPG_TOWN_TOKEN.length<32)return;
 const m=/^Photo26 ([0-9a-f]{64})\.(\d{13})\.(\d{13})\.([0-9a-f]{64})$/.exec(req.headers.get('Authorization')||'');
 if(!m)return;
 const [,key,started,stamp,signature]=m,now=Date.now();
 if(+stamp<now-180000||+stamp>now+3000||+started>+stamp||+stamp-+started>86400000)return;
 const k=await crypto.subtle.importKey('raw',text.encode(env.RPG_TOWN_TOKEN),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('HMAC',k,Uint8Array.from(signature.match(/../g),p=>parseInt(p,16)),text.encode('photo26.'+key+'.'+started+'.'+stamp)))return;
 return {key,started:+started};
}
function image(data,w){
 if(typeof data!=='string'||data.length<160||data.length>(w===480?160000:1120000)||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw Error();
 const b=Uint8Array.from(atob(data),c=>c.charCodeAt(0)),v=new DataView(b.buffer);
 // WebView2 canvas export, opaque VP8 only, no EXIF or additional chunks.
 if(String.fromCharCode(...b.slice(0,4))!=='RIFF'||String.fromCharCode(...b.slice(8,16))!=='WEBPVP8 '||v.getUint32(4,true)!==b.length-8||v.getUint32(16,true)+20+(v.getUint32(16,true)%2)!==b.length||v.getUint16(26,true)!==w||v.getUint16(28,true)!==w*9/16)throw Error();
 return b;
}
async function gallery(db,u){
 const file=u.searchParams.get('file');
 if(file!==null&&!/^[a-f0-9]{24}$/.test(file))return no(404);
 const where=file?' AND key=?':'';
 const q=db.prepare("SELECT value FROM web_rpg_snapshot WHERE key GLOB 'yuzu_photo_album_*'"+where+" ORDER BY captured_at DESC LIMIT 180");
 const {results}=await (file?q.bind(prefix+file):q).all();
 const photos=[];
 if(results.length){
  const grants=await db.prepare("SELECT o.value as grantValue"+sql).all();
  const blocked=results.some(r=>JSON.parse(r.value).named28===true)?await protectedSet28(db):null;
  const active=new Set(grants.results.map(r=>JSON.parse(r.grantValue)));
  for(const row of results){
   const a=JSON.parse(row.value);
   if(!a.grants?.length||!a.grants.every(g=>clean(g)&&(a.named28===true?!blocked.has(g):active.has(g))))continue;
   if(file){
    const thumb=u.searchParams.has('small');
    const v=await db.prepare("SELECT value FROM web_rpg_snapshot WHERE key=?").bind((thumb?'yuzu_ps_':'yuzu_pf_')+file).first();
    if(!v)return no(404);
    return new Response(image(JSON.parse(v.value),thumb?480:1600),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
   }
   photos.push({file:a.file,day:a.day,issue:a.day,title:'配信の集合写真',games:[],people:a.grants.length});
  }
 }
 return file?no(404):json({version:1,photos});
}
export async function onRequest({request,env}){
 const db=env.RPG_SUPPORT;
 try{
  if(request.method==='GET')return await gallery(db,new URL(request.url));
  if(request.method!=='POST')return no(405);
  const session=await auth(request,env);if(!session)return no(401);
  const data=await readBody(request,1350000);
  const named28=data.named28===true;
  if(data.op==='check'&&named28){
    const blocked28=await Promise.all([...(await protectedSet28(db))].map(x=>digest(session.key+'.'+x)));
    return json({ok:true,named28:true,blocked28,eligible:[]});
  }
  if(data.op==='check'){
   const rows=await db.prepare("SELECT a.public_id as id,o.value as grantValue"+sql+" AND o.captured_at<=? LIMIT 501").bind(session.started).all();
   if(rows.results.length>500)return no(503);
   const eligible=await Promise.all(rows.results.map(async r=>[await digest(session.key+'.'+r.id),JSON.parse(r.grantValue)]));
   return json({ok:true,eligible});
  }
  const {grants,op}=data;
  if(!['web','discord','x'].includes(op)||!Array.isArray(grants)||!grants.length||grants.length>320||grants.some(g=>!clean(g))||new Set(grants).size!==grants.length)return no(400);
  const guard=named28?"NOT EXISTS (SELECT 1 FROM ("+protected28+") WHERE public_id IN (SELECT value FROM json_each(?)))":"(SELECT count(*)"+sql+" AND o.captured_at<=? AND json_extract(o.value,'$') IN (SELECT value FROM json_each(?)))=?";
  const args=named28?[JSON.stringify(grants)]:[session.started,JSON.stringify(grants),grants.length];
  if(op==='x'){
   const row=await db.prepare('SELECT 1 as ok WHERE '+guard).bind(...args).first();
   return row?.ok?json({ok:true}):no(403);
  }
  const file=(await digest('photo-file.'+session.key)).slice(0,24),key=(op==='web'?prefix:'yuzu_photo_discord_')+file;
  const receipt=token();
  const meta=op==='web'?{day:day(session.started),file,grants,receipt,named28}:{reserved:true};
  const capacity=op==='web'?" AND (SELECT count(*) FROM web_rpg_snapshot WHERE key GLOB 'yuzu_photo_album_*')<180":"";
  const put=db.prepare('INSERT OR IGNORE INTO web_rpg_snapshot(key,captured_at,value) SELECT ?,?,? WHERE '+guard+capacity).bind(key,session.started,JSON.stringify(meta),...args);
  if(op==='discord'){
   const r=await put.run();return r.meta.changes===1?json({ok:true}):no(409);
  }
  image(data.full,1600);image(data.thumb,480);
  const insert=(name,v)=>db.prepare('INSERT INTO web_rpg_snapshot(key,captured_at,value) SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM web_rpg_snapshot WHERE key=? AND value=?)').bind(name+file,session.started,JSON.stringify(v),key,JSON.stringify(meta));
  const batch=await db.batch([put,insert('yuzu_pf_',data.full),insert('yuzu_ps_',data.thumb)]);
  return batch.every(r=>r.meta.changes===1)?json({ok:true}):no(409);
 }catch{return no(503)}
}

