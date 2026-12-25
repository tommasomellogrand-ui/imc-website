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
const storage='cry-journey-barca-11',api='index.php?journey=11';
const direct=new URLSearchParams(location.search).get('vista');
if(location.hash||location.search||location.pathname!=='/cryescape/')history.replaceState(null,'','/cryescape/');
const completed=j=>j.side?state.side.includes(j.place):j.id<state.next;
const countAt=i=>completed(byPlace[i]);
const current=()=>mainJobs[state.next];
const chapter=()=>current()?.ch??projects.length;
// Before the coin-only track, stars and hammer credits were derived from the
// number of wins. Keep that old contribution fixed, even for migrated saves.
const legacyLevel23=()=>state.gemLevel23??state.level;
function pastGems23(){
 const n=legacyLevel23();
 return n+2*Math.floor(n/10)+(state.gemBis23??state.encore??0)
}
// Off-site jobs pay once, including visits completed before this update.
for(const j of byPlace)j.cost=0;
// Keep optional bonus games in town, including the ones formerly attached to renovations.
for(const [place,mini] of [[52,8],[50,1],[30,4],[90,3],[79,2],[19,9],[89,4]])byPlace[place].mini=mini;
const balance=()=>pastGems23()+stars10()+Crew.net()+(state.repeats||0)-
 mainJobs.slice(0,state.next).reduce((a,t)=>a+t.cost,0)-Furnish.cost(state)-(state.starCost16||0);
const toolsLeft=()=>1+Math.floor(legacyLevel23()/3)+state.bonus+Math.floor(state.side.length/3)-state.spent;
const where=j=>j.place<0?'Casa · '+parts[-1-j.place]:landmarks[j.place][0];
const tiers=['Classico','Difficile','Molto difficile','Sfida'];
const isBis23=()=>state.level>=boards.length;
const gemCoins23=()=>!isBis23()&&(state.level+1)%10===0?30:10;
function newGame(){
 return {started:0,friend:-1,met:3,nook:1,rev:0,next:0,level:0,gemLevel23:0,gemBis23:0,credit:0,spent:0,bonus:0,styles:[0,0,0,0,0,0],side:[],trials:[],solved:[],pages:[]}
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
 if(!state.started)return Crew.begin();
 if(updates21.restore())return;
 if(direct==='famiglia'){journal();album13()}
 else if(direct==='stiva'){map(byPlace[150],true);hub11(byPlace[150])}
 else if(direct==='tiki'){map(byPlace[105],true);hub11(byPlace[105])}
 else if(direct==='amici'){journal();Crew.pickFriend()}
 else if(direct==='salone')map(byPlace[116],true);
 else if(direct==='nuovi'){journal();directory(false,true)}
 else if(direct==='arreda'||direct==='feste')Furnish.open(4,direct==='feste');else if(direct==='gemme-casa'&&window.interior)interior.games();else if(direct==='casa'&&window.interior)interior.open();else if(direct==='luoghi'){journal();directory()}else if(direct==='diario')journal();else if(direct==='mappa')map();else if(direct==='posti'){journal();outingsPage()}else interior.open()
}
// A restart uses the same revision check as any save, without a queued offline write.
function confirmRestart(){
 const d=$('popup');
 const cancel=button('Annulla',()=>d.close(),'minor');
 const erase=button('Cancella tutto e ricomincia',restart,'erase14');
 d.replaceChildren(el('small','','CASA BARCA'),el('h2','','Ricomincia da capo?'),
  el('p','','Perderai tutti i progressi su tutti i dispositivi, inclusi monete, stelle, missioni, arredi, ricordi e personaggi creati. Cry ripartirà da sola a Casa Barca con 0 stelle.'),
  el('strong','warn14','Questa scelta è definitiva.'),cancel,erase);
 d.oncancel=null;d.showModal();cancel.focus();d.scrollTop=0;
 async function restart(){
  if(erase.disabled)return;
  erase.disabled=cancel.disabled=true;
  d.oncancel=e=>e.preventDefault();
  const fail=(msg,refresh=false)=>{
   d.replaceChildren(el('h2','','Controlla la partita'),el('p','',msg),button(refresh?'Riapri la partita':'Torna al diario',()=>refresh?location.reload():d.close(),'minor'));
   d.oncancel=refresh?e=>e.preventDefault():null
  };
  erase.textContent='Attendi…';
  // If a write is in flight, let it finish before comparing revisions.
  for(let n=0;saving&&n<120;n++)await wait(100);
  if(saving||dirty)return fail('Sincronizzazione in sospeso. Riprova quando la partita è salvata su Aruba.');
  const clean=newGame();clean.rev=state.rev;
  try{
   const res=await fetch(api,{method:'POST',headers:{'X-Cry':'1','Content-Type':'application/json'},body:JSON.stringify(clean),signal:AbortSignal.timeout(20000)});
   if(res.status===409)return fail('La partita è cambiata su un altro dispositivo. Riaprila prima di ricominciare.',true);
   if(!res.ok)throw Error();
   const ack=await res.json();
   if(ack.rev!==clean.rev+1||ack.started!==0)throw Error();
   state=ack;dirty=false;connected=true;unconfirmed=null;
   try{localStorage.removeItem(storage+'-backup')}catch{}
   localCopy();
   location.replace('/cryescape/')
  }catch{
   fail('Non ho ricevuto conferma da Aruba. Riapri la partita per verificarne lo stato.',true)
  }
 }
}

function resume(){$('resume').textContent=(current()?projects[chapter()]:'Casa sul Circeo')+' · '+balance()+' ★'}
function clearView(){
 stopAtlas();if($('book').open)$('book').close();
 if($('popup').open)$('popup').close();resume()
}
// One set of icons for the diary, the house and the Match-3 controls.
const symbols22={
 Casa:'M2 10.5 12 2l10 8.5 M5 9v12h5v-7h4v7h5V9',
 Mappa:'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3Z M8 2v17 M16 5v17',
 Gemme:'M2 9l5-6h10l5 6-10 12Z M2 9h20 M7 3l2 6 3 12 3-12 2-6 M9 9l3-6 3 6',
 Luoghi:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 Borsa:'M7 8V6a5 4 0 0 1 10 0v2 M4 8h16l1.5 11a2 2 0 0 1-2 2.5h-15a2 2 0 0 1-2-2.5Z M8 12a4 3 0 0 0 8 0',
 Diario:'M12 5Q8 2 2 4v15q6-2 10 1 4-3 10-1V4q-6-2-10 1v15 M5 8l4 .3 M5 12l4 .3 M15 8.3l4-.3 M15 12.3l4-.3',
 Missioni:'M8 5H5v17h14V5h-3 M9 2h6l1 5H8Z M8.5 14l2.5 2.5 5-6',
 Feste:'M2 22 7 7l10 10Z M5 13l6 6 M14 10l5-5 M11 7q3-3 0-5 M17 13q3-3 5 0 M18 2h.1 M22 8h.1 M7 3h.1',
 Cuore:'M12 21C9 18 2 13.5 2 8a5.4 5.4 0 0 1 10-2.6A5.4 5.4 0 0 1 22 8c0 5.5-7 10-10 13Z',
 Album:'M5 2h16v16H5Z M2 6v15h15 M5 14l5-5 5 5 3-3 3 3 M16 6.5a1 1 0 1 0 2 0 1 1 0 0 0-2 0Z',
 hint16:'M8 16c0-3-3-3.5-3-7a7 7 0 0 1 14 0c0 3.5-3 4-3 7Z M9 19h6 M11 22h2 M12 16v-5l-2-2 M12 11l2-2',
 hammer:'M4 5q6-5 11 0l6 6-4 4-6-6q-3-3-7-4Z M11 9 2 19l3 3 9-10',
 extra:'M2 12h8 M6 8v8 M13 6q10-2 7 4l-3 2q6 0 4 5-2 3-8 1',
 bomb16:'M16 8a8 8 0 1 1-3-2l3-3 4 4-3 3 M18 5l3-3 M6 13q0-3 3-4',
 mix16:'M3 6h2q3 0 6 5l2 3q2 4 5 4h3 M18 15l3 3-3 3 M3 18h2q2 0 4-3 M14 8q2-2 4-2h3 M18 3l3 3-3 3'
};
function icon22(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('glyph22');
 path.setAttribute('d',symbols22[name]);svg.append(path);return svg
}
function navButton(name,fn){
 const a=button('',fn,'tab');
 a.append(icon22(name),el('span','',name));
 if(name==='Gemme'&&state)a.title='Gemme · '+(isBis23()?'Bis '+((state.encore||0)+1):'Livello '+(state.level+1))+' · '+gemCoins23()+' monete';
 return a
}
for(const key of ['hint16','hammer','extra','bomb16','mix16'])$(key).querySelector('b').replaceChildren(icon22(key));

// Only finished story missions advance the story. Repeated games and extras are independent.
function progress22(jobs){
 const done=jobs.filter(completed).length,total=jobs.length;
 const pct=!total?0:done===total?100:Math.min(99,Math.round(done*100/total));
 return {done,total,pct}
}
function meter22(stats){
 const track=el('span','meter22'),bar=el('span');
 track.setAttribute('aria-hidden','true');bar.style.width=stats.pct+'%';track.append(bar);return track
}
function story22(stats){
 const box=el('span','summary22');
 box.append(el('strong','','Storia principale'),el('b','',stats.pct+'%'),meter22(stats),el('span','',stats.done+' di '+stats.total+' missioni completate'));
 return box
}
function overview22(){
 const b=sheet('Diario di Cry','Progressi della storia');
 const panel=el('div','overview22');
 panel.append(story22(progress22(mainJobs)));
 for(const [i,title] of projects.entries()){
  const stats=progress22(mainJobs.filter(j=>j.ch===i)),live=i===chapter();
  const a=button('',()=>journal(i),'part22'+(live?' live22':''));
  a.append(el('span','num22',stats.pct===100?'✓':i+1),el('strong','',title),el('b','',stats.pct+'%'),
   el('span','sub22',(live?'In corso · ':'')+stats.done+'/'+stats.total+' missioni'),meter22(stats));
  a.setAttribute('aria-label','Capitolo '+(i+1)+', '+title+', '+stats.pct+'%, '+stats.done+' su '+stats.total+' missioni');
  panel.append(a)
 }
 b.append(panel,el('p','note22','Le attività extra del Circeo si contano a parte.'))
}
function shortcut22(name,label,caption,fn){
 const a=button('',fn,'shortcut22 '+(name==='Album'?'album22':'heart22'));
 a.append(icon22(name),el('strong','',label),el('span','',caption));
 return a
}
function journal(ch=Math.min(projects.length-1,chapter())){
 clearView();show('journal');lastPage='journal';selectedChapter=ch;
 const head=$('diaryhead'),paper=$('paper'),nav=$('journeys');
 head.replaceChildren(button('‹',()=>show('home'),'round back'),el('h1','','Diario di Cry'),button('★ '+balance(),()=>directory(true),'wallet'));
 head.firstChild.setAttribute('aria-label','Copertina');
 head.lastChild.setAttribute('aria-label','Gioca per ottenere stelle');
 const jobs=mainJobs.filter(t=>t.ch===ch),{done,total,pct}=progress22(jobs);
 const hero=el('div','dhero');
 const summary=button('',overview22,'open22');
 summary.append(story22(progress22(mainJobs)));
 summary.setAttribute('aria-haspopup','dialog');
 hero.append(summary,el('small','','CAPITOLO '+(ch+1)+' DI '+projects.length+' · '+done+'/'+total+' MISSIONI · '+pct+'%'),el('h2','',projects[ch]));
 const cast13=familyQuotes13();
 const quote=el('div','quote');quote.append(el('strong','',cast13[ch][0]),el('span','',cast13[ch][1]));
 const tabs=el('div','chapters');
 for(let i=0;i<projects.length;i++)tabs.append(button((i<chapter()?'✓ ':'')+(i+1),()=>journal(i),i===ch?'chosenTab':''));
 const list=el('div','jobs');
 const ordered=jobs.slice(done).concat(jobs.slice(0,done));
 for(const j of ordered){
  const isNow=j.id===state.next,ok=completed(j);
  const a=button('',()=>openJob(j),'job '+(isNow?'now':ok?'finished':'future'));
  const info=el('div','info5');info.append(el('small','',where(j)),el('strong','',j.title));
  if(isNow)info.append(el('span','',j.place>=0?(localDone(j)?'Scegli il Match-3 ›':'Vai alla tappa ›'):balance()>=j.cost?'Scegli il lavoro ›':'Ti '+(j.cost-balance()===1?'manca 1 stella':'mancano '+(j.cost-balance())+' stelle')+'  ›'));
  a.append(el('b','jobNumber',ok?'✓':j.n+1),info,el('b','price',ok?(j.place<0?'Fatto':record10(j.place)+' ★'):j.cost?j.cost+' ★':'1–5 ★'));list.append(a)
 }
 const links=el('div','shortcuts7');
 links.append(shortcut22('Cuore','I posti del cuore',heartCount()+'/'+heartTotal()+' tappe',outingsPage),
  shortcut22('Album','Album del Circeo',placeProgress(true)+' incarichi extra',()=>directory(true)));
 paper.replaceChildren(hero,quote,links,Furnish.link(),Crew.link());if(Repairs.current())paper.prepend(Repairs.banner());
 const saved=state.ready?.find(k=>k<133||(k>=152&&k<684)||(k>=firstKey13&&k<medals13));
 if(saved!=null){
  const added=saved>=firstKey13,n=added?(saved-firstKey13)%5:saved<133?0:(saved-152)%4+1;
  const j=byPlace[added?firstShop13+Math.floor((saved-firstKey13)/5):saved<133?saved:Math.floor((saved-152)/4)];
  paper.append(button('◆  Riprendi il Match-3 · '+where(j),()=>{map(j,true);stage10(j,n)},'resume10'))
 }
 paper.append(el('div','money16',coins16()+' monete per i poteri'),tabs,list);
 if(ch!==chapter()&&current())paper.append(button('Torna alla missione attiva',()=>journal(),'minor return5'));
 paper.append(el('div','save5',connected?'Progressi sincronizzati con Aruba':'Salvataggio sul dispositivo'));
 paper.append(button('Ricomincia da capo',confirmRestart,'restart14'));
 paper.scrollTop=0;
 nav.setAttribute('aria-label','Menu del diario');
 nav.replaceChildren(navButton('Casa',()=>interior.open()),navButton('Mappa',()=>map()),navButton('Gemme',()=>startMatch(null)),navButton('Luoghi',()=>directory(false)),navButton('Borsa',()=>inventory()))

}
function placeProgress(extras=false){
 const entries=extras?byPlace.filter(j=>j.side):byPlace;
 return (entries.filter(completed).length+Number(!!window.interior?.done()))+'/'+(entries.length+Number(!!window.interior))
}
function directory(extras=false,latest=false){
 const progress=latest?byPlace.slice(firstShop13).filter(completed).length+'/'+shops13.length:placeProgress(extras);
 const b=sheet(progress+' tappe completate',latest?'Novità del Circeo':extras?'Incarichi extra':'I luoghi del Circeo');
 const input=el('input');input.placeholder='Cerca luogo, zona o incarico';input.type='search';input.setAttribute('aria-label',input.placeholder);
 const list=el('div','places');b.append(input,list);
 function update(){
  list.replaceChildren();let zone=-1;
  list.scrollTop=0;if(!latest){if(!input.value)list.append(button('Novità · '+shops13.length+' tappe  ›',()=>directory(false,true),'unlock6'));window.interior?.add(list,input.value)}
  byPlace.forEach((job,i)=>{
   const z=Math.min(10,Math.floor(i/10)),name=landmarks[i][0];
   if(latest&&i<firstShop13||extras&&!job.side||!(name+' '+zones[z]+' '+job.title+' '+(job.address||'')+' '+(tags[i-100]||'')+' '+spec(job).person).toLowerCase().includes(input.value.toLowerCase().trim()))return;
   if(z!==zone){list.append(el('h3','',latest?shops13.length+' tappe · '+shops13.length*5+' attività':zones[z]));zone=z}
   const a=button('',()=>{b.close();map(job,true)});
   const group=el('div','info5');group.append(el('strong','',name),el('small','',job.title));
   a.append(group,el('span','',tally11(i)+'/5'));list.append(a)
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
function memoryPage(j,detail=false){
 if(j.place>=0&&!detail){map(j,true);return hub11(j)}
 const label=j.final?' · '+choices[j.ch][state.styles[j.ch]]:'';
 if(j.place<0)return dialog(j.title,where(j)+label+'. '+j.result,'Guarda casa',estate,'Chiudi',()=>{},'✓');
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
  const m=$('mission');m.replaceChildren(el('small','','Piazza Mazzini'),el('h2','',interior.title));
  const row=el('div','exploreBtns');row.append(button('Luoghi',()=>directory(),'minor'),button('Entra in casa',estate,'go'));m.append(row);
 }else taskCard(j,true)
}
function taskCard(j,onMap){
 const m=$('mission');m.replaceChildren();
 if(!j){m.append(el('small','','6 CAPITOLI COMPLETATI'),el('h2','','La casa è pronta'),button('Apri il diario',()=>journal(),'go'));return}
 const done=completed(j),locked=!done&&!j.side&&j!==current(),away=!onMap&&j.place>=0;
 const sub=(j.outing?'♥':j.side?'Extra':'Cap. '+(j.ch+1))+' · '+where(j);
 const count=tally11(j.place);
 const desc=(j.address||spec(j).person)+' · '+count+'/5 attività';
 m.append(el('small','',sub),el('h2','',j.place===105?'Al bancone del Tiki':done?'Un altro giro?':locked?where(j):j.title),el('div','description5',desc));
 const row=el('div','exploreBtns');
 row.append(button('Luoghi',()=>directory(),'minor'),button('Attività · '+count+'/5',()=>hub11(j),'go'));m.append(row);
 if(onMap&&j.place===window.interior?.spot)m.append(interior.link());
 else if(onMap&&j.outing)m.append(button('♥ Tutti i posti del cuore',outingsPage,'backHearts6'));
 else if(onMap)m.append(el('div','mapHint',j.side?'Ogni 3 incarichi extra guadagni un aiuto.':'Rosa · posti del cuore  —  Arancio · extra  —  Verde · fatti'))
}
function estate(){interior.floor(0)}
function workAtHome(j){
 if(j!==current()||j.place>=0)return;
 const rich=balance()>=j.cost;
 dialog(j.title,parts[-1-j.place]+' · Il lavoro costa '+j.cost+' ★. Hai '+balance()+' ★.',rich?((j.final||j.id===9)?'Scegli la finitura':'Usa '+j.cost+' ★'):'Vai al diario e gioca',()=>{
  if(!rich)return journal();
  if(j.final||j.id===9)design(j.ch,true);else complete(j)
 },'Annulla',()=>{})
}
function design(ch,first){
 const b=sheet(parts[ch],first?'Scegli la finitura':'Cambia la finitura');
 const list=el('div','designs');
 choices[ch].forEach((label,i)=>{
  const a=button(label,()=>{
   b.close();state.styles[ch]=i;
   if(first)complete(current());else{save();interior.floor([0,0,2,0,0,1][ch])}
  });const swatch=el('b');swatch.style.background=tints[ch][i];a.prepend(swatch);list.append(a)
 });
 b.append(list)
}
function complete(j,prize){
 if(!j||(j.place>=0&&(!localDone(j)||!prizes10.includes(prize)))||completed(j)||(!j.side&&current()!==j)||balance()<j.cost)return;
 if(j.place<0&&!localDone(j))state.solved.push(j.id);
 if(j.place>=0)award10(key11(j.place,0),prize);
 if(j.side)state.side.push(j.place);else state.next++;
 save();if(j.side)map(j,true);else if(j.place>=0)journal();else interior.floor([0,0,2,0,0,1][j.ch]);
 const extra=j.side&&state.side.length%3===0?' Hai guadagnato un aiuto.':'';
 const page=j.outing&&outings.find(([,ns])=>ns.includes(j.place-100)&&ns.every(n=>completed(byPlace[100+n])));
 const msg=j.result+(j.place>=0?' +'+prize+' ★ per casa. Saldo '+balance()+' ★.':'')+' In borsa · '+spec(j).item+'.'+extra+(page?' Hai tutti gli oggetti per un ricordo!':'');
 if(j.place>=0&&j.mini&&!state.trials.includes(j.id))return dialog(j.title,msg+' Puoi vincere un aiuto nella sfida bonus.',types[j.mini][0]+' · Bonus',()=>bonusGame(j),'Diario',()=>journal(),'✓');
 dialog(j.final?'Lavoro completato!':j.title,msg,page?'Apri i ricordi':j.outing?'Altre attività':j.final?'Guarda casa':j.side?'Altre attività':'Prossimo incarico',()=>{if(page)inventory('pages');else if(j.outing)hub11(j);else if(j.side)hub11(j);else if(!j.final)journal()},'Diario',()=>journal(),'✓')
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
const difficulty10=['Facile','Classico','Difficile','Molto difficile','Esperta'],prizes10=[1,2,3,4,5];
function record10(k){
 if(state.medals?.[k])return state.medals[k];
 if(k>=0&&k<firstShop13)return +completed(byPlace[k]);
 if(k>=134&&k<146)return +!!(state.roomWins&(1<<(k-134)));
 return 0
}
function stars10(){
 let n=0;
 for(let k=0;k<medals13;k++)n+=record10(k);
 return n
}
function award10(k,prize){
 const previous=record10(k);
 if(prize>previous){
  if(!state.medals)state.medals=Array(medals13).fill(0);
  while(state.medals.length<medals13)state.medals.push(0);
  state.medals[k]=prize
 }
 return Math.max(0,prize-previous)
}
function choose10(k,title,leave,win,lead='Prova risolta',full=false){
 const old=record10(k);
 const b=sheet(lead+'  ·  Match-3','Scegli la difficoltà');
 const panel=el('div','ranks10'),message=full?'Vinci il Match-3 e guadagni il premio intero, anche quando torni.':old?'Record di '+old+' ★. Guadagni solo le stelle in più.':'Vinci il Match-3 per ricevere le stelle. Puoi cambiare difficoltà se riprovi.';
 panel.append(el('strong','',title),el('p','',message));
 const again=()=>{leave();choose10(k,title,leave,win,lead,full)};
 rankButtons18(panel,k,old,full,false,(d,prize,build)=>{
  startMatch({custom:true,header:difficulty10[d]+' · '+prize+' ★',build,leave:again,mission:true,stars16:prize,finish:()=>win(prize)})
 });
 panel.append(button('Più tardi',()=>b.close(),'later10'));
 b.append(panel)
}
function rankButtons18(panel,k,old,full,coinsOnly,start){
 for(const [d,prize] of prizes10.entries()){
  const rank=[0,1,2,4,3][d],args=decks10[k*5+rank],build=()=>challenge(k,rank,...args),sample=build();
  const goal=el('div','goals10');
  sample.goal.forEach((v,i)=>{if(v){const chip=el('span');chip.innerHTML=jewel(i)+v;goal.append(chip)}});
  const obstacles=sample.a.filter(v=>v<-2).length;
  goal.append(el('span','','▧ '+sample.floor.filter(Boolean).length));
  if(obstacles)goal.append(el('span','','▣ '+obstacles));
  const a=button('',()=>start(d,prize,build),'rank10 tier10-'+d);
  const label=el('b','',difficulty10[d]);
  label.append(el('small','',args[2]+' mosse'));
  const paid=el('strong','',coinsOnly?10*prize:prize+' ★');paid.append(el('small','',coinsOnly?'monete':10*prize+' monete'));
  if(old&&!full)paid.append(el('small','',prize>old?'+'+(prize-old)+' ★':'Allenati'));
  a.append(label,paid,goal);panel.append(a)
 }
}
function challenge(place,tier,l,seed,moves){
 const s=Tide.create(l,seed,moves);
 s.tier=tier;
 const c=(place*7+tier)%s.colors;
 s.goal.fill(0);s.goal[c]=[9,13,16,19,18][tier]+place%3;s.goal[(c+2+place%3)%s.colors]=[8,11,14,17,16][tier];
 return s
}

const decks10=[[0,9032450,14],[6,9036464,18],[13,9040450,19],[36,9044464,24],[26,194805017,24],[0,9052457,17],[3,9056450,16],[18,9060513,19],[36,9064457,21],[29,194825017,18],[0,9072520,14],[6,9076450,15],[18,9080450,21],[39,9084457,19],[36,194845038,19],[1,9092450,13],[8,9096450,15],[19,9100450,17],[44,9104513,26],[30,194865010,24],[1,9112457,13],[6,9116478,19],[21,9120450,17],[44,9124450,18],[34,194885017,24],[0,9132471,13],[10,9136450,18],[13,9140471,23],[49,9144450,18],[34,194905010,18],[0,9152450,17],[6,9156464,18],[26,9160450,21],[59,9164457,20],[42,194925024,22],[0,9172485,13],[6,9176457,21],[13,9180457,22],[29,9184457,24],[42,194945017,22],[0,9192464,18],[3,9196485,15],[17,9200457,21],[29,9204450,19],[44,194965017,20],[1,9212450,14],[10,9216464,18],[28,9220492,21],[34,9224450,18],[44,194985010,20],[0,9232450,13],[10,9236457,18],[18,9240450,17],[44,9244464,21],[29,195005024,22],[1,9252450,14],[10,9256534,21],[24,9260464,17],[54,9264471,27],[26,195025010,22],[0,9272464,13],[2,9276450,20],[24,9280457,23],[44,9284450,20],[31,195045024,23],[1,9292464,13],[8,9296464,15],[26,9300457,19],[54,9304457,24],[30,195065010,23],[1,9312471,15],[8,9316457,19],[26,9320450,16],[54,9324450,27],[24,195085052,19],[1,9332478,13],[10,9336464,15],[18,9340471,20],[36,9344471,27],[39,195105024,20],[0,9352450,14],[10,9356457,19],[18,9360464,17],[29,9364450,23],[36,195125010,22],[1,9372478,16],[3,9376464,17],[17,9380450,21],[44,9384471,24],[42,195145017,24],[0,9392450,13],[6,9396464,19],[24,9400471,20],[44,9404464,24],[24,195165024,20],[1,9412464,13],[8,9416464,15],[26,9420471,21],[39,9424450,19],[24,195185017,20],[0,9432464,14],[8,9436457,16],[24,9440457,19],[49,9444457,18],[29,195205024,18],[1,9452492,13],[8,9456450,20],[26,9460457,20],[54,9464457,22],[31,195225031,21],[0,9472464,13],[3,9476471,15],[18,9480478,23],[59,9484457,21],[31,195245024,22],[0,9492457,13],[10,9496450,19],[19,9500478,18],[59,9504450,20],[42,195265045,20],[0,9512450,14],[9,9516478,18],[24,9520485,23],[36,9524464,18],[31,195285010,19],[0,9532457,16],[6,9536457,16],[18,9540457,17],[36,9544457,21],[39,195305024,22],[1,9552471,14],[8,9556457,18],[19,9560457,16],[34,9564499,27],[36,195325010,22],[0,9572457,13],[2,9576471,18],[21,9580457,17],[44,9584457,25],[42,195345017,20],[0,9592450,13],[9,9596450,19],[28,9600471,21],[44,9604450,20],[42,195365010,25],[1,9612450,13],[10,9616450,16],[24,9620450,17],[49,9624450,23],[44,195385010,20],[0,9632450,15],[3,9636457,15],[28,9640457,21],[29,9644464,23],[34,195405045,20],[1,9652450,14],[6,9656457,17],[28,9660450,20],[34,9664464,19],[39,195425052,22],[1,9672457,19],[6,9676492,18],[18,9680464,19],[34,9684457,25],[29,195445010,18],[1,9692450,13],[6,9696485,17],[17,9700450,18],[49,9704478,18],[34,195465024,17],[1,9712457,17],[9,9716450,15],[19,9720457,17],[29,9724492,20],[31,195485010,24],[1,9732450,13],[10,9736450,17],[28,9740478,17],[39,9744450,18],[44,195505038,23],[0,9752450,14],[6,9756464,17],[24,9760457,17],[44,9764450,18],[36,195525010,18],[0,9772471,13],[6,9776457,20],[13,9780471,16],[36,9784485,26],[42,195545087,19],[1,9792457,16],[6,9796492,20],[13,9800464,21],[29,9804464,20],[42,195565010,20],[0,9812471,13],[10,9816464,15],[28,9820506,19],[36,9824471,25],[24,195585017,17],[0,9832450,13],[10,9836457,17],[19,9840471,20],[54,9844492,21],[26,195605017,22],[1,9852450,15],[3,9856464,19],[19,9860464,18],[34,9864450,26],[30,195625024,20],[0,9872450,13],[10,9876485,20],[18,9880450,20],[44,9884464,19],[29,195645010,17],[1,9892492,13],[8,9896464,17],[24,9900464,20],[44,9904457,19],[30,195665010,17],[0,9912464,15],[6,9916450,18],[24,9920457,16],[44,9924450,23],[31,195685010,19],[1,9932450,16],[8,9936450,20],[17,9940478,16],[49,9944450,19],[36,195705017,17],[1,9952471,14],[6,9956520,21],[28,9960457,16],[54,9964450,27],[42,195725024,19],[1,9972478,13],[8,9976520,16],[13,9980457,19],[29,9984457,21],[24,195745031,22],[1,9992457,13],[6,9996464,15],[24,10000485,18],[34,10004457,23],[44,195765017,22],[1,10012464,15],[6,10016457,18],[18,10020457,16],[39,10024464,18],[30,195785038,17],[0,10032450,14],[6,10036492,17],[24,10040471,17],[39,10044457,19],[24,195805010,25],[0,10052485,13],[10,10056464,21],[26,10060471,17],[44,10064457,24],[26,195825010,23],[0,10072478,13],[9,10076450,15],[24,10080457,18],[54,10084464,25],[31,195845024,20],[1,10092478,15],[2,10096457,15],[24,10100450,22],[59,10104464,26],[31,195865017,21],[1,10112457,13],[8,10116471,20],[19,10120485,19],[54,10124450,23],[42,195885038,23],[1,10132450,14],[6,10136457,16],[18,10140471,16],[36,10144471,24],[34,195905010,18],[0,10152464,13],[8,10156499,16],[18,10160464,23],[29,10164450,21],[36,195925010,22],[1,10172450,13],[8,10176450,15],[19,10180464,22],[34,10184450,21],[39,195945010,17],[1,10192457,13],[10,10196457,16],[19,10200457,19],[36,10204450,20],[44,195965017,20],[1,10212450,14],[10,10216450,20],[19,10220450,20],[39,10224450,27],[44,195985010,24],[1,10232457,14],[3,10236457,16],[28,10240471,20],[54,10244464,20],[30,196005031,23],[1,10252450,13],[10,10256478,21],[26,10260457,17],[36,10264485,21],[30,196025024,23],[0,10272450,13],[8,10276457,21],[26,10280450,20],[54,10284450,19],[29,196045010,25],[1,10292464,13],[8,10296450,21],[13,10300457,18],[44,10304485,24],[42,196065045,19],[0,10312506,13],[2,10316464,15],[13,10320506,16],[29,10324450,23],[34,196085017,20],[1,10332506,14],[2,10336457,15],[19,10340464,17],[44,10344527,19],[34,196105010,23],[1,10352471,13],[3,10356499,16],[18,10360450,22],[36,10364450,22],[39,196125017,18],[1,10372450,14],[6,10376499,19],[28,10380478,19],[59,10384478,18],[42,196145017,20],[0,10392450,14],[6,10396450,20],[24,10400457,21],[44,10404450,20],[44,196165017,19],[1,10412450,14],[9,10416457,17],[26,10420457,17],[49,10424450,18],[44,196185010,20],[1,10432485,14],[10,10436457,19],[13,10440464,18],[29,10444464,19],[34,196205045,24],[0,10452457,13],[10,10456450,17],[13,10460457,17],[29,10464457,27],[26,196225010,24],[0,10472450,16],[10,10476485,15],[13,10480450,16],[34,10484457,23],[42,196245052,22],[0,10492457,16],[3,10496450,17],[18,10500457,21],[36,10504457,25],[30,196265010,24],[0,10512450,14],[8,10516457,16],[19,10520457,16],[59,10524485,24],[31,196285010,19],[1,10532464,13],[10,10536464,19],[24,10540464,16],[59,10544478,18],[44,196305038,17],[0,10552450,14],[2,10556464,15],[28,10560471,23],[54,10564464,20],[42,196325024,22],[1,10572464,13],[9,10576485,17],[13,10580471,21],[59,10584464,21],[42,196345017,22],[0,10592478,13],[2,10596450,17],[13,10600464,16],[59,10604457,23],[42,196365010,20],[1,10612450,14],[8,10616464,17],[18,10620471,17],[54,10624499,24],[26,196385024,19],[0,10632450,13],[8,10636457,16],[17,10640457,19],[29,10644450,21],[30,196405031,20],[1,10652450,16],[8,10656450,20],[26,10660485,22],[36,10664457,18],[26,196425010,23],[0,10672464,13],[3,10676471,17],[18,10680450,17],[44,10684464,24],[29,196445010,18],[0,10692457,15],[8,10696478,16],[19,10700450,16],[49,10704464,24],[30,196465010,18],[1,10712471,13],[2,10716450,15],[24,10720457,17],[29,10724478,18],[36,196485024,18],[0,10732471,13],[3,10736450,16],[24,10740450,17],[49,10744450,24],[34,196505010,23],[1,10752457,13],[8,10756457,18],[13,10760464,21],[59,10764457,23],[36,196525010,22],[0,10772471,14],[8,10776450,16],[13,10780457,21],[59,10784450,20],[29,196545045,20],[1,10792471,15],[10,10796499,20],[19,10800471,18],[29,10804450,19],[44,196565017,24],[0,10812457,14],[10,10816450,18],[18,10820457,22],[34,10824450,18],[26,196585024,19],[0,10832464,13],[3,10836457,15],[18,10840450,22],[44,10844464,20],[26,196605017,17],[1,10852450,13],[8,10856464,15],[24,10860464,18],[39,10864450,24],[26,196625010,24],[0,10872450,13],[8,10876457,17],[24,10880457,16],[29,10884478,26],[31,196645024,18],[1,10892450,14],[9,10896457,15],[26,10900457,18],[49,10904450,20],[31,196665017,21],[1,10912457,14],[2,10916464,18],[26,10920450,19],[34,10924471,24],[42,196685038,23],[1,10932506,15],[10,10936450,21],[28,10940450,23],[29,10944457,18],[36,196705017,21],[0,10952450,16],[6,10956464,21],[17,10960457,23],[34,10964457,21],[44,196725031,23],[1,10972464,17],[8,10976464,17],[28,10980492,22],[36,10984457,18],[26,196745038,19],[1,10992471,14],[10,10996471,20],[18,11000450,16],[49,11004471,21],[24,196765024,23],[1,11012464,14],[3,11016478,15],[19,11020450,22],[49,11024464,19],[44,196785010,20],[1,11032485,13],[10,11036457,21],[26,11040464,21],[44,11044450,19],[29,196805024,23],[1,11052464,14],[3,11056464,15],[24,11060450,22],[54,11064457,23],[31,196825031,17],[0,11072478,20],[2,11076492,15],[26,11080450,18],[36,11084534,18],[36,196845038,20],[1,11092450,14],[6,11096457,15],[28,11100450,23],[34,11104520,19],[34,196865024,20],[0,11112464,14],[8,11116457,20],[13,11120450,20],[54,11124492,22],[34,196885017,17],[1,11132450,13],[9,11136499,16],[19,11140464,22],[34,11144450,20],[34,196905010,24],[0,11152450,13],[6,11156478,21],[19,11160457,19],[54,11164478,22],[44,196925031,22],[1,11172450,13],[6,11176471,20],[28,11180478,17],[44,11184513,26],[44,196945024,21],[0,11192464,14],[8,11196471,19],[24,11200457,20],[49,11204457,21],[44,196965017,17],[1,11212450,13],[3,11216492,16],[26,11220457,18],[49,11224450,20],[24,196985017,20],[0,11232450,13],[8,11236457,19],[28,11240457,23],[36,11244478,24],[24,197005010,18],[1,11252450,16],[10,11256464,19],[28,11260450,23],[59,11264450,18],[30,197025024,19],[0,11272450,13],[8,11276485,18],[18,11280464,17],[54,11284492,26],[31,197045024,21],[1,11292464,15],[3,11296464,20],[19,11300464,23],[34,11304450,23],[30,197065010,18],[1,11312471,13],[9,11316478,15],[24,11320471,20],[34,11324499,20],[36,197085024,19],[1,11332464,14],[8,11336464,19],[24,11340464,19],[44,11344457,19],[34,197105010,23],[1,11352457,13],[8,11356457,16],[24,11360457,22],[29,11364478,18],[44,197125031,22],[1,11372464,15],[8,11376450,17],[17,11380478,23],[54,11384457,22],[44,197145024,17],[1,11392457,13],[8,11396485,15],[13,11400464,17],[59,11404457,22],[24,197165024,21],[0,11412457,18],[10,11416450,20],[17,11420464,17],[34,11424464,26],[44,197185010,21],[1,11432457,13],[8,11436471,15],[13,11440450,17],[29,11444450,26],[30,197205031,20],[1,11452464,13],[6,11456457,15],[17,11460450,20],[54,11464485,25],[31,197225031,22],[0,11472492,13],[8,11476457,16],[18,11480450,18],[36,11484450,25],[29,197245010,21],[1,11492450,17],[8,11496450,15],[26,11500471,17],[29,11504485,26],[30,197265010,23],[1,11512457,13],[10,11516457,16],[24,11520457,16],[49,11524457,26],[34,197285017,19],[1,11532464,13],[10,11536450,20],[24,11540450,20],[49,11544450,22],[24,197305045,17],[0,11552450,13],[9,11556604,15],[26,11560450,18],[34,11564471,21],[29,197325052,19],[1,11572464,15],[3,11576450,17],[13,11580457,17],[59,11584450,20],[42,197345017,20],[1,11592457,14],[6,11596450,21],[18,11600464,20],[29,11604450,18],[24,197365024,21],[0,11612471,15],[8,11616534,20],[18,11620457,20],[39,11624464,23],[24,197385017,17],[0,11632506,13],[10,11636457,20],[24,11640471,17],[36,11644450,27],[24,197405010,24],[1,11652450,13],[10,11656450,20],[19,11660450,16],[44,11664513,27],[36,197425045,23],[1,11672499,16],[2,11676450,15],[26,11680464,21],[44,11684450,19],[30,197445017,20],[1,11692464,13],[9,11696471,18],[24,11700450,18],[49,11704450,25],[31,197465017,18],[1,11712485,14],[6,11716450,20],[19,11720485,20],[59,11724457,18],[34,197485017,18],[0,11732457,13],[10,11736464,19],[28,11740450,22],[36,11744471,21],[34,197505010,21],[1,11752471,15],[8,11756569,15],[17,11760457,18],[36,11764464,27],[39,197525017,21],[0,11772457,13],[10,11776450,15],[17,11780450,18],[34,11784450,21],[42,197545017,19],[0,11792450,17],[3,11796457,20],[18,11800450,19],[36,11804450,20],[44,197565017,22],[1,11812464,13],[6,11816499,16],[19,11820450,18],[54,11824471,26],[44,197585010,23],[1,11832457,14],[6,11836450,17],[24,11840457,21],[44,11844450,20],[31,197605038,18],[1,11852492,13],[3,11856478,21],[26,11860457,22],[29,11864471,26],[26,197625010,19],[1,11872457,13],[10,11876457,16],[18,11880478,18],[44,11884492,20],[29,197645010,21],[0,11892457,14],[10,11896450,15],[28,11900450,18],[59,11904450,19],[30,197665010,20],[0,11912450,14],[6,11916464,21],[13,11920450,18],[29,11924450,19],[34,197685017,19],[1,11932450,14],[8,11936464,19],[19,11940464,19],[54,11944485,25],[34,197705010,21],[0,11952492,17],[6,11956450,20],[19,11960457,17],[39,11964457,19],[36,197725010,18],[0,11972457,15],[8,11976450,18],[26,11980471,23],[39,11984450,20],[26,197745038,25],[0,11992450,13],[9,11996576,15],[24,12000457,20],[36,12004492,21],[42,197765010,25],[0,12012457,13],[3,12016464,16],[24,12020450,19],[54,12024457,19],[24,197785017,22],[1,12032457,13],[8,12036471,19],[17,12040471,20],[29,12044464,23],[30,197805031,23],[0,12052457,13],[3,12056492,15],[28,12060450,16],[59,12064450,18],[29,197825017,19],[1,56911007,13],[8,56915007,18],[13,56919056,18],[29,56923000,18],[29,56927000,21],[0,56931049,13],[6,56935035,20],[26,56939035,22],[36,56943007,18],[31,56947007,24],[0,56951000,13],[10,56955007,20],[19,56959007,21],[49,56963021,20],[31,56967000,18],[1,56971014,18],[8,56975028,16],[19,56979000,17],[44,56983007,20],[44,56987028,18],[0,56991000,13],[6,56995014,21],[24,56999007,22],[54,57003014,18],[36,57007000,22],[0,57011007,13],[6,57015007,21],[24,57019000,22],[54,57023063,26],[42,57027007,21],[1,57031007,14],[2,57035028,17],[18,57039028,17],[59,57043007,21],[26,57047021,20],[0,57051049,14],[8,57055000,17],[13,57059007,22],[54,57063049,18],[44,57067000,20],[0,57071014,14],[9,57075000,17],[18,57079014,23],[34,57083007,25],[29,57087014,25],[1,57091014,13],[10,57095000,16],[17,57099000,16],[36,57103007,25],[26,57107000,17],[1,57111049,13],[3,57115049,17],[18,57119000,16],[54,57123028,26],[29,57127000,19],[0,57131007,13],[8,57135014,17],[24,57139014,16],[44,57143007,26],[39,57147028,18],[1,57151007,15],[8,57155007,17],[24,57159007,18],[44,57163000,19],[34,57167007,22],[0,57171007,14],[6,57175077,17],[24,57179000,17],[29,57183021,19],[26,57187042,20],[1,57191021,15],[6,57195028,20],[13,57199014,16],[36,57203028,19],[26,57207035,23],[1,57211000,13],[10,57215000,17],[28,57219000,16],[59,57223000,21],[39,57227000,20],[1,57231021,13],[2,57235000,16],[13,57239000,21],[36,57243014,22],[42,57247000,24],[0,57251063,13],[8,57255014,16],[17,57259000,19],[34,57263000,24],[24,57267007,23],[0,57271000,13],[8,57275007,15],[19,57279007,18],[49,57283021,19],[29,57287014,22],[0,57291035,13],[8,57295042,17],[28,57299028,19],[49,57303014,19],[29,57307007,18],[0,57311028,13],[9,57315000,15],[17,57319035,20],[44,57323000,24],[31,57327014,20],[1,57331000,19],[8,57335028,17],[13,57339021,23],[54,57343007,18],[31,57347007,21],[0,57351000,14],[8,57355021,18],[28,57359007,18],[59,57363007,20],[26,57367049,25],[0,57371007,14],[8,57375014,16],[17,57379014,19],[34,57383014,20],[34,57387000,20],[0,57391000,13],[6,57395000,17],[17,57399007,23],[29,57403000,27],[31,57407056,22],[1,57411014,14],[6,57415035,17],[17,57419000,21],[44,57423021,27],[42,57427007,21],[0,57431014,13],[10,57435007,19],[19,57439007,18],[36,57443000,21],[44,57447007,17],[0,57451007,15],[3,57455014,15],[24,57459014,20],[44,57463007,27],[24,57467007,22],[0,57471000,13],[10,57475035,18],[24,57479007,16],[59,57483021,22],[24,57487000,18],[0,57491007,13],[2,57495035,15],[24,57499000,20],[59,57503014,18],[26,57507000,19],[1,57511007,14],[6,57515000,21],[28,57519007,18],[29,57523014,22],[30,57527007,21],[0,57531007,13],[6,57535035,20],[19,57539028,19],[34,57543014,27],[30,57547000,17],[1,57551007,14],[10,57555007,16],[28,57559049,23],[34,57563007,23],[34,57567007,23],[1,57571000,13],[10,57575000,15],[17,57579000,17],[44,57583021,26],[44,57587028,20],[1,57591021,13],[8,57595021,19],[19,57599007,16],[36,57603000,25],[42,57607014,24],[0,57611007,13],[3,57615000,18],[24,57619014,19],[39,57623000,20],[42,57627007,24],[0,57631014,15],[8,57635007,15],[24,57639007,21],[44,57643000,22],[29,57647028,22],[1,57651000,13],[8,57655000,18],[28,57659014,21],[49,57663000,23],[24,57667007,21],[0,57671028,15],[6,57675028,15],[28,57679007,19],[59,57683007,25],[26,57687007,21],[1,57691014,13],[2,57695007,21],[13,57699007,23],[59,57703000,22],[30,57707014,24],[1,57711007,13],[3,57715007,16],[18,57719014,19],[36,57723014,23],[31,57727014,22],[1,57731000,13],[10,57735028,18],[17,57739000,16],[34,57743056,22],[30,57747000,18],[0,57751014,13],[3,57755035,15],[19,57759007,17],[49,57763021,18],[34,57767007,23],[0,57771049,13],[9,57775049,15],[18,57779049,20],[44,57783007,21],[34,57787000,25],[0,57791014,13],[2,57795014,15],[28,57799021,18],[49,57803007,24],[44,57807021,19],[0,57811007,16],[8,57815028,19],[24,57819000,16],[54,57823007,21],[24,57827021,21],[1,57831021,14],[9,57835028,19],[17,57839021,16],[54,57843000,20],[42,57847000,17],[0,57851007,14],[3,57855000,15],[18,57859021,19],[59,57863000,20],[30,57867028,25],[0,57871000,13],[6,57875000,17],[17,57879007,19],[29,57883000,19],[26,57887007,25],[1,57891000,13],[6,57895035,19],[17,57899000,23],[34,57903000,22],[29,57907007,17],[1,57911007,13],[10,57915007,16],[18,57919000,20],[44,57923014,20],[30,57927007,23],[1,57931014,13],[10,57935000,21],[24,57939014,20],[44,57943007,24],[30,57947000,23],[1,57951035,16],[8,57955021,16],[17,57959035,16],[59,57963021,19],[42,57967028,19],[1,57971000,15],[6,57975007,19],[24,57979000,18],[49,57983000,20],[36,57987007,18],[0,57991042,19],[6,57995000,17],[28,57999007,18],[59,58003007,18],[29,58007042,25],[1,58011000,14],[10,58015014,16],[28,58019000,18],[59,58023000,19],[29,58027035,19],[0,58031014,14],[10,58035007,21],[13,58039000,22],[29,58043000,22],[42,58047000,19],[1,58051000,17],[10,58055000,20],[26,58059035,21],[34,58063000,27],[44,58067000,24],[1,58071021,14],[6,58075014,18],[28,58079035,22],[36,58083000,21],[30,58087021,25],[0,58091007,13],[6,58095007,18],[19,58099000,16],[44,58103007,25],[26,58107000,25],[0,58111014,13],[6,58115000,19],[24,58119007,21],[44,58123000,26],[29,58127000,18],[0,58131007,14],[8,58135000,19],[28,58139014,17],[54,58143007,24],[30,58147000,20],[0,58151042,14],[10,58155007,18],[17,58159021,16],[54,58163000,21],[34,58167007,23],[0,58171007,14],[8,58175028,16],[28,58179000,20],[34,58183014,24],[44,58187028,17],[0,58191000,13],[6,58195014,16],[18,58199014,17],[36,58203014,18],[24,58207028,17],[0,58211007,13],[8,58215014,15],[18,58219007,21],[44,58223021,20],[42,58227007,23],[1,58231007,14],[6,58235000,21],[19,58239007,16],[39,58243007,18],[42,58247000,25],[0,58251035,14],[9,58255007,15],[19,58259000,20],[59,58263028,25],[24,58267007,17],[1,58271007,13],[10,58275049,21],[24,58279007,16],[29,58283028,24],[26,58287007,22],[1,58291000,13],[10,58295000,18],[26,58299007,16],[54,58303007,18],[26,58307000,19],[0,58311000,16],[2,58315042,19],[26,58319000,17],[34,58323021,22],[30,58327007,20],[0,58331035,16],[8,58335056,15],[28,58339000,16],[59,58343000,20],[30,58347000,21],[1,58351021,15],[8,58355007,17],[17,58359007,18],[29,58363000,25],[36,58367084,17],[0,58371007,13],[10,58375014,21],[28,58379042,17],[36,58383007,25],[42,58387021,22],[0,58391014,13],[6,58395028,16],[28,58399035,21],[59,58403035,20],[39,58407007,18],[0,58411007,14],[10,58415000,20],[24,58419014,20],[54,58423021,25],[24,58427021,24],[0,58431000,13],[6,58435014,18],[24,58439007,19],[44,58443000,22],[44,58447007,17],[0,58451021,15],[6,58455007,17],[24,58459000,20],[59,58463014,19],[29,58467021,17],[0,58471000,13],[9,58475014,18],[28,58479007,16],[36,58483028,19],[30,58487021,24],[1,58491042,13],[3,58495028,16],[28,58499000,18],[29,58503007,23],[29,58507007,22],[0,58511000,13],[10,58515049,19],[13,58519000,17],[29,58523000,21],[34,58527021,23],[1,58531028,14],[10,58535000,18],[18,58539007,21],[44,58543021,20],[34,58547014,24],[0,58551000,14],[2,58555000,20],[18,58559000,16],[36,58563000,22],[31,58567000,18],[0,58571007,19],[2,58575035,15],[18,58579049,23],[44,58583063,18],[42,58587021,22],[0,58591000,13],[8,58595007,16],[13,58599028,22],[44,58603000,21],[36,58607000,17],[1,58611000,15],[9,58615007,17],[19,58619042,22],[34,58623028,27],[26,58627028,22],[0,58631014,17],[2,58635056,20],[18,58639028,19],[54,58643000,24],[24,58647014,17],[1,58651014,19],[10,58655000,19],[13,58659007,22],[59,58663056,26],[44,58667000,21],[0,58671000,19],[3,58675007,16],[17,58679007,19],[29,58683000,19],[26,58687007,22],[1,58691000,16],[6,58695007,15],[17,58699000,17],[54,58703035,24],[26,58707000,24],[0,58711000,13],[10,58715021,15],[19,58719007,18],[36,58723000,23],[29,58727000,19],[0,58731007,13],[9,58735007,15],[19,58739056,18],[59,58743028,21],[34,58747014,24],[0,58751028,15],[9,58755000,15],[24,58759007,20],[44,58763000,24],[31,58767000,17],[0,58771007,13],[8,58775028,15],[26,58779007,18],[54,58783007,24],[34,58787000,19],[0,58791000,16],[6,58795014,16],[24,58799049,18],[59,58803007,18],[36,58807000,17],[0,58811007,13],[3,58815000,16],[17,58819014,19],[29,58823007,27],[44,58827014,17],[0,58831000,19],[8,58835007,16],[17,58839007,19],[29,58843000,19],[24,58847014,18],[1,58851000,14],[8,58855000,17],[17,58859056,19],[34,58863000,23],[44,58867000,17],[0,58871014,13],[8,58875035,21],[18,58879000,19],[39,58883007,18],[26,58887007,20],[0,58891021,13],[10,58895000,19],[28,58899028,16],[44,58903007,23],[26,58907000,23],[0,58911000,13],[8,58915021,19],[26,58919070,21],[36,58923042,18],[29,58927000,25],[1,58931000,18],[6,58935007,15],[24,58939000,19],[59,58943014,23],[30,58947070,25],[0,58951000,13],[10,58955021,20],[26,58959000,18],[54,58963000,18],[34,58967007,20],[1,58971028,13],[8,58975000,21],[17,58979014,19],[29,58983007,23],[34,58987000,18],[0,58991014,15],[10,58995007,19],[18,58999014,18],[34,59003007,21],[36,59007000,21],[0,59011021,14],[10,59015000,20],[24,59019028,18],[34,59023056,18],[42,59027007,22],[0,59031028,13],[3,59035007,15],[21,59039014,19],[39,59043007,18],[29,59047028,23],[1,59051000,13],[8,59055014,17],[28,59059028,18],[39,59063000,20],[26,59067014,20],[1,59071007,14],[6,59075000,19],[28,59079021,19],[29,59083028,20],[24,59087000,22],[1,59091000,13],[8,59095000,15],[24,59099000,18],[59,59103014,18],[29,59107007,22],[0,59111014,14],[3,59115021,18],[13,59119014,16],[54,59123000,25],[29,59127000,22],[1,59131000,14],[10,59135000,15],[28,59139056,19],[29,59143007,21],[30,59147000,25],[1,59151007,15],[6,59155014,21],[17,59159007,19],[34,59163007,27],[31,59167000,17],[1,59171000,14],[6,59175007,20],[18,59179007,19],[44,59183021,24],[26,59187042,23],[0,59191014,13],[8,59195007,20],[13,59199042,17],[44,59203014,25],[26,59207035,21],[1,59211000,14],[8,59215000,15],[24,59219014,18],[54,59223021,19],[42,59227007,24],[0,59231000,13],[3,59235021,15],[17,59239035,17],[34,59243035,20],[42,59247000,19],[1,59251014,13],[10,59255000,15],[24,59259000,19],[34,59263028,21],[26,59267014,20],[0,59271056,17],[8,59275021,15],[26,59279000,19],[36,59283028,27],[31,59287028,23],[0,59291007,14],[8,59295014,16],[28,59299000,16],[59,59303000,19],[26,59307000,20],[0,59311000,16],[9,59315014,17],[17,59319007,21],[34,59323007,21],[29,59327000,22],[1,59331000,14],[10,59335014,20],[17,59339000,22],[36,59343007,23],[31,59347007,25],[0,59351000,13],[10,59355007,17],[18,59359000,21],[36,59363000,18],[42,59367028,21],[1,59371000,13],[10,59375000,15],[24,59379014,22],[59,59383028,22],[34,59387000,21],[0,59391014,14],[2,59395000,21],[28,59399021,17],[44,59403000,23],[44,59407021,22],[1,59411028,15],[6,59415007,18],[24,59419000,18],[59,59423014,20],[26,59427028,22],[0,59431014,14],[10,59435021,16],[17,59439021,19],[54,59443000,22],[42,59447000,21],[0,59451021,13],[10,59455056,16],[13,59459007,17],[59,59463000,21],[31,59467035,20],[1,59471007,15],[2,59475014,15],[13,59479000,18],[29,59483000,18],[29,59487014,23],[1,59491000,13],[6,59495021,15],[21,59499021,20],[44,59503021,27],[30,59507014,25],[1,59511007,13],[8,59515021,20],[18,59519000,22],[36,59523000,18],[30,59527007,18],[1,59531000,14],[9,59535021,20],[24,59539014,23],[39,59543000,25],[30,59547000,19],[0,59551000,13],[6,59555000,19],[24,59559007,19],[44,59563000,23],[34,59567007,17],[0,59571007,14],[8,59575000,15],[24,59579000,22],[54,59583007,23],[36,59587007,23],[0,59591042,14],[10,59595007,15],[19,59599035,22],[59,59603007,21],[42,59607014,25],[1,59611000,13],[10,59615000,16],[28,59619000,21],[59,59623000,19],[42,59627007,23],[0,59631000,13],[2,59635000,16],[19,59639021,17],[29,59643000,20],[42,59647000,20],[0,59651007,13],[6,59655049,17],[28,59659042,19],[34,59663000,19],[44,59667000,23],[0,59671000,14],[10,59675021,18],[19,59679007,23],[59,59683035,19],[29,59687014,17],[1,59691014,15],[10,59695014,19],[19,59699000,20],[29,59703035,25],[36,59707035,20],[0,59711000,17],[8,59715035,21],[17,59719035,16],[36,59723042,23],[29,59727000,20],[1,59731014,13],[6,59735021,15],[24,59739000,17],[49,59743000,19],[31,59747007,17],[1,59751021,14],[2,59755000,15],[26,59759000,22],[54,59763000,27],[31,59767000,21],[1,59771000,17],[6,59775007,19],[28,59779000,19],[59,59783000,19],[39,59787014,24],[0,59791028,13],[6,59795000,18],[13,59799000,23],[29,59803000,24],[44,59807021,23],[0,59811007,13],[8,59815000,20],[18,59819007,17],[36,59823007,19],[42,59827007,25],[0,59831000,14],[9,59835000,15],[24,59839021,17],[36,59843000,19],[44,59847007,18],[1,59851000,13],[10,59855000,19],[19,59859000,17],[44,59863007,21],[24,59867007,20],[0,59871028,15],[6,59875014,21],[26,59879014,19],[49,59883007,20],[24,59887000,17],[1,59891000,14],[6,59895007,19],[17,59899028,20],[54,59903007,18],[26,59907000,17],[1,59911007,13],[8,59915049,17],[13,59919014,17],[59,59923007,20],[29,59927000,18],[1,59931000,13],[8,59935000,15],[19,59939028,19],[59,59943000,23],[31,59947007,22],[0,59951014,14],[10,59955007,19],[17,59959007,18],[36,59963014,27],[36,59967014,22],[0,59971007,15],[10,59975000,18],[17,59979000,16],[34,59983000,23],[42,59987021,20],[0,59991000,18],[2,59995000,17],[18,59999000,16],[54,60003028,23],[36,60007000,24],[0,60011007,14],[6,60015007,19],[19,60019000,22],[49,60023014,18],[44,60027014,19],[0,60031000,14],[6,60035042,16],[26,60039014,21],[44,60043000,18],[24,60047014,23],[1,60051014,13],[8,60055000,16],[24,60059000,18],[49,60063000,23],[24,60067007,18],[0,60071000,16],[8,60075035,19],[13,60079014,23],[29,60083014,21],[24,60087000,17],[0,60091007,14],[6,60095063,19],[19,60099028,20],[34,60103014,18],[26,60107000,17],[0,60111028,15],[8,60115021,15],[17,60119007,22],[29,60123000,20],[30,60127007,24],[1,60131070,13],[10,60135028,20],[19,60139014,20],[59,60143042,19],[31,60147007,18],[1,60151049,15],[2,60155028,15],[24,60159021,23],[36,60163000,24],[36,60167014,24],[0,60171021,13],[3,60175070,15],[24,60179070,18],[39,60183000,23],[36,60187007,21],[0,60191014,13],[10,60195049,20],[13,60199028,19],[44,60203000,21],[36,60207000,19],[0,60211035,14],[6,60215021,20],[26,60219007,20],[54,60223007,23],[26,60227028,22],[0,60231014,13],[6,60235014,19],[28,60239007,18],[39,60243035,19],[44,60247007,22],[1,60251000,13],[3,60255000,18],[13,60259007,20],[34,60263014,21],[26,60267014,23],[0,60271000,13],[8,60275049,17],[17,60279063,20],[34,60283007,21],[29,60287014,23],[1,60291028,13],[6,60295035,17],[28,60299042,20],[36,60303007,22],[30,60307014,22],[1,60311007,13],[6,60315028,17],[28,60319035,19],[59,60323035,18],[30,60327007,23],[0,60331021,16],[3,60335014,15],[19,60339000,20],[44,60343007,23],[31,60347007,18],[1,60351007,17],[6,60355014,16],[21,60359000,19],[44,60363000,20],[31,60367000,25],[1,60371028,15],[3,60375000,15],[24,60379000,20],[54,60383007,23],[34,60387000,21],[1,60391021,13],[6,60395000,16],[28,60399007,19],[59,60403007,20],[36,60407000,22],[1,60411014,13],[8,60415000,19],[13,60419007,23],[59,60423000,20],[42,60427007,24],[0,60431014,13],[8,60435035,15],[18,60439014,19],[29,60443056,25],[44,60447007,21],[1,60451000,16],[6,60455021,17],[18,60459007,22],[34,60463000,25],[29,60467021,25],[0,60471000,13],[6,60475014,17],[18,60479000,20],[36,60483000,22],[26,60487007,24],[1,60491014,13],[6,60495091,17],[26,60499021,19],[44,60503007,18],[26,60507000,19],[0,60511000,17],[6,60515000,18],[21,60519000,16],[34,60523035,25],[31,60527014,21],[1,60531000,13],[10,60535014,17],[24,60539000,18],[54,60543007,27],[34,60547014,25],[0,60551000,13],[10,60555007,20],[28,60559007,18],[29,60563014,24],[42,60567028,20],[0,60571007,14],[6,60575021,16],[28,60579000,23],[44,60583035,21],[34,60587000,18],[0,60591000,15],[8,60595021,16],[18,60599014,22],[29,60603000,18],[44,60607021,19],[0,60611007,13],[8,60615014,20],[17,60619000,18],[36,60623007,21],[42,60627007,23],[0,60631000,18],[8,60635007,17],[19,60639007,20],[54,60643028,27],[44,60647007,25],[1,60651014,16],[9,60655049,19],[19,60659000,20],[49,60663014,20],[44,60667000,22],[1,60671007,13],[2,60675014,16],[24,60679007,20],[59,60683021,25],[24,60687000,23],[0,60691007,14],[6,60695021,21],[24,60699000,22],[44,60703049,21],[30,60707014,21],[0,60711014,14],[6,60715014,20],[28,60719007,21],[29,60723014,22],[29,60727000,23],[1,60731014,13],[10,60735028,19],[28,60739000,18],[59,60743000,19],[30,60747000,25],[1,60751049,19],[6,60755000,15],[19,60759021,17],[34,60763007,19],[26,60767049,24],[1,60771014,13],[9,60775007,15],[18,60779007,19],[34,60783000,24],[36,60787007,18],[0,60791000,17],[10,60795007,19],[18,60799000,22],[29,60803042,19],[42,60807014,18],[1,60811014,17],[6,60815021,16],[26,60819021,21],[59,60823084,27],[24,60827021,19],[0,60831028,13],[8,60835021,17],[24,60839007,18],[44,60843000,25],[42,60847000,22],[0,60851007,14],[6,60855007,21],[26,60859007,22],[49,60863000,21],[44,60867000,24],[0,60871000,18],[6,60875042,17],[28,60879007,22],[29,60883014,18],[26,60887007,21],[1,60891000,13],[10,60895014,16],[13,60899007,18],[29,60903007,18],[26,60907000,22],[0,60911014,16],[10,60915049,15],[13,60919000,22],[29,60923000,23],[34,60927021,18],[0,60931035,14],[6,60935021,21],[24,60939028,16],[34,60943000,18],[34,60947014,20],[0,60951014,13],[6,60955014,18],[18,60959000,21],[49,60963021,21],[42,60967028,23],[1,60971014,15],[8,60975014,19],[13,60979035,23],[44,60983007,19],[36,60987007,17],[0,60991000,14],[6,60995000,20],[24,60999007,19],[54,61003014,21],[36,61007000,18],[1,61011000,14],[9,61015091,16],[24,61019000,16],[54,61023007,21],[24,61027021,17],[1,61031021,16],[8,61035035,15],[26,61039000,19],[54,61043000,23],[44,61047007,22],[1,61051000,15],[10,61055084,19],[26,61059049,19],[29,61063007,20],[24,61067007,21],[0,61071000,17],[6,61075014,19],[13,61079000,19],[59,61083049,22],[24,61087000,21],[1,61091000,13],[2,61095035,15],[21,61099021,17],[34,61103056,23],[29,61107007,19],[0,61111014,13],[6,61115000,21],[18,61119056,17],[36,61123000,22],[30,61127007,24],[0,61131049,14],[9,61135007,16],[18,61139049,19],[44,61143007,26],[30,61147000,20],[0,61151028,15],[10,61155007,15],[28,61159021,16],[59,61163021,19],[34,61167007,20],[0,61171021,13],[10,61175000,18],[24,61179000,22],[54,61183007,24],[36,61187007,21],[0,61191014,13],[3,61195007,16],[28,61199007,18],[54,61203000,18],[44,61207021,20],[0,61211007,14],[6,61215007,20],[13,61219007,20],[34,61223014,18],[42,61227007,24],[0,61231014,17],[8,61235007,18],[13,61239000,22],[34,61243007,20],[24,61247014,20],[0,61251021,13],[10,61255014,16],[19,61259070,18],[54,61263035,21],[24,61267007,17],[1,61271007,14],[10,61275007,18],[18,61279000,23],[44,61283014,21],[26,61287007,21],[0,61291021,14],[9,61295077,16],[13,61299035,22],[29,61303035,21],[29,61307077,20],[0,61311014,13],[6,61315014,19],[24,61319007,19],[59,61323021,20],[29,61327000,18],[0,61331021,14],[6,61335049,16],[26,61339007,23],[54,61343007,26],[31,61347007,18],[1,61351007,13],[2,61355028,17],[13,61359014,21],[54,61363000,22],[34,61367007,24],[0,61371021,14],[6,61375035,21],[18,61379077,18],[36,61383021,18],[34,61387000,19],[0,61391028,13],[10,61395007,15],[18,61399014,17],[29,61403000,25],[36,61407000,25],[1,61411028,16],[10,61415000,17],[19,61419014,21],[59,61423042,19],[39,61427000,17],[0,61431000,14],[9,61435028,16],[18,61439000,17],[34,61443049,25],[42,61447000,18],[0,61451035,13],[8,61455056,16],[19,61459000,18],[39,61463000,19],[44,61467000,25],[1,61471021,13],[8,61475007,16],[19,61479049,22],[44,61483000,19],[26,61487007,24],[0,61491021,16],[6,61495035,17],[26,61499007,20],[36,61503035,23],[26,61507000,20],[1,61511007,13],[9,61515000,15],[18,61519028,16],[54,61523000,21],[29,61527000,20],[1,61531000,13],[6,61535021,20],[28,61539000,18],[59,61543000,22],[31,61547007,24],[0,61551056,13],[6,61555014,20],[18,61559014,20],[34,61563007,21],[34,61567007,17],[0,61571021,16],[6,61575007,18],[13,61579049,19],[44,61583021,24],[42,61587021,25],[1,61591007,17],[2,61595028,15],[13,61599042,16],[36,61603000,18],[24,61607028,17],[0,61611007,13],[3,61615028,15],[19,61619000,20],[49,61623014,21],[26,61627028,25],[0,61631042,14],[8,61635035,16],[24,61639007,19],[49,61643007,27],[42,61647000,20],[0,61651007,16],[10,61655000,17],[24,61659000,19],[59,61663014,19],[44,61667000,21],[0,61671000,13],[8,61675063,19],[17,61679021,16],[54,61683000,23],[24,61687000,17],[1,61691000,19],[3,61695000,16],[13,61699007,17],[29,61703007,22],[26,61707000,24],[0,61711014,15],[8,61715007,17],[19,61719021,17],[29,61723000,18],[36,61727028,18],[1,61731014,13],[6,61735035,17],[18,61739007,21],[49,61743028,22],[24,61747049,24],[1,61751007,15],[10,61755007,19],[18,61759000,23],[54,61763028,26],[34,61767007,17],[1,61771028,15],[3,61775014,16],[24,61779014,20],[44,61783007,24],[42,61787021,20],[1,61791007,14],[6,61795056,19],[24,61799007,21],[44,61803000,19],[42,61807014,24],[0,61811007,13],[3,61815000,18],[24,61819000,17],[34,61823028,24],[42,61827007,22],[1,61831035,17],[6,61835000,19],[26,61839000,16],[54,61843000,23],[42,61847000,24],[1,61851000,13],[8,61855000,21],[28,61859000,17],[36,61863021,25],[44,61867000,24],[1,61871007,13],[9,61875000,17],[13,61879000,21],[34,61883007,25],[34,61887035,19],[0,61891007,13],[8,61895028,21],[17,61899000,16],[36,61903007,25],[34,61907028,19],[0,61911028,16],[3,61915007,19],[17,61919049,23],[54,61923028,21],[29,61927000,25],[0,61931021,13],[10,61935028,19],[19,61939000,21],[34,61943042,25],[31,61947007,19],[0,61951000,13],[6,61955000,20],[13,61959028,20],[44,61963000,21],[31,61967000,22],[0,61971077,13],[8,61975000,20],[24,61979000,18],[36,61983035,18],[24,61987035,21],[0,61991000,13],[10,61995007,21],[17,61999021,16],[59,62003007,24],[39,62007007,18],[1,62011014,13],[9,62015035,18],[13,62019007,21],[36,62023021,18],[26,62027028,20],[0,62031000,18],[6,62035014,21],[19,62039021,19],[29,62043000,24],[44,62047007,22],[1,62051000,13],[10,62055028,16],[18,62059007,16],[36,62063007,20],[26,62067014,17],[0,62071014,13],[8,62075007,16],[18,62079000,20],[44,62083014,19],[29,62087014,17],[0,62091007,13],[10,62095014,16],[19,62099000,20],[44,62103007,27],[29,62107007,19],[0,62111028,13],[10,62115091,16],[26,62119014,23],[49,62123007,25],[30,62127007,21],[1,62131000,15],[6,62135021,16],[24,62139000,20],[49,62143000,23],[30,62147000,17],[0,62151028,14],[10,62155035,20],[26,62159000,23],[54,62163000,27],[31,62167000,19],[1,62171014,17],[8,62175014,17],[28,62179000,16],[59,62183000,20],[24,62187035,17],[0,62191000,16],[6,62195000,21],[18,62199014,19],[34,62203007,26],[24,62207028,21],[1,62211014,13],[10,62215014,17],[18,62219007,17],[34,62223000,22],[29,62227035,18],[1,62231021,14],[2,62235014,16],[19,62239007,21],[54,62243028,18],[42,62247000,23],[1,62251000,13],[10,62255000,20],[28,62259028,21],[44,62263007,21],[26,62267014,22],[0,62271000,15],[6,62275056,18],[13,62279028,23],[44,62283000,23],[29,62287014,20],[0,62291049,15],[6,62295007,16],[28,62299014,23],[49,62303000,18],[29,62307007,18],[0,62311014,15],[8,62315007,18],[26,62319000,17],[39,62323035,24],[29,62327000,25],[0,62331035,13],[8,62335042,15],[19,62339084,20],[54,62343049,21],[36,62347021,21],[0,62351000,18],[10,62355007,21],[26,62359042,23],[29,62363000,25],[31,62367000,24],[0,62371007,16],[10,62375000,17],[17,62379000,16],[36,62383007,21],[34,62387000,25],[0,62391028,13],[8,62395021,16],[18,62399000,16],[39,62403007,18],[36,62407000,25],[0,62411021,15],[9,62415021,20],[24,62419014,20],[44,62423007,27],[44,62427014,21],[0,62431000,16],[8,62435007,18],[13,62439028,20],[59,62443021,19],[42,62447000,23],[1,62451000,13],[10,62455014,20],[28,62459014,22],[54,62463007,19],[26,62467014,17],[0,62471014,16],[6,62475028,19],[17,62479021,17],[59,62483007,18],[26,62487007,21],[1,62491000,13],[6,62495021,19],[28,62499000,23],[59,62503000,19],[26,62507000,19],[0,62511000,15],[3,62515007,15],[17,62519063,17],[29,62523000,22],[29,62527000,21],[1,62531014,14],[6,62535007,17],[17,62539000,17],[49,62543028,22],[30,62547000,19],[0,62551000,13],[9,62555014,19],[13,62559042,16],[36,62563000,20],[31,62567000,25],[0,62571007,13],[8,62575000,15],[19,62579000,21],[44,62583007,18],[36,62587007,20],[1,62591021,14],[2,62595056,17],[21,62599000,16],[44,62603000,27],[36,62607000,22],[0,62611007,14],[10,62615000,19],[26,62619007,18],[49,62623000,18],[44,62627014,25],[0,62631000,14],[10,62635035,19],[18,62639028,18],[54,62643000,20],[29,62647028,17],[0,62651021,13],[8,62655014,15],[28,62659000,17],[59,62663000,19],[26,62667014,23],[0,62671000,13],[6,62675000,21],[13,62679000,20],[44,62683028,27],[26,62687007,21],[0,62691035,16],[8,62695000,16],[18,62699007,20],[49,62703028,25],[34,62707028,24],[0,62711000,14],[8,62715035,18],[19,62719007,21],[39,62723007,18],[30,62727007,20],[1,62731000,14],[10,62735000,21],[13,62739035,16],[44,62743007,26],[31,62747007,22],[1,62751007,15],[2,62755000,15],[28,62759021,22],[44,62763000,22],[34,62767007,17],[0,62771007,14],[6,62775007,16],[24,62779000,16],[29,62783021,21],[36,62787007,20],[1,62791007,15],[10,62795021,16],[13,62799014,21],[54,62803000,25],[36,62807000,20],[0,62811007,13],[8,62815042,16],[28,62819000,21],[59,62823000,22],[39,62827000,17],[0,62831014,13],[10,62835007,18],[13,62839000,22],[29,62843000,21],[42,62847000,19],[1,62851000,13],[10,62855000,21],[18,62859007,21],[34,62863056,27],[44,62867000,23],[0,62871056,13],[10,62875035,17],[18,62879000,16],[54,62883084,18],[24,62887000,22],[1,62891000,14],[8,62895014,20],[24,62899014,16],[59,62903028,19],[29,62907007,19],[0,62911000,14],[6,62915000,15],[13,62919028,16],[54,62923014,25],[29,62927000,20],[1,62931014,13],[8,62935000,16],[28,62939014,16],[49,62943000,21],[31,62947007,18],[0,62951000,16],[10,62955091,21],[17,62959021,22],[54,62963000,25],[31,62967000,17],[1,62971042,13],[10,62975000,16],[28,62979000,22],[29,62983007,18],[34,62987000,17],[1,62991007,16],[8,62995021,17],[18,62999014,21],[34,63003007,23],[39,63007007,19],[1,63011000,13],[3,63015000,15],[19,63019014,21],[34,63023000,26],[24,63027021,20],[0,63031000,19],[8,63035007,17],[19,63039007,16],[54,63043028,18],[34,63047049,25],[1,63051000,16],[10,63055014,20],[19,63059000,20],[44,63063007,19],[24,63067007,17],[0,63071000,17],[10,63075007,15],[24,63079007,17],[49,63083007,19],[24,63087000,19],[1,63091014,13],[6,63095021,20],[24,63099000,18],[49,63103000,21],[36,63107035,18],[1,63111007,13],[2,63115000,20],[13,63119014,17],[54,63123000,20],[30,63127007,21],[1,63131000,14],[9,63135021,16],[13,63139007,18],[34,63143014,21],[34,63147014,23],[1,63151007,15],[6,63155000,19],[18,63159014,19],[54,63163042,22],[31,63167000,19],[1,63171014,13],[10,63175014,17],[18,63179007,20],[39,63183014,18],[36,63187007,17],[1,63191007,14],[2,63195056,16],[19,63199007,18],[39,63203007,19],[34,63207063,21],[0,63211007,16],[10,63215000,21],[26,63219021,22],[34,63223042,21],[42,63227007,23],[1,63231007,13],[9,63235028,16],[28,63239021,20],[44,63243000,25],[42,63247000,22],[1,63251000,16],[10,63255028,16],[24,63259000,18],[49,63263000,18],[44,63267000,18],[0,63271000,19],[6,63275000,17],[28,63279007,18],[34,63283021,26],[30,63287021,22],[0,63291007,15],[8,63295000,20],[19,63299028,16],[59,63303000,20],[29,63307007,19],[1,63311007,13],[10,63315007,17],[18,63319014,23],[36,63323014,20],[34,63327021,21],[0,63331021,14],[10,63335000,18],[17,63339000,18],[34,63343000,18],[31,63347007,23],[1,63351007,13],[2,63355000,15],[26,63359028,23],[36,63363000,19],[34,63367007,18],[0,63371091,16],[6,63375007,21],[26,63379021,16],[49,63383014,18],[44,63387028,25],[0,63391000,13],[6,63395000,16],[28,63399021,16],[44,63403000,18],[39,63407007,17],[1,63411014,14],[8,63415000,21],[24,63419000,19],[54,63423007,26],[24,63427021,25],[0,63431014,16],[10,63435007,15],[26,63439000,20],[59,63443007,22],[42,63447000,24],[0,63451021,13],[10,63455000,15],[17,63459014,20],[34,63463014,21],[26,63467014,19],[0,63471000,14],[8,63475021,18],[17,63479007,20],[34,63483007,24],[26,63487007,21],[1,63491000,13],[6,63495007,19],[18,63499007,18],[44,63503021,27],[26,63507000,25],[1,63511021,15],[2,63515028,16],[18,63519000,20],[36,63523000,24],[29,63527000,22],[0,63531007,15],[3,63535028,15],[24,63539014,22],[44,63543007,24],[31,63547007,17],[1,63551007,15],[2,63555014,16],[24,63559007,16],[59,63563021,23],[34,63567007,22],[0,63571007,16],[6,63575021,17],[17,63579028,21],[59,63583070,18],[42,63587021,21],[0,63591014,13],[8,63595021,16],[13,63599014,19],[54,63603000,20],[36,63607000,24],[0,63611007,13],[6,63615007,17],[28,63619000,17],[29,63623007,22],[26,63627028,23],[1,63631007,13],[6,63635000,21],[13,63639000,16],[44,63643028,25],[36,63647126,23],[1,63651028,14],[6,63655035,17],[17,63659000,21],[49,63663028,20],[36,63667049,20],[0,63671000,17],[10,63675007,19],[18,63679000,16],[36,63683000,20],[31,63687028,20],[1,63691000,14],[6,63695021,21],[19,63699000,19],[59,63703028,23],[29,63707007,20],[1,63711007,15],[6,63715014,19],[26,63719014,17],[44,63723000,22],[29,63727000,18],[0,63731007,13],[8,63735014,15],[28,63739014,18],[54,63743007,24],[30,63747000,18],[0,63751000,17],[6,63755000,16],[26,63759000,17],[54,63763000,25],[31,63767000,19],[1,63771000,13],[8,63775000,16],[18,63779021,18],[29,63783007,18],[34,63787000,21],[1,63791007,13],[3,63795021,16],[13,63799000,17],[29,63803000,21],[44,63807021,20],[1,63811000,14],[8,63815028,18],[19,63819014,16],[34,63823000,27],[39,63827000,24],[0,63831000,16],[10,63835035,20],[18,63839000,20],[49,63843021,21],[42,63847000,20],[0,63851021,14],[8,63855014,16],[18,63859049,17],[44,63863007,27],[44,63867000,18],[1,63871021,13],[8,63875007,18],[24,63879007,16],[49,63883007,26],[26,63887007,18],[1,63891028,17],[10,63895014,20],[13,63899021,20],[34,63903028,20],[26,63907000,21],[0,63911000,14],[10,63915007,20],[19,63919035,20],[44,63923042,18],[29,63927000,17],[1,63931028,13],[6,63935021,17],[28,63939000,19],[59,63943000,26],[39,63947028,18],[0,63951000,13],[8,63955021,18],[18,63959014,22],[36,63963014,19],[31,63967000,20],[0,63971021,14],[8,63975014,19],[17,63979000,18],[36,63983007,27],[42,63987021,25],[0,63991000,13],[6,63995000,21],[19,63999007,23],[36,64003000,23],[36,64007000,17],[1,64011014,14],[8,64015000,17],[24,64019014,16],[29,64023035,23],[39,64027000,17],[0,64031014,13],[9,64035000,18],[19,64039049,21],[44,64043000,25],[26,64047021,21],[1,64051000,13],[10,64055000,18],[24,64059000,20],[49,64063000,27],[44,64067000,17],[1,64071007,13],[2,64075000,17],[18,64079028,17],[54,64083000,24],[24,64087000,18],[0,64091007,14],[8,64095014,16],[13,64099007,22],[59,64103000,22],[30,64107014,25],[0,64111000,19],[6,64115000,18],[18,64119014,23],[29,64123000,20],[29,64127000,23],[0,64131021,13],[8,64135000,16],[19,64139014,22],[36,64143007,22],[31,64147007,24],[1,64151021,13],[2,64155014,21],[18,64159000,18],[36,64163000,20],[34,64167077,22],[1,64171000,17],[10,64175000,17],[19,64179000,18],[44,64183007,20],[34,64187000,23],[0,64191000,13],[3,64195007,15],[24,64199007,22],[44,64203000,20],[44,64207021,21],[1,64211014,15],[10,64215028,17],[24,64219000,23],[49,64223000,25],[26,64227028,21],[1,64231007,13],[8,64235007,17],[26,64239000,19],[54,64243000,26],[24,64247014,18],[1,64251000,13],[8,64255000,17],[17,64259014,18],[34,64263014,25],[24,64267007,24],[1,64271007,16],[10,64275049,16],[13,64279000,17],[34,64283007,18],[24,64287000,20],[1,64291000,17],[6,64295021,20],[24,64299028,22],[44,64303021,21],[26,64307000,19],[0,64311014,14],[6,64315014,20],[18,64319000,16],[44,64323070,22],[29,64327000,24],[1,64331000,14],[8,64335056,19],[28,64339028,20],[29,64343035,18],[42,64347035,20],[0,64351000,13],[6,64355000,16],[24,64359007,21],[54,64363070,20],[31,64367000,25],[1,64371000,13],[10,64375014,15],[24,64379000,16],[59,64383014,23],[42,64387021,23],[1,64391049,15],[8,64395035,18],[26,64399000,18],[54,64403000,18],[44,64407021,24],[0,64411007,14],[10,64415000,20],[19,64419028,16],[59,64423000,23],[42,64427007,23],[1,64431021,14],[2,64435000,15],[26,64439042,21],[49,64443035,26],[42,64447000,19],[1,64451000,15],[8,64455014,20],[19,64459014,20],[54,64463035,27],[26,64467014,23],[1,64471049,13],[6,64475000,16],[24,64479021,16],[49,64483021,19],[24,64487000,18],[1,64491028,13],[9,64495007,15],[19,64499000,16],[59,64503028,22],[44,64507056,22],[1,64511007,18],[10,64515007,19],[13,64519028,19],[29,64523084,18],[30,64527007,20],[1,64531000,13],[6,64535063,16],[24,64539000,19],[29,64543021,23],[34,64547014,17],[0,64551014,13],[3,64555007,18],[28,64559007,23],[44,64563042,25],[36,64567014,20],[0,64571021,16],[3,64575000,15],[13,64579007,17],[29,64583007,20],[34,64587000,20],[0,64591000,13],[6,64595000,20],[26,64599042,21],[29,64603000,20],[36,64607000,19],[0,64611007,13],[10,64615014,21],[24,64619028,18],[34,64623000,26],[39,64627000,17],[1,64631007,15],[10,64635007,15],[28,64639035,18],[36,64643000,19],[44,64647007,18],[1,64651000,13],[10,64655042,18],[21,64659007,18],[49,64663014,22],[26,64667014,24],[0,64671000,13],[2,64675000,18],[28,64679021,16],[54,64683014,22],[29,64687014,18],[1,64691000,14],[8,64695014,17],[28,64699014,19],[49,64703000,21],[30,64707014,25],[1,64711007,13],[10,64715021,18],[28,64719007,19],[34,64723021,22],[24,64727056,19],[1,64731000,14],[10,64735014,18],[13,64739007,20],[29,64743007,19],[34,64747014,23],[0,64751014,15],[10,64755007,20],[24,64759035,21],[29,64763000,19],[31,64767000,22],[1,64771000,13],[10,64775000,15],[24,64779028,17],[34,64783000,27],[34,64787000,19],[0,64791000,13],[6,64795014,19],[19,64799007,22],[36,64803000,20],[36,64807000,18],[1,64811000,15],[10,64815028,17],[19,64819000,20],[54,64823021,19],[42,64827007,23],[1,64831007,14],[9,64835014,15],[24,64839007,20],[44,64843000,23],[44,64847007,24],[0,64851077,14],[8,64855000,16],[24,64859000,20],[49,64863000,21],[24,64867007,17],[0,64871014,15],[9,64875000,16],[28,64879007,21],[59,64883007,26],[31,64887028,18],[1,64891000,16],[6,64895021,15],[28,64899000,22],[59,64903000,21],[30,64907014,18],[1,64911007,13],[6,64915014,16],[19,64919021,16],[29,64923000,20],[30,64927007,24],[1,64931000,13],[8,64935014,19],[18,64939007,20],[34,64943000,18],[30,64947000,17],[0,64951000,13],[8,64955007,19],[19,64959007,17],[44,64963014,22],[39,64967021,22],[1,64971000,14],[8,64975042,19],[19,64979000,16],[44,64983007,22],[34,64987000,25],[0,64991000,14],[10,64995007,16],[17,64999035,19],[49,65003007,19],[24,65007028,19],[0,65011007,14],[8,65015028,15],[26,65019007,21],[49,65023000,21],[39,65027000,18],[0,65031000,13],[2,65035000,15],[26,65039000,19],[59,65043007,21],[42,65047000,17],[0,65051035,14],[8,65055014,18],[28,65059000,19],[34,65063014,24],[29,65067021,19],[0,65071000,13],[8,65075007,15],[19,65079021,17],[36,65083014,19],[26,65087007,17],[1,65091014,13],[10,65095014,18],[24,65099028,19],[34,65103000,23],[29,65107007,22],[0,65111014,16],[10,65115049,18],[18,65119000,21],[44,65123014,21],[29,65127000,24],[0,65131007,17],[10,65135000,16],[24,65139014,16],[44,65143007,27],[30,65147000,21],[1,65151007,13],[6,65155014,20],[28,65159021,18],[54,65163014,21],[36,65167014,22],[0,65171021,13],[10,65175070,21],[24,65179000,17],[49,65183000,24],[39,65187014,20],[0,65191028,14],[9,65195014,15],[28,65199007,17],[59,65203007,21],[29,65207042,22],[0,65211007,13],[8,65215000,21],[21,65219035,18],[36,65223021,19],[39,65227000,18],[0,65231000,17],[10,65235007,19],[13,65239000,23],[29,65243000,23],[42,65247000,21],[1,65251056,13],[10,65255000,20],[17,65259000,17],[34,65263000,22],[30,65267028,23],[0,65271014,14],[2,65275000,18],[18,65279000,16],[44,65283014,23],[26,65287007,21],[0,65291021,14],[6,65295007,15],[13,65299035,21],[49,65303014,19],[31,65307021,18],[1,65311007,14],[10,65315063,17],[24,65319007,16],[44,65323000,23],[30,65327007,24],[1,65331000,14],[2,65335021,19],[28,65339014,19],[54,65343063,22],[31,65347007,19],[0,65351000,13],[8,65355035,20],[26,65359000,17],[54,65363000,18],[31,65367000,19],[0,65371007,14],[2,65375007,18],[17,65379014,19],[59,65383000,27],[36,65387007,19],[0,65391000,14],[3,65395007,16],[18,65399014,18],[29,65403000,21],[39,65407007,21],[1,65411000,15],[3,65415000,20],[17,65419000,18],[34,65423000,19],[42,65427007,20],[0,65431014,14],[10,65435021,19],[18,65439000,16],[54,65443028,25],[42,65447000,23],[1,65451028,13],[3,65455028,17],[19,65459000,17],[44,65463007,18],[44,65467000,17],[0,65471000,14],[10,65475007,19],[24,65479007,19],[44,65483000,23],[24,65487000,18],[1,65491000,18],[8,65495028,18],[19,65499042,23],[49,65503000,24],[29,65507007,17],[0,65511028,16],[8,65515021,17],[17,65519021,19],[59,65523007,21],[30,65527007,17],[1,65531014,13],[9,65535021,15],[28,65539000,16],[29,65543007,21],[31,65547007,21],[0,65551014,13],[10,65555021,21],[21,65559028,16],[29,65563000,21],[39,65567021,20],[0,65571035,13],[6,65575035,20],[17,65579000,20],[34,65583000,18],[42,65587021,23],[0,65591014,15],[10,65595091,18],[18,65599000,17],[44,65603014,26],[29,65607042,17],[0,65611007,15],[2,65615007,20],[19,65619000,17],[39,65623000,23],[42,65627007,22],[0,65631028,13],[6,65635056,21],[24,65639007,19],[54,65643014,27],[24,65647014,22],[1,65651000,13],[6,65655007,16],[26,65659007,19],[54,65663007,25],[26,65667014,22],[1,65671007,13],[3,65675035,20],[26,65679000,21],[36,65683028,23],[24,65687000,24],[1,65691000,14],[10,65695014,19],[28,65699000,18],[29,65703007,25],[31,65707021,20],[0,65711014,14],[2,65715014,18],[13,65719000,20],[29,65723000,24],[29,65727000,19],[0,65731007,13],[10,65735000,18],[13,65739049,20],[36,65743007,27],[30,65747000,18],[0,65751000,14],[6,65755014,17],[24,65759021,18],[39,65763007,22],[31,65767000,19],[0,65771035,13],[8,65775014,17],[19,65779000,17],[59,65783028,23],[36,65787007,20],[0,65791000,13],[8,65795007,19],[28,65799021,23],[44,65803056,26],[24,65807028,22],[1,65811000,14],[8,65815000,17],[28,65819014,16],[59,65823014,20],[44,65827014,17],[0,65831000,13],[8,65835035,21],[17,65839021,16],[59,65843007,26],[44,65847007,25],[1,65851000,13],[8,65855028,16],[28,65859000,19],[36,65863021,18],[44,65867000,19],[0,65871000,14],[3,65875007,16],[13,65879000,19],[49,65883035,20],[26,65887007,21],[1,65891000,13],[10,65895028,15],[19,65899014,19],[36,65903007,25],[26,65907000,23],[1,65911021,13],[6,65915000,16],[19,65919007,21],[36,65923000,18],[29,65927000,21],[1,65931000,20],[6,65935035,16],[24,65939014,19],[59,65943028,24],[31,65947007,17],[0,65951000,14],[10,65955007,15],[24,65959007,19],[44,65963000,27],[34,65967007,19],[0,65971007,15],[6,65975063,15],[18,65979035,18],[34,65983028,22],[34,65987000,20],[1,65991021,13],[6,65995014,17],[13,65999014,19],[54,66003000,18],[36,66007000,22],[1,66011014,13],[6,66015049,17],[28,66019000,19],[36,66023021,18],[42,66027007,17],[0,66031000,17],[8,66035007,20],[17,66039007,20],[36,66043014,26],[42,66047000,21],[0,66051021,13],[8,66055000,20],[17,66059000,16],[59,66063042,23],[24,66067007,17],[0,66071014,15],[6,66075028,17],[18,66079000,21],[59,66083035,19],[29,66087014,25],[0,66091007,14],[8,66095028,17],[13,66099035,19],[34,66103042,18],[30,66107014,21],[0,66111014,18],[10,66115035,16],[28,66119021,23],[44,66123000,18],[29,66127000,23],[0,66131007,14],[8,66135014,16],[26,66139007,18],[49,66143000,19],[30,66147000,21],[0,66151000,14],[6,66155042,19],[26,66159056,22],[54,66163000,18],[31,66167000,18],[0,66171049,17],[10,66175098,17],[28,66179000,19],[36,66183021,26],[36,66187007,21],[1,66191007,16],[8,66195035,17],[17,66199007,20],[44,66203028,24],[44,66207021,22],[0,66211035,14],[2,66215007,18],[17,66219000,16],[36,66223007,27],[39,66227000,23],[0,66231000,13],[8,66235021,21],[18,66239000,21],[49,66243021,21],[44,66247007,21],[0,66251007,14],[3,66255000,15],[19,66259000,16],[39,66263000,21],[24,66267007,19],[0,66271014,15],[10,66275021,21],[24,66279007,16],[29,66283028,18],[26,66287007,22],[1,66291000,13],[9,66295007,16],[24,66299000,16],[49,66303000,18],[30,66307014,20],[1,66311007,14],[6,66315028,19],[28,66319007,16],[34,66323021,26],[31,66327014,24],[0,66331007,15],[3,66335056,17],[13,66339007,20],[49,66343042,26],[30,66347000,17],[0,66351028,13],[2,66355000,15],[13,66359000,18],[59,66363049,20],[44,66367035,20],[1,66371014,15],[6,66375007,19],[17,66379000,16],[54,66383035,18],[36,66387007,18],[0,66391000,15],[6,66395000,16],[28,66399035,16],[36,66403056,24],[36,66407000,17],[1,66411000,16],[8,66415000,18],[13,66419035,18],[36,66423049,26],[39,66427000,24],[0,66431000,18],[2,66435014,18],[24,66439063,21],[59,66443021,19],[26,66447021,19],[1,66451014,14],[10,66455000,17],[24,66459000,20],[59,66463014,22],[44,66467000,18],[1,66471035,13],[3,66475007,15],[28,66479007,21],[54,66483000,24],[24,66487000,17],[1,66491028,13],[6,66495049,17],[17,66499014,18],[59,66503000,19],[31,66507021,22],[1,66511007,13],[9,66515014,16],[13,66519056,22],[44,66523028,25],[36,66527028,23],[0,66531021,13],[8,66535000,17],[26,66539035,18],[36,66543007,23],[44,66547042,18],[0,66551000,14],[10,66555007,20],[18,66559000,18],[36,66563000,19],[31,66567000,18],[0,66571007,14],[8,66575028,20],[19,66579000,19],[44,66583007,27],[34,66587000,17],[0,66591014,13],[6,66595014,15],[24,66599063,20],[44,66603000,18],[42,66607014,20],[1,66611000,14],[10,66615028,16],[24,66619000,19],[54,66623007,26],[42,66627007,18],[1,66631007,14],[6,66635000,17],[13,66639014,19],[59,66643007,23],[24,66647014,18],[1,66651014,13],[8,66655042,19],[28,66659000,18],[59,66663000,24],[44,66667000,19],[0,66671014,16],[8,66675035,17],[13,66679000,16],[34,66683007,23],[24,66687000,23],[1,66691014,14],[6,66695021,21],[18,66699007,16],[34,66703000,23],[26,66707000,25],[0,66711000,17],[10,66715035,21],[24,66719021,22],[54,66723028,19],[31,66727014,18],[1,66731000,14],[10,66735028,16],[28,66739028,18],[54,66743021,18],[30,66747000,24],[1,66751007,14],[8,66755007,16],[28,66759021,23],[54,66763014,24],[31,66767000,17],[1,66771000,13],[8,66775000,15],[24,66779000,17],[44,66783105,19],[34,66787000,17],[0,66791042,14],[10,66795007,17],[26,66799000,21],[54,66803000,25],[36,66807000,18],[1,66811000,13],[10,66815000,16],[17,66819014,16],[59,66823000,27],[39,66827000,21],[0,66831000,15],[8,66835021,21],[19,66839021,16],[29,66843000,21],[30,66847035,25],[1,66851000,13],[6,66855007,21],[17,66859000,18],[54,66863035,26],[44,66867000,18],[0,66871000,14],[9,66875014,15],[19,66879007,20],[49,66883021,18],[30,66887021,21],[1,66891112,16],[6,66895035,15],[17,66899042,19],[49,66903014,20],[26,66907000,18],[0,66911014,13],[8,66915035,16],[13,66919028,17],[44,66923000,18],[29,66927000,18],[1,66931000,15],[10,66935000,21],[24,66939000,16],[49,66943000,23],[30,66947000,17],[0,66951000,13],[3,66955049,15],[28,66959007,23],[59,66963007,18],[36,66967014,21],[1,66971000,14],[8,66975014,15],[18,66979021,20],[34,66983014,27],[36,66987007,18],[0,66991000,13],[6,66995042,19],[13,66999000,19],[36,67003014,27],[42,67007014,21],[1,67011000,13],[3,67015028,18],[19,67019014,17],[34,67023000,19],[24,67027021,17],[0,67031028,13],[10,67035007,17],[24,67039021,21],[44,67043014,27],[42,67047000,21],[1,67051014,16],[10,67055000,21],[19,67059000,19],[29,67063035,22],[44,67067000,22],[0,67071000,14],[10,67075035,20],[24,67079007,19],[34,67083035,23],[29,67087014,17],[1,67091014,15],[6,67095007,16],[28,67099014,21],[29,67103021,21],[26,67107000,22],[0,67111014,13],[10,67115021,18],[26,67119000,19],[59,67123007,21],[30,67127007,24],[1,67131014,13],[6,67135035,17],[13,67139007,20],[59,67143000,18],[39,67147028,21],[0,67151000,13],[2,67155014,21],[13,67159000,20],[34,67163007,22],[42,67167028,23],[1,67171014,13],[6,67175021,20],[17,67179000,16],[49,67183028,19],[34,67187000,22],[1,67191007,15],[10,67195035,17],[19,67199007,23],[44,67203014,18],[36,67207000,19],[1,67211000,15],[9,67215021,15],[24,67219014,22],[44,67223063,18],[44,67227014,21],[0,67231000,13],[6,67235000,16],[24,67239007,19],[44,67243000,26],[42,67247000,24],[1,67251014,13],[9,67255007,16],[24,67259000,17],[49,67263000,22],[44,67267000,23],[1,67271035,13],[10,67275007,16],[26,67279000,20],[34,67283021,23],[29,67287014,22],[1,67291000,13],[10,67295000,15],[13,67299007,22],[59,67303000,20],[26,67307000,22],[0,67311014,14],[8,67315021,16],[17,67319007,16],[29,67323000,24],[30,67327007,20],[0,67331007,14],[8,67335014,19],[18,67339007,21],[34,67343000,19],[30,67347000,20],[0,67351028,14],[6,67355000,20],[18,67359000,16],[36,67363000,22],[36,67367014,17],[0,67371049,14],[2,67375021,17],[24,67379014,19],[39,67383000,19],[44,67387028,25],[0,67391014,13],[10,67395007,16],[26,67399014,23],[34,67403035,26],[36,67407000,24],[1,67411000,19],[10,67415000,16],[24,67419000,16],[54,67423007,23],[39,67427000,19],[0,67431000,13],[2,67435000,17],[28,67439007,21],[59,67443007,24],[42,67447000,25],[0,67451021,13],[6,67455007,19],[19,67459028,19],[59,67463000,20],[44,67467000,20],[0,67471000,14],[10,67475021,17],[17,67479007,21],[29,67483000,18],[24,67487000,17],[1,67491028,13],[8,67495042,17],[24,67499028,16],[34,67503000,24],[30,67507014,21],[0,67511000,14],[10,67515007,19],[18,67519000,19],[36,67523000,20],[31,67527014,25],[1,67531000,13],[6,67535021,17],[28,67539084,19],[44,67543007,20],[31,67547007,17]];
// Keys 684–707 belong to repairs. Keep all earlier boards stable.
decks10.length=firstKey13*5;decks10.push(...[[0,113339028,13],[2,113343000,18],[17,113347035,22],[44,113351000,24],[44,113355007,19],[1,113359000,13],[8,113363014,19],[17,113367028,16],[59,113371014,25],[44,113375000,17],[0,113379000,13],[10,113383021,20],[28,113387007,17],[49,113391049,18],[24,113395000,19],[1,113399000,13],[8,113403000,16],[18,113407021,19],[36,113411021,20],[36,113415035,22],[0,113419000,14],[10,113423049,21],[19,113427021,20],[36,113431014,18],[29,113435000,18],[1,113439014,13],[10,113443000,19],[17,113447000,16],[36,113451007,18],[30,113455000,18],[1,113459007,13],[9,113463028,17],[19,113467007,16],[44,113471014,20],[31,113475000,24],[1,113479056,18],[2,113483035,18],[19,113487000,22],[44,113491007,20],[42,113495021,20],[1,113499007,18],[6,113503000,21],[28,113507021,16],[54,113511014,23],[24,113515028,21],[1,113519000,13],[9,113523007,16],[24,113527000,20],[34,113531028,25],[44,113535014,19],[0,113539014,13],[3,113543021,17],[28,113547007,17],[44,113551042,25],[31,113555042,18],[1,113559000,16],[10,113563000,19],[13,113567007,20],[59,113571000,22],[29,113575021,23],[0,113579000,15],[3,113583007,17],[18,113587014,16],[36,113591014,18],[26,113595007,17],[1,113599042,13],[10,113603028,19],[24,113607028,21],[34,113611000,22],[42,113615049,23],[0,113619014,15],[6,113623000,16],[28,113627035,22],[39,113631007,23],[30,113635007,22],[1,113639000,14],[8,113643000,15],[19,113647000,17],[39,113651000,20],[36,113655021,18],[0,113659000,13],[10,113663007,18],[28,113667021,20],[29,113671028,21],[42,113675028,20],[0,113679007,14],[10,113683000,15],[24,113687000,19],[34,113691028,18],[44,113695028,20],[1,113699007,13],[8,113703021,16],[26,113707000,19],[54,113711056,24],[30,113715049,17],[1,113719000,14],[6,113723007,21],[26,113727049,18],[29,113731007,18],[44,113735014,20],[0,113739000,17],[10,113743021,20],[13,113747000,20],[36,113751014,22],[26,113755021,22],[1,113759014,13],[10,113763014,18],[18,113767007,19],[36,113771007,25],[24,113775007,22],[0,113779014,13],[6,113783028,18],[19,113787007,18],[39,113791007,20],[29,113795014,17],[1,113799000,15],[10,113803000,21],[24,113807014,21],[49,113811014,21],[29,113815007,18],[1,113819021,16],[8,113823021,16],[26,113827014,23],[54,113831014,18],[29,113835000,18],[1,113839014,15],[8,113843098,16],[24,113847056,17],[59,113851014,18],[31,113855007,23],[0,113859000,14],[6,113863000,16],[26,113867000,21],[34,113871021,19],[31,113875000,17],[0,113879035,14],[10,113883014,15],[19,113887028,16],[29,113891007,23],[39,113895014,22],[1,113899007,13],[3,113903021,18],[13,113907000,18],[44,113911028,23],[36,113915000,24],[1,113919000,14],[6,113923063,15],[19,113927014,22],[34,113931000,25],[42,113935007,23],[1,113939021,13],[6,113943014,20],[18,113947000,22],[54,113951028,21],[42,113955000,20],[0,113959035,18],[8,113963098,21],[28,113967028,20],[44,113971007,26],[29,113975021,17],[0,113979000,13],[6,113983042,17],[13,113987028,18],[44,113991000,20],[24,113995000,21],[1,113999000,14],[10,114003056,16],[26,114007007,18],[59,114011014,25],[26,114015000,17],[0,114019000,15],[10,114023007,16],[13,114027014,16],[29,114031014,25],[30,114035007,20],[1,114039000,14],[2,114043007,15],[13,114047007,21],[59,114051000,22],[36,114055021,23],[0,114059000,18],[8,114063021,21],[24,114067091,19],[34,114071007,22],[34,114075007,23],[1,114079000,15],[6,114083007,19],[19,114087014,21],[36,114091007,21],[36,114095007,25],[1,114099007,14],[8,114103007,15],[19,114107007,21],[36,114111000,22],[39,114115007,17],[0,114119035,14],[10,114123014,20],[19,114127000,22],[59,114131028,18],[42,114135007,20],[0,114139000,13],[6,114143028,17],[28,114147021,22],[44,114151000,21],[24,114155014,17],[0,114159007,15],[10,114163000,18],[19,114167042,20],[49,114171000,20],[44,114175070,23],[0,114179000,13],[6,114183014,16],[26,114187000,23],[54,114191000,21],[24,114195000,19],[1,114199000,15],[6,114203007,16],[28,114207000,19],[29,114211007,22],[26,114215000,18],[1,114219007,15],[6,114223000,17],[13,114227000,17],[29,114231056,19],[29,114235000,19],[1,114239000,17],[10,114243014,19],[18,114247007,16],[44,114251021,20],[34,114255014,22],[0,114259014,13],[10,114263007,21],[18,114267000,20],[36,114271000,21],[31,114275000,17],[0,114279007,13],[10,114283000,15],[19,114287000,16],[44,114291007,25],[39,114295014,18],[0,114299000,15],[6,114303014,17],[24,114307007,17],[44,114311000,19],[24,114315028,25],[0,114319007,17],[6,114323007,16],[28,114327014,16],[29,114331021,25],[39,114335000,18],[0,114339028,14],[10,114343021,18],[17,114347021,22],[29,114351014,24],[26,114355021,21],[1,114359000,13],[8,114363042,19],[28,114367000,20],[59,114371000,22],[29,114375021,21],[1,114379021,17],[2,114383014,20],[13,114387000,19],[29,114391000,18],[24,114395000,19],[1,114399014,15],[6,114403063,18],[17,114407000,22],[36,114411007,27],[26,114415000,23],[1,114419007,13],[8,114423021,21],[26,114427028,20],[54,114431028,21],[29,114435000,23],[0,114439007,14],[6,114443007,16],[24,114447014,23],[54,114451021,20],[30,114455000,20],[0,114459000,14],[6,114463000,17],[24,114467007,19],[59,114471021,20],[31,114475070,20],[0,114479021,15],[8,114483000,21],[26,114487007,16],[49,114491000,22],[36,114495007,22],[0,114499028,13],[2,114503014,15],[26,114507000,17],[44,114511042,19],[44,114515021,19],[1,114519000,13],[6,114523063,17],[13,114527007,16],[59,114531000,23],[39,114535000,19],[1,114539007,15],[2,114543000,15],[18,114547014,22],[29,114551056,18],[42,114555000,18],[0,114559049,15],[3,114563000,18],[19,114567014,19],[34,114571000,18],[44,114575000,24],[0,114579000,14],[6,114583000,20],[18,114587000,18],[36,114591000,22],[26,114595007,20],[1,114599000,14],[8,114603000,15],[24,114607014,16],[39,114611000,18],[26,114615000,23],[0,114619000,15],[10,114623007,15],[24,114627007,17],[44,114631000,24],[30,114635007,18],[0,114639007,13],[2,114643007,15],[24,114647000,19],[49,114651000,19],[30,114655000,17],[0,114659014,13],[6,114663014,18],[28,114667007,17],[34,114671021,20],[31,114675000,21],[0,114679021,14],[9,114683021,19],[28,114687000,18],[29,114691007,20],[42,114695021,21],[1,114699021,13],[6,114703000,17],[18,114707014,22],[36,114711014,25],[36,114715000,18],[1,114719000,16],[6,114723035,18],[19,114727014,17],[54,114731035,24],[42,114735007,17],[1,114739007,13],[6,114743028,17],[24,114747021,18],[54,114751028,21],[42,114755000,19],[1,114759028,15],[10,114763000,19],[26,114767021,23],[34,114771042,25],[44,114775000,19],[1,114779007,13],[3,114783007,16],[24,114787007,20],[29,114791028,23],[24,114795000,20],[1,114799000,14],[2,114803035,17],[24,114807000,23],[59,114811014,18],[29,114815007,18],[0,114819028,13],[8,114823007,19],[28,114827007,16],[54,114831000,23],[29,114835000,24],[1,114839028,18],[10,114843014,19],[18,114847021,16],[59,114851000,19],[31,114855007,19],[0,114859000,14],[6,114863070,20],[28,114867049,20],[29,114871000,26],[34,114875007,21],[0,114879021,13],[10,114883000,19],[17,114887000,20],[36,114891007,18],[34,114895000,18],[0,114899000,13],[2,114903000,15],[19,114907007,23],[44,114911014,19],[26,114915035,20],[1,114919000,13],[6,114923007,19],[24,114927014,20],[44,114931007,19],[42,114935007,23],[1,114939021,13],[3,114943035,19],[24,114947007,21],[44,114951000,27],[44,114955007,17],[0,114959007,13],[8,114963000,17],[13,114967021,21],[49,114971000,20],[24,114975007,20],[0,114979014,14],[10,114983007,16],[26,114987000,23],[54,114991000,27],[30,114995021,22],[0,114999007,13],[10,115003042,21],[28,115007000,21],[36,115011021,21],[26,115015000,19],[1,115019049,13],[2,115023000,15],[19,115027021,17],[34,115031007,24],[29,115035000,18],[0,115039007,17],[6,115043007,16],[17,115047000,16],[34,115051000,25],[30,115055000,23],[0,115059028,15],[8,115063007,18],[19,115067007,21],[36,115071000,26],[31,115075000,19],[0,115079007,15],[10,115083014,18],[28,115087028,20],[44,115091007,22],[29,115095049,18],[0,115099000,15],[10,115103007,19],[24,115107007,18],[54,115111014,20],[44,115115021,19],[0,115119007,17],[6,115123021,18],[26,115127007,19],[49,115131000,25],[44,115135014,21]]);
function returnTo(j){
 if(j?.custom)return j.leave();
 if(j?.place>=0)return map(j,true);
 if(j||lastPage==='estate')return estate();
 journal(selectedChapter)
}
let puzzle,selected=-1,down=null,busy=false,playing=false,hammer=false,extraUsed=false;
const grid=$('grid'),tile=i=>grid.children[i];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const powerText=['','Razzo orizzontale','Razzo verticale','Bomba','Prisma'];
// Count goal gems and each required hit. A pearl counts once, on delivery.
function units23(s){
 return s.goal.reduce((sum,n)=>sum+n,0)+
  s.floor.reduce((sum,v)=>sum+(v===2?2:v?1:0),0)+
  s.a.reduce((sum,v)=>sum+(v===-4?2:v===-3||v===-5?1:0),0)
}
function levelMeter23(s){
 const meter=$('levelMeter23');
 if(!meter)return;
 const left=units23(s);
 const pct=left?Math.max(0,Math.min(99,Math.round((1-left/s.initial23)*100))):100;
 meter.setAttribute('aria-valuenow',pct);
 meter.firstChild.firstChild.style.width=pct+'%';
 meter.lastChild.textContent=pct+'%'
}
function startMatch(job){
 target=job;clearView();show('puzzle');playing=true;busy=false;selected=-1;down=null;hammer=false;bomb16=false;extraUsed=false;
 if(job?.custom){
  puzzle=job.build();$('level').textContent=job.header
 }else{
  const bis=isBis23(),index=bis?40+((state.encore||0)*17)%(boards.length-40):state.level;
  puzzle=Tide.create(index,...boards[index]);
  const label=bis?'Bis '+((state.encore||0)+1):'Liv. '+(state.level+1);
  $('level').textContent=label+' · '+gemCoins23()+' monete';
  puzzle.initial23=units23(puzzle);
  const meter=el('span','levelMeter23'),track=el('span','track23');
  meter.id='levelMeter23';meter.setAttribute('role','progressbar');
  meter.setAttribute('aria-label','Obiettivi del livello completati');
  track.append(el('span'));meter.append(track,el('span','pct23'));
  $('level').append(meter)
 }
 $('level').classList.toggle('pair12',!!job?.repair);
 if(job?.repair)$('level').append(el('small','','Con '+Crew.name()+(Crew.family(state.friend)?'':' · +2 mosse')));
 draw(puzzle);tip()
}
function tip(){
 const s=puzzle;
 if(bomb16){$('tip').textContent='Tocca il centro della bomba 3 × 3. Poi scegli come pagare.';return}
 if(!hammer&&!s.turns){$('tip').textContent='Mosse finite. Usa +3, una bomba o un aiuto.';return}
 if(!hammer&&!Tide.choices(s,true).length){$('tip').textContent='Nessuno scambio. Mescola, usa una bomba o un aiuto.';return}
 $('tip').textContent=hammer?'Tocca una gemma o un ostacolo per colpirlo.':s.a.some(v=>v>=10)?'Scambia un potere con una gemma o un altro potere.':s.a.includes(-5)?'Fai scendere le perle fino al fondo della colonna.':s.a.some(v=>v===-3||v===-4)?'Abbina accanto alle casse e alle rocce per romperle.':s.floor.includes(4)?'Abbina le gemme incatenate per liberarle.':s.floor.includes(3)?'Fai scoppiare le gemme sulle caselle verdi.':'Raccogli i colori e libera il ghiaccio. Oro = due colpi.'
}
function draw(s){
 levelMeter23(s);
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
 status16(s)
}
function clearChoice(){selected=-1;for(const e of grid.children)e.classList.remove('selected')}
function choose(i){
 if(busy||!playing)return;
 removeHint16();
 if(bomb16)return buy16('bomb',i);
 if(hammer)return attempt(i,-1);
 if(!puzzle.turns||!Tide.choices(puzzle,true).length)return blocked16();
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
 if(bomb16)return;
 removeHint16();
 if(hammer){if(!toolsLeft())return;j=-1}
 else if(!puzzle.turns||!Tide.choices(puzzle,true).length)return blocked16();
 clearChoice();busy=true;down=null;
 const result=Tide.move(puzzle,i,j,true);
 if(!result){tile(i).animate([{transform:'translateX(0)'},{transform:'translateX(5px)'},{transform:'translateX(-4px)'},{transform:'none'}],{duration:180});$('tip').textContent='Scambio impossibile. Hai ancora tutte le tue mosse.';busy=false;return}
 if(j===-1){hammer=false;state.spent++;save()}
 else{
  const x=(j%7-i%7)*100,y=(Math.floor(j/7)-Math.floor(i/7))*100;
  for(const [a,d] of [[i,1],[j,-1]])tile(a).animate([{transform:'none'},{transform:'translate('+d*x+'%,'+d*y+'%)'}],{duration:130,fill:'forwards'});
  await wait(132)
 }
 await animate16(result)
}
async function animate16(result){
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
  playing=false;
  // The host settles this order and credits its coins in a single save.
  if(target?.party18){target.finish();return}
  const gain=earn16();
  if(target?.custom){
   if(!target.repair)Repairs.onWin();
   target.finish();showEarnings16(gain);Repairs.announce();return
  }
  state.gemLevel23??=state.level;
  state.gemBis23??=state.encore||0;
  if(isBis23())state.encore=(state.encore||0)+1;
  else state.level++;
  Repairs.onWin(false);save();
  const next=isBis23()?'Bis '+((state.encore||0)+1):'Livello '+(state.level+1);
  dialog('Livello completato al 100%',next+' · '+gemCoins23()+' monete in palio','Continua',()=>startMatch(null),'Vai a casa',estate,'🪙');
  showEarnings16(gain);Repairs.announce();
 }else if(!puzzle.turns||result.blocked)blocked16();
 else tip()
}
const coins16=()=>state.coins16||0;
const prices16={coin:50,star:1};
const canBuy16=()=>coins16()>=prices16.coin||balance()>=prices16.star;
let bomb16=false;
function status16(s){
 const n=toolsLeft();
 $('purse16').textContent=coins16()+' monete';
 $('stars16').textContent=balance()+' ★';
 $('helps16').textContent=n+' '+(n===1?'aiuto':'aiuti');
 $('hammer').disabled=n<1;
 $('hammer').lastElementChild.textContent=hammer?'Annulla':'Martello';
 $('bomb16').lastElementChild.textContent=bomb16?'Annulla':'Bomba';
 $('bomb16').setAttribute('aria-pressed',String(bomb16));
 $('hammer').setAttribute('aria-pressed',String(hammer));
 $('hint16').disabled=s.turns===0;
 $('mix16').disabled=s.turns===0;
 grid.classList.toggle('aiming',hammer||bomb16)
}
function earn16(){
 const gain=target?.custom?10*(target.stars16||1):gemCoins23();
 state.coins16=coins16()+gain;
 return gain
}
function showEarnings16(gain){
 const d=$('popup').open?$('popup'):$('book').open?$('book'):null;
 const label='+'+gain+' monete · Saldo '+coins16();
 if(!d)return notify(label);
 (d.querySelector('h2')||d.firstChild).after(el('div','gain16',label))
}
function removeHint16(){
 for(const e of grid.querySelectorAll('.suggest'))e.classList.remove('suggest')
}
function resetTools16(){
 hammer=false;bomb16=false;clearChoice();down=null;draw(puzzle);tip()
}
function buy16(kind,i){
 if(!playing||busy)return;
 const board=puzzle,d=$('popup'),isBomb=kind==='bomb',mix=kind==='mix';
 if(isBomb&&(!Number.isInteger(i)||i<0||i>48||puzzle.a[i]===-2)){
  $('tip').textContent='Scegli una casella del tabellone.';return
 }
 if(isBomb)for(const v of Tide.area(i))tile(v).classList.add('blast16');
 const name=isBomb?'Bomba':mix?'Rimescola':'+3 mosse';
 const text=isBomb?'Colpisci l’area 3 × 3 intorno alla casella scelta. Le perle devono scendere.':mix?'Mescola le gemme libere mantenendo mosse, ostacoli e obiettivi.':'Continua da qui con altre tre mosse.';
 const info=el('p','',text),choices=el('div','pay16');
 d.replaceChildren(el('small','','POTERI DI CRY'),el('h2','',name),info);
 if(isBomb){
  const area=el('div','mini16');
  const inside=Tide.area(i);
  puzzle.a.forEach((v,j)=>area.append(el('i',v===-2?'gap16':j===i?'center16':inside.includes(j)?'hot16':'')));
  area.setAttribute('aria-label','Centro alla riga '+(1+Math.floor(i/7))+', colonna '+(i%7+1));
  d.append(area)
 }
 d.append(el('strong','funds16','Hai '+coins16()+' monete e '+balance()+' ★'),choices);
 let paid=false;
 function spend(cur){
  if(paid||!playing||busy||board!==puzzle||!d.open)return;
  if((cur==='coin'?coins16():balance())<prices16[cur])return;
  const trial=Tide.clone(board);
  let result;
  if(isBomb){
   result=Tide.move(trial,i,-2,true);
   if(!result||!result.frames[0]?.hits.length){info.textContent='Scegli un’altra casella. Non hai speso nulla.';return}
  }else if(mix){
   if(!Tide.shuffle(trial)){info.textContent='Qui non posso mescolare. Non hai speso nulla.';return}
  }else trial.turns+=3;
  paid=true;
  if(cur==='coin')state.coins16=coins16()-prices16.coin;
  else state.starCost16=(state.starCost16||0)+prices16.star;
  puzzle=trial;d.close();save();hammer=false;bomb16=false;down=null;clearChoice();
  if(isBomb){busy=true;animate16(result);return}
  draw(puzzle);
  if(mix){
   for(const e of grid.children)if(puzzle.a[+e.dataset.idx]>=0)e.animate([{transform:'scale(.42) rotate(-35deg)'},{transform:'none'}],{duration:280});
   $('tip').textContent='Gemme rimescolate. Hai ancora '+puzzle.turns+' mosse.'
  }else $('tip').textContent='Hai aggiunto 3 mosse. Continua da qui!'
 }
 for(const [cur,label,value] of [['coin','50 monete',coins16()],['star','1 stella',balance()]]){
  const b=button(label,()=>spend(cur),'pay-'+cur);
  b.disabled=value<prices16[cur];b.setAttribute('aria-label','Paga con '+label);choices.append(b)
 }
 const cancel=()=>{d.close();resetTools16()};
 if(!canBuy16())d.append(el('p','empty16','Saldo insufficiente. Vinci altri Match-3 per guadagnare monete.'));
 d.append(button('Annulla',cancel,'exit'));
 d.oncancel=e=>{e.preventDefault();cancel()};d.showModal();d.scrollTop=0
}
function blocked16(){
 if(!playing||busy)return;
 const zero=!puzzle.turns,d=$('popup'),free=toolsLeft()>0&&!extraUsed,stuck=!Tide.choices(puzzle,true).length;
 const msg=zero&&stuck?'Non restano mosse né scambi validi. Puoi usare la bomba sul tabellone o riprovare gratis.':zero?'Puoi continuare da questo punto o ricominciare il livello.':'Non ci sono scambi validi. Puoi usare un potere o ricominciare il livello.';
 d.replaceChildren(el('small','',coins16()+' MONETE · '+balance()+' ★'),el('h2','',zero?'Mosse finite':'Nessuno scambio'),el('p','',msg));
 if(zero&&free&&!stuck)d.append(button('+3 mosse · 1 aiuto',()=>{d.close();addTurns()},'go'));
 else if(!(zero&&stuck)){
  if(canBuy16())d.append(button(zero?'+3 mosse':'Rimescola',()=>{d.close();buy16(zero?'moves':'mix')},'go'),el('p','price16','50 monete oppure 1 stella'))
 }
 const replay=()=>{d.close();startMatch(target)};
 const close=()=>{d.close();resetTools16()};
 d.append(button('Riprova gratis',replay,'minor retry16'),button('Torna al tabellone',close,'exit'));
 if(target?.party18)d.append(button('Cambia difficoltà',()=>{d.close();playing=false;returnTo(target)},'exit change18'));
 d.oncancel=e=>{e.preventDefault();close()};d.showModal();d.scrollTop=0
}
function addTurns(){
 if(!playing||busy||extraUsed||!toolsLeft())return;
 state.spent++;save();puzzle.turns+=3;extraUsed=true;resetTools16()
}
$('hammer').onclick=()=>{
 if(!playing||busy||!toolsLeft())return;
 bomb16=false;hammer=!hammer;clearChoice();draw(puzzle);tip()
};
$('bomb16').onclick=()=>{
 if(!playing||busy)return;
 if(!canBuy16()){resetTools16();$('tip').textContent='Per una bomba servono 50 monete o 1 stella.';return}
 hammer=false;bomb16=!bomb16;clearChoice();draw(puzzle);tip()
};
$('mix16').onclick=()=>{
 if(!busy&&playing&&puzzle.turns){resetTools16();buy16('mix')}
};
$('extra').onclick=()=>{
 if(busy||!playing)return;
 resetTools16();
 if(!Tide.choices(puzzle,true).length)return blocked16();
 if(toolsLeft()&&!extraUsed)dialog('Tre mosse in più','Usi un aiuto. Conservi tutte le monete e le stelle.','Aggiungi 3 mosse',addTurns,'Annulla',()=>{});
 else buy16('moves')
};
$('hint16').onclick=()=>{
 if(busy||!playing||!puzzle.turns)return;
 resetTools16();
 const choices=Tide.choices(puzzle);
 if(!choices.length)return blocked16();
 // Prefer moves that advance current goals. Simulations don't change the board seed.
 const left=s=>s.goal.reduce((a,b)=>a+b,0)+s.floor.reduce((a,b)=>a+(b===2?2:b?1:0),0)+s.a.reduce((a,b)=>a+(b===-5?6:b===-4?2:b===-3?1:0),0);
 let best=Infinity,move;
 for(const pair of choices){
  const test=Tide.clone(puzzle),r=Tide.move(test,...pair);
  const score=left(test)-r.boosts*.6;
  if(score<best){best=score;move=pair}
 }
 for(const i of move)tile(i).classList.add('suggest');
 $('tip').textContent='Scambia le due gemme evidenziate. Indizio gratuito.'
};
$('help').onclick=()=>{
 if(busy)return;
 const b=sheet(target?.custom?target.header:$('level').firstChild.textContent+' · '+tiers[puzzle.tier],'Come si gioca');
 const list=el('div','manual');
 if(!target?.custom){
  const percent=Math.floor(100*state.level/boards.length);
  list.append(el('strong','','Percorso Gemme · '+percent+'%'),el('p','',state.level+' di '+boards.length+' livelli superati. La barra sul tabellone misura gli obiettivi del livello attuale. Le rocce e il ghiaccio doppio richiedono due colpi. Le perle contano quando escono dal fondo.'))
 }
 for(const [a,t] of [
 !target?.custom?['Gemme · Solo monete','Scambia due gemme vicine per allinearne almeno tre. Completa tutti gli obiettivi entro le mosse disponibili per passare al livello successivo. Vinci 10 monete a livello, 30 ogni decimo livello e 10 per ogni Bis. Per le stelle, gioca le missioni.']:
 target?.party18?['Servi il drink','Scambia due gemme vicine per creare file di almeno tre. Completa gli obiettivi entro le mosse indicate. Ogni ordine vale da 10 a 50 monete. Se riprovi puoi cambiare difficoltà.']:['Vinci le stelle','Scambia due gemme vicine con un tocco su ciascuna o scorri. Raccogli i colori richiesti e azzera tutti gli obiettivi entro le mosse disponibili. Nelle missioni il premio dipende dalla difficoltà che scegli.'],
 ['Razzi, bombe e prismi','Allinea 4 gemme per un razzo. Forma una L o una T per una bomba. Con 5 in fila crei un prisma che elimina il colore scambiato.'],
 ['Attiva e combina','Scambia il potere con una gemma vicina per attivarlo. Unisci due poteri per una grande esplosione. Con un prisma colpisci l’intera griglia.'],
 ['▧ Superfici e catene','Abbina sulle caselle di ghiaccio o erba. Il bordo oro richiede due colpi. Una gemma incatenata va abbinata sul posto.'],
 ['▣ Ostacoli e perle','Colpisci una cassa con un tris adiacente. Le rocce richiedono due colpi. Fai scendere le perle bianche fino al fondo.'],
 (!target?.custom||target.party18)?['Monete e poteri','Il premio è solo in monete. Bomba, Mescola e 3 mosse extra costano 50 monete oppure 1 stella ciascuno. Gli acquisti valgono per il tentativo in corso.']:['Monete e poteri','Vinci 10 monete per stella di difficoltà, anche se ripeti una sfida. Una riparazione vale 10 monete per livello. Bomba, Mescola e 3 mosse extra costano 50 monete oppure 1 stella ciascuno. Gli acquisti valgono per il tentativo in corso.'],
 ['Indizio gratuito','Tocca Indizio per vedere uno scambio possibile. Con Mescola cambi la disposizione delle gemme libere. La bomba colpisce una zona di 3 × 3 caselle e può attivare altri poteri.'],
 ['Aiuti','Ogni tre incarichi extra guadagni un aiuto. Usalo per un colpo di martello senza spendere mosse o per tre mosse in più una volta nel livello. Un aiuto usato resta speso anche dopo un tentativo fallito.']
 ])list.append(el('strong','',a),el('p','',t));
 b.append(list,button('Ho capito',()=>b.close(),'minor'))
};
document.querySelector('#puzzle .back').onclick=()=>{if(!busy)dialog('Uscire dal livello?','Ripartirai dall’inizio del livello. Gli aiuti e i poteri usati restano spesi.','Esci',()=>{playing=false;returnTo(target)},'Continua a giocare',()=>{})};
grid.onpointerdown=e=>{
 const b=e.target.closest('.tile');if(!b||busy||!e.isPrimary)return;
 down={i:Number(b.dataset.idx),x:e.clientX,y:e.clientY,id:e.pointerId};
 grid.setPointerCapture(e.pointerId)
};
grid.onpointercancel=()=>{down=null};
grid.onpointerup=e=>{
 if(!down||e.pointerId!==down.id||busy)return;
 const {x,y,i}=down;down=null;let dx=e.clientX-x,dy=e.clientY-y;
 if(bomb16||Math.max(Math.abs(dx),Math.abs(dy))<grid.clientWidth/18)choose(i);
 else attempt(i,i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*7))
};
grid.onclick=e=>{if(e.detail===0&&e.target.closest('.tile'))choose(Number(e.target.closest('.tile').dataset.idx))};
// Pick up a publication on the next quiet screen, never during an activity.
const updates21=(()=>{
 const version=document.documentElement.dataset.build,slot='cry-return-21';
 let pending=false,loading=false,checking=false,last=Date.now(),lastPing=0;
 const touches=new Set();
 const touch=()=>{last=Date.now()};
 addEventListener('pointerdown',e=>{touches.add(e.pointerId);touch()},true);
 for(const name of ['pointerup','pointercancel'])addEventListener(name,e=>{touches.delete(e.pointerId);touch()},true);
 for(const name of ['click','keydown','scroll','input'])addEventListener(name,touch,{capture:true,passive:true});
 addEventListener('blur',()=>{touches.clear();touch()});
 function screen(){
  if(!state?.started||!connected||dirty||saving||unconfirmed||busy||playing||document.hidden||touches.size||
    Date.now()-last<2500||document.querySelector('dialog[open],.cbLabel')||document.activeElement?.matches('input,textarea,[contenteditable=true]'))return;
  if(!$('annex').hidden&&document.querySelector('#annex .cbTray')){
   const floor=[...document.querySelectorAll('.cb3 nav button')].findIndex(a=>a.classList.contains('cbOn'));
   const group=document.querySelector('.cbTabs .cbOn')?.textContent;
   return {page:'house',floor,group,left:document.querySelector('.cbTray').scrollLeft}
  }
  if(!$('journal').hidden)return {page:'journal',chapter:selectedChapter,scroll:$('paper').scrollTop};
  if(!$('garden').hidden&&!$('atlas').hidden)return {page:'map',chosen};
  if(!$('home').hidden)return {page:'home'}
 }
 async function apply(){
  if(!pending||loading||!screen())return;
  loading=true;
  try{
   const revision=state.rev;
   const r=await fetch(api,{cache:'no-store',signal:AbortSignal.timeout(7000)});
   if(!r.ok)return;
   const cloud=await r.json(),where=screen();
   if(!where||state.rev!==revision||cloud.rev!==revision||!cloud.started)return;
   const local=JSON.parse(localStorage.getItem(storage)||'null');
   if(local?.dirty||local?.data?.rev>revision)return;
   sessionStorage.setItem(slot,JSON.stringify({...where,version,revision,time:Date.now()}));
   pending=false;location.replace('/cryescape/')
  }catch{}finally{loading=false}
 }
 async function check(){
  if(document.hidden||checking||loading||!navigator.onLine||!version||Date.now()-lastPing<1000)return;
  checking=true;lastPing=Date.now();
  try{
   const r=await fetch('/crysescape/index.php?build=1',{cache:'no-store',signal:AbortSignal.timeout(6500)});
   if(!r.ok)return;
   const id=(await r.text()).trim();
   if(/^[a-f0-9]{12,64}$/.test(id))pending=id!==version
  }catch{}finally{checking=false}
  apply()
 }
 function restore(){
  let data;
  try{data=JSON.parse(sessionStorage.getItem(slot));sessionStorage.removeItem(slot)}catch{return false}
  if(!data||data.version===version||Date.now()-data.time>120000||data.revision!==state.rev||direct)return false;
  if(data.page==='house'){
   interior.floor([0,1,2].includes(data.floor)?data.floor:0);
   const tab=Array.from(document.querySelectorAll('.cbTabs button')).find(e=>e.textContent===data.group);
   if(tab&&!tab.classList.contains('cbOn'))tab.click();
   const tray=document.querySelector('.cbTray');if(tray)tray.scrollLeft=data.left||0
  }else if(data.page==='journal'){
   journal(data.chapter);$('paper').scrollTop=data.scroll||0
  }else if(data.page==='map')map(byPlace[data.chosen]||null,true);
  else if(data.page==='home')show('home');
  else return false;
  notify('Cry’s Escape è aggiornato.');return true
 }
 setInterval(check,12000);
 setInterval(()=>{if(pending&&!checking)apply()},1000);
 addEventListener('online',check);
 addEventListener('pageshow',e=>{if(e.persisted)check()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){touches.clear();check()}});
 return {restore}
})();

load();
