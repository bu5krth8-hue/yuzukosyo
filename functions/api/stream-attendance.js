// Retired. No writer, consent intake, status feed or personal/leaderboard data.
// A signed-in account may check and withdraw its own previous setting only.
import {json,sameOrigin} from './town-support.js';
import {currentSession,hash} from './rpg-account.js';
import {readBody} from './rpg-info.js';

const respond=(data,status=200)=>{
  const r=json(data,status);
  r.headers.set('Cache-Control','private, no-store, max-age=0');
  r.headers.set('CDN-Cache-Control','no-store');
  r.headers.set('Cloudflare-CDN-Cache-Control','no-store');
  r.headers.set('Vary','Cookie, Origin, X-RPG-CSRF, Authorization');
  return r;
};
const fail=status=>respond({error:status===410?'retired':'unavailable'},status);
const session=`SELECT a.version FROM rpg_accounts a JOIN rpg_account_sessions s ON a.public_id=s.public_id
 WHERE s.token_hash=? AND s.csrf=? AND s.expires_at>? AND a.version=s.version AND a.active=1 AND a.public_id=?`;
export async function onRequest({request,env}){
  if(request.method!=='POST')return fail(405);
  if(request.headers.has('Authorization')||request.headers.has('X-Stamp-PC')||request.headers.has('X-Counts-PC'))return fail(410);
  if(new URL(request.url).search||request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail(400);
  if(!sameOrigin(request))return fail(403);
  try{
    const d=await readBody(request,768).catch(()=>null);
    if(!d||Array.isArray(d)||typeof d.action!=='string')return fail(400);
    const info=d.action==='withdrawal-info';
    if(!info&&d.action!=='withdraw')return fail(410);
    if(Object.keys(d).length!==(info?1:2)||(!info&&!(typeof d.proof==='string'&&/^[a-f0-9]{64}$/.test(d.proof))))return fail(400);
    const db=env.RPG_SUPPORT, me=await currentSession(request,db);
    if(!me)return fail(401);
    if(!me.csrf||me.csrf!==request.headers.get('X-RPG-CSRF')||!/^[a-f0-9]{64}$/.test(me.public_id))return fail(403);
    const auth=()=>[me.token_hash,me.csrf,Date.now(),me.public_id];
    const opt=await db.prepare(`SELECT ticket,updated,version FROM stamp318_opt
      WHERE public_id=? AND version=(${session})`).bind(me.public_id,...auth()).first();
    if(!opt)return info?respond({proof:null}):fail(409);
    const proof=await hash(['retire-attendance-v1',me.token_hash,opt.ticket,opt.updated,opt.version].join(':'));
    if(info)return respond({proof});
    if(proof!==d.proof)return fail(409);
    // Re-check the exact account, consent and session in the same statement as the user-requested withdrawal.
    const row=await db.prepare(`DELETE FROM stamp318_opt WHERE public_id=? AND ticket=? AND updated=?
      AND version=? AND version=(${session}) RETURNING 1 AS removed`).bind(me.public_id,opt.ticket,opt.updated,opt.version,...auth()).first();
    return row?.removed?respond({removed:true}):fail(409);
  }catch{return fail(503)}
}
