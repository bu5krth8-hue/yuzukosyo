// Only reviewed public assets. No account/profile lookups or client identifiers.
export async function mountGallery(){
 const target=document.querySelector('#companions');
 if(!target)return;
 const el=(tag,text,css)=>{const item=document.createElement(tag);if(text!==undefined)item.textContent=text;if(css)item.className=css;return item};
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),8000);
 try{
   const fetchList=async url=>{
     const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:abort.signal});
     if(!r.ok)throw Error('album');
     const data=await r.json();
     if(data?.version!==1||!Array.isArray(data.photos))throw Error('invalid');
     return data.photos;
   };
   const [original,live]=await Promise.allSettled([fetchList('/album/index.json'),fetchList('/api/group-photo')]);
   const data={photos:[...(original.value||[]).map(p=>({...p,online:false})),...(live.value||[]).map(p=>({...p,online:true}))]};
   if(!data.photos.length&&(!original.value||!live.value))throw Error('album unavailable');
   if(data.photos.length===0){
     const message=el('p','まだ公開された集合写真はないよ');
     message.setAttribute('role','status');
     target.replaceChildren(el('h2','集合写真アルバム'),message);
     target.dataset.state='empty';target.hidden=false;
     return;
   }
   const valid=s=>typeof s==='string'&&s.length>0&&s.length<=96&&!/[\x00-\x1f@\\/:~<>%]|https?|www\.|\d{6}/iu.test(s);
   const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);
   const list=data.photos.filter(a=>a&&day(a.day)&&day(a.issue)&&valid(a.title)&&Array.isArray(a.games)&&a.games.every(valid)&&Number.isSafeInteger(a.people)&&a.people>=0&&typeof a.file==='string'&&/^[0-9a-f]{24}$/.test(a.file))
     .sort((a,b)=>b.day.localeCompare(a.day));
   if(!list.length||new Set(list.map(a=>a.file)).size!==list.length)throw new Error('Invalid photos');
   const dayCounts=new Map(),position=new Map();
   for(const a of list){
     const n=(dayCounts.get(a.day)||0)+1;
     dayCounts.set(a.day,n);position.set(a,n);
   }
   let picked=document.querySelector('#day'),month=el('select'),game=el('select'),today=el('div'),roll=el('details'),tools=el('div',undefined,'gp-tools'),grid=el('div',undefined,'gp-grid'),status=el('p');
   const dialog=el('dialog',undefined,'gp-dialog'),close=el('button','閉じる'),image=el('img'),info=el('p'),link=el('a','写真を保存');
   dialog.append(close,image,info,link);close.onclick=()=>dialog.close();
   dialog.onclose=()=>image.removeAttribute('src');
   dialog.setAttribute('aria-label','集合写真を拡大');document.body.append(dialog);
   function menu(control,name,items){
    const label=el('label',name),opt=new Option('すべて','');control.append(opt);
    for(const t of new Set(items))control.append(new Option(t,t));
    label.append(control);tools.append(label)
   }
   const tags=a=>a.games.length?a.games:[a.title];
   menu(month,'撮影月・日',list.map(a=>a.day.slice(0,7)));
   const dates=el('optgroup');dates.label='撮影日';
   for(const d of new Set(list.map(a=>a.day)))dates.append(new Option(d.replaceAll('-',' / '),d));
   month.append(dates);
   menu(game,'遊んだゲーム',list.flatMap(tags));
   function card(a,nav){
    let item=el('div',undefined,'gp-card'),btn=el('button'),thumb=el('img'),lead=el('strong',a.title);
    const num=dayCounts.get(a.day)>1?position.get(a):0;
    const date=a.day.replaceAll('-',' / ')+(num?'（'+num+'枚目）':''),people='視聴者 '+a.people+'人';
    const name=date+'　'+people,src=a.online?'/api/group-photo?file='+a.file:'/album/'+a.file;
    const caption=el('span',date,'gp-caption');caption.append(el('span',people));
    thumb.src=a.online?src+'&small=1':src+'-sm.webp';thumb.width=480;thumb.height=270;thumb.loading='lazy';thumb.alt='';
    thumb.onerror=()=>{btn.disabled=true;lead.textContent='写真を表示できません'};
    btn.append(thumb,lead,caption);btn.setAttribute('aria-label',name+' '+a.title+' の集合写真を拡大');
    btn.onclick=()=>{image.src=link.href=a.online?src:src+'.webp';image.alt=a.title+' の集合写真';info.replaceChildren(caption.cloneNode(true),el('span',tags(a).join(' ・ ')));link.download=a.day+'-集合写真'+(num?'-'+num:'')+'.webp';dialog.showModal()};
    item.append(btn);
    if(nav&&Array.from(picked.options).some(o=>o.value===a.issue)){
      let read=el('button','この日の新聞を見る','gp-read');read.onclick=()=>{
       picked.value=a.issue;picked.dispatchEvent(new Event('change'));picked.focus();document.getElementById('issueDate').scrollIntoView({block:'center'})
      };item.append(read)
    }return item
   }
   function search(){
     const m=month.value,t=game.value,show=list.filter(a=>(!m||a.day.startsWith(m))&&(!t||tags(a).includes(t)));
     if(show.length)status.replaceChildren('新しい順に '+show.length+'枚',el('span','写真を押すと大きく見られるよ'));
     else status.textContent='この条件の写真はまだないよ';
     grid.replaceChildren(...show.map(a=>card(a,true)))
   }
   function focusDay(){
     let current=picked.value||Array.from(picked.options).find(o=>o.value)?.value;
     const photos=current?list.filter(a=>a.issue===current):[];
     today.replaceChildren();if(photos.length){let row=el('div',undefined,'gp-grid');row.append(...photos.map(a=>card(a,false)));today.append(el('h2','本日の集合写真'),row)}
     if(roll.open)search()
   }
   month.onchange=game.onchange=search;roll.append(el('summary','集合写真アルバム'),tools,status,grid);
   status.setAttribute('role','status');roll.ontoggle=()=>{if(roll.open)search()};
   target.replaceChildren(today,roll);target.dataset.state='ready';target.hidden=false;
   picked.addEventListener('change',focusDay);new MutationObserver(focusDay).observe(picked,{childList:true});focusDay()
 }finally{clearTimeout(timer)}
}
