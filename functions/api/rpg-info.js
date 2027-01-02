import {requestArt} from './bestiary-art.js';
import {callSnapshot} from './mikan-call.js';
import {reserveStage,syncStage} from './stage-core.js';
import {validateBonds} from './rpg-bonds.js';
import {snapshotGet,storeSnapshot} from './rpg-snapshot.js';
import {validateNemesis} from './nemesis.js';
import {validateNewspaper,battleIndex} from './newspaper.js';
import {readIssues} from '../../newspaper-issues.js';
import {PLAY} from '../../rpg-play-data.js';
import {json,botAuth} from './town-support.js';
const KEY='yuzu_rpg_public_v1',MAX=2000000;
const num=(v,max=Number.MAX_SAFE_INTEGER)=>{if(!Number.isSafeInteger(v)||v<0||v>max)throw Error('number');return v;};
const str=(v,max)=>{if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))throw Error('text');return v;};
export function validate(d){
 if(d?.schema!==1)throw Error('schema');const t=Date.parse(d.capturedAt);if(!Number.isFinite(t)||t<Date.UTC(2020,0,1)||t>Date.now()+300000)throw Error('timestamp');
 if(!Array.isArray(d.players)||d.players.length>3000)throw Error('players');const ids=new Set();
 const players=d.players.map(p=>{const id=str(p.id,64);if(!/^[a-f0-9]{64}$/.test(id)||ids.has(id))throw Error('id');ids.add(id);
  const r={id,name:str(p.name,100),title:str(p.title,100),job:str(p.job,100),jobStats:str(p.jobStats,200)};
  for(const k of ['exp','coin','bossKills','bossDamage','mvp','lastHit','wins','losses','draws','adventures','returns','adventureKills','rescues'])r[k]=num(p[k]);
  let level=1,spent=0;while(level<100&&r.exp>=spent+80+20*(level-1)){spent+=80+20*(level-1);level++;}r.level=level;
  r.attack=level>=100?8:level>=75?7:level>=50?6:level>=30?5:level>=20?4:level>=10?3:level>=5?2:1;r.rank=level>=100?'伝説':level>=75?'勇者':level>=50?'英雄':level>=25?'熟練冒険者':level>=10?'冒険者':'新人';return r;
 });
 const array=(v,n,fn)=>{if(!Array.isArray(v)||v.length!==n)throw Error('array');return v.map(fn);};
 const bool=v=>{if(typeof v!=='boolean')throw Error('boolean');return v;};
 const world={exploration:array(d.world?.exploration,120,v=>num(v,100)),cleared:array(d.world?.cleared,120,bool),open:array(d.world?.open,120,bool),seen:array(d.world?.seen,1000,bool),kills:array(d.world?.kills,1000,v=>num(v))};
 if(world.cleared.some((c,i)=>c&&world.exploration[i]!==100)||world.kills.some((k,i)=>k>0&&!world.seen[i]))throw Error('world');
 return {schema:1,capturedAt:new Date(t).toISOString(),players,world,bossKills:array(d.bossKills,500,v=>num(v)),...(d.nemesis===undefined?{}:{nemesis:validateNemesis(d.nemesis)}),...(d.newspaper===undefined?{}:{newspaper:validateNewspaper(d.newspaper)})};
}
export function keepPublishedIssue(next, previous, validatedNews=false){
 const latest=paper=>readIssues({configured:true,data:paper??null}).latest;
 // Keep a single completed issue in the existing snapshot when the rolling history expires.
 try{
  // Validated events already have canonical day, lengths, IDs, and order.
  // A nonblank completion is sufficient for readIssues to produce a current issue.
  if(validatedNews&&next.newspaper?.events?.some(e=>(e.kind==='attendance'||e.kind==='ranking')&&e.headline.trim()&&e.text.trim()))return;
  if(latest(next.newspaper))return;
  const prior=latest(previous?.newspaper)||latest(previous?.lastPublished);
  if(!prior)return;
  const events=prior.events.map(({id,kind,at,day,headline,text,names,bossKey,firstKill,hasParty})=>({id,kind,at,day,headline,text,names:hasParty?[]:names,bossKey,firstKill}));
  next.lastPublished={schema:1,startedAt:prior.issuedAt,events};
 }catch{/* A legacy article with invalid data must not stop the existing upload. */}
}
// Compare canonical validated arrays without allocating two large JSON strings.
export function sameBonds(old,pairs){
 if(!Array.isArray(old)||old.length!==pairs.length)return false;
 for(let i=0;i<pairs.length;i++){
  const a=old[i],b=pairs[i];
  if(!a||Object.keys(a).length!==4||a.a!==b.a||a.b!==b.b||a.exp!==b.exp||!Array.isArray(a.counts)||a.counts.length!==5)return false;
  for(let j=0;j<5;j++)if(a.counts[j]!==b.counts[j])return false;
 }
 return true;
}
export async function readBody(request,max=MAX){if(Number(request.headers.get('Content-Length')||0)>max)throw Error('large');const reader=request.body?.getReader();if(!reader)throw Error('body');let length=0,chunks=[];for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>max){await reader.cancel();throw Error('large');}chunks.push(value);}const bytes=chunks.length===1?chunks[0]:new Uint8Array(length);if(chunks.length!==1){let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length;}}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
export async function onRequest({request,env}){
 if(!env.RPG_TOWN)return json({configured:false,error:'storage_not_configured'},503);
 if(request.method==='GET'){try{
  const snapshot=await snapshotGet(env,KEY);
  if(!snapshot)return json({configured:true,data:snapshot});
  const {lastPublished,...d}=snapshot;
  return json({configured:true,data:d.newspaper?{...d,newspaper:{...d.newspaper,events:d.newspaper.events.map(({featured,hasParty,...event})=>hasParty?{...event,names:[]}:event)}}:d});
 }catch{return json({error:'storage_unavailable'},503);}}
 if(request.method!=='POST')return json({error:'method'},405);
 if(!await botAuth(request,env))return json({error:'unauthorized'},401);
 try{const input=await readBody(request),d=validate(input),publicIds=new Set(d.players.map(p=>p.id));let identities=null;
  if(input.privateIdentities!==undefined){if(!Array.isArray(input.privateIdentities)||input.privateIdentities.length>d.players.length)throw Error('identities');const ids=new Set();identities=input.privateIdentities.map(p=>{if(!publicIds.has(p.id)||ids.has(p.id)||typeof p.login!=='string'||!/^[a-zA-Z0-9_]{1,25}$/.test(p.login))throw Error('identity');ids.add(p.id);return {id:p.id,login:p.login.toLowerCase()};});}
  let game=null;if(input.privateGame!==undefined){if(!Array.isArray(input.privateGame)||input.privateGame.length!==d.players.length)throw Error('holdings');const ids=new Set(),jobs=new Set(PLAY.jobs.map(j=>j.id)),titles=new Set(PLAY.titles.map(t=>t.id));game=input.privateGame.map(p=>{if(!publicIds.has(p.id)||ids.has(p.id)||typeof p.activeJob!=='string'||p.activeJob.length>40||!Array.isArray(p.ownedJobs)||p.ownedJobs.length>PLAY.jobs.length||p.ownedJobs.some(j=>!jobs.has(j))||!Array.isArray(p.ownedTitles)||p.ownedTitles.length>6||p.ownedTitles.some(t=>!titles.has(t)))throw Error('holdings');ids.add(p.id);return {id:p.id,activeJob:p.activeJob,ownedJobs:[...new Set(p.ownedJobs)],ownedTitles:[...new Set(p.ownedTitles)]};});}
  const old=await snapshotGet(env,KEY);if(old&&Date.parse(old.capturedAt)>Date.parse(d.capturedAt))return json({error:'older_snapshot'},409);if(input.nemesis===undefined&&old?.nemesis)d.nemesis=old.nemesis;if(input.newspaper===undefined&&old?.newspaper)d.newspaper=old.newspaper;
  keepPublishedIssue(d,old,input.newspaper!==undefined);const records=[[KEY,d]];
  if(identities!==null)records.push(['yuzu_rpg_identity_private_v1',{capturedAt:d.capturedAt,identities}]);
  // Only the exact roster of a previously published battle can use legacy names.
  // Even an omitted private bundle on the first sync must require consent.
  const previousBattles=new Map((old?.newspaper?.events||[])
    .filter(e=>e.kind==='boss'&&!e.hasParty&&!e.party&&Array.isArray(e.names))
    .map(e=>[e.id,e]));
  for(const e of d.newspaper?.events||[]){
    if(e.kind!=='boss')continue;
    const prior=previousBattles.get(e.id);
    if(!prior||e.at!==prior.at||e.bossKey!==prior.bossKey||
      (!Array.isArray(e.names)||e.names.length!==prior.names.length||e.names.some((n,i)=>n!==prior.names[i]))||
      Object.hasOwn(input.privateNewsParty||{},e.id)){
      e.hasParty=true;
      e.names=[];
    }
  }
  if(game!==null){
    const newsParty=battleIndex(input.privateNewsParty,d.newspaper,d.players,new Set(PLAY.jobs.map(j=>j.id)),publicIds);
    records.push(['yuzu_rpg_game_private_v1',{capturedAt:d.capturedAt,players:game,newsParty}]);
  }
  let normalizedBonds;
  if(input.privateBonds!==undefined){
    const pairs=normalizedBonds=validateBonds(input.privateBonds);
    const previous=await snapshotGet(env,'yuzu_rpg_bonds_private_v307');
    if(!sameBonds(previous?.pairs,pairs))
      records.push(['yuzu_rpg_bonds_private_v307',{capturedAt:d.capturedAt,pairs}]);
  }
  if(!env.RPG_SUPPORT)return json({error:'storage_not_configured'},503);
  let ticket=null;
  if(env.RPG_STAGE_ENABLED==='1'){
    try{ticket=await reserveStage(env.RPG_SUPPORT,Date.parse(d.capturedAt))}catch{/* game upload remains independent */}
  }
  if(!await storeSnapshot(env.RPG_SUPPORT,records,Date.parse(d.capturedAt),d.newspaper?.events))return json({error:'older_snapshot'},409);
  if(env.RPG_STAGE_ENABLED==='1'&&input.privateBonds!==undefined){
    try{await syncStage(env.RPG_SUPPORT,Date.parse(d.capturedAt),normalizedBonds,ticket)}catch{/* missing heartbeat disables only stage effects */}
  }
  let result={ok:true};
  if(request.headers.get('X-Yuzu-Calls')==='1'&&!request.headers.has('Origin')&&!request.headers.has('Cookie')&&identities){
   try{result.calls=await callSnapshot(env.RPG_SUPPORT,d)}catch{/* optional call list unavailable, keep last good copy */}
  }
  const response=json(result);
  try{await requestArt(request,env.RPG_SUPPORT,d,response)}catch{/* 画像は次回同期で再確認 */}
  return response;}
 catch(e){return json({error:e.message==='large'?'too_large':'invalid_or_unavailable'},e.message==='large'?413:503);}
}
