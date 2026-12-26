import {drawTown} from './town-pixels.js?v=311';
(() => {
  'use strict';
  const $=id=>document.getElementById(id), fmt=n=>new Intl.NumberFormat('ja-JP').format(n);
  const svgNS='http://www.w3.org/2000/svg';
  let current=null,night=false,busy=false,peopleFocus=false;
  const preview=new URLSearchParams(location.search).get('preview')==='1';
  const samples=[{level:1,inn:0,smith:0,lab:0},{level:20,inn:3,smith:2,lab:1},{level:176,inn:5,smith:5,lab:5}];
  function sample(i){const s=samples[i],sampleExp=60*s.level*(s.level-1)+s.level*48,legacyLevel=Math.floor((1+Math.sqrt(1+4*sampleExp/15))/2),population=3+(legacyLevel-1)*20;return {schema:1,capturedAt:new Date().toISOString(),town:{level:s.level,population,exp:60*s.level*(s.level-1)+s.level*48,progress:s.level*48,required:s.level*120,tier:['小さな集落','学術都市','王都'][i],stage:[1,11,20][i]},resources:{wood:[0,95,1600][i],ore:[0,40,980][i],crystal:[0,4,240][i]},facilities:{inn:s.inn,smith:s.smith,lab:s.lab},residents:[{arrived:population>=40},{arrived:population>=100},{arrived:population>=180}],quest:{name:['木材集め','鉱石集め','魔物調査'][i],progress:[0,2,1][i],goal:[6,4,3][i]},pending:false};}
  const labels=['荒れた集落','復興のはじまり','街道の村','活気ある街','城壁の交易都市','柚の都'];
  function scene(data){
    const stage=data?.town.stage||1,pop=data?.town.population||3;const phase=stage<=2?0:stage<=6?1:stage<=12?2:stage<=24?3:stage<=50?4:5;

    const crowd=Math.min(24,Math.max(3,Math.round(3+Math.sqrt(Math.max(0,pop-3))*.75)));
    drawTown($('townScene'),{phase,count:crowd,night,focus:peopleFocus});
    $('sceneTitle').textContent=(data?.town.tier||'柚の街')+'・'+labels[phase]+'・'+(night?'夜':'昼');
  }
  function render(d) {
    current=d;$('sceneEmpty').hidden=true;scene(d);
    const t=d.town;$('townTier').textContent=t.tier;$('level').textContent='Lv. '+fmt(t.level);$('population').textContent=fmt(t.population)+' 人';
    $('growthLabel').textContent=fmt(t.progress)+' / '+fmt(t.required)+' EXP';$('growthBar').max=t.required;$('growthBar').value=t.progress;
    $('sceneCaption').textContent='発展段階 '+t.stage+' / 100 ・ 風景 '+$('townScene').dataset.visualPhase+' / 6';
    const phase=Number($('townScene').dataset.visualPhase);
    const history=$('townViews');
    history.hidden=phase<=1;
    const renderHistory=()=>{
      const list=$('townPast');list.replaceChildren();
      if(!history.open||history.hidden)return;
      for(let n=0;n<phase;n++){
        const figure=document.createElement('figure'),img=document.createElement('img'),label=document.createElement('figcaption');
        img.width=512;img.height=512;img.loading='lazy';img.decoding='async';img.alt='';
        img.src='assets/hill311/valley'+n+'.webp';label.textContent=(n+1)+'　'+labels[n]+(n+1===phase?'（現在）':'');
        figure.append(img,label);list.append(figure);
      }
    };
    history.ontoggle=renderHistory;renderHistory();
    for(const key of ['inn','smith','lab']){
      const node=$(key+'Level').closest('article'),old=node.querySelector('.venue-art');
      if(d.facilities[key]>0&&!old){
        const image=document.createElement('img');image.className='venue-art';image.width=672;image.height=214;image.alt='';image.loading='lazy';image.decoding='async';
        image.src='assets/hill311/'+key+'.webp';node.querySelector('h3').after(image);
      }else if(!(d.facilities[key]>0))old?.remove();
    }
    for(const key of ['inn','smith','lab']){const lv=d.facilities[key];$(key+'Level').textContent=lv>0?'Lv. '+lv+' / 5':'これから発展';$(key+'Dots').replaceChildren();for(let i=0;i<5;i++){const dot=document.createElement('span');dot.className=i<lv?'on':'';$(key+'Dots').append(dot);}}
    $('innEffect').textContent='冒険中の宿屋の回復率 '+(25+2*d.facilities.inn)+'％';
    $('smithEffect').textContent='冒険で受けるダメージを最大 '+d.facilities.smith+'％軽減';
    $('labEffect').textContent='冒険のレアイベント抽選率 '+(25+2*d.facilities.lab)+'％';
    for(const key of ['wood','ore','crystal'])$(key).textContent=fmt(d.resources[key]);
    $('questName').textContent=d.quest.name;$('questProgress').textContent=d.quest.progress+' / '+d.quest.goal;$('questBar').max=d.quest.goal;$('questBar').value=d.quest.progress;
    const at=[40,100,180];d.residents.forEach((r,i)=>{const el=$('resident'+i);el.classList.toggle('absent',!r.arrived);el.querySelector('.arrival').textContent=r.arrived?'この街で暮らしています':'人口'+at[i]+'人で仲間に';});
    const date=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(d.capturedAt));
    const stale=Date.now()-Date.parse(d.capturedAt)>15*60*1000;
    $('syncStatus').textContent=(preview?'表示サンプル / ':'')+'最終同期 '+date+'（日本時間）'+(stale?' · 保存済みの街を表示中':'')+(d.pending?' · 配信側に反映待ちの記録があります':'');
  }
  function valid(d){return d?.schema===1&&Number.isSafeInteger(d.town?.level)&&d.town.level>=1&&typeof d.town.tier==='string'&&Number.isFinite(Date.parse(d.capturedAt))&&d.facilities&&d.resources&&Array.isArray(d.residents)&&d.residents.length===3&&d.quest;}
  async function load(){
    if(busy||preview)return;busy=true;$('refreshButton').disabled=true;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
    try{const response=await fetch('api/rpg-town',{cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});const body=await response.json();
      if(response.status===503&&!current){$('syncStatus').textContent='街の準備中だよ。最初の便りが届くまでもう少し待ってね';return;}
      if(!response.ok)throw Error('unavailable');if(!body.data){$('syncStatus').textContent='街の様子が届いたら、ここでお知らせするよ';return;}
      if(!valid(body.data))throw Error('invalid');render(body.data);
    }catch{$('syncStatus').textContent=current?'更新を確認できませんでした。最後に取得した街を表示しています。':'街の記録を取得できませんでした。しばらくしてから更新してください。';}
    finally{clearTimeout(timeout);busy=false;$('refreshButton').disabled=false;}
  }
  $('peopleButton').addEventListener('click',()=>{peopleFocus=!peopleFocus;$('peopleButton').setAttribute('aria-pressed',String(peopleFocus));$('peopleButton').textContent=peopleFocus?'通常の大きさに戻す':'住民に注目';scene(current);});
  $('dayButton').addEventListener('click',()=>setNight(false));$('nightButton').addEventListener('click',()=>setNight(true));
  function setNight(value){night=value;$('dayButton').setAttribute('aria-pressed',String(!value));$('nightButton').setAttribute('aria-pressed',String(value));scene(current);}
  $('refreshButton').addEventListener('click',()=>{if(preview)render(current);else load();});
  // The saved stage is needed before loading any map tile.
  if(preview){$('sampleNote').hidden=false;render(sample(1));document.querySelectorAll('[data-sample]').forEach(b=>b.addEventListener('click',()=>render(sample(Number(b.dataset.sample)))));}
  else{load();setInterval(()=>{if(!document.hidden)load();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});}
})();
