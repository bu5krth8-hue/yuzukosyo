import {HOME_MAX,nextHome} from './home-growth-317.js';
// Rendering only: all ownership and construction still come from the saved server state.
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
// Ground contacts. Space around the doorway remains clear even when every lot is occupied.
const slots={flower:[13,88],pond:[75,93],orchard:[17,55],fence:[31,96],bench:[28,79],well:[91,63],shed:[84,46],petHouse:[79,67],streetLamp:[9,69],kitchen:[90,87],path:[45,88],tree:[9,42],fountain:[60,98],ornament:[21,67]};
// Fixed level-to-art mapping. The first five keep their original sprites.
const eras=['柚の家','西の客間','東の温室','風の書斎','花の音楽室','夕映えの塔','月見の塔','大広間','双子の楼閣','星の天守','黄金の柚御殿'];
const floorParts=['増築','格子窓','花飾り','格子の手すり','軒の彩り','丸窓','屋根の紋章','祝い旗','吊り灯り','金の棟飾り'];
const towerParts=['増築','光の窓','展望回廊','垂れ幕','飾り屋根','天窓','花の紋章','風見旗','双灯','黄金の宝珠'];
const houses=['木の小屋','煙突のある家','離れのある家','二階建ての家','金の屋根飾りの邸宅','柚の鉢植えの玄関','迎え灯りの玄関','深緑の幕の玄関','石のテラス'];
for(let n=10;n<=HOME_MAX;n++){
 const step=n%10;
 houses.push(eras[Math.floor(n/10)]+(step?'・'+(n<50?floorParts:towerParts)[step]:''));
}
function progress(n){
 const box=el('div',undefined,'home-growth'),line=el('div',undefined,'growth-caption');
 const next=Math.min(HOME_MAX,10*(1+Math.floor(n/10)));
 line.append(el('b','Lv.'+n+' / '+HOME_MAX),el('span',n===HOME_MAX?'全ての増築が完成':'次の節目　Lv.'+next));
 const bar=el('div',undefined,'growth-bar');
 bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','住まいの成長');
 bar.setAttribute('aria-valuemin','1');bar.setAttribute('aria-valuemax',HOME_MAX);bar.setAttribute('aria-valuenow',n);
 for(let i=0;i<HOME_MAX;i+=10){
  const seg=el('i');seg.style.setProperty('--done',Math.max(0,Math.min(10,n-i))*10+'%');bar.append(seg);
 }
 box.append(line,bar);return box;
}
function comparison(s){
 const past=$('pastHouses'),strip=past.querySelector('div');
 past.hidden=s.home<=1;
 if(past.hidden)past.open=false;
 const render=()=>{
  const prev=strip.querySelector('select')?.value;
  strip.replaceChildren();
  if(!past.open||past.hidden)return;
  const picker=el('select');picker.setAttribute('aria-label','見比べる過去の家');
  for(let i=s.home-1;i>=1;i--)picker.add(new Option('Lv.'+i+'　'+houses[i-1],i));
  if(prev&&Number(prev)<s.home)picker.value=prev;
  const controls=el('div',undefined,'era-pick'),pair=el('div',undefined,'era-pair');
  const jump=(delta)=>{const k=picker.selectedIndex+delta;if(k>=0&&k<picker.length){picker.selectedIndex=k;draw();}};
  const back=el('button','‹'),forward=el('button','›');
  for(const [btn,dir,label]of [[back,1,'前の段階'],[forward,-1,'次の段階']]){
   btn.type='button';btn.setAttribute('aria-label',label);btn.onclick=()=>jump(dir);
  }
  controls.append(back,picker,forward);strip.append(controls,pair);
  function draw(){
   pair.replaceChildren();back.disabled=picker.selectedIndex===picker.length-1;forward.disabled=picker.selectedIndex===0;
   for(const n of [Number(picker.value),s.home]){
    const fig=el('figure'),scene=el('div',undefined,'estate-art');
    scene.append(house({...s,home:n}));
    fig.append(scene,el('figcaption',(n===s.home?'現在　':'')+'Lv.'+n+'　'+houses[n-1]));pair.append(fig);
   }
  }
  picker.onchange=draw;draw();
 };
 past.ontoggle=render;render();
}

// Render two small, self-contained illustrations around the saved, dyed house.
// Only constants and bounded stage numbers are used as SVG inputs. No remote references.
function growHouse(wrap,s){
 const level=s.home;
 if(level<=5)return;
 const dim=441-15*Math.floor(level/10),left=(900-dim)/2,base=419-.918*dim;
 const core=el('div',undefined,'mansion-core');
 core.style.cssText='left:'+left/9+'%;top:'+base/6+'%;width:'+dim/9+'%';
 core.append(...wrap.childNodes);wrap.classList.add('mansion');
 const tint=(palette,id)=>palette.split(' ')[id];
 const tile=tint('c45822 b4422c 377091 b37718 6c4981 927858',s.exterior.roof);
 const plaster=s.exterior.style==='stone'?'ccbfa9':tint('c0b77b d29868 a8b6b2 edc276 c2a6a9 f3d29d',s.exterior.wall);
 const paint=c=>c[0]==='@'?'url(#'+c.slice(1)+')':'#'+c;
 const line=(stroke,w)=>' stroke="'+(stroke?paint(stroke):'none')+'" stroke-width="'+w+'"';
 const path=(d,col='@gold',st='57290e',w=3)=>'<path d="'+d+'" fill="'+(col?paint(col):'none')+'"'+line(st,w)+'/>';
 const oval=(x,y,a,b,c,st,w=2)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+paint(c)+'"'+line(st,w)+'/>';
 const box=(x,y,width,height,c,st,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" rx="'+r+'" fill="'+paint(c)+'"'+line(st,3)+'/>';
 const put=(x,y,v,scale=1)=>'<g transform="translate('+x+' '+y+') scale('+scale+')">'+v+'</g>';
 const pair=(x,y,v)=>put(-x,y,v)+put(x,y,v);
 const rep=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const sym=(id,v)=>'<g id="'+id+'">'+v+'</g>';
 const use=(id,x=0,y=0,k=1)=>'<use xlink:href="#'+id+'" transform="translate('+x+' '+y+') scale('+k+')"/>';
 const gradient=(id,col,v=0)=>{
  const stops=col.split(' ');
  return '<linearGradient id="'+id+'" x2="'+(v?0:1)+'" y2="'+v+'">'+stops.map((c,i)=>'<stop offset="'+i/(stops.length-1)+'" stop-color="#'+c+'"/>').join('')+'</linearGradient>';
 };
 const basic=gradient('gold','974212 ffd35a fff2ad eb9124 a05114')+
  gradient('brass','fff4aa f7a233 a04918',1)+gradient('wood','401e15 98552e b37241 572815 341b17')+
  gradient('stone','62382a b18464 dac09b 785441',1)+gradient('glow','ff811e fff6ac ffe06c ff9417',1)+
  gradient('silk','0c3934 188687 22635f 102936')+gradient('red','661939 dd3843 a51e32 5d1624')+
  sym('orb',oval(0,0,9,10,'@gold','682b0b')+oval(-2,-3,3,4,'fff5c5'))+
  sym('lantern',path('M0 -30V30',null,'552116',4)+path('M-14 -14L-9 13H9L14 -14Z','@glow')+
    path('M-5 -12L-4 12 M5 -12L4 12',null,'a95217',1.5)+path('M-18 -12Q-6 -16 0 -24Q6 -16 18 -12Z','@brass')+box(-10,12,20,5,'@gold','551e10',2)+use('orb',0,24,.5))+
  sym('yuzu',oval(0,1,16,15,'@brass','703519')+oval(-5,-3,4,3,'fff3a5')+
    path('M0 -12Q-2 -30 17 -23Q12 -12 0 -12 M0 -11Q-15 -10 -19 -22Q-4 -24 0 -11','709643','3a4316',2));
 const deco=basic+gradient('tile','6b2920 '+tile+' f8b058 '+tile+' 73311b')+
  gradient('wall','875037 '+plaster+' fff1cb '+plaster+' 8a4e33')+
  gradient('glass','114457 81dac8 2b8c96 1b414e')+
  '<pattern id="tiles" patternUnits="userSpaceOnUse" width="12" height="12">'+box(0,0,12,12,'@tile')+
  path('M-1 2Q6 6 13 2',null,'4e2015',2)+path('M2 5Q6 7 9 5',null,'ffbe60',1.7)+'</pattern>'+
  sym('pane',path('M-13 17V-8Q0 -30 13 -8V17Z','@glow','5a2d17',4)+path('M0 -16V16M-12 -3H12M-12 7H12',null,'8a3917',2)+box(-16,16,32,5,'@brass','622f12'))+
  sym('rail',box(-63,-3,126,10,'@wood','3f201b')+rep(9,i=>box(i*15-62,-18,5,18,'@wood','572819',1))+
   box(-65,-21,130,6,'@brass','572819',2)+pair(60,-25,use('orb',0,0,.58)))+
  sym('flag',path('M0 0V-45',null,'703119',4)+path('M2 -40Q17 -49 42 -32L31 -29L40 -18Q17 -29 2 -18Z','@red')+use('orb',0,-45,.53)+use('yuzu',15,-32,.39))+
  sym('floral',rep(8,i=>oval(-44+i*12,(i%3)*3,14,10,i%2?'425724':'608038','344416',1.5))+
   rep(14,i=>oval(-45+i*7,(i%3)*5-3,5,5,['f98770','ffe16f','fff5c3','e34443'][i%4],'93422e',1)))+
  sym('medal',oval(0,0,20,20,'@brass','562c19',3)+oval(0,0,15,15,'@silk','864418')+use('yuzu',0,3,.72))+
  sym('rosette',rep(8,i=>'<g transform="rotate('+i*45+')">'+oval(0,11,5,11,'@gold','81441c',1.6)+'</g>')+oval(0,0,10,10,'@red','6f3610')+use('orb',0,0,.5))+
  sym('banner',path('M-14 0H14V39L0 51L-14 39Z','@red')+path('M-14 32L0 43L14 32',null,'ffdc7c',3)+use('yuzu',0,19,.55));
 const glass=path('M-52 -22V-82Q0 -115 52 -82V-22Z','@glass')+
  rep(5,i=>path('M'+(i*22-44)+' -86v65',null,'d99a46',4))+path('M-51 -60H51M-51 -41H51',null,'935026',4);
 function floor(n,side,y,upper){
  const p=level-n;if(p<0)return '';
  const roof=path('M-74 -84Q-48 -84 -22 -127L22 -127Q48 -84 74 -84L59 -70L-59 -70Z','@tiles','391713',5)+
   path('M-75 -86Q0 -72 75 -86L68 -76Q0 -63 -68 -76Z','@wood')+
   path('M-72 -86Q0 -73 72 -86',null,'ffc75e',3)+box(-31,-134,62,9,'@brass','652a0d',4);
  const verdant=n===20;
  let v=box(-58,-90,116,85,'@wall','351f13')+
   box(-60,-18,120,18,'@stone','49291e',3)+rep(4,i=>path('M'+(i*28-42)+' -17v16',null,'745240',2))+
   (verdant?glass:box(-47,-70,94,50,'@wood','502410'))+
   pair(53,-89,box(-5,0,10,78,'@wood','552916'))+
   (p>=1?rep(3,i=>use('pane',i*31-31,-48,.88)):'')+
   (p>=2?use('floral',0,-30):'')+(p>=3?use('rail',0,-8):'')+roof;
  if(p>=2&&upper)v+=pair(53,-48,use('floral',0,0,.5));
  if(p>=3&&upper)v+=use('rail',0,-23,1.14);
  if(p>=4)v+=path('M-74 -90Q0 -76 74 -90L69 -80Q0 -66 -69 -80Z','@silk','61301d')+
   rep(9,i=>use('orb',i*16-64,-79-(i-4)**2*.33,.42));
  if(p>=4)v+=pair(64,-94,use('orb',0,0,1.3));
  if(p>=5)v+=oval(0,-109,20,20,'@glow','663214',4)+path('M0 -128v38M-19 -109H19',null,'923a0f',4)+pair(36,-106,oval(0,0,10,10,'@glow','793a14',3));
  if(p>=6)v+=use('medal',0,-109,1.03);
  if(p>=7)v+=pair(51,-74,use('banner',0,0,.97));
  if(p>=8)v+=pair(67,-52,use('lantern',0,0,.83));
  if(p>=9)v+=path('M-44 -145Q-16 -133 0 -150Q16 -133 44 -145Q23 -120 0 -129Q-23 -120 -44 -145')+use('orb',0,-150);
  return put(450+side*(upper?221:208),y,v,upper?.93:1);
 }
 function tower(n,x,y,k){
  const p=level-n;if(p<0)return '';
  let v=path('M-47 8V-100L-29 -112H29L47 -100V8Z','@wall','422117',4)+
   box(-50,-82,100,58,'@wood','471f15')+pair(46,-92,box(-4,0,8,96,'@gold','713611',2))+
   box(-54,-23,108,16,'@stone','4e2213',3);
  if(p>=1)v+=rep(3,i=>use('pane',i*30-30,-55,1.04));
  if(p>=2)v+=use('rail',0,-31,1.18);
  if(p>=3)v+=pair(46,-82,use('banner',0,0,1.08));
  v+=path('M-65 -85Q-31 -90 0 -144Q31 -90 65 -85L55 -72Q0 -65 -55 -72Z','@tiles','492316',5)+
   path('M-63 -87Q0 -77 63 -87L54 -78Q0 -68 -54 -78Z','@brass');
  if(p>=4)v+=path('M-56 -98Q-28 -106 0 -160Q28 -106 56 -98Q0 -76 -56 -98','@silk')+
   rep(5,i=>path('M0 -156Q'+(i*12-24)+' -108 '+(i*24-48)+' -97',null,'f6bd58',3));
  if(p>=4)v+=pair(64,-94,use('orb',0,0,1.3));
  if(p>=5)v+=oval(0,-109,20,20,'@glow','7a3a12',4)+path('M-18 -109H18M0 -128v38',null,'833416',3);
  if(p>=6)v+=use('rosette',0,-110,1.08);
  if(p>=7)v+=use('flag',0,-150,1.06);
  if(p>=8)v+=pair(59,-56,use('lantern',0,0,1));
  if(p>=9)v+=path('M-33 -154L-12 -140L0 -176L12 -140L33 -154L21 -127Q0 -122 -21 -127Z')+use('orb',0,-141,1.29);
  return put(x,y,v,k);
 }
 // The towers rise behind the earlier wings. The lawn is reserved for actual garden items.
 let rear=oval(450,392,276,33,'48341533');
 if(level>=70){
  const hall=box(-174,-150,348,166,'@wall','52271a')+box(-170,-142,340,108,'@wood')+
   rep(11,i=>use('pane',i*31-155,-106,.95))+rep(3,i=>use('rail',(i-1)*110,-81,.9))+
   path('M-169 -148L-146 -180H146L169 -148Z','@tiles')+box(-171,-150,342,7,'@gold','522817');
  rear+=put(450,317,hall);
  if(level>=71)rear+=put(450,159,pair(99,0,use('pane',0,0,1.42)));
  if(level>=72)rear+=put(450,184,pair(99,0,use('rail',0,0,.71)));
 }
 if(level>=80)rear+=tower(80,342,188,.85)+tower(80,558,188,.85);
 if(level>=90){
  // A wider cupola replaces the centre spire. Keep its openings above the old ridge.
  const p=level-90;
  let sky=box(-69,-88,138,103,'@wood','532318')+
   path('M-82 -78C-79 -144 -27 -130 0 -163C27 -130 79 -144 82 -78Z','@silk','4e2519',5)+
   rep(7,i=>path('M0 -160Q'+((i-3)*23)+' -118 '+((i-3)*23)+' -77',null,'ffce70',3))+
   box(-83,-84,166,13,'@brass','592817',6);
  if(p>=1)sky+=rep(5,i=>use('pane',i*27-54,-48,.89));
  if(p>=2)sky+=use('rail',0,-15,1.21);
  if(p>=3)sky+=pair(62,-74,use('banner',0,0,1.55));
  if(p>=4)sky+=path('M-93 -106Q0 -76 93 -106L79 -83Q0 -54 -79 -83Z','@red')+
   rep(9,i=>use('orb',i*19-76,-77-(i-4)**2*.9,.67));
  if(p>=5)sky+=oval(0,-110,29,29,'@glow','66301d',5)+path('M-27 -110H27M0 -137v54',null,'773213',4);
  if(p>=6)sky+=use('rosette',0,-110,1.52);
  if(p>=7)sky+=pair(61,-105,use('flag',0,0,1.1));
  if(p>=8)sky+=pair(88,-51,use('lantern',0,0,1.27));
  if(p>=9)sky+=pair(40,-139,use('orb',0,0,1.54))+use('orb',0,-159,1.5);
  rear+=put(450,184,sky);
 }
 rear+=(level<90?tower(70,450,213,1):'')+tower(50,242,214,1)+tower(60,658,214,1);
 rear+=floor(30,-1,270,true)+floor(40,1,270,true)+floor(10,-1,394,false)+floor(20,1,394,false);
 const pot=oval(0,5,33,7,'321b1533')+box(-19,-26,38,27,'@stone','602d18',5)+box(-24,-32,48,11,'@gold','622d17',3)+
  oval(0,-45,26,23,'425524','2e3a18')+oval(0,-60,17,14,'7d993a','3f5424')+
  pair(16,-47,oval(0,0,11,12,'668321'))+use('yuzu',4,-52,.67)+use('yuzu',-14,-40,.5)+use('yuzu',15,-35,.47);
 const post=path('M-6 4L-4 -63H4L6 4','@wood')+box(-13,-7,26,12,'@stone','432311',1)+use('lantern',0,-78,1.18);
 const curtain=path('M-20 0H20V54L0 70L-20 54Z','@silk')+path('M-20 46L0 60L20 46',null,'f3bd5e',4)+
   box(-23,-6,46,8,'@gold','622d17',3)+use('yuzu',0,24,.87);
 const crown=path('M-98 8Q-55 6 -45 -38L-21 -8L0 -58L21 -8L45 -38Q55 6 98 8L61 26H-61Z','@brass')+
  path('M-81 12Q-28 6 0 -13Q28 6 81 12L52 20H-52Z','@red')+
  pair(45,-36,use('orb'))+use('medal',0,-4,1.48)+pair(65,14,use('orb',0,0,.67));
 let front='';
 const center=left+.37*dim;
 if(level>=9)front+=put(center,422,rep(3,i=>box(-74-i*8,i*9,148+i*16,12,'@stone','543221',3)+path('M'+(-70-i*8)+' '+(i*9+2)+'h'+(140+i*16),null,'ffe5bd',2)));
 front+=put(center,425,pair(94,0,pot),Math.max(.8,dim/440));
 if(level>=7)front+=put(450,401,pair(dim*.5,0,post),1);
 if(level>=8)front+=put(left+dim*.37,base+dim*.32,pair(.167*dim,0,curtain));
 if(level>=73)front+=put(center,411,path('M-27 0H27L40 39H-40Z','@red','73301b')+path('M-22 1L-31 38M22 1L31 38',null,'ffd067',4)+use('yuzu',0,20,.85));
 if(level>=88)front+=put(450,161,pair(115,0,use('lantern',0,0,1.51)));
 if(level>=100)front+=put(left+dim*.39,base+dim*.12,crown,.91)+put(450,101,pair(112,0,use('medal',0,0,1.3)));
 function picture(content,defs){
  const img=el('img');img.alt='';img.width=900;img.height=600;img.decoding='async';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 900 600" width="900" height="600" stroke-linejoin="round" stroke-linecap="round"><defs>'+defs+'</defs>'+content+'</svg>';
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);// Safari can redraw large SVG patterns on every scroll. Rasterise each layer once,
  // at its original scale. If a canvas cannot be allocated, the SVG remains visible.
  const paint=()=>{
   if(!img.parentNode||!img.naturalWidth)return;
   try{
    const bitmap=el('canvas');const size=Math.min(900,Math.max(450,Math.ceil((img.clientWidth||900)*(window.devicePixelRatio||1)/3)*3));bitmap.width=size;bitmap.height=size*2/3;
    bitmap.setAttribute('aria-hidden','true');
    const ctx=bitmap.getContext('2d');
    if(ctx){ctx.drawImage(img,0,0,bitmap.width,bitmap.height);img.replaceWith(bitmap);}
   }catch{}
  };
  img.onload=paint;
  wrap.append(img);
 }
 if(level>=10)picture(rear,deco);
 wrap.append(core);
 picture(front,level>=100?deco:basic);
}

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
 growHouse(wrap,s);
 wrap.title='Lv.'+s.home+'　'+houses[s.home-1];return wrap;
}
function art(d,preview){const s={...d.state,garden:[...d.state.garden]},box=el('div',undefined,'estate-art');if(preview==='home')s.home=Math.min(HOME_MAX,s.home+1);else if(preview&&!s.garden.includes(preview))s.garden.push(preview);
 box.dataset.season=d.weather.season;box.dataset.night=d.weather.night?'yes':'no';box.setAttribute('role','img');box.setAttribute('aria-label',(preview?'完成後のプレビュー。':'保存済み。')+'住まい段階'+s.home+'、'+houses[s.home-1]+'、庭：'+(s.garden.map(id=>d.garden[id]?.name).join('、')||'未開拓'));
 box.append(house(s));for(const id of s.garden){if(!slots[id])continue;const sprite=estateTile(id),[x,y]=(s.home>=10&&({orchard:[12,53],shed:[89,46],petHouse:[81,70],ornament:[19,68],well:[92,61]})[id])||slots[id];sprite.classList.add('estate-object');sprite.style.left=x+'%';sprite.style.top=y+'%';sprite.style.zIndex=String(20+Math.floor(y));sprite.title=d.garden[id]?.name||id;box.append(sprite);}return box;}

const fmtTime = t=>new Intl.DateTimeFormat('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tokyo'}).format(t);
const named=(tag,id,text)=>Object.assign(el(tag,text),{id});
export function clearEstate(){
 $('homeDesk').hidden=true;
 for(const id of ['estateView','planView','workProgress','estatePreviewSelect'])$(id).replaceChildren();
 $('estatePreviewSelect').onchange=null;
 const past=$('pastHouses');
 past.ontoggle=null;past.open=false;past.querySelector('div').replaceChildren();
 $('homeRelations').open=false;
}
function overview(d){
 const s=d.state,view=$('estateView'),max=s.home===HOME_MAX;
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
 const s=d.state,c=s.construction,max=s.home===HOME_MAX,select=$('estatePreviewSelect');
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
  const spec=home?nextHome(s.home):d.garden[id];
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
