'use strict';
const $=id=>document.getElementById(id);
const directMap=new URLSearchParams(location.search).get('vista')==='mappa';
if(location.hash)history.replaceState(null,'',location.pathname+location.search);
const stages=[
 ['La villa','Apri il cancello','Il cancello della villa è incastrato. Sotto le foglie si intravede il binario dell’anta scorrevole.',50,8,2,'Rimosse le foglie e pulita la guida, la chiave gira e il cancello scorre. Dal vialetto si vede la fontana asciutta.'],
 ['La Cona','Ripara la fontana','Dal raccordo della fontana gocciola acqua. Cry porta la vecchia guarnizione a La Cona, in zona Viale Tittoni.',52,14,3,'Il ricambio combacia. Dopo la prova di tenuta, la fontana riprende a zampillare.'],
 ['Paese vecchio','Una sera in terrazza','In Piazza Vittorio Veneto, Domy mostra a Cry la foto della loro tavolata. Quante luci serviranno per ricrearla?',61,32,3,'Il pergolato è illuminato proprio come nella foto. Domy ha già scelto il suo posto.'],
 ['La villa','Recupera il mosaico','Le foglie nascondono alcune tessere rotte. Cry organizza il ripristino della piscina prima del riempimento.',15,47,4,'Riparata la vasca, il mosaico torna a brillare sott’acqua. Dalla terrazza si vede la scogliera.'],
 ['Capo Circeo','Luci sul sentiero','Di ritorno dal faro lungo Via del Faro, Cry sceglie come illuminare i gradini del giardino verso il mare.',49,69,4,'Le lanterne segnano la scala della villa. Ora si vede anche la vecchia rimessa.'],
 ['Il porto','Il ritorno del gozzo','Alla darsena, in fondo a Via Ammiraglio Bergamini, il cantiere prepara il gozzo per il varo.',70,83,5,'Dal mare Cry guarda la villa accesa. «Domy, vieni a vedere!»']
];
const workOrders=[
 ['Qual è l’ordine dei lavori per riaprire il cancello?','Raccogli le foglie','Pulisci la guida scoperta','Prova lo scorrimento'],
 ['La guarnizione ha un diametro esterno di 24 mm e uno spessore di 3 mm per lato. Le confezioni indicano diametro interno × spessore. Quale scegli?','18 × 3 mm','18 × 2 mm','20 × 3 mm'],
 ['Il pergolato misura 6 × 4 m. Lascia libero un lato corto e aggiungi 2 m di cavo. Quale lunghezza serve?','18 m','16 m','22 m'],
 ['Metti in ordine gli interventi della squadra.','Pulisci e individua i danni','Sostituisci le tessere rotte','Attendi la presa e verifica la tenuta'],
 ['Lungo i 36 m della discesa serve una lanterna ogni 4 m, estremi inclusi. Tre lanterne funzionano ancora. Quante ne ordini?','7 lanterne','6 lanterne','8 lanterne'],
 ['Ordina le fasi del lavoro del cantiere.','Ispeziona lo scafo a secco','Ripara e rifinisci lo scafo','Dopo il collaudo, organizza il varo']
];
function doWork(i,finish){
 const [title,...parts]=workOrders[i],seq=[0,3,5].includes(i),d=$('popup');
 let next=0;
 d.innerHTML='<small>'+stages[i][0]+'</small><h2>'+stages[i][1]+'</h2><p></p><div id="worklist"></div><small id="feedback" aria-live="polite"></small><button class="exit">Torna più tardi</button>';
 d.querySelector('p').textContent=title;
 d.oncancel=null;
 d.querySelector('.exit').onclick=()=>d.close();
 let order=[1,0,2];for(let j=2;j>0;j--){let k=Math.floor(Math.random()*(j+1));[order[k],order[j]]=[order[j],order[k]]}
 if(seq&&order.join('')==='012')order.reverse();
 for(let n of order){
  const btn=document.createElement('button');btn.textContent=parts[n];$('worklist').append(btn);
  btn.onclick=()=>{
   if(n!==next){btn.classList.add('miss');$('feedback').textContent=seq?'Prima serve un altro passaggio.':'Ricontrolla le misure e riprova.';return}
   btn.disabled=true;btn.classList.remove('miss');btn.textContent=(n+1)+' · '+parts[n]+' ✓';$('feedback').textContent='';
   if(!seq||++next===3){d.close();finish()}
  }
 }
 d.showModal()
}
const checkpoints=[0],totals=[0];
for(const a of stages){checkpoints.push(checkpoints.at(-1)+a[5]+1);totals.push(totals.at(-1)+a[5])}
const limit=checkpoints.at(-1);
const saved='circeo-pro-1';
const legacy=v=>checkpoints[Math.floor(v/2)]+v%2;
let step=0,atlas=false,zoomed=false,active=0,playing=false,practice=false,busy=false,levelIndex=0;
function local(){try{const old=Number(localStorage.getItem('circeo-progress-1'));return Math.max(0,Math.min(limit,parseInt(localStorage.getItem(saved))||0),Number.isInteger(old)&&old>=0&&old<=12?legacy(old):0)}catch{return 0}}
function chapter(){return checkpoints.filter(n=>step>=n).length-1}
function keep(){try{localStorage.setItem(saved,step)}catch{}}
function notify(text){$('notice').textContent=text;$('notice').hidden=false;clearTimeout(notify.timeout);notify.timeout=setTimeout(()=>$('notice').hidden=true,3600)}
async function sync(write){
  let res=await fetch('index.php?progress=2',{...(write?{method:'POST',headers:{'X-Cry':'1'},body:new URLSearchParams({step})}:{}),signal:AbortSignal.timeout(6000)});
  if(!res.ok)throw Error('offline');
  let data=await res.json();
  if(!Number.isInteger(data.step)||data.step>limit)throw Error('data');
  return data.step
}
async function load(){
  step=local();
  try{const cloud=await sync(false);if(cloud<step)await sync(true);step=Math.max(step,cloud);keep()}
  catch{notify('Salvataggio sul dispositivo. Riproverò a collegarmi.')}
  resumeLabel();
  $('start').disabled=$('openAtlas').disabled=false;
  if(directMap){atlas=true;garden();history.replaceState(null,'',location.pathname+'?v=3')}
}
function resumeLabel(){
  const i=chapter(),stars=step-i;
  $('resume').textContent=step===limit?'Capitolo completato':stars===totals[i+1]?'Completa il lavoro '+(i+1)+'/6':'Livello '+(stars+1)+' di 21'
}
function advance(n){step=Math.min(limit,Math.max(step,n));keep();resumeLabel();sync(true).catch(()=>notify('Progresso locale. Sincronizzo alla prossima apertura.'))}
function show(id){for(let el of document.querySelectorAll('section'))el.hidden=el.id!==id}
function dialog(title,description,ok,action,alt,cancel,icon=''){
  const d=$('popup');d.innerHTML='<div class="trophy">'+icon+'</div><h2>'+title+'</h2><p>'+description+'</p><button class="go">'+ok+'</button>'+(alt?'<button class="exit">'+alt+'</button>':'');
  d.querySelector('button').onclick=()=>{d.close();action()};
  if(alt)d.querySelector('.exit').onclick=()=>{d.close();cancel()};
  d.oncancel=e=>{e.preventDefault();if(alt){d.close();cancel()}};
  d.showModal()
}
$('openAtlas').onclick=()=>{atlas=true;garden()};
$('start').onclick=()=>{atlas=false;garden()};
document.querySelector('#garden .back').onclick=()=>{if(atlas){atlas=false;garden()}else show('home')};
$('travel').onclick=()=>{atlas=!atlas;garden()};
$('zoom').onclick=()=>{zoomed=!zoomed;setZoom()};
function setZoom(){
  let [, , ,x,y]=stages[Math.min(stages.length-1,chapter())];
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
function garden(){
  show('garden');playing=false;busy=false;zoomed=false;setZoom();stopAtlas();
  const i=chapter(),done=step===limit,won=step-checkpoints[i],high=!atlas&&i>=4;
  const a=stages[i],ready=!done&&won===a[5];
  $('garden').classList.toggle('cartography',atlas);
  $('progress').textContent=atlas?'Circeo Pro · '+i+'/6':'Villa Pro · '+i+'/6   ★ '+won;
  $('atlas').hidden=!atlas;$('estate').hidden=atlas;$('zoom').style.visibility=atlas?'hidden':'visible';
  $('changes').innerHTML='<svg viewBox="0 0 1024 1536" preserveAspectRatio="none">'+fixes.slice(0,i).join('')+'</svg>';
  $('atlas').replaceChildren();$('marks').replaceChildren();
  $('travel').textContent=atlas?'Torna alla villa':'Mappa del Circeo';
  $('travel').classList.toggle('above',!high);$('mission').classList.toggle('high',high);
  function visit(n){
    const s=stages[n];
    if(n===i)return mainAction();
    if(n>i)return dialog(s[1],s[0]+' · Completa prima la missione '+(i+1)+'.','Va bene',()=>{});
    const d=$('popup');
    d.innerHTML='<small>RIGIOCA SENZA SPENDERE STELLE</small><h2>'+s[1]+'</h2><p>'+s[6]+'</p><div id="worklist"></div><button class="exit">Torna alla mappa</button>';
    for(let l=totals[n];l<totals[n+1];l++){
     const btn=document.createElement('button');btn.textContent='Livello '+(l+1)+' · '+levels[l][0]+' mosse';
     btn.onclick=()=>{d.close();begin(n,true,l)};$('worklist').append(btn)
    }
    d.querySelector('.exit').onclick=()=>d.close();d.oncancel=null;d.showModal()
  }
  if(!atlas)stages.forEach((s,n)=>{
    if(n<i)return;
    const pin=document.createElement('button');pin.className='pin '+(n===i?'current':'');
    pin.style.left=s[3]+'%';pin.style.top=s[4]+'%';
    pin.textContent=n+1;pin.setAttribute('aria-label',s[1]);pin.onclick=()=>visit(n);$('marks').append(pin)
  });
  $('mission').innerHTML=done?'<small>CAPITOLO COMPLETATO</small><h2>Una sera al Circeo</h2><p>Tocca un luogo sulla mappa per rigiocare i suoi livelli.</p><button class="go">Torna alla copertina</button>':
    '<small>'+a[0].toUpperCase()+' · '+won+' / '+a[5]+' ★</small><h2>'+a[1]+'</h2><p>'+a[2]+'</p><button class="go">'+(ready?'Completa il lavoro · '+won+' ★':'Gioca il livello '+(totals[i]+won+1))+'</button>';
  function mainAction(){
    if(done)return show('home');
    if(!ready)return begin(i,false,totals[i]+won);
    doWork(i,()=>{
      advance(checkpoints[i+1]);atlas=false;garden();
      dialog('Lavoro completato!',a[6],i===stages.length-1?'Guarda la villa':'Prossima missione',()=>{},null,null,'★')
    })
  }
  $('mission').querySelector('button').onclick=mainAction;
  if(atlas)mountAtlas($('atlas'),i,visit)
}
const gems=[
  ['oro','#fff8a8','#ffb40a','#ae5503','M25 2L47 20 25 48 3 20Z','M14 19L25 10 36 19 25 36Z'],
  ['azzurra','#a5faff','#20a6ff','#124bac','M14 3H36L47 14V36L36 47H14L3 36V14Z','M15 14H35V35H15Z'],
  ['rosa','#ffc0df','#ff347a','#a00b47','M25 46C21 42 1 29 2 16C3 3 17 -1 25 10C34 -1 48 3 48 16C49 28 31 42 25 46Z','M25 36L12 21 15 13 25 18 35 13 38 21Z'],
  ['verde','#eaff94','#6fd539','#08714b','M25 2L48 42Q25 50 2 42Z','M25 14L37 36H13Z'],
  ['rossa','#ffdab8','#ff5e30','#b21c18','M25 1L48 19 39 45H11L2 19Z','M25 12L37 22 32 36H18L13 22Z'],
  ['viola','#f9ccff','#b66aff','#5c1aaa','M25 2L45 13V37L25 48 5 37V13Z','M25 11L37 18V32L25 39 13 32V18Z']
];
function jewel(t){
 const [,light,mid,deep,path,inside]=gems[t];
 return '<svg viewBox="0 0 50 50" aria-hidden="true"><path d="'+path+'" stroke="'+deep+'" fill="'+deep+'" stroke-width="2.8" stroke-linejoin="round"/><path d="'+path+'" fill="'+mid+'" transform="translate(2 1) scale(.92 .86)"/><path d="'+inside+'" fill="'+light+'" opacity=".65"/><path d="M25 3L6 20 23 14 43 20Z" fill="white" opacity=".22"/><ellipse cx="17" cy="15" rx="5" ry="2.5" transform="rotate(-32 17 15)" fill="#fff" opacity=".9"/></svg>'
}
// Fixed seeds keep the same starting challenge after a retry.
const levels=[
 [18,13,11,0,5,0],[18,12,12,0,7,0],
 [19,14,12,0,8,1],[20,12,10,8,8,1],[20,14,13,0,9,2],
 [20,15,12,0,8,2],[20,12,11,9,10,2],[21,13,12,10,10,3],
 [21,15,14,0,12,2],[21,13,13,10,12,3],[21,15,14,11,12,3],[22,14,14,12,13,4],
 [21,17,15,0,14,4],[22,14,13,12,14,4],[22,16,14,12,15,5],[23,16,15,13,16,5],
 [23,17,16,0,17,5],[22,17,14,13,16,6],[23,17,16,13,16,7],[24,18,16,14,18,7],[24,19,17,15,19,8]
];
const seeds=[11117,11502,11742,11837,12193,12114,12789,12536,13037,13190,13227,13496,13736,14092,14071,14340,15885,15371,15756,15416,15337];
let cells=[],goals={},moves=0,selected=-1,down=null,ice=[],seed=0;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const rnd=()=>Math.floor(random()*6),adj=(a,b)=>a>=0&&b>=0&&a<49&&b<49&&Math.abs(a%7-b%7)+Math.abs(Math.floor(a/7)-Math.floor(b/7))===1;
function swap(a,b){[cells[a],cells[b]]=[cells[b],cells[a]]}
function lines(){
 const set=new Set();
 for(let i=0;i<49;i++)for(const d of [1,7]){
   if((d===1&&i%7>4)||i+2*d>48||cells[i]!==cells[i+d]||cells[i]!==cells[i+2*d])continue;
   if((d===7||i%7)&&cells[i-d]===cells[i])continue;
   let end=i,max=d===1?i+6-i%7:48;
   while(end<=max&&cells[end]===cells[i]){set.add(end);end+=d}
   const size=(end-i)/d;
   if(size>=5){for(let j=0;j<49;j++)if(cells[j]===cells[i])set.add(j)}
   else if(size===4)for(let j=i;j<=max;j+=d)set.add(j);
   if(size===4)for(let j=i-d;j>=0&&(d===7||Math.floor(i/7)===Math.floor(j/7));j-=d)set.add(j)
 }
 return [...set]
}
function possible(){
 for(let a=0;a<49;a++)for(const b of [a+1,a+7])if(adj(a,b)){
   swap(a,b);const ok=lines().length;swap(a,b);if(ok)return true
 }
 return false
}
function deal(){
 do{
  cells=[];
  for(let i=0;i<49;i++){let t;do{t=rnd()}while(i%7>=2&&cells[i-1]===t&&cells[i-2]===t||i>=14&&cells[i-7]===t&&cells[i-14]===t);cells.push(t)}
 }while(!possible())
}
function setup(l){
 const [turns,a,b,c,count,double]=levels[l];seed=seeds[l];moves=turns;goals={[l%6]:a,[(l+2)%6]:b};if(c)goals[(l+4)%6]=c;
 const slots=Array.from({length:49},(_,j)=>j);ice=Array(49).fill(0);
 for(let j=0;j<count;j++)ice[slots.splice(Math.floor(random()*slots.length),1)[0]]=j<double?2:1;
 deal()
}
function strike(hits){
 for(const i of hits){const t=cells[i];if(goals[t]>0)goals[t]--;if(ice[i])ice[i]--;cells[i]=-1}
}
function fall(){
 const shift=[];
 for(let c=0;c<7;c++){
  let bottom=c+42;
  for(let i=bottom;i>=0;i-=7)if(cells[i]>=0){shift[bottom]=(bottom-i)/7;cells[bottom]=cells[i];bottom-=7}
  const gap=Math.floor(bottom/7)+1;
  for(;bottom>=0;bottom-=7){shift[bottom]=gap;cells[bottom]=rnd()}
 }
 return shift
}
const cleared=()=>!ice.some(Boolean)&&Object.values(goals).every(v=>v===0);
function begin(i,replay,l){
 active=i;practice=replay;playing=true;busy=false;selected=-1;down=null;levelIndex=l;
 setup(l);$('level').textContent='Livello '+(l+1)+' · '+stages[i][0];
 $('tip').textContent='Raccogli i colori e libera le caselle bordate. Quelle dorate vanno colpite due volte.';
 show('puzzle');draw()
}
function draw(){
 $('moves').textContent=moves;
 $('goals').innerHTML=Object.keys(goals).map(t=>'<span aria-label="'+gems[t][0]+' '+goals[t]+'">'+jewel(t)+(goals[t]||'✓')+'</span>').join('');
 $('goals').innerHTML+='<span id="iceLeft" aria-label="Caselle da liberare">▧ '+ice.filter(Boolean).length+'</span>';
 $('grid').innerHTML=cells.map((t,i)=>'<button data-idx="'+i+'" aria-label="Gemma '+gems[t][0]+', riga '+(1+Math.floor(i/7))+', colonna '+(i%7+1)+'" class="tile'+(ice[i]===2?' ice double':ice[i]?' ice':'')+'">'+jewel(t)+'</button>').join('');
}
function tile(n){return $('grid').children[n]}
function clearChoice(){selected=-1;for(let el of $('grid').children)el.classList.remove('selected')}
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
 if(!hits.length){await glide(a,b);$('tip').textContent='Qui manca una terza gemma. Non hai perso la mossa.';busy=false;return}
 moves--;let combo=0;
 while(hits.length){
   combo++;$('tip').textContent=combo>1?'Cascata × '+combo+'!':'Ottimo, '+hits.length+' gemme!';
   for(const i of hits)tile(i).classList.add('pop');
   strike(hits);await wait(215);
   const shift=fall();
   draw();shift.forEach((v,i)=>{if(v)tile(i).animate([{transform:'translateY(-'+100*v+'%)',opacity:.3},{transform:'none',opacity:1}],{duration:200,easing:'ease-out'})});
   await wait(220);hits=lines()
 }
 busy=false;
 if(cleared()){
   playing=false;if(!practice)advance(checkpoints[active]+levelIndex-totals[active]+1);
   dialog(practice?'Livello superato!':'Una stella per Cry!',practice?'Hai rigiocato la missione. I tuoi progressi sono al sicuro.':(levelIndex+1===totals[active+1]?'Hai tutte le stelle. Ora puoi completare il lavoro.':'Stella salvata. '+(totals[active+1]-levelIndex===2?'Ne manca una':'Ne mancano '+(totals[active+1]-levelIndex-1))+' per il lavoro.'),practice?'Torna alla villa':'Vai alla missione',()=>{atlas=false;garden()},null,null,'★')
 }else if(moves===0){
   playing=false;dialog('Mosse finite','Puoi riprovare subito. I lavori già completati restano al loro posto.','Riprova',()=>begin(active,practice,levelIndex),'Torna alla villa',garden)
 }else if(!possible()){deal();draw();$('tip').textContent='Nessuno scambio possibile. Ho rimescolato le gemme.'}
 else $('tip').textContent='Completa i colori e libera tutte le caselle bordate.'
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
function rules(){if(!busy)dialog('Regole Pro','Scambia due gemme adiacenti e allineane almeno tre. Con quattro liberi la linea, con cinque elimini il colore. Raccogli le quantità indicate e fai scoppiare le gemme sulle caselle azzurre una volta, su quelle dorate due volte. Il contatore ▧ indica le caselle rimaste.','Ho capito',()=>{})}
$('help').onclick=rules;
document.querySelector('#puzzle .back').onclick=()=>{if(!busy)dialog('Tornare alla villa?','Al tuo ritorno ricomincerai questo livello. Le missioni concluse sono già salvate.','Torna alla villa',garden,'Continua a giocare',()=>{})};

load();
