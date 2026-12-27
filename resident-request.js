import {activityCards} from './activity-status-model.js?v=310';
import {journeyLoot} from './idle-release.js?v=315';

const $=id=>document.getElementById(id);
const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
let epoch=0, request=null, ready=false, initial=true;
const day=t=>new Date(t+32400000).toISOString().slice(0,10);
const clock=t=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(t));
const panes=['activities','home','journal','shop','services'];
const links={journeyPanel:'departure',party:'journeyMembers',living:'home',work:'legacyStatus',legacyActivities:'legacyStatus',job:'legacyStatus',region:'legacyStatus',legacyActivities:'legacyStatus',town:'residentRequest',paper:'paper'};

export function routeJourney(scroll){
 const key=location.hash.slice(1), alias=Object.hasOwn(links,key)?links[key]:key;
 if(key==='paths'&&ready){if(scroll)$('paths').scrollIntoView({block:'start'});return;}
 let target=$(alias),pane=target?.closest('[data-pane]')?.dataset.pane;
 if(!panes.includes(pane)){pane='activities';target=$('activities');}
 document.querySelectorAll('[data-pane]').forEach(e=>e.hidden=e.dataset.pane!==pane);
 for(const a of document.querySelectorAll('.paths a,.path-links[aria-label="冒険のメニュー"] a')){
  const active=pane;
  if(a.hash==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
 $('game').dataset.current=pane;
 if(pane==='home'){
  const panel=target.closest('[data-home-panel]')?.id||'buildZone';
  for(const p of document.querySelectorAll('[data-home-panel]'))p.hidden=p.id!==panel;
  for(const a of document.querySelectorAll('#homeActions a')){
   if(a.dataset.room===panel)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  }
 }
 if(!ready)return;
 if(target.hidden)target=$(pane);
 for(let e=target;e&&e!==$('game');e=e.parentElement)if(e.tagName==='DETAILS')e.open=true;
 if(scroll&&key){
  const focus=$('welcome').hidden?target:$('welcome');
  requestAnimationFrame(()=>{
   if(document.hidden||location.hash.slice(1)!==key||!ready)return;
   if(!focus.hasAttribute('tabindex'))focus.setAttribute('tabindex','-1');focus.focus({preventScroll:true});
   const action=['visitors','interior','livingBuilding'].includes(key)&&$('welcome').hidden;
   const where=key==='estateView'&&$('welcome').hidden?$('home'):action?(matchMedia('(min-width: 980px)').matches?$('home'):$('homeActions')):focus;
   where.scrollIntoView({block:'start',behavior:'instant'});
  });
 }
}
function meter(box,label,value,total){
 box.append(node('span',label+'　'+value+' / '+total));
 const bar=node('progress');bar.max=total;bar.value=value;bar.setAttribute('aria-label',label);box.append(bar);
}
function town(snapshot){
 const box=$('townProgress'),t=snapshot?.town,q=snapshot?.quest,f=snapshot?.facilities;
 box.replaceChildren();
 if(t&&t.growthVersion===2&&Number.isInteger(t.level)&&Number.isInteger(t.population)){
  box.append(node('strong',t.tier+'　Lv.'+t.level+' ・ '+t.population.toLocaleString('ja-JP')+'人'));
  if(t.required>0&&t.progress>=0)meter(box,'街の経験値',t.progress,t.required);
  if(f&&[f.inn,f.smith,f.lab].every(Number.isInteger)){
   const list=node('div');list.className='town-levels';
   for(const [k,n] of [['宿屋',f.inn],['鍛冶屋',f.smith],['研究所',f.lab]])list.append(node('span',k+' '+(n?'Lv.'+n:'未発展')));
   box.append(list);
  }
  if(Number.isFinite(Date.parse(snapshot.capturedAt)))box.append(node('small','街の記録　'+clock(snapshot.capturedAt)+' 更新'));
 }else box.append(node('p','街の発展状況は「施設一覧」から確認できます。'));
 if(q?.name&&Number.isInteger(q.progress)&&q.goal>0)meter(box,'依頼「'+q.name+'」',q.progress,q.goal);
 else box.append(node('span','住民の依頼は次の同期をお待ちください。'));
 $('residentRequestText').textContent='「街への貢献」で5分以上活動して帰還すると、依頼を手伝えます。日本時間で1日1回です。';
}
function daily(sync){
 const r=sync.lastTown;
 if(!Object.hasOwn(sync,'lastTown'))return '住民の依頼への反映は確認待ちです。';
 if(r===null)return '今日の依頼への貢献はまだありません。';
 const state={pending:'受付済み・配信への反映待ち',applied:'配信に反映済み',rejected:'反映できませんでした。配信者にご確認ください。'};
 if(!r||!Object.hasOwn(state,r.status)||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||!Number.isFinite(sync.now))return '受付状況を確認できません。';
 const today=r.day===day(sync.now);
 return (today?'今日の貢献　':'前回の貢献（'+r.day+'）　')+state[r.status]+(today?'':' ／ 今日はまだ受付がありません。');
}
function alerts(data,pending){
 const box=$('activityStatus');box.replaceChildren();
 if(!data.state)return;
 for(const c of activityCards({...data,syncPending:pending})){
  if(c.kind==='work'||c.kind==='mission')continue;
  if(c.href.endsWith('#activities')&&!c.start&&!c.title.includes('確認')&&!c.title.includes('待ち'))continue;
  const link=node('a');link.className='alert-link'+(c.kind==='journey'?' is-journey':'');link.href=c.href;
  link.append(node('strong',c.title+' ›'),node('span',c.text));box.append(link);
 }
}
export function clearJourney(){
 ++epoch;request?.abort();request=null;ready=false;
 for(const id of ['residentRequestSync','activityStatus','returnReceipt','townProgress','journeyPanel'])$(id).replaceChildren();
}
export function showJourney(data){
 request?.abort();
 const current=++epoch,player=data.services.find(s=>s.name==='explore'&&s.ok)?.data?.me;
 const receipt=$('returnReceipt'),j=data.state?.journey;
 receipt.replaceChildren();receipt.hidden=!j?.claimed;
 if(j?.claimed){
  const count=j.fiveUnits??j.processed*6;
  const label={adventure:'冒険',town:'街への貢献',income:'お金稼ぎ'}[j.mode];
  receipt.append(node('strong','前回の帰還　'+label+' ・ '+Math.floor(count/12)+'時間'+count%12*5+'分の成果'));
  receipt.append(node('p',count?journeyLoot(j.mode,count):'5分未満のため定期成果はありません。'));
  const link=node('a',j.mode==='town'?'依頼への反映を確認 →':'旅の思い出を見る →');
  link.href=j.mode==='town'?'#residentRequest':'#journal';receipt.append(link);
 }
 $('chooseTownContribution').hidden=!data.state||!!(j&&!j.claimed);
 town(data.town);alerts(data,[]);
 ready=true;
 if(initial){initial=false;routeJourney(true);}
 const status=$('residentRequestSync');
 status.textContent='貢献の受付状況を確認しています…';
 if(!player){status.textContent='アカウントの確認後に、反映状況を表示します。';return;}
 const c=new AbortController();request=c;
 const stop=setTimeout(()=>c.abort(),10000);
 fetch('/api/rpg-sync-status?town=1',{cache:'no-store',credentials:'same-origin',signal:c.signal})
  .then(r=>{if(!r.ok)throw Error();return r.json();}).then(s=>{
   if(current!==epoch||document.hidden)return;
   if(s.me!==player||!Array.isArray(s.pending))throw Error();
   status.textContent=daily(s);
   alerts(data,s.pending);
  }).catch(()=>{if(current===epoch&&!document.hidden)status.textContent='受付状況を確認できません。上の「最新の状態にする」で再確認してください。';})
  .finally(()=>{clearTimeout(stop);if(c===request)request=null;});
}
$('chooseTownContribution').addEventListener('click',()=>{
 const radio=document.querySelector('input[name="purpose"][value="town"]');
 if(!radio)return;
 radio.click();radio.focus({preventScroll:true});radio.closest('fieldset').scrollIntoView({block:'center'});
});

