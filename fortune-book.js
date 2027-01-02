// A signed-in book exists only in this page's memory. Device backups never read it.
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const note=$('fortuneNotice');
 if(!note)return;
 const history=!!$('omikujiHistoryList'),secret=!!$('secretOmikujiButton');
 const prefix=secret?'secretOmikuji':'omikuji',button=$(prefix+'Button'),box=$(prefix+'Box');
const secretOmikujiItems = [
{
fortune: "秘密基地大吉",
comment: "この隠し部屋まで来られた時点で、今日はかなり良い流れ。無理せず、自分のペースで楽しめば大吉です。"
},
{
fortune: "金ぴかぽん吉",
comment: "細かいことは一回置いて、笑える瞬間を拾う日。ぽんで解決する場面が来たら、それが今日の当たりです。"
},
{
fortune: "常連たぬ吉",
comment: "何度も来てくれる人にだけ出るあたたかい運勢。今日も秘密基地でゆっくりしていってね。"
},
{
fortune: "幽霊祝福吉",
comment: "見えないところで運が動く日。静かな一言や、ふとしたコメントが良い空気を作ってくれます。"
}
];
 const typeName={daily:'通常くじ',secret:'限定くじ'};
 const retry=$('fortuneRetry'),clear=$('fortuneClear'),more=$('fortuneMore');
 const tabs=['daily','secret'].map(x=>$('fortune-'+x)).filter(Boolean);
 const change='yuzu-fortune-changed';
 const dayRE=/^\d{4}-\d\d-\d\d$/;
 const correctDay=d=>typeof d==='string'&&dayRE.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const msg=t=>{note.textContent=t};
 const resolve=(kind,i)=>Number.isInteger(i)?(kind==='secret'?secretOmikujiItems[i]:getOmikujiItemByIndex(i)):null;
 const kindAtStart=()=>secret||history&&location.hash==='#secret'?'secret':'daily';
 let kind=kindAtStart(),member=null,token='',until=0,today='',key='',seq=0,pending=null;
 let records=[],shown=0,selected=null,locked=false,working=false,timer,expiry;
 const enabled=b=>{if(button){button.disabled=!b;button.setAttribute('aria-disabled',String(!b))}};
 function mask(){
  ++seq;pending?.abort();pending=null;clearTimeout(timer);clearTimeout(expiry);
  records=[];shown=0;key='';today='';selected=null;locked=working=false;
  msg('保存先を確認しています…');retry.hidden=true;
  if(history){
   $('omikujiHistoryList').replaceChildren();
   for(const id of ['Total','RareTotal','Latest'])$('omikujiHistory'+id).textContent='—';
   $('omikujiHistoryEmpty').hidden=clear.hidden=more.hidden=true;
   for(const t of tabs){t.disabled=true;t.setAttribute('aria-pressed',String(t.id==='fortune-'+kind))}
  }else{
   enabled(false);button.textContent='確認中…';
   box.classList.remove('omikuji-drawing','omikuji-reveal','is-drawn');
   $(prefix+'Ready').hidden=false;$(prefix+'Result').hidden=true;
   $(prefix+'Result').classList.remove('is-rare-result');
   if(!secret&&typeof showOmikujiFriend==='function')showOmikujiFriend(null);
   for(const id of ['Fortune','Comment','Stream','Game','Chat'])if($(prefix+id))$(prefix+id).textContent='';
   if(!secret&&typeof updateOmikujiShareButtonState==='function')updateOmikujiShareButtonState();
  }
 }
 function invalidate(){mask();member=null;token='';until=0}
 function reset(){
  invalidate();msg('ログインと通信状態を確認してから、くじを再確認してください。');retry.hidden=false;
 }
 function announce(){
  try{localStorage.setItem(change,String(Date.now()))}catch{}
 }
 function validity(){
  if(!member)return;
  clearTimeout(expiry);
  expiry=setTimeout(()=>{
   reset();msg('ログインの有効期限です。保存先を再確認してください。');
  },Math.max(0,Math.min(until-Date.now(),2147480000)));
 }
 function showReady(used,result,play){
  const id=seq,item=resolve(kind,result);
  if(typeof used!=='boolean'||!used&&result!==null||result!==null&&!item)throw Error('data');
  const lead=member?'ログイン中 · '+today.replaceAll('-','/')+'（日本時間）':
    (secret?'未ログイン · この端末の当日分だけです。':'未ログイン · この端末だけに保存します。');
  msg(lead);locked=used;
  if(!used){
   button.textContent=secret?'限定柚胡椒くじを引く':'今日の柚胡椒くじを引く';
   enabled(true);return;
  }
  enabled(false);
  if(!item){
   $(prefix+'Ready').hidden=true;
   button.textContent='今日はもう引いたよ';
   msg(lead+' 今日の結果は削除済みです。次は明日引けます。');return;
  }
  const finish=()=>{
   if(id!==seq)return;
   selected=item;
   if(secret){
    box.classList.toggle('is-drawn',play);showSecretOmikujiResult(item);
    button.textContent='今日はもう引いたよ';
   }else{
    box.classList.remove('omikuji-drawing');box.classList.add('omikuji-reveal');
    lockDailyOmikujiButton(button,result);
   }
  };
  if(play&&!secret){
   button.textContent='占い中…';box.classList.add('omikuji-drawing');
   timer=setTimeout(finish,520);
  }else finish();
 }
 function guestResult(){
  if(!secret)return getDailyOmikujiIndexForDate(today);
  try{
   const row=JSON.parse(localStorage.getItem('yuzukosyoSecretOmikujiV1'));
   if(row?.date===today&&resolve(kind,row.index))return row.index;
  }catch{}
  return null;
 }
 function guest(draw=false){
  let saved=true;
  today=getTodayKey();
  const was=guestResult();
  let i=was;
  if(draw&&was===null){
   if(secret){
    i=Math.floor(Math.random()*secretOmikujiItems.length);
    try{localStorage.setItem('yuzukosyoSecretOmikujiV1',JSON.stringify({date:today,index:i}))}catch{saved=false}
   }else{
    i=pickWeightedOmikujiIndex();
    saved=saveDailyOmikujiRecord(today,i);recordOmikujiHistory(today,i);
    saved=saved&&getOmikujiHistoryEntryForDate(today)?.index===i;
   }
  }else if(!secret&&i!==null&&!getOmikujiHistoryEntryForDate(today))recordOmikujiHistory(today,i);
  showReady(i!==null,i,draw&&was===null);
  if(!saved)msg('この端末に保存できませんでした。今の画面で結果を確認してください。');
 }
 function showHistory(status=''){
  if(!member){
   kind='daily';records=loadOmikujiHistory();
  }
  const isSecret=kind==='secret';
  $('fortuneSwitch').hidden=!member;
  for(const t of tabs){t.disabled=false;t.setAttribute('aria-pressed',String(t.id==='fortune-'+kind))}
  $('fortuneLimit').textContent=member?'過去730日':'新しい順に730件';
  $('fortuneStatsTitle').textContent=typeName[kind]+'の記録';
  $('fortuneListTitle').textContent=typeName[kind]+'の履歴';
  $('fortuneRare').hidden=isSecret;
  $('fortuneListHelp').textContent=isSecret?'日付を押すと、ひとことが読めます。':'日付を押すと、ひとことと運勢が読めます。';
  $('omikujiHistoryEmpty').textContent=typeName[kind]+'の記録はまだありません。';
  clear.hidden=!member||!key;clear.disabled=false;
  clear.textContent=typeName[kind]+'の履歴を削除';
  clear.title='本人の'+typeName[kind]+'だけを確認後に削除します。今日の引き直しはできません。';
  $('fortuneGo').href=isSecret?'/secret-room':'/#omikuji';
  $('fortuneGo').textContent=isSecret?'隠し部屋へ':'今日のくじを引く';
  shown=Math.min(20,records.length);
  renderOmikujiHistoryList(records,shown,isSecret);
  more.hidden=shown>=records.length;
  msg((status?status+' ':'')+(member?
   'ログイン中 · 自分の'+typeName[kind]+'（日本時間）':
   '未ログイン · この端末の通常くじだけです。ログインすると自分の履歴が戻ります。'));
 }
 function addPage(){
  if(!history||working||shown>=records.length)return;
  const start=shown;
  shown=Math.min(shown+20,records.length);
  renderOmikujiHistoryList(records,shown,kind==='secret',start);
  more.hidden=shown>=records.length;
  $('omikujiHistoryList').children[start]?.querySelector('summary')?.focus();
 }
 async function fetchBook(action){
  if(working||!member||!token)return;
  const params={action,kind};
  if(action==='draw'||action==='clear')params.day=today;
  if(action==='clear')params.key=key;
  mask();working=true;validity();
  const id=seq,controller=pending=new AbortController(),alarm=setTimeout(()=>controller.abort(),7500);
  msg(action==='draw'?'今日のくじを確認しています…':action==='clear'?'削除を確認しています…':'自分の記録を確認しています…');
  try{
   const r=await fetch('/api/rpg-fortune',{method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json','X-RPG-CSRF':token},body:JSON.stringify(params),signal:controller.signal});
   if(!r.ok)throw Error(String(r.status));
   const out=await r.json();
   if(action==='draw'||action==='clear')announce();
   if(id!==seq)return;
   if(!correctDay(out.today)||out.kind!==kind||until<=Date.now())throw Error('data');
   today=out.today;
   if(history){
    if(!Array.isArray(out.items)||out.items.length>730||!(out.items.length?
      typeof out.key==='string'&&/^[0-9a-f]{64}$/.test(out.key):out.key===null))throw Error('data');
    records=out.items.map(([date,i],pos)=>{
     const item=resolve(kind,i);
     if(!item||!correctDay(date)||date>today||pos&&date>=out.items[pos-1][0])throw Error('data');
     return {date,...item};
    });
    key=out.key;
    showHistory(action==='clear'?typeName[kind]+'の履歴を削除しました。':'');
   }else showReady(out.used,out.result,action==='draw');
  }catch(e){
   if(id!==seq)return;
   reset();
   msg(({'401':'ログインの有効期限です。再ログインしてください。','403':'ログインが変わりました。再確認してください。',
    '409':'日付・履歴・参加条件が変わりました。最新の記録を確認してください。',
    '429':'操作が集中しています。1分ほど待って再確認してください。'})[e.message]||
    '記録を確認できません。通信が戻ったら、操作を繰り返す前に再確認してください。');
  }finally{
   clearTimeout(alarm);if(id===seq){working=false;pending=null}
  }
 }
 function connect(csrf='',expires=0){
  if(document.hidden){invalidate();return}
  if(csrf&&(!Number.isSafeInteger(expires)||expires<=Date.now())){reset();return}
  if(member!==null&&token===csrf&&working)return;
  if(member&&token===csrf&&today===visitDayKey()&&!history&&selected){
   until=expires;validity();return;
  }
  mask();token=csrf;member=!!csrf;until=expires;
  if(secret&&$('secretRoomUnlocked').hidden)return;
  if(member)fetchBook(history?'history':'today');
  else if(history)showHistory();
  else guest();
 }
 function refresh(){
  reset();document.dispatchEvent(new Event('yuzu:fortune-check'));
 }
 function local(){
  if(member!==false||working||secret)return;
  if(history)showHistory();else{mask();guest()}
 }
 if(history){
  more.onclick=addPage;
  for(const t of tabs)t.onclick=()=>{
   const next=t.id==='fortune-secret'?'secret':'daily';
   if(!member||working||kind===next)return;
   kind=next;historyURL();fetchBook('history');
  };
  clear.onclick=()=>{
   if(working||!member||!key||!records.length)return;
   if(confirm('ログイン中のアカウントから、'+typeName[kind]+'の履歴 '+records.length+'件をすべて削除しますか？\n元に戻せません。今日引いたくじは明日まで引き直せません。\nもう一方のくじ、来場スタンプ、端末の記録はそのままです。'))fetchBook('clear');
  };
  function historyURL(){window.history.replaceState(null,'',location.pathname+(kind==='secret'?'#secret':'#daily'))}
  window.addEventListener('hashchange',()=>{
   if(!member||working||kind===kindAtStart())return;
   kind=kindAtStart();fetchBook('history');
  });
 }else button.onclick=()=>{
  if(working||locked||member===null||!today||button.disabled||secret&&$('secretRoomUnlocked').hidden)return;
  if(member)fetchBook('draw');
  else if(getTodayKey()!==today){mask();guest()}
  else guest(true);
 };
 retry.onclick=refresh;
 window.addEventListener('storage',e=>{
  if(e.key===change&&member&&!document.hidden&&!working)fetchBook(history?'history':'today');
  else if(!member&&['yuzukosyoDailyOmikuji','yuzukosyoOmikujiHistoryV1'].includes(e.key))local();
  else if(member===false&&secret&&e.key==='yuzukosyoSecretOmikujiV1')connect();
 });
 window.addEventListener('pagehide',invalidate);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)invalidate()});
 window.yuzuFortunes=Object.freeze({
  connect,reset,invalidate,local,
  resume(csrf,expires){if(member===null&&!document.hidden)connect(csrf,expires)},
  current:()=>selected,
  day:()=>today,
  version:()=>seq,
  drawn:()=>locked
 });
})();
