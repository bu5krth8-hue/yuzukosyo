import {readIssues, cachedLatest, saveLatest, issueDate, leadArticle} from './newspaper-issues.js?v=323';
(()=>{'use strict';const $=id=>document.getElementById(id);if(!$('townPortal'))return;
const E=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;},date=s=>new Date(s).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
let controller=null,version=0,last=0;
async function get(path,signal){const r=await fetch('api/'+path,{cache:'no-store',credentials:'same-origin',signal});if(!r.ok){if(path==='newspaper?view=site'&&[401,403,404,410].includes(r.status)){latestPaper=null;saveLatest(null);}throw Error('unavailable');}return r.json();}
function clearPrivate(){ $('portalPersonal').hidden=true;$('portalNotices').replaceChildren();$('portalTitle').textContent='柚の街からのお知らせ';$('portalGreeting').textContent='ログインすると、あなたの状況を確認できます。';$('portalEnter').textContent='ログイン';$('portalEnter').href='account.html';}
function scene(data){const t=data?.town;if(!Number.isSafeInteger(t?.population)||t.population<0||!Number.isSafeInteger(t.level)||typeof t.tier!=='string')throw Error('town');$('townHomeStats').textContent=t.tier+' · Lv.'+t.level+' · 人口'+new Intl.NumberFormat('ja-JP').format(t.population)+'人';const people=Math.min(24,t.population),houses=Math.min(12,Math.max(2,Math.ceil(Math.sqrt(t.population))));$('portalHouses').replaceChildren();$('portalPeople').replaceChildren();for(let i=0;i<houses;i++){const h=E('i');h.style.left=(8+(i%6)*15)+'%';h.style.top=(80+Math.floor(i/6)*39)+'px';$('portalHouses').append(h);}for(let i=0;i<people;i++){const p=E('i');p.style.left=(5+(i*17)%90)+'%';p.style.bottom=(10+(i*13)%44)+'px';p.style.setProperty('--coat',['#e9b55e','#c5a0d7','#8ccbb6','#d48a82'][i%4]);$('portalPeople').append(p);}const stage=t.stage||1;const phase=stage<=2?0:stage<=6?1:stage<=12?2:stage<=24?3:stage<=50?4:5;const scenery=$('portalScenery');scenery.style.backgroundImage="url('assets/town-growth-279.png')";scenery.style.backgroundSize='300% 200%';scenery.style.backgroundPosition=(phase%3*50)+'% '+(Math.floor(phase/3)*100)+'%';scenery.dataset.visualPhase=phase+1;$('portalHouses').hidden=true;for(const [i,p]of [...$('portalPeople').children].entries()){p.className='portal-illustrated-person';p.style.backgroundImage="url('assets/town-residents-279.png')";p.style.backgroundSize='400% 200%';p.style.backgroundPosition=(i%4*100/3)+'% '+(Math.floor(i%8/4)*100)+'%';}
$('portalScenery').setAttribute('aria-label',t.tier+'のイメージ。人口'+t.population+'人');$('portalSceneNote').textContent='人口に応じた街のイメージです（人の絵は最大24人）。街の記録：'+date(data.capturedAt)+'（日本時間）';
const extra=E('div');extra.className='portal-ledger';const title=E('div');title.className='portal-level-heading';title.append(E('strong','街 Lv.'+t.level),E('span',t.tier));extra.append(title);if(Number.isFinite(t.progress)&&t.required>0){const bar=E('progress');bar.max=t.required;bar.value=t.progress;bar.setAttribute('aria-label','街レベルの進捗');extra.append(bar,E('p','次の街Lvまで '+new Intl.NumberFormat('ja-JP').format(t.required-t.progress)+' EXP'));}const resources=E('div');resources.className='portal-resources';for(const [label,key]of [['木材','wood'],['鉱石','ore'],['結晶','crystal']])resources.append(E('span',label+' '+new Intl.NumberFormat('ja-JP').format(data.resources?.[key]||0)));extra.append(resources);extra.append(E('p','宿屋 Lv.'+(data.facilities?.inn||0)+' ／ 鍛冶屋 Lv.'+(data.facilities?.smith||0)+' ／ 研究所 Lv.'+(data.facilities?.lab||0)));const old=document.querySelector('.portal-ledger');if(old)old.replaceWith(extra);else $('portalTownDetails').append(extra);
}
let latestPaper=null;
function news(value){
 const box=$('portalNews'),link=$('portalNewsLink');
 if(value){latestPaper=readIssues(value).latest;saveLatest(latestPaper);}
 else latestPaper??=cachedLatest();
 link.href='/newspaper';
 box.replaceChildren();
 if(!latestPaper){
   box.append(E('p',value?'発行済みの新聞を待っています。':'新聞を取得できませんでした。'));
   return;
 }
 const e=leadArticle(latestPaper),time=E('time',issueDate(latestPaper.day));time.dateTime=latestPaper.day;
 link.href='/newspaper?day='+latestPaper.day;
 box.append(time,E('h4',e.headline),E('p',e.text));
 if(!value)box.append(E('p','通信を確認できないため、前回取得した最新号を表示しています。'));
}
function notice(text,href){const a=E('a',text);a.className='portal-notice';a.href=href;$('portalNotices').append(a);return a;}
async function load(){const mine=++version;controller?.abort();controller=new AbortController();const current=controller,signal=current.signal,timer=setTimeout(()=>current.abort(),12000);$('portalRefresh').disabled=true;clearPrivate();$('portalIdentityStatus').textContent='ログイン状態を確認しています…';
try{const results=await Promise.allSettled([get('rpg-town',signal),get('newspaper?view=site',signal),get('rpg-account?action=me',signal)]);if(mine!==version)return;
 const [town,paper,auth]=results;if(town.status==='fulfilled'&&town.value.data){try{scene(town.value.data);}catch{$('townHomeStats').textContent='街の記録は街のページで確認できます。';}}else $('townHomeStats').textContent='最新の街データを確認できません。街のページもご利用ください。';
 try{news(paper.status==='fulfilled'?paper.value:null);}catch{news(null);}
 if(auth.status!=='fulfilled'){$('portalIdentityStatus').textContent='ログイン状態を確認できません。更新するかマイページで確認してください。';}
 else if(!auth.value.authenticated){$('portalIdentityStatus').textContent='ログインすると、あなたへの便りや回収できる報酬をご案内します。';}
 else{const id=auth.value.profile?.id;if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw Error('identity');const name=auth.value.profile?.name||'冒険者';const privateResults=await Promise.allSettled([get('rpg-play',signal),get('rpg-work',signal)]);if(mine!==version)return;
 // Recheck identity before displaying private data after concurrent logout/account changes.
 const check=await get('rpg-account?action=me',signal);if(mine!==version)return;if(!check.authenticated||check.profile?.id!==id){clearPrivate();$('portalIdentityStatus').textContent='ログイン状態が変わりました。入口の情報を更新してください。';return;}
 $('portalTitle').textContent=name+'さん、おかえりなさい。';$('portalGreeting').textContent='街からの便りを受け取って、今日の冒険へ。';$('portalEnter').textContent='マイページ';$('portalEnter').href='account.html';$('portalPersonal').hidden=false;
 let failed=false;const [play,work]=privateResults;if(play.status==='fulfilled'&&play.value.me===id){const v=play.value;const letters=v.echoLetters||[];let seen=0;try{seen=Number(localStorage.getItem('yuzuEchoSeen:'+id))||0;}catch{}const unread=letters.filter(l=>l.at>seen).length;if(letters.length){const a=notice(unread?'分身の旅だよりが '+unread+'件届いています →':'これまでの分身の旅だよりを読む →','play.html#echo');a.addEventListener('click',()=>{try{localStorage.setItem('yuzuEchoSeen:'+id,String(Math.max(...letters.map(l=>l.at))));}catch{}});}
 const completed=[...(v.missions||[]),...(v.supportMissions||[])].filter(m=>m.status==='running'&&m.ends_at<=v.now);if(completed.length)notice('帰還した探索が '+new Set(completed.map(m=>m.id)).size+'件あります。結果を受け取る →','play.html#journey');}else failed=true;
 if(work.status==='fulfilled'&&work.value.me===id){const p=work.value.work?.projection;if(p?.minutes>=1)notice('仕事のお礼を回収できます：'+p.exp+' EXP・🪙'+p.coins+'枚 →','work.html');}else failed=true;
 if(!$('portalNotices').children.length)notice(failed?'個人の便りを取得できません。マイページで確認する →':'今すぐ受け取る便りはありません。探索へ出発する →',failed?'account.html':'play.html');
 $('portalIdentityStatus').textContent=failed?'一部の情報を確認できません。各ページで最新の状況をご確認ください。':'あなたのログイン情報で確認しました。便りの既読はこのブラウザに保存します。';}
 last=Date.now();$('portalUpdated').textContent='入口の確認：'+date(last)+'（日本時間）';
}catch{if(mine===version){clearPrivate();$('portalIdentityStatus').textContent='通信を確認できません。入口の情報を更新してください。';}}finally{clearTimeout(timer);if(mine===version)$('portalRefresh').disabled=false;}}
$('portalRefresh').addEventListener('click',load);document.addEventListener('visibilitychange',()=>{if(document.hidden){version++;controller?.abort();clearPrivate();$('portalRefresh').disabled=false;}else load();});window.addEventListener('pageshow',e=>{if(e.persisted)load();});load();})();
