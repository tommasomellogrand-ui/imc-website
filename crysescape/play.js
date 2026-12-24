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
const balance=()=>totalStars(state.level)+(state.encore||0)+state.side.length+
 mainJobs.slice(0,state.next).reduce((a,t)=>a+(t.place<0?-t.cost:1),0)+
 (state.roomWins||0).toString(2).split('1').length-1-Furnish.cost(state);
const toolsLeft=()=>1+Math.floor(state.level/3)+state.bonus+Math.floor(state.side.length/3)-state.spent;
const where=j=>j.place<0?'Villa · '+parts[-1-j.place]:landmarks[j.place][0];
const tiers=['Classico','Difficile','Molto difficile','Sfida'];
const reward=n=>(n+1)%10?1:3;
function newGame(){
 return {rev:0,next:0,level:0,credit:0,spent:0,bonus:0,styles:[0,0,0,0,0,0],side:[],trials:[],solved:[],pages:[]}
}
let saving=false,dirty=false,connected=false;
function localCopy(){try{localStorage.setItem(storage,JSON.stringify({data:state,dirty}))}catch{}}
function save(){dirty=true;localCopy();flush()}
async function flush(){
 if(saving||!dirty)return;saving=true;
 try{
  while(dirty){
   const data=JSON.stringify(state);dirty=false;
   const res=await fetch(api,{method:'POST',headers:{'X-Cry':'1','Content-Type':'application/json'},body:data,signal:AbortSignal.timeout(10000),keepalive:true});
   if(res.status===409){
    const cloud=await res.json();
    if(JSON.stringify({...cloud,rev:0})!==JSON.stringify({...JSON.parse(data),rev:0})){
      dirty=false;connected=false;try{localStorage.setItem(storage+'-backup',JSON.stringify(state));localStorage.removeItem(storage)}catch{}
      dialog('Partita aggiornata','La partita su Aruba è cambiata in un’altra finestra. Riaprila per ripartire dal salvataggio più recente.','Riapri',()=>location.reload());break
    }
    state.rev=cloud.rev
   }else{if(!res.ok)throw Error();const ack=await res.json();if(ack.rev!==state.rev+1)throw Error();state.rev=ack.rev}
   connected=true;localCopy()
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
 if(direct==='arreda'||direct==='feste')Furnish.open(4,direct==='feste');else if(direct==='gemme-casa'&&window.interior)interior.games();else if(direct==='casa'&&window.interior)interior.open();else if(direct==='luoghi'){journal();directory()}else if(direct==='diario')journal();else if(direct==='mappa')map();else if(direct==='posti'){journal();outingsPage()}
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
  if(isNow)info.append(el('span','',j.place>=0?'Vai alla tappa ›':balance()>=j.cost?'Scegli il lavoro ›':'Ti '+(j.cost-balance()===1?'manca 1 stella':'mancano '+(j.cost-balance())+' stelle')+'  ›'));
  a.append(el('b','jobNumber',ok?'✓':j.n+1),info,el('b','price',ok?'Fatto':j.cost?j.cost+' ★':'+1 ★'));list.append(a)
 }
 const hearts=button('',outingsPage,'hearts6');
 hearts.append(el('b','','♥'),el('strong','','I posti del cuore'),el('span','',heartCount()+'/'+heartTotal()+'  ›'));
 const links=el('div','shortcuts7');links.append(hearts);if(window.interior)links.append(interior.link());
 paper.replaceChildren(hero,quote,links,Furnish.link(),tabs,list);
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
function directory(extras=false){
 const b=sheet(placeProgress(extras)+' tappe completate',extras?'Incarichi extra':'I luoghi del Circeo');
 const input=el('input');input.placeholder='Cerca luogo, zona o incarico';input.type='search';input.setAttribute('aria-label',input.placeholder);
 const list=el('div','places');b.append(input,list);
 function update(){
  list.replaceChildren();let zone=-1;
  list.scrollTop=0;window.interior?.add(list,input.value);
  byPlace.forEach((job,i)=>{
   const z=Math.min(10,Math.floor(i/10)),name=landmarks[i][0];
   if(extras&&!job.side||!(name+' '+zones[z]+' '+job.title+' '+(job.address||'')+' '+(tags[i-100]||'')+' '+spec(job).person).toLowerCase().includes(input.value.toLowerCase().trim()))return;
   if(z!==zone){list.append(el('h3','',zones[z]));zone=z}
   const a=button('',()=>{b.close();map(job,true)});
   const group=el('div','info5');group.append(el('strong','',name),el('small','',job.title));
   a.append(group,el('span','',completed(job)?'✓':job.side?'+1 ★':'Cap. '+(job.ch+1)));list.append(a)
  });
  if(!list.children.length)list.append(el('p','','Prova con un altro nome.'))
 }
 input.oninput=update;update()
}
function openJob(j){
 if(completed(j))return memoryPage(j);
 if(!j.side&&j.id!==state.next)return dialog(j.title,where(j)+' · Prima completa «'+current().title+'».','Missione attiva',()=>openJob(current()),'Chiudi',()=>{});
 if(j.place<0){estate();workAtHome(j)}else map(j,true)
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
 const done=completed(j),locked=!done&&!j.side&&j!==current(),away=!onMap&&j.place>=0,rich=balance()>=j.cost;
 const sub=(j.outing?'♥':j.side?'Extra':'Cap. '+(j.ch+1))+' · '+where(j);
 const desc=j.outing?j.address:!done&&!locked&&!localDone(j)?spec(j).person+' · '+(j.cost?j.cost+' ★ alla fine':'+1 ★'):done?'Completato · '+projects[j.ch]:locked?'Si sblocca dopo «'+mainJobs[j.id-1].title+'»':projects[j.ch]+' · +1 ★';
 const btn=onMap&&j.place<0?'Vai alla villa':done?'Ricordo':locked?'Vai alla storia':away?'Vai al luogo':!localDone(j)?(j.outing?'Entra':'Inizia prova'):rich?'Concludi':'Gioca per le ★';
 m.append(el('small','',sub),el('h2','',j.title),el('div','description5',desc));
 const row=el('div','exploreBtns');
 row.append(button(onMap?'Luoghi':'Diario',()=>onMap?directory():journal(),'minor'),button(btn,()=>{
  if(onMap&&j.place<0)return estate();
  if(done)return memoryPage(j);
  if(locked)return openJob(current());
  if(away)return openJob(j);
  if(!localDone(j))return visit(j);
  if(!rich)return startMatch(j);
  complete(j)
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
function complete(j){
 if(!j||(j.place>=0&&!localDone(j))||completed(j)||(!j.side&&current()!==j)||balance()<j.cost)return;
 if(j.place<0&&!localDone(j))state.solved.push(j.id);
 if(j.side)state.side.push(j.place);else state.next++;
 save();if(j.side)map(j,true);else if(j.place>=0&&!j.final)journal();else estate();
 const extra=j.side&&state.side.length%3===0?' Hai guadagnato un aiuto.':'';
 const page=j.outing&&outings.find(([,ns])=>ns.includes(j.place-100)&&ns.every(n=>completed(byPlace[100+n])));
 const msg=j.result+(j.place>=0?' +1 ★ per la villa.':'')+' In borsa · '+spec(j).item+'.'+extra+(page?' Hai i quattro oggetti per un ricordo!':'');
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
function retry(){playing=false;dialog('Mosse finite','La sfida ricomincia con lo stesso schema. Le stelle già ottenute restano nel diario.','Riprova',()=>startMatch(target),'Esci',()=>returnTo(target))}
function addTurns(){if(!playing||busy||extraUsed||!toolsLeft())return;state.spent++;save();puzzle.turns+=3;extraUsed=true;hammer=false;clearChoice();draw(puzzle);tip()}
$('hammer').onclick=()=>{if(busy||!playing||!toolsLeft())return;hammer=!hammer;clearChoice();draw(puzzle);tip()};
$('extra').onclick=()=>{if(!busy&&playing)dialog('Tre mosse in più','Vuoi usare un aiuto in questo livello?','Aggiungi 3 mosse',addTurns,'Annulla',()=>{})};
$('help').onclick=()=>{
 if(busy)return;
 const b=sheet(target?.custom?target.header:'Match-3 · Livello '+(state.level+1),'Come si gioca');
 const list=el('div','manual');
 for(const [a,t] of [
 ['Vinci le stelle','Scambia due gemme vicine con un tocco su ciascuna o scorri. Raccogli i colori richiesti e azzera tutti gli obiettivi entro le mosse disponibili. Ogni decimo livello vale 3 stelle.'],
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
