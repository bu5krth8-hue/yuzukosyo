(() => {
 'use strict';const $=id=>document.getElementById(id),fmt=n=>new Intl.NumberFormat('ja-JP').format(n),V=YuzuRpgView;
 let catalogue=null,data=null,busy=false,catalogueBusy=false,recordsFailed=false,regionFilter=null;const pages={player:0,rank:0,monster:0,world:0};
 function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
 function empty(target,text){$(target).replaceChildren(el('p',text,'notice'));}
 function pager(key,target,list,size,draw){const max=Math.max(1,Math.ceil(list.length/size));pages[key]=Math.min(pages[key],max-1);const node=$(target);node.replaceChildren();if(max>1){const prev=el('button','← 前へ'),next=el('button','次へ →');prev.disabled=pages[key]===0;next.disabled=pages[key]+1===max;prev.onclick=()=>{pages[key]--;draw();};next.onclick=()=>{pages[key]++;draw();};node.append(prev,el('span',(pages[key]+1)+' / '+max),next);}return list.slice(pages[key]*size,(pages[key]+1)*size);}
 function modal(title,sub,metrics,extra){const b=$('detailBody');b.replaceChildren(el('h2',title),el('p',sub,'muted'));const dl=el('dl');for(const [name,value]of metrics){const box=el('div');box.append(el('dt',name),el('dd',String(value)));dl.append(box);}b.append(dl);if(extra)b.append(extra);$('detail').showModal();}
 let publicLooks={},renderPortrait=null,lookChecked=false;
 async function refreshLooks(){
   if(lookChecked)return;
   lookChecked=true;
   try{
     const [module,r]=await Promise.all([import('./rpg-portrait.js?v=295'),fetch('api/rpg-character?showcase=1',{cache:'no-store'})]);
     if(!r.ok)throw Error();
     publicLooks=(await r.json()).looks;
     renderPortrait=module.portrait;
     players();
   }catch{lookChecked=false;}
 }
 function playerDetail(p){modal(p.name,'Lv.'+p.level+' '+p.rank+' / '+p.job+' / 称号：'+(p.title||'なし'),[['累計EXP',fmt(p.exp)],['🪙柚コイン',fmt(p.coin)],['ボス戦の攻撃力',p.attack],['ボス討伐',fmt(p.bossKills)],['ボス総ダメージ',fmt(p.bossDamage)],['MVP',fmt(p.mvp)],['ラストヒット',fmt(p.lastHit)],['対人戦',p.wins+'勝 '+p.losses+'敗 '+p.draws+'分'],['冒険参加',fmt(p.adventures)],['冒険踏破',fmt(p.returns)],['冒険の共闘撃破',fmt(p.adventureKills)],['救助成功',fmt(p.rescues)]],el('p','冒険能力：'+p.jobStats,'muted'));}
 function players(){if(!data){empty('playerList','最初の同期を待っています。');$('playerResult').textContent='';return;}const q=$('playerSearch').value.trim().toLocaleLowerCase('ja');const list=V.ranking(data.players,'exp').map(r=>r.player).filter(p=>p.name.toLocaleLowerCase('ja').includes(q));$('playerResult').textContent=fmt(list.length)+'人';$('playerList').replaceChildren();for(const p of pager('player','playerPager',list,24,players)){const c=el('button',undefined,'card');c.append(el('small','Lv.'+p.level+' / '+p.job),el('strong',p.name),el('span',p.title||'称号なし','tag'),el('p',fmt(p.exp)+' EXP / 🪙 '+fmt(p.coin)));if(renderPortrait&&publicLooks[p.id])c.prepend(renderPortrait(publicLooks[p.id]));c.onclick=()=>playerDetail(p);$('playerList').append(c);}if(!list.length)empty('playerList','該当する冒険者はいません。');}
 function ranking(){if(!data){empty('rankList',recordsFailed?'ランキングを取得できません。「更新する」で再試行できます。':'最初の同期を待っています。');return;}const key=$('rankMetric').value;const list=V.ranking(data.players,key);$('rankList').replaceChildren();for(const {player:p,rank}of pager('rank','rankPager',list,30,ranking)){const row=el('li'),button=el('button',p.name);button.onclick=()=>playerDetail(p);row.append(el('b',rank+'位'),button,el('strong',fmt(p[key])));$('rankList').append(row);}if(!list.length)empty('rankList','まだ登録者がいません。');}
 function monsters(){if(!catalogue){empty('monsterList','図鑑を読み込めません。更新をお試しください。');return;}const boss=$('monsterType').value==='boss',q=$('monsterSearch').value.trim().toLowerCase(),record=$('monsterRecord').value;let seenTotal=0;const source=boss?catalogue.bosses:catalogue.monsters;
  const list=source.map((m,i)=>({m,i,kills:data?(boss?data.bossKills[i]:data.world.kills[i]):null,seen:data?(boss?data.bossKills[i]>0:data.world.seen[i]):null})).filter(r=>{if(r.seen)seenTotal++;return (boss||regionFilter===null||V.belongs(r.m,regionFilter,catalogue.regions))&&(()=>{const shown=V.visibleMonster(r.m,r.seen);return [shown.name,shown.kind||'',shown.trait||''].join(' ').toLowerCase().includes(q);})()&&(record==='all'||(record==='seen'&&r.seen===true)||(record==='unseen'&&r.seen===false));});
  $('monsterSummary').textContent=(data?(boss?'討伐済み':'発見済み')+seenTotal+' / '+source.length+'種':'討伐・発見の記録は未同期')+' ｜ 表示対象'+list.length+'種'+(regionFilter!==null&&!boss?' ｜ '+catalogue.regions[regionFilter].name:'');$('clearRegion').hidden=regionFilter===null||boss;$('monsterList').replaceChildren();
  for(const {m,i,kills,seen}of pager('monster','monsterPager',list,30,monsters)){const shown=V.visibleMonster(m,seen),c=el('article',undefined,'card');c.append(el('small',(boss?'BOSS ':'ADVENTURE ')+(i+1)),el('strong',shown.name),el('span',seen===null?'記録未同期':seen?(boss?'討伐済み':'発見済み'):(boss?'未討伐':'未発見'),'tag'),el('p',seen===true?(boss?'基礎HP '+fmt(m.hp):m.kind+' / '+m.trait+' / '+m.category):'能力・種族・特性：？？？？'),el('p',kills===null?'撃破数：未同期':'撃破数：'+fmt(kills)));if(!boss)c.append(el('small',seen===true?(m.region>=0?catalogue.regions[m.region].name:m.district>=0?catalogue.districts[m.district]+'各地':'世界各地'):'生息地：？？？？'));$('monsterList').append(c);}if(!list.length)empty('monsterList','該当するモンスターはいません。');
 }
 function regionDetail(r){const explored=!!data&&(data.world.exploration[r.id]>0||data.world.cleared[r.id]),extra=el('div'),button=el('button','この地域のモンスターを図鑑で見る');extra.append(el('p','地方の解放条件：'+catalogue.requirements[r.district]+'。'+(r.id%10>0?'地域条件：'+catalogue.regions[r.id-1].name+'を踏破。':''),'muted'),el('p','レアイベント：'+(explored?r.events.join(' / '):'？？？？'),'muted'),el('p','遠征ボス：'+V.visibleMonster(catalogue.monsters[720+r.id],data?.world.seen[720+r.id]).name,'muted'),button);button.onclick=()=>{regionFilter=r.id;$('monsterType').value='adventure';$('monsterSearch').value='';$('monsterRecord').value='all';pages.monster=0;$('detail').close();location.hash='bestiary';monsters();};modal(r.name,catalogue.districts[r.district]+' / '+V.regionStatus(data?.world,r.id),[['地域番号',r.id+1],['探索率',data?data.world.exploration[r.id]+'％':'未同期'],...(explored?[['帰還時の追加木材',r.wood],['帰還時の追加鉱石',r.ore],['帰還時の追加結晶',r.crystal]]:[['帰還時の追加資材','？？？？']])],extra);}
 function world(){if(!catalogue){empty('worldList','世界地図を読み込めません。');return;}const d=$('district').value,q=$('regionSearch').value.trim();const list=catalogue.regions.filter(r=>(d==='all'||r.district===Number(d))&&(!q||r.name.includes(q)||String(r.id+1)===q));$('worldSummary').textContent=data?'解放 '+data.world.open.filter(Boolean).length+' / 120地域 ｜ 踏破 '+data.world.cleared.filter(Boolean).length+' / 120地域':'探索・解放状況は最初の同期を待っています。';$('worldList').replaceChildren();
  for(const r of pager('world','worldPager',list,24,world)){const status=V.regionStatus(data?.world,r.id),c=el('button',undefined,'region'+(data&&!data.world.open[r.id]&&!data.world.cleared[r.id]?' locked':''));c.style.setProperty('--hue',String([125,35,265,10,195,45,215,155,240,300,200,280][r.district]));const bar=el('progress');bar.max=100;bar.value=data?data.world.exploration[r.id]:0;bar.setAttribute('aria-label',r.name+'の探索率');c.append(el('small',String(r.id+1).padStart(3,'0')+' / '+catalogue.districts[r.district]),el('strong',r.name),el('span',status),bar);c.onclick=()=>regionDetail(r);$('worldList').append(c);}if(!list.length)empty('worldList','該当する地域はいません。');
 }
 function tabs(){const allowed=['players','ranking','bestiary','world','feedback'],hash=location.hash.slice(1),id=allowed.includes(hash)?hash:'players';for(const name of allowed)$(name).hidden=name!==id;if(id==='world'||id==='bestiary')loadCatalogue();for(const a of document.querySelectorAll('.tabs a')){if(a.hash==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}}
 async function loadCatalogue(){
  if(catalogue||catalogueBusy)return;
  catalogueBusy=true;
  try{
   const r=await fetch('/rpg-catalogue.json?v=240',{signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw Error('catalogue');
   const next=await r.json();
   if(!Array.isArray(next.districts)||!Array.isArray(next.regions)||!Array.isArray(next.monsters)||!Array.isArray(next.bosses))throw Error('catalogue');
   for(const [i,name] of next.districts.entries()){const o=el('option',name);o.value=String(i);$('district').append(o);}
   catalogue=next;
  }catch{ /* Retry from the tab or refresh. */ }
  finally{catalogueBusy=false;monsters();world();}
 }
 async function load(){if(busy)return;busy=true;$('refresh').disabled=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);try{
   const r=await fetch('/api/rpg-info',{cache:'no-store',signal:controller.signal});const d=await r.json();if(!r.ok||!d.configured)throw Error();if(d.data!==null&&!Array.isArray(d.data?.players))throw Error('schema');recordsFailed=false;data=d.data;$('playerCount').textContent=data?fmt(data.players.length):'—';$('syncStatus').textContent=data?'最終同期：'+new Date(data.capturedAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+'（日本時間）':'最初の同期を待っています。図鑑と地域の情報は先に閲覧できます。';
  }catch{recordsFailed=true;$('syncStatus').textContent='最新の記録を取得できません。取得済みの情報があれば、そのまま表示しています。';}finally{clearTimeout(timer);busy=false;$('refresh').disabled=false;players();ranking();monsters();world();}}

 for(const [id,key,fn]of [['playerSearch','player',players],['rankMetric','rank',ranking],['monsterType','monster',monsters],['monsterSearch','monster',monsters],['monsterRecord','monster',monsters],['district','world',world],['regionSearch','world',world]])$(id).addEventListener(id.includes('Search')?'input':'change',()=>{pages[key]=0;fn();});
 $('clearRegion').onclick=()=>{regionFilter=null;pages.monster=0;monsters();};$('refresh').onclick=()=>{lookChecked=false;load();if(!$('bestiary').hidden||!$('world').hidden)loadCatalogue();refreshLooks();};window.addEventListener('hashchange',tabs);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});setInterval(()=>{if(!document.hidden)load();},60000);tabs();load();refreshLooks();
})();
