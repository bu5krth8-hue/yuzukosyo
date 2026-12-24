import {json,sameOrigin} from './town-support.js';
import {currentSession,adminAuth} from './rpg-account.js';
import {readBody} from './rpg-info.js';
const suffixes=['さん','くん','ちゃん',''];
const id=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)&&x.length===64;
const fail=(status,error='unavailable')=>json({error},status);
function clean(raw){
 if(typeof raw!=='string'||raw.length>32||/[\s\p{C}\p{Z}]/u.test(raw))return null;
 if(!raw)return '';
 const s=raw.normalize('NFKC');
 if(!/^[ぁ-ゖァ-ヶー一-龯a-zA-Z0-9_]{1,16}$/.test(s))return null;
 const k=s.toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[_ー0-9]/g,'');
 if(!k||/^(?:さん|くん|ちゃん|君|様)$/.test(k)||/ぱぱ|まま|みかん|蜜柑|ゆずこしょう|柚胡椒|運営|管理者|公式|bot|admin|moderator|papa|mama|ちんこ|ちんちん|まんこ|せっくす|死ね|しね|くそ|ばか|あほ|かす|きちがい|がいじ|殺す|ころす|うんこ|fuck|shit|sex|nigg|bitch|ちくび|おっぱい|ちんぽ|ちんげ|しこしこ|えろ|れいぷ|強姦|部落|めくら|ばいぶ|おなに|淫|性器|配信終了|えんでぃんぐ|すとっぷ|しゃっとだうん|ぱすわー?ど|住所|電話番号|死んで|消えろ|きえろ|きもい|ごみ|くたばれ|自殺|殺せ|爆破|差別|ざこ|雑魚|下手くそ|くず|へたくそ|ぶす|黙れ|しなさい|ころせ|馬鹿|配信開始|実行して|消して|読み上げ|ぼうよみ|停止して|終わらせ|通報して|乗っ取|なりすまし|しにたい|ぶっころ|死にたい|お前|てめえ|連絡先|本名|\d{4}/.test(k))return null;
 if(/(?:さん|ちゃん|くん|君|様|サン|クン|チャン){2,}$/.test(s))return null;
 return s;
}
function effective(row){
 const admin=row.forced===1||!row.own;
 const name=admin?row.managed:row.own;
 const suffix=admin?row.managed_suffix:row.own_suffix;
 if(!name)return null;
 if(clean(name)!==name||!suffixes.includes(suffix))throw Error('bad_record');
 return [name,/(さん|ちゃん|くん|君|様|サン|クン|チャン)$/.test(name)?'':suffix];
}
const roster="SELECT json_extract(value,'$.id') FROM json_each((SELECT value FROM web_rpg_snapshot WHERE key='yuzu_rpg_public_v1'),'$.players')";
const active="SELECT 1 FROM rpg_accounts WHERE public_id=? AND active=1 AND public_id IN ("+roster+")";
const session="SELECT 1 FROM rpg_account_sessions s JOIN rpg_accounts a ON a.public_id=s.public_id WHERE s.token_hash=? AND s.public_id=? AND s.csrf=? AND s.expires_at>? AND a.version=s.version AND a.active=1";
export async function onRequest({request,env}){
 if(request.method!=='POST')return fail(405);
 if(!sameOrigin(request)||request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail(403);
 const db=env.RPG_SUPPORT;if(!db)return fail(503);
 try{
  const admin=request.headers.has('Authorization');
  const me=admin?null:await currentSession(request,db);
  if(admin?!await adminAuth(request,env):!me||!me.csrf||me.csrf!==request.headers.get('X-RPG-CSRF'))return fail(403);
  const d=await readBody(request,1024).catch(()=>null);
  if(!d||!id(d.id)||!admin&&d.id!==me.public_id)return fail(403);
  const pid=admin?d.id:me.public_id,save=d.action==='save';
  const fields=save?['action','id','revision','name','suffix',...(admin?['force']:[])]:['action','id'];
  if(!['read','save'].includes(d.action)||Object.keys(d).length!==fields.length||fields.some(k=>!Object.hasOwn(d,k)))return fail(400);
  const cond='EXISTS ('+active+')'+(admin?'':' AND EXISTS ('+session+')');
  const args=()=>admin?[pid]:[pid,me.token_hash,pid,me.csrf,Date.now()];
  if(save){
   let name=clean(d.name);
   if(name===null||!suffixes.includes(d.suffix)||admin&&typeof d.force!=='boolean'||!Number.isSafeInteger(d.revision)||d.revision<0)return fail(400,'invalid');
   let suffix=name?d.suffix:'さん';
   if(name&&/(さん|ちゃん|くん|君|様|サン|クン|チャン)$/.test(name)&&suffix)return fail(400,'suffix');
   const cols=admin?['managed','managed_suffix','forced']:['own','own_suffix'];
   const values=admin?[name,suffix,Number(Boolean(name&&d.force))]:[name,suffix];
   const now=Date.now();
   const row=await db.prepare('INSERT INTO mikan_calls_v1(public_id,revision,updated_ms,'+cols.join(',')+') SELECT ?,1,?,'+values.map(()=>'?').join(',')+
    ' WHERE '+cond+' AND coalesce((SELECT revision FROM mikan_calls_v1 WHERE public_id=?),0)=? ON CONFLICT(public_id) DO UPDATE SET revision=revision+1,updated_ms=excluded.updated_ms,'+
    cols.map(c=>c+'=excluded.'+c).join(',')+' WHERE revision=? AND updated_ms<=? RETURNING revision').bind(pid,now,...values,...args(),pid,d.revision,d.revision,now-900).first();
   if(!row)return fail(409,'refresh');
  }
  const v=await db.prepare('SELECT m.* FROM (SELECT 1) x LEFT JOIN mikan_calls_v1 m ON m.public_id=? WHERE '+cond).bind(pid,...args()).first();
  if(!v)return fail(403);
  const current=effective(v);
  const common={ok:true,revision:v.revision||0,forced:v.forced===1};
  return json(admin?{...common,name:v.managed||'',suffix:v.managed_suffix??'さん',hasOwn:!!v.own}:
   {...common,name:v.own||'',suffix:v.own_suffix??'さん',current:current?.join('')||''});
 }catch{return fail(503)}
}
// Only called from the existing authenticated RPG upload. Never part of GET or the public snapshot.
export async function callSnapshot(db,data){
 const known=new Set(data.players.map(p=>p.id));
 const r=await db.prepare("SELECT m.* FROM mikan_calls_v1 m JOIN rpg_accounts a ON a.public_id=m.public_id AND a.active=1 WHERE m.own<>'' OR m.managed<>''").all();
 if(!r.success||!Array.isArray(r.results))throw Error('partial');
 const rows=[];
 for(const row of r.results){
  if(!id(row.public_id))throw Error('bad_id');
  if(known.has(row.public_id))rows.push([row.public_id,...effective(row)]);
 }
 return {schema:1,at:Date.parse(data.capturedAt),count:rows.length,rows};
}
