const $=id=>document.getElementById(id);
const section=$('stageSettings'),list=$('stageChoices'),status=$('stageStatus'),refresh=$('stageRefresh');
let generation=0,viewer=null;
const create=(tag,txt)=>{const el=document.createElement(tag);if(txt)el.textContent=txt;return el};
async function call(data,csrf){
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),8000);
 try{
  const r=await fetch('/api/rpg-stage-settings',{credentials:'same-origin',cache:'no-store',signal:abort.signal,...(data?{
   method:'POST',headers:{'Content-Type':'application/json','X-RPG-CSRF':csrf},body:JSON.stringify(data)}:{})});
  if(!r.ok)throw Error('unavailable');
  return await r.json();
 }finally{clearTimeout(timeout)}
}
function clear(){generation++;viewer=null;section.hidden=true;list.replaceChildren();status.textContent='';refresh.disabled=false}
document.addEventListener('yuzu-account',ev=>{
 const id=ev.detail?.id;
 if(!id||viewer!==id)clear();
 if(id){viewer=id;section.hidden=false}
});
window.addEventListener('pagehide',clear);
window.addEventListener('pageshow',ev=>{if(ev.persisted)clear()});
function card(d,csrf,epoch,ready){
 const box=create('fieldset'),label=create('legend',d.name);
 box.append(label);
 const saved=[d.play?'交流':'',d.pair?'ふたりの散歩':'',d.little?'子ども':''].filter(Boolean);
 const line=create('p',saved.length?'保存済み　'+saved.join('・')+'　'+new Date(d.until).toLocaleString('ja-JP')+'まで':'保存済み　すべてオフ');
 box.append(line);
 const checkbox=(title,on)=>{
  const el=create('input'),row=create('label');el.type='checkbox';el.checked=on;
  row.append(el,document.createTextNode(title));box.append(row);return el;
 };
 const play=d.edge?checkbox('仲良しのあいさつ・遊び',d.play):null;
 const pair=d.family?checkbox('ふたりの散歩・ハート',d.pair):null;
 const little=d.family?checkbox('誕生後にゲームの子どもも表示',d.little):null;
 const note=create('p');note.setAttribute('role','status');
 const save=create('button','選んだ内容を保存'),stop=create('button','この相手をすべてオフ');
 save.type=stop.type='button';stop.disabled=!saved.length;
 function change(){
  if(little){if(!pair.checked)little.checked=false;little.disabled=!pair.checked}
  const changed=[play,pair,little].some((el,i)=>!!el?.checked!==!![d.play,d.pair,d.little][i]);
  save.disabled=!ready||(!changed&&!saved.length);
  note.textContent=changed?'編集中です。保存までは変わりません。':'';
 }
 for(const el of [play,pair,little])if(el)el.onchange=change;
 change();
 if(!ready)for(const el of [play,pair,little])if(el)el.disabled=true;
 const send=async off=>{
  if(generation!==epoch||!viewer||box.disabled)return;
  const selected={peer:d.peer,rev:d.rev,version:d.version,play:play?.checked?d.edge:'',pair:pair?.checked?d.family:'',little:!!little?.checked};
  off=off||!(selected.pair||selected.play);
  if(!off&&!confirm(d.name+'さんと選んだ交流演出を配信画面に表示することを30日間許可しますか？'))return;
  box.disabled=true;note.textContent='保存結果を確認しています…';
  try{
   await call(off?{peer:d.peer,off:true}:selected,csrf);
   if(generation===epoch)await load(off?'表示許可を取り消しました。':'設定を保存しました。');
  }catch{if(generation===epoch){box.disabled=false;note.textContent='変更を確認できません。相手と設定をもう一度確認してください。'}}
 };
 save.onclick=()=>send(false);stop.onclick=()=>send(true);
 box.append(note,save,stop);
 list.append(box);
}
async function load(message){
 if(!viewer)return;
 const n=++generation;
 list.replaceChildren();refresh.disabled=true;status.textContent='確認しています…';
 try{
  const d=await call();if(generation!==n)return;
  if(d.viewer!==viewer){clear();return}
  for(const x of d.choices)card(x,d.csrf,n,d.ready===true);
  status.textContent=d.ready?(message||(d.choices.length?'ご自分の記録を確認しました。':'現在、選択できる相手はいません。')):
   message+'最新の関係を確認できないため、交流演出は停止中です。取り消しはできます。';
 }catch{if(generation===n)status.textContent='設定を読み込めません。ログイン状態を確認してください。'}
 finally{if(generation===n)refresh.disabled=false}
}
refresh.onclick=()=>load();
