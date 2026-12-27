import {renderEstate,clearEstate} from './idle-estate.js?v=314';
import {portrait} from './rpg-portrait.js?v=295';
import {PLAY as SHOP} from './rpg-play-data.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;},$=id=>document.getElementById(id);
const drafts=new Set();export const releaseHasDraft=()=>drafts.size>0;
let privateIdentity=null,allyQuery='',allyPage=0,partyDraft=null;
let current=null,bridge=null,paperUrl=null,layoutDraft=null;
const sprite=(index,size='')=>{const e=el('i',undefined,'atlas '+size);e.style.backgroundPosition=(index%2?'100%':'0%')+' '+(index>=2?'100%':'0%');e.setAttribute('aria-hidden','true');return e;};
function field(name,input){const label=el('label',name);label.append(input);return label;}
function select(items,value){const s=el('select');for(const [v,name]of items){const o=el('option',name);o.value=v;s.append(o);}s.value=value;return s;}
function checked(name,value){const c=el('input');c.type='checkbox';c.checked=value;return {c,label:field(name,c)};}
export function clearRelease(){clearEstate();clearHub();rememberLiving();for(const id of ['roomDecor','roomDetails','livingExterior','livingBlueprints','livingMuseum','livingMemories'])$(id)?.replaceChildren();current=null;if(paperUrl){URL.revokeObjectURL(paperUrl);paperUrl=null;}$('paperPreview')?.replaceChildren();for(const id of['allyList','battleReport','saveBackups'])$(id)?.replaceChildren();}
export function renderRelease(d,b){const incoming=d.services.find(s=>s.name==='explore'&&s.ok)?.data.me;if(incoming&&privateIdentity&&incoming!==privateIdentity){drafts.clear();partyDraft=null;allyQuery='';allyPage=0;clearLayout();selectedFurniture='';livingDraft={};}privateIdentity=incoming||privateIdentity;const remembered={};for(const [group,ids]of Object.entries({party:['rcTarget','rcCare'],}))if(drafts.has(group))for(const id of ids){const e=$(id);if(e)remembered[id]=e.type==='checkbox'?e.checked:e.value;}current=d;bridge=b;const s=d.state;if(!s)return;const {button,change,act}=b;
 $('privateRelease').textContent=d.private?'本人限定':'冒険者ギルド';
 const target=select([[-1,'おまかせ・実力と未討伐ボスを優先'],...d.routes.filter(r=>r.at<=s.ticks).map(r=>[r.id,r.name+' / 危険度'+r.danger+(s.cleared.includes(r.id)?'・ボス討伐済み':'')])],s.target),care=checked('危険なら早めに撤退する',s.cautious),members=el('div',undefined,'ally-grid');$('partyFields').replaceChildren(field('自動で旅する地域',target),care.label);$('allyList').replaceChildren(members);
 if(!drafts.has('party')||!partyDraft)partyDraft=[...(s.companions||s.party)];const filtered=d.allies.filter(a=>!allyQuery||a.name.includes(allyQuery)||a.role.includes(allyQuery)),pages=Math.max(1,Math.ceil(filtered.length/12));allyPage=Math.min(allyPage,pages-1);const search=el('input');search.id='allySearch';search.placeholder='仲間の名前・役割で検索';search.setAttribute('aria-label','仲間を検索');search.maxLength=40;search.value=allyQuery;search.onchange=()=>{if(allyQuery===search.value.trim())return;allyQuery=search.value.trim();allyPage=0;queueMicrotask(()=>{if(current)renderRelease(current,bridge);});};const count=el('p','名簿 '+d.allies.filter(a=>a.at<=s.ticks).length+'人 / 同行：'+partyDraft.map(id=>d.allies.find(a=>a.id===id)?.name||id).join('・'));$('allyList').prepend(field('仲間を探す',search),count);if(pages>1)$('allyList').append(button('前の仲間',()=>{allyPage--;renderRelease(current,bridge);},allyPage===0?'最初のページです。':''),el('span',' '+(allyPage+1)+' / '+pages+' '),button('次の仲間',()=>{allyPage++;renderRelease(current,bridge);},allyPage===pages-1?'最後のページです。':''));
 for(const [i,a]of filtered.slice(allyPage*12,allyPage*12+12).entries()){const r=el('article',undefined,'ally-card'),c=el('input');c.type='checkbox';c.value=a.id;c.checked=partyDraft.includes(a.id);c.disabled=a.at>s.ticks;c.className='party-check';const l=el('label');l.append(c,sprite((i+1)%4),el('strong',a.name+' / '+a.role));r.append(l,el('p',a.note,'muted'),el('p',a.at>s.ticks?'暮らしの記録 '+a.at+'件で出会います':'親交 '+(s.bonds[a.id]||0)+' / '+((s.bonds[a.id]||0)>=60?'相棒':(s.bonds[a.id]||0)>=20?'親友':'仲間')));members.append(r);}
 target.id='rcTarget';care.c.id='rcCare';target.onchange=care.c.onchange=()=>drafts.add('party');members.querySelectorAll('input').forEach(c=>c.onchange=()=>{if(c.checked&&partyDraft.length>=3){c.checked=false;$('status').textContent='同行は最大3人です。別の仲間の選択を外してください。';return;}partyDraft=c.checked?[...partyDraft,c.value]:partyDraft.filter(id=>id!==c.value);drafts.add('party');count.textContent='同行：'+partyDraft.map(id=>d.allies.find(a=>a.id===id)?.name||id).join('・');});$('partySave').onclick=()=>act(async()=>{const ids=[...partyDraft];if(ids.length>3)throw Error('party_limit');await change('party',{members:ids,target:Number(target.value),cautious:care.c.checked});drafts.delete('party');});
 const battle=s.lastBattle,report=$('battleReport');report.replaceChildren();if(battle){report.append(el('h3',battle.monster+(battle.boss?'【野生ボス】':'')),el('p',(battle.outcome==='win'?'勝利':'撤退・無事に帰還')+' / '+battle.rounds+'ラウンド'));const party=el('div',undefined,'battle-party');battle.actors.forEach((a,i)=>{const card=el('div');card.append(sprite(i%4),el('strong',a.name));const bar=el('progress');bar.max=a.max;bar.value=a.hp;bar.setAttribute('aria-label',a.name+' HP '+a.hp+' / '+a.max);card.append(bar,el('small','HP '+a.hp+' / '+a.max));party.append(card);});report.append(party);const details=el('details'),summary=el('summary','戦闘の記録を読む');details.append(summary);battle.log.forEach(line=>details.append(el('p',line)));report.append(details);}else report.append(el('p','自動の探索が完了すると、実際の戦闘結果が届きます。'));
 const home=$('homeView');
 home.style.backgroundImage='url(assets/idle-room-308.webp)';
 home.classList.toggle('home-night',!!d.weather.night);
 if(!layoutDraft||!drafts.has('layout')||layoutKey(s.layout)===layoutKey(layoutDraft)){
  if(layoutBase!==layoutKey(s.layout))clearLayout();
  layoutDraft=structuredClone(s.layout);layoutBase=layoutKey(s.layout);
 }
 renderLayout();
 const backups=$('saveBackups');backups.replaceChildren();for(const backup of d.backups){const r=el('p');r.append(el('span','保存 '+new Date(backup.created_at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' / 版'+backup.revision+' '),button('この保存へ戻す',async()=>{if(!confirm('住まい・資材・編成などをこの保存時点へ戻します。配信のEXP・コイン、確定済みの履歴は戻しません。よろしいですか？'))return;await change('restore',{backupRevision:backup.revision,confirm:'RESTORE'});}));backups.append(r);}if(!d.backups.length)backups.append(el('p','次の保存から、直前5世代を自動で残します。'));
 for(const [id,value]of Object.entries(remembered)){if(id==='members'){document.querySelectorAll('.party-check').forEach(c=>c.checked=value.includes(c.value));continue;}const e=$(id);if(e){if(e.type==='checkbox')e.checked=value;else e.value=value;}}renderLiving(d,b);renderRoom(d,b);renderEstate(d,b,materialTable);renderHub(d,b);renderJourney(d,b);enhanceMaterials(d);$('paperMake').onclick=()=>makePaper();$('paperShare').onclick=()=>sharePaper();$('paperDownload').hidden=true;$('paperShare').hidden=true;
}
// Same 6 x 4 coordinates for the saved room, editing, and blueprints.
const furnitureCost={lamp:3,table:4,flowers:2,books:5};
const roomIDs=Object.keys(furnitureCost);
const itemName=id=>roomFurniture[id][0];
const layoutKey=a=>JSON.stringify(a.map(p=>[p.id,p.x,p.y,p.rotation]).sort());
let layoutPast=[],layoutFuture=[],selectedFurniture='',layoutBase='',dragFrom=null;
function clearLayout(){
 drafts.delete('layout');layoutDraft=null;layoutPast=[];layoutFuture=[];layoutBase='';dragFrom=null;
}
function recordLayout(){
 layoutPast.push(structuredClone(layoutDraft));
 if(layoutPast.length>50)layoutPast.shift();
 layoutFuture=[];
}
function blockButton(b,reason){
 b.dataset.why=reason||'';
 b.title=reason||'';
 b.disabled=!!reason||bridge.isLocked();
}
function spriteFurniture(id,rotation=0){
 const n=roomIDs.indexOf(id),icon=el('i',undefined,'furniture-sprite');
 icon.style.backgroundPosition=(n%2?'100%':'0%')+' '+(n>=2?'100%':'0%');
 icon.style.transform='rotate('+rotation+'deg)';
 const dye=current.state.interior?.furniture?.[id];
 if(dye!==undefined)icon.style.filter='hue-rotate('+dye*44+'deg) saturate(1.25)';
 icon.setAttribute('aria-hidden','true');
 return icon;
}
function selectItem(id,message=''){
 if(!current.state.furniture.includes(id))return;
 selectedFurniture=id;
 renderLayout(message);
}
function openRoom(id,message){
 selectItem(id,message);
 if(location.hash!=='#layoutTools')location.hash='layoutTools';
 else $('layoutTools').scrollIntoView({block:'start'});
}
function renderCards(){
 const s=current.state,stock=s.wood.toLocaleString('ja-JP'),root=$('buildings');
 $('woodStock').textContent='所持木材 '+stock;
 const editing=drafts.has('layout');
 const key=JSON.stringify([stock,s.furniture,s.layout.map(p=>p.id),layoutDraft.map(p=>p.id),s.interior?.furniture,editing]);
 if(root.dataset.list===key&&root.childElementCount===roomIDs.length)return;
 root.dataset.list=key;root.replaceChildren();
 $('buildNote').hidden=!editing||s.furniture.length===roomIDs.length;
 $('buildNote').textContent=editing?'新しく作る前に、編集中の配置を保存するか元に戻してください。':'';
 for(const id of roomIDs){
  const cost=furnitureCost[id],name=itemName(id),owned=s.furniture.includes(id);
  const placed=s.layout.some(p=>p.id===id),inPlan=layoutDraft.some(p=>p.id===id);
  const card=el('article',undefined,'room-card');card.dataset.id=id;
  const title=el('h4',name);title.prepend(spriteFurniture(id));card.append(title);
  const line=el('span',owned?'作成済み':('必要な木材 '+cost),'item-cost');
  const tag=el('span',owned?(placed?'設置済み':'収納中'):s.wood<cost?'あと'+(cost-s.wood)+'個必要':'作成可能','item-state');
  card.append(line,tag);
  let go;
  if(owned){
   go=el('button',inPlan?'移動する':'置く');go.type='button';
   go.onclick=()=>{if(!bridge.isLocked())openRoom(id,'');};
   go.disabled=bridge.isLocked();
   if(placed!==inPlan)tag.textContent=inPlan?'設置予定':'収納予定';
  }else if(s.wood<cost){
   tag.classList.add('need');go=el('a','冒険で集める');go.href='#departure';
  }else{
   go=bridge.button('木材'+cost+'で作る',async()=>{
    if(drafts.has('layout')||current.state.furniture.includes(id))return;
    const result=await bridge.change('build',{item:id});
    if(result?.state?.furniture.includes(id)){
     selectedFurniture=id;
     requestAnimationFrame(()=>{
      if(!current?.state?.furniture.includes(id)||$('interior').hidden||$('home').hidden)return;
      openRoom(id,name+'を作り、空きマスに置きました。移動するには別のマスを選びます。');
     });
    }
    return result;
   },editing?'先に配置の編集を終えてください。':'');
   go.classList.add('make');
  }
  go.setAttribute('aria-label',name+'　'+go.textContent);
  card.append(go);root.append(card);
 }
}
// An empty seat for each existing host or approved guest. Their images stay under the original consent controls.
function seatRoom(occupied){
 const room=$('homeView');let i=0;
 for(const y of [3,2,1,0])for(const x of [3,2,4,1,5,0]){
  if(occupied.has(y*6+x))continue;
  room.style.setProperty('--seat-x'+i,((x+.5)*100/6)+'%');
  room.style.setProperty('--seat-y'+i,(1+(3-y)*16)+'%');
  if(++i===3)return;
 }
}
function movePiece(id,x,y){
 if(!id||bridge.isLocked()||!current.state.furniture.includes(id))return;
 const other=layoutDraft.find(p=>p.x===x&&p.y===y);
 if(other){
  $('layoutStatus').textContent=other.id===id?'今の位置です。ほかのマスに移動できます。':itemName(other.id)+'があります。空いたマスを選んでください。';
  return;
 }
 recordLayout();
 const item=layoutDraft.find(p=>p.id===id);
 if(item){item.x=x;item.y=y;}
 else layoutDraft.push({id,x,y,rotation:0});
 selectedFurniture=id;
 renderLayout();
}
function renderLayout(message=''){
 const s=current.state,selection=$('layoutItem'),grid=$('layoutGrid'),pieces=$('furniture');
 const selected=s.furniture.includes(selectedFurniture)?selectedFurniture:s.furniture[0]||'';
 selectedFurniture=selected;
 const changed=layoutKey(layoutDraft)!==layoutBase,conflict=layoutBase!==layoutKey(s.layout);
 if(changed)drafts.add('layout');else drafts.delete('layout');
 const status=$('layoutMode');
 status.textContent=conflict?'要確認':changed?'編集中・未保存':'保存済み';
 status.classList.toggle('pending',changed||conflict);
 selection.replaceChildren();
 if(!selected)selection.append(el('option','上の一覧から家具を作ってください'));
 const occupied=new Map(layoutDraft.map(p=>[p.y*6+p.x,p]));
 for(const id of s.furniture){
  const opt=el('option',itemName(id)+(layoutDraft.some(p=>p.id===id)?'':'（収納中）'));
  opt.value=id;selection.append(opt);
 }
 selection.value=selected;selection.disabled=!selected;
 selection.onchange=()=>selectItem(selection.value);
 const active=layoutDraft.find(p=>p.id===selected);
 const desc=layoutDraft.map(p=>itemName(p.id)).join('・')||'なし';
 $('homeView').setAttribute('aria-label','住まい段階'+s.home+'。'+status.textContent+'の配置。家具：'+desc);
 $('placeHint').textContent=selected?'空きマスをタップして移動。最後に「配置を保存」を押します。':'作ると空きマスに置かれます。';
 const cast=pieces.querySelector('.room-cast');
 pieces.replaceChildren();
 // Cell k is the same button in every edit. This keeps focus while the projection changes.
 if(grid.childElementCount!==24){
  grid.replaceChildren();
  for(let k=0;k<24;k++){
   const x=k%6,y=Math.floor(k/6),cell=el('button');cell.type='button';
   cell.onclick=()=>movePiece(selectedFurniture,x,y);
   cell.ondragstart=e=>{
    dragFrom=layoutDraft.find(p=>p.x===x&&p.y===y)?.id;
    if(!dragFrom||bridge.isLocked()){e.preventDefault();return;}
    e.dataTransfer.effectAllowed='move';
    e.dataTransfer.setData('text/plain',itemName(dragFrom));
   };
   cell.ondragover=e=>{if(dragFrom)e.preventDefault();};
   cell.ondrop=e=>{e.preventDefault();const id=dragFrom;dragFrom=null;if(id)movePiece(id,x,y);};
   cell.ondragend=()=>{dragFrom=null;};
   grid.append(cell);
  }
 }
 for(let k=0;k<24;k++){
  const p=occupied.get(k),cell=grid.children[k];
  const label=(k%6+1)+'列 '+(Math.floor(k/6)+1)+'行　'+(p?itemName(p.id):'空き');
  cell.setAttribute('aria-label',label);cell.title=label;
  cell.classList.toggle('chosen',!!p&&p.id===selected);
  cell.classList.toggle('occupied',!!p);
  cell.draggable=!!p&&matchMedia('(pointer: fine)').matches;
  blockButton(cell,selected?'':'家具がありません');
  if(p){
   const piece=el('span',undefined,'placed-item');piece.dataset.item=p.id;
   piece.style.gridColumn=p.x+1;piece.style.gridRow=p.y+2;
   piece.append(spriteFurniture(p.id,p.rotation));pieces.append(piece);
  }
 }
 seatRoom(occupied);
 if(cast)pieces.append(cast);
 $('layoutStatus').textContent=conflict?'保存先の配置が変わりました。「保存した配置へ戻す」で最新の配置を確認してください。':message||(active?itemName(selected)+'　'+(active.x+1)+'列 '+(active.y+1)+'行　'+active.rotation+'°':selected?itemName(selected)+'は収納中。空いたマスを選んでください。':'まだ家具がありません。');
 blockButton($('layoutSave'),conflict?'最新の配置を確認してください':changed?'':'変更はありません');
 blockButton($('layoutUndo'),layoutPast.length?'':'戻せる操作はありません');
 blockButton($('layoutRedo'),layoutFuture.length?'':'やり直せる操作はありません');
 for(const id of ['layoutRotate','layoutStore'])blockButton($(id),active?'':'配置した家具を選んでください');
 blockButton($('layoutReset'),changed||conflict?'':'保存済みです');
 $('layoutSave').onclick=()=>{
  if(!changed||conflict)return;
  bridge.act(async()=>{
   const result=await bridge.change('layout',{items:structuredClone(layoutDraft)});
   clearLayout();return result;
  });
 };
 for(const [id,from,to] of [['layoutUndo',layoutPast,layoutFuture],['layoutRedo',layoutFuture,layoutPast]]){
  $(id).onclick=()=>{if(!from.length)return;to.push(structuredClone(layoutDraft));layoutDraft=from.pop();renderLayout();};
 }
 $('layoutRotate').onclick=()=>{if(active){recordLayout();active.rotation=(active.rotation+90)%360;renderLayout();}};
 $('layoutStore').onclick=()=>{if(active){recordLayout();layoutDraft=layoutDraft.filter(p=>p!==active);renderLayout();}};
 $('layoutReset').onclick=()=>{
  if(changed&&!confirm('未保存の配置を取り消しますか？'))return;
  clearLayout();layoutDraft=structuredClone(s.layout);layoutBase=layoutKey(s.layout);renderLayout('保存済みの配置へ戻しました。');
 };
 renderCards();
}
async function makePaper(){if(!current?.events?.length){$('paperStatus').textContent='暮らしの記録が届くと新聞を作れます。';return;}if(paperUrl)URL.revokeObjectURL(paperUrl);const canvas=document.createElement('canvas');canvas.width=840;const articles=current.events.slice(0,6),ctx=canvas.getContext('2d'),lines=[];ctx.font='22px sans-serif';for(const a of articles){lines.push(new Date(a.at_ms).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}));let line='';for(const ch of (a.shareText||a.text)){if(ctx.measureText(line+ch).width>710){lines.push(line);line='';}line+=ch;}if(line)lines.push(line);lines.push('');}canvas.height=260+lines.length*36;ctx.fillStyle='#fbf7e8';ctx.fillRect(0,0,840,canvas.height);ctx.fillStyle='#244b3d';ctx.font='bold 46px serif';ctx.fillText('柚の世界　旅の新聞',55,92);ctx.font='19px sans-serif';ctx.fillText('保存した暮らしの記録から / '+new Date(current.now).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo'}),55,140);ctx.fillRect(55,165,730,2);ctx.font='22px sans-serif';lines.forEach((line,i)=>ctx.fillText(line,60,215+i*36));const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)return;paperUrl=URL.createObjectURL(blob);const image=el('img');image.src=paperUrl;image.alt='記録から作った新聞の保存前プレビュー';$('paperPreview').replaceChildren(image);$('paperDownload').href=paperUrl;$('paperDownload').download='柚の世界_旅の新聞.png';$('paperDownload').hidden=false;$('paperShare').hidden=false;$('paperStatus').textContent='共有する内容を確認してください。アカウント名・ID・ログイン情報は画像に含めません。';}
async function sharePaper(){if(!paperUrl)return;try{const blob=await(await fetch(paperUrl)).blob(),file=new File([blob],'柚の世界_旅の新聞.png',{type:'image/png'});if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'柚の世界 旅の新聞'});else $('paperStatus').textContent='このブラウザでは画像を直接共有できません。「画像を保存」して、お好きなアプリに添付してください。';}catch(e){$('paperStatus').textContent=e.name==='AbortError'?'共有をキャンセルしました。':'画像を保存してから、共有先のアプリに添付してください。';}}
export function releaseTick(now){if(!current)return;
 const j=current.state?.journey;
 if(j&&!j.claimed){
  const estimate=$('journeyEstimate'),n=Math.min(288,Math.floor(Math.max(0,Math.min(now,j.end)-j.started)/300000));
  if(estimate&&estimate.dataset.units!==String(n)){
   estimate.dataset.units=String(n);
   estimate.textContent='ここまでの見込み　'+journeyLoot(j.mode,n)+(n===0?'（5分未満）':'');
  }
 }
const refresh=$('constructionRefresh');if(refresh&&current.state.construction){refresh.hidden=now<current.state.construction.readyAt;
 const label=$('workStatus'),phase=refresh.hidden?'工事中':'完成を確認できます';
 if(label&&label.textContent!==phase)label.textContent=phase;refresh.disabled=bridge.isLocked();}}


let livingDraft={};
function rememberLiving(){for(const [group,ids]of Object.entries({routine:['livingEarly','livingHeal'],exterior:['exteriorStyle','exteriorroof','exteriorwall','exteriordoor'],blueprint:['blueprintName']}))if(drafts.has(group))for(const id of ids){const e=$(id);if(e)livingDraft[id]=e.type==='checkbox'?e.checked:e.value;}}
function renderLiving(d,b){
 rememberLiving();
 const s=d.state,{button,change}=b;
 const exterior=$('livingExterior');let form=$('exteriorForm');if(!form){form=el('div');form.id='exteriorForm';const style=select(Object.entries(d.houseStyles),s.exterior.style);style.id='exteriorStyle';form.append(field('住まいの外観プラン',style));const names=['苔の緑','煉瓦色','空の青','麦の金','藤色','生成り'];for(const [key,name]of [['roof','屋根'],['wall','壁'],['door','扉']]){const c=select(d.dyes.map((color,i)=>[i,names[i]]),s.exterior[key]);c.id='exterior'+key;form.append(field(name+'の色',c));}form.querySelectorAll('select').forEach(c=>c.onchange=()=>drafts.add('exterior'));form.append(button('外観プランを保存',async()=>{await change('exterior',{style:$('exteriorStyle').value,...Object.fromEntries(['roof','wall','door'].map(k=>[k,Number($('exterior'+k).value)]))});drafts.delete('exterior');for(const id of ['exteriorStyle','exteriorroof','exteriorwall','exteriordoor'])delete livingDraft[id];}));}exterior.replaceChildren(el('h3','住まいの外観設計'),el('p','保存した外観と色を、上の自宅に反映します。','muted'),form);
 if(!drafts.has('exterior')){$('exteriorStyle').value=s.exterior.style;for(const k of ['roof','wall','door'])$('exterior'+k).value=s.exterior[k];}
 const blue=$('livingBlueprints');let input=$('blueprintName');if(!input){input=el('input');input.id='blueprintName';input.maxLength=16;input.placeholder='設計図の名前（16文字）';input.oninput=()=>drafts.add('blueprint');}blue.replaceChildren(el('h3','室内の設計図（5件まで）'),field('名前を付けて保存',input),button('今の保存済み配置を設計図にする',async()=>{await change('blueprint_save',{name:input.value});drafts.delete('blueprint');delete livingDraft.blueprintName;}));for(const plan of s.blueprints)blue.append(button(plan.name+'を適用',async()=>{if(!confirm('家具の配置を「'+plan.name+'」へ変更しますか？'+(drafts.has('layout')?'未保存の配置は破棄されます。':'')))return;const result=await change('blueprint_load',{name:plan.name});clearLayout();return result;}));
 const museum=$('livingMuseum');museum.replaceChildren(el('h3','旅の小さな博物館'));const entries=Object.entries(s.collection);if(!entries.length)museum.append(el('p','自動戦闘の勝利で手に入れた標本を保管します。'));for(const [key,n]of entries){const [,route,rarity]=key.split('_');museum.append(el('p',(d.routes[Number(route)]?.name||'旅先')+' / 希少度'+rarity+' / '+n+'個'));}const memories=$('livingMemories');memories.replaceChildren(el('h3','人生の節目'));for(const e of [...s.memories].reverse())memories.append(el('p',new Date(e.at).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo'})+'　'+e.text));for(const [id,v]of Object.entries(livingDraft)){const e=$(id);if(e){if(e.type==='checkbox')e.checked=v;else e.value=v;}}if(!s.memories.length)memories.append(el('p','建築の完成や、新しい仲間との出会いをここに残します。詳しい履歴は旅の記録に保存します。'));
}

let hubQuery='',hubKind='all',hubPage=0,hubIdentity=null,hubFrame=null;
function clearHub(){hubFrame?.remove();hubFrame=null;$('hubFrameHost')?.replaceChildren();$('hubShop')?.replaceChildren();$('hubSettings')?.replaceChildren();}
function renderHub(d,b){
 const p=d.services.find(x=>x.name==='explore'&&x.ok)?.data;if(!p){clearHub();return;}
 if(hubIdentity&&hubIdentity!==p.me){hubQuery='';hubKind='all';hubPage=0;clearHub();}hubIdentity=p.me;
 const {button,change}=b,send=body=>change('activity',{service:'explore',body:{requestId:crypto.randomUUID(),...body}}),box=$('hubShop'),search=el('input');search.type='search';search.id='hubShopSearch';search.maxLength=80;search.placeholder='職業・称号・番号で検索';search.value=hubQuery;
 const kind=select([['all','すべて'],['owned','解放済み・無料'],['locked','未解放'],['titles','称号'],['jobs','職業']],hubKind),balance=el('p','残高 🪙'+new Intl.NumberFormat('ja-JP').format(p.player.coin)+' / 現在の職業：'+(p.player.job||'未設定'));
 search.onchange=()=>{if(hubQuery===search.value.trim())return;hubQuery=search.value.trim();hubPage=0;queueMicrotask(()=>{if(current)renderHub(current,bridge);});};kind.onchange=()=>{if(hubKind===kind.value)return;hubKind=kind.value;hubPage=0;queueMicrotask(()=>{if(current)renderHub(current,bridge);});};box.replaceChildren(balance,field('探す',search),field('表示する種類',kind));
 const pending=p.commands.find(c=>c.kind==='shop'&&c.status==='pending'),owned=item=>item.price===0||p.owned?.ownedJobs?.includes(item.id)||p.owned?.ownedTitles?.includes(item.id),titles=new Set(SHOP.titles.map(t=>t.id)),all=[...SHOP.jobs,...SHOP.titles,{id:'random_owned',name:'おまかせ転職',price:0,description:'基本職＋解放済み職から、冒険のたびに職業を抽選します。'}],filtered=all.filter(item=>(!hubQuery||[item.name,item.number,item.category,item.description].filter(Boolean).join(' ').includes(hubQuery))&&(hubKind==='all'||hubKind==='owned'&&owned(item)||hubKind==='locked'&&!owned(item)||hubKind==='titles'&&titles.has(item.id)||hubKind==='jobs'&&!titles.has(item.id)));
 const pages=Math.max(1,Math.ceil(filtered.length/12));hubPage=Math.min(hubPage,pages-1);box.append(el('p',filtered.length+'件 / '+SHOP.jobs.length+'職・'+SHOP.titles.length+'称号・おまかせ'));
 if(p.working)box.append(el('p','活動中のため転職できません。冒険から帰還するか、以前の活動を精算してください。称号は購入できます。','mood-line'));
 if(pending)box.append(el('p','「'+(all.find(i=>i.id===pending.p1)?.name||'申込み')+'」の反映待ちです。'+(p.working?'帰還・精算後に処理を再開します。':'配信側で処理し、同期が完了すると次の変更ができます。'),'mood-line'));
 const list=el('div',undefined,'two');for(const item of filtered.slice(hubPage*12,hubPage*12+12)){const card=el('article',undefined,'subcard'),price=owned(item)?0:item.price,why=pending?'前の申込みが配信への反映待ちです。':p.working&&!titles.has(item.id)?'活動中は転職できません。':!p.owned&&item.price>0?'所有状況の同期を待っています。':'';card.append(el('small',(item.number?'No.'+item.number+' / ':'')+(item.category||'称号・設定')),el('h3',item.name),el('p',item.description||'購入後にこの称号へ変更します。'),el('strong',price?'🪙'+price:'無料（解放済み）'),button(price?'解放・変更を申し込む':'変更を申し込む',async()=>{if(!confirm(item.name+'を申し込みますか？\n'+(price?'表示価格：🪙'+price:'解放済み・無料')+'\n最終価格・残高は配信側で確認し、同期後に確定します。'))return;await send({action:'shop',item:item.id});},why));if(why)card.append(el('p',why,'muted'));list.append(card);}box.append(list);if(!filtered.length)box.append(el('p','条件に合う商品がありません。'));
 const nav=(label,delta,disabled)=>{const n=el('button',label);n.disabled=disabled;n.onclick=()=>{hubPage+=delta;renderHub(current,bridge);};return n;};box.append(nav('前の商品',-1,hubPage===0),el('span',' '+(hubPage+1)+' / '+pages+' '),nav('次の商品',1,hubPage===pages-1));
 const receipts=el('details');receipts.append(el('summary','購入・転職の反映状況'));for(const c of p.commands.filter(c=>c.kind==='shop').slice(0,10)){const item=all.find(i=>i.id===c.p1);receipts.append(el('p',(item?.name||'申込み')+' / '+({pending:'配信への反映待ち',applied:'反映済み',rejected:'受付できませんでした'})[c.status]+(c.last_error?'（'+(shopReason[c.last_error]||'配信側の処理状況を確認してください')+'）':'')));}box.append(receipts);
 const settings=$('hubSettings');settings.replaceChildren(el('h3','配信外の冒険への参加設定'),button('ランダム同行：'+(p.supportEnabled?'ON':'OFF'),()=>send({action:'support_setting',enabled:!p.supportEnabled})),button('分身の保存設定：'+(p.echoEnabled?'ON':'OFF'),()=>send({action:'echo_setting',enabled:!p.echoEnabled})),el('p','同行の選択は仲間の抽選に使います。分身は以前の探索用です。保存設定を変更しても、オート冒険の同行には影響しません。','muted'));
 $('hubOpen').onclick=()=>openHubFrame($('hubService').value);
}
const hubPages=new Set(['life.html','town.html','rpg.html','newspaper.html','play.html']);
function openHubFrame(destination){
 const url=new URL(destination,location.href);if(url.origin!==location.origin||!hubPages.has(url.pathname.split('/').pop()))return;
 if(location.protocol==='file:'){$('hubFrameStatus').textContent='このサンプルは本番へ接続しません。家族・支援などの既存画面は、本人限定の実データ版でこの中に開きます。';return;}
 if(hubFrame&&!confirm('開く項目を変更しますか？ 表示中の画面で保存していない入力は取り消されます。'))return;// /play denies embedding. Open its public route without forwarding query data.
 if(url.pathname==='/play.html'){
  const hash=['#home','#collection','#journey','#echo','#shop'].includes(url.hash)?url.hash:'';
  location.assign('/play'+hash);return;
 }
 hubFrame?.remove();url.searchParams.set('idleEmbed','1');hubFrame=el('iframe');hubFrame.id='hubFrame';hubFrame.title=$('hubService').selectedOptions[0]?.textContent||'既存のRPG機能';hubFrame.referrerPolicy='same-origin';hubFrame.src=url.href;hubFrame.onload=()=>{$('hubFrameStatus').textContent='既存の機能を表示しています。ログイン期限切れの場合はマイページから再ログインしてください。';};$('hubFrameHost').replaceChildren(hubFrame);$('hubFrameStatus').textContent='読み込み中…';
}
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==hubFrame?.contentWindow||e.data?.type!=='yuzu-idle-navigation'||typeof e.data.path!=='string')return;openHubFrame(e.data.path);});

const shopReason={work_active:'活動を終了・回収すると処理を再開',insufficient_coins:'柚コインが不足',account_disabled:'アカウントの利用停止',sync_required:'配信との同期待ち',job_locked:'職業が未解放'};
export function journeyLoot(mode,n){
 const base='木材 '+n+'・鉱石 '+n+'・結晶 '+Math.floor(n/6);
 if(mode==='income')return base+' ／ 柚コイン '+n+'・EXP '+Math.floor(n/6)+'（配信同期分）';
 return base+' ／ '+(mode==='town'?'追加の木材 ':'薬草 ')+n;
}
function purposeField(mode){
 const group=el('fieldset',undefined,'purposes');
 group.append(el('legend','1　目的を選ぶ'));
 const tips={adventure:['冒険','エリア踏破・薬草'],town:['街への貢献','住民の依頼・追加の木材'],income:['お金稼ぎ','柚コイン・EXP']};
 mode.hidden=true;mode.setAttribute('aria-label','冒険の目的');group.append(mode);
 for(const [key,[title,hint]] of Object.entries(tips)){
  const option=el('label'),pick=el('input'),copy=el('span');
  pick.type='radio';pick.name='purpose';pick.value=key;pick.checked=mode.value===key;
  pick.onchange=()=>{if(pick.checked){mode.value=key;mode.dispatchEvent(new Event('change'));}};
  copy.append(el('strong',title),el('small',hint));option.append(pick,copy);group.append(option);
 }
 mode.onchange=()=>{journeyMode=mode.value;for(const p of group.querySelectorAll('input'))p.checked=p.value===mode.value;};
 return group;
}
let journeyMode='adventure',journeyPartyMode='random';
function scoutList(){
 const panel=el('details'), title=el('summary','同行できる視聴者を見る');
 const content=el('div');panel.append(title,content);
 panel.addEventListener('toggle',async()=>{
  if(!panel.open||panel.dataset.loaded)return;
  panel.dataset.loaded='1';content.textContent='候補を確認中…';
  try{
   const r=await fetch('/api/idle-world?scout=1',{cache:'no-store'});
   if(!r.ok)throw Error('scout');
   const {candidates}=await r.json();
   const search=el('input');search.type='search';search.placeholder='名前・職業で検索';
   search.setAttribute('aria-label','視聴者の名前・職業を検索');
   const list=el('div'),more=el('button','さらに表示');let limit=12;
   const show=()=>{
    const q=search.value.trim().toLocaleLowerCase('ja');
    const matches=candidates.filter(c=>(c.name+' '+c.job).toLocaleLowerCase('ja').includes(q));
    list.replaceChildren(el('p',matches.length+'人・おまかせで最大3人が同行'));
    for(const c of matches.slice(0,limit)){
     const card=el('div',undefined,'guest-looks'), icon=c.look?portrait(c.look):sprite(0);
     const img=icon.matches('img')?icon:icon.querySelector('img');if(img)img.loading='lazy';
     card.append(icon,el('span',c.name+' ／ Lv.'+c.level+' ／ '+c.job));list.append(card);
    }
    more.hidden=matches.length<=limit;
   };
   search.oninput=()=>{limit=12;show();};more.onclick=()=>{limit+=12;show();};
   content.replaceChildren(search,list,more);show();
  }catch{delete panel.dataset.loaded;content.textContent='候補を取得できませんでした。閉じて開き直してください。';}
 });
 return panel;
}
function renderJourney(d,b){const s=d.state,j=s.journey,box=$('journeyPanel');if(!s)return;box.replaceChildren();const labels={adventure:'冒険・エリア踏破',town:'街への貢献・住民の依頼',income:'お金稼ぎ'};
 $('journeyParty').append($('allyList'));$('journeyBattle').append($('battleReport'));
 if(j&&!j.claimed){const full=b.now()>=j.end;box.append(el('h3',labels[j.mode].split('・')[0]+(full?'　報酬が満杯です':'　活動中')),b.timer(j.started,j.end,b.now(),'活動','journey'),el('p',full?'24時間分に達しました。これ以上の報酬は増えません。帰還して受け取ってください。':'途中で帰還して受け取ることもできます。受取後に次の活動を選べます。','mood-line'),el('p','仲間：'+(s.companions||s.party).map(id=>d.allies.find(a=>a.id===id)?.name||'旅の助っ人').join('・')));if(d.guestLooks?.length){const guests=el('div',undefined,'guest-looks');for(const g of d.guestLooks){const card=el('div');card.append(portrait(g.look),el('span',g.name));guests.append(card);}box.append(guests);}const near=el('div',undefined,'reward-near-action');const forecast=el('p');forecast.id='journeyEstimate';near.append(forecast,el('strong','5分ごとの成果'),b.timer(j.started,j.end,b.now(),'次の成果','reward-step'));box.append(near,b.button('帰還して報酬を受け取る',()=>b.change('journey_claim')));$('journeyMembers').hidden=true;return;}
 $('journeyMembers').hidden=false;const mode=select(Object.entries(labels),journeyMode),party=select([['random','おまかせ編成'],['manual','自分でNPCの仲間を選ぶ']],journeyPartyMode);mode.id='journeyMode';party.id='journeyPartyMode';party.onchange=()=>{journeyPartyMode=party.value;$('journeyMembers').open=party.value==='manual';};box.append(purposeField(mode),field('2　仲間を決める',party),el('p','おまかせ編成では、NPCと同行を許可した視聴者が候補になります。','muted'));
 const extra=el('details');extra.append(el('summary','5分ごとの成果と受け取り方'),el('p','どの目的でも5分で木材1・鉱石1、30分で結晶1。冒険は薬草、街への貢献は木材を5分でさらに1個。お金稼ぎは5分で柚コイン1枚、30分で1 EXP。最大24時間分です。'));
 box.append(extra);
 box.append(scoutList());
 const p=d.services.find(x=>x.name==='explore'&&x.ok)?.data,w=d.services.find(x=>x.name==='work'&&x.ok)?.data,pending=w?.jobPending,blocked=!w||!p||pending||w?.work||p?.missions?.some(m=>m.status==='running');box.append(b.button('仲間と出発する',()=>b.change('journey_start',{mode:mode.value,partyMode:party.value,members:(partyDraft||s.party).filter(id=>!id.startsWith('viewer_'))}),!w||!p?'活動と転職の状態を確認できません。再読み込みしてください。':pending?'転職の反映待ちです。配信側で確定し、同期が完了すると出発できます。':blocked?'以前の活動を精算すると出発できます。':''));if(pending){const order=p?.commands?.find(c=>c.kind==='shop'&&c.status==='pending'&&!/^title[1-6]$/.test(c.p1)),job=SHOP.jobs.find(j=>j.id===order?.p1)?.name||'転職';box.append(el('p','「'+job+'」の反映待ちです。'+(w?.work?'以前の活動を精算してください。':'同期後、自動で出発できる状態に戻ります。'),'mood-line'));if(w?.work){const a=el('a','精算へ →');a.href='#legacyStatus';box.append(a);}}else if(blocked){
  if(!w||!p)box.append(el('p','「最新の状態にする」で出発できるか確認してください。','mood-line'));
  else {const link=el('a','以前の活動を精算する ↑');link.href='#legacyStatus';box.append(link);}
 }
 // The receipt and daily town status are rendered from the same saved snapshot as this panel.
}

const roomFurniture={lamp:['灯り','夜の部屋に灯りを足します'],table:['食卓','食事や休憩の場所になります'],flowers:['花壇','季節の彩りを足します'],books:['本棚','読書の場所になります']};
const roomColors=['苔色','煉瓦色','空色','蜂蜜色','藤色','生成り'];
function renderRoom(d,b){
 const s=d.state,view=$('homeView'),room=$('roomDetails'),inside=s.interior||{wall:5,floor:3,furniture:{}};
 const hour=(new Date(b.now()+32400000)).getUTCHours(),phase=hour<6||hour>=19?'night':hour<10?'morning':'day';
 view.dataset.phase=phase;
 view.style.setProperty('--room-wall',d.dyes[inside.wall]);
 view.style.setProperty('--room-floor',d.dyes[inside.floor]);
 const placed=s.layout.map(p=>p.id),names=placed.map(id=>roomFurniture[id]?.[0]).filter(Boolean);
 const moment=phase==='night'?'室内でひと休みしています':phase==='morning'&&placed.includes('table')?'食卓で朝ごはん':placed.includes('books')?'本棚のそばで読書':placed.includes('table')?'食卓の椅子でひと休み':'部屋でひと休み';
 $('roomMood').textContent=d.weather.season+' / '+({night:'夜',morning:'朝',day:'昼'})[phase]+' / '+moment;
 view.classList.toggle('has-lamp',placed.includes('lamp'));
 const cast=el('div',undefined,'room-cast');cast.dataset.moment=moment;cast.append(d.character?portrait(d.character):sprite(s.appearance.sprite));
 if(s.ticks>=8){const pet=el('span','🐈');pet.title=s.pet.name;cast.append(pet);}

 $('furniture').querySelector('.room-cast')?.remove();
 $('furniture').append(cast);
 const supplies=el('div',undefined,'inventory-grid');
 for(const key of ['wood','ore','crystal']){
  const item=el('div',d.materials[key],'inventory-token');
  item.append(el('strong',materialAmount(s,key).toLocaleString('ja-JP')));
  supplies.append(item);
 }
 room.replaceChildren(el('h3','現在所持している素材'),supplies,el('p','設置済み：'+(names.join('・')||'まだ家具がありません。')),el('p','庭の設備：'+(s.garden.map(id=>d.garden[id]?.name).filter(Boolean).join('・')||'まだ設備がありません。')));
 const goods=el('ul');
 for(const id of placed)if(roomFurniture[id])goods.append(el('li',roomFurniture[id].join(' ／ ')));
 room.append(goods,el('p','オート冒険では5分ごとに木材と鉱石、30分ごとに結晶が集まります。','muted'));
 const log=el('details');log.append(el('summary','最近の暮らしの記録'));for(const memory of (d.events||[]).slice(0,5))log.append(el('p',memory.text));if(!d.events?.length)log.append(el('p','暮らしの記録が届くのを待っています。'));room.append(log);
 const box=$('roomDecor');if(drafts.has('interior')&&box.childElementCount)return;
 const choices=roomColors.map((name,i)=>[i,name]),wall=select(choices,inside.wall),floor=select(choices,inside.floor),dyes={};
 box.replaceChildren(field('壁の色',wall),field('床の色',floor));
 for(const id of s.furniture){dyes[id]=select([[-1,'元の色'],...choices],inside.furniture[id]??-1);box.append(field(roomFurniture[id][0]+'の色',dyes[id]));}
 for(const input of [wall,floor,...Object.values(dyes)])input.onchange=()=>drafts.add('interior');
 box.append(b.button('内装を保存',async()=>{
  const interior={wall:Number(wall.value),floor:Number(floor.value),furniture:Object.fromEntries(Object.entries(dyes).filter(([,input])=>input.value!=='-1').map(([id,input])=>[id,Number(input.value)]))};
  await b.change('interior',{interior});
  drafts.delete('interior');
 }));
}
function materialAmount(s,key){return ['wood','ore','crystal'].includes(key)?s[key]:s.supplies[key]||0;}
function materialTable(d,cost){const table=el('table',undefined,'material-table'),head=el('thead'),hr=el('tr');for(const name of ['素材','所持','必要','あと'])hr.append(el('th',name));head.append(hr);table.append(head);const body=el('tbody');for(const [key,need]of Object.entries(cost)){const own=materialAmount(d.state,key),short=Math.max(0,need-own),row=el('tr');row.append(el('td',d.materials[key]||key),el('td',own.toLocaleString('ja-JP')),el('td',String(need)),el('td',short?short+'不足':'足りています',short?'short':'ready'));body.append(row);}table.append(body);return table;}
function enhanceMaterials(d){if(!d.state)return;const s=d.state,bag=$('materialInventory');bag.replaceChildren(el('h3','現在所持している素材'));const grid=el('div',undefined,'inventory-grid');for(const [key,name]of Object.entries(d.materials)){const item=el('div',name,'inventory-token');item.append(el('strong',materialAmount(s,key).toLocaleString('ja-JP')));grid.append(item);}bag.append(grid,el('p','製作・建築の欄では「あと何個」を確認できます。街みんなの資材・柚コインとは別の持ち物です。','muted'));
 // Update the central departure status independently of the collapsed scenery HUD.
 if(s.journey&&!s.journey.claimed){const note=el('p',(s.journey.mode==='income'?'お金稼ぎ':s.journey.mode==='town'?'街への貢献':'冒険')+' / 蓄積は最大24時間。満杯後は増えません。','muted');$('journeyPanel').append(note);}
}
