import {roster,addTeam} from './news-party.js?v=251';
// 本文中の自由な名前や画像URLは使わず、公開図鑑にカラーがあるものだけを照合。
import {bosses,monsters,shadows} from './news-catalog.js?v=251';
const captions={rescue:'救助',adventure:'冒険',pvp:'対人戦',town:'柚の街',ranking:'活躍ランキング',attendance:'参加者一覧',boss:'ボス戦'};
const stills={rescue:'rescue',town:'town',ranking:'mvp',attendance:'sunset',pvp:'pvp'};
export function pictureFor(e){
  const plain=captions[e.kind]+'のイメージ';
  let scene=stills[e.kind], entry;
  if(e.kind==='boss'){
    scene='arena'+(parseInt(e.id.slice(0,2),16)%3);
    const match=bosses.get(e.bossKey)||shadows.get(e.bossKey);
    if(match && e.headline.includes(match[1]))entry=match;
  }else if(e.kind==='adventure'){
    const found=[...e.text.matchAll(/冒険中の発見：珍しい魔物「([^」]{1,80})」を撃破/g)];
    if(found.length===1)entry=monsters.get(found[0][1]);
    scene=/洞窟|洞くつ|洞穴|鉱山|坑道|地底/.test(e.headline)?'cave':
      /宝箱[1-9]\d*個/.test(e.text)?'chest':/森|樹海|林/.test(e.headline)?'forest':'road';
    if(entry)scene='arena1';
  }
  const team=e.kind==='boss'&&entry?roster(e):null;
  return {team,scene:'assets/news-scenes/'+scene+'.webp',arena:scene.startsWith('arena'),
    subject:entry?'assets/bestiary328/'+entry[0]+'.webp':null,
    caption:entry?entry[1]+(entry[0].startsWith('sb')?'のシルエット':'')+'（'+(team?.atlas?team.caption:'背景はイメージ')+'）':plain,plain};
}
export function illustration(e){
  const art=pictureFor(e);
  const figure=document.createElement('figure'),stage=document.createElement('div'),caption=document.createElement('figcaption');
  figure.className='news-art'+(art.arena?' arena':'');
  caption.textContent=art.caption;
  function layer(src,cls,w,h){
    const img=new Image(w,h);
    img.alt=''; img.loading='lazy';img.decoding='async';img.className=cls;
    img.addEventListener('error',()=>{
      img.remove();
      if(cls==='news-subject'){stage.querySelector('canvas')?.remove();caption.textContent=art.plain}
      if(!stage.childElementCount)figure.remove();
    },{once:true});
    stage.append(img);img.src=src;
  }
  layer(art.scene,'news-landscape',790,art.arena?204:88);
  if(art.subject)layer(art.subject,'news-subject',224,224);
  if(art.team?.atlas){figure.classList.add('raid');addTeam(stage,art)}
  figure.append(stage,caption);
  return figure;
}

// 印刷に限り、画面外の挿絵も読み込む。
export function preparePrint(){
  const images=[...document.querySelectorAll('#articles img')];
  for(const image of images)image.loading='eager';
  return Promise.allSettled([...images.map(i=>i.decode()),...Array.from(document.querySelectorAll('.raid-scene'),c=>c.prepare())]);
}
