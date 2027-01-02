import {additional} from '../../bestiary-plates.js';
import {snapshotGet} from './rpg-snapshot.js';
import {json} from './town-support.js';
export function validateNewspaper(v){
 const text=(s,n)=>{if(typeof s!=='string'||s.length>n||/[\u0000-\u001f]/.test(s))throw Error('news_text');return s;};
 const min=Date.UTC(2020,0,1),max=Date.now()+300000,days=new Map();
 const date=at=>{if(!Number.isSafeInteger(at)||at<min||at>max)throw Error('news_time');const day=Math.floor((at+32400000)/86400000);let value=days.get(day);if(value===undefined){value=new Date(day*86400000).toISOString().slice(0,10);days.set(day,value);}return value;};
 if(v?.schema!==1||!Array.isArray(v.events)||v.events.length>600)throw Error('news_schema');date(v.startedAt);const ids=new Set();
 const events=v.events.map(e=>{if(!/^[a-f0-9]{64}$/.test(e.id)||ids.has(e.id)||!['boss','rescue','town','adventure','pvp','ranking','attendance'].includes(e.kind)||e.day!==date(e.at)||!Array.isArray(e.names)||e.names.length>8)throw Error('news_event');ids.add(e.id);return{id:e.id,kind:e.kind,at:e.at,day:e.day,headline:text(e.headline,160),text:text(e.text,700),names:[...new Set(e.names.map(n=>text(n,80)))],
   ...(/^[a-f0-9]{64}$/.test(e.featured||'') && ['boss','rescue','adventure','ranking'].includes(e.kind)?{featured:e.featured}:{}),
   ...(e.kind==='boss' && /^[a-z0-9_]{1,80}$/.test(e.bossKey||'')?{bossKey:e.bossKey,firstKill:e.firstKill===true}:{})};});
 events.sort((a,b)=>a.at-b.at||(a.id<b.id?-1:a.id>b.id?1:0));return{schema:1,startedAt:v.startedAt,events};
}
export async function onRequest({request,env}){
 if(request.method!=='GET')return json({error:'method'},405);
 if(!env.RPG_TOWN)return json({configured:false,data:null},503);
 try{const snapshot=await snapshotGet(env,'yuzu_rpg_public_v1');const data=await withPortraits(env.RPG_SUPPORT,snapshot?.newspaper,snapshot?.players,await partyFor(env.RPG_SUPPORT,snapshot));
 const previous=new URL(request.url).searchParams.get('view')==='site'?snapshot?.lastPublished:null;
 const lastPublished=previous?.events?{schema:1,startedAt:previous.startedAt,events:previous.events.map(
   ({id,kind,at,day,headline,text,names,bossKey,firstKill,party,hasParty})=>
   ({id,kind,at,day,headline,text,names:hasParty||party?[]:names,bossKey,firstKill}))}:null;
 return json({configured:true,capturedAt:snapshot?.capturedAt||null,data,plates:additional(snapshot),nemesis:snapshot?.nemesis||null,...(lastPublished?{lastPublished}:{})});}catch{return json({error:'storage_unavailable'},503);}
}

// Private companion to the authenticated snapshot. No roster identifiers in either public response.
export function battleIndex(input,paper,players,jobs,knownIds){
 const index=Object.create(null);
 if(!input||typeof input!=='object'||Array.isArray(input)||!paper?.events)return index;
 const known=knownIds||new Set(players.map(p=>p.id));
 for(const e of paper.events){
   if(e.kind!=='boss'||!Object.hasOwn(input,e.id))continue;
   const data=input[e.id],seen=new Set(),rows=[];
   index[e.id]='';
   if(typeof data!=='string'||data.length>16000)continue;
   for(const item of data.split(',',128)){
     const hit=/^([a-f0-9]{64}):([a-z0-9_]{0,48})$/.exec(item);
     if(!hit||seen.has(hit[1])||!known.has(hit[1]))continue;
     seen.add(hit[1]);
     rows.push(hit[1]+':'+(jobs.has(hit[2])?hit[2]:''));
   }
   const count=Number(/参加(\d+)人・総攻撃/.exec(e.text)?.[1]);
   if(count>=rows.length)index[e.id]=rows.join(',');
 }
 return index;
}

async function partyFor(db,snapshot){
 if(!snapshot?.newspaper?.events?.some(e=>e.hasParty)||!db)return {};
 try{
   const row=await db.prepare("SELECT json_extract(value,'$.newsParty') AS roster FROM web_rpg_snapshot WHERE key='yuzu_rpg_game_private_v1' AND captured_at=?")
     .bind(Date.parse(snapshot.capturedAt)).first();
   return JSON.parse(row?.roster||'{}')||{};
 }catch{return {}}
}
const visibleName=s=>typeof s==='string'&&s.trim()&&s.length<=80&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]|^[0-9０-９]+$|^[0-9a-f]{64}$|^冒険者$/iu.test(s.trim());

export async function withPortraits(db,paper,players=[],index={}){
 if(!paper)return null;
 const ids=new Set(paper.events.map(e=>e.featured).filter(Boolean));
 const parties=new Map();
 for(const e of paper.events){
   if(e.kind!=='boss'||!e.hasParty)continue;
   const party=[];
   for(const item of String(index[e.id]||'').split(',',128)){
     const hit=/^([a-f0-9]{64}):([a-z0-9_]{0,48})$/.exec(item);
     if(hit){ids.add(hit[1]);party.push([hit[1],hit[2]])}
   }
   parties.set(e.id,party);
 }
 let looks=new Map();
 if(db&&ids.size){
   try{
     const sql="SELECT c.public_id,c.sprite,c.color,c.accessory FROM web_character c JOIN rpg_accounts a USING(public_id) WHERE a.active=1 AND c.sprite LIKE '%:public' AND c.public_id IN (SELECT value FROM json_each(?))";
     const keys=[...ids];
     for(let i=0;i<keys.length;i+=800){
       const {results}=await db.prepare(sql).bind(JSON.stringify(keys.slice(i,i+800))).all();
       for(const r of results)if(r.sprite.endsWith(':public'))looks.set(r.public_id,{sprite:r.sprite.split(':')[0],color:r.color,accessory:r.accessory});
     }
   }catch{looks.clear()}
 }
 const names=new Map(players.map(p=>[p.id,p.name]));
 return {...paper,events:paper.events.map(({featured,hasParty,...event})=>{
   const look=looks.get(featured),name=names.get(featured);
   if(parties.has(event.id)){
     event.party=parties.get(event.id).flatMap(([id,job])=>{
       const display=names.get(id),style=looks.get(id);
       return style&&visibleName(display)?[{name:display,job,sprite:style.sprite}]:[];
     });
     event.names=event.party.slice(0,8).map(p=>p.name);
   }
   return look&&visibleName(name)?{...event,look,featuredName:name}:event;
 })};
}
