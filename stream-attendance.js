(()=>{
'use strict';
const panel=document.getElementById('stream-stamps');
if(!panel)return;
const loginHint=document.getElementById('streamLoginHint');
if(loginHint&&location.hash==='#stream-stamps')loginHint.hidden=false;
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==null)e.textContent=text;if(cls)e.className=cls;return e};
const button=(label,run,cls)=>{const b=el('button',label,cls);b.type='button';b.onclick=run;return b};
const note=t=>el('p',t,'ss-note');
const month=m=>Number(m.slice(0,4))+'年'+Number(m.slice(-2))+'月';
const when=t=>new Date(t+32400000).toISOString().slice(0,16).replace('T',' ')+' JST';
const key=t=>new Date(t+32400000).toISOString().slice(0,7);
const friends='honori tanu kon komechi mofune pukari mogurin kumakomugi gorimaru harimochi yukipon pyokomame kururin upachi dakkomachi nejiro mochu poyonosuke bakumochi kamopuni'.split(' ');
const bag=[11,2,15,8,18,6,0,13,5,19,3,16,7,12,4,9,14,17,10,1];
const artPath=n=>'/assets/stamp-friends/'+friends[n]+'.webp';
const anchor=Date.UTC(2026,0,1);
const mark=(first,d)=>bag[(((first-anchor)/86400000+d-1)%20+20)%20];
const pictures=new Map();
function friend(n){
  if(!pictures.has(n))pictures.set(n,new Promise(resolve=>{
    const img=new Image(),timer=setTimeout(()=>resolve(null),4000);
    img.onload=()=>{clearTimeout(timer);resolve(img)};
    img.onerror=()=>{clearTimeout(timer);resolve(null)};img.src=artPath(n);
  }));
  return pictures.get(n);
}
function theme(m,t){
  const n=Number(m.slice(5)),day=key(t)===m?Number(when(t).slice(8,10)):31;
  if(n===1&&day<=7)return ['#882b2d','#fff1df','#c07816','#fffaf0',1];
  if(n===12&&day<=25)return ['#174b38','#f3f3d1','#b84e38','#fffcf2',10];
  if(n>=3&&n<=5)return ['#803653','#fbe5e9','#ad4b61','#fffbf8',11];
  if(n>=6&&n<=8)return ['#105959','#dcf6e8','#137977','#fffdf4',13];
  if(n>=9&&n<=11)return ['#783b23','#ffead2','#b35b20','#fffaf2',2];
  return ['#17483f','#e3f2ed','#227360','#fffcf3',1];
}
async function paint(m,record){
  // Only generic art already shipped on this site. Never draw a player name, ID, custom photo or link.
  const [year,num]=m.split('-').map(Number),start=Date.UTC(year,num-1,1),offset=new Date(start).getUTCDay();
  const last=new Date(Date.UTC(year,num,0)).getUTCDate(),rows=Math.ceil((last+offset)/7);
  const [dark,tint,accent,paper,hero]=theme(m,record.at);
  const sprites=new Map(await Promise.all([...new Set([hero,...record.dates.map(d=>mark(start,d))])].map(async n=>[n,await friend(n)])));
  const width=924,height=390+rows*125,c=document.createElement('canvas');
  c.width=width;c.height=height;c.className='ss-art';
  const ctx=c.getContext('2d',{alpha:false});
  const ink='#183d36',gold='#ffda87',font='"Hiragino Sans","Yu Gothic",Meiryo,sans-serif';
  function rect(x,y,w,h,r,bg,line,sw=1){
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);
    ctx.fillStyle=bg;ctx.fill();
    if(line){ctx.strokeStyle=line;ctx.lineWidth=sw;ctx.stroke()}
  }
  function text(str,x,y,size,color,center='left',weight=700){
    ctx.font=weight+' '+size+'px '+font;ctx.textBaseline='middle';ctx.textAlign=center;
    ctx.fillStyle=color;ctx.fillText(str,x,y);
  }
  function circle(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
  function draw(n,x,y,h){
    const im=sprites.get(n);if(!im)return false;
    const k=h/Math.max(im.naturalWidth,im.naturalHeight),w=im.naturalWidth*k,hh=im.naturalHeight*k;
    ctx.drawImage(im,x-w/2,y-hh/2,w,hh);return true;
  }
  function star(x,y,r,color){
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,y-r);
    for(const [i,j]of [[.23,-.23],[1,0],[.23,.23],[0,1],[-.23,.23],[-1,0],[-.23,-.23]])ctx.lineTo(x+i*r,y+j*r);
    ctx.fill();
  }
  rect(0,0,width,height,0,paper);
  rect(10,10,width-20,height-20,30,paper,'#d2b473',4);
  rect(29,29,866,195,28,dark);
  circle(132,127,76,paper);
  if(!draw(hero,132,126,134))text('柚',132,131,66,dark,'center');
  star(54,67,13,gold);star(205,178,11,gold);
  text('配信出席スタンプ',238,90,34,gold);
  text(month(m),235,158,56,'#fff');
  rect(657,57,205,139,23,paper);
  text(String(record.dates.length),744,121,75,dark,'center');
  text('日',820,132,30,dark,'center');
  if(record.winner||record.prior){
    const x=705,y=171;ctx.beginPath();ctx.moveTo(x-14,y+8);
    for(const [dx,dy] of [[-17,-12],[-6,-3],[0,-15],[6,-3],[17,-12],[14,8]])ctx.lineTo(x+dx,y+dy);
    ctx.fillStyle='#b6780b';ctx.fill();text(record.winner?'月間1位':'先月1位',782,170,24,'#704813','center');
  }else text('出席日数',760,171,24,dark,'center');
  const left=32,unit=124;
  for(let j=0;j<7;j++){
    text('日月火水木金土'[j],left+58+j*unit,267,33,j===0?'#a43c32':j===6?'#245f8a':dark,'center');
  }
  for(let i=0;i<rows*7;i++){
    const d=i+1-offset,x=left+i%7*unit,y=301+Math.floor(i/7)*125;
    if(d<1||d>last){circle(x+58,y+58,4,'#d3d9ce');continue}
    const stamped=record.dates.includes(d);
    rect(x,y,116,116,15,stamped?tint:'#ffffff',stamped?accent:'#d4dcd1',stamped?3:2);
    const color=i%7===0?'#a43c32':i%7===6?'#245f8a':ink;
    text(String(d),x+9,y+25,37,color);
    if(stamped){
      if(!draw(mark(start,d),x+66,y+71,76)){
        circle(x+66,y+71,32,accent);text('済',x+66,y+72,38,'#fff','center');
      }
      circle(x+95,y+21,14,accent);ctx.lineWidth=3.5;ctx.lineCap='round';ctx.strokeStyle='#fff';
      ctx.beginPath();ctx.moveTo(x+89,y+21);ctx.lineTo(x+94,y+26);ctx.lineTo(x+101,y+16);ctx.stroke();
    }
  }
  text('柚胡椒の秘密基地',43,height-47,27,dark);
  text('更新 '+when(record.at),877,height-47,25,'#39594e','right',600);
  c.setAttribute('role','img');c.setAttribute('aria-label',alt(m,record));return c;
}
const alt=(m,r)=>month(m)+'の配信出席 '+r.dates.length+'日'+(r.winner?'、月間1位':r.prior?'、先月1位':'')+
  (r.dates.length?'。出席日 '+r.dates.join('、')+'日':'。出席はありません')+'。更新 '+when(r.at);

let current=null,sequence=0,triggered=false;
function clear(){
  if(current){
    current.abort?.abort();
    if(current.href)URL.revokeObjectURL(current.href);
    clearTimeout(current.timer);clearTimeout(current.previewExpiry);
  }
  current=null;panel.replaceChildren();panel.hidden=true;
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&current)clear()
});
function mount(csrf,expires){
  if(!csrf||document.hidden)return;
  if(current?.csrf===csrf){current.expiry=expires;return}
  clear();
  const box=el('details'),head=el('summary'),picture=el('img'),titles=el('span'),body=el('div',null,'ss-body');
  const s=current={csrf,expiry:expires,box,tab:'card',month:null,settings:null,href:null};
  const owns=()=>s===current;
  picture.src=artPath(1);picture.width=50;picture.height=50;picture.alt='';
  titles.append(el('strong','配信出席スタンプ'),el('small','カードと出席ランキング'));
  head.append(picture,titles);box.append(head,body);
  const badge=el('p','配信での出席記録です。HP来場スタンプとは別に集計します。','ss-intro');
  const tabs=el('div',null,'ss-tabs'),tabsByName={};
  const info=el('div',null,'ss-info'),stage=el('div',null,'ss-stage');
  const hint=el('p','','ss-message');hint.setAttribute('role','status');hint.setAttribute('aria-live','polite');
  const refresh=button('最新の情報を確認',()=>load(true),'ss-link');
  for(const [k,v]of Object.entries({card:'マイカード',board:'ランキング',settings:'利用設定'})){
    const b=button(v,()=>{if(k===s.tab&&s.settings)return;s.tab=k;if(k==='card'&&s.settings&&!s.settings.months.slice(0,2).includes(s.month))s.month=null;load(k==='settings')});
    b.dataset.view=k;tabsByName[k]=b;tabs.append(b)
  }
  body.append(badge,tabs,info,hint,stage,refresh);panel.append(box);panel.hidden=false;
  function forget(){
    ++sequence;clearTimeout(s.timer);s.abort?.abort();s.abort=null;
    if(s.href)URL.revokeObjectURL(s.href);s.href=null;clearTimeout(s.previewExpiry);
    info.replaceChildren();stage.replaceChildren();hint.textContent='';
    stage.removeAttribute('aria-busy');
  }
  async function request(data){
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);
    s.abort=c;
    try{
      const r=await fetch('/api/stream-attendance',{method:'POST',credentials:'same-origin',cache:'no-store',
       redirect:'error',headers:{'Content-Type':'application/json','X-RPG-CSRF':csrf},
       body:JSON.stringify(data),signal:c.signal});
      if(!r.ok)throw Object.assign(Error('request'),{status:r.status});
      const json=await r.json();if(json.ok!==true)throw Error('response');return json;
    }finally{clearTimeout(timer);if(s.abort===c)s.abort=null}
  }
  const live=id=>owns()&&box.open&&id===sequence;
  function failed(e,id){
    if(!live(id))return;
    forget();s.settings=null;
    hint.textContent=({401:'ログインし直してから確認してください。',403:'本人確認または利用設定が変わりました。最新の情報を確認してください。',
      409:'記録や設定が更新されました。最新の情報を確認してください。',429:'しばらく待ってもう一度確認してください。'})[e.status]||
      '通信できませんでした。保存状況は「最新の情報を確認」で確認してください。';
  }
  function goto(k){s.tab=k;s.month=null;load(true)}
  function message(title,text,extra=false){
    const block=el('div',null,'ss-blank');block.append(el('strong',title),note(text));
    if(extra)block.append(button('利用設定を開く',()=>goto('settings'),'ss-primary'));
    stage.append(block)
  }
  function picker(months){
    const nav=el('div',null,'ss-months');
    if(!months.includes(s.month))s.month=months[0];
    const choose=m=>{if(s.month!==m){s.month=m;load(false)}};
    if(s.tab==='card'){
      for(const [i,m]of months.entries()){
        const b=button((i?'先月':'今月')+'・'+Number(m.slice(5))+'月',()=>choose(m));
        b.setAttribute('aria-pressed',String(s.month===m));b.dataset.month=m;nav.append(b);
      }
    }else{
      const label=el('label','対象月（JST）'),select=el('select');select.id='ss-month';
      for(const [i,m]of months.entries())select.append(new Option(month(m)+(i===0?'（今月）':i===1?'（先月）':''),m));
      select.value=s.month;select.onchange=()=>choose(select.value);label.append(select);nav.append(label)
    }
    info.append(nav);
  }
  function settings(data){
    const form=el('form',null,'ss-form');
    const explain=el('div',null,'ss-current');
    explain.append(el('strong','現在の設定'),note('本人用カード　'+(data.card?month(data.card)+'から':'オフ')),
       note('ランキング掲載　'+(data.rank?month(data.rank)+'から':'オフ')));
    if(data.expires)explain.append(note('同意期限　'+when(data.expires)));
    form.append(explain);
    if(data.active){
      form.append(el('h3','利用したい項目を選択'),
        note('同意は保存から365日間有効です。配信終了後の同期から反映します。開始月は日本時間です。'),
        note('同意を取り消すとHP上の記録を削除します。復旧履歴には最長7日残る場合があります。'));
      const choices={};
      for(const [id,title,copy] of [
        ['card','自分のカードを同期する','今月と先月の出席日・月間1位の印・更新日時をHPに保存します。確認とPNG保存はログインした本人だけです。'],
        ['rank','ランキングに掲載する','月別の合計日数・同点時の順序と更新日時を今月から11か月前まで保存します。上位10人のマイページ表示名・順位・日数を、ログインした方に公開します。出席日は公開しません。']
      ]){
        const row=el('fieldset'),label=el('label',null,'ss-check'),check=el('input'),select=el('select');
        check.type='checkbox';check.checked=!!data[id];check.id='ss-'+id;
        label.append(check,document.createTextNode(title));
        select.setAttribute('aria-label',title+' 開始月');select.id=check.id+'-from';
        select.append(new Option('開始する月を選択',''));
        if(data[id])select.append(new Option('現在の範囲を維持',data[id]));
        for(const [m,l] of [[data.next,'来月から'],[data.months[0],'今月から'],[data.months[1],'先月から']]){
          if(m!==data[id])select.append(new Option(l,m));
        }
        select.value=data[id]||'';select.disabled=!check.checked;
        check.onchange=()=>{select.disabled=!check.checked;if(!check.checked)select.value='';update()};
        select.onchange=()=>update();
        const detail=note('');
        const describe=()=>{detail.textContent=!select.value?'':select.value===data[id]?
          month(data[id])+'からの設定を維持します。':month(select.value)+(select.value===data.next?'から。過去分は同期しません。':'の初日から、同意前の分も同期します。')};
        select.addEventListener('change',describe);check.addEventListener('change',describe);describe();
        row.append(label,note(copy),select,detail);form.append(row);choices[id]={check,select};
      }
      const save=el('button','同意して保存','ss-primary');save.type='submit';
      const status=note(''),update=()=>{
        const a=Object.values(choices);
        save.disabled=!a.some(v=>v.check.checked)||a.some(v=>v.check.checked&&!v.select.value);
        status.textContent=Object.entries(choices).some(([k,v])=>data[k]&&(!v.check.checked||v.select.value!==data[k]))?
          '範囲を変更した項目は保存時にHPの旧記録を削除します。両方をやめる場合は下の「同意を取り消す」を選んでください。':'';
      };
      update();
      form.append(note('公式HPの保存先はCloudflare D1です。配信PCとは照合用の値で連携し、Twitchの数値ID、名前、チャット本文は送りません。非公開・除外設定を優先し、ROMのみの日は数えません。'),
        note('今月・先月を選ぶと、同意前を含めて月初から同期します。期間外の記録は表示せず、次の利用確認か同期で削除します。'),status,save);
      form.onsubmit=e=>{
        e.preventDefault();if(save.disabled)return;
        const selected=id=>choices[id].check.checked?choices[id].select.value:null;
        mutate({action:'consent',proof:data.proof,policy:'attendance-1',card:selected('card'),rank:selected('rank')},
          '利用設定を保存しました。次回の配信終了後に同期します。');
      };
    }else if(data.paused){
      form.append(el('h3','同期は停止中です'),
        note('現在、新しい設定は受け付けていません。配信の出席記録をHPに送ったり、ランキングに掲載したりすることはありません。'),
        note('開始後は本人用のカードとランキング掲載を別々に選べます。どちらも初期設定はオフです。'));
    }else form.append(note('配信側のアカウント照合を待っています。'));
    if(data.card||data.rank){
      const ask=el('div',null,'ss-ask'),remove=button('同意を取り消す',()=>{ask.hidden=false;remove.hidden=true;ask.querySelector('button').focus()},'ss-danger');
      ask.hidden=true;
      ask.append(note('HPの出席カードとランキング記録をすべて削除し、今後の同期を停止します。配信PCの元台帳や保存済みの画像は変わりません。'),
        button('削除して同期を停止',()=>mutate({action:'withdraw',proof:data.proof},'同意を取り消し、HPの出席記録を削除しました。'),'ss-danger'),
        button('やめる',()=>{ask.hidden=true;remove.hidden=false;remove.focus()}));
      form.append(remove,ask);
    }
    stage.append(form);
  }
  async function mutate(payload,success){
    forget();const id=sequence;
    hint.textContent='設定を更新しています…';
    try{await request(payload);if(live(id)){s.month=null;await load(true,success)}}catch(e){failed(e,id)}
  }
  function board(m,data){
    stage.append(el('h3',month(m)+'の出席ランキング'));
    if(!data.rows.length){
      message('記録なし','この月に表示できる公開記録はありません。');
    }else{
      const list=el('ol',null,'ss-list');
      data.rows.forEach(({name,total},i)=>{
        const li=el('li'),label=el('bdi',name);
        li.append(el('span',String(i+1)+'位'),label,el('strong',total+'日'));list.append(li);
      });
      stage.append(list,note('更新 '+when(data.at)));
    }
    stage.append(note('公開に同意した方の上位10人です。同じ日数なら、その月の初参加が早い順です。'));
  }
  async function card(m,data,id){
    const record=data.record;
    if(!record){
      message('未同期','照合できた出席データが届くと表示されます。配信後にご確認ください。');return
    }
    const art=await paint(m,record);if(!live(id))return;
    const caption=el('div',null,'ss-caption'),dates=el('details',null,'ss-dates');
    const summary=el('summary'),title=el('span',month(m)+'・'+record.dates.length+'日出席');
    if(record.winner||record.prior)title.append(el('span',record.winner?'・月間1位':'・先月1位','ss-crown'));
    summary.append(title);dates.append(summary,
      note(record.dates.length?'出席日　'+record.dates.join('、')+'日':'この月の出席は0日です。'));
    caption.append(dates,note('更新 '+when(record.at)));
    const tools=el('div',null,'ss-tools'),preview=el('div',null,'ss-preview');
    const save=button('画像で保存（PNG）',async()=>{
      save.disabled=true;hint.textContent='本人のカードを確認しています…';
      try{
        const value=await request({action:'png',month:m});if(!live(id))return;
        if(!value.record||value.month!==m||JSON.stringify(record)!==JSON.stringify(value.record))return load(true,'同期内容が変わりました。カードを確認し直してください。');
        const blob=await new Promise(resolve=>art.toBlob(resolve,'image/png'));if(!live(id))return;
        if(!blob||blob.type!=='image/png')throw Error('image');
        const img=el('img'),a=el('a','PNGをダウンロード','ss-primary');
        s.href=URL.createObjectURL(blob);img.src=a.href=s.href;
        a.download='yuzu-stamp-'+m+'.png';img.alt=alt(m,record);img.width=art.width;img.height=art.height;
        const close=button('プレビューを閉じる',()=>{
          clearTimeout(s.previewExpiry);URL.revokeObjectURL(s.href);s.href=null;preview.replaceChildren();save.hidden=false;save.disabled=false;art.hidden=false;save.focus();
        },'ss-link');
        preview.append(a,note('iPhoneでは下の画像を長押しして「写真に保存」も選べます。共有端末では保存先にご注意ください。'),img,close);
        art.hidden=true;save.hidden=true;hint.textContent='';a.focus({preventScroll:true});
        s.previewExpiry=setTimeout(()=>{if(live(id)&&s.href){close.click();hint.textContent='保存用プレビューの期限が切れました。必要な場合はもう一度開いてください。'}},60000);
        preview.scrollIntoView({block:'nearest'});
      }catch(e){failed(e,id)}
    },'ss-primary');
    tools.append(save,preview);
    const result=el('div',null,'ss-result');
    result.append(art,caption,tools);stage.append(result);
  }
  function expire(reason){forget();s.settings=null;s.month=null;hint.textContent=reason+'「最新の情報を確認」を押してください。'}
  async function load(again,success=''){
    if(!owns()||!box.open)return;
    forget();const id=sequence;
    for(const [k,b]of Object.entries(tabsByName))b.setAttribute('aria-pressed',String(k===s.tab));
    hint.textContent='確認中…';stage.setAttribute('aria-busy','true');
    try{
      if(again||!s.settings){
        const value=await request({action:'settings'});if(!live(id))return;s.settings=value;s.received=performance.now();
      }
      const data=s.settings;
      if(s.tab==='settings')settings(data);
      else if(data.paused){
        const isCard=s.tab==='card';
        picker(data.months.slice(0,isCard?2:12));
        const title=month(s.month)+'（JST）・'+((data.card||data.rank)?'同期停止中':'未同期');
        message(title,isCard
          ?'出席カードの同期は停止中です。同期が始まると、ご本人だけが出席日を確認してPNG画像を保存できます。'
          :'ランキングの同期は停止中です。掲載に同意した方の上位10人を、ログインした方だけに表示します。',true);
      }
      else if(!data.active)message('アカウント照合待ち','利用設定で登録状況を確認できます。',true);
      else{
        picker(data.months.slice(0,s.tab==='board'?12:2));
        const m=s.month;
        if(s.tab==='card'&&(!data.card||m<data.card)){
          if(!data.card)message('自分の出席をカードに残そう','利用設定から同期を選べます。カードは本人だけが確認でき、ランキングへの掲載は別に選べます。',true);
          else message('同期の対象外',month(data.card)+'から同期する設定です。',true);
        }else{
          const value=await request({action:s.tab,month:m});if(!live(id))return;
          if(value.month!==m)throw Error('month');
          if(key(value.now)!==data.months[0]){s.month=null;return expire('月が替わりました。')}
          if(s.tab==='board')board(m,value);else await card(m,value,id);
        }
      }
      if(live(id)){
        hint.textContent=success;
        stage.removeAttribute('aria-busy');
        // Never poll. Clear stale personal information locally, including at midnight JST.
        const now=data.now+(performance.now()-s.received);
        const next=Date.parse(data.next+'-01T00:00:00+09:00');
        const until=Math.min(next,data.expires||Infinity,s.expiry||Infinity,data.now+600000);
        const reason=until===next?'月が替わりました。':'表示の有効時間を過ぎました。';
        if(until<=now)return expire(reason);
        clearTimeout(s.timer);
        s.timer=setTimeout(()=>{if(live(id))expire(reason)},Math.max(1,until-now));
      }
    }catch(e){failed(e,id)}
  }
  box.ontoggle=()=>{if(box.open)load(true);else{forget();s.settings=null;clearTimeout(s.timer)}};
  const focus=location.hash==='#stream-stamps'&&!triggered;
  if(focus){box.open=true;triggered=true;requestAnimationFrame(()=>{if(owns())panel.scrollIntoView({block:'start'})})}
}
window.streamStamps={mount,clear};
document.dispatchEvent(new Event('stream-stamps-ready'));
})();