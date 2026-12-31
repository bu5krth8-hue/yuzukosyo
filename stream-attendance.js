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


const viewDate=iso=>iso.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/,'$1年$2月$3日');
const period=m=>m.length===4?m+'年':month(m);
const typeFor=m=>m.length===4?'year':'board';
const kind={key:'attendance',title:'出席',unit:'日'};
const categories={attendance:kind,comments:{key:'comments',title:'コメント数',unit:'件'},points:{key:'points',title:'チャネポ使用回数',unit:'回'}};
function coveredLabel(m,data){
  const scope=data.scope==='custom-confirmed'?'・カスタム確定分（一部記録）':data.scope==='human'?'・通常コメントの確認分のみ':'';
  if(m.length!==4)return period(m)+'・JST'+scope;
  const nums=data.covered.map(v=>Number(v.slice(-2))),chunks=[];
  for(const d of nums){
    const last=chunks.at(-1);
    if(last&&last[1]+1===d)last[1]=d;else chunks.push([d,d]);
  }
  const range=chunks.map(([a,b])=>a===b?a:a+'〜'+b).join('・');
  return '集計対象  '+m+'年 '+range+'月'+(nums.length<12?'（一部）':'')+'・JST'+scope;
}
// The displayed canvas is also the exported PNG. The only assets are local stamp friends.
async function paintBoard(m,data,metric=kind){
  const annual=m.length===4,n=Number(m.slice(-2));
  const seasonal=annual?['年のお祝い','#401e36','#7e3040','#ffde85',1,10]
    :n===1?['新春','#762b33','#ac523b','#ffe794',1,14]
    :n===12?['冬の森','#113f3e','#217063','#ffe292',10,1]
    :n<=2?['雪あかり','#1c3e64','#466691','#c6edff',10,12]
    :n<=5?['春の花','#672b4c','#ab5475','#ffd3dc',11,7]
    :n<=8?['夏の空','#123858','#146677','#adf5ed',13,5]
    :['秋の実り','#553126','#874524','#ffdc93',2,6];
  const [season,dark,mid,light,a,b]=seasonal;
  const heroes=await Promise.all([friend(a),friend(b)]);
  const c=el('canvas',null,'ss-art ss-board'),x=c.getContext('2d',{alpha:false});
  const font='"Hiragino Sans","Yu Gothic",Meiryo,sans-serif';
  const style=(px,w=800)=>{x.font=w+' '+px+'px '+font};
  const measure=(s,px)=>{style(px);return x.measureText(s).width};
  function wrap(name){
    let px=50;
    while(px>40&&measure(name,px)>553)px-=2;
    const lines=[''];
    const letters=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('ja',{granularity:'grapheme'}).segment(name)].map(v=>v.segment):Array.from(name);
    for(const l of letters){
      if(lines.at(-1)&&measure(lines.at(-1)+l,px)>553)lines.push('');
      lines[lines.length-1]+=l;
    }
    return {px,lines,h:Math.max(118,34+lines.length*(px+9))};
  }
  const labels=data.rows.map(r=>wrap(r.name)),sum=labels.reduce((v,r)=>v+r.h+10,0);
  const width=1080,height=492+sum;
  if(height>7800)throw Error('height');
  c.width=width;c.height=height;
  function box(l,t,w,h,r,fill,stroke='',sw=2){
    x.beginPath();if(x.roundRect)x.roundRect(l,t,w,h,r);else x.rect(l,t,w,h);
    x.fillStyle=fill;x.fill();if(stroke){x.lineWidth=sw;x.strokeStyle=stroke;x.stroke()}
  }
  function ink(s,l,t,px,color,align='center',max=990,weight=800){
    style(px,weight);x.textAlign=align;x.textBaseline='middle';x.fillStyle=color;x.fillText(s,l,t,max);
  }
  function circle(l,t,r,col){x.beginPath();x.arc(l,t,r,0,2*Math.PI);x.fillStyle=col;x.fill()}
  function sparkle(l,t,r,col){
    x.beginPath();
    for(let i=0;i<8;i++){const u=i%2?.31*r:r;x.lineTo(l+Math.sin(i*Math.PI/4)*u,t-Math.cos(i*Math.PI/4)*u)}
    x.closePath();x.fillStyle=col;x.fill();
  }
  function medal(l,t,index){
    const main=['#ffcf55','#c3d6eb','#efa572'][index],edge=['#985910','#435b7b','#824020'][index];
    x.fillStyle=['#bd3a37','#457ba6','#b45132'][index];
    x.beginPath();x.moveTo(l-31,t-39);x.lineTo(l-10,t-39);x.lineTo(l,t-20);x.lineTo(l+10,t-39);x.lineTo(l+31,t-39);x.lineTo(l+9,t+6);x.lineTo(l-9,t+6);x.fill();
    circle(l,t+12,34,edge);circle(l,t+10,31,main);circle(l,t+10,25,'#fff6da');
    ink(String(index+1),l,t+11,39,edge);sparkle(l+26,t-13,9,'#fffde9');
  }
  const bg=x.createLinearGradient(0,0,0,height);bg.addColorStop(0,mid);bg.addColorStop(.24,dark);bg.addColorStop(1,'#16253c');
  box(0,0,width,height,0,bg);box(15,15,1050,height-30,37,'rgba(0,0,0,0)',light,3);
  const ticks=annual?18:10;
  for(let i=0;i<ticks;i++){
    const l=48+(i*183)%955,t=42+(i*47)%205;
    if(l>196&&l<878)continue;
    sparkle(l,t,7+i%3*3,light);
  }
  for(const [j,img]of heroes.entries()){
    const center=j?942:138;
    circle(center,152,90,light);circle(center,152,83,'#fffaf0');
    if(img){
      const scale=145/Math.max(img.naturalWidth,img.naturalHeight);
      const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
      x.drawImage(img,center-w/2,152-h/2,w,h);
    }else ink('柚',center,154,75,dark);
    sparkle(center+(j?-69:69),90,16,'#fff5b8');
  }
  box(327,42,426,55,28,'#182538',light);
  ink(annual?'年間  •  柚胡椒の秘密基地':season+'  •  柚胡椒の秘密基地',540,71,29,light,'center',389);
  ink(period(m),540,148,60,light,'center',590);
  ink(metric.title+'ランキング',540,221,61,'#fffef5','center',595);
  ink(coveredLabel(m,data),540,292,32,'#fff8df','center',954,700);
  let y=335;
  for(const [i,row]of data.rows.entries()){
    const {px,h,lines}=labels[i],cy=y+h/2;
    const edge=['#ffd25f','#b3c9e1','#f6b889'][i]||'#41526b';
    const fill=['#fff3cc','#eaf2fd','#ffead9'][i]||'#273a52';
    box(39,y,1002,h,23,fill,edge,i<3?4:2);
    if(i<3)medal(100,cy,i);
    else ink(String(i+1),100,cy+2,50,'#fff9e8');
    ink('位',158,cy+3,29,i<3?'#624522':'#e6eefa');
    for(const [k,line]of lines.entries())ink(line,201,cy+(k-(lines.length-1)/2)*(px+9)+2,px,i<3?'#172d42':'#fffef9','left',553);
    box(782,cy-38,231,76,38,['#935006','#375b81','#8d4026'][i]||'#ac3037');
    ink(row.total+metric.unit,897,cy+3,48,'#fff9d9','center',196);
    y+=h+10;
  }
  ink('HP掲載に同意した方の上位10人  •  配信の順位とは異なる場合があります',540,y+38,27,'#fff8e0','center',980,700);
  ink('更新  '+when(data.at),540,y+92,30,light,'center',880,700);
  c.setAttribute('role','img');
  c.setAttribute('aria-label',period(m)+'の'+metric.title+'ランキング。'+coveredLabel(m,data)+'。'+data.rows.map((v,i)=>(i+1)+'位 '+v.name+' '+v.total+metric.unit).join('、'));
  return c;
}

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
  const s=current={metric:'attendance',csrf,expiry:expires,box,tab:'card',month:null,settings:null,href:null};
  const owns=()=>s===current;
  picture.src=artPath(1);picture.width=50;picture.height=50;picture.alt='';
  titles.append(el('strong','配信出席スタンプ'),el('small','マイカード・出席・コメント・チャネポの順位'));
  head.append(picture,titles);box.append(head,body);
  const badge=el('p','配信での記録です。HP来場スタンプとは別に集計します。','ss-intro');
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
    ++sequence;s.countExpiry=null;clearTimeout(s.timer);s.abort?.abort();s.abort=null;
    if(s.href)URL.revokeObjectURL(s.href);s.href=null;clearTimeout(s.previewExpiry);
    info.replaceChildren();stage.replaceChildren();hint.textContent='';
    stage.removeAttribute('aria-busy');
  }
  async function request(data){
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);
    s.abort=c;
    try{
      const counts=data.metric||s.tab==='board'&&s.metric!=='attendance'&&['board','year','year-png','board-png'].includes(data.action);
      if(counts&&!data.metric)data={...data,metric:s.metric};
      const r=await fetch(counts?'/api/stream-counts':'/api/stream-attendance',{method:'POST',credentials:'same-origin',cache:'no-store',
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
  function metricPicker(property,field){
    const line=el('div',null,'ss-months'),tag=el('label',field==='ss-metric'?'ランキングを選択':'利用設定を選択');
    const sel=el('select');sel.id=field;
    for(const m of Object.values(categories))sel.append(new Option(m.title+(m.key==='attendance'&&field!=='ss-metric'?'・マイカード':''),m.key));
    sel.value=s[property]||'attendance';
    sel.onchange=()=>{if(sel.value!==s[property]){s[property]=sel.value;load(false)}};
    tag.append(sel);line.append(tag);info.append(line);
  }
  function picker(months){
    const nav=el('div',null,'ss-months');
    if(s.tab==='board'){
      metricPicker('metric','ss-metric');
      const view=el('div',null,'ss-months ss-periods');
      for(const [annual,label]of [[false,'月別'],[true,'年間']]){
        const b=button(label,()=>{if(!!s.year!==annual){s.year=annual;load(false)}});
        b.dataset.scope=annual?'year':'month';b.setAttribute('aria-pressed',String(!!s.year===annual));view.append(b)
      }
      info.append(view);
      if(s.year){
        const years=[...new Set(months.map(m=>m.slice(0,4)))];
        if(!years.includes(s.chosen))s.chosen=years[0];
        const label=el('label','対象年（JST）'),select=el('select');select.id='ss-year';
        for(const y of years)select.append(new Option(y+'年',y));
        select.value=s.chosen;select.onchange=()=>{if(select.value!==s.chosen){s.chosen=select.value;load(false)}};
        label.append(select);nav.append(label);info.append(nav);
        info.append(note('直近12か月のうち、記録のある月だけを年ごとに合計します。'));
        return s.chosen;
      }
    }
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
    info.append(nav);return s.month;
  }
  function settings(data){
    const form=el('form',null,'ss-form');
    const explain=el('div',null,'ss-current');
    explain.append(el('strong','現在の設定'),note('本人用カード　'+(data.card?viewDate(data.card)+'から':'オフ')),
       note('ランキング掲載　'+(data.rank?viewDate(data.rank)+'から':'オフ')));
    if(data.expires)explain.append(note('同意期限　'+when(data.expires)));
    form.append(explain);
    if(data.active){
      form.append(el('h3','利用したい項目を選択'),
        note('同意は保存から365日間有効です。配信側で現在の公開可否を確認したあと、対象の配信終了時に反映します。日付は日本時間です。'),
        note('同意を取り消すとHP上の記録を削除します。復旧履歴には最長7日残る場合があります。'));
      const choices={};
      for(const [id,title,copy] of [
        ['card','自分のカードを同期する','今月と先月の出席日・月間1位の印・更新日時をHPに保存します。確認とPNG保存はログインした本人だけです。'],
        ['rank','ランキングに掲載する','月別の合計日数・同点時の順序と更新日時を今月から11か月前まで保存します。月別・年間の上位10人の表示名・順位・日数を、ログインした方が見てPNG保存できます。保存済み画像は回収できません。個別の日付は掲載しません。']
      ]){
        const row=el('fieldset'),label=el('label',null,'ss-check'),check=el('input'),select=el('select');
        check.type='checkbox';check.checked=!!data[id];check.id='ss-'+id;
        label.append(check,document.createTextNode(title));
        select.setAttribute('aria-label',title+' 開始日');select.id=check.id+'-from';
        select.append(new Option('開始日を選択',''));
        if(data[id])select.append(new Option('現在の範囲を維持',data[id]));
        const options=new Map([[data.tomorrow,'明日から（同意前を含まない）']]);
        if(!options.has(data.next+'-01'))options.set(data.next+'-01','来月から');
        for(const [i,m] of data.months.slice(0,2).entries())options.set(m+'-01',(i?'先月':'今月')+'の初日から（過去分あり）');
        for(const [v,l]of options)if(v!==data[id])select.append(new Option(l,v));
        const past=el('label',null,'ss-check'),extra=el('input');
        extra.type='checkbox';extra.id=check.id+'-past';past.append(extra,document.createTextNode('同意前の記録も、選んだ日からこの項目に限って許可します'));
        const retro=()=>check.checked&&!!select.value&&select.value!==data[id]&&select.value<data.tomorrow;
        select.value=data[id]||'';select.disabled=!check.checked;
        const detail=note('');
        const describe=()=>{
          past.hidden=!retro();extra.checked=false;
          detail.textContent=!select.value?'':select.value===data[id]?
            viewDate(data[id])+'からの設定を維持します。':viewDate(select.value)+(retro()?'から。下の追加同意が必要です。':'以降の出席を対象にします。');
        };
        select.onchange=()=>{describe();update()};
        check.onchange=()=>{select.disabled=!check.checked;if(!check.checked)select.value='';describe();update()};
        extra.onchange=()=>update();describe();
        row.append(label,note(copy),select,detail,past);form.append(row);choices[id]={check,select,extra,retro};
      }
      const save=el('button','同意して保存','ss-primary');save.type='submit';
      const status=note(''),update=()=>{
        const a=Object.values(choices);
        save.disabled=!a.some(v=>v.check.checked)||a.some(v=>v.check.checked&&(!v.select.value||(v.retro()&&!v.extra.checked)));
        status.textContent=Object.entries(choices).some(([k,v])=>data[k]&&(!v.check.checked||v.select.value!==data[k]))?
          '範囲を変更した項目は保存時にHPの旧記録を削除します。両方をやめる場合は下の「同意を取り消す」を選んでください。':'';
      };
      update();
      form.append(note('公式HPの保存先はCloudflare D1です。配信PCとは照合用の値で連携し、Twitchの数値ID、名前、チャット本文は送りません。非公開・除外設定を優先し、ROMのみの日は数えません。'),
        note('明日からの場合、今日までの分は送りません。過去分は本人が追加同意し、配信側も確認できた場合に限ります。期間外の記録は表示せず、次の利用確認か同期で削除します。'),status,save);
      form.onsubmit=e=>{
        e.preventDefault();if(save.disabled)return;
        const selected=id=>choices[id].check.checked?choices[id].select.value:null;
        mutate({action:'consent',proof:data.proof,policy:'attendance-2',card:selected('card'),rank:selected('rank'),
          pastCard:choices.card.retro()&&choices.card.extra.checked,pastRank:choices.rank.retro()&&choices.rank.extra.checked},
          '利用設定を保存しました。配信側でも確認できた方から、対象日の配信終了後に同期します。');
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
  async function countSettings(metric,id){
    const data=await request({metric,action:'settings'});if(!live(id))return;
    if(data.tomorrow!==s.settings.tomorrow)throw Error('day rollover');s.countExpiry=data.expires;
    const title=categories[metric].title,form=el('form',null,'ss-form'),exp=el('div',null,'ss-current');
    exp.append(el('strong',title+'の掲載設定'),note(data.enabled?viewDate(data.from)+'から・同意期限 '+when(data.expires):'オフ'));
    form.append(exp,note(metric==='comments'?'配信で人が送ったと確認できるコメントを数えます。自動投稿や重複は含みません。':data.enabled&&!data.followup
        ?'現在の同意は受付時に確定したカスタム交換だけが対象です。後から確定した分は含みません。対象を変えるには今の記録を削除してから改めて同意してください。'
        :'受付を確認したカスタム交換が対象です。後から確定した分も元の交換月に1回だけ数えます。取消・返金が確認できた分、保留、自動報酬は含みません。'),
      note('日本時間の月ごとの合計と更新日時を公式HPのCloudflare D1に最大12か月分保存します。同意は365日間有効です。本文、交換内容、Twitchの数値IDは送りません。'),
      note('ログインした方は、月別・年間上位10人の表示名と順位、合計を見てPNGで保存できます。保存済みの画像は回収できません。'),
      note('配信側でも公開可否を確認した方だけを対象にします。確認できない期間は集計しません。ほかの掲載設定には影響しません。'));
    if(metric==='points')form.append(note('配信PCが受信・照合できた一部の記録です。切断中や停止中の未受信分は復元できません。後から届いた変更は次の正常な同期で反映します。'));
    const update=async(payload,msg)=>{
      forget();const i=sequence;
      try{await request({...payload,metric,proof:data.proof});if(live(i))await load(true,msg)}
      catch(e){failed(e,i)}
    };
    if(!data.active)form.append(note(data.paused?'この部門の受付は停止中です。':'本人の照合を確認できません。'));
    if(!data.enabled&&data.active){
      const ack=el('label',null,'ss-check'),check=el('input'),row=el('fieldset');
      const save=el('button','同意して保存','ss-primary');
      check.id='sc-ack';check.type='checkbox';save.type='submit';save.disabled=true;
      ack.append(check,document.createTextNode(title+'の掲載に同意します'));
      check.onchange=()=>{save.disabled=!check.checked};
      row.append(ack,note(viewDate(data.tomorrow)+'（日本時間）から。過去の記録は移しません。'));
      form.append(row,note('配信PCでは個人を仮名に置き換え、重複や確定を判定する記録を最長12か月分保護します。未取得の期間は合計に含めません。'),
        note('この部門の同意を取り消すと、HPの同意と月合計を削除します。復旧履歴には最長7日残る場合があります。配信PCへの反映は次回の正常な同期時です。'),save);
      form.onsubmit=e=>{
        e.preventDefault();if(!check.checked||save.disabled)return;
        save.disabled=true;
        update({action:'consent',agreed:true,start:data.tomorrow,policy:metric==='points'?'redemptions-2':'activity-1'},title+'の設定を保存しました。配信側の確認が済み、記録が届くまでお待ちください。')
      };
    }else if(data.enabled){
      const ask=el('div',null,'ss-ask'),remove=button('同意を取り消す',()=>{ask.hidden=false;remove.hidden=true;ask.querySelector('button').focus()},'ss-danger');
      remove.id='sc-remove';ask.hidden=true;
      const yes=button('この項目を削除',()=>update({action:'withdraw'},title+'の掲載を停止しました。'),'ss-danger');yes.id='sc-delete';
      ask.append(note('HPの'+title+'の記録と同意を削除します。復旧履歴に最長7日残る場合があります。'),yes,
        button('やめる',()=>{ask.hidden=true;remove.hidden=false;remove.focus()}));
      form.append(remove,ask);
    }
    stage.append(form);
  }
  async function board(m,data,id){
    const metric=categories[s.metric];
    if((data.metric||'attendance')!==metric.key)throw Error('category');
    if(metric.key!=='attendance'&&data.scope!==(metric.key==='points'?'custom-confirmed':'human'))throw Error('coverage');
    if(metric.key!=='attendance')stage.append(note('2027年1月以降の確認分が対象です。本人の同意の翌日以降、配信側の確認が済んだ分だけを集計します。'));
    if(metric.key==='points')stage.append(note('カスタム報酬の確定を確認できた一部の記録です。本人の同意範囲に応じ、後日の確定・取消を元の交換月に反映します。切断中や停止中の未受信分は含みません。'));
    if(metric.key==='comments')stage.append(note('柚胡椒の配信中に確認できた通常のコメントだけを数えます。自動投稿、重複、別チャンネルの発言は含みません。'));
    const annual=m.length===4;
    stage.append(el('h3',period(m)+'の'+metric.title+'ランキング'));
    if(!data.rows.length){
      if(s.metric!=='attendance'){
        message('記録なし',metric.key==='points'?'掲載できる確定記録がありません。未受信・未取得の期間は0回とせず、確認できた一部の記録だけを表示します。':'掲載できる記録がありません。2026年以前と、記録を確認できない期間は未取得です。');
      }else message('記録なし',s.settings?.synced?'この期間に表示できる掲載同意済みの記録はありません。':'未同期です。掲載できる出席記録が届いていません。');
    }else{
      const art=await paintBoard(m,data,metric);if(!live(id))return;
      const body=el('div',null,'ss-result ss-board-wrap');
      const details=el('details',null,'ss-names'),list=el('ol',null,'ss-list');
      details.append(el('summary','順位を文字で確認'));
      data.rows.forEach(({name,total},i)=>{
        const li=el('li'),label=el('bdi',name);
        li.append(el('span',String(i+1)+'位'),label,el('strong',total+metric.unit));list.append(li);
      });
      details.append(list);body.append(art,details,note(coveredLabel(m,data)+'　更新 '+when(data.at)));
      body.append(pngTools(m,art,data,id,true));stage.append(body);
    }
    stage.append(note('掲載に同意した方の上位10人です。配信画面とは対象や順位が異なる場合があります。'),
      note(s.metric!=='attendance'?'確認できた分だけを集計します。同数は表示名の順です。':annual?'日数が同じ場合は、最初に対象となった月が早い順、次にその月の掲載順位で並びます。':'同じ日数なら、対象となった最初の出席が早い順です。'));
  }
  async function card(m,data,id){
    const record=data.record;
    if(!record){
      message('未同期','本人の同意と配信側の確認がそろい、配信終了後にデータが届くと表示されます。非表示・対象外の場合は同期されません。');return
    }
    const art=await paint(m,record);if(!live(id))return;
    const caption=el('div',null,'ss-caption'),dates=el('details',null,'ss-dates');
    const summary=el('summary'),title=el('span',month(m)+'・'+record.dates.length+'日出席');
    if(record.winner||record.prior)title.append(el('span',record.winner?'・月間1位':'・先月1位','ss-crown'));
    summary.append(title);dates.append(summary,
      note(record.dates.length?'出席日　'+record.dates.join('、')+'日':'この月の出席は0日です。'));
    caption.append(dates,note('更新 '+when(record.at)));
    const tools=pngTools(m,art,data,id,false);
    const result=el('div',null,'ss-result');
    result.append(art,caption,tools);stage.append(result);
  }
  function pngTools(m,art,data,id,ranking){
    const tools=el('div',null,'ss-tools'),preview=el('div',null,'ss-preview');
    const action=ranking?typeFor(m)+'-png':'png';
    const fingerprint=v=>JSON.stringify(ranking?[v.metric,v.scope,v.month,v.at,v.covered,v.rows]:[v.month,v.record]);
    const valid=async()=>{
      const value=await request({action,month:m});
      if(!live(id))return false;
      if(key(value.now)!==s.settings?.months[0]||fingerprint(data)!==fingerprint(value)){
        await load(true,'表示内容が変わりました。最新の記録を確認してください。');return false;
      }
      return true;
    };
    const save=button('画像で保存（PNG）',async()=>{
      save.disabled=true;hint.textContent=ranking?'掲載許可と最新の順位を確認しています…':'本人のカードを確認しています…';
      try{
        if(!await valid()||!live(id))return;
        const blob=await new Promise(resolve=>art.toBlob(resolve,'image/png'));if(!live(id))return;
        if(!blob||blob.type!=='image/png')throw Error('image');
        const img=el('img'),a=el('a','PNGをダウンロード','ss-primary');
        s.href=URL.createObjectURL(blob);img.src=s.href;
        const filename=(ranking?'yuzu-'+s.metric+'-ranking-':'yuzu-stamp-')+m+'.png';
        a.setAttribute('role','button');a.tabIndex=0;a.download=filename;
        const stored=s.href;
        let saving=false;
        a.onclick=async e=>{
          e.preventDefault();if(saving||!live(id)||s.href!==stored)return;
          saving=true;a.setAttribute('aria-disabled','true');hint.textContent='保存前の確認中…';
          try{
            if(!await valid()||!live(id)||s.href!==stored)return;
            const link=el('a');link.href=stored;link.download=filename;link.hidden=true;
            preview.append(link);link.click();link.remove();hint.textContent='';
          }catch(err){failed(err,id)}
          finally{saving=false;a.removeAttribute('aria-disabled')}
        };
        a.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();a.click()}};
        img.alt=art.getAttribute('aria-label');img.width=art.width;img.height=art.height;
        const close=button('プレビューを閉じる',()=>{
          clearTimeout(s.previewExpiry);URL.revokeObjectURL(stored);s.href=null;preview.replaceChildren();save.hidden=false;save.disabled=false;art.hidden=false;save.focus();
        },'ss-link');
        preview.append(a,note('iPhoneでは下の画像を長押しして「写真に保存」も選べます。共有端末では保存先にご注意ください。'),img,close);
        art.hidden=true;save.hidden=true;hint.textContent='';a.focus({preventScroll:true});
        s.previewExpiry=setTimeout(()=>{if(live(id)&&s.href===stored){close.click();hint.textContent='プレビューの期限が切れました。必要な場合はもう一度開いてください。'}},60000);
        preview.scrollIntoView({block:'nearest'});
      }catch(e){failed(e,id)}
    },'ss-primary');
    tools.append(save,preview);return tools;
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
      if(s.tab==='settings'){
        metricPicker('prefs','ss-preferences');
        if(!s.prefs||s.prefs==='attendance')settings(data);else await countSettings(s.prefs,id);
      }
      else if(data.paused){
        const isCard=s.tab==='card';
        const keyPeriod=picker(data.months.slice(0,isCard?2:12));
        const title=period(keyPeriod)+'（JST）・'+((data.card||data.rank)?'同期停止中':'未同期');
        message(title,isCard
          ?'出席カードの同期は停止中です。同期が始まると、ご本人だけが出席日を確認してPNG画像を保存できます。'
          :'ランキングの同期は停止中です。掲載に同意した方の上位10人を、ログインした方だけに表示します。',true);
      }
      else if(!data.active)message('アカウント照合待ち','利用設定で登録状況を確認できます。',true);
      else{
        const m=picker(data.months.slice(0,s.tab==='board'?12:2));
        if(s.tab==='card'&&(!data.card||m<data.card.slice(0,7)||data.card>=data.tomorrow)){
          if(!data.card)message('自分の出席をカードに残そう','利用設定から同期を選べます。カードは本人だけが確認でき、ランキングへの掲載は別に選べます。',true);
          else message('同期の対象外',viewDate(data.card)+'から同期する設定です。',true);
        }else{
          const value=await request({action:s.tab==='board'?typeFor(m):'card',month:m});if(!live(id))return;
          if(value.month!==m)throw Error('month');
          if(key(value.now)!==data.months[0]){s.month=null;return expire('月が替わりました。')}
          if(s.tab==='board')await board(m,value,id);else await card(m,value,id);
        }
      }
      if(live(id)){
        hint.textContent=success;
        stage.removeAttribute('aria-busy');
        // Never poll. Clear stale personal information locally, including at midnight JST.
        const now=data.now+(performance.now()-s.received);
        const next=Date.parse(data.next+'-01T00:00:00+09:00');
        const tomorrow=Date.parse(data.tomorrow+'T00:00:00+09:00');
        const until=Math.min(next,tomorrow,s.countExpiry||Infinity,data.expires||Infinity,s.expiry||Infinity,data.now+600000);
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