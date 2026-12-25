import {looks} from './rpg-look-catalog.js';
const jobs=["warrior","mage","thief","knight","priest","spellblade","ninja","paladin","hunter","bard","alchemist","berserker","druid","summoner","gambler","monk","astrologer","dragoon","engineer","warder","swordsman","duelist","samurai","ronin","fencer","greatsword","guardian","shieldbearer","darkknight","royalguard","spearman","halberdier","lancer","archer","ranger","sniper","crossbowman","gunslinger","cannoneer","skyarcher","assassin","scout","shadowrunner","acrobat","pugilist","wrestler","qigong","bladedancer","beastfist","windwalker","pyromancer","cryomancer","stormmage","aeromancer","geomancer","hydromancer","lightmage","shadowmage","frostsage","volcanist","spiritcaller","beastmaster","falconer","dragonkeeper","fairykeeper","golemancer","necromancer","dreamweaver","forestkeeper","seacaller","cleric","bishop","exorcist","shrinekeeper","templar","runesmith","barrierknight","purifier","healer","pilgrim","dancer","songweaver","minstrel","storyteller","merchant","navigator","pathfinder","cartographer","fortuneweaver","courier","blacksmith","armorer","jeweler","apothecary","cook","scholar","archaeologist","artificer","clockmaker","crystalwright"];
const styles=new Map(looks.map(([key,,style])=>[key,style==='female'?1:0]));
const allowed=s=>typeof s==='string'&&s.trim()&&s.length<=80&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]|^[0-9０-９]+$|^[0-9a-f]{64}$|^冒険者$/iu.test(s.trim());
const tiles='assets/news-scenes/party.webp';
export function roster(e){
 if(e.kind!=='boss')return null;
 const count=Number(/参加(\d+)人・総攻撃/.exec(e.text)?.[1]);
 // Legacy names came from the reward list. Never match a current account by display name.
 const actual=Array.isArray(e.party);
 const list=actual?e.party:[...new Set(e.names)].map(name=>({name}));
 const members=[],used=new Set();
 for(const p of list.slice(0,128)){
   if(!allowed(p?.name))continue;
   const j=jobs.indexOf(p.job),variant=styles.get(p.sprite);
   let tile=200+([...p.name].reduce((h,c)=>(h*31+c.codePointAt(0))>>>0,0)%8);
   if(j>=0&&variant!==undefined)tile=j*2+variant;
   else for(let i=0;i<8&&used.has(tile);i++)tile=200+(tile-199)%8;
   used.add(tile);
   members.push({name:p.name,tile});
 }
 const note=!members.length?'掲載できる参加者の記録がありません。':
    count>members.length?'記録・公開範囲を確認できた方のみ掲載しています。':'';
 const lead=members.length>8?'絵は先頭の8人。':'';
 const title=members.length?'討伐に参加した住人':'参加者';
 return {members,note:lead+note,title,caption:members.some(m=>m.tile>=200)?'衣装・戦闘はイメージ':'戦闘はイメージ',
   atlas:members.length?tiles:null};
}
export function namesFor(e){
 const team=roster(e);
 if(!team)return e.names.length?'記事に登場：'+e.names.join('・'):'';
 return team.title+'　'+team.members.map((m,i)=> (i+1)+' '+m.name).join('　')+(team.note?'　'+team.note:'');
}
export function byline(team){
 const box=document.createElement('section');box.className='raid-list';
 const title=document.createElement('h3');title.textContent=team.title;box.append(title);
 if(team.members.length){
   const list=document.createElement('ol');
   team.members.forEach(({name},i)=>{
     const item=document.createElement('li'),key=document.createElement('span'),label=document.createElement('bdi');
     key.textContent=i+1;key.setAttribute('aria-hidden','true');label.textContent=name;
     item.append(key,label);list.append(item);
   });
   box.append(list);
 }
 if(team.note){const note=document.createElement('p');note.textContent=team.note;box.append(note)}
 return box;
}
// The same 800 × 360 tableau is used on screen, on paper and in saved JPEGs.
export function battle(g,team,img,x,y,w,h){
 if(!img||!team?.members.length)return;
 g.save();g.translate(x,y);g.scale(w/800,h/360);
 const group=team.members.slice(0,8);
 function streak(ax,ay,bx,by,colour){
   g.save();g.translate(bx,by);
   g.rotate(Math.atan2(by-ay,bx-ax));
   const length=Math.hypot(bx-ax,by-ay);
   const ink=g.createLinearGradient(-length,0,0,0);
   ink.addColorStop(0,colour+'00');ink.addColorStop(.65,colour);ink.addColorStop(1,'#fffce7');
   g.fillStyle=ink;
   for(let i=-1;i<=1;i++){
     g.beginPath();g.moveTo(-length,i*21);g.quadraticCurveTo(-length*.3,i*20,0,0);
     g.quadraticCurveTo(-length*.3,i*11+11,-length,i*21);g.fill();
   }
   g.shadowColor=colour;g.shadowBlur=7;g.fillStyle='#fff7b9';
   for(let i=0;i<8;i++){
     g.rotate(Math.PI/4);g.beginPath();g.moveTo(0,5);g.lineTo(i%2?15:33,0);g.lineTo(0,-5);g.closePath();g.fill();
   }
   g.restore();
 }
 const spots=group.map(({tile},i)=>{
   const left=i%2===0,n=Math.floor((group.length+(left?1:0))/2),slot=i>>1;
   const [cx,cy,size]=[
    [[172,203,190]],[[192,240,165],[98,102,154]],
    [[198,251,150],[83,188,142],[194,81,142]],
    [[199,262,145],[79,219,134],[197,96,138],[79,69,132]]
   ][n-1][slot];
   return {tile,i,left,x:left?cx:800-cx,y:cy,size};
 });
 for(const p of spots){
   const side=p.left?1:-1;
   if(p.i<2||p.i===4||p.i===5)streak(p.x+side*36,p.y,p.left?301:499,p.y>150?210:119,p.left?'#ffb642':'#78eeff');
 }
 for(const p of spots.reverse()){
   const {tile,i,left,size}=p;
   g.save();g.translate(p.x,p.y);g.scale(left?1:-1,1);
   g.fillStyle='#170d237d';g.beginPath();g.ellipse(-10,size*.38,size*.32,8,0,0,7);g.fill();
   if(i>=2){
     g.fillStyle='#fff2aa';g.globalAlpha=.84;
     for(let k=0;k<3;k++)g.fillRect(-size*.46+k*7,8+k*8,10+k*4,3);
     g.globalAlpha=1;
   }
   g.imageSmoothingEnabled=false;
   g.drawImage(img,tile%13*80,Math.floor(tile/13)*72,80,72,-size/2,-size*.45,size,size*.9);
   g.translate(-size*.295,size*.273);g.scale(left?1:-1,1);
   g.fillStyle='#282235';g.strokeStyle='#ffe2a1';g.lineWidth=3;
   g.beginPath();g.arc(0,0,20,0,Math.PI*2);g.fill();g.stroke();
   g.font='bold 29px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff8dc';g.fillText(String(i+1),0,0);
   g.restore();
 }
 g.restore();
}
let atlas;
export function addTeam(stage,art){
 const canvas=document.createElement('canvas');canvas.width=800;canvas.height=360;
 canvas.setAttribute('aria-hidden','true');canvas.className='raid-scene';stage.append(canvas);
 const render=()=>atlas??=(async()=>{
   const img=new Image();img.src=tiles;await img.decode();return img;
 })();
 const draw=()=>render().then(img=>battle(canvas.getContext('2d'),art.team,img,0,0,800,360))
   .catch(()=>{atlas=null;canvas.remove()});
 let ready;
 function start(){return ready??=draw()}
 canvas.prepare=start;
 if('IntersectionObserver' in window){
   const observer=new IntersectionObserver(entries=>{
     if(entries.some(e=>e.isIntersecting)){observer.disconnect();start()}
   },{rootMargin:'250px'});
   observer.observe(canvas);
 }else start();
}

