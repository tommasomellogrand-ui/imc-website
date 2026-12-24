'use strict';
// Each landmark owns a permanent slot per game, independent of the villa save.
const types=[
 ['Gemme','◆'],['Tubature','╬'],['Mosaico','▦'],['Oggetti nascosti','⌕'],
 ['Restauro','✧'],['Solitario','♠'],['Parcheggio','↔'],['Memory','♣'],
 ['Cassaforte','⚿'],['Incastri','▟'],['Fusioni','✤'],['Cercaparole','Aa']
];
const zones=['Grotte e costa','Faro e batterie','Promontorio','Paese vecchio','Porto e lungomare','La Cona e dintorni','Mezzomonte','Torre Olevola','Verso il Sisto','Montenero e campagne'];
const postcards=[
 '«Mamma, riconosci il punto da cui si vede la nostra discesa?»',
 '«Ho trovato una vecchia cartolina del faro. La portiamo alla villa?»',
 '«Da quassù cerchiamo il tetto della villa tra i pini.»',
 '«Ti ricordi la tavolata in piazza? Ho ancora la foto!»',
 '«Quel gozzo assomiglia al nostro. Andiamo a vedere?»',
 '«Mamma, ricordami di prendere il raccordo per la fontana.»',
 '«Fermiamoci un attimo. Qui sento il profumo dei fichi.»',
 '«Guarda la torre, mamma. Da bambina la disegnavo sempre!»',
 '«Facciamo a gara a chi avvista la prima barca sul fiume?»',
 '«Prendiamo i pomodori per la cena in terrazza?»'
];
const story=[0,6,7,9,1,11,5,8,2,0,9,4,3,7,11,1,5,6,10,8,0];
let chosen=0,gemRun=null,currentGame=null;
const album=new Set(),albumKey='cry-landmarks-v1';
async function syncBook(write=false){
 try{
  if(!write)try{for(const n of JSON.parse(localStorage.getItem(albumKey)||'[]'))if(Number.isInteger(n)&&n>=0&&n<1200)album.add(n)}catch{}
  const res=await fetch('index.php?album=1',{...(write?{method:'POST',headers:{'X-Cry':'1'},body:new URLSearchParams({wins:JSON.stringify([...album])})}:{}),signal:AbortSignal.timeout(6000)});
  if(!res.ok)throw Error();
  const ids=await res.json();for(const n of ids)album.add(n);
  saveBook();if(!write&&ids.length<album.size)await syncBook(true)
 }catch{notify('Raccolta sul dispositivo. Riprovo alla prossima apertura.')}
}
function saveBook(){try{localStorage.setItem(albumKey,JSON.stringify([...album]))}catch{}}
function countAt(id){let n=0;for(let i=0;i<12;i++)if(album.has(id*12+i))n++;return n}
function el(tag,cl,txt){
 const t=document.createElement(tag);if(cl)t.className=cl;if(txt!==undefined)t.textContent=txt;return t
}
function button(label,fn,cl=''){
 const e=el('button',cl,label);e.onclick=fn;return e
}
function exploreCard(){
 const n=landmarks.filter((_,i)=>countAt(i)).length;
 $('progress').textContent='Esplora · '+n+'/100';
 const m=$('mission');m.innerHTML='<small></small><h2></h2><div class="exploreBtns"></div><div class="mapHint">Tocca la mappa per scegliere la tappa più vicina</div>';
 m.querySelector('small').textContent=zones[Math.floor(chosen/10)]+' · '+countAt(chosen)+'/12 ★';
 m.querySelector('h2').textContent=landmarks[chosen][0];
 m.querySelector('.exploreBtns').append(button('100 luoghi',directory,'minor'),button('12 giochi',menu,'go'))
}
function sheet(label,title){
 const b=$('book');b.replaceChildren();
 const header=el('div','bookTitle');
 header.append(el('small','',label),el('h2','',title),button('×',()=>b.close(),'round'));
 header.lastChild.setAttribute('aria-label','Chiudi');b.append(header);
 b.oncancel=null;
 if(!b.open)b.showModal();b.scrollTop=0;return b
}
function directory(){
 const b=sheet(album.size+' stelle raccolte','Esplora il Circeo');
 const input=el('input');input.placeholder='Cerca una via, una grotta, una zona…';input.type='search';input.setAttribute('aria-label','Cerca un luogo');
 const list=el('div','places');b.append(input,list);
 function update(){
  list.replaceChildren();let zone=-1;
  landmarks.forEach(([name],i)=>{
   const z=Math.floor(i/10);
   if(!(name+' '+zones[z]).toLowerCase().includes(input.value.toLowerCase().trim()))return;
   if(z!==zone){list.append(el('h3','',zones[z]));zone=z}
   const a=button(name,()=>{b.close();flyTo(i);menu()});a.append(el('span','',countAt(i)+'/12'));list.append(a)
  });
  if(!list.children.length)list.append(el('p','','Prova con un altro nome.'))
 }
 input.oninput=update;update()
}
function menu(){
 const b=sheet(countAt(chosen)+'/12 stelle · '+zones[Math.floor(chosen/10)],landmarks[chosen][0]);
 const box=el('div','kinds');b.append(el('div','postcard','Domy '+postcards[Math.floor(chosen/10)]),box);
 types.forEach(([name,icon],k)=>{
  const won=album.has(chosen*12+k),a=button('',()=>{b.close();excursion(k)},won?'won':'');
  a.append(el('strong','',icon),el('span','',name),el('small','',won?'★':'☆'));box.append(a)
 });
 const target=nextType();
 if(target!==null&&!album.has(chosen*12+target))box.children[target].classList.add('wanted');
 b.append(el('p','',target===null?(step===limit?'Raccogli una stella per ogni nuova sfida.':'Hai le stelle necessarie. Tocca Villa sulla mappa per completare il lavoro.'):album.has(chosen*12+target)?'Per la villa vinci a '+types[target][0]+' in un altro luogo.':'Vinci a '+types[target][0]+' per avanzare anche nella villa.'),button('Torna alla mappa',()=>b.close(),'minor'))
}
function nextType(){
 const c=chapter();if(c>=6||step-checkpoints[c]===stages[c][5])return null;
 return story[step-c]
}
function excursion(k){
 const loc=chosen,id=loc*12+k;
 const back=()=>{atlas=true;garden()};
 launch(k,id,landmarks[loc][0],()=>{
  const first=!album.has(id),credit=first&&nextType()===k;
  if(first){album.add(id);saveBook();syncBook(true)}
  if(credit)advance(step+1);
  dialog(first?'Stella conquistata!':'Sfida superata!',landmarks[loc][0]+' · '+countAt(loc)+'/12 stelle. '+(credit?'Hai fatto un passo avanti anche nella villa.':first?'La stella è nella tua raccolta.':'Avevi già raccolto questa stella.'),'Altri giochi',()=>{back();menu()},'Mappa',back,'★')
 },back)
}
function campaign(i,replay,l){
 const k=story[l];if(k===0)return begin(i,replay,l);
 launch(k,1300+l,'Villa · Livello '+(l+1),()=>{
  if(!replay)advance(checkpoints[i]+l-totals[i]+1);
  dialog(replay?'Sfida superata!':'Una stella per Cry!',stages[i][1]+' · '+(l-totals[i]+1)+'/'+stages[i][5]+' stelle','Torna alla villa',garden,null,null,'★')
 },garden)
}
function retryGems(){if(!gemRun)return begin(active,practice,levelIndex);const g=gemRun;launch(0,g.id,g.name,g.win,g.exit)}
function leaveGems(){playing=false;const g=gemRun;gemRun=null;if(g)g.exit();else garden()}
function launch(k,id,name,win,exit){
 if(k===0){
   gemRun={id,name,win,exit};begin(0,true,Math.floor(id/12)%levels.length);$('level').textContent='Gemme · '+(Math.floor(id/12)+1);return
 }
 const token=currentGame={};show('mini');
 let seed=(id*7411+5431)>>>0;
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296)};
 const shuffle=arr=>{for(let i=arr.length-1;i>0;i--){const j=rand(i+1);[arr[i],arr[j]]=[arr[j],arr[i]]}return arr};
 const board=$('board'),tools=$('gtools'),msg=t=>$('message').textContent=t;
 $('where').textContent=name;$('kind').textContent=types[k][0];
 board.onpointerdown=board.onpointerup=board.onpointercancel=null;board.replaceChildren();board.className='mode'+k;board.removeAttribute('style');tools.replaceChildren();msg('');
 const leave=()=>{currentGame=null;exit()},restart=()=>launch(k,id,name,win,exit);
 document.querySelector('#mini .back').onclick=()=>dialog('Uscire dalla sfida?','Se esci, la prossima volta ripartirai dall’inizio della sfida.','Esci',leave,'Continua',()=>{});
 $('resetGame').onclick=()=>dialog('Ricominciare?','La sfida ripartirà dalla posizione iniziale.','Ricomincia',restart,'Continua',()=>{});
 const later=(f,t)=>setTimeout(()=>{if(currentGame===token)f()},t);
 function end(ok=true){
  if(currentGame!==token)return;
  currentGame=null;board.style.pointerEvents=tools.style.pointerEvents='none';
  $('popup').close();
  if(ok)win();else dialog('Riproviamo?',$('message').textContent||'Hai finito le mosse.','Riprova',restart,'Esci',leave)
 }
 tools.style.pointerEvents='';
 const cells=(n,f)=>{board.style.setProperty('--n',n);return Array.from({length:n*n},(_,i)=>{const a=button('',()=>f(i));board.append(a);return a})};
 const guide=t=>$('guide').textContent=t;
 const action=(txt,fn)=>{const a=button(txt,fn,'minor');tools.append(a);return a};
 const data={id,board,tools,rand,shuffle,end,later,msg,guide,cells,action};
 [null,pipes,mosaic,findObjects,restore,solitaire,parking,memory,safe,blocks,merge,words][k](data);
 $('playArea').scrollTop=0
}
function pipes({board,rand,shuffle,end,msg,guide,cells,id}){
 const n=id===705?5:5+rand(2),dirs=[-n,1,n,-1],a=Array(n*n).fill(0),start=0;
 guide(id===705?'Tocca i cavi per ruotarli. Accendi tutte le luci partendo dall’angolo in alto a sinistra.':'Tocca i tubi per ruotarli. Porta l’acqua dall’angolo in alto a sinistra a ogni casella.');
 const valid=(i,d)=>d===0?i>=n:d===1?i%n!==n-1:d===2?i<n*(n-1):i%n>0;
 function build(i){for(const d of shuffle([0,1,2,3])){const j=i+dirs[d];if(valid(i,d)&&j!==0&&!a[j]){a[i]|=1<<d;a[j]|=1<<((d+2)%4);build(j)}}}
 build(start);
 const turn=i=>a[i]=(2*a[i])%16+(a[i]>>3);
 a.forEach((v,i)=>{for(let j=rand(4);j>0;j--)turn(i)});
 let moves=0;const b=cells(n,i=>{turn(i);moves++;render()});
 function render(){
  const wet=new Set([start]);
  for(const i of wet)dirs.forEach((delta,d)=>{if(valid(i,d)&&(a[i]>>d&1)&&(a[i+delta]>>((d+2)%4)&1))wet.add(i+delta)});
  b.forEach((e,i)=>{
   e.className=wet.has(i)?'wet':'';e.setAttribute('aria-label','Ruota tubo '+(i+1));
   e.innerHTML='<svg viewBox="0 0 50 50"><path stroke="currentColor" fill="none" stroke-width="9" d="'+['M25 25V0','M25 25H50','M25 25V50','M25 25H0'].filter((_,j)=>a[i]>>j&1).join(' ')+'"/><circle cx="25" cy="25" r="9" fill="currentColor"/><circle cx="25" cy="25" r="5" fill="'+(!i?'#ffcd45':'#074360')+'"/></svg>'
  });
  msg(wet.size+' / '+a.length+' collegate · '+moves+' rotazioni');if(wet.size===a.length)end()
 }render()
}
function photo(id){return 'url("index.php?art='+((Math.floor(id/12)+id)%2?'cover':'map')+'")'}
function mosaic({id,board,rand,shuffle,guide,msg,cells,end,action}){
 guide('Tocca due tessere per scambiarle. Ricomponi il quadro entro il limite.');
 const n=4,p=shuffle(Array.from({length:n*n},(_,i)=>i));let from=-1,left=19,peek=false;
 const b=cells(n,i=>{
  if(peek)return;
  if(from<0){from=i;draw();return}
  if(from!==i){[p[from],p[i]]=[p[i],p[from]];left--}from=-1;draw();
  if(p.every((v,j)=>v===j))end();else if(!left)end(false)
 });
 function draw(){
  b.forEach((e,i)=>{let v=peek?i:p[i];e.style.backgroundImage=photo(id);e.style.backgroundPosition=(v%n)*100/(n-1)+'% '+Math.floor(v/n)*100/(n-1)+'%';e.className=i===from?'pick':'';e.setAttribute('aria-label','Tessera '+(i+1))});
  msg(peek?'Modello · torna al puzzle per giocare':left+' scambi disponibili')
 }
 const a=action('Vedi modello',()=>{peek=!peek;a.textContent=peek?'Torna al puzzle':'Vedi modello';draw()});draw()
}
const icons=['⚓','🌺','🐚','🗝️','🦋','🍋','🐟','🌿','🍇','🕶️','🍒','🧭','🥝','🐞','🪶','🌷'];
function findObjects({id,board,tools,rand,shuffle,guide,msg,end}){
 guide('Trova i cinque oggetti mostrati sotto. Al quarto errore dovrai riprovare.');
 board.style.backgroundImage=photo(0);
 const deck=shuffle([...icons]),aim=shuffle([...deck]).slice(0,5),slots=shuffle(Array.from({length:25},(_,i)=>i));
 let found=0,lives=4;
 const refs=aim.map(v=>{let e=el('span','sample',v);tools.append(e);return e});
 deck.forEach((v,i)=>{
  let e=button(v,()=>{if(aim.includes(v)){e.disabled=true;e.style.visibility='hidden';refs[aim.indexOf(v)].style.opacity='.18';found++}else lives--;update()});
  e.style.left=(slots[i]%5*20+10+rand(7)-3)+'%';e.style.top=(Math.floor(slots[i]/5)*20+10+rand(7)-3)+'%';e.style.rotate=(rand(80)-40)+'deg';board.append(e)
 });
 function update(){msg(found+'/5 trovati · '+'Errori '+(4-lives)+'/4');if(found===5)end();else if(!lives)end(false)}update()
}
function restore({id,board,rand,guide,msg,end,later}){
 guide('Passa il dito sulla polvere per pulire il quadro. Scopri almeno il 94% della scena.');
 board.style.backgroundImage=photo(id);
 const cv=el('canvas');cv.width=cv.height=360;board.append(cv);
 const c=cv.getContext('2d',{willReadFrequently:true});c.fillStyle='#9f805c';c.fillRect(0,0,360,360);
 for(let i=0;i<7000;i++){c.fillStyle=i%2?'#55341a26':'#ffeecc29';c.fillRect(rand(360),rand(360),rand(9)+1,rand(9)+1)}
 c.globalCompositeOperation='destination-out';c.lineWidth=44;c.lineCap='round';let prev=null,last=0;
 function brush(e){
  const r=cv.getBoundingClientRect(),p=[360*(e.clientX-r.left)/r.width,360*(e.clientY-r.top)/r.height];
  c.beginPath();c.moveTo(...(prev||p));c.lineTo(p[0]+.01,p[1]);c.stroke();prev=p;
  if(Date.now()-last>100)score()
 }
 function score(){
  last=Date.now();const buf=c.getImageData(0,0,360,360).data;let n=0;for(let i=3;i<buf.length;i+=16)if(buf[i]<90)n++;
  const pc=Math.floor(n/324);msg(pc+'% pulito · Obiettivo 94%');
  if(pc>=94){cv.style.visibility='hidden';later(end,550)}
 }
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);brush(e)};
 cv.onpointermove=e=>{if(prev)brush(e)};cv.onpointerup=cv.onpointercancel=()=>{prev=null;score()};score()
}
function solitaire({guide,board,rand,shuffle,end,msg,action}){
 guide('Scegli due carte in fondo a colonne diverse che sommano 13. Svuota le sei colonne. A vale 1, J vale 11, Q vale 12.');
 const stacks=Array.from({length:6},()=>[]),order=shuffle(Array.from({length:24},(_,i)=>i%6));
 const pairs=shuffle(Array.from({length:12},(_,i)=>1+i));
 for(const n of pairs){
  const idx=order.findIndex((a,i)=>i>0&&a!==order[0]);
  if(idx<0)return solitaire({guide,board,rand,shuffle,end,msg,action});
  const j=order.splice(idx,1)[0],i=order.shift();stacks[i].push(n);stacks[j].push(13-n)
 }
 let sel=-1;const hist=[];
 function choose(i){
  if(sel<0||sel===i){sel=sel===i?-1:i;render();return}
  if(stacks[sel].at(-1)+stacks[i].at(-1)!==13){msg('La somma deve essere 13.');sel=i;render();return}
  hist.push([sel,stacks[sel].pop(),i,stacks[i].pop()]);sel=-1;msg('');render();if(hist.length===12)end()
 }
 action('Annulla coppia',()=>{if(!hist.length)return;const [a,x,b,y]=hist.pop();stacks[a].push(x);stacks[b].push(y);sel=-1;msg('');render()});
 function render(){
  board.replaceChildren();let movable=false;
  stacks.forEach((s,i)=>{
   const col=el('div','col');board.append(col);
   if(stacks.some((t,j)=>i!==j&&s.at(-1)+t.at(-1)===13))movable=true;
   s.forEach((n,j)=>{
    const card=button((['','A','2','3','4','5','6','7','8','9','10','J','Q'][n])+'♥♣♦♠'[i%4],()=>choose(i));
    card.disabled=j<s.length-1;card.className=sel===i&&!card.disabled?'pick':'';col.append(card)
   })
  });if(!movable&&hist.length<12)msg('Nessuna coppia. Annulla l’ultima e prova un’altra strada.')
 }
 render()
}
function parking({guide,board,action,msg,id,end}){
 guide('Fai uscire l’auto rossa a destra. Trascina un veicolo lungo il suo asse o selezionalo e usa le frecce.');
 const cars=carSets[(id<1200?Math.floor(id/12):id)%carSets.length].map(v=>v.slice());
 let idx=0,hist=[];
 const arrows=[-1,1].map(s=>action('',()=>move(idx,s)));
 action('Annulla',()=>{if(!hist.length)return;let [i,p]=hist.pop();idx=i;cars[i][0]=p;render()});
 const items=cars.map(([p,d,n],i)=>{
  let a=button('',()=>{idx=i;render()},'car');a.setAttribute('aria-label',i?'Veicolo '+(i+1):'Auto rossa');
  a.style.setProperty('--color',i?['#3995ba','#edaa33','#83b134','#a97ade'][i%4]:'#f34232');
  a.classList.add(d===1?'h':'v');let start;
  a.onpointerdown=e=>{idx=i;start=d===1?e.clientX:e.clientY;a.setPointerCapture(e.pointerId);render()};
  a.onpointerup=e=>{if(start==null)return;const delta=(d===1?e.clientX:e.clientY)-start;start=null;move(i,Math.round(delta*6/board.clientWidth))};
  a.onpointercancel=()=>start=null;board.append(a);return a
 });
 function move(i,delta){
  let [p,d,n]=cars[i],old=p;const s=Math.sign(delta),taken=new Set();
  cars.forEach(([q,v,len],j)=>{if(j!==i)for(let k=0;k<len;k++)taken.add(q+v*k)});
  for(let j=0;j<Math.abs(delta);j++){
   const x=p+(s>0?n:-1)*d;
   if(x<0||x>=36||(d===1&&Math.floor(x/6)!==Math.floor(p/6))||taken.has(x))break;
   p+=s*d
  }
  if(p!==old){hist.push([i,old]);cars[i][0]=p}
  render();if(cars[0][0]===16)end()
 }
 function render(){
  items.forEach((a,i)=>{
   const [p,d,n]=cars[i],unit=100/6;
   Object.assign(a.style,{left:p%6*unit+.6+'%',top:Math.floor(p/6)*unit+.6+'%',width:(d===1?n:1)*unit-1.2+'%',height:(d===6?n:1)*unit-1.2+'%'});
   a.classList.toggle('pick',idx===i)
  });
  const dir=cars[idx][1]===1?['←','→']:['↑','↓'];arrows.forEach((e,i)=>e.textContent=dir[i]);msg(hist.length+' spostamenti · Uscita a destra ➜')
 }
 render()
}
function memory({guide,board,rand,shuffle,tools,msg,end,later}){
 guide('Trova le dieci coppie in 26 tentativi. Le carte diverse si ricoprono dopo un istante.');
 const faces=shuffle(icons.slice()).slice(0,10),cards=shuffle(faces.concat(faces));let first=-1,left=26,pairs=0,lock=false;
 const list=cards.map((v,i)=>{
  const a=button('✦',()=>{
   if(lock||i===first)return;
   a.textContent=v;a.className='up';
   if(first<0){first=i;return}
   left--;lock=true;const x=first;first=-1;
   if(v===cards[x]){pairs++;a.disabled=list[x].disabled=true;lock=false;status()}
   else later(()=>{a.className=list[x].className='';a.textContent=list[x].textContent='✦';lock=false;status()},730)
  });board.append(a);return a
 });
 function status(){msg(pairs+'/10 coppie · '+left+' tentativi');if(pairs===10)end();else if(!left)end(false)}status()
}
function safe({guide,board,tools,shuffle,action,msg,end}){
 guide('Trova le 4 cifre diverse. Dopo ogni prova, verde indica la posizione giusta, oro una cifra da spostare. Hai 8 tentativi.');
 const pool=[1,2,3,4,5,6],code=shuffle(pool.slice()).slice(0,4);let row=[],attempts=0;
 const input=el('div','digits');board.append(input);
 const buttons=pool.map(n=>{const b=button(n,()=>{if(row.length<4&&!row.includes(n)){row.push(n);draw()}});tools.append(b);return b});
 action('Cancella',()=>{row.pop();draw()});
 const check=action('Prova',()=>{
  if(row.length!==4)return;attempts++;
  const line=el('div','digits');board.insertBefore(line,input);
  row.forEach((v,i)=>line.append(el('span',v===code[i]?'right':code.includes(v)?'almost':'',v)));
  if(row.every((v,i)=>v===code[i]))return end();
  row=[];draw();if(attempts===8){msg('Il codice era '+code.join(' ')+'.');end(false)}
 });
 function draw(){
  input.replaceChildren();for(let i=0;i<4;i++)input.append(el('span','entry',row[i]||'·'));
  buttons.forEach((e,i)=>e.disabled=row.includes(i+1)||row.length===4);check.disabled=row.length!==4;
  msg('Prova '+Math.min(8,attempts+1)+' di 8 · Grigio = cifra assente')
 }draw()
}
function blocks({guide,board,tools,cells,rand,shuffle,msg,end}){
 guide('Scegli un pezzo e tocca la casella dove mettere il suo pallino. Ricopri il quadrato senza sovrapporre i pezzi. Tocca un pezzo posato per toglierlo.');
 const n=5,pool=new Set(Array.from({length:25},(_,i)=>i)),pieces=[];
 while(pool.size){
  let part=[Array.from(pool)[rand(pool.size)]];pool.delete(part[0]);const len=3+rand(3);
  while(part.length<len){
   const options=Array.from(pool).filter(i=>part.some(j=>Math.abs(i%n-j%n)+Math.abs(Math.floor(i/n)-Math.floor(j/n))===1));
   if(!options.length)break;const x=options[rand(options.length)];part.push(x);pool.delete(x)
  }
  if(part.length===1){const group=pieces.find(g=>g.some(j=>Math.abs(part[0]%n-j%n)+Math.abs(Math.floor(part[0]/n)-Math.floor(j/n))===1));if(group){group.push(...part);continue}}
  pieces.push(part)
 }
 shuffle(pieces);
 const shapes=pieces.map(p=>{p.sort((a,b)=>a-b);return p.map(v=>[v%n-p[0]%n,Math.floor(v/n)-Math.floor(p[0]/n)])});
 const colors=['#d95248','#dd9c25','#3fb699','#488fe5','#9d67d1','#8ba832','#d76a95','#308085','#b7652e','#4560cb'];
 let chosenPiece=0,filled=Array(25).fill(-1);
 const squares=cells(n,i=>{
  if(filled[i]!==-1){chosenPiece=filled[i];filled=filled.map(v=>v===chosenPiece?-1:v);draw();return}
  const targets=shapes[chosenPiece].map(([x,y])=>i%n+x<0||i%n+x>=n?-1:i+x+y*n);
  if(targets.some(t=>filled[t]!==-1)){msg('Qui non entra. Prova a spostare il pallino.');return}
  targets.forEach(t=>filled[t]=chosenPiece);chosenPiece=shapes.findIndex((_,j)=>!filled.includes(j));draw();if(chosenPiece===-1)end()
 });
 const tray=shapes.map((shape,i)=>{
  const a=button('',()=>{chosenPiece=i;draw()});a.setAttribute('aria-label','Pezzo '+(i+1));
  const min=Math.min(...shape.map(t=>t[0])),max=Math.max(...shape.map(t=>t[0])),height=1+Math.max(...shape.map(t=>t[1]));
  const svg='<svg viewBox="'+(min-.1)+' -.1 '+(max-min+1.2)+' '+(height+.2)+'">'+shape.map(([x,y])=>'<rect x="'+x+'" y="'+y+'" width=".96" height=".96" rx=".15" fill="'+colors[i]+'"/>').join('')+'<circle cx=".48" cy=".48" r=".22" fill="white" stroke="#174257" stroke-width=".08"/></svg>';
  a.innerHTML=svg;tools.append(a);return a
 });
 function draw(){squares.forEach((a,i)=>{a.style.background=colors[filled[i]]||'';a.setAttribute('aria-label','Casella '+(i+1))});tray.forEach((a,j)=>{a.disabled=filled.includes(j);a.classList.toggle('pick',j===chosenPiece)});msg(filled.filter(v=>v>=0).length+' / 25 caselle coperte')}draw()
}
function merge({guide,board,tools,cells,action,rand,msg,end}){
 guide('Scorri o usa le frecce. Due tessere uguali si sommano. Crea una tessera da 128.');
 let a=Array(16).fill(0),turns=0,start;
 const list=cells(4,()=>{});
 function spawn(){const spaces=a.map((v,i)=>v?-1:i).filter(v=>v>=0);if(spaces.length)a[spaces[rand(spaces.length)]]=rand(8)?2:4}
 function slide(dir){
  let changed=false;
  for(let k=0;k<4;k++){
   let indices=Array.from({length:4},(_,j)=>dir%2?k+j*4:k*4+j);if(dir>=2)indices.reverse();
   const vals=indices.map(i=>a[i]).filter(Boolean),out=[];
   for(let i=0;i<vals.length;i++)if(vals[i]===vals[i+1])out.push(2*vals[i++]);else out.push(vals[i]);
   indices.forEach((v,i)=>{if(a[v]!== (out[i]||0))changed=true;a[v]=out[i]||0})
  }
  if(changed){spawn();turns++;draw()}
  if(Math.max(...a)>=128)end();else if(a.every((v,i)=>v&&v!==a[i+4]&&(i%4===3||v!==a[i+1]))){msg('La griglia è piena.');end(false)}
 }
 function draw(){list.forEach((b,i)=>{b.textContent=a[i]||'';b.style.background=a[i]?'hsl('+(175-22*Math.log2(a[i]))+' 65% 72%)':'';b.style.color='#113b50'});msg(turns+' mosse · Massimo '+Math.max(...a))}
 board.onpointerdown=e=>{start=[e.clientX,e.clientY];board.setPointerCapture(e.pointerId)};
 board.onpointerup=e=>{if(!start)return;let x=e.clientX-start[0],y=e.clientY-start[1];start=null;if(Math.max(Math.abs(x),Math.abs(y))>15)slide(Math.abs(x)>Math.abs(y)?x<0?0:2:y<0?1:3)};
 ['←','↑','→','↓'].forEach((v,i)=>action(v,()=>slide(i)));spawn();spawn();draw()
}
function words({id,guide,board,cells,tools,rand,shuffle,msg,end}){
 guide('Tocca la prima e l’ultima lettera di ogni parola. Cerca anche in diagonale e al contrario.');
 const n=8,a=Array(64).fill(''),src=['CIRCEO','MARE','FARO','PORTO','VENTO','BARCA','SOGLIA','PINETA','SABBIA','CALMA','DOMY','VILLA','ONDA','SOLE','SCALA','GROTTA','PINO','ANCORA','GIARDINO','LIMONE','VELA','TORRE','DUNA','SCOGLIO','CORALLO'];
 const found=new Set(),ink=new Set(),labels=new Map();
 for(const word of shuffle(src)){
  const opts=[];
  for(let i=0;i<64;i++)for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   if(!dx&&!dy)continue;
   const ex=i%n+dx*(word.length-1),ey=Math.floor(i/n)+dy*(word.length-1);
   if(ex<0||ex>=8||ey<0||ey>=8)continue;
   const seq=Array.from(word,(_,j)=>i+j*(dx+n*dy));if(seq.every((x,j)=>!a[x]||a[x]===word[j]))opts.push(seq)
  }
  if(!opts.length)continue;
  opts[rand(opts.length)].forEach((v,i)=>a[v]=word[i]);let t=el('span','sample',word);labels.set(word,t);tools.append(t);if(labels.size===6)break
 }
 for(let i=0;i<64;i++)if(!a[i])a[i]='ABCDEGILMNOPRSTUV'[rand(17)];
 let first=-1;
 const list=cells(n,i=>{
  if(first<0){first=i;draw();return}
  const dx=i%n-first%n,dy=Math.floor(i/n)-Math.floor(first/n),len=Math.max(Math.abs(dx),Math.abs(dy));
  if(!dx||!dy||Math.abs(dx)===Math.abs(dy)){
   const seq=Array.from({length:len+1},(_,j)=>first+j*(Math.sign(dx)+n*Math.sign(dy)));
   const word=seq.map(x=>a[x]).join('');
   if(labels.has(word)){seq.forEach(x=>ink.add(x));labels.get(word).classList.add('doneWord');found.add(word)}
  }
  first=-1;draw();if(found.size===labels.size)end()
 });
 function draw(){list.forEach((e,i)=>{e.textContent=a[i];e.className=i===first?'pick':ink.has(i)?'marked':''});msg(found.size+' / '+labels.size+' parole trovate')}draw()
}
const carSets=[[[12,1,2],[1,6,2],[9,6,2],[21,6,2],[25,6,2],[8,6,2],[19,1,2],[33,1,3],[10,6,2],[22,1,2]],[[13,1,2],[20,6,3],[10,6,2],[27,6,2],[11,6,2],[24,1,2],[4,1,2],[2,1,2],[22,6,3],[1,6,2]],[[12,1,2],[18,1,2],[30,1,2],[1,6,2],[3,1,3],[9,1,3],[16,6,3],[24,1,2],[15,6,3],[2,6,3]],[[13,1,2],[34,1,2],[20,6,2],[7,1,2],[18,6,2],[31,1,3],[16,6,2],[9,6,2],[0,6,3],[27,1,2]],[[13,1,2],[26,1,2],[18,1,3],[10,6,2],[25,6,2],[5,6,3],[2,1,3],[22,1,2],[28,6,2],[1,6,2]],[[13,1,2],[27,6,2],[17,6,2],[19,1,3],[34,1,2],[0,1,3],[12,6,3],[30,1,2],[9,6,2],[7,1,2]],[[13,1,2],[10,6,2],[3,1,2],[15,6,2],[22,6,2],[20,6,3],[0,6,3],[24,1,2],[1,6,2],[18,1,2]],[[12,1,2],[18,1,3],[30,1,2],[15,6,3],[4,1,2],[28,1,2],[3,6,2],[11,6,2],[22,1,2],[7,1,2]],[[12,1,2],[18,1,2],[9,6,2],[21,6,2],[34,1,2],[2,6,2],[14,6,2],[32,1,2],[6,1,2],[10,1,2]],[[12,1,2],[11,6,2],[15,6,3],[3,6,2],[24,6,2],[18,1,3],[28,1,2],[25,1,2],[4,1,2],[8,6,2]],[[13,1,2],[15,6,2],[10,6,2],[18,1,2],[24,1,2],[3,1,3],[27,6,2],[20,6,3],[8,1,2],[0,6,2]],[[13,1,2],[4,6,3],[25,1,2],[12,6,2],[24,6,2],[33,1,2],[9,6,2],[2,6,2],[21,1,3],[0,6,2]],[[12,1,2],[28,6,2],[24,1,3],[9,6,2],[30,1,2],[14,6,2],[29,6,2],[21,6,2],[18,1,2],[22,1,2]],[[13,1,2],[12,6,2],[9,6,2],[10,6,2],[20,6,2],[0,6,2],[27,1,3],[34,1,2],[24,6,2],[3,1,2]],[[13,1,2],[33,1,3],[9,6,2],[18,6,2],[19,1,3],[6,1,2],[22,1,2],[30,1,2],[11,6,2],[2,6,2]],[[12,1,2],[6,1,2],[18,6,2],[33,1,2],[21,1,3],[9,1,2],[20,6,3],[11,6,2],[8,6,2],[4,1,2]],[[12,1,2],[8,6,3],[25,6,2],[18,1,2],[10,6,2],[27,6,2],[2,1,2],[21,1,3],[9,6,2],[29,6,2]],[[13,1,2],[3,6,3],[11,6,2],[23,6,2],[25,6,2],[20,6,3],[1,6,2],[21,1,2],[18,1,2],[0,6,2]],[[13,1,2],[30,1,2],[6,1,2],[21,6,2],[16,6,2],[24,1,3],[12,6,2],[11,6,2],[3,6,2],[33,1,3]],[[12,1,2],[14,6,3],[27,1,3],[24,1,2],[2,6,2],[21,1,3],[11,6,2],[10,6,2],[9,6,2],[1,6,2]],[[12,1,2],[22,6,2],[17,6,2],[2,6,2],[21,6,3],[9,1,2],[6,1,2],[14,6,2],[0,1,2],[3,1,3]],[[12,1,2],[9,6,2],[21,1,3],[30,1,2],[7,1,2],[10,6,2],[34,1,2],[20,6,2],[32,1,2],[0,6,2]],[[12,1,2],[34,1,2],[8,6,2],[1,6,2],[21,6,3],[24,1,3],[16,6,2],[11,6,2],[30,1,3],[4,6,2]],[[12,1,2],[6,1,3],[15,6,2],[28,1,2],[24,1,2],[4,1,2],[0,1,2],[14,6,2],[3,6,2],[30,1,3]],[[12,1,2],[11,6,2],[20,6,2],[6,1,2],[15,6,3],[33,1,2],[30,1,3],[29,6,2],[22,6,2],[9,1,2]],[[12,1,2],[21,1,3],[10,6,2],[0,6,2],[28,6,2],[18,1,2],[2,6,2],[27,6,2],[14,6,2],[1,6,2]],[[13,1,2],[24,6,2],[21,6,3],[10,1,2],[12,6,2],[16,6,2],[9,6,2],[19,6,3],[6,1,2],[0,1,3]],[[12,1,2],[2,6,2],[31,1,3],[19,6,2],[34,1,2],[3,1,3],[9,6,2],[14,6,2],[10,6,2],[1,6,2]],[[13,1,2],[6,1,3],[15,6,2],[9,1,2],[19,1,2],[33,1,3],[12,6,2],[24,6,2],[26,6,2],[11,6,2]],[[12,1,2],[3,6,2],[34,1,2],[10,1,2],[16,6,2],[8,6,2],[32,1,2],[1,6,2],[15,6,2],[19,6,3]],[[12,1,2],[28,1,2],[22,1,2],[6,1,2],[19,6,3],[14,6,2],[2,6,2],[9,1,3],[18,6,3],[15,6,2]],[[12,1,2],[15,6,2],[23,6,3],[9,1,2],[19,6,3],[14,6,3],[33,1,2],[6,1,3],[5,6,2],[2,1,3]],[[12,1,2],[18,1,3],[8,6,2],[30,1,3],[15,6,2],[26,1,3],[9,1,3],[1,1,2],[22,1,2],[33,1,2]],[[12,1,2],[10,1,2],[6,1,2],[14,6,3],[28,1,2],[8,1,2],[2,1,2],[31,1,3],[17,6,2],[0,1,2]],[[13,1,2],[6,1,3],[20,1,2],[17,6,2],[10,1,2],[18,1,2],[24,1,2],[9,6,2],[27,6,2],[30,1,3]],[[12,1,2],[20,6,3],[30,1,2],[2,1,2],[27,1,2],[29,6,2],[4,1,2],[8,6,2],[15,6,2],[10,1,2]],[[12,1,2],[9,6,2],[11,6,2],[21,6,2],[32,1,2],[2,6,2],[30,1,2],[28,1,2],[34,1,2],[22,1,2]],[[12,1,2],[30,1,3],[19,1,2],[21,1,3],[10,6,2],[11,6,2],[29,6,2],[27,6,2],[8,6,2],[9,6,2]],[[13,1,2],[8,1,2],[17,6,3],[34,1,2],[15,6,3],[24,6,2],[0,6,3],[25,1,2],[10,1,2],[1,6,2]],[[13,1,2],[33,1,3],[24,1,3],[4,1,2],[2,1,2],[18,1,3],[1,6,2],[17,6,2],[15,6,3],[9,1,3]],[[12,1,2],[29,6,2],[24,1,3],[0,6,2],[14,6,2],[9,6,2],[27,1,2],[18,1,2],[3,1,2],[21,1,3]],[[13,1,2],[7,1,2],[0,6,2],[24,1,2],[11,6,2],[21,6,3],[18,1,3],[4,1,2],[1,1,2],[9,6,2]],[[12,1,2],[2,1,2],[21,6,3],[22,1,2],[9,6,2],[29,6,2],[14,6,2],[26,6,2],[25,6,2],[4,1,2]],[[12,1,2],[4,1,2],[23,6,3],[15,6,3],[0,6,2],[16,6,3],[18,1,2],[8,6,3],[25,6,2],[3,6,2]]];
