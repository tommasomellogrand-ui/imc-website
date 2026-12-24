'use strict';
const $=id=>document.getElementById(id);
function notify(text){$('notice').textContent=text;$('notice').hidden=false;clearTimeout(notify.timeout);notify.timeout=setTimeout(()=>$('notice').hidden=true,3600)}
function show(id){for(let el of document.querySelectorAll('section'))el.hidden=el.id!==id}
function dialog(title,description,ok,action,alt,cancel,icon=''){
  const d=$('popup');d.innerHTML='<div class="trophy">'+icon+'</div><h2>'+title+'</h2><p>'+description+'</p><button class="go">'+ok+'</button>'+(alt?'<button class="exit">'+alt+'</button>':'');
  d.querySelector('button').onclick=()=>{d.close();action()};
  if(alt)d.querySelector('.exit').onclick=()=>{d.close();cancel()};
  d.oncancel=e=>{e.preventDefault();if(alt){d.close();cancel()}};
  d.showModal()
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
let state,chosen=0,mapMode=false,lastPage='journal',target=null,selectedChapter=0;
const storage='cry-journey-fresh-6',api='index.php?journey=6';
const direct=new URLSearchParams(location.search).get('vista');
if(location.hash)history.replaceState(null,'',location.pathname+location.search);
const completed=j=>j.side?state.side.includes(j.place):j.id<state.next;
const countAt=i=>completed(byPlace[i]);
const current=()=>mainJobs[state.next];
const chapter=()=>current()?.ch??6;
const totalStars=n=>n+2*Math.floor(n/10);
// Off-site jobs pay once, including visits completed before this update.
for(const j of byPlace)j.cost=0;
// Keep optional bonus games in town, including the ones formerly attached to renovations.
for(const [place,mini] of [[52,8],[50,1],[30,4],[90,3],[79,2],[19,9],[89,4]])byPlace[place].mini=mini;
const balance=()=>totalStars(state.level)+(state.encore||0)+stars10()-
 mainJobs.slice(0,state.next).reduce((a,t)=>a+t.cost,0)-Furnish.cost(state);
const toolsLeft=()=>1+Math.floor(state.level/3)+state.bonus+Math.floor(state.side.length/3)-state.spent;
const where=j=>j.place<0?'Villa · '+parts[-1-j.place]:landmarks[j.place][0];
const tiers=['Classico','Difficile','Molto difficile','Sfida'];
const reward=n=>(n+1)%10?1:3;
function newGame(){
 return {rev:0,next:0,level:0,credit:0,spent:0,bonus:0,styles:[0,0,0,0,0,0],side:[],trials:[],solved:[],pages:[]}
}
let saving=false,dirty=false,connected=false,unconfirmed=null;
function localCopy(){try{localStorage.setItem(storage,JSON.stringify({data:state,dirty}))}catch{}}
function save(){dirty=true;localCopy();flush()}
async function flush(){
 if(saving||!dirty)return;saving=true;
 try{
  while(dirty){
   const data=JSON.stringify(state);dirty=false;
   const prior=unconfirmed;unconfirmed=data;
   const res=await fetch(api,{method:'POST',headers:{'X-Cry':'1','Content-Type':'application/json'},body:data,signal:AbortSignal.timeout(10000),keepalive:true});
   if(res.status===409){
    const cloud=await res.json();
    const equal=raw=>raw&&JSON.stringify({...cloud,rev:0})===JSON.stringify({...JSON.parse(raw),rev:0});
    // A prior POST can succeed on Aruba while its acknowledgement times out.
    if(!equal(data)&&cloud.rev===state.rev+1&&equal(prior)){
     state.rev=cloud.rev;unconfirmed=null;dirty=true;localCopy();continue
    }
    if(!equal(data)){
      dirty=false;connected=false;try{localStorage.setItem(storage+'-backup',JSON.stringify(state));localStorage.removeItem(storage)}catch{}
      dialog('Partita aggiornata','La partita su Aruba è cambiata in un’altra finestra. Riaprila per ripartire dal salvataggio più recente.','Riapri',()=>location.reload());break
    }
    state.rev=cloud.rev
   }else{if(!res.ok)throw Error();const ack=await res.json();if(ack.rev!==state.rev+1)throw Error();state.rev=ack.rev}
   unconfirmed=null;connected=true;localCopy()
  }
 }catch{dirty=true;connected=false;localCopy();notify('Salvato qui. Riprovo a sincronizzare con Aruba.')}
 finally{saving=false}
}
addEventListener('online',flush);setInterval(()=>{if(dirty)flush()},20000);
async function load(){
 let local;
 try{local=JSON.parse(localStorage.getItem(storage))}catch{}
 try{
  const res=await fetch(api,{signal:AbortSignal.timeout(8500)});if(!res.ok)throw Error();
  const cloud=await res.json();connected=true;
  if(local?.dirty&&local.data.rev===cloud.rev){state=local.data;dirty=true}
  else {
   if(local?.dirty&&local.data.rev!==cloud.rev){
    try{localStorage.setItem(storage+'-backup',JSON.stringify(local.data))}catch{}
    notify('Partita aggiornata da Aruba. Copia locale conservata.')
   }
   state=cloud.rev?cloud:newGame()
  }
  localCopy();flush()
 }catch{
  if(!local?.data){$('resume').textContent='Riprova il collegamento';$('start').disabled=false;$('start').onclick=()=>location.reload();notify('Connessione assente. Ricontrollo il salvataggio prima di iniziare.');return}
  state=local.data;dirty=local.dirty;notify('Partita locale. Sincronizzo appena possibile.')
 }
 $('start').disabled=$('openAtlas').disabled=false;
 $('start').onclick=()=>journal();$('openAtlas').onclick=()=>map();
 resume();
 if(direct==='salone')map(byPlace[116],true);
 else if(direct==='nuovi'){journal();directory(false,true)}
 else if(direct==='arreda'||direct==='feste')Furnish.open(4,direct==='feste');else if(direct==='gemme-casa'&&window.interior)interior.games();else if(direct==='casa'&&window.interior)interior.open();else if(direct==='luoghi'){journal();directory()}else if(direct==='diario')journal();else if(direct==='mappa')map();else if(direct==='posti'){journal();outingsPage()}
}
function resume(){$('resume').textContent=(current()?projects[chapter()]:'La villa sul mare')+' · '+balance()+' ★'}
function clearView(){
 stopAtlas();if($('book').open)$('book').close();
 if($('popup').open)$('popup').close();resume()
}
function navButton(name,fn,icon,active=false){
 const e=button('',fn,active?'tab active':'tab');e.append(el('b','',icon),el('span','',name));return e
}
function journal(ch=Math.min(5,chapter())){
 clearView();show('journal');lastPage='journal';selectedChapter=ch;
 const head=$('diaryhead'),paper=$('paper'),nav=$('journeys');
 head.replaceChildren(button('‹',()=>show('home'),'round back'),el('h1','','Diario di Cry'),button('★ '+balance(),()=>startMatch(current()),'wallet'));
 head.firstChild.setAttribute('aria-label','Copertina');
 head.lastChild.setAttribute('aria-label','Gioca per ottenere stelle');
 const jobs=mainJobs.filter(t=>t.ch===ch),done=jobs.filter(completed).length;
 const hero=el('div','dhero');
 hero.append(el('small','','CAPITOLO '+(ch+1)+' DI 6   ·   '+done+'/'+jobs.length+' FATTI'),el('h2','',projects[ch]));
 const quote=el('div','quote');quote.append(el('strong','','Domy'),el('span','',plots[ch]));
 const tabs=el('div','chapters');
 for(let i=0;i<6;i++)tabs.append(button((i<chapter()?'✓ ':'')+(i+1),()=>journal(i),i===ch?'chosenTab':''));
 const list=el('div','jobs');
 const ordered=jobs.slice(done).concat(jobs.slice(0,done));
 for(const j of ordered){
  const isNow=j.id===state.next,ok=completed(j);
  const a=button('',()=>openJob(j),'job '+(isNow?'now':ok?'finished':'future'));
  const info=el('div','info5');info.append(el('small','',where(j)),el('strong','',j.title));
  if(isNow)info.append(el('span','',j.place>=0?(localDone(j)?'Scegli il Match-3 ›':'Vai alla tappa ›'):balance()>=j.cost?'Scegli il lavoro ›':'Ti '+(j.cost-balance()===1?'manca 1 stella':'mancano '+(j.cost-balance())+' stelle')+'  ›'));
  a.append(el('b','jobNumber',ok?'✓':j.n+1),info,el('b','price',ok?(j.place<0?'Fatto':record10(j.place)+' ★'):j.cost?j.cost+' ★':'1–5 ★'));list.append(a)
 }
 const hearts=button('',outingsPage,'hearts6');
 hearts.append(el('b','','♥'),el('strong','','I posti del cuore'),el('span','',heartCount()+'/'+heartTotal()+'  ›'));
 const links=el('div','shortcuts7');links.append(hearts);if(window.interior)links.append(interior.link());
 paper.replaceChildren(hero,quote,links,Furnish.link());
 const pending=byPlace.filter(j=>localDone(j)&&!completed(j)&&(j.side||j===current()));
 if(pending.length){
  const n=pending[0];
  paper.append(button('◆  Riprendi il Match-3 · '+where(n),()=>{map(n,true);stage10(n)},'resume10'))
 }
 paper.append(tabs,list);
 if(ch!==chapter()&&current())paper.append(button('Torna alla missione attiva',()=>journal(),'minor return5'));
 paper.append(button('Album del Circeo · '+placeProgress(true)+' incarichi extra',()=>directory(true),'album5'));
 paper.append(el('div','save5',connected?'Progressi sincronizzati con Aruba':'Salvataggio sul dispositivo'));
 paper.scrollTop=0;
 nav.replaceChildren(navButton('Villa',()=>estate(),'⌂'),navButton('Mappa',()=>map(),'⌖'),button('Gemme '+(state.level<320?'Liv. '+(state.level+1) :'Bis'),()=>startMatch(current()),'go'),navButton('Luoghi',()=>directory(false),'☰'),navButton('Borsa',()=>inventory(),'▣'))
}
function placeProgress(extras=false){
 const entries=extras?byPlace.filter(j=>j.side):byPlace;
 return (entries.filter(completed).length+Number(!!window.interior?.done()))+'/'+(entries.length+Number(!!window.interior))
}
function directory(extras=false,latest=false){
 const progress=latest?byPlace.slice(116).filter(completed).length+'/17':placeProgress(extras);
 const b=sheet(progress+' tappe completate',latest?'Novità del Circeo':extras?'Incarichi extra':'I luoghi del Circeo');
 const input=el('input');input.placeholder='Cerca luogo, zona o incarico';input.type='search';input.setAttribute('aria-label',input.placeholder);
 const list=el('div','places');b.append(input,list);
 function update(){
  list.replaceChildren();let zone=-1;
  list.scrollTop=0;if(!latest)window.interior?.add(list,input.value);
  byPlace.forEach((job,i)=>{
   const z=Math.min(10,Math.floor(i/10)),name=landmarks[i][0];
   if(latest&&i<116||extras&&!job.side||!(name+' '+zones[z]+' '+job.title+' '+(job.address||'')+' '+(tags[i-100]||'')+' '+spec(job).person).toLowerCase().includes(input.value.toLowerCase().trim()))return;
   if(z!==zone){list.append(el('h3','',zones[z]));zone=z}
   const a=button('',()=>{b.close();map(job,true)});
   const group=el('div','info5');group.append(el('strong','',name),el('small','',job.title));
   a.append(group,el('span','',completed(job)?record10(i)+' ★':localDone(job)?'Gemme':job.side?'1–5 ★':'Cap. '+(job.ch+1)));list.append(a)
  });
  if(!list.children.length)list.append(el('p','','Prova con un altro nome.'))
 }
 input.oninput=update;update()
}
function openJob(j){
 if(completed(j))return memoryPage(j);
 if(!j.side&&j.id!==state.next)return dialog(j.title,where(j)+' · Prima completa «'+current().title+'».','Missione attiva',()=>openJob(current()),'Chiudi',()=>{});
 if(j.place<0){estate();workAtHome(j)}else{map(j,true);if(localDone(j))stage10(j)}
}
function memoryPage(j){
 const label=j.final?' · '+choices[j.ch][state.styles[j.ch]]:'';
 if(j.place<0)return dialog(j.title,where(j)+label+'. '+j.result,'Guarda la villa',estate,'Chiudi',()=>{},'✓');
 const bonus=j.mini&&!state.trials.includes(j.id);
 dialog(j.title,where(j)+'. '+j.result,bonus?'Sfida bonus · '+types[j.mini][0]:'Rigioca la prova',()=>bonus?bonusGame(j):visit(j,true),bonus?'Rigioca la prova':'Chiudi',()=>{if(bonus)visit(j,true)},'✓')
}
function map(j=current(),focus=false){
 clearView();show('garden');lastPage='map';mapMode=true;
 chosen=j&&j.place>=0?j.place:-1;
 $('garden').classList.add('cartography');$('mission').classList.remove('high');
 $('estate').hidden=true;$('atlas').hidden=false;$('travel').textContent='Diario';$('travel').classList.remove('above');
 $('travel').onclick=()=>journal();$('zoom').style.visibility='hidden';
 document.querySelector('#garden .back').onclick=()=>journal();
 view=null;exploreCard();mountAtlas($('atlas'));if(focus&&chosen>=0)flyTo(chosen)
}
function exploreCard(){
 const j=chosen<0?current():byPlace[chosen];
 $('progress').textContent='Circeo · '+balance()+' ★';
 if(chosen<0){
  const m=$('mission');m.replaceChildren(el('small','','Via del Faro'),el('h2','','La villa di Cry'));
  const row=el('div','exploreBtns');row.append(button('Luoghi',()=>directory(),'minor'),button('Entra nella villa',estate,'go'));m.append(row);
 }else taskCard(j,true)
}
function taskCard(j,onMap){
 const m=$('mission');m.replaceChildren();
 if(!j){m.append(el('small','','6 CAPITOLI COMPLETATI'),el('h2','','La villa è tornata a vivere'),button('Apri il diario',()=>journal(),'go'));return}
 const done=completed(j),locked=!done&&!j.side&&j!==current(),away=!onMap&&j.place>=0;
 const sub=(j.outing?'♥':j.side?'Extra':'Cap. '+(j.ch+1))+' · '+where(j);
 const desc=done?'Record · '+record10(j.place)+' ★':locked?'Si sblocca dopo «'+mainJobs[j.id-1].title+'»':localDone(j)?'Prova salvata · Vinci il Match-3':(j.address||spec(j).person)+' · 1–5 ★';
 const btn=done?'Ricordo':locked?'Vai alla storia':localDone(j)?'Scegli Match-3':j.outing?'Entra':'Inizia prova';
 m.append(el('small','',sub),el('h2','',j.title),el('div','description5',desc));
 const row=el('div','exploreBtns');
 row.append(button(onMap?'Luoghi':'Diario',()=>onMap?directory():journal(),'minor'),button(btn,()=>{
  if(onMap&&j.place<0)return estate();
  if(done)return memoryPage(j);
  if(locked)return openJob(current());
  if(away)return openJob(j);
  if(!localDone(j))return visit(j);
  stage10(j)
 },'go'));m.append(row);
 if(onMap&&j.place===window.interior?.spot)m.append(interior.link());
 else if(onMap&&j.outing)m.append(button('♥ Tutti i posti del cuore',outingsPage,'backHearts6'));
 else if(onMap)m.append(el('div','mapHint',j.side?'Ogni 3 incarichi extra guadagni un aiuto.':'Rosa · posti del cuore  —  Arancio · extra  —  Verde · fatti'))
}
function estate(){
 clearView();show('garden');lastPage='estate';mapMode=false;
 $('garden').classList.remove('cartography');$('atlas').hidden=true;$('estate').hidden=false;
 $('travel').textContent='Mappa';$('travel').onclick=()=>map();$('travel').classList.toggle('above',chapter()<4);
 $('mission').classList.toggle('high',chapter()>=4);
 $('progress').textContent='Villa · '+chapter()+'/6 · '+balance()+' ★';
 document.querySelector('#garden .back').onclick=()=>journal();
 $('zoom').style.visibility='visible';$('zoom').textContent='＋';$('estate').style.transform='none';
 const points=[[50,8],[52,14],[61,32],[15,47],[49,69],[70,83]];
 $('zoom').onclick=()=>{const z=$('zoom').textContent==='＋';$('zoom').textContent=z?'−':'＋';$('estate').style.transformOrigin=points[Math.min(chapter(),5)].join('% ')+'%';$('estate').style.transform=z?'scale(1.6)':'none'};
 $('marks').replaceChildren();
 const base=['#273531','#61d6d7','#ffb534','#29d0d5','#ffb534','#c8833d'];
 const art=fixes.slice(0,chapter()).map((s,i)=>s.replaceAll(base[i],tints[i][state.styles[i]])).join('');
 $('changes').innerHTML='<svg viewBox="0 0 1024 1536" preserveAspectRatio="none">'+art+'</svg>';
 points.forEach(([x,y],i)=>{
   const pin=button(i<chapter()?'✓':String(i+1),()=>i<chapter()?design(i,false):journal(i),'pin '+(i===chapter()?'current':i<chapter()?'done':''));
   pin.style.left=x+'%';pin.style.top=y+'%';pin.setAttribute('aria-label',projects[i]);$('marks').append(pin)
 });
 Furnish.render($('placed'),state.decor||[]);
 const j=current(),m=$('mission'),row=el('div','exploreBtns');
 m.replaceChildren(el('small','','Via del Faro  ·  '+balance()+' ★'),el('h2','','La villa di Cry'));
 row.append(button('Arreda',()=>Furnish.open(0),'go'),button('Feste e serate',()=>Furnish.open(4,true),'minor'));
 m.append(row,button(!j?'Diario':j.place<0?j.title+' · '+j.cost+' ★  ›':'Esplora · '+where(j)+'  ›',()=>!j?journal():j.place>=0?openJob(j):workAtHome(j),'work9'))
}
function workAtHome(j){
 if(j!==current()||j.place>=0)return;
 const rich=balance()>=j.cost;
 dialog(j.title,parts[-1-j.place]+' · Il lavoro costa '+j.cost+' ★. Hai '+balance()+' ★.',rich?(j.final?'Scegli la finitura':'Usa '+j.cost+' ★'):'Vai al diario e gioca',()=>{
  if(!rich)return journal();
  if(j.final)design(j.ch,true);else complete(j)
 },'Annulla',()=>{})
}
function design(ch,first){
 const b=sheet(parts[ch],first?'Scegli la finitura':'Cambia la finitura');
 const list=el('div','designs');
 choices[ch].forEach((label,i)=>{
  const a=button(label,()=>{
   b.close();state.styles[ch]=i;
   if(first)complete(current());else{save();estate()}
  });const swatch=el('b');swatch.style.background=tints[ch][i];a.prepend(swatch);list.append(a)
 });
 b.append(list)
}
function complete(j,prize){
 if(!j||(j.place>=0&&(!localDone(j)||!prizes10.includes(prize)))||completed(j)||(!j.side&&current()!==j)||balance()<j.cost)return;
 if(j.place<0&&!localDone(j))state.solved.push(j.id);
 if(j.place>=0)award10(j.place,prize);
 if(j.side)state.side.push(j.place);else state.next++;
 save();if(j.side)map(j,true);else if(j.place>=0&&!j.final)journal();else estate();
 const extra=j.side&&state.side.length%3===0?' Hai guadagnato un aiuto.':'';
 const page=j.outing&&outings.find(([,ns])=>ns.includes(j.place-100)&&ns.every(n=>completed(byPlace[100+n])));
 const msg=j.result+(j.place>=0?' +'+prize+' ★ per la villa. Saldo '+balance()+' ★.':'')+' In borsa · '+spec(j).item+'.'+extra+(page?' Hai tutti gli oggetti per un ricordo!':'');
 if(j.place>=0&&j.mini&&!state.trials.includes(j.id))return dialog(j.title,msg+' Puoi vincere un aiuto nella sfida bonus.',types[j.mini][0]+' · Bonus',()=>bonusGame(j),'Diario',()=>journal(),'✓');
 dialog(j.final?'Lavoro completato!':j.title,msg,page?'Apri i ricordi':j.outing?'Altri posti':j.final?'Guarda la villa':j.side?'Continua a esplorare':'Prossimo incarico',()=>{if(page)inventory('pages');else if(j.outing)outingsPage();else if(!j.final&&!j.side)journal()},'Diario',()=>journal(),'✓')
}
function bonusGame(j){
 if(!completed(j)||j.place<0||!j.mini||state.trials.includes(j.id))return;
 clearView();
 launch(j.mini,j.id+211,where(j),()=>{
  state.trials.push(j.id);state.bonus++;save();returnTo(j);
  dialog('Un aiuto per Cry','Puoi usarlo nel Match-3 come martello o per tre mosse in più.','Continua',()=>journal())
 },()=>returnTo(j))
}
// Stable keys: map 0..132, rooms 134..145, five tiles and the plaque 146..151.
const difficulty10=['Facile','Classico','Difficile','Esperta'],prizes10=[1,2,3,5];
function record10(k){
 if(state.medals?.[k])return state.medals[k];
 if(k<byPlace.length)return +completed(byPlace[k]);
 if(k>=134&&k<146)return +!!(state.roomWins&(1<<(k-134)));
 return 0
}
function stars10(){
 let n=0;
 for(let k=0;k<152;k++)n+=record10(k);
 return n
}
function award10(k,prize){
 const previous=record10(k);
 if(prize>previous){
  if(!state.medals)state.medals=Array(152).fill(0);
  state.medals[k]=prize
 }
 return Math.max(0,prize-previous)
}
function choose10(k,title,leave,win,lead='Prova risolta'){
 const old=record10(k);
 const b=sheet(lead+'  ·  Match-3','Scegli la difficoltà');
 const panel=el('div','ranks10'),message=old?'Record di '+old+' ★. Guadagni solo le stelle in più.':'Vinci il Match-3 per ricevere le stelle. Puoi cambiare difficoltà se riprovi.';
 panel.append(el('strong','',title),el('p','',message));
 const again=()=>{leave();choose10(k,title,leave,win,lead)};
 for(const [d,prize] of prizes10.entries()){
  const args=decks10[k*4+d],build=()=>challenge(k,d,...args),sample=build();
  const goal=el('div','goals10');
  sample.goal.forEach((v,i)=>{if(v){const chip=el('span');chip.innerHTML=jewel(i)+v;goal.append(chip)}});
  const obstacles=sample.a.filter(v=>v<-2).length;
  goal.append(el('span','','▧ '+sample.floor.filter(Boolean).length));
  if(obstacles)goal.append(el('span','','▣ '+obstacles));
  const a=button('',()=>{
   startMatch({custom:true,header:difficulty10[d]+' · '+prize+' ★',build,leave:again,mission:true,finish:()=>win(prize)})
  },'rank10 tier10-'+d);
  const label=el('b','',difficulty10[d]);
  label.append(el('small','',args[2]+' mosse'));
  const paid=el('strong','',prize+' ★');
  if(old)paid.append(el('small','',prize>old?'+'+(prize-old)+' ★':'Allenati'));
  a.append(label,paid,goal);panel.append(a)
 }
 panel.append(button('Più tardi',()=>b.close(),'later10'));
 b.append(panel)
}
function stage10(j){
 if(!localDone(j)||j.place<0||(!j.side&&!completed(j)&&j!==current()))return;
 choose10(j.place,where(j)+' · '+j.title,()=>map(j,true),prize=>{
  if(!completed(j))return complete(j,prize);
  const delta=award10(j.place,prize);
  if(delta)save();
  map(j,true);
  dialog('Match-3 superato',delta?'Nuovo record! +'+delta+' ★ per la villa. Ora hai '+balance()+' ★.':'Il tuo record resta di '+record10(j.place)+' ★.','Torna alla mappa',()=>{},'Diario',()=>journal(),'★')
 })
}
function challenge(place,tier,l,seed,moves){
 const s=Tide.create(l,seed,moves);
 s.tier=tier;
 const c=(place*7+tier)%s.colors;
 s.goal.fill(0);s.goal[c]=[9,13,16,19][tier]+place%3;s.goal[(c+2+place%3)%s.colors]=[8,11,14,17][tier];
 return s
}
const decks10=[[0,9032450,14],[6,9036464,18],[13,9040450,19],[36,9044464,24],[0,9052457,17],[3,9056450,16],[18,9060513,19],[36,9064457,21],[0,9072520,14],[6,9076450,15],[18,9080450,21],[39,9084457,19],[1,9092450,13],[8,9096450,15],[19,9100450,17],[44,9104513,26],[1,9112457,13],[6,9116478,19],[21,9120450,17],[44,9124450,18],[0,9132471,13],[10,9136450,18],[13,9140471,23],[49,9144450,18],[0,9152450,17],[6,9156464,18],[26,9160450,21],[59,9164457,20],[0,9172485,13],[6,9176457,21],[13,9180457,22],[29,9184457,24],[0,9192464,18],[3,9196485,15],[17,9200457,21],[29,9204450,19],[1,9212450,14],[10,9216464,18],[28,9220492,21],[34,9224450,18],[0,9232450,13],[10,9236457,18],[18,9240450,17],[44,9244464,21],[1,9252450,14],[10,9256534,21],[24,9260464,17],[54,9264471,27],[0,9272464,13],[2,9276450,20],[24,9280457,23],[44,9284450,20],[1,9292464,13],[8,9296464,15],[26,9300457,19],[54,9304457,24],[1,9312471,15],[8,9316457,19],[26,9320450,16],[54,9324450,27],[1,9332478,13],[10,9336464,15],[18,9340471,20],[36,9344471,27],[0,9352450,14],[10,9356457,19],[18,9360464,17],[29,9364450,23],[1,9372478,16],[3,9376464,17],[17,9380450,21],[44,9384471,24],[0,9392450,13],[6,9396464,19],[24,9400471,20],[44,9404464,24],[1,9412464,13],[8,9416464,15],[26,9420471,21],[39,9424450,19],[0,9432464,14],[8,9436457,16],[24,9440457,19],[49,9444457,18],[1,9452492,13],[8,9456450,20],[26,9460457,20],[54,9464457,22],[0,9472464,13],[3,9476471,15],[18,9480478,23],[59,9484457,21],[0,9492457,13],[10,9496450,19],[19,9500478,18],[59,9504450,20],[0,9512450,14],[9,9516478,18],[24,9520485,23],[36,9524464,18],[0,9532457,16],[6,9536457,16],[18,9540457,17],[36,9544457,21],[1,9552471,14],[8,9556457,18],[19,9560457,16],[34,9564499,27],[0,9572457,13],[2,9576471,18],[21,9580457,17],[44,9584457,25],[0,9592450,13],[9,9596450,19],[28,9600471,21],[44,9604450,20],[1,9612450,13],[10,9616450,16],[24,9620450,17],[49,9624450,23],[0,9632450,15],[3,9636457,15],[28,9640457,21],[29,9644464,23],[1,9652450,14],[6,9656457,17],[28,9660450,20],[34,9664464,19],[1,9672457,19],[6,9676492,18],[18,9680464,19],[34,9684457,25],[1,9692450,13],[6,9696485,17],[17,9700450,18],[49,9704478,18],[1,9712457,17],[9,9716450,15],[19,9720457,17],[29,9724492,20],[1,9732450,13],[10,9736450,17],[28,9740478,17],[39,9744450,18],[0,9752450,14],[6,9756464,17],[24,9760457,17],[44,9764450,18],[0,9772471,13],[6,9776457,20],[13,9780471,16],[36,9784485,26],[1,9792457,16],[6,9796492,20],[13,9800464,21],[29,9804464,20],[0,9812471,13],[10,9816464,15],[28,9820506,19],[36,9824471,25],[0,9832450,13],[10,9836457,17],[19,9840471,20],[54,9844492,21],[1,9852450,15],[3,9856464,19],[19,9860464,18],[34,9864450,26],[0,9872450,13],[10,9876485,20],[18,9880450,20],[44,9884464,19],[1,9892492,13],[8,9896464,17],[24,9900464,20],[44,9904457,19],[0,9912464,15],[6,9916450,18],[24,9920457,16],[44,9924450,23],[1,9932450,16],[8,9936450,20],[17,9940478,16],[49,9944450,19],[1,9952471,14],[6,9956520,21],[28,9960457,16],[54,9964450,27],[1,9972478,13],[8,9976520,16],[13,9980457,19],[29,9984457,21],[1,9992457,13],[6,9996464,15],[24,10000485,18],[34,10004457,23],[1,10012464,15],[6,10016457,18],[18,10020457,16],[39,10024464,18],[0,10032450,14],[6,10036492,17],[24,10040471,17],[39,10044457,19],[0,10052485,13],[10,10056464,21],[26,10060471,17],[44,10064457,24],[0,10072478,13],[9,10076450,15],[24,10080457,18],[54,10084464,25],[1,10092478,15],[2,10096457,15],[24,10100450,22],[59,10104464,26],[1,10112457,13],[8,10116471,20],[19,10120485,19],[54,10124450,23],[1,10132450,14],[6,10136457,16],[18,10140471,16],[36,10144471,24],[0,10152464,13],[8,10156499,16],[18,10160464,23],[29,10164450,21],[1,10172450,13],[8,10176450,15],[19,10180464,22],[34,10184450,21],[1,10192457,13],[10,10196457,16],[19,10200457,19],[36,10204450,20],[1,10212450,14],[10,10216450,20],[19,10220450,20],[39,10224450,27],[1,10232457,14],[3,10236457,16],[28,10240471,20],[54,10244464,20],[1,10252450,13],[10,10256478,21],[26,10260457,17],[36,10264485,21],[0,10272450,13],[8,10276457,21],[26,10280450,20],[54,10284450,19],[1,10292464,13],[8,10296450,21],[13,10300457,18],[44,10304485,24],[0,10312506,13],[2,10316464,15],[13,10320506,16],[29,10324450,23],[1,10332506,14],[2,10336457,15],[19,10340464,17],[44,10344527,19],[1,10352471,13],[3,10356499,16],[18,10360450,22],[36,10364450,22],[1,10372450,14],[6,10376499,19],[28,10380478,19],[59,10384478,18],[0,10392450,14],[6,10396450,20],[24,10400457,21],[44,10404450,20],[1,10412450,14],[9,10416457,17],[26,10420457,17],[49,10424450,18],[1,10432485,14],[10,10436457,19],[13,10440464,18],[29,10444464,19],[0,10452457,13],[10,10456450,17],[13,10460457,17],[29,10464457,27],[0,10472450,16],[10,10476485,15],[13,10480450,16],[34,10484457,23],[0,10492457,16],[3,10496450,17],[18,10500457,21],[36,10504457,25],[0,10512450,14],[8,10516457,16],[19,10520457,16],[59,10524485,24],[1,10532464,13],[10,10536464,19],[24,10540464,16],[59,10544478,18],[0,10552450,14],[2,10556464,15],[28,10560471,23],[54,10564464,20],[1,10572464,13],[9,10576485,17],[13,10580471,21],[59,10584464,21],[0,10592478,13],[2,10596450,17],[13,10600464,16],[59,10604457,23],[1,10612450,14],[8,10616464,17],[18,10620471,17],[54,10624499,24],[0,10632450,13],[8,10636457,16],[17,10640457,19],[29,10644450,21],[1,10652450,16],[8,10656450,20],[26,10660485,22],[36,10664457,18],[0,10672464,13],[3,10676471,17],[18,10680450,17],[44,10684464,24],[0,10692457,15],[8,10696478,16],[19,10700450,16],[49,10704464,24],[1,10712471,13],[2,10716450,15],[24,10720457,17],[29,10724478,18],[0,10732471,13],[3,10736450,16],[24,10740450,17],[49,10744450,24],[1,10752457,13],[8,10756457,18],[13,10760464,21],[59,10764457,23],[0,10772471,14],[8,10776450,16],[13,10780457,21],[59,10784450,20],[1,10792471,15],[10,10796499,20],[19,10800471,18],[29,10804450,19],[0,10812457,14],[10,10816450,18],[18,10820457,22],[34,10824450,18],[0,10832464,13],[3,10836457,15],[18,10840450,22],[44,10844464,20],[1,10852450,13],[8,10856464,15],[24,10860464,18],[39,10864450,24],[0,10872450,13],[8,10876457,17],[24,10880457,16],[29,10884478,26],[1,10892450,14],[9,10896457,15],[26,10900457,18],[49,10904450,20],[1,10912457,14],[2,10916464,18],[26,10920450,19],[34,10924471,24],[1,10932506,15],[10,10936450,21],[28,10940450,23],[29,10944457,18],[0,10952450,16],[6,10956464,21],[17,10960457,23],[34,10964457,21],[1,10972464,17],[8,10976464,17],[28,10980492,22],[36,10984457,18],[1,10992471,14],[10,10996471,20],[18,11000450,16],[49,11004471,21],[1,11012464,14],[3,11016478,15],[19,11020450,22],[49,11024464,19],[1,11032485,13],[10,11036457,21],[26,11040464,21],[44,11044450,19],[1,11052464,14],[3,11056464,15],[24,11060450,22],[54,11064457,23],[0,11072478,20],[2,11076492,15],[26,11080450,18],[36,11084534,18],[1,11092450,14],[6,11096457,15],[28,11100450,23],[34,11104520,19],[0,11112464,14],[8,11116457,20],[13,11120450,20],[54,11124492,22],[1,11132450,13],[9,11136499,16],[19,11140464,22],[34,11144450,20],[0,11152450,13],[6,11156478,21],[19,11160457,19],[54,11164478,22],[1,11172450,13],[6,11176471,20],[28,11180478,17],[44,11184513,26],[0,11192464,14],[8,11196471,19],[24,11200457,20],[49,11204457,21],[1,11212450,13],[3,11216492,16],[26,11220457,18],[49,11224450,20],[0,11232450,13],[8,11236457,19],[28,11240457,23],[36,11244478,24],[1,11252450,16],[10,11256464,19],[28,11260450,23],[59,11264450,18],[0,11272450,13],[8,11276485,18],[18,11280464,17],[54,11284492,26],[1,11292464,15],[3,11296464,20],[19,11300464,23],[34,11304450,23],[1,11312471,13],[9,11316478,15],[24,11320471,20],[34,11324499,20],[1,11332464,14],[8,11336464,19],[24,11340464,19],[44,11344457,19],[1,11352457,13],[8,11356457,16],[24,11360457,22],[29,11364478,18],[1,11372464,15],[8,11376450,17],[17,11380478,23],[54,11384457,22],[1,11392457,13],[8,11396485,15],[13,11400464,17],[59,11404457,22],[0,11412457,18],[10,11416450,20],[17,11420464,17],[34,11424464,26],[1,11432457,13],[8,11436471,15],[13,11440450,17],[29,11444450,26],[1,11452464,13],[6,11456457,15],[17,11460450,20],[54,11464485,25],[0,11472492,13],[8,11476457,16],[18,11480450,18],[36,11484450,25],[1,11492450,17],[8,11496450,15],[26,11500471,17],[29,11504485,26],[1,11512457,13],[10,11516457,16],[24,11520457,16],[49,11524457,26],[1,11532464,13],[10,11536450,20],[24,11540450,20],[49,11544450,22],[0,11552450,13],[9,11556604,15],[26,11560450,18],[34,11564471,21],[1,11572464,15],[3,11576450,17],[13,11580457,17],[59,11584450,20],[1,11592457,14],[6,11596450,21],[18,11600464,20],[29,11604450,18],[0,11612471,15],[8,11616534,20],[18,11620457,20],[39,11624464,23],[0,11632506,13],[10,11636457,20],[24,11640471,17],[36,11644450,27],[1,11652450,13],[10,11656450,20],[19,11660450,16],[44,11664513,27],[1,11672499,16],[2,11676450,15],[26,11680464,21],[44,11684450,19],[1,11692464,13],[9,11696471,18],[24,11700450,18],[49,11704450,25],[1,11712485,14],[6,11716450,20],[19,11720485,20],[59,11724457,18],[0,11732457,13],[10,11736464,19],[28,11740450,22],[36,11744471,21],[1,11752471,15],[8,11756569,15],[17,11760457,18],[36,11764464,27],[0,11772457,13],[10,11776450,15],[17,11780450,18],[34,11784450,21],[0,11792450,17],[3,11796457,20],[18,11800450,19],[36,11804450,20],[1,11812464,13],[6,11816499,16],[19,11820450,18],[54,11824471,26],[1,11832457,14],[6,11836450,17],[24,11840457,21],[44,11844450,20],[1,11852492,13],[3,11856478,21],[26,11860457,22],[29,11864471,26],[1,11872457,13],[10,11876457,16],[18,11880478,18],[44,11884492,20],[0,11892457,14],[10,11896450,15],[28,11900450,18],[59,11904450,19],[0,11912450,14],[6,11916464,21],[13,11920450,18],[29,11924450,19],[1,11932450,14],[8,11936464,19],[19,11940464,19],[54,11944485,25],[0,11952492,17],[6,11956450,20],[19,11960457,17],[39,11964457,19],[0,11972457,15],[8,11976450,18],[26,11980471,23],[39,11984450,20],[0,11992450,13],[9,11996576,15],[24,12000457,20],[36,12004492,21],[0,12012457,13],[3,12016464,16],[24,12020450,19],[54,12024457,19],[1,12032457,13],[8,12036471,19],[17,12040471,20],[29,12044464,23],[0,12052457,13],[3,12056492,15],[28,12060450,16],[59,12064450,18],[1,12072457,13],[8,12076457,17],[13,12080450,16],[54,12084492,18],[0,12092457,13],[8,12096450,15],[19,12100464,16],[34,12104450,26]];

function returnTo(j){
 if(j?.custom)return j.leave();
 if(j?.place>=0)return map(j,true);
 if(j)return estate();journal()
}
let puzzle,selected=-1,down=null,busy=false,playing=false,hammer=false,extraUsed=false;
const grid=$('grid'),tile=i=>grid.children[i];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const powerText=['','Razzo orizzontale','Razzo verticale','Bomba','Prisma'];
function startMatch(job){
 if(!job?.custom&&state.level>=boards.length){
  const n=40+((state.encore||0)*17)%(boards.length-40);
  return startMatch({custom:true,header:'Bis · '+((state.encore||0)+1)+' · 1 ★',build:()=>Tide.create(n,...boards[n]),leave:()=>journal(),finish(){
   state.encore=(state.encore||0)+1;save();dialog('Una stella in più','Ora hai '+balance()+' ★.','Vai alla villa',estate,'Altra sfida',()=>startMatch(null),'★')
  }})
 }
 target=job;clearView();show('puzzle');playing=true;busy=false;selected=-1;down=null;hammer=false;extraUsed=false;
 puzzle=job?.custom?job.build():Tide.create(state.level,...boards[state.level]);
 $('level').textContent=job?.custom?job.header:'Liv. '+(state.level+1)+' · '+tiers[puzzle.tier]+' · '+reward(state.level)+' ★';
 draw(puzzle);tip()
}
function tip(){
 const s=puzzle;
 $('tip').textContent=hammer?'Tocca una gemma o un ostacolo per colpirlo.':s.a.some(v=>v>=10)?'Scambia un potere con una gemma o un altro potere.':s.a.includes(-5)?'Fai scendere le perle fino al fondo della colonna.':s.a.some(v=>v===-3||v===-4)?'Abbina accanto alle casse e alle rocce per romperle.':s.floor.includes(4)?'Abbina le gemme incatenate per liberarle.':s.floor.includes(3)?'Fai scoppiare le gemme sulle caselle verdi.':'Raccogli i colori e libera il ghiaccio. Oro = due colpi.'
}
function draw(s){
 $('moves').textContent=s.turns;
 const counts=[s.floor.filter(Boolean).length,s.a.filter(v=>v===-4||v===-3).length,s.a.filter(v=>v===-5).length];
 $('goals').innerHTML=s.goal.map((n,t)=>n?'<span>'+jewel(t)+n+'</span>':'').join('')+
 counts.map((n,i)=>n?'<span class="counter5" aria-label="'+['Caselle','Ostacoli','Perle'][i]+'">'+['▧','▣','⚪'][i]+n+'</span>':'').join('')||'✓';
 grid.innerHTML=s.a.map((v,i)=>{
  const k=Math.floor(v/10),f=s.floor[i],t=v%10;
  const desc=v===-2?'Vuoto':v===-3?'Cassa':v===-4?'Roccia':v===-5?'Perla':powerText[k]||gems[t][0];
  const art=v<0?(v===-2?'':'<i></i>'):jewel(t)+(k?'<b>'+['','➜','➜','✹','✦'][k]+'</b>':'');
  return '<button data-idx="'+i+'" aria-label="'+desc+['',', ghiaccio',', ghiaccio doppio',', erba',', catena'][f]+' '+(1+Math.floor(i/7))+','+(i%7+1)+'" class="tile '+(v<0?'obj'+(-v):'power'+k)+' '+['','ice','ice double','grass','linked'][f]+'">'+art+'</button>'
 }).join('');
 const n=toolsLeft();
 $('hammer').disabled=!n;$('extra').disabled=!n||extraUsed;
 $('hammer').textContent=hammer?'Annulla':'Martello';$('extra').textContent='+3 mosse';
 $('tools5').dataset.left=n+' '+(n===1?'aiuto':'aiuti');
 grid.classList.toggle('aiming',hammer)
}
function clearChoice(){selected=-1;for(const e of grid.children)e.classList.remove('selected')}
function choose(i){
 if(busy||!playing)return;
 if(hammer)return attempt(i,-1);
 if(puzzle.a[i]<0||puzzle.floor[i]===4){
  $('tip').textContent=puzzle.a[i]===-5?'Libera le gemme sotto la perla.':puzzle.floor[i]===4?'Crea un tris con questa gemma senza spostarla.':'Rompi l’ostacolo con un abbinamento vicino.';return
 }
 if(selected>=0&&Tide.adj(selected,i))return attempt(selected,i);
 const same=i===selected;clearChoice();if(!same){selected=i;tile(i).classList.add('selected')}
}
function fx(indices,kind){
 for(const i of indices){
  const e=tile(i);if(e.classList.contains('obj2'))continue;
  e.classList.add('pop');
  if(kind){
   const spark=el('span','flare');e.append(spark);
   spark.animate([{opacity:1,transform:'scale(.25)'},{opacity:0,transform:'scale(1.7) rotate(60deg)'}],{duration:245})
  }
 }
}
async function attempt(i,j){
 if(!playing||busy||i<0||i>48||(!hammer&&!Tide.adj(i,j)))return;
 if(hammer){if(!toolsLeft())return;j=-1}
 clearChoice();busy=true;down=null;
 const result=Tide.move(puzzle,i,j,true);
 if(!result){tile(i).animate([{transform:'translateX(0)'},{transform:'translateX(5px)'},{transform:'translateX(-4px)'},{transform:'none'}],{duration:180});$('tip').textContent='Scambio impossibile. Hai ancora tutte le tue mosse.';busy=false;return}
 if(j===-1){hammer=false;state.spent++;save()}
 else{
  const x=(j%7-i%7)*100,y=(Math.floor(j/7)-Math.floor(i/7))*100;
  for(const [a,d] of [[i,1],[j,-1]])tile(a).animate([{transform:'none'},{transform:'translate('+d*x+'%,'+d*y+'%)'}],{duration:130,fill:'forwards'});
  await wait(132)
 }
 let c=0;
 for(const f of result.frames){
  c++;
  $('tip').textContent=(c>1?'Cascata × '+c+' · ':'')+(f.wave[0]|| (f.newPower.length?powerText[f.newPower[0]/10]+' pronto!':f.hits.length+' caselle colpite'));
  fx(f.hits,f.wave.length||f.newPower.length||c>1);await wait(f.wave.length?245:175);draw(f.state);
  f.shift.forEach((v,n)=>{if(v)tile(n).animate([{transform:'translateY(-'+100*v+'%)',opacity:.25},{transform:'none',opacity:1}],{duration:185,easing:'ease-out'})});
  await wait(190)
 }
 busy=false;draw(puzzle);
 if(Tide.won(puzzle)){
  playing=false;if(target?.custom)return target.finish();const stars=reward(state.level);state.level++;save();
  dialog('Livello superato!',(stars===1?'Una stella guadagnata.':'Tre stelle guadagnate.')+(state.level%3===0?' Hai ottenuto anche un aiuto.':'')+' Ora hai '+balance()+' ★.'+(target&&target.cost?' '+target.title+' richiede '+target.cost+' ★.':''),'Vai alla villa',estate,'Altro livello',()=>startMatch(target),'★')
 }else if(!puzzle.turns){
  if(toolsLeft()&&!extraUsed)dialog('Mosse finite','Usa un aiuto per aggiungere tre mosse o riprova gratuitamente.','+3 mosse',addTurns,'Altre opzioni',retry);
  else retry()
 }else if(result.mixed)$('tip').textContent='Nessuna mossa possibile. Griglia rimescolata.';
 else tip()
}
function retry(){playing=false;dialog('Mosse finite','La sfida ricomincia con lo stesso schema. Le stelle già ottenute restano nel diario.','Riprova',()=>startMatch(target),target?.mission?'Cambia difficoltà':'Esci',()=>returnTo(target))}
function addTurns(){if(!playing||busy||extraUsed||!toolsLeft())return;state.spent++;save();puzzle.turns+=3;extraUsed=true;hammer=false;clearChoice();draw(puzzle);tip()}
$('hammer').onclick=()=>{if(busy||!playing||!toolsLeft())return;hammer=!hammer;clearChoice();draw(puzzle);tip()};
$('extra').onclick=()=>{if(!busy&&playing)dialog('Tre mosse in più','Vuoi usare un aiuto in questo livello?','Aggiungi 3 mosse',addTurns,'Annulla',()=>{})};
$('help').onclick=()=>{
 if(busy)return;
 const b=sheet(target?.custom?target.header:'Match-3 · Livello '+(state.level+1),'Come si gioca');
 const list=el('div','manual');
 for(const [a,t] of [
 ['Vinci le stelle','Scambia due gemme vicine con un tocco su ciascuna o scorri. Raccogli i colori richiesti e azzera tutti gli obiettivi entro le mosse disponibili. Nelle missioni il premio dipende dalla difficoltà che scegli.'],
 ['Razzi, bombe e prismi','Allinea 4 gemme per un razzo. Forma una L o una T per una bomba. Con 5 in fila crei un prisma che elimina il colore scambiato.'],
 ['Attiva e combina','Scambia il potere con una gemma vicina per attivarlo. Unisci due poteri per una grande esplosione. Con un prisma colpisci l’intera griglia.'],
 ['▧ Superfici e catene','Abbina sulle caselle di ghiaccio o erba. Il bordo oro richiede due colpi. Una gemma incatenata va abbinata sul posto.'],
 ['▣ Ostacoli e perle','Colpisci una cassa con un tris adiacente. Le rocce richiedono due colpi. Fai scendere le perle bianche fino al fondo.'],
 ['Aiuti','Ogni tre livelli o tre incarichi extra guadagni un aiuto. Usalo per un colpo di martello senza spendere mosse o per tre mosse in più una volta nel livello. Un aiuto usato resta speso anche dopo un tentativo fallito.']
 ])list.append(el('strong','',a),el('p','',t));
 b.append(list,button('Ho capito',()=>b.close(),'minor'))
};
document.querySelector('#puzzle .back').onclick=()=>{if(!busy)dialog('Uscire dal livello?','Ripartirai dall’inizio del livello. Gli aiuti usati restano spesi.','Esci',()=>{playing=false;returnTo(target)},'Continua a giocare',()=>{})};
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
load();
