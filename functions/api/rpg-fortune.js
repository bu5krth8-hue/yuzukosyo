import {currentSession,hash} from './rpg-account.js';
import {sameOrigin,ORIGIN} from './town-support.js';
import {readBody} from './rpg-info.js';

const DAY=86400000;
const dayKey=ms=>new Date(ms+9*3600000).toISOString().slice(0,10);
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{
 'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',
 'Vary':'Cookie, X-RPG-CSRF','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
}});
const deny=status=>reply({error:({400:'input',401:'login',403:'permission',405:'method',409:'refresh',429:'slow'})[status]||'later'},status);
// Do not accept any identity, result, visit dates or device history from the browser.
const fields={today:'action,kind',history:'action,kind',draw:'action,day,kind',clear:'action,day,key,kind'};
const ownerSQL=`SELECT s.public_id FROM rpg_account_sessions s
 JOIN rpg_accounts a ON a.public_id=s.public_id AND a.version=s.version AND a.active=1
 WHERE s.token_hash=? AND s.public_id=? AND s.csrf=? AND s.expires_at>?`;
// Index 0–13 and the four secret results stay in the original column.
const valueSQL='COALESCE(result,extended_result)';
const expiry="CASE WHEN result IS NULL AND extended_result IS NULL THEN day ELSE date(day,'+729 days') END";
const readySQL='(SELECT COUNT(*) FROM rpg_visit_days WHERE public_id=('+ownerSQL+') AND day BETWEEN ? AND ?) = 20';
// The original rare chance is 1/104 per rare item. The other 42 share the rest.
// All three ranges map to the same stable daily indexes used by script.js.
const dailyPool={ordinary:50,rare:21,count:46};
function pick(kind){
 if(kind==='secret')return Math.floor(Math.random()*4);
 const {ordinary,rare,count}=dailyPool;
 const slot=Math.floor(Math.random()*((count-4)*ordinary+4*rare));
 const rareStart=10*ordinary,extraStart=rareStart+4*rare;
 if(slot<rareStart)return Math.floor(slot/ordinary);
 if(slot<extraStart)return 10+Math.floor((slot-rareStart)/rare);
 return 14+Math.floor((slot-extraStart)/ordinary);
}
const version=(s,kind,today,rows)=>hash(JSON.stringify(['fortune-v1',s.token_hash,kind,today,rows]));

export async function onRequest({request,env}){
 if(request.method!=='POST')return deny(405);
 if(!sameOrigin(request)||new URL(request.url).origin!==ORIGIN)return deny(403);
 if(new URL(request.url).search||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return deny(400);
 const db=env.RPG_SUPPORT;
 if(!db)return deny(503);
 try{
  const s=await currentSession(request,db);
  if(!s)return deny(401);
  if(!s.csrf||request.headers.get('X-RPG-CSRF')!==s.csrf)return deny(403);
  let input;
  try{input=await readBody(request,256)}catch{return deny(400)}
  if(!input||typeof input!=='object'||Array.isArray(input))return deny(400);
  const {action,kind,day,key}=input;
  if(!['daily','secret'].includes(kind)||typeof action!=='string'||!Object.hasOwn(fields,action)||
     Object.keys(input).sort().join()!==fields[action])return deny(400);
  if(action==='clear'&&(typeof key!=='string'||!(/^[a-f0-9]{64}$/).test(key)))return deny(400);
  const now=Date.now(),today=dayKey(now),lo=dayKey(now-729*DAY);
  const mutating=action==='draw'||action==='clear';
  if(mutating&&day!==today)return deny(409);
  const q=(sql,...args)=>db.prepare(sql).bind(...args);
  const auth=()=>[s.token_hash,s.public_id,s.csrf,Date.now()];
  const book=()=>q('SELECT day,'+valueSQL+' AS result FROM rpg_omikuji_days WHERE owner=('+ownerSQL+
   ') AND kind=? AND day BETWEEN ? AND ? AND '+valueSQL+' IS NOT NULL ORDER BY day DESC LIMIT 730',...auth(),kind,lo,today);
  let clearToday=false;
  if(mutating){
   const bucket=Math.floor(now/60000);
   const rate=await q(`INSERT INTO rpg_login_limits(bucket_key,attempts,expires_at)
    SELECT ?,1,? WHERE EXISTS (`+ownerSQL+`)
    ON CONFLICT(bucket_key) DO UPDATE SET attempts=attempts+1 WHERE attempts<12 RETURNING attempts`,
    await hash('fortune:'+s.public_id+':'+bucket),(bucket+2)*60000,...auth()).first();
   if(!rate)return deny(429);
   if(action==='clear'){
    // Bind the user's confirmation to the exact category, date, session and visible set.
    const prior=(await book().all()).results;
    if(!prior.length||await version(s,kind,today,prior)!==key)return deny(409);
    clearToday=prior[0].day===today;
   }
  }
  if(dayKey(Date.now())!==today)return deny(409);
  const ops=[q(ownerSQL,...auth())];
  if(action==='draw'){
   const guard=kind==='secret'?' AND '+readySQL:'';
   const result=pick(kind);
   ops.push(q(`INSERT INTO rpg_omikuji_days(owner,kind,day,result,extended_result)
    SELECT public_id,?,?,?,? FROM (`+ownerSQL+') WHERE 1'+guard+
    ' ON CONFLICT(owner,kind,day) DO NOTHING',kind,today,result<14?result:null,result>=14?result:null,...auth(),
    ...(kind==='secret'?[...auth(),dayKey(now-19*DAY),today]:[])));
   // Indexed, bounded cleanup only during a draw. Reads never perform maintenance.
   ops.push(q('DELETE FROM rpg_omikuji_days WHERE rowid IN (SELECT rowid FROM rpg_omikuji_days WHERE '+
    expiry+'<? ORDER BY '+expiry+' LIMIT 32) AND EXISTS ('+ownerSQL+')',today,...auth()));
  }else if(action==='clear'){
   ops.push(q('DELETE FROM rpg_omikuji_days WHERE owner=('+ownerSQL+') AND kind=? AND day<?',...auth(),kind,today));
   if(clearToday)ops.push(q('UPDATE rpg_omikuji_days SET result=NULL,extended_result=NULL WHERE owner=('+ownerSQL+') AND kind=? AND day=?',...auth(),kind,today));
  }
  const history=action==='history'||action==='clear';
  ops.push(history?book():q('SELECT '+valueSQL+' AS result FROM rpg_omikuji_days WHERE owner=('+ownerSQL+') AND kind=? AND day=?',...auth(),kind,today));
  const ret=await db.batch(ops);
  if(!ret[0].results.length)return deny(401);
  const rows=ret.at(-1).results;
  if(history)return reply({today,kind,items:rows.map(r=>[r.day,r.result]),
    key:rows.length?await version(s,kind,today,rows):null});
  if(action==='draw'&&!rows.length)return deny(409);
  return reply({today,kind,used:!!rows.length,result:rows[0]?.result??null});
 }catch{return deny(503)}
}
