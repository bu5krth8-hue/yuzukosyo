// Ground contacts in each 512 px tile. The first eight are the most readable on narrow screens.
const places = [
 [[193,268],[326,243],[162,224],[295,201],[215,342],[265,313],[401,265],[238,189],
  [225,297],[142,260],[310,169],[201,219],[277,253],[281,374],[386,238],[124,285],
  [355,253],[171,302],[239,244],[140,195],[253,352],[307,280],[450,268],[270,216]],
 [[210,283],[337,242],[174,235],[289,185],[275,337],[243,229],[406,264],[310,285],
  [193,310],[149,278],[322,177],[212,207],[260,258],[247,360],[375,239],[138,239],
  [311,226],[181,277],[233,316],[274,294],[457,270],[226,261],[253,188],[365,258]],
 [[225,277],[331,240],[272,335],[296,194],[182,263],[419,267],[265,225],[344,260],
  [249,252],[299,279],[311,169],[263,295],[209,224],[454,264],[190,291],[298,224],
  [289,257],[255,375],[276,192],[379,253],[229,237],[139,285],[250,287],[183,286]],
 [[203,268],[344,276],[276,348],[288,215],[180,288],[416,272],[264,240],[311,186],
  [315,214],[164,282],[254,302],[268,308],[267,178],[458,279],[312,297],[222,291],
  [193,231],[294,321],[331,253],[342,155],[245,327],[382,284],[279,181],[137,299]],
 [[203,270],[336,267],[272,315],[284,207],[182,280],[410,276],[195,391],[310,178],
  [247,307],[197,236],[302,235],[465,164],[280,223],[452,277],[318,299],[230,215],
  [190,351],[289,332],[364,277],[345,168],[243,188],[493,276],[222,309],[276,163]],
 [[205,268],[322,263],[270,319],[286,207],[209,300],[411,263],[238,242],[310,179],
  [313,277],[260,217],[370,259],[231,226],[279,232],[452,265],[269,348],[242,195],
  [189,399],[298,326],[337,238],[482,267],[260,164],[223,274],[317,220],[277,183]]
];
const lanterns = [
 [[204,159],[98,202],[348,296]],[[193,164],[96,235],[349,305]],
 [[200,180],[119,248],[368,134],[198,369]],[[206,189],[361,215],[98,244],[232,362]],
 [[191,185],[360,213],[115,236],[202,343],[327,131]],[[194,184],[387,206],[259,108],[211,358],[337,64]]
];
const ns='http://www.w3.org/2000/svg';
function node(tag,attrs={},children=[]) {
  const el=document.createElementNS(ns,tag);
  for (const [name,value] of Object.entries(attrs)) el.setAttribute(name,String(value));
  el.append(...children);
  return el;
}
export function drawTown(svg,{phase,count,night=false,focus=false,compact=false}) {
  // A single square unit scale applies to the map, feet and portraits. No inherited SVG sizes.
  const x=phase%3*512,y=Math.floor(phase/3)*512;
  const top=compact?[51,51,51,38,27,4][phase]:4, height=compact?378:504;
  svg.setAttribute('viewBox',[4,top,504,height].join(' '));
  svg.setAttribute('preserveAspectRatio','xMidYMid meet');
  svg.dataset.visualPhase=phase+1;
  const world=node('g',{'aria-hidden':'true','data-town-art':''});
  const image=(src,attrs)=>node('image',{href:'assets/'+src+'-279.png',...attrs});
  world.append(image('town-growth',{x:-x,y:-y,width:1536,height:1024,class:'town-map-tile'}));
  if (night) {
    const stop=(offset,color,opacity)=>node('stop',{offset,'stop-color':color,'stop-opacity':opacity});
    const sky=node('linearGradient',{id:'town-blue',x1:0,y1:0,x2:0,y2:1},[stop(0,'#061937',.59),stop(.65,'#1d2455',.45),stop(1,'#08132b',.53)]);
    const lamp=node('radialGradient',{id:'town-lamp'},[stop(0,'#ffcc68',.58),stop(.32,'#ff9b35',.22),stop(1,'#fb8421',0)]);
    world.append(node('defs',{},[sky,lamp]),node('rect',{width:512,height:512,fill:'url(#town-blue)'}));
    for(const [cx,cy] of lanterns[phase]) world.append(node('circle',{cx,cy,r:35,fill:'url(#town-lamp)'}));
  }
  const crowd=node('g',{class:'town-crowd'});
  const taken=[];
  const near=places[phase].slice(0,Math.min(count,24)).map(([cx,cy],i)=>{
    const person=(i+phase*3)%8;
    const size=Math.round((i<8?34:i<16?25:20)*(cy<220 ? .82:cy>303?1.08:1)*(focus?1.28:1));
    // With "focus" the enlarged silhouettes still have to fit on the same streets.
    if (taken.some(p=>Math.abs(cx-p.cx)<(size+p.size)*.364 && Math.abs((cy-size/2)-(p.cy-p.size/2))<(size+p.size)*.45)) return null;
    taken.push({cx,cy,size});
    const faceLeft=(cx>260)!==(i%5===4);
    const sprite=node('svg',{width:size,height:size,x:-size/2,y:-size,overflow:'hidden',
      viewBox:[person%4*443.5+1,Math.floor(person/4)*443.5+1,441.5,441.5].join(' ')},
      [image('town-residents',{width:1774,height:887})]);
    const shade=node('ellipse',{cx:-1,cy:-.7,rx:size*.32,ry:size*.073,fill:'#291c22',opacity:night ? .56:.4});
    const pose=node('g',{transform:faceLeft?'scale(-1 1)':'scale(1)'},[sprite]);
    const step=node('g',{class:'village-step',style:'animation-delay:-'+(i%7)+'s'},[shade,pose]);
    const el=node('g',{class:'villager rank'+Math.floor(i/8),transform:'translate('+cx+' '+cy+')','data-slot':i},[step]);
    return {el,cy};
  });
  for(const {el} of near.filter(Boolean).sort((a,b)=>a.cy-b.cy)) crowd.append(el);
  if (night) for (const person of crowd.children) person.setAttribute('opacity','.95');
  world.append(crowd);
  svg.querySelector('[data-town-art]')?.remove();
  svg.append(world);
}
