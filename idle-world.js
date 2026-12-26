// Visits are loaded only while looking at a saved home. Do not hold up the game.
let visitModule,visitRequest=0;
function forgetVisits(){visitRequest++;visitModule?.clear();}
async function syncVisits(){
 const turn=++visitRequest;
 $('visitors').hidden=!data?.state;
 if(!data?.state||!csrf||document.hidden||$('game').hidden||$('home').hidden){forgetVisits();return;}
 try{
  const ui=visitModule||await import('./home-visit.js?v=311');
  if(turn!==visitRequest||document.hidden||$('home').hidden||$('game').hidden)return;
  visitModule=ui;ui.mount(csrf);
 }catch{if(turn===visitRequest)$('visitNote').textContent='招待欄を読み込めません。もう一度お試しください。';}
}
import {showJourney,clearJourney,routeJourney} from './resident-request.js?v=311';
import {renderRelease,releaseTick,clearRelease,releaseHasDraft} from './idle-release.js?v=311';
import {timerRow,updateTimer,duration} from './activity-ui.js?v=280';
const $=id=>document.getElementById(id),E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
let pending=null;try{pending=JSON.parse(sessionStorage.getItem('yuzuIdlePending271')||'null');}catch{}
let data=null,csrf='',busy=false,anchor=0,server=0,dirty=false,allEvents=[],visibleEvents=5,moreRecords=false,controller=null,epoch=0;
const now=()=>server+Math.max(0,performance.now()-anchor),fmt=n=>new Intl.NumberFormat('ja-JP').format(n),date=n=>new Date(n).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'});
const errors={legacy_closed:'以前の活動は終了しました。オート冒険から出発してください。',not_working:'精算する仕事はありません。最新の状態を確認してください。',rate_limited:'通信が混み合っています。少し待つと自動で確認します。',journey_active:'活動中です。帰還して報酬を受け取ると、次の活動を選べます。',no_journey:'受け取れる活動がありません。',construction_busy:'工事中です。完成後に次の工事を始められます。',quest_incomplete:'今日の目標はまだ達成していません。',already_claimed:'今日の報酬は受け取り済みです。',blueprint_limit:'設計図は5件までです。同じ名前で上書きできます。',pending_account:'別のアカウントの未確認操作が残っています。元のアカウントでログインして確認してください。',pending_operation:'前の操作が未確認です。「未確認の操作を再確認」を押してください。',disabled:'柚の世界は一時停止中です。再開後にご確認ください。',party_locked:'まだ出会っていない仲間・地域です。',party_limit:'NPCは最大3人まで選べます。',layout_invalid:'家具の場所が重なっているか、配置できない位置です。',gear_max:'道具は最大まで強化しました。',recipe_locked:'この製作はまだ解放されていません。',farm_busy:'畑は育成中です。',request_conflict:'操作番号が一致しません。再読み込みしてください。',save_invalid:'保存の確認が必要です。「保存の復旧」から直前の保存を確認してください。',client_version:'ページが更新されています。再読み込みしてください。',login_required:'ログインの期限が切れました。マイページからログインしてください。',owner_only:'このテスト版は配信者本人だけが利用できます。',csrf:'ログイン状態を確認し直してください。',idle_unavailable:'暮らしの情報を確認できません。通信が戻ってから更新してください。',conflict:'別の画面で更新されました。最新の状態を確認してください。',materials:'住まい用の資材が足りません。',work_active:'冒険から帰還するか、以前の活動の精算を終えると転職できます。',job_pending:'前の転職が配信への反映待ちです。',daily_limit:'本日の出発上限（6回）に達しました。',errand_closed:'街の手伝いは受付が終了しました。',sync_required:'配信側からの最新情報を待っています。',operation_conflict:'他の操作が完了した可能性があります。最新の状態を確認してください。',not_ready:'まだ受け取れません。時間をお待ちください。',clock_conflict:'時刻を確認できません。状態を更新してください。'};
let retryAt=0;
async function api(body,query=''){if(body){const currentUser=service('explore')?.me;if(pending&&currentUser&&pending.user!=='owner'&&pending.user!==currentUser)throw Error('pending_account');body.requestId||=crypto.randomUUID();if(pending&&pending.body.requestId!==body.requestId)throw Error('pending_operation');pending={body,user:service('explore')?.me||'owner',at:Date.now()};try{sessionStorage.setItem('yuzuIdlePending271',JSON.stringify(pending));}catch{}}const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);controller=c;try{const r=await fetch('api/idle-world'+query,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:c.signal,headers:body?{'Content-Type':'application/json','X-RPG-CSRF':csrf}:{},...(body?{body:JSON.stringify(body)}:{})}),d=await r.json().catch(()=>({error:'communication'}));if(r.status===429){const header=r.headers.get('Retry-After'),sec=header?Number(header):NaN;retryAt=Date.now()+Math.max(60000,Math.min(900000,(Number.isFinite(sec)?sec*1000:Date.parse(header)-Date.now())||120000));throw Error('rate_limited');}retryAt=0;if(body&&(r.ok||r.status<500)){pending=null;try{sessionStorage.removeItem('yuzuIdlePending271');}catch{}}if(!r.ok){if([401,403].includes(r.status)&&['login_required','owner_only','csrf'].includes(d.error))lock();throw Error(d.error||'communication');}return d;}finally{clearTimeout(t);if(controller===c)controller=null;}}
function lock(){forgetVisits();clearJourney();clearRelease();data=null;csrf='';allEvents=[];$('game').hidden=true;$('locked').hidden=false;for(const id of ['summary','events','activityList','pastProgress','family','receipts','estateView','estatePreviewArt','furniture'])$(id)?.replaceChildren();}
function service(name){const s=data?.services.find(s=>s.name===name);return s?.ok?s.data:null;}
function adopt(d){data=d;csrf=d.csrf;server=d.now;anchor=performance.now();$('locked').hidden=true;$('game').hidden=false;allEvents=d.events;moreRecords=d.events.length===30;visibleEvents=5;render();$('visitors').hidden=!d.state;showJourney(d);syncVisits();document.dispatchEvent(new CustomEvent('yuzu-activity-refresh'));$('saved').textContent='確認 '+date(d.now)+'（日本時間）';}
async function refresh(){const e=++epoch,d=await api();if(e===epoch&&!document.hidden)adopt(d);}
async function act(fn,isRefresh=false){if(busy)return;busy=true;controls();$('status').textContent='保存を確認しています…';try{const result=await fn();if(result?.release===308){if(result!==data)adopt(result);}else await refresh();$('status').textContent=isRefresh?'最新の状態です。':'保存しました。';}catch(e){$('status').textContent=errors[e.message]||'通信・保存の完了を確認できません。再接続後に更新してください。';if(csrf&&!document.hidden&&Date.now()>=retryAt)try{await refresh();}catch{}}finally{busy=false;controls();tick();}}
const change=(action,extra={})=>api({action,revision:data.revision,requestId:crypto.randomUUID(),...extra});
function button(text,fn,why=''){const b=E('button',text);b.disabled=!!why||busy;b.dataset.why=why;b.title=why;b.onclick=()=>act(fn);if(why)b.setAttribute('aria-label',text+'：'+why);return b;}
function summary(box,label,value){const e=E('span',label);e.append(E('b',value));box.append(e);}
function render(){const p=service('explore'),w=service('work'),l=service('life'),s=data.state;
 $('summary').replaceChildren();summary($('summary'),'冒険者',p?.player?'Lv.'+p.player.level:'同期待ち');summary($('summary'),'柚コイン',p?.player?'🪙 '+fmt(p.player.coin):'同期待ち');summary($('summary'),'暮らしの記録',s?fmt(s.ticks)+'件':'これから');summary($('summary'),'住まい',s?'段階 '+s.home+' / 5':'準備中');
 $('welcome').hidden=!!s;
 renderActivities(p,w);renderHome(s,l);renderEvents();if(s)renderRelease(data,{button,change,act,timer:timerRow,now,isLocked:()=>busy||!!pending});$('receipts').replaceChildren();for(const c of (p?.commands||[]).filter(c=>c.kind!=='world').slice(0,5))$('receipts').append(E('p',date(c.created_at)+' / '+({pending:'配信への反映待ち',applied:'配信へ反映済み',rejected:'受付できませんでした'})[c.status]));
 for(const c of(w?.claims||[]).slice(0,3))$('receipts').append(E('p',(c.source==='income'?'お金稼ぎ ':'以前の精算 ')+date(c.created_at)+' / EXP '+c.exp+'・🪙'+c.coins+' / '+({pending:'反映待ち',applied:'反映済み',rejected:'確認が必要'})[c.status]));
 const failures=data.services.filter(v=>!v.ok);if(failures.length)$('receipts').prepend(E('p','一部の情報は確認待ちです：'+failures.map(v=>({explore:'冒険',work:'報酬・転職',life:'家族'})[v.name]).join('・')));
 controls();tick();}
function renderActivities(p,w){
 const box=$('activityList'),past=$('pastProgress');
 box.replaceChildren();past.replaceChildren();
 const missions=(p?.missions||[]).filter(m=>m.status==='running');
 $('legacyStatus').hidden=!missions.length&&!w?.work;
 for(const m of missions){
  const row=E('article',undefined,'activity'),label=m.kind==='errand'?'街の手伝い':'以前の探索';
  row.append(E('strong',label),E('span',catalogue?.regions[m.region]?.name||'旅先'),timerRow(m.started_at,m.ends_at,now()),
   button('帰還結果を受け取る',()=>activity('explore',{action:'claim',missionId:m.id})));
  row.dataset.missionEnd=m.ends_at;box.append(row);
 }
 if(w?.work){
  const j=w.jobs.find(j=>j.id===w.work.jobId),row=E('article',undefined,'activity');
  const earned=w.work.projection;
  row.append(E('strong','以前の仕事'+(j?' ・ '+j.job:'')));
  if(earned)row.append(E('p','前回の確認時点で '+fmt(earned.minutes)+'分 ／ '+fmt(earned.exp)+' EXP・柚コイン '+fmt(earned.coins)+'枚'));
  row.append(
   E('p','精算した時点の経過分を1分単位で受け取ります（最大8時間）。1分未満は報酬なしで終了します。'),
   button('精算して終了する',()=>activity('work',{action:'end',requestId:crypto.randomUUID()})));
  box.append(row);
 }
 for(const j of w?.jobs||[])if(j.xp>0)past.append(E('p',j.job+'　熟練Lv.'+j.level+' ／ '+fmt(j.xp)+' EXP'));
 for(const c of w?.claims||[])if(c.source!=='income')past.append(E('p',date(c.created_at)+'　'+fmt(c.exp)+' EXP・柚コイン '+fmt(c.coins)+'枚　'+({pending:'反映待ち',applied:'反映済み',rejected:'要確認'}[c.status]||'確認中')));
 $('skillsArchive').hidden=!past.childElementCount;
}
function renderHome(s,l){$('buildings').replaceChildren();$('furniture').replaceChildren();if(!s){}else{const labels={lamp:'灯り',table:'食卓',flowers:'花壇',books:'本棚'},icons={lamp:'♧',table:'▤',flowers:'✿',books:'▥'};for(const f of s.furniture)$('furniture').append(E('span',icons[f]));$('homeView').setAttribute('aria-label','住まい段階'+s.home+'。'+s.furniture.map(f=>labels[f]).join('、'));const why=s.construction?'工事中です。完成までお待ちください。':s.home>=5?'最大段階です。':s.wood<8*s.home||s.ore<3*s.home?'木材'+8*s.home+'・鉱石'+3*s.home+'が必要です。':'';$('buildings').append(button(s.home>=5?'住まい最大段階':'増築工事 '+s.home+'時間（木材'+8*s.home+'・鉱石'+3*s.home+'）',()=>change('build',{item:'home'}),why));for(const [k,cost]of Object.entries({lamp:3,table:4,flowers:2,books:5}))$('buildings').append(button(labels[k]+'（木材'+cost+'）',()=>change('build',{item:k}),s.furniture.includes(k)?'設置済みです。':s.wood<cost?'木材'+cost+'が必要です。':''));}
 const f=l?.families.find(f=>f.id===l.currentFamily);$('family').replaceChildren(E('h3','家族のいる暮らし'),E('p',f?'パートナー：'+f.partner.name+'。家族の記録は既存の人生システムと共通です。':'家族や住居の設定は、これまでのマイページ・人生システムを引き継ぎます。'),Object.assign(E('a','家族の詳細を見る'),{href:'life.html'}));}
function renderEvents(){const q=$('search').value.trim(),fav=$('favorites').checked,box=$('events');box.replaceChildren();const filtered=allEvents.filter(e=>(!q||e.text.includes(q))&&(!fav||e.favorite));for(const e of filtered.slice(0,visibleEvents)){const r=E('article',undefined,'entry');r.append(E('time',date(e.at_ms)+'（日本時間）'),E('p',e.text),button(e.favorite?'お気に入りを外す':'お気に入り',async()=>{await change('favorite',{tick:e.tick,favorite:!e.favorite});}));box.append(r);}if(!box.children.length)box.append(E('p',q||fav?'読み込んだ記録に該当するものがありません。前の記録も読めます。':'暮らしの記録は30分ごとに届きます。'));
 $('older').hidden=allEvents.length===0||(filtered.length<=visibleEvents&&!moreRecords);}
function controls(){$('retryPending').hidden=!pending;$('retryPending').disabled=busy;$('pendingStatus').textContent=pending?'前の操作の完了確認を待っています。再確認すると安全に再開できます。':'';for(const b of document.querySelectorAll('button')){b.disabled=busy||!!pending||!!b.dataset.why;if(['refresh','retryPending','recoveryLoad'].includes(b.id)){b.disabled=busy;continue;}if(['begin','settings'].includes(b.id))b.disabled=busy||!!pending||!csrf;}
 if(busy)for(const b of document.querySelectorAll('button'))b.disabled=true;}
function tick(){if(!data)return;releaseTick(now());document.querySelectorAll('[data-activity-start]').forEach(b=>updateTimer(b,now()));for(const r of document.querySelectorAll('[data-mission-end]')){const b=r.querySelector('button');const waiting=now()<Number(r.dataset.missionEnd);
 b.disabled=busy||!!pending||waiting;
 const text=waiting?'帰還したら受け取れます':'帰還結果を受け取る';
 if(b.textContent!==text)b.textContent=text;
}}

const activity=(service,body)=>api({action:'activity',service,body});
$('retryPending').onclick=()=>act(async()=>{const operation=pending;if(!operation)return;await api(operation.body);});
$('recoveryLoad').onclick=()=>act(async()=>{const d=await api(undefined,'?recovery=1');csrf=d.csrf;$('recoveryOptions').replaceChildren();for(const item of d.backups){const b=button('保存 '+item.revision+' を復元',async()=>{if(!confirm('この保存時点へ戻します。配信のEXP・コインは変わりません。よろしいですか？'))return;await api({action:'restore',revision:d.revision,backupRevision:item.revision,confirm:'RESTORE',requestId:crypto.randomUUID()});});$('recoveryOptions').append(b);}if(!d.backups.length)$('recoveryOptions').textContent='復旧できる保存はまだありません。';});
$('refresh').onclick=()=>act(async()=>{await refresh();if(data.state&&!pending&&(data.pending.count>0||(data.state.journey&&!data.state.journey.claimed&&Math.floor((Math.min(data.now,data.state.journey.end)-data.state.journey.started)/300000)>(data.state.journey.fiveUnits??data.state.journey.processed*6))||data.state.idleVersion!==2))return change('settle');return data;},true);$('begin').onclick=()=>act(()=>api({action:'begin'}));
$('search').oninput=renderEvents;$('favorites').onchange=renderEvents;$('older').onclick=async()=>{if(busy)return;const available=allEvents.filter(e=>(!$('search').value.trim()||e.text.includes($('search').value.trim()))&&(!$('favorites').checked||e.favorite)).length;if(visibleEvents<available){visibleEvents+=5;renderEvents();return;}busy=true;controls();try{const d=await api(undefined,'?before='+allEvents.at(-1).tick);allEvents.push(...d.events);moreRecords=d.events.length===30;visibleEvents+=5;renderEvents();}catch(e){$('status').textContent=errors[e.message]||'前の記録を取得できません。';}finally{busy=false;controls();}};
let catalogue=null;async function resume(){if(busy||document.hidden||Date.now()<retryAt)return;await act(async()=>{await refresh();if(data?.state&&!pending&&(data.pending.count>0||(data.state.journey&&!data.state.journey.claimed&&Math.floor((Math.min(data.now,data.state.journey.end)-data.state.journey.started)/300000)>(data.state.journey.fiveUnits??data.state.journey.processed*6))||data.state.idleVersion!==2))return change('settle');return data;},true);}
window.addEventListener('beforeunload',e=>{if(dirty||releaseHasDraft()){e.preventDefault();e.returnValue='';}});document.addEventListener('visibilitychange',()=>{if(document.hidden){epoch++;controller?.abort();lock();}else resume();});window.addEventListener('online',resume);window.addEventListener('pageshow',e=>{if(e.persisted)resume();});
(async()=>{try{const r=await fetch('rpg-catalogue.json',{cache:'no-store'});if(r.ok)catalogue=await r.json();}catch{}await resume();})();setInterval(tick,1000);setInterval(()=>{if(!document.hidden&&!busy)resume();},60000);

window.addEventListener('hashchange',()=>{routeJourney(true);syncVisits();});
$('visitCheck').addEventListener('click',()=>{if(!visitModule)syncVisits();});
window.addEventListener('pagehide',forgetVisits);
window.addEventListener('pageshow',e=>{if(e.persisted)syncVisits();});
routeJourney(false);
