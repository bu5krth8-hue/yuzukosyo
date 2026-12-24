(()=>{
 'use strict';
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const ending=/(さん|くん|ちゃん|君|様|サン|クン|チャン)$/;
 function mount(host,id,send,admin=false){
  host.replaceChildren();
  if(!/^[a-f0-9]{64}$/.test(id||''))return;
  const wrap=el('details');wrap.className='mikan-call';
  const toggle=el('summary',admin?'蜜柑ちゃんの呼び名を編集':'蜜柑ちゃんに呼ばれたい名前');
  const status=el('p');status.setAttribute('role','status');
  const form=el('form');form.hidden=true;
  const field=(label,n)=>{const box=el('label',label);box.append(n);return box};
  const name=el('input');name.type='text';name.maxLength=16;name.autocomplete='off';name.placeholder='例　こはる';
  const honor=el('select');
  for(const suffix of ['さん','くん','ちゃん',''])honor.add(new Option(suffix||'なし',suffix));
  const apply=el('button','呼び名を保存'),clear=el('button','登録を解除'),retry=el('button','読み直す');
  clear.type=retry.type='button';apply.type='submit';retry.hidden=true;
  const forced=el('input');forced.type='checkbox';
  const preview=el('p'),current=el('p');preview.setAttribute('aria-live','polite');
  const fields=el('div');fields.className='call-fields';fields.append(field('呼び名',name),field('敬称',honor));
  form.append(current,fields);
  if(admin)form.append(field('本人の希望より優先する（必要な場合のみ）',forced));
  const note=el('p','配信で蜜柑ちゃんが初挨拶や、許可された会話の返答で読み上げます。個人情報は入れないでください。16文字以内。空欄で解除できます。');
  const timing=el('p','ここで確認できるのはサイトへの保存までです。配信中は通常約1〜10分で同期し、次の対象の返答から使います。初挨拶は各配信で一度だけです。');
  form.append(preview,apply,clear,timing);wrap.append(toggle,note,form,status,retry);host.append(wrap);
  let rev=null,busy=false,previous='さん';
  function show(){
   const text=name.value.normalize('NFKC');
   if(ending.test(text)){if(!honor.disabled)previous=honor.value;honor.value='';honor.disabled=true}
   else if(honor.disabled){honor.disabled=false;honor.value=previous}
   if(!text)forced.checked=false;
   forced.disabled=!text;
   preview.textContent=text?'入力中の見本　'+text+honor.value+'、いらっしゃい！':'入力中　指定なし';
  }
  async function load(save=false){
   if(busy||!wrap.isConnected)return;
   if(save&&admin&&forced.checked&&!confirm('本人の希望より管理室の呼び名を優先しますか？'))return;
   busy=true;retry.hidden=true;status.textContent=save?'保存中…':'確認中…';
   const data=save?{action:'save',id,revision:rev,name:name.value,suffix:honor.value,...(admin?{force:forced.checked}:{})}:{action:'read',id};
   form.inert=true;apply.disabled=clear.disabled=true;
   try{
    const d=await send(data);
    if(!wrap.isConnected)return;
    rev=d.revision;name.value=d.name;forced.checked=admin&&d.forced;honor.disabled=false;honor.value=previous=d.suffix;
    current.textContent=admin?'保存済み　'+(d.name?d.name+d.suffix:'未設定')+(d.forced?'（管理室を優先）':d.hasOwn?'（本人の希望を優先）':'（本人の指定なし）'):
      '保存済み　'+(d.name?d.name+d.suffix:'未設定')+' ／ 次の同期で使う名前　'+(d.current||'通常の表示名')+(d.forced?'（管理室を優先）':'');
    show();form.hidden=false;status.textContent=save?'保存しました。':'';
   }catch(e){
    if(!wrap.isConnected)return;
    if(e.status===403){form.hidden=true;name.value='';current.textContent=preview.textContent='';rev=null;}
    status.textContent=e.status===400?'呼び名を確認してください。記号、空白、不適切な言葉は使えません。':e.status===409?'更新が重なりました。少し待って読み直してください。':e.status===403?'ログイン状態を確認して開き直してください。':'保存状態を確認できません。読み直してください。';
    retry.hidden=false;
   }finally{busy=false;form.inert=false;apply.disabled=clear.disabled=false}
  }
  wrap.ontoggle=()=>{if(wrap.open&&rev===null)load()};
  name.oninput=honor.onchange=show;retry.onclick=()=>load();
  form.onsubmit=e=>{e.preventDefault();load(true)};
  clear.onclick=()=>{if(!busy&&confirm('この欄の登録を解除しますか？')){name.value='';show();load(true)}};
 }
 window.mikanCall={mount,async request(data,headers){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);
  try{
   const res=await fetch('/api/mikan-call',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:c.signal,headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
   const v=await res.json();if(!res.ok||!v.ok)throw Object.assign(Error('call'),{status:res.status});return v;
  }finally{clearTimeout(timer)}
 }};
})();
