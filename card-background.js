(()=>{
'use strict';
const friends=[["honori", "ほのり", "あかり、つけとくね"], ["tanu", "たぬちゃん", "ひと休みするぽん"], ["kon", "こんちゃん", "いいもの見つけたよ"], ["komechi", "こめち", "今日も一粒ぶん、元気！"], ["mofune", "もふね", "毛布、半分どうぞ"], ["pukari", "ぷかり", "波の音、聞いてみる？"], ["mogurin", "もぐりん", "ひょこっ。ただいま！"], ["kumakomugi", "くまこむぎ", "おやつ、一緒に食べよ"], ["gorimaru", "ごりまる", "まかせて。そーっとね"], ["harimochi", "はりもち", "そばにいてもいい？"], ["yukipon", "ゆきぽん", "ぽんっ、来たよ！"], ["pyokomame", "ぴょこまめ", "傘に入ってく？"], ["kururin", "くるりん", "ゆっくり行こ。"], ["upachi", "ウパち", "ぷか〜。聞いてるよ"], ["dakkomachi", "だっこまち", "へへっ、だっこはあとでいいよ。今はおさんぽ！"], ["nejiro", "ねじろ", "巻けば動く。巻くとは言ってない。"], ["mochu", "もちゅ", "もちゅ〜、いっしょにいこ？"], ["poyonosuke", "ぽよのすけ", "こ、こわくないよ！ 一緒に行こ？"], ["bakumochi", "ばくもち", "夢のつづき、一緒に見る？"], ["kamopuni", "かもぷに", "ねえ、あの泡、見に行こ！"]];
const official=new Map([['inherit','配信者の設定に戻す'],['normal','通常柄'],['spring','春の桜'],['summer','夏祭り'],['autumn','秋の紅葉'],['winter','冬の雪'],['newyear','お正月'],['christmas','クリスマス'],...friends.map(([id,name])=>['friend:'+id,name])]);
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const button=(title,fn,cls)=>{const b=make('button',title,cls);b.type='button';b.onclick=fn;return b};
const check=title=>{const l=make('label',undefined,'wall-check'),c=make('input');c.type='checkbox';l.append(c,document.createTextNode(title));return l};
const blurb=t=>make('p',t,'wall-note');

function pixels(plane){
 const bytes=atob(plane)
 if(bytes.length!==32768)throw Error('format')
 const surface=document.createElement('canvas');surface.width=surface.height=128
 const ctx=surface.getContext('2d'),im=ctx.createImageData(128,128)
 for(let j=0,k=0;j<bytes.length;j+=2,k+=4){
  const v=bytes.charCodeAt(j)*256+bytes.charCodeAt(j+1)
  im.data[k]=(v>>11)*255/31;im.data[k+1]=(v>>5&63)*255/63;im.data[k+2]=(v&31)*255/31;im.data[k+3]=255
 }
 ctx.putImageData(im,0,0)
 return surface
}
function watermark(card,img,friend){
 const el=card.querySelector('.wallArt')
 el.replaceChildren()
 if(!img){delete card.dataset.art;return}
 card.dataset.art=friend?'friend':'image'
 const c=document.createElement('canvas');c.width=c.height=384
 const ctx=c.getContext('2d')
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
 const r=Math.min(384/img.width,384/img.height)
 ctx.drawImage(img,(384-img.width*r)/2,(384-img.height*r)/2,img.width*r,img.height*r)
 el.append(c)
}

function preview(parent,choice,plane){
 const target=make('div',undefined,'wall-demo');parent.replaceChildren(target)
 const shadow=target.attachShadow({mode:'open'})
 const style=make('link');style.rel='stylesheet';style.href='/card-preview.css?v=312'
 target.style.visibility="hidden";shadow.append(style)
 const wrap=make('div')
 wrap.innerHTML='<div id="card" class="bg-default"><div class="wallArt"></div><div id="flourish"></div><div id="badge"></div><h2 id="username">見本・そら</h2><div id="stampCountBox">今月のスタンプ <span class="countNum">9</span>個</div><div id="title">常連見習い</div><div id="monthLabel">12月</div><div id="grid"></div></div>'
 shadow.append(wrap)
 const card=shadow.getElementById('card'),grid=shadow.getElementById('grid')
 for(let i=1;i<=31;i++)grid.append(make('div',i,'day'+([1,3,4,6,8,12,14,18,20].includes(i)?' stamped':'')))
 
const palettes={
 spring:['#ac4569','#fce2eb','#8a3656','#e5809f'],
 summer:['#166578','#dcf6f6','#105268','#e75839'],
 autumn:['#a54b1c','#ffe6c9','#853913','#e46923'],
 winter:['#487aa7','#dfedfc','#2d527d','#5895c5'],
 newyear:['#ad3035','#fff2cc','#91262b','#cd3441'],
 christmas:['#226753','#dcefe3','#175443','#267355']
};
function motif(theme){
 const arms=(n,str)=>Array.from({length:n},(_,i)=>'<g transform="rotate('+360*i/n+' 50 50)">'+str+'</g>').join('');
 const blossom=(theme==='newyear'||theme==='spring');
 let art='';
 if(blossom){
   art=arms(5,theme==='newyear'?'<circle cx="50" cy="27" r="18" fill="currentColor"/>':
   '<path d="M50 53 Q19 28 43 8 L50 15 57 8 Q81 28 50 53" fill="currentColor"/>')
   +arms(10,'<path d="M50 50V33" stroke="#fff6dd" stroke-width="1.7"/><circle fill="#fffcdd" cx="50" cy="33" r="2.2"/>')
   +'<circle cx="50" cy="50" r="8" fill="#ffda66"/>';
 }else if(theme==='winter'){
   art=arms(6,'<path d="M50 49V7 M38 14L50 25 62 14 M41 30L50 38 59 30" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>');
 }else if(theme==='summer'){
   art='<path d="M49 0v17M49 77v16" stroke="#164667" stroke-width="3"/><rect x="16" y="16" width="66" height="60" rx="24" fill="currentColor"/><path d="M19 30H79M16 40H82M16 52H82M18 63H80" stroke="#f5ba74" stroke-width="2"/><path d="M31 16h36M31 76h36" stroke="#283956" stroke-width="7"/><ellipse cx="49" cy="46" rx="13" ry="27" fill="#fff1ab"/><path d="M43 84h12l4 14H39" fill="#cf9625"/>';
 }else if(theme==='autumn'){
   art='<path d="M50 77L15 81 24 69 2 53 28 54 12 16 40 37 50 2 60 37 88 16 72 54 98 53 76 69 85 81Z" fill="currentColor"/><path d="M50 98V21 M22 33L50 68 78 33 M20 60L50 69 80 60" stroke="#a8361f" stroke-width="3" fill="none"/>';
 }else{
   art=arms(3,'<path d="M50 54 Q46 38 29 40 Q40 31 28 21 Q46 22 50 3 Q54 22 72 21 Q60 31 71 40 Q54 38 50 54" fill="currentColor"/><path d="M50 48V15" stroke="#b2d9ba" stroke-width="2"/>')
   +arms(3,'<circle cx="50" cy="40" r="10" fill="#bf3533" stroke="#fff4dd" stroke-width="1.5"/>');
 }
 return '<svg aria-hidden="true" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><g opacity=".88"><g transform="translate(3 31) scale(.72)">'+art+'</g><g transform="translate(76 5) scale(.33)">'+art+'</g></g><path fill="#dfac4e" d="M92 66Q93 80 105 81Q92 83 92 96Q90 83 78 81Q90 80 92 66 M15 5Q16 15 24 16Q15 18 15 26Q14 17 6 16Q14 15 15 5"/><circle cx="63" cy="23" r="3.5" fill="#dea84a"/></svg>';
}
function dress(key){
 const panel=shadow.getElementById('flourish');
 const p=palettes[key];
 if(!Array.isArray(p)){delete card.dataset.pattern;panel.textContent='';return}
 if(card.dataset.pattern===key)return;
 card.dataset.pattern=key;
 ['--rim','--wash','--ink','--accent'].forEach((k,i)=>card.style.setProperty(k,p[i]));
 panel.innerHTML=motif(key).repeat(3);
}

 if(plane)watermark(card,pixels(plane),false)
 else if(choice.startsWith('friend:')&&official.has(choice)){
   const img=new Image();img.onload=()=>{if(target.isConnected)watermark(card,img,true)}
   img.onerror=()=>{if(target.isConnected)target.replaceWith(blurb('画像を読み込めません。もう一度お試しください。'))}
   img.src='/assets/stamp-friends/'+choice.slice(7)+'.webp'
 }else dress(choice)
 // Scale the fixed OBS canvas without resizing text or applying the site's theme.
 const fit=()=>{const r=Math.min(1,target.clientWidth/520);card.style.transform='scale('+r+')';target.style.height=Math.ceil(card.offsetHeight*r)+'px'}
 style.onload=()=>{fit();target.style.visibility="visible"}
 fit()
 const observer=new ResizeObserver(()=>{if(!target.isConnected){observer.disconnect();return}requestAnimationFrame(()=>{if(target.isConnected)fit()})})
 observer.observe(target);observer.observe(card)
}
function dimension(b,type){
 const v=new DataView(b.buffer),at=(n,s)=>[...s].every((c,i)=>b[n+i]===c.charCodeAt(0))
 if(type==='image/png'&&at(0,'\x89PNG\r\n\x1a\n')&&v.getUint32(8)===13&&at(12,'IHDR')){
  let n=8,have=false
  while(n+12<=b.length){
   const end=n+v.getUint32(n)+12
   if(end>b.length||['acTL','fcTL','fdAT'].some(t=>at(n+4,t)))break
   if(at(n+4,'IDAT'))have=true
   if(at(n+4,'IEND')&&have&&end===b.length&&end===n+12)return [v.getUint32(16),v.getUint32(20)]
   n=end
  }
 }
 if(type==='image/jpeg'&&v.getUint16(0)===0xffd8&&v.getUint16(b.length-2)===0xffd9){
  let size=null,p=2
  while(p+4<b.length&&b[p]===255){
   const m=b[p+1],len=v.getUint16(p+2)
   if(m===0xda){if(size)return size;break}
   if(len<2||p+len+2>b.length||(m===226&&at(p+4,'MPF')))break
   if([192,193,194].includes(m)){if(size||len<8)break;size=[v.getUint16(p+7),v.getUint16(p+5)]}
   p+=2+len
  }
 }
 throw Error('format')
}
async function normalize(file){
 if(!file||file.size<32||file.size>2*1024*1024)throw Error('size')
 const [w,h]=dimension(new Uint8Array(await file.arrayBuffer()),file.type)
 if(Math.min(w,h)<64||Math.max(w,h)>2048)throw Error('size')
 const img=await createImageBitmap(file)
 try{
  if(Math.min(img.width,img.height)<64||Math.max(img.width,img.height)>2048)throw Error('size')
  const c=make('canvas');c.width=c.height=128
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle='#fff';ctx.fillRect(0,0,128,128)
  const side=Math.min(img.width,img.height)
  ctx.imageSmoothingQuality='high';ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,128,128)
  const rgba=ctx.getImageData(0,0,128,128).data
  let raw=''
  for(let i=0;i<rgba.length;i+=4){
   const v=(rgba[i]>>3)<<11|(rgba[i+1]>>2)<<5|rgba[i+2]>>3
   raw+=String.fromCharCode(v>>8,v&255)
  }
  return btoa(raw)
 }finally{img.close()}
}
function render(root,auth,owner,people,notice){
 root.replaceChildren()
 const admin=!!people,box=make('details',undefined,'wall312'),summary=make('summary',admin?'配信出席の背景を審査':'配信出席スタンプカードの背景')
 const content=make('div',undefined,'wall-inner'),status=make('p','', 'wall-message'),inner=make('div',undefined,'wall-body')
 status.setAttribute('role','status');status.setAttribute('aria-live','polite')
 content.append(status,inner);box.append(summary,content);root.append(box)
 let running=false,gen=0
 const top=admin&&notice
 let lastList=null,loadedAt=0,headline,number,hint
 const live=i=>box.isConnected&&(top||box.open)&&i===gen
 const fresh=()=>lastList&&Date.now()-loadedAt>=0&&Date.now()-loadedAt<45000
 function countState(count){
  if(!top||!box.isConnected)return
  const ok=Number.isInteger(count),failed=count===null
  headline.dataset.state=failed?'error':!ok?'loading':count?'waiting':'empty'
  number.textContent=ok?'承認待ち '+count+'件':failed?'件数を確認できません':'承認待ちを確認中…'
  hint.textContent=failed?'再確認する':'申請一覧へ'
 }
 if(top){
  number=make('strong');hint=make('span')
  headline=button('',()=>{
   if(!box.isConnected)return
   if(!box.open)box.open=true
   else if(!fresh())load()
   summary.focus({preventScroll:true});box.scrollIntoView({block:'start'})
  })
  box.id='cardReviewList'
  headline.setAttribute('aria-controls',box.id)
  headline.append(make('span','配信出席カード背景'),number,hint)
  top.replaceChildren(headline)
 }
 async function api(d){
  const controller=new AbortController(),stop=setTimeout(()=>controller.abort(),12000)
  try{
   const r=await fetch('/api/card-background',{method:'POST',redirect:'error',cache:'no-store',signal:controller.signal,
    credentials:admin?'omit':'same-origin',headers:{'Content-Type':'application/json',...auth()},body:JSON.stringify(d)})
   if(!r.ok)throw Error('request'+r.status)
   const obj=await r.json();if(!obj.ok)throw Error('unknown');return obj
  }finally{clearTimeout(stop)}
 }
 async function run(fn){
  if(running||!box.isConnected||(!top&&!box.open))return
  const i=++gen;running=true;status.textContent='確認しています…';inner.inert=true
  try{const result=await fn(i);if(live(i))status.textContent=result||''}
  catch(e){
   if(live(i)){
    if(top){lastList=null;countState(null)}
    const msg={request400:'入力内容を確認してください。',request403:'ログインし直してからご確認ください。',request409:'変更が重なりました。最新の状態でやり直してください。',request429:'操作が続いています。画像の申請は1日4回までです。'}
    status.textContent=msg[e.message]||'結果を確認できません。再送する前に、現在の状態をご確認ください。'
    inner.replaceChildren(button('最新の状態を確認',load))
   }
  }finally{if(i===gen){running=false;inner.inert=false;if(top&&live(i)&&box.open&&lastList&&!inner.childElementCount)manager(lastList)}}
 }
 function load(){return run(refresh)}
 async function refresh(i){
  if(top){lastList=null;countState()}
  const d=await api(admin?{action:'list'}:{action:'read',id:owner})
  if(!live(i))return
  inner.replaceChildren()
  if(top){
   if(!Array.isArray(d.items)||!d.items.every(v=>v&&[0,1,true,false].includes(v.pending)))throw Error('invalid list')
   const pending=d.items.filter(v=>v.pending).length
   lastList={...d,pending};loadedAt=Date.now()
   countState(pending)
   if(box.open)manager(lastList)
  }else if(admin)manager(d);else personal(d,i)
 }
 function commit(d,msg){
  return run(async i=>{
   if(top){lastList=null;countState()}
   await api(d);if(!live(i))return
   await refresh(i);return msg
  })
 }
 const when=t=>new Date(t).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo'})
 function picture(view){
  const wrap=make('section',undefined,'wall-block')
  if(view.approved){
   wrap.append(make('h4','承認済みの画像 · '+when(view.approved.expires)+'まで'))
   const p=make('div');wrap.append(p);preview(p,'normal',view.approved.plane)
  }
  if(view.pending){
   wrap.append(make('h4','申請中の画像 · '+when(view.pending.sent)),pixels(view.pending.plane))
   const p=make('div');wrap.append(p);preview(p,'normal',view.pending.plane)
  }
  return wrap
 }
 function manager(d){
  const toggle=button(d.enabled?'個別背景をすべてOFF':'個別背景をON',()=>{
   if(confirm(d.enabled?'全員を配信者の柄に戻します。登録内容は保存したままです。':'承認済みの有効な画像と公式柄を再び配信に使いますか？'))commit({action:'toggle',enabled:!d.enabled,gate:d.gate},'全体設定を保存しました。')
  })
  inner.append(make('h3','個別背景 '+(d.enabled?'ON':'OFF')+'　申請中 '+(d.pending??d.items.filter(x=>x.pending).length)+'件'),blurb('自作画像は原寸とカードの両方を確認してください。権利・個人情報・配信に不向きな内容が気になる場合は承認しないでください。'),toggle,button('一覧を更新',load))
  const detail=make('div');inner.append(detail)
  for(const v of d.items){
   const who=people().find(p=>p.id===v.id)?.name||'無効なアカウント'
   inner.append(button(who+' ／ '+(v.pending?'申請中':v.approved?'承認済み':official.get(v.fallback)||'確認')+'　確認',()=>run(async i=>{
    const view=await api({action:'review',id:v.id});if(!live(i)||!box.open)return
    const base={id:v.id,gate:view.gate,revision:view.revision}
    detail.replaceChildren(make('h3',who+' ／ 版 '+view.revision),blurb('公式柄　'+official.get(view.fallback)))
    if(!view.active)detail.append(blurb('無効または認証が変更されたため配信対象外です。'))
    detail.append(picture(view))
    if(view.pending){
     const key={...base,image:view.pending.image}
     if(view.enabled&&view.active)detail.append(button('この画像を承認',()=>{if(![...detail.querySelectorAll('.wall-demo')].every(x=>x.clientHeight>50&&x.style.visibility==='visible')){status.textContent='見本の表示が完了してからご確認ください。';return}if(confirm('表示中の申請画像を180日間、配信カードに使えるようにしますか？'))commit({...key,action:'approve'},'この版を承認しました。')}))
     detail.append(button('申請を拒否',()=>{if(confirm('この申請だけを取り下げますか？'))commit({...key,action:'reject'},'申請を拒否しました。')}))
    }
    detail.append(button('この人の背景を削除',()=>{if(confirm('申請中・承認済みの画像と公式柄の指定を削除しますか？'))commit({...base,action:'remove'},'個別設定を削除しました。')}))
    detail.scrollIntoView({block:'nearest'})
   })))
  }
 }
 function personal(d,i){
  const base={id:owner,gate:d.gate,revision:d.revision}
  const state=d.approved?'承認済みの自作画像':official.get(d.fallback)
  const title=!d.enabled?'個別背景は現在休止中':'保存中　'+(d.fallback==='inherit'&&!d.approved?'配信者の設定':state)
  inner.append(make('h3',title),blurb('配信であなたの出席カードが映るときの背景です。HPの来場スタンプには影響しません。保存と配信への反映は別です。通信中は通常約1分で更新します。'))
  const msg={rejected:'申請は承認されませんでした。',expired:'画像の有効期限が切れました。',removed:'管理者が個別の背景を削除しました。'}
  if(msg[d.outcome])inner.append(blurb(msg[d.outcome]))
  if(d.approved||d.pending){
   inner.append(picture(d))
   if(d.pending)inner.append(button('申請だけ取り消す',()=>commit({...base,action:'cancel',image:d.pending.image},'申請を取り消しました。')))
  }
  if(d.approved||d.pending||d.fallback!=='inherit')inner.append(button('撤回して配信者の設定に戻す',()=>{if(confirm('自分の画像と申請、柄の指定をすべて消しますか？'))commit({...base,action:'withdraw'},'指定を解除しました。')}))
  if(!d.enabled)return
  const select=make('select'),label=make('label','公式柄や仲間から選ぶ'),demo=make('div'),group=make('section',undefined,'wall-block')
  for(const [id,name] of official)select.add(new Option(name,id))
  select.value=d.fallback
  label.append(select)
  const draw=()=>preview(demo,select.value)
  group.append(label,demo,blurb('架空の見本です。「配信者の設定」は通常柄の例です。'),button('選んだ柄を保存',()=>{
   if((d.approved||d.pending)&&!confirm('保存すると承認済みの画像と申請を解除します。よろしいですか？'))return
   commit({...base,action:'choose',fallback:select.value},'柄を保存しました。')
  },'wall-main'))
  inner.append(group);select.onchange=draw;draw()
  const upload=make('details'),file=make('input'),demo2=make('div'),note=make('p'),send=button('管理者に確認を申請',submit,'wall-main')
  const own=check('自作または配信利用の権利を持つ画像です。無断転載・個人情報・不適切な内容を含みません。')
  const agree=check('管理者が確認し、承認後にこの画像を配信やそのアーカイブに表示することを許可します。')
  file.type='file';file.accept='image/png,image/jpeg';file.setAttribute('aria-label','自作の背景画像')
  let plane=null,turn=0
  function ready(){send.disabled=!plane||!own.firstChild.checked||!agree.firstChild.checked}
  file.onchange=async()=>{
   const n=++turn,selected=file.files?.[0]
   plane=null;own.firstChild.checked=agree.firstChild.checked=false;ready();demo2.replaceChildren();note.textContent=''
   if(!selected)return
   try{
    const result=await normalize(selected)
    if(n!==turn||!live(i))return
    plane=result;preview(demo2,'normal',plane);note.textContent='この端末だけの見本です。まだ申請していません。';ready()
   }catch{if(n===turn)note.textContent='画像を読み込めません。形式・サイズを確認してください。'}
  }
  function submit(){
   if(send.disabled||!plane)return
   if(d.pending&&!confirm('現在の申請を差し替えますか？'))return
   commit({...base,action:'submit',plane,rights:true,broadcast:true},'申請を受け付けました。承認まで配信には使いません。')
  }
  own.onchange=agree.onchange=ready;ready()
  upload.append(make('summary','自作画像を申請する'),blurb('静止PNG・JPEG、2MB以内、縦横64〜2048px。中央を正方形に切り取り、白地に128pxで保存します。1日4回まで。'),file,note,demo2,own,agree,
    blurb('申請中は今の柄を維持します。承認から180日間有効です。撤回後も過去の配信映像には残る場合があります。'),send)
  inner.append(upload)
 }
 box.ontoggle=()=>{
  if(top){
   if(!box.isConnected)return
   if(!box.open){inner.replaceChildren();status.textContent='';return}
   if(running)return
   if(fresh()){inner.replaceChildren();manager(lastList)}
   else load()
  }else if(box.open)load()
  else{gen++;running=false;inner.inert=false;inner.replaceChildren();status.textContent=''}
 }
 if(top)load()
}
window.card312={render};
})();

