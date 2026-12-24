'use strict';
// Keep original indexes so that previous wins can be shown in the album.
const types=[
 ['Gemme','◆'],['Tubature','╬'],['Mosaico','▦'],['Oggetti nascosti','⌕'],
 ['Restauro','✧'],['Solitario','♠'],['Parcheggio','↔'],['Memory','♣'],
 ['Cassaforte','⚿'],['Incastri','▟'],['Fusioni','✤'],['Cercaparole','Aa']
];
const zones=['Grotte e costa','Faro e batterie','Promontorio','Paese vecchio','Porto e lungomare','La Cona e dintorni','Mezzomonte','Torre Olevola','Verso il Sisto','Montenero e campagne'];
let currentGame=null;
function el(tag,cl,txt){
 const t=document.createElement(tag);if(cl)t.className=cl;if(txt!==undefined)t.textContent=txt;return t
}
function button(label,fn,cl=''){
 const e=el('button',cl,label);e.onclick=fn;return e
}
function sheet(label,title){
 const b=$('book');b.replaceChildren();
 const header=el('div','bookTitle');
 header.append(el('small','',label),el('h2','',title),button('×',()=>b.close(),'round'));
 header.lastChild.setAttribute('aria-label','Chiudi');b.append(header);
 b.oncancel=null;
 if(!b.open)b.showModal();b.scrollTop=0;return b
}
function launch(k,id,name,win,exit){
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
 ({1:pipes,2:mosaic,3:findObjects,4:restore,8:safe,9:blocks})[k](data);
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
function photo(id){
 const p=id?2:0;
 const scene=document.createElement('canvas'),a=document.createElement('canvas');
 scene.width=a.width=scene.height=a.height=700;
 Barca.render(scene,p,state.casa||[],.38,false);
 const ctx=a.getContext('2d');ctx.fillStyle=p?'#ffe3bd':'#86d2c8';ctx.fillRect(0,0,700,700);ctx.drawImage(scene,0,0);
 return 'url("'+a.toDataURL()+'")'
}

function mosaic({id,board,rand,shuffle,guide,msg,cells,end,action}){
 guide('Tocca due tessere per scambiarle. Ricomponi il quadro entro il limite.');
 const n=4,p=shuffle(Array.from({length:n*n},(_,i)=>i));let from=-1,left=19,peek=false;
 const b=cells(n,i=>{
  if(peek)return;
  if(from<0){from=i;draw();return}
  if(from!==i){[p[from],p[i]]=[p[i],p[from]];left--}from=-1;draw();
  if(p.every((v,j)=>v===j))end();else if(!left)end(false)
 });
 const sourceImage=photo(0);
 function draw(){
  b.forEach((e,i)=>{let v=peek?i:p[i];e.style.backgroundImage=sourceImage;e.style.backgroundPosition=(v%n)*100/(n-1)+'% '+Math.floor(v/n)*100/(n-1)+'%';e.className=i===from?'pick':'';e.setAttribute('aria-label','Tessera '+(i+1))});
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
 board.style.backgroundImage=photo(1);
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
