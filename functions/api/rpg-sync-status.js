import {currentSession} from './rpg-account.js';
import {json} from './town-support.js';
export async function onRequest({request,env}){
 if(request.method!=='GET')return json({error:'method'},405);
 try{const db=env.RPG_SUPPORT;if(!db)return json({error:'not_configured'},503);const session=await currentSession(request,db);if(!session)return json({error:'login_required'},401);
 const pending=[];
 // The signed-in player's last daily receipt only. Keep the existing pending counts.
 const withTown=new URL(request.url).searchParams.get('town')==='1';
 let lastTown=null;
 for(const [table,kind,label]of [['web_commands','command','購入・以前の旅の報酬'],['web_work_claims','work','お金稼ぎ・過去の精算分'],['web_life_claims','life','家族の仕事報酬'],['web_town_contributions','town','住民の依頼への貢献']]){
  const sql=table==='web_commands'?"SELECT CASE WHEN kind='shop' THEN 'shop' ELSE 'reward' END AS kind,COUNT(*) AS count,MIN(created_at) AS since FROM web_commands WHERE public_id=? AND status='pending' GROUP BY CASE WHEN kind='shop' THEN 'shop' ELSE 'reward' END":`SELECT COUNT(*) AS count,MIN(created_at) AS since FROM ${table} WHERE public_id=? AND status='pending'`;
  const detail=withTown&&kind==='town';
  const rows=detail?(await db.prepare(
   "SELECT COUNT(*) AS count,MIN(created_at) AS since,NULL AS day_key,NULL AS status FROM web_town_contributions WHERE public_id=? AND status='pending' "+
   "UNION ALL SELECT 0,NULL,day_key,status FROM (SELECT day_key,status FROM web_town_contributions WHERE public_id=? ORDER BY day_key DESC LIMIT 1)"
  ).bind(session.public_id,session.public_id).all()).results:(await db.prepare(sql).bind(session.public_id).all()).results;
  if(detail&&rows[1]){
   const {day_key:day,status}=rows[1];
   if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!['applied','pending','rejected'].includes(status))throw Error('invalid_receipt');
   lastTown={day,status};
  }
  for(const r of rows)if(r.count)pending.push({kind:r.kind||kind,label:r.kind==='shop'?'職業・称号の購入／変更':label,count:r.count,since:r.since});
 }
 return json({ok:true,me:session.public_id,pending,...(withTown?{lastTown}:{}),now:Date.now()});
 }catch{return json({error:'sync_status_unavailable'},503);}
}
