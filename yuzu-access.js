(()=>{
'use strict';
if(document.getElementById('yuzuMember'))return;
const $=id=>document.getElementById(id),key='yuzu-auth-change',moved='yuzu-visit-imported';
const style=document.createElement('link');
style.rel='stylesheet';style.href='/yuzu-access.css?v=visit2';document.head.append(style);
const mount=(tag,id,html)=>{const n=document.createElement(tag);n.id=id;n.innerHTML=html;return n};
const nav=$('shortcutMenuLinks'),seat=mount('div','yuzuMusicSeat','');
let left,button;
if(nav){
 nav.prepend(seat);
 left=nav;button=document.querySelector('.mobile-shortcut-toggle');
}else{
 const node=mount('div','yuzuQuick','<button type="button" id="yuzuOpen" aria-controls="yuzuPlaces" aria-expanded="false">🌙 メニュー</button><nav id="yuzuPlaces" aria-label="共通メニュー" hidden><a href="/">秘密基地へ</a><a href="/rpg">柚RPG</a><a href="/stamp-history">来場スタンプ</a></nav>');
 document.body.prepend(node);
 document.documentElement.classList.add('yuzu-bar-page');
 left=$('yuzuPlaces');button=$('yuzuOpen');left.append(seat);
 button.onclick=()=>{left.hidden=!left.hidden;button.setAttribute('aria-expanded',String(!left.hidden))};
}
const access=mount('div','yuzuMember','<button id="yuzuToggle" type="button" aria-expanded="false" aria-controls="yuzuPanel">確認中…</button><div id="yuzuPanel" hidden><a href="/account#myStatus">マイRPG情報</a><a href="/stamp-history">来場スタンプ／出席表</a><button type="button" id="yuzuExit">ログアウト</button><span id="yuzuNote" role="status"></span></div>');
document.body.prepend(access);
const toggle=$('yuzuToggle'),menu=$('yuzuPanel'),exit=$('yuzuExit');
const card=$('visitStamp')||$('stampHistoryPage'),reward=$('secretRoomLocked');
const account=$('loginForm')&&$('accountStatus'),target=card||reward||account;
const hint=mount('div','yuzuReceipt','<span role="status" aria-live="polite">来場記録を確認しています…</span><div class="visitActions"><button id="yuzuMove" type="button" hidden>端末から引き継ぐ</button><button id="yuzuTry" type="button" hidden>再同期する</button><a id="yuzuWhere" hidden></a></div>');
if(target){
 if(account)account.after(hint);
 else if(card)(card.querySelector('h1,h2')||card.firstElementChild).after(hint);
 else reward.before(hint);
}
const close=()=>{menu.hidden=true;toggle.setAttribute('aria-expanded','false')};
function fold(){
 if($('yuzuPlaces')){left.hidden=true;button.setAttribute('aria-expanded','false')}
 else if(button?.getAttribute('aria-expanded')==='true')button.click();
}
document.addEventListener('click',e=>{
 if(!access.contains(e.target))close();
 if($('yuzuQuick')&&!$('yuzuQuick').contains(e.target))fold();
},true);
button?.addEventListener('click',close);
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 if(!menu.hidden){close();toggle.focus()}
 else if(button?.getAttribute('aria-expanded')==='true'){fold();button.focus()}
});
document.addEventListener('focusin',e=>{
 if(!access.contains(e.target))close();
 if($('yuzuQuick')&&!$('yuzuQuick').contains(e.target))fold();
});
let who=null,busy=false,epoch=0,checked=0,day='',forced=false;
const localKey='yuzukosyoVisitStampsV1',bookKey='yuzuDeviceBookV2';
const jst=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
function device(){
 try{
  if(typeof deviceVisitDays==='function')return deviceVisitDays();
  const a=JSON.parse(localStorage.getItem(localKey)||'[]');
  return Array.isArray(a)?[...new Set(a)]:[];
 }catch{return []}
}
function inWindow(d,today){
 return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d<=today&&
  d>=new Date(Date.UTC(+today.slice(0,4),+today.slice(5,7)-24,1)).toISOString().slice(0,10)&&
  Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
}
function oldDays(data){
 const live=new Set(data.days);
 return device().filter(d=>!live.has(d)&&inWindow(d,data.today)).sort();
}
function book(create,temporary=false){
 try{
  const saved=JSON.parse(localStorage.getItem(bookKey)||'null');
  if(saved&&/^[a-f0-9]{64}$/.test(saved.source)&&saved.receipts&&typeof saved.receipts==='object'&&!Array.isArray(saved.receipts))return saved;
  if(!create||saved)return null;
  const b={source:hex(crypto.getRandomValues(new Uint8Array(32))),receipts:{}};
  if(!temporary)localStorage.setItem(bookKey,JSON.stringify(b));
  return b;
 }catch{return null}
}
async function dailyTag(b,d){
 if(!b||!crypto.subtle||b.receipts[d])return '';
 const bytes=new TextEncoder().encode('visit-day-v1:'+b.source+':'+d);
 return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
}
function remember(b,user){
 if(!b||!user.receipt||user.today!==jst())return;
 try{
  const live=book(false)||b;if(live.source!==b.source)return;
  for(const d of Object.keys(live.receipts))if(!inWindow(d,user.today))delete live.receipts[d];
  live.receipts[user.today]=user.receipt;
  localStorage.setItem(bookKey,JSON.stringify(live));
 }catch{}
}
function eligible(data){
 const b=book(false);
 try{if(data.claimed||localStorage.getItem(moved))return []}catch{return []}
 return oldDays(data).filter(d=>d<'2026-12-25'||b?.receipts[d]);
}
function clearView(){
 window.yuzuFortunes?.invalidate();
 window.yuzuRecord=null;window.yuzuStampReady=false;window.yuzuPendingDays=0;
 if(!target)return;
 document.documentElement.dataset.visitBusy='';
 for(const id of ['stampReplayButton','stampShareButton','stampSaveButton'])if($(id))$(id).onclick=null;
 for(const id of ['stampHistoryStreak','stampHistoryTotal','stampStreakCount','stampTwoMonthCount'])if($(id))$(id).textContent='—';
 if($('stampTodayStatus'))$('stampTodayStatus').textContent='今日の保存状態を確認中…';
 for(const id of ['stampMonths','stampHistoryMonths','secretTierRewards'])$(id)?.replaceChildren();
 if($('arrivalStampOverlay')&&typeof closeArrivalStampOverlay==='function')closeArrivalStampOverlay();
}
function show(data,message='',retry=false){
 window.yuzuRecord=data;
 window.yuzuStampReady=!retry;
 window.yuzuStorageFailed=false;window.yuzuLocalAdded=false;
 window.yuzuStampState=retry?'error':data?'saved':'device';
 window.yuzuPendingDays=0;
 if(!target)return;
 if(retry)clearView();
 else delete document.documentElement.dataset.visitBusy;
 const link=$('yuzuWhere'),accept=$('yuzuMove'),again=$('yuzuTry');
 hint.hidden=!!account&&!data&&!retry;
 hint.dataset.state=window.yuzuStampState;
 link.hidden=true;accept.hidden=true;again.hidden=!retry;
 if(retry){
  if($('stampTodayStatus'))$('stampTodayStatus').textContent='保存状態は未確認です';
 }else if(data){
  message+='来場スタンプ '+data.days.length+'日分をアカウントに保存済み（過去24か月）。';
  if(account||card){
   const missing=oldDays(data),available=eligible(data);
   if(missing.length){
    window.yuzuPendingDays=missing.length;
    message+=' この端末だけの記録が'+missing.length+'日分あります。';
    if(available.length){
     accept.hidden=false;accept.textContent='端末の'+available.length+'日分を引き継ぐ';
     message+=' ご自分の分だけ引き継いでください。';
    }
    if(missing.length>available.length)message+=data.claimed?'引き継ぎ済みのため、残りは端末でバックアップしてください。':'移せない分は端末でバックアップしてください。';
   }
  }
  if(account||reward){
   link.hidden=false;link.href='/stamp-history';link.textContent='出席表を見る →';
  }
 }else if(!account){
  message='ログインしていないため、端末分だけを表示中です。保存済みの記録は同じアカウントで再ログインすると戻ります。';
  link.hidden=false;link.href='/account';link.textContent='ログインして出席表を確認 →';
  if(card){
   try{
    const d=jst(),days=device();
    if(!days.includes(d)){
     // Confirm the browser can retain a stamp before displaying an animation.
     const raw=localStorage.getItem(localKey);
     if(raw&&!Array.isArray(JSON.parse(raw)))throw Error();
     saveVisitStampDates([...days,d]);
     if(!device().includes(d))throw Error();
     window.yuzuLocalAdded=true;
    }
    if(d>='2026-12-25'&&!book(false)?.receipts[d])message+=' 今日分は端末にのみ保存され、引き継ぎは未確認です。';
   }catch{window.yuzuStorageFailed=true;message='端末に保存できません。ブラウザのサイトデータ設定と空き容量を確認してください。';again.hidden=false}
  }
 }
 hint.firstChild.textContent=message;
 document.dispatchEvent(new Event('yuzu:visit'));
}
async function api(action,body,csrf,tag){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 try{
  const options=body?{method:'POST',headers:{'Content-Type':'application/json','X-RPG-CSRF':csrf},body:JSON.stringify(body)}:tag?{headers:{'X-Visit-Day':tag}}:{};
  const res=await fetch('/api/rpg-account?action='+action,{credentials:'same-origin',cache:'no-store',signal:controller.signal,...options});
  if(!res.ok)throw Error(String(res.status));
  const result=await res.json();
  if(action==='badge'&&(typeof result.authenticated!=='boolean'||(result.authenticated&&!result.csrf)))throw Error();
  if(action.startsWith('visit')&&(!Array.isArray(result.days)||!inWindow(result.today,result.today)||
     !result.days.every(d=>inWindow(d,result.today))||new Set(result.days).size!==result.days.length||
     (action!=='visit-history'&&!result.days.includes(result.today))))throw Error();
  return result;
 }finally{clearTimeout(timer)}
}
function failure(error){
 checked=0;who=null;close();toggle.textContent='再確認';
 const text=error.message==='429'?'アクセスが集中しています。1分ほど待って再同期してください。':
  ['401','403'].includes(error.message)?'ログインの再確認が必要です。再同期してください。':
  '同期できませんでした。日数は未確認です。通信が戻ったら再同期してください。';
 show(null,text,true);window.yuzuFortunes?.reset();
}
function finish(){
 busy=false;
 if(forced){forced=false;refresh(true)}
}
async function refresh(force=false){
 if(busy){if(force)forced=true;return}
 if(!force&&Date.now()-checked<60000&&day===jst()&&(!who?.expiresAt||who.expiresAt>Date.now())){
  if(who)window.yuzuFortunes?.resume(who.csrf,who.expiresAt);
  return;
 }
 const n=++epoch;
 busy=true;
 try{
  const b=card?book(true,true):null;
  const user=await api('badge',null,null,await dailyTag(b,jst()).catch(()=>''));
  if(n!==epoch)return;
  if(who?.csrf!==user.csrf)window.yuzuFortunes?.invalidate();
  if(who?.csrf!==user.csrf&&target){clearView();hint.firstChild.textContent='保存先を確認しています…';$('yuzuMove').hidden=true;$('yuzuWhere').hidden=true}
  who=user;checked=Date.now();day=jst();
  toggle.textContent=user.authenticated?'ログイン中':'ログイン';
  if(!user.authenticated){close();remember(b,user);show(null);window.yuzuFortunes?.connect();return}
  if(target||user.renew){
   const data=await api(card||account?'visit':reward?'visit-history':'renew',{},user.csrf);
   if(n!==epoch)return;
   who.expiresAt=data.expiresAt;
   if(target)show(data);
  }
  window.yuzuFortunes?.connect(who.csrf,who.expiresAt);
 }catch(error){if(n===epoch)failure(error)}
 finally{finish()}
}
toggle.onclick=()=>{
 if(!who){refresh(true);return}
 if(!who.authenticated){location.assign('/account');return}
 if(who.expiresAt<=Date.now()){refresh(true);return}
 fold();menu.hidden=!menu.hidden;toggle.setAttribute('aria-expanded',String(!menu.hidden));
};
function announce(){
 try{localStorage.setItem(key,String(Date.now()))}catch{}
}
exit.onclick=async()=>{
 if(exit.disabled||!who?.authenticated)return;
 exit.disabled=true;
 try{
  await api('logout',{},who.csrf);
  ++epoch;window.yuzuFortunes?.invalidate();announce();location.replace('/account');
 }catch{$('yuzuNote').textContent='ログアウトを確認できません。再度お試しください。'}
 finally{exit.disabled=false}
};
if(target){
 $('yuzuTry').onclick=()=>refresh(true);
 $('yuzuMove').onclick=async()=>{
  if(!who?.authenticated||!window.yuzuRecord||busy)return;
  const days=eligible(window.yuzuRecord);
  if(!days.length)return refresh(true);
  const labels=days.length>5?days[0]+' 〜 '+days.at(-1):days.join('、');
  if(!confirm('この端末の記録はすべてご自分のものですか？\n'+labels+'（'+days.length+'日分）\nいまログインしているアカウントに追加します。引き継ぎは1回限りです。共有端末などで心当たりがなければキャンセルしてください。'))return;
  const b=book(true);
  if(!b){hint.firstChild.textContent='端末の保存設定を確認してください。記録は移していません。';return}
  const receipts=Object.fromEntries(days.filter(d=>b.receipts[d]).map(d=>[d,b.receipts[d]]));
  const n=epoch;busy=true;$('yuzuMove').disabled=true;
  try{
   const data=await api('visit-import',{days,source:b.source,receipts},who.csrf);
   if(n!==epoch)return;
   if(data.accepted||days.every(d=>data.days.includes(d)))try{localStorage.setItem(moved,'1')}catch{}
   show(data,data.accepted?'引き継ぎました。':'この端末またはアカウントは引き継ぎ済みです。');
   if(!data.accepted)$('yuzuMove').hidden=true;
   window.yuzuFortunes?.connect(who.csrf,who.expiresAt);
  }catch(error){
   if(n!==epoch)return;
   failure(error);
   if(error.message==='400')hint.firstChild.textContent='引き継ぎを確認できませんでした。端末の記録は消さずに再同期してください。';
  }finally{$('yuzuMove').disabled=false;finish()}
 };
}
function invalidate(){
 ++epoch;who=null;close();checked=0;clearView();
 if(target){hint.firstChild.textContent='再確認中…';$('yuzuMove').hidden=true;$('yuzuWhere').hidden=true;$('yuzuTry').hidden=true}
 toggle.textContent='確認中…';
}
window.addEventListener('storage',e=>{if(e.key===key||e.key===null){invalidate();location.reload()}});
document.addEventListener('yuzu:auth-changed',()=>{announce();invalidate();refresh(true)});
document.addEventListener('yuzu:local-restored',()=>refresh(true));
if(window.yuzuFortunes)document.addEventListener('yuzu:fortune-check',()=>refresh(true));
window.addEventListener('pageshow',e=>{if(e.persisted){invalidate();location.reload()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('focus',()=>refresh());
window.addEventListener('online',()=>{if(target&&!document.hidden&&!checked)refresh(true)});
refresh();
})();

/* === v227 秘密基地BGM：曲名表示を調整 === */
(function () {
  'use strict';

  var BGM_TRACKS = [
    {
      id: 'himitsukichi-main',
      title: '秘密基地メイン',
      src: 'assets/bgm/01_himitsukichi_main.mp3?v=235'
    },
    {
      id: 'yuurei-light',
      title: '幽霊と小さな灯り',
      src: 'assets/bgm/02_yuurei_to_chiisai_akari.mp3?v=235'
    },
    {
      id: 'tanuchan-meeting',
      title: 'たぬちゃんの作戦会議',
      src: 'assets/bgm/03_tanuchan_no_sakusenkaigi.mp3?v=235'
    },
    {
      id: 'omikuji-time',
      title: '今日のおみくじタイム',
      src: 'assets/bgm/04_kyou_no_omikuji_time.mp3?v=235'
    },
    {
      id: 'secret-room-key',
      title: '秘密の部屋と月の鍵',
      src: 'assets/bgm/05_secret_room_moon_key.mp3?v=235'
    }
  ];

  var STORAGE_VOLUME = 'yuzuSecretBaseBgmVolume';
  var STORAGE_TRACK = 'yuzuSecretBaseBgmTrack';
  var LEGACY_STORAGE_ENABLED = 'yuzuSecretBaseBgmEnabled';
  var DEFAULT_VOLUME = 0.20;

  function clampVolume(value) {
    var number = Number(value);
    if (!Number.isFinite(number)) return DEFAULT_VOLUME;
    return Math.min(0.8, Math.max(0, number));
  }

  function getSavedVolume() {
    try {
      var saved = localStorage.getItem(STORAGE_VOLUME);
      return saved === null ? DEFAULT_VOLUME : clampVolume(saved);
    } catch (error) {
      return DEFAULT_VOLUME;
    }
  }

  function getTrackById(id) {
    for (var i = 0; i < BGM_TRACKS.length; i += 1) {
      if (BGM_TRACKS[i].id === id) return BGM_TRACKS[i];
    }
    return BGM_TRACKS[0];
  }

  function getSavedTrack() {
    try {
      return getTrackById(localStorage.getItem(STORAGE_TRACK));
    } catch (error) {
      return BGM_TRACKS[0];
    }
  }

  function setStatus(statusNode, text) {
    if (statusNode) statusNode.textContent = text;
  }

  function clearLegacyAutoPlaySetting() {
    try {
      localStorage.removeItem(LEGACY_STORAGE_ENABLED);
    } catch (error) {}
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"]/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] || ch;
    });
  }

  function initSecretBaseBgm() {
    if (document.querySelector('[data-yuzu-bgm-player]')) return;
    if (!document.body) return;

    clearLegacyAutoPlaySetting();

    var savedTrack = getSavedTrack();
    var trackOptions = BGM_TRACKS.map(function (track) {
      return '<option value="' + escapeHtml(track.id) + '">' + escapeHtml(track.title) + '</option>';
    }).join('');

    var player = document.createElement('section');
    player.className = 'yuzu-bgm-player is-collapsed';
    player.setAttribute('data-yuzu-bgm-player', 'true');
    player.setAttribute('aria-label', '秘密基地BGM');
    player.innerHTML = [
      '<button class="yuzu-bgm-fab" type="button" aria-expanded="false" aria-controls="yuzuBgmPanel">♪BGM♪</button>',
      '<div class="yuzu-bgm-panel" id="yuzuBgmPanel" hidden>',
      '  <div class="yuzu-bgm-panel-head">',
      '    <strong>♪ 秘密基地BGM</strong>',
      '    <button class="yuzu-bgm-close" type="button" aria-label="BGM設定を閉じる">閉じる</button>',
      '  </div>',
      '  <p class="yuzu-bgm-note">好きな曲を選んで再生できます。音量と選曲はこの端末に保存されます。</p>',
      '  <label class="yuzu-bgm-track-row">',
      '    <span>曲</span>',
      '    <select class="yuzu-bgm-track-select" aria-label="BGMの曲を選ぶ">' + trackOptions + '</select>',
      '  </label>',
      '  <div class="yuzu-bgm-main-row">',
      '    <button class="yuzu-bgm-toggle" type="button" aria-pressed="false">再生する</button>',
      '    <button class="yuzu-bgm-stop" type="button" hidden>停止</button>',
      '  </div>',
      '  <label class="yuzu-bgm-volume-row">',
      '    <span>音量</span>',
      '    <input class="yuzu-bgm-volume" type="range" min="0" max="0.8" step="0.01" aria-label="BGMの音量">',
      '  </label>',
      '  <p class="yuzu-bgm-status" aria-live="polite"></p>',
      '</div>'
    ].join('');

    document.getElementById('yuzuMusicSeat').appendChild(player);

    var fabButton = player.querySelector('.yuzu-bgm-fab');
    var panel = player.querySelector('.yuzu-bgm-panel');
    var closeButton = player.querySelector('.yuzu-bgm-close');
    var toggleButton = player.querySelector('.yuzu-bgm-toggle');
    var stopButton = player.querySelector('.yuzu-bgm-stop');
    var volumeInput = player.querySelector('.yuzu-bgm-volume');
    var trackSelect = player.querySelector('.yuzu-bgm-track-select');
    var statusNode = player.querySelector('.yuzu-bgm-status');

    var currentTrack = savedTrack;
    var audio = new Audio();
    audio.preload = 'none'; audio.src = currentTrack.src;
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = getSavedVolume();
    volumeInput.value = String(audio.volume);
    trackSelect.value = currentTrack.id;

    function setExpanded(expanded) {
      panel.hidden = !expanded;
      player.classList.toggle('is-expanded', expanded);
      player.classList.toggle('is-collapsed', !expanded);
      fabButton.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    }

    function updatePlayingView(isPlaying) {
      toggleButton.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
      toggleButton.textContent = isPlaying ? '一時停止' : '再生する';
      stopButton.hidden = !isPlaying;
      player.classList.toggle('is-playing', isPlaying);
      fabButton.textContent = '♪BGM♪';
    }

    function playBgm() {
      audio.volume = clampVolume(volumeInput.value);
      var playPromise = audio.play();
      if (!playPromise || typeof playPromise.then !== 'function') {
        updatePlayingView(true);
        setStatus(statusNode, 'BGM再生中：' + currentTrack.title);
        return;
      }

      playPromise.then(function () {
        updatePlayingView(true);
        setStatus(statusNode, 'BGM再生中：' + currentTrack.title);
      }).catch(function () {
        updatePlayingView(false);
        setStatus(statusNode, '再生できませんでした。もう一度押してください。');
      });
    }

    function changeTrack(trackId, shouldKeepPlaying) {
      var nextTrack = getTrackById(trackId);
      currentTrack = nextTrack;
      try {
        localStorage.setItem(STORAGE_TRACK, currentTrack.id);
      } catch (error) {}

      var wasPlaying = shouldKeepPlaying && !audio.paused;
      audio.pause();
      audio.src = currentTrack.src;
      audio.loop = true;
      audio.preload = 'none';
      audio.volume = clampVolume(volumeInput.value);
      updatePlayingView(false);

      if (wasPlaying) {
        playBgm();
      } else {
        setStatus(statusNode, '選択中：' + currentTrack.title);
      }
    }

    fabButton.addEventListener('click', function () {
      setExpanded(panel.hidden);
    });

    closeButton.addEventListener('click', function () {
      fabButton.focus();
      setExpanded(false);
    });

    document.addEventListener('click', function (event) {
      if (panel.hidden) return;
      if (player.contains(event.target)) return;
      setExpanded(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !panel.hidden) {
        setExpanded(false);
      }
    });

    toggleButton.addEventListener('click', function () {
      if (audio.paused) {
        playBgm();
      } else {
        audio.pause();
        updatePlayingView(false);
        setStatus(statusNode, 'BGMを一時停止しました。');
      }
    });

    stopButton.addEventListener('click', function () {
      audio.pause();
      try { audio.currentTime = 0; } catch (error) {}
      updatePlayingView(false);
      setStatus(statusNode, 'BGMを停止しました。');
    });

    trackSelect.addEventListener('change', function () {
      changeTrack(trackSelect.value, true);
    });

    volumeInput.addEventListener('input', function () {
      audio.volume = clampVolume(volumeInput.value);
      try {
        localStorage.setItem(STORAGE_VOLUME, String(audio.volume));
      } catch (error) {}
    });

    audio.addEventListener('play', function () { updatePlayingView(true); });
    audio.addEventListener('pause', function () { updatePlayingView(false); });

    setExpanded(false);
    updatePlayingView(false);
    setStatus(statusNode, '選択中：' + currentTrack.title);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSecretBaseBgm);
  } else {
    initSecretBaseBgm();
  }
})();
