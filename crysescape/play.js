'use strict';
const $=id=>document.getElementById(id);
if(location.hash)history.replaceState(null,'','./');
const stages=[
  ['Via del Faro','Apri il cancello','«Oddio… e adesso da dove comincio?» La chiave gira a fatica. Raccogli le prime gemme per liberare la serratura.',50,8,14,{0:6},'Il cancello si apre. Dal vialetto si vede la fontana, asciutta da anni.'],
  ['La Cona','Riaccendi la fontana','Cry scende a La Cona. In una bottega trova i ricambi per far tornare l’acqua nel cortile.',52,14,16,{1:9},'Dal centro della fontana sale un piccolo getto. Cry sente di nuovo il rumore dell’acqua.'],
  ['Paese vecchio','Illumina la terrazza','Tra i vicoli del borgo, Cry trova le lucine della foto di una vecchia festa in terrazza.',61,32,18,{2:8,0:6},'Una fila di luci dorate si accende sul pergolato. Adesso manca solo una bella tavolata.'],
  ['La villa','Riempi la piscina','Sotto le foglie c’è ancora il mosaico azzurro. Aiuta Cry a ripulirlo e riaprire l’acqua.',15,47,19,{1:10,3:9},'La piscina torna turchese. Da qui si vede una scala nascosta tra le agavi.'],
  ['Il faro','Segna la discesa al mare','Al tramonto il sentiero si vede appena. Trova le lanterne per illuminare i gradini fino alla spiaggia.',49,69,24,{0:11,4:9},'Le lanterne si accendono fino alla caletta. In fondo c’è un gozzo da rimettere in mare.'],
  ['Il porto','Rimetti in mare il gozzo','Al porto Cry recupera due remi e una cima. Manca solo una mano di vernice per tornare a navigare.',70,83,26,{3:10,2:9,1:7},'Il gozzo è di nuovo in acqua. Dal mare Cry guarda le luci della villa. «Domy, vieni a vedere!»']
];
const limit=stages.length*2;
let step=0,atlas=false,zoomed=false,active=0,playing=false,practice=false,busy=false;
const saved='circeo-progress-1';
function local(){try{return Math.max(0,Math.min(limit,parseInt(localStorage.getItem(saved))||0))}catch{return 0}}
function keep(){try{localStorage.setItem(saved,step)}catch{}}
function notify(text){$('notice').textContent=text;$('notice').hidden=false;clearTimeout(notify.timeout);notify.timeout=setTimeout(()=>$('notice').hidden=true,3600)}
async function sync(write){
  let res=await fetch('index.php?progress=1',{...(write?{method:'POST',headers:{'X-Cry':'1'},body:new URLSearchParams({step})}:{}),signal:AbortSignal.timeout(6000)});
  if(!res.ok)throw Error('offline');
  let data=await res.json();
  if(!Number.isInteger(data.step)||data.step>limit)throw Error('data');
  return data.step
}
async function load(){
  step=local();
  try{const cloud=await sync(false);if(cloud<step)await sync(true);step=Math.max(step,cloud);keep()}
  catch{notify('Salvataggio sul dispositivo. Riproverò a collegarmi.')}
  $('start').disabled=false
}
load();
function advance(n){step=Math.min(limit,Math.max(step,n));keep();sync(true).catch(()=>notify('Progresso locale. Sincronizzo alla prossima apertura.'))}
function show(id){for(let el of document.querySelectorAll('section'))el.hidden=el.id!==id}
function dialog(title,description,ok,action,alt,cancel,icon=''){
  const d=$('popup');d.innerHTML='<div class="trophy">'+icon+'</div><h2>'+title+'</h2><p>'+description+'</p><button class="go">'+ok+'</button>'+(alt?'<button class="exit">'+alt+'</button>':'');
  d.querySelector('button').onclick=()=>{d.close();action()};
  if(alt)d.querySelector('.exit').onclick=()=>{d.close();cancel()};
  d.oncancel=e=>{e.preventDefault();if(alt){d.close();cancel()}};
  d.showModal()
}
$('start').onclick=()=>{atlas=false;garden()};
document.querySelector('#garden .back').onclick=()=>{if(atlas){atlas=false;garden()}else show('home')};
$('travel').onclick=()=>{atlas=!atlas;garden()};
$('zoom').onclick=()=>{zoomed=!zoomed;setZoom()};
function setZoom(){
  let [, , ,x,y]=stages[Math.min(stages.length-1,Math.floor(step/2))];
  $('estate').style.transformOrigin=x+'% '+y+'%';
  $('estate').style.transform=zoomed?'scale(1.65)':'none';$('zoom').textContent=zoomed?'−':'＋';
  $('zoom').setAttribute('aria-label',zoomed?'Riduci mappa':'Ingrandisci mappa')
}
const lights=points=>points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="13" fill="#ffb534" opacity=".55"/><circle cx="'+x+'" cy="'+y+'" r="5" fill="#fffaca"/>').join('');
const fixes=[
  '<path d="M473 101Q514 65 561 99V153L463 159Z" fill="#bcb29a"/><path d="M473 100L488 82H551L561 100" fill="#817e64"/><path d="M468 99L488 78V136L468 158ZM562 99L545 78V134L562 155Z" fill="#273531" stroke="#75522d" stroke-width="4"/>',
  '<ellipse cx="535" cy="214" rx="70" ry="15" fill="#61d6d7" opacity=".75"/><path d="M535 189Q506 145 478 215M535 189Q557 145 592 212M535 185V143" fill="none" stroke="#e1ffff" stroke-width="4"/>',
  '<path d="M531 446Q579 497 613 457Q649 500 693 452" fill="none" stroke="#463222" stroke-width="3"/>'+lights([[534,449],[548,462],[565,471],[582,473],[599,469],[614,458],[632,471],[652,476],[673,469],[693,451]]),
  '<path d="M12 746L131 665L271 686L163 794L12 766Z" fill="#29d0d5" opacity=".68"/><path d="M109 702q19 8 45 4t54 4M60 750q28 -5 54 4t65 0M115 734q25 5 64 0" fill="none" stroke="#baf8ed" stroke-width="4"/>',
  lights([[550,862],[430,934],[550,1006],[385,1108],[473,1181],[394,1230],[465,1293]]),
  '<g transform="translate(689,1394) rotate(-17)"><ellipse rx="87" ry="35" fill="#066a77" opacity=".6"/><path d="M-76 0Q-48 61 73 4Q0 -46 -76 0Z" fill="#c8833d" stroke="#fffbc9" stroke-width="8"/><path d="M-39 -8V16M-6 -15V17M27 -12V13" stroke="#703f28" stroke-width="7"/></g>'
];
const route=[[48,18],[76,12],[70,28],[35,29],[17,39],[76,44]];
const names=['Via del Faro','La Cona','Paese vecchio','Villa','Faro','Porto'];
function landmarks(){
 const pine='<path fill="#775439" d="M-2 0h4v22h-4z"/><path fill="#397759" d="M-21 0Q-25-14 0-17Q25-14 21 0Q16 7 0 3Q-18 7-21 0"/><path fill="#679845" d="M-21-5Q-10-24 13-13L6-8Z"/>';
 const townHouse='<path fill="#ffe4ad" stroke="#92522a" d="M-15 0V-21H15V0Z"/><path fill="#bb5e36" d="M-19-20L-9-29H9L19-20Z"/><path fill="#136565" d="M-10-15h5v8h-5zM5-15h5v8H5zM-2-9h5v9h-5z"/>';
 const buildings=[[92,200,1.3],[126,191,1.6],[160,203,1],[259,197,.8],[281,188,1.4],[311,193,.8],[348,139,.8],[318,146,.95],[289,145,.7],[343,285,.75]];
 const trees=[[20,182],[42,196],[60,146],[97,96],[19,285],[224,286],[188,328],[134,307],[45,352],[369,216],[218,67]];
 return '<g>'+trees.map(([x,y])=>'<g transform="translate('+x+' '+y+') scale(.68)">'+pine+'</g>').join('')+buildings.map(([x,y,k])=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+townHouse+'</g>').join('')+
 '<path fill="#fff7df" stroke="#a7976b" d="M57 279L61 235H75L79 279Z"/><path fill="#c14d2c" d="M55 232L68 222 81 232Z M57 234H79V239H57Z M59 250H77V258H59Z"/><path fill="#ffd653" d="M62 233H74V236H62Z"/><path fill="#fff2c6" d="M319 389H359L348 396H326Z M338 384V357L322 384Z M341 384V364L355 384Z"/><path fill="none" stroke="#d6fff5" stroke-width="2" d="M309 400q16 4 25 0t21 0t20 0M97 439q12 4 20 0t20 0M261 444q15 4 25 0t25 0M130 391q13 4 22 0t18 0"/><g stroke="#edb48a" stroke-width="6"><path d="M248 377l21 24m-10-10 10-10"/></g></g>'
}
function town(){
  return '<svg viewBox="0 0 400 780" preserveAspectRatio="none" aria-hidden="true"><rect width="400" height="780" fill="#5bbec4"/><path fill="#8ad6cb" d="M0 0H400V297Q317 286 298 365T109 421L0 385Z"/><path fill="#e7d4a0" stroke="#ffedc8" stroke-width="9" d="M0 0H400V273Q332 277 300 330T125 405L0 359Z"/><path fill="#9ab879" d="M0 95Q118 40 251 158T148 342L0 323Z"/><path fill="none" stroke="#ffffdb" stroke-width="12" d="M70 304Q159 260 132 223T193 140Q243 60 304 94T285 210Q237 250 305 342"/><path fill="none" stroke="#c28b4b" stroke-dasharray="4 7" stroke-width="3" d="M70 304Q159 260 132 223T193 140Q243 60 304 94T285 210Q237 250 305 342"/><text x="169" y="406" fill="#066471" font-size="16" font-family="Georgia" font-style="italic">Mar Tirreno</text>'+landmarks()+'</svg>'
}
function garden(){
  show('garden');playing=false;busy=false;zoomed=false;setZoom();
  const i=Math.floor(step/2),won=step%2,done=step===limit,high=!atlas&&i>=4;
  $('progress').textContent='Villa  ·  '+i+' / '+stages.length+'    ★ '+won;
  $('atlas').hidden=!atlas;$('estate').hidden=atlas;$('zoom').style.visibility=atlas?'hidden':'visible';
  $('changes').innerHTML='<svg viewBox="0 0 1024 1536" preserveAspectRatio="none">'+fixes.slice(0,i).join('')+'</svg>';
  $('atlas').innerHTML=atlas?town():'';
  $('travel').textContent=atlas?'Torna alla villa':'Mappa del Circeo';
  $('travel').classList.toggle('above',!high);
  $('mission').classList.toggle('high',high);
  const target=atlas?$('atlas'):$('marks');$('marks').replaceChildren();
  stages.forEach((s,n)=>{
    const [x,y]=atlas?route[n]:s.slice(3,5);if(!atlas&&n<i)return;
    const pin=document.createElement('button');pin.className='pin '+(n<i?'done':n===i?'current':'');
    pin.style.left=x+'%';pin.style.top=y+'%';
    pin.textContent=(n<i?'✓':n+1)+(atlas?' '+names[n]:'');
    pin.setAttribute('aria-label',s[1]);pin.onclick=()=>{
      if(n===i)return mainAction();
      if(n>i)return dialog(s[1],s[0]+' · Completa prima la missione '+(i+1)+'.','Va bene',()=>{});
      dialog(s[1],s[7],'Rigioca',()=>begin(n,true),'Torna alla mappa',()=>{},'✓')
    };target.append(pin)
  });
  const a=stages[i];
  $('mission').innerHTML=done?'<small>CAPITOLO COMPLETATO</small><h2>Una sera al Circeo</h2><p>La villa si è risvegliata. Puoi rigiocare le sei missioni toccando i luoghi sulla mappa.</p><button class="go">Torna alla copertina</button>':
    '<small>'+a[0].toUpperCase()+' · MISSIONE '+(i+1)+'</small><h2>'+a[1]+'</h2><p>'+(won?'Hai guadagnato una stella. Usala per completare il lavoro.':a[2])+'</p><button class="go">'+(won?'Usa 1 ★':'Gioca il livello '+(i+1))+'</button>';
  function mainAction(){
    if(done)return show('home');
    if(!won)return begin(i,false);
    advance(2*i+2);atlas=false;garden();
    dialog('Lavoro completato!',a[7],i===stages.length-1?'Guarda la villa':'Prossima missione',()=>{},null,null,'★')
  }
  $('mission').querySelector('button').onclick=mainAction
}
const gems=[
  ['oro','#fff8a8','#ffb40a','#ae5503','M25 2L47 20 25 48 3 20Z','M14 19L25 10 36 19 25 36Z'],
  ['azzurra','#a5faff','#20a6ff','#124bac','M14 3H36L47 14V36L36 47H14L3 36V14Z','M15 14H35V35H15Z'],
  ['rosa','#ffc0df','#ff347a','#a00b47','M25 46C21 42 1 29 2 16C3 3 17 -1 25 10C34 -1 48 3 48 16C49 28 31 42 25 46Z','M25 36L12 21 15 13 25 18 35 13 38 21Z'],
  ['verde','#eaff94','#6fd539','#08714b','M25 2L48 42Q25 50 2 42Z','M25 14L37 36H13Z'],
  ['viola','#f9ccff','#b66aff','#5c1aaa','M25 2L45 13V37L25 48 5 37V13Z','M25 11L37 18V32L25 39 13 32V18Z']
];
function jewel(t){
 const [,light,mid,deep,path,inside]=gems[t];
 return '<svg viewBox="0 0 50 50" aria-hidden="true"><path d="'+path+'" stroke="'+deep+'" fill="'+deep+'" stroke-width="2.8" stroke-linejoin="round"/><path d="'+path+'" fill="'+mid+'" transform="translate(2 1) scale(.92 .86)"/><path d="'+inside+'" fill="'+light+'" opacity=".65"/><path d="M25 3L6 20 23 14 43 20Z" fill="white" opacity=".22"/><ellipse cx="17" cy="15" rx="5" ry="2.5" transform="rotate(-32 17 15)" fill="#fff" opacity=".9"/></svg>'
}
let cells=[],goals={},moves=0,selected=-1,down=null;
const rnd=()=>Math.floor(Math.random()*5),adj=(a,b)=>a>=0&&b>=0&&a<49&&b<49&&Math.abs(a%7-b%7)+Math.abs(Math.floor(a/7)-Math.floor(b/7))===1;
function swap(a,b){[cells[a],cells[b]]=[cells[b],cells[a]]}
function lines(){
 let found=new Set();
 for(let i=0;i<49;i++)for(let d of [1,7]){
   if((d===1&&i%7>4)||i+2*d>48)continue;
   if(cells[i]===cells[i+d]&&cells[i]===cells[i+2*d]){found.add(i);found.add(i+d);found.add(i+2*d)}
 }
 return [...found]
}
function hint(){
 let pair=null,best=0;
 for(let a=0;a<49;a++)for(const b of [a+1,a+7])if(adj(a,b)){
   swap(a,b);const score=lines().reduce((s,k)=>s+(goals[cells[k]]>0?5:1),0);swap(a,b);
   if(score>best){best=score;pair=[a,b]}
 }
 return pair
}
function deal(){
 do{
  cells=[];
  for(let i=0;i<49;i++){let t;do{t=rnd()}while(i%7>=2&&cells[i-1]===t&&cells[i-2]===t||i>=14&&cells[i-7]===t&&cells[i-14]===t);cells.push(t)}
 }while(!hint())
}
function begin(i,replay){
 active=i;practice=replay;playing=true;busy=false;selected=-1;down=null;
 const m=stages[i];moves=m[5];goals={...m[6]};deal();
 $('level').textContent='Livello '+(i+1)+' · '+m[0];
 $('tip').textContent='Scambia due gemme vicine per allinearne almeno tre uguali.';
 show('puzzle');draw()
}
function draw(){
 $('moves').textContent=moves;
 $('goals').innerHTML=Object.keys(goals).map(t=>'<span aria-label="'+gems[t][0]+' '+goals[t]+'">'+jewel(t)+(goals[t]||'✓')+'</span>').join('');
 $('grid').innerHTML=cells.map((t,i)=>'<button data-idx="'+i+'" aria-label="Gemma '+gems[t][0]+', riga '+(1+Math.floor(i/7))+', colonna '+(i%7+1)+'" class="tile">'+jewel(t)+'</button>').join('');
}
function tile(n){return $('grid').children[n]}
function clearChoice(){selected=-1;for(let el of $('grid').children)el.className='tile'}
function choose(i){
 if(busy||!playing)return;
 if(adj(selected,i)){attempt(selected,i);return}
 let deselect=selected===i;clearChoice();if(!deselect){selected=i;tile(i).classList.add('selected')}
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function glide(a,b){
 const dx=(b%7-a%7)*100,dy=(Math.floor(b/7)-Math.floor(a/7))*100;
 for(let [i,k] of [[a,1],[b,-1]])tile(i).animate([{transform:'none'},{transform:'translate('+k*dx+'%,'+k*dy+'%)'}],{duration:145,fill:'forwards'});
 await wait(146);swap(a,b);draw()
}
async function attempt(a,b){
 if(busy||!playing||!adj(a,b))return;
 busy=true;clearChoice();down=null;
 await glide(a,b);let hits=lines();
 if(!hits.length){await glide(a,b);$('tip').textContent='Qui manca una terza gemma. Hai ancora tutte le tue mosse.';busy=false;return}
 moves--;let combo=0;
 while(hits.length){
   combo++;$('tip').textContent=combo>1?'Cascata × '+combo+'!':'Ottimo, '+hits.length+' gemme!';
   for(const i of hits){tile(i).classList.add('pop');const t=cells[i];if(goals[t]>0)goals[t]--;cells[i]=-1}
   await wait(215);
   const shift=[];
   for(let c=0;c<7;c++){
    let bottom=c+42;
    for(let i=bottom;i>=0;i-=7)if(cells[i]>=0){shift[bottom]=(bottom-i)/7;cells[bottom]=cells[i];bottom-=7}
    const gap=Math.floor(bottom/7)+1;
    for(;bottom>=0;bottom-=7){shift[bottom]=gap;cells[bottom]=rnd()}
   }
   draw();shift.forEach((v,i)=>{if(v)tile(i).animate([{transform:'translateY(-'+100*v+'%)',opacity:.3},{transform:'none',opacity:1}],{duration:200,easing:'ease-out'})});
   await wait(220);hits=lines()
 }
 busy=false;
 if(Object.values(goals).every(v=>v===0)){
   playing=false;if(!practice)advance(2*active+1);
   dialog(practice?'Livello superato!':'Una stella per Cry!',practice?'Hai rigiocato la missione. I tuoi progressi sono al sicuro.':'Ora puoi completare il lavoro alla villa.',practice?'Torna alla villa':'Vai alla missione',()=>{atlas=false;garden()},null,null,'★')
 }else if(moves===0){
   playing=false;dialog('Mosse finite','Puoi riprovare subito. I lavori già completati restano al loro posto.','Riprova',()=>begin(active,practice),'Torna alla villa',garden)
 }else if(!hint()){deal();draw();$('tip').textContent='Nessuno scambio possibile. Ho rimescolato le gemme.'}
 else $('tip').textContent='Raccogli le gemme indicate in alto.'
}
const grid=$('grid');
grid.onpointerdown=e=>{
 const b=e.target.closest('.tile');if(!b||busy||!e.isPrimary)return;
 down={i:Number(b.dataset.idx),x:e.clientX,y:e.clientY,id:e.pointerId};
 grid.setPointerCapture(e.pointerId)
};
grid.onpointercancel=()=>{down=null};
grid.onpointerup=e=>{
 if(!down||e.pointerId!==down.id||busy)return;
 const {x,y,i}=down;down=null;let dx=e.clientX-x,dy=e.clientY-y;
 if(Math.max(Math.abs(dx),Math.abs(dy))<grid.clientWidth/18)choose(i);
 else attempt(i,i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*7))
};
grid.onclick=e=>{if(e.detail===0&&e.target.closest('.tile'))choose(Number(e.target.closest('.tile').dataset.idx))};
$('hint').onclick=()=>{
 if(busy||!playing)return;
 clearChoice();const pair=hint();if(pair)pair.forEach(i=>tile(i).classList.add('suggest'));
 $('tip').textContent='Scambia le due gemme evidenziate.'
};
$('help').onclick=()=>{if(!busy)dialog('Come si gioca','Tocca due gemme vicine o trascina una gemma di una casella. Allineane almeno tre dello stesso colore, in verticale o in orizzontale. In alto vedi quante ne mancano. Le cascate sono gratis.','Ho capito',()=>{})};
document.querySelector('#puzzle .back').onclick=()=>{if(!busy)dialog('Tornare alla villa?','Al tuo ritorno ricomincerai questo livello. Le missioni concluse sono già salvate.','Torna alla villa',garden,'Continua a giocare',()=>{})};
