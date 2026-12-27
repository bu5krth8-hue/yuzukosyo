import {portrait} from './rpg-portrait.js?v=295';
import {friends} from './home-friends.js?v=311';
const $=id=>document.getElementById(id),el=(tag,t,cls)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(cls)n.className=cls;return n;};
const labels={invite:'招待する',cancel:'取り消す',decline:'辞退する',accept:'承諾する',block:'ブロック',unblock:'ブロック解除'};
const done={invite:'招待を送りました。',cancel:'取り消しました。',decline:'辞退しました。',accept:'訪問が始まりました。',block:'ブロックしました。',unblock:'ブロックを解除しました。',stamp:'選択を保存しました。'};
let csrf='',version=0,busy=false,refresh,lease,flight,result;
const ready=()=>csrf&&!document.hidden&&!$('game').hidden&&!$('home').hidden;
const note=t=>$('visitNote').textContent=t;
function lock(b){busy=b;for(const n of $('visitors').querySelectorAll('button'))n.disabled=b;}
function button(t,action,soft=false){const b=el('button',t,soft?'soft':'');b.type='button';b.onclick=()=>{if(!busy&&ready())action();};return b;}
function picture(f,n=68){const i=el('img');i.src='/assets/stamp-friends/'+f[0]+'.webp';i.width=i.height=n;i.loading='lazy';i.decoding='async';i.alt='';return i;}
function hideVisits(){
 clearTimeout(lease);clearTimeout(refresh);result=null;
 $('homeView').querySelector('.house-visits')?.remove();
 $('estateView').querySelector('.yard-welcome')?.remove();
 $('welcomeSeat').replaceChildren();$('welcomeSeat').hidden=true;
 $('visitBody').hidden=true;
 for(const id of ['visitChoices','visitNow','visitPeers','visitPrivacy'])$(id).replaceChildren();
}
export function clear(){version++;csrf='';flight?.abort();hideVisits();note('');lock(false);}
function seats(){
 const room=$('homeView'),seat=$('welcomeSeat'),group=el('div',null,'house-visits');
 group.setAttribute('aria-hidden','true');
 const f=friends.find(x=>x[0]===result.stamp);
 const guest=result.people.find(x=>x.out&&x.look&&x.state==='visiting');
 seat.replaceChildren();
 if(f){
  const card=el('figure');card.append(picture(f),el('figcaption',f[1]+'「'+f[2]+'」'));seat.append(card);group.append(picture(f,110));
 }
 if(guest){
  const card=el('figure');card.append(portrait(guest.look),el('figcaption',guest.name+' が遊びに来ています'));seat.append(card);group.append(portrait(guest.look));
 }
 seat.hidden=!group.childElementCount;
 const yard=$('estateView').querySelector('.estate-art');
 yard?.querySelector('.yard-welcome')?.remove();
 if(yard&&group.childElementCount){
  const guests=group.cloneNode(true);guests.className='yard-welcome';
  yard.append(guests);
 }
 const prev=room.querySelector('.house-visits');
 if(prev)prev.replaceWith(group);else room.append(group);
}
function options(){
 const grid=$('visitChoices');grid.replaceChildren();
 if(!result||!$('visitMascots').open)return;
 for(const f of friends){
  const on=f[0]===result.stamp,payload={action:'stamp',key:result.prefKey,value:on?'':f[0]};
  const b=button('',()=>fetchState(payload));b.append(picture(f),document.createTextNode(f[1]+(on?'・お見送り':'')));
  b.setAttribute('aria-pressed',String(on));grid.append(b);
 }
}
function draw(){
 $('visitBody').hidden=false;
 const privacy=$('visitPrivacy');privacy.replaceChildren();
 if(!result.shown){
  const link=el('a','外見の公開設定へ');link.href='/rpg-character';
  privacy.append('今は外見が非公開のため、自分が訪問することはできません。',link);
 }
 const pending=result.people.some(i=>i.out&&i.until),away=result.people.some(i=>!i.out&&i.state==='visiting');
 const now=$('visitNow'),list=$('visitPeers');now.replaceChildren();list.replaceChildren();
 for(const r of result.people){
  const row=el('div',null,'visit-row'),text=el('span');text.append(el('strong',r.name),el('br'));
  let word={visiting:r.out?'自宅に滞在中':'相手の家を訪問中',pending:r.out?'返事待ち':'届いた招待',declined:r.out?'今回は見送り':'辞退済み',blocked:'ブロック中',none:r.actions.includes('invite')?(pending?'ほかの招待中':''):'今は招待できません'}[r.state];
  if(r.until)word+=' ・ '+new Intl.DateTimeFormat('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tokyo'}).format(r.until)+'まで';
  text.append(word);row.append(text);
  for(const action of r.actions){
   if((action==='invite'&&pending)||(action==='accept'&&away))continue;
   const caption=action==='cancel'&&r.state==='visiting'?'訪問を終了':labels[action];
   row.append(button(caption,()=>{
    if(action==='block'&&!confirm(r.name+' さんとの招待と訪問を終了し、ブロックしますか？'))return;
    fetchState({action,key:r.key});
   },!['invite','accept'].includes(action)));
  }
  (['pending','visiting','declined'].includes(r.state)?now:list).append(row);
 }
 if(!now.childElementCount)now.append(el('p','今は招待も訪問もありません。'));
 if(!list.childElementCount)list.append(el('p','今はほかに表示できる仲間がいません。'));
 seats();options();
}
async function fetchState(body=null,silent=false){
 if(!ready()||busy)return;
 const epoch=++version;lock(true);clearTimeout(refresh);
 const task=flight=new AbortController(),timeout=setTimeout(()=>task.abort(),7000);
 const api=async data=>{
  const r=await fetch('/api/home-visit',{method:data?'POST':'GET',cache:'no-store',credentials:'same-origin',signal:task.signal,
   headers:{'X-RPG-CSRF':csrf,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
  if(!r.ok)throw Error(String(r.status));
  return r.json();
 };
 if(!silent)note(body?'保存を確認しています…':'招待を確認しています…');
 try{
  if(body){
   await api(body);
   if(epoch!==version||!ready())return;
   if(body.action!=='stamp'){
    $('homeView').querySelector('.house-visits')?.remove();
    $('estateView').querySelector('.yard-welcome')?.remove();
    $('welcomeSeat').replaceChildren();$('welcomeSeat').hidden=true;
   }
  }
  const start=performance.now(),data=await api();
  if(epoch!==version||!ready())return;
  const same=result&&!body&&JSON.stringify(result.people)===JSON.stringify(data.people)&&result.stamp===data.stamp&&result.prefKey===data.prefKey&&result.shown===data.shown;
  result=data;if(!same)draw();
  if(!silent||!same)note(body?done[body.action]:'確認しました。時刻は日本時間です。');
  clearTimeout(lease);
  const active=data.people.filter(i=>i.until);
  if(active.length){
   const ttl=Math.max(0,Math.min(...active.map(x=>x.until-data.now),30000)-(performance.now()-start));
   lease=setTimeout(()=>{hideVisits();note('表示期限が切れました。招待を確認してください。');},ttl);
   refresh=setTimeout(()=>fetchState(null,true),Math.min(20000,Math.max(1000,ttl-500)));
  }
 }catch(e){
  if(epoch===version){hideVisits();note(({'401':'ログインし直してください。','403':'アカウントを確認し、ページを読み直してください。','409':'今は操作できません。招待の状況や相手の設定が変わった可能性があります。もう一度「招待を確認」を押してください。','429':'少し待ってから、招待を確認してください。'})[e.message]||'通信を確認できません。再操作の前に「招待を確認」を押してください。');}
 }finally{clearTimeout(timeout);if(epoch===version)lock(false);}
}
export function mount(token){
 if(!token||csrf!==token)clear();
 csrf=token;
 $('visitMascots').ontoggle=options;$('visitCheck').onclick=()=>fetchState();
 if(result){seats();return;}
 fetchState();
}
window.addEventListener('offline',()=>{if(ready()){clear();note('通信が戻ったら招待を確認してください。');}});
