'use strict';
// Local equirectangular projection. Positions are in decimetres.
const geo=(lon,lat)=>[(lon-13.082)*838400,(41.234-lat)*1110600];
const villaSite=geo(13.081735,41.223798);
const sites=[
 [villaSite,'Villa di Cry',[0,3]],
 [geo(13.09255,41.243015),'La Cona',[1]],
 [geo(13.08895,41.23304),'Paese vecchio',[2]],
 [geo(13.068564,41.222337),'Faro',[4]],
 [geo(13.092723,41.225782),'Porto',[5]]
];
function outline(q){
 const p=new Path2D();q.forEach(([x,y],j)=>j?p.lineTo(x,y):p.moveTo(x,y));return p
}
const seaEdge=outline(circeo.coast),land=new Path2D(seaEdge);
land.lineTo(190000,-220000);land.lineTo(-170000,-220000);land.closePath();
const layers={};
for(const [id,lines] of Object.entries(circeo)){
 if(['dem','coast'].includes(id))continue;
 const p=new Path2D();for(const q of lines)p.addPath(outline(q));layers[id]=p
}
function relief(rows=circeo.dem){
 const img=document.createElement('canvas');
 img.width=rows[0].length;img.height=rows.length;
 const cx=img.getContext('2d'),buf=cx.createImageData(img.width,img.height);
 const palette=[[0,208,222,170],[30,166,200,137],[75,113,174,113],[180,70,139,92],[330,54,112,83],[600,158,174,123]];
 rows.forEach((row,y)=>row.forEach((h,x)=>{
   const a=(row[x+1]??h)-(row[x-1]??h),b=(rows[y+1]?.[x]??h)-(rows[y-1]?.[x]??h);
   const sh=Math.max(-48,Math.min(48,(a+b*.75)*1.75));
   let j=1;while(j<palette.length-1&&h>palette[j][0])j++;
   const lo=palette[j-1],hi=palette[j],u=(h-lo[0])/(hi[0]-lo[0]),k=4*(y*img.width+x);
   for(let z=0;z<3;z++)buf.data[k+z]=lo[z+1]+(hi[z+1]-lo[z+1])*u+sh;
   buf.data[k+3]=255
 }));
 cx.putImageData(buf,0,0);return img
}
let terrain,wide,view=null,flyTo,stopAtlas=()=>{};
function mountAtlas(host,mission,go){
 host.innerHTML='<div id="geo"><canvas aria-label="San Felice Circeo, nord in alto"></canvas><div id="spots"></div><div class="geoZoom"><button id="plus" aria-label="Ingrandisci">+</button><button id="minus" aria-label="Riduci">−</button></div><div class="geoTabs"><button id="all">Tutto</button><button id="near">Zona villa</button></div><div class="north">▲<br>N</div><div class="credits"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen</a></div></div>';
 const wrap=$('geo'),cv=wrap.querySelector('canvas'),ctx=cv.getContext('2d');
 terrain=terrain||relief();wide=wide||relief(wideDem);
 let W,H,scale,base,X,Y,raf,mode='all',ready=false;
 const markers=[[0,'Grotta delle Capre'],[90,'Borgo Montenero'],[80,'Sisto'],[25,'Monte Circeo'],[60,'Mezzomonte'],[70,'Torre Olevola'],[10,'Faro'],[30,'Paese vecchio'],[50,'La Cona'],[40,'Porto'],[20,'Acropoli'],[49,'Lungomare'],[27,'Torre Paola'],[14,'Batteria Moresca'],...stops.map(([name],i)=>[100+i,name])];
 const extra=markers.length;
 if(window.interior)markers.push([interior.spot,'⌂ '+interior.title]);
 const pins=markers.map(([id,title],i)=>{
   const el=document.createElement('button');el.className=id>=100?'spot lovePin':'spot';el.textContent=title;
   if(i===extra)el.className='spot private8';
   el.onclick=i===extra?interior.open:()=>flyTo(id);$('spots').append(el);return el
 });
 flyTo=(i,close=true)=>{
  chosen=i;X=landmarks[i][1];Y=landmarks[i][2];mode='custom';
  if(close)scale=i===109?.015:i>=100?.089:.043;
  exploreCard();schedule()
 };
 function schedule(){if(!raf)raf=requestAnimationFrame(paint)}
 function focus(id){
   mode=id;
   if(id==='all'){scale=base;X=500;Y=-31500}
   if(id==='near'){chosen=-1;exploreCard();scale=Math.min(W/2860,(H-92)/2410);X=-140;Y=10630}
   schedule()
 }
 function resize(){
  W=wrap.clientWidth;H=wrap.clientHeight;if(!W||!H)return;
  base=Math.min(W/145000,Math.max(155,H-125)/94000);
  const px=Math.min(2.5,devicePixelRatio||1);cv.width=W*px;cv.height=H*px;
  if(ready){schedule();return}ready=true; if(view&&view.mode==='custom'){({X,Y,scale,mode}=view);scale=Math.max(base,scale);schedule()}else focus(view?.mode||'all')
 }
 function change(m,x=W/2,y=H/2){
   const ns=Math.max(base,Math.min(.24,scale*m));
   X+=(x-W/2)*(1/scale-1/ns);Y+=(y-H/2)*(1/scale-1/ns);
   scale=ns;mode='custom';if(scale<=base)focus('all');schedule()
 }
 function paint(){
  raf=0;if(!W||!H||!wrap.isConnected)return;
  const s=scale,r=s/.010,d=cv.width/W;
  X=Math.min(68500,Math.max(-68800,X));Y=Math.min(15000,Math.max(-81000,Y));view={X,Y,mode,scale};
  const xy=([x,y])=>[W/2+(x-X)*s,H/2+(y-Y)*s];
  ctx.setTransform(d,0,0,d,0,0);
  const blue=ctx.createLinearGradient(0,0,W,H);blue.addColorStop(0,'#83decd');blue.addColorStop(1,'#11799b');
  ctx.fillStyle=blue;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.translate(W/2-X*s,H/2-Y*s);ctx.scale(s,s);
  const stroke=(p,c,w)=>{ctx.strokeStyle=c;ctx.lineWidth=w/s;ctx.stroke(p)};
  const fill=(p,c)=>{ctx.fillStyle=c;ctx.fill(p)};
  ctx.lineJoin=ctx.lineCap='round';
  for(let i=8;i>0;i--)stroke(seaEdge,'rgba(109,234,216,.17)',i*8);
  stroke(seaEdge,'#e1fff6',3);
  ctx.save();ctx.clip(land);fill(land,'#d7e2bb');ctx.imageSmoothingEnabled=true;
  ctx.drawImage(wide,-52250,-80250,126500,100500);ctx.drawImage(terrain,-32625,-18375,70250,38000);ctx.restore();
  stroke(layers.river,'#4ba7bf',1.8);fill(layers.water,'#50abc1');fill(layers.green,'#90bd87');fill(layers.field,'#c7cd9f');fill(layers.sand,'#ffe6ac');
  fill(layers.pier,'#a69b83');stroke(layers.pier,'#e1d6b7',1.45);
  const k=Math.min(5,Math.sqrt(r));
  stroke(layers.small,'#fff7dd',Math.max(.7,23*s));
  stroke(layers.road,'#c1a577',1.95*k);
  stroke(layers.road,'#fff9e3',1.4*k);
  stroke(layers.main,'#aa804e',3.3*k);
  stroke(layers.main,'#fff4c4',2.4*k);
  if(r>1.3)fill(layers.pool,'#51bfd0');
  if(r>2){ctx.save();ctx.translate(5,9);fill(layers.house,'#57432760');ctx.restore()}
  if(s>.0045)fill(layers.house,r>2?'#ce8663':'#bd8462');
  if(r>2)stroke(layers.house,'#a3694b',.5);
  ctx.setLineDash([2.4,3.8].map(x=>x/s));stroke(layers.path,'#805d39ab',.95*k);
  ctx.setLineDash([]);stroke(layers.zei,'#fffae8',1.6*k);
  ctx.setLineDash([5/s,4/s]);stroke(layers.zei,'#97502b',.87*k);ctx.setLineDash([]);
  ctx.restore();
  const used=[];
  function occupy(x,y,w,h){
    if(x-w/2<1||x+w/2>W-1||y-h/2<0||y+h/2>H||used.some(([a,b,c,e])=>Math.abs(x-a)<(w+c)/2+2&&Math.abs(y-b)<(h+e)/2+2))return false;
    used.push([x,y,w,h]);return true
  }
  used.push([W-31,68,58,121],[93,H-30,186,55],[W-73,H-10,146,21],[26,28,52,56]);
  for(let i=0;i<landmarks.length;i++){
    let [x,y]=xy(landmarks[i].slice(1));if(x<0||y<0||x>W||y>H)continue;
    ctx.beginPath();ctx.arc(x,y,s>.018?6:s>.006?4:i>=100?4:2.7,0,Math.PI*2);
    ctx.fillStyle=countAt(i)?'#008867':byPlace[i].id===state.next?'#ffcd31':i>=100?'#bd1766':byPlace[i].side?'#b85026':'#697883';ctx.fill();ctx.strokeStyle='#fff9ce';ctx.lineWidth=1.2;ctx.stroke()
  }
  const [tx,ty]=xy(chosen<0?villaSite:landmarks[chosen].slice(1));
  ctx.beginPath();ctx.arc(tx,ty,10,0,Math.PI*2);ctx.strokeStyle='#074457';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#ffc136';ctx.lineWidth=4;ctx.stroke();if(s<.006)used.push([tx,ty,21,21]);
  if(s>.05){let [vx,vy]=xy(villaSite);ctx.fillStyle='#06384a';ctx.strokeStyle='white';ctx.lineWidth=3;ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.strokeText('⌂ Villa di Cry',vx,vy+22);ctx.fillText('⌂ Villa di Cry',vx,vy+22)}
  const priority=markers.map(([p],i)=>i).sort((a,b)=>Number(markers[b][0]===chosen)-Number(markers[a][0]===chosen));
  for(let j of priority){
    const [x,y]=xy(landmarks[markers[j][0]].slice(1)),el=pins[j],w=el.offsetWidth,h=el.offsetHeight;
    el.style.visibility='hidden';
    if(j===extra&&s<.04)continue;
    el.classList.toggle('now',j!==extra&&markers[j][0]===chosen);
    if(j>=14&&s<.006&&markers[j][0]!==chosen&&![107,109].includes(markers[j][0]))continue;
    if((s>.056&&j===0)||(s<.0055&&[0,10,11,12,13].includes(j)))continue;
    if(x<0||x>W||y<0||y>H)continue;
    const dx=s<.006?({7:-49,8:51,9:28,4:-31,3:0,5:14}[j]||0):0;
    const px=Math.max(w/2+5,Math.min(W-w/2-5,x+dx));
    let dy=j===extra?-64:s<.006&&j===7?-13:s<.006&&j===8?-25:([0,6,9,13].includes(j))?31:-29,py;
    for(const delta of [dy,-dy,dy*1.65,-dy*1.65]){
     if(occupy(px,y+delta,w,h)){py=y+delta;break}
    }
    const ink=j===extra?'#096153':el.classList.contains('now')?'#f68a19':j>=14?'#bd1766':'#063f51';
    if(py!==undefined){
     el.style.left=px+'px';el.style.top=py+'px';el.style.visibility='visible';
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(px,py);ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.stroke();
    }
    ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);ctx.fillStyle=ink;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
  }
  function note(str,lon,lat,size=11,angle=0,color='#344c37',kind=''){
    const [x,y]=xy(geo(lon,lat));ctx.font=(kind==='sea'?'italic 500 ':'650 ')+size+'px '+(kind==='sea'?'Georgia':'system-ui');
    const tw=ctx.measureText(str).width;
    if(!occupy(x,y,Math.abs(Math.cos(angle)*tw)+10,Math.abs(Math.sin(angle)*tw)+size+3))return;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=3;ctx.strokeStyle=kind==='sea'?'#217a9055':'#fffde6e0';ctx.lineJoin='round';ctx.strokeText(str,0,0);
    ctx.fillStyle=color;ctx.fillText(str,0,0);ctx.restore()
  }
  const sea=(str,x,y,f=15)=>note(str,x,y,f,0,'#e3fffc','sea');
  if(s>.056){
    const cave=(lon,lat,str,dir)=>{
      const [x,y]=xy(geo(lon,lat));if(x<1||x>W)return;
      ctx.fillStyle='#15394a';ctx.strokeStyle='#fffded';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,5.5,Math.PI,0);ctx.closePath();ctx.fill();ctx.stroke();
      let px=Math.min(W-39,Math.max(39,x+dir*22));ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#06384a';
      for(const [j,l] of str.entries()){ctx.lineWidth=3;ctx.strokeStyle='#e2f9ef';ctx.strokeText(l,px,y+19+13*j);ctx.fillText(l,px,y+19+13*j)}
    };
    cave(13.0827789,41.2240598,['Grotta delle','Capre'],1);cave(13.080892,41.2237875,['Grotta','dell’Impiso'],-1);
    note('Via Grotta delle Capre',13.08202,41.224475,11,.11);
    note('Via del Faro',13.08162,41.22508,12,.17);
    note('Strada del Sole',13.08167,41.22628,11,.11);
    sea('Mar Tirreno',13.0818,41.22303,17)
  }else if(s<.006){sea('Mar Tirreno',13.134,41.2205,18)}else{
    note('Via del Faro',13.0766,41.22499,11,-.16);
    note('Via Roma',13.09045,41.2381,11,-1.11);
    note('Via Sabaudia',13.08,41.24485,11,.05);
    note('Viale Tittoni',13.0979,41.24191,11,.28);
    note('Viale Europa',13.10869,41.24396,11,-.64);
    note('Le Crocette',13.08254,41.22923,11);
    note('Torre Fico',13.0895,41.2245,11);
    note('Torre Cervia',13.06435,41.22392);
    note('PROMONTORIO',13.0738,41.235,12,-.14,'#265b3a');
    note('Piazza Vittorio Veneto',13.0891,41.2329);
    note('Via XXIV Maggio',13.08543,41.2386,10,-1.5);
    note('Grotta delle Capre',13.08277,41.22406,11);
    sea('Mar Tirreno',13.1024,41.2304,16);
    sea('Golfo di Gaeta',13.113,41.2348);
  }
  const meters=[10,20,50,100,200,500,1000].filter(v=>v*10*s<83).pop()||10;
  ctx.strokeStyle='#fff';ctx.fillStyle='#063746';ctx.lineWidth=3;ctx.textAlign='center';ctx.font='bold 10px sans-serif';
  let len=meters*10*s,txt=meters+' m';const bx=W-12-len,by=H-34;
  ctx.strokeText(txt,bx+len/2,by-6);ctx.fillText(txt,bx+len/2,by-6);ctx.fillRect(bx,by,len,3);ctx.fillStyle='white';ctx.fillRect(bx,by,len/2,2);
  $('minus').disabled=s<=base;$('plus').disabled=s>=.24;
  $('near').classList.toggle('sel',mode==='near');$('all').classList.toggle('sel',mode==='all')
 }
 let presses=new Map(),previous=null;
 function gesture(){
  const p=[...presses.values()],a=p[0],b=p[1]||a;
  return !a?null:[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]
 }
 let tap=null;
 cv.onpointerdown=e=>{tap=presses.size?null:[e.offsetX,e.offsetY];cv.setPointerCapture(e.pointerId);presses.set(e.pointerId,[e.offsetX,e.offsetY]);previous=gesture()};
 cv.onpointerup=cv.onpointercancel=e=>{
   presses.delete(e.pointerId);previous=gesture();
   if(tap&&e.type==='pointerup'){
    let nearest=0,min=Infinity;
    landmarks.forEach(([,x,y],i)=>{const dist=Math.hypot((x-X)*scale+W/2-tap[0],(y-Y)*scale+H/2-tap[1]);if(dist<min){min=dist;nearest=i}});
    const villaDist=Math.hypot((villaSite[0]-X)*scale+W/2-tap[0],(villaSite[1]-Y)*scale+H/2-tap[1]);
    if(villaDist<18&&villaDist<min){estate();return}
    if(min<32)flyTo(nearest,scale<.011)
   }
   tap=null
 };
 cv.onpointermove=e=>{
   if(!presses.has(e.pointerId)||!previous)return;
   if(tap&&Math.hypot(e.offsetX-tap[0],e.offsetY-tap[1])<7)return;tap=null;
   presses.set(e.pointerId,[e.offsetX,e.offsetY]);const p=gesture();
   X-=(p[0]-previous[0])/scale;Y-=(p[1]-previous[1])/scale;mode='custom';
   if(previous[2]&&p[2])change(p[2]/previous[2],p[0],p[1]);
   previous=p;schedule()
 };
 cv.onwheel=e=>{e.preventDefault();change(e.deltaY<0?1.35:1/1.35,e.offsetX,e.offsetY)};
 
 $('all').onclick=()=>focus('all');$('near').onclick=()=>focus('near');
 $('plus').onclick=()=>change(1.7);$('minus').onclick=()=>change(1/1.7);
 const obs=new ResizeObserver(resize);obs.observe(wrap);resize();stopAtlas=()=>{obs.disconnect();cancelAnimationFrame(raf)}
}
