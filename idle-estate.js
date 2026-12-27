// Rendering only: all ownership and construction still come from the saved server state.
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
// Ground contacts. Space around the doorway remains clear even when every lot is occupied.
const slots={flower:[13,88],pond:[75,93],orchard:[17,55],fence:[31,96],bench:[28,79],well:[91,63],shed:[84,46],petHouse:[79,67],streetLamp:[9,69],kitchen:[90,87],path:[45,88],tree:[9,42],fountain:[60,98],ornament:[21,67]};
const houses=['木の小屋','煙突のある家','離れのある家','二階建ての家','金の屋根飾りの邸宅'];
const ids=Object.keys(slots);
const colors=['none','hue-rotate(-7deg) saturate(.78)','hue-rotate(165deg) saturate(.75)','hue-rotate(15deg) saturate(.8)','hue-rotate(245deg) saturate(.6)','saturate(.15) brightness(1.2)'];
export function estateTile(id){const i=ids.indexOf(id),tile=el('i',undefined,'estate-tile');tile.setAttribute('aria-hidden','true');if(i>=0){tile.style.backgroundPosition=(i%4)*100/3+'% '+Math.floor(i/4)*100/3+'%';tile.dataset.item=id;}return tile;}
const panels=[{"door":"polygon(40.4297% 61.5234%,41.4062% 60.3516%,43.9453% 59.5703%,47.8516% 59.5703%,50% 60.3516%,50.7812% 61.5234%,50.7812% 77.1484%,40.4297% 77.1484%)","roof":["polygon(21.4844% 54.2969%,37.6953% 36.1328%,66.4062% 29.2969%,83.3984% 52.3438%,57.8125% 61.1328%,41.6016% 42.1875%,23.0469% 59.375%)"]},{"door":"polygon(32.4219% 61.9141%,33.3984% 60.7422%,35.9375% 59.9609%,40.0391% 59.9609%,42.1875% 60.7422%,42.9688% 61.9141%,42.9688% 77.1484%,32.4219% 77.1484%)","roof":["polygon(7.8125% 48.2422%,34.9609% 21.4844%,67.5781% 19.1406%,91.7969% 46.875%,60.5469% 56.8359%,37.3047% 33.2031%,9.76562% 53.9062%)","polygon(13.8672% 55.4688%,21.2891% 49.4141%,49.2188% 49.4141%,41.9922% 59.9609%,12.6953% 57.6172%)"]},{"door":"polygon(30.0781% 62.5%,31.0547% 61.3281%,33.5938% 60.5469%,37.5% 60.5469%,39.6484% 61.3281%,40.4297% 62.5%,40.4297% 77.1484%,30.0781% 77.1484%)","roof":["polygon(7.61719% 39.6484%,31.4453% 15.2344%,64.2578% 6.83594%,83.2031% 33.3984%,51.5625% 44.7266%,31.6406% 25.3906%,9.375% 44.3359%)","polygon(5.85938% 56.25%,16.9922% 46.0938%,51.3672% 47.2656%,43.9453% 59.9609%,7.61719% 58.5938%)","polygon(50.9766% 56.25%,60.7422% 40.0391%,87.3047% 38.6719%,95.8984% 52.7344%,91.6016% 56.4453%,85.9375% 46.0938%,78.7109% 60.3516%,52.5391% 59.1797%)"]},{"door":"polygon(33.9844% 67.5781%,34.9609% 66.4062%,37.5% 65.625%,41.2109% 65.625%,43.3594% 66.4062%,44.1406% 67.5781%,44.1406% 82.8125%,33.9844% 82.8125%)","roof":["polygon(11.7188% 32.4219%,33.2031% 9.76562%,72.8516% 5.66406%,91.7969% 28.3203%,64.4531% 39.2578%,37.3047% 20.7031%,15.625% 37.6953%)","polygon(4.6875% 60.7422%,18.5547% 50.3906%,18.75% 52.9297%,58.2031% 53.3203%,52.7344% 63.4766%,7.61719% 62.6953%)","polygon(59.7656% 52.3438%,83.7891% 44.7266%,93.9453% 53.125%,66.7969% 65.2344%)"]},{"door":"polygon(31.8359% 67.9688%,32.8125% 66.7969%,35.3516% 66.0156%,39.2578% 66.0156%,41.4062% 66.7969%,42.1875% 67.9688%,42.1875% 82.6172%,31.8359% 82.6172%)","roof":["polygon(7.42188% 30.2734%,34.7656% 4.49219%,66.4062% 8.39844%,90.4297% 31.8359%,60.1562% 36.1328%,37.8906% 15.625%,10.3516% 37.1094%)","polygon(20.7031% 36.1328%,26.5625% 29.4922%,54.2969% 29.8828%,49.6094% 38.0859%)","polygon(57.8125% 47.0703%,71.2891% 32.8125%,88.0859% 35.1562%,98.8281% 47.2656%,89.2578% 51.9531%,76.7578% 39.8438%,58.9844% 52.5391%)","polygon(56.8359% 65.8203%,65.8203% 57.8125%,92.1875% 57.8125%,99.6094% 64.6484%,87.1094% 67.7734%,57.0312% 67.1875%)","polygon(0.585938% 58.3984%,10.7422% 51.9531%,27.1484% 51.9531%,36.7188% 47.2656%,54.4922% 51.7578%,62.3047% 59.9609%,49.4141% 61.5234%,36.9141% 52.7344%,23.8281% 62.3047%,2.14844% 61.7188%)"]}];
function house(s){
 const wrap=el('div',undefined,'estate-house'),stage=Math.max(0,Math.min(4,s.home-1));
 wrap.dataset.stage=String(s.home);wrap.dataset.style=s.exterior.style;
 function layer(part,mask){
  const tile=el('i',undefined,'estate-house-tile '+part);
  tile.style.backgroundPosition=stage%3*50+'% '+Math.floor(stage/3)*100+'%';
  if(part!=='base')tile.style.filter=colors[s.exterior[part]];
  if(mask)tile.style.clipPath=mask;
  wrap.append(tile);
 }
 layer('base');layer('wall');
 for(const mask of panels[stage].roof)layer('roof',mask);
 layer('door',panels[stage].door);
 wrap.title='住まい 段階'+s.home+' / 5';return wrap;
}
function art(d,preview){const s={...d.state,garden:[...d.state.garden]},box=el('div',undefined,'estate-art');if(preview==='home')s.home=Math.min(5,s.home+1);else if(preview&&!s.garden.includes(preview))s.garden.push(preview);
 box.dataset.season=d.weather.season;box.dataset.night=d.weather.night?'yes':'no';box.setAttribute('role','img');box.setAttribute('aria-label',(preview?'完成後のプレビュー。':'保存済み。')+'住まい段階'+s.home+'、庭：'+(s.garden.map(id=>d.garden[id]?.name).join('、')||'未開拓'));
 box.append(house(s));for(const id of s.garden){if(!slots[id])continue;const sprite=estateTile(id),[x,y]=slots[id];sprite.classList.add('estate-object');sprite.style.left=x+'%';sprite.style.top=y+'%';sprite.style.zIndex=String(20+Math.floor(y));sprite.title=d.garden[id]?.name||id;box.append(sprite);}return box;}

const fmtTime = t=>new Intl.DateTimeFormat('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tokyo'}).format(t);
const named=(tag,id,text)=>Object.assign(el(tag,text),{id});
function progress(n){
 const list=el('ol',undefined,'house-track');
 list.setAttribute('aria-label','住まいの成長　全5段階のうち'+n+'段階目');
 for(let i=1;i<=5;i++){
  const step=el('li','Lv.'+i,i<=n?'reached':'');
  if(i===n)step.setAttribute('aria-current','step');
  list.append(step);
 }
 return list;
}
export function clearEstate(){
 $('homeDesk').hidden=true;
 for(const id of ['estateView','planView','workProgress','estatePreviewSelect'])$(id).replaceChildren();
 $('estatePreviewSelect').onchange=null;
 const past=$('pastHouses');
 past.ontoggle=null;past.open=false;past.querySelector('div').replaceChildren();
 $('homeRelations').open=false;
}
function comparison(s){
 const past=$('pastHouses'),strip=past.querySelector('div');
 past.hidden=s.home<=1;
 if(past.hidden)past.open=false;
 const render=()=>{
  strip.replaceChildren();
  if(!past.open||past.hidden)return;
  for(let n=1;n<=s.home;n++){
   const fig=el('figure'),scene=el('div',undefined,'estate-art');
   scene.append(house({...s,home:n}));fig.append(scene,el('figcaption','Lv.'+n+'　'+houses[n-1]));strip.append(fig);
  }
 };
 past.ontoggle=render;render();
}
function overview(d){
 const s=d.state,view=$('estateView'),max=s.home===5;
 const label=el('div',undefined,'house-name');
 label.append(el('strong',houses[s.home-1]),el('span','Lv.'+s.home+(max?'　最大':'')));
 const meta=el('div',undefined,'house-meta');
 meta.append(el('span',d.houseStyles[s.exterior.style]+'・'+d.weather.season),el('span','庭 '+s.garden.length+' / '+Object.keys(d.garden).length+'設備'));
 const scene=art(d);
 scene.classList.add('current-yard');
 view.replaceChildren(label,scene,progress(s.home),meta);
 comparison(s);
}
function work(d,b){
 const c=d.state.construction,box=$('workProgress');
 box.replaceChildren();box.hidden=!c;
 if(!c)return;
 const name=c.kind==='home'?'Lv.'+c.to+' '+houses[c.to-1]:d.garden[c.item].name;
 const ready=b.now()>=c.readyAt;
 const status=named('strong','workStatus',ready?'完成を確認できます':'工事中');
 const refresh=b.button('完成を反映する',()=>b.change('settle'));
 refresh.id='constructionRefresh';refresh.hidden=!ready;
 box.append(status,el('strong',name),el('p','完成予定　'+fmtTime(c.readyAt)+'（日本時間）'),
  b.timer(c.startedAt,c.readyAt,b.now(),'工事','construction'),refresh);
}
function plan(d,b,table){
 const s=d.state,c=s.construction,max=s.home===5,select=$('estatePreviewSelect');
 const last=select.value,building=c&&(c.kind==='home'?'home':c.item);
 const remaining=Object.keys(d.garden).filter(k=>!s.garden.includes(k));
 const first=building||(!max?'home':remaining[0]);
 const option=(list,id,text)=>{
  const opt=el('option',text+(id===building?'（工事中）':''));opt.value=id;list.append(opt);
 };
 select.replaceChildren();
 if(!max)option(select,'home','増築　Lv.'+(s.home+1)+' '+houses[s.home]);
 for(const [title,items] of [['庭づくり',remaining],['庭・建築済み',s.garden]]){
  if(!items.length)continue;
  const group=el('optgroup');group.label=title;
  for(const id of items)option(group,id,d.garden[id].name+(s.garden.includes(id)?'（建築済み）':''));
  select.append(group);
 }
 const wasBuilt=last!=='home'&&s.garden.includes(last);
 if(first)select.value=building||([...select.options].some(o=>o.value===last)&&!wasBuilt?last:first);
 $('planTitle').textContent=max?(remaining.length?'家は最大レベル・庭づくり':'家も庭も完成しました'):'増築・庭づくり';
 $('estatePreview').querySelector('label').textContent=first?'工事を選ぶ':'庭の設備を確認';
 function show(){
  const id=select.value,home=id==='home',built=!home&&s.garden.includes(id),active=id===building;
  if(!home&&!Object.hasOwn(d.garden,id)||home&&max)return;
  const spec=home?{wood:s.home*8,ore:s.home*3,hours:s.home}:d.garden[id];
  const enough=s.wood>=spec.wood&&s.ore>=spec.ore;
  const root=$('planView'),info=el('div',undefined,'plan-copy');
  const status=built?'建築済み':active?'素材は支払い済み':c?'別の工事が進行中':enough?'工事できます':'素材が足りません';
  const title=home?'Lv.'+(s.home+1)+' '+houses[s.home]:spec.name;
  const top=el('div',undefined,'plan-top');
  const fig=named('figure','estatePreviewArt');
  if(!built){
   const image=art(d,id);
   image.setAttribute('aria-label',title+'の完成イメージ');
   fig.append(image,el('figcaption','完成イメージ'));
  }else fig.append(estateTile(id),el('figcaption','現在の庭'));
  info.append(el('strong',title),el('span',status,'plan-state'+(!enough&&!built&&!active&&!c?' shortfall':'')));
  if(!built)info.append(el('span','工事時間　'+spec.hours+'時間'));
  top.append(fig,info);root.replaceChildren(top);
  if(built){
   root.append(el('p','この設備は今の庭にあります。'));
   return;
  }
  if(active){
   root.append(el('p','使用した素材　木材 '+spec.wood+'　鉱石 '+spec.ore+'。完成を反映すると上の自宅が変わります。'));
   return;
  }
  const list=table(d,{wood:spec.wood,ore:spec.ore});
  list.setAttribute('aria-label',title+'の工事に必要な素材');
  list.querySelector('th:last-child').textContent='不足';
  root.append(list);
  if(!enough){
   const link=el('a','オート冒険で集める','collect-go');link.href='#departure';
   root.append(link,el('p','どの目的でも木材・鉱石が集まります。移動だけでは出発しません。','plan-help'));
  }else if(!c){
   const btn=b.button(home?'増築を始める':spec.name+'を建てる',()=>home?b.change('build',{item:'home'}):b.change('construction',{kind:'garden',item:id}));
   btn.id='startConstruction';if(b.isLocked())btn.disabled=true;
   root.append(btn,el('p','開始時に上の素材を使います。街の資材や柚コインは使いません。','plan-help'));
  }
  if(c)root.append(el('p','今の工事が終わってから始められます。','plan-help'));
 }
 select.onchange=show;show();
}
export function renderEstate(d,b,table){
 overview(d);work(d,b);plan(d,b,table);
}
