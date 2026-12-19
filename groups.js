// Only reviewed public assets. No account/profile lookups or client identifiers.
export async function mountGallery(){
 const target=document.querySelector('#companions');
 if(!target)return;
 const el=(tag,text,css)=>{const item=document.createElement(tag);if(text!==undefined)item.textContent=text;if(css)item.className=css;return item};
 try{
   const req=await fetch('/album/index.json',{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache'});
   if(!req.ok)return;const data=await req.json();
   if(data?.version!==1||!Array.isArray(data.photos))return;
   const valid=s=>typeof s==='string'&&s.length>0&&s.length<=96&&!/[\x00-\x1f@\\/:~<>%]|https?|www\.|\d{6}/iu.test(s);
   const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);
   const list=data.photos.filter(a=>a&&day(a.day)&&day(a.issue)&&valid(a.title)&&Array.isArray(a.games)&&a.games.every(valid)&&Number.isSafeInteger(a.people)&&a.people>=0&&/^[0-9a-f]{24}$/.test(a.file))
     .sort((a,b)=>b.day.localeCompare(a.day));
   if(!list.length)return;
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
   menu(month,'撮影月',list.map(a=>a.day.slice(0,7)));menu(game,'遊んだゲーム',list.flatMap(tags));
   function card(a,nav){
    let item=el('div',undefined,'gp-card'),btn=el('button'),thumb=el('img'),lead=el('strong',a.title);
    const name=a.day.replaceAll('-',' / ')+'　視聴者 '+a.people+'人',src='/album/'+a.file;
    thumb.src=src+'-sm.webp';thumb.width=480;thumb.height=270;thumb.loading='lazy';thumb.alt='';
    btn.append(thumb,lead,el('span',name));btn.setAttribute('aria-label',name+' '+a.title+' の集合写真を拡大');
    btn.onclick=()=>{image.src=link.href=src+'.webp';image.alt=a.title+' の集合写真';info.textContent=name+'　'+tags(a).join(' ・ ');link.download=a.day+'-集合写真.webp';dialog.showModal()};
    item.append(btn);
    if(nav&&Array.from(picked.options).some(o=>o.value===a.issue)){
      let read=el('button','この日の新聞を見る','gp-read');read.onclick=()=>{
       picked.value=a.issue;picked.dispatchEvent(new Event('change'));picked.focus();document.getElementById('issueDate').scrollIntoView({block:'center'})
      };item.append(read)
    }return item
   }
   function search(){
     const m=month.value,t=game.value,show=list.filter(a=>(!m||a.day.startsWith(m))&&(!t||tags(a).includes(t)));
     status.textContent=show.length?'新しい順に '+show.length+'枚　写真を押すと大きく見られるよ':'この条件の写真はまだないよ';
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
   target.append(today,roll);target.hidden=false;
   picked.addEventListener('change',focusDay);new MutationObserver(focusDay).observe(picked,{childList:true});focusDay()
 }catch{target.hidden=true}
}
