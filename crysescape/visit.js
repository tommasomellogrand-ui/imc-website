'use strict';
const localDone=j=>state.solved.includes(j.id);
const helpers=['Gianni · idraulico','Mario · meccanico'];
const assist=j=>{
 const s=spec(j);
 if(helpers.includes(s.person))return s.person;
 return helpers[+(j.ch===0||j.ch===5||[104,106,111,112,113,114,115].includes(j.place)||/Mario|fabbro|falegname|trasporti|cantiere/.test(s.person))]
};
function mixed6(a,k){
 let v=a.slice(),seed=(k+31)*891;
 for(let i=v.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let j=seed%(i+1);[v[i],v[j]]=[v[j],v[i]]}
 if(v.join('|')===a.join('|'))v.push(v.shift());return v
}
const nums=n=>Array.from({length:n},(_,i)=>i);
const same6=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const adj6=(a,b,w)=>Math.abs(a%w-b%w)+Math.abs(Math.floor(a/w)-Math.floor(b/w))===1;
function exact(values,n,goal,start=0){
 if(!n)return goal?null:[];
 for(let i=start;i<values.length;i++){
  const tail=exact(values,n-1,goal-values[i],i+1);
  if(tail)return [i,...tail]
 }return null
}
const tapCross=(v,i)=>v.map((a,b)=>i===b||adj6(i,b,3)?1-a:a);
function shape(s){
 const a=s.data.split(''),w=a.length/4;
 return a.map((v,i)=>a[s.answer===1?Math.floor(i/w)*w+w-1-i%w:s.answer===2?(3-Math.floor(i/w))*w+i%w:i]==='1'?1:0)
}
let activeVisit=0;
function visit(j,replay=false,n=0){
 if(!replay&&!j.side&&current()!==j)return;
 clearView();show('visit');
 const token=++activeVisit,host=$('visit'),s=task11(j,n),key=key11(j.place,n),needed=n?[]:requires[j.id]||[];
 const leave=()=>{activeVisit++;map(j,true);hub11(j)};
 const top=el('div','walkHead');
 const back=button('‹',leave,'round');back.setAttribute('aria-label','Torna alla tappa');
 const bag=button('Borsa',()=>inventory(),'minor');
 top.append(back,el('b','',where(j)),bag);
 const area=el('div','walkArea'),panel=el('div','walkPanel'),desc=el('div','talk6'),board=el('div','board6');
 const msg=el('div','prompt6');msg.setAttribute('role','status');
 const ctl=el('div','walkButtons');
 const helper=assist(j),hint=button(Crew.name()?'Chiedi a '+Crew.name():'Un aiuto',()=>{say((Crew.name()||'Indizio')+' · '+explain());msg.scrollIntoView({block:'nearest'})},'minor hint11');
 const submit=button('Conferma',check,'go');ctl.append(hint,submit);
 const say=(t,bad=false)=>{msg.textContent=t;msg.classList.toggle('bad',bad)};
 const info=el('div','reward6','ATTIVITÀ '+(n+1)+' DI 5  ·  MATCH-3  ·  1–5 ★');
 area.append(info,el('h2','',s.title),Crew.link(j.place));
 area.append(desc,panel,el('div','collect6',!n&&!completed(j)?'Dopo il Match-3 · '+s.item:'Completa la prova e scegli il tuo Match-3.'));panel.append(board);
 host.replaceChildren(top,area,msg,ctl);
 function tell(name,text){
  const block=el('div');block.append(el('b','',name),el('span','',text));
  desc.replaceChildren(el('strong','face6',name[0]),block)
 }
 let test=()=>false,explain=()=>'',wrong='Qualcosa non torna. Riprova, le stelle restano con te.',step='task',ended=false;
 function check(){
  if(ended||activeVisit!==token)return;
  if(!test()){say(wrong,true);return}
  if(step==='use'){play();return}
  finish()
 }
 function finish(){
  if(ended||activeVisit!==token)return;ended=true;activeVisit++;
  returnTo(j);
  if(!n&&!localDone(j))state.solved.push(j.id);
  queue11(key);save();stage10(j,n);
 }
 function tile(text,fn){const b=button(text,fn,'choice6');return b}
 function grid(n,cl=''){
  const g=el('div','grid6 '+cl);g.style.setProperty('--cols',n);board.append(g);return g
 }
 const cap=t=>{let e=el('div','caption6',t);board.append(e);return e};
 function choices(labels,limit,sequence=false,columns=2){
  let selected=[];const line=cap(''),g=grid(columns);
  const bs=labels.map((v,i)=>{
   const b=tile(v,()=>{
    if(selected.includes(i))selected.splice(selected.indexOf(i),1);
    else if(limit===1)selected=[i];else if(selected.length<limit)selected.push(i);else return say('Tocca una scelta per toglierla prima di cambiarla.',true);
    render();say('')
   });g.append(b);return b
  });
  function render(){
   line.textContent=(sequence?'In ordine':'Seleziona')+' · '+selected.length+' / '+limit;
   bs.forEach((b,i)=>{const a=selected.indexOf(i);b.classList.toggle('on',a>=0);b.setAttribute('aria-pressed',String(a>=0));b.textContent=(sequence&&a>=0?(a+1)+'. ':'')+labels[i]})
  }
  render();return ()=>selected
 }
 if(needed.length&&!replay){
  step='use';submit.textContent='Usa';
  const ask=needed.map(id=>spec(jobId(id)).item);
  tell(helper,'Prima di cominciare, prendi dalla borsa '+ask.join(' e ')+'.');
  const pool=mixed6([...needed,...routesById.filter(x=>completed(x)&&!needed.includes(x.id)).slice(-4).map(x=>x.id)],key);
  const selected=choices(pool.map(id=>spec(jobId(id)).item),needed.length);
  test=()=>selected().length===needed.length&&selected().every(i=>needed.includes(pool[i]));
  explain=()=>'Servono gli oggetti ritirati qui · '+needed.map(id=>where(jobId(id))).join(', ');
  wrong='Controlla la borsa. Devi selezionare tutti gli oggetti richiesti.'
 }else play();
 function play(){
  step='task';area.scrollTop=0;submit.textContent='Conferma';say('');board.replaceChildren();tell(j.place>=firstShop13?s.person:Crew.name()||s.person,s.prompt);
  wrong='Controlla gli indizi e riprova. Non perdi stelle.';
  let d=s.data,a=s.answer;
  switch(s.kind){
  case 'pick':{
   const get=choices(d,a.length);
   test=()=>get().length===a.length&&get().every(i=>a.includes(i));
   explain=()=>key===50?'Prima escludi i raccordi da 25 mm e quelli a 45°. F/F significa due attacchi interni.':key===4?'Prova 3 come prima cifra. Poi controlla il simbolo.':'Puoi escludere «'+d.find((v,i)=>!a.includes(i))+'». Cerca '+a.length+(a.length===1?' elemento.':' elementi.');
   break
  }
  case 'sum':{
   const label=n=>d.units==='cent'?(n/100).toFixed(2).replace('.',',')+' €':n+' '+d.units;
   const line=cap(''),g=grid(d.units==='cent'?4:3,d.units==='cent'?'coins6':'');
   let chosen=[];const sum=()=>chosen.reduce((t,i)=>t+d.values[i],0);
   function draw(){line.textContent=label(sum())+' / '+label(d.goal)+'  ·  '+chosen.length+'/'+d.n+' pezzi'}
   d.values.forEach((v,i)=>{let b=tile(label(v),()=>{
    if(chosen.includes(i))chosen.splice(chosen.indexOf(i),1);else if(chosen.length<d.n)chosen.push(i);else return say('Togli prima un elemento.',true);
    b.classList.toggle('on',chosen.includes(i));draw();say('')
   });g.append(b)});draw();
   test=()=>chosen.length===d.n&&sum()===d.goal;
   explain=()=>'Prova a cominciare con '+exact(d.values,d.n,d.goal).slice(0,2).map(i=>label(d.values[i])).join(' e ')+'.';
   break
  }
  case 'order':{
   const items=mixed6(d,key),get=choices(items,d.length,true);
   const sequence=()=>get().map(i=>items[i]);test=()=>same6(sequence(),d);
   explain=()=>{let i=d.findIndex((v,i)=>sequence()[i]!==v);return i<0?'Va bene, conferma.':'Al posto '+(i+1)+' va «'+d[i]+'».'};
   break
  }
  case 'pair':{
   cap('Tocca un elemento a sinistra e il suo compagno a destra.');
   const g=grid(2),r=mixed6(nums(d.length),key);
   let from=-1,matched=new Set();const l=[],b=[];
   d.forEach(([left],i)=>{
    l[i]=tile(left,()=>{from=i;l.forEach((e,n)=>e.classList.toggle('on',i===n))});
    const v=r[i];b[v]=tile(d[v][1],()=>{
     if(v!==from)return say(from<0?'Inizia da sinistra.':'Questi due non vanno insieme.',true);
     matched.add(v);for(const el of [l[v],b[v]]){el.className='choice6 linked6';el.disabled=true;el.textContent='✓ '+el.textContent}from=-1;say('')
    });g.append(l[i],b[v])
   });
   test=()=>matched.size===d.length;
   explain=()=>d.find((v,i)=>!matched.has(i))?.join(' va con ')||'Hai trovato tutte le coppie.';
   break
  }
  case 'set':{
   let counts=d.map(()=>0);const line=cap('');
   const refresh=()=>line.textContent=key===113?'Totale · '+counts.reduce((t,v,i)=>t+v*[10,20,50][i],0)+' €':'Totale · '+counts.reduce((t,v)=>t+v,0);
   d.forEach((name,i)=>{
    const row=el('div','qty6'),v=el('strong','','0');
    const change=k=>{counts[i]=Math.max(0,Math.min(30,counts[i]+k));v.textContent=counts[i];refresh();say('')};
    row.append(el('b','',name),tile('−',()=>change(-1)),v,tile('+',()=>change(1)));board.append(row)
   });refresh();
   test=()=>same6(counts,a);
   explain=()=>{let i=counts.findIndex((v,i)=>v!==a[i]);return i<0?'Conferma il totale.':d[i]+' · ne servono '+a[i]+'.'};
   break
  }
  case 'ink':{
   let v=nums(d.length).fill(0),w=d.length/4,goal=shape(s);
   cap(['Copia il modello','Specchia da sinistra a destra','Ribalta dall’alto in basso'][a]);
   const g=grid(w,'guide6');
   for(const c of d)g.append(el('i',c==='1'?'on':''));
   const h=grid(w,'square6');
   v.forEach((_,i)=>{let b=tile('',()=>{v[i]=1-v[i];b.classList.toggle('on',!!v[i]);say('')});b.setAttribute('aria-label','Tessera '+(i+1));h.append(b)});
   test=()=>same6(v,goal);
   explain=()=>{let i=v.findIndex((n,i)=>n!==goal[i]);return i<0?'Disegno pronto.':'Riga '+(1+Math.floor(i/w))+', colonna '+(i%w+1)+' · '+(goal[i]?'colora':'cancella')+' la tessera.'};
   break
  }
  case 'path':{
   const path=[d[0]],n=d.length,marks=d.filter((_,i)=>i%3===0||i===n-1);
   cap('Da 1 a '+marks.length+' in '+(n-1)+' passi, senza diagonali né incroci. Evita le ×.');
   const g=grid(5,'square6 route6');
   const blocked=nums(25).filter(i=>!d.includes(i)&&(i+key)%3!==0);
   const label=cap(''),undo=button('Indietro di un passo',()=>{if(path.length>1)path.pop();refresh()},'small6');board.append(undo);
   const visited=()=>path.filter(i=>marks.includes(i)).length;
   const bs=nums(25).map(i=>{
    let b=tile(blocked.includes(i)?'×':marks.includes(i)?marks.indexOf(i)+1:'·',()=>{
     const z=path.indexOf(i);
     if(z>=0)path.splice(z+1);
     else if(!adj6(i,path.at(-1),5)||path.length===n||marks.includes(i)&&marks[visited()]!==i)return say('Scegli una casella vicina rispettando i numeri.',true);
     else path.push(i);
     refresh()
    });b.disabled=blocked.includes(i);g.append(b);return b
   });
   function refresh(){bs.forEach((b,i)=>{b.classList.toggle('on',path.includes(i));b.classList.toggle('here',path.at(-1)===i)});label.textContent='Passi rimasti · '+(n-path.length);say('')}
   refresh();test=()=>visited()===marks.length&&path.at(-1)===d.at(-1)&&path.length===n;
   explain=()=>{let i=path.findIndex((v,i)=>d[i]!==v);if(i>=0)return 'Prova a tornare al passo '+(i-1)+'.';let k=d[path.length];return k==null?'Conferma.':'Prosegui alla riga '+(1+Math.floor(k/5))+', colonna '+(k%5+1)+'.'};
   break
  }
  case 'flip':{
   let v=d.reduce(tapCross,Array(9).fill(0)),seq=new Set(d);
   cap('Ogni tocco inverte il centro e i vicini in croce. Porta tutto sul verde.');
   const g=grid(3,'square6 lamps6');
   const bs=v.map((_,i)=>{const b=tile('',()=>{v=tapCross(v,i);if(seq.has(i))seq.delete(i);else seq.add(i);refresh()});g.append(b);return b});
   function refresh(){bs.forEach((b,i)=>{b.classList.toggle('on',!v[i]);b.textContent=v[i]?'●':'✓'});say('')}
   refresh();test=()=>!v.some(Boolean);
   explain=()=>!v.some(Boolean)?'Tutto verde!':'Tocca la casella '+([...seq][0]+1)+' contando da sinistra, riga per riga.';
   break
  }
  case 'beach':{
   cap('≈  M A R E  ≈');const g=grid(5,'square6 umbrella6');let seat=-1;
   nums(20).forEach(i=>{
    const b=tile(i%5===2?'⋮':'⛱',()=>{if(seat>=0)g.children[seat].classList.remove('on');seat=i;b.classList.add('on');say('Fila '+(1+Math.floor(i/5))+' · colonna '+(i%5+1))});
    b.disabled=i%5===2;g.append(b)
   });test=()=>seat===a;explain=()=>j.place===150?'Seconda fila dal mare, seconda colonna da sinistra.':'Guarda la terza fila dall’acqua. Conta a partire dalla passerella.';break
  }
  case 'pour':{
   const unit=key===105?'cl':'l',v=[0,0],max=[5,3],g=grid(2),cups=[];
   const refresh=()=>{cups.forEach((c,i)=>{c.style.setProperty('--full',(100*v[i]/max[i])+'%');c.textContent=v[i]+' / '+max[i]+' '+unit});say('')};
   max.forEach((m,i)=>{
    const col=el('div','cupCol6'),c=el('div','cup6');cups.push(c);
    col.append(c,tile('Riempi',()=>{v[i]=m;refresh()}),tile(i?'← Travasa':'Travasa →',()=>{let a=Math.min(v[i],max[1-i]-v[1-i]);v[i]-=a;v[1-i]+=a;refresh()}),tile('Svuota',()=>{v[i]=0;refresh()}));g.append(col)
   });refresh();test=()=>v[0]===4;explain=()=>{
    const seen=new Set(),q=[[...v,'']];
    while(q.length){
     const [x,y,first]=q.shift(),key=x+','+y;
     if(x===4)return first||'Ci siamo, premi Conferma.';
     if(seen.has(key))continue;seen.add(key);
     const a=Math.min(x,3-y),b=Math.min(y,5-x);
     for(const [u,w,msg] of [[5,y,'Riempi il misurino da 5.'],[x,3,'Riempi quello da 3.'],[0,y,'Svuota quello da 5.'],[x,0,'Svuota quello da 3.'],[x-a,y+a,'Travasa dal 5 al 3.'],[x+b,y-b,'Travasa dal 3 al 5.']])q.push([u,w,first||msg])
    }
    return 'Svuota entrambi i misurini.'
   };break
  }
  case 'faces':{
   let pack=mixed6(d.concat(d),key),prev=-1,waiting=false,found=new Set();
   cap('Osserva per 4 secondi, poi gira due tessere per volta.');const g=grid(4,'square6 memory6');
   const bs=pack.map((icon,i)=>{
    const b=tile(icon,()=>{
     if(waiting||i===prev||found.has(i))return;
     b.textContent=icon;b.classList.add('on');
     if(prev===-1){prev=i;return}
     const other=prev;prev=-1;
     if(icon===pack[other]){found.add(other);found.add(i)}
     else{waiting=true;setTimeout(()=>{for(let n of [other,i]){bs[n].textContent='?';bs[n].classList.remove('on')}waiting=false},620)}
    });g.append(b);return b
   });
   function peek(t){if(waiting)return;waiting=true;bs.forEach((b,i)=>b.textContent=pack[i]);setTimeout(()=>{bs.forEach((b,i)=>{if(!found.has(i)&&i!==prev)b.textContent='?'});waiting=false},t)}
   peek(4000);test=()=>found.size===pack.length;explain=()=>{peek(2200);return 'Ecco un’altra occhiata alle tessere.'};break
  }
  case 'signal':{
   let v=[],playing=false;cap('Osserva i lampi, poi ripeti la sequenza.');
   const g=grid(4,'square6 signal6'),label=cap('');
   const bs=nums(4).map(i=>{const b=tile(i+1,()=>{if(!playing&&v.length<d.length){v.push(i);label.textContent=v.map(k=>k+1).join(' · ')}});g.append(b);return b});
   async function run(){if(playing)return;v=[];playing=true;label.textContent='Guarda…';await wait(550);for(const i of d){if(activeVisit!==token)return;bs[i].classList.add('on');await wait(480);bs[i].classList.remove('on');await wait(180)}playing=false;label.textContent='Adesso tocca a te'}
   board.append(button('Rivedi e ricomincia',run,'small6'));run();test=()=>same6(v,d);explain=()=>'La prima metà è '+d.slice(0,3).map(n=>n+1).join(' · ');break
  }
  case 'pipes':{
   const text=cap('Inizia dalla sorgente in alto a sinistra.');submit.textContent='Collega i tubi';
   submit.onclick=()=>launch(1,305,where(j),finish,()=>visit(j,replay));explain=()=>'Segui prima i gomiti agli angoli. Fai arrivare l’acqua a ogni tubo.';return
  }
  }
  submit.onclick=check
 }
}
function heartCount(){return state.side.filter(n=>n>=100).length+Number(!!window.interior?.done())}
function heartTotal(){return stops.length+Number(!!window.interior)}
function outingsPage(){
 const b=sheet(heartCount()+'/'+heartTotal()+' tappe · Accesso libero','I posti del cuore');
 const list=el('div','places trips6');b.append(list);
 list.append(button('In famiglia  ›',()=>album13(),'unlock6'));list.append(button('Novità · '+shops13.length+' tappe  ›',()=>directory(false,true),'unlock6'));window.interior?.add(list);
 for(const [index,[title,numbers,memory]] of outings.entries()){
  const jobs=numbers.map(n=>byPlace[100+n]),count=jobs.filter(completed).length;
  list.append(el('h3','',title+' · '+count+'/'+jobs.length));
  for(const j of jobs){
   let a=button('',()=>{b.close();if(completed(j))memoryPage(j);else map(j,true)});
   let txt=el('div','info5');txt.append(el('strong','',where(j)),el('small','',j.title));a.append(txt,el('b','',tally11(j.place)+'/5'));list.append(a)
  }
  if(count===jobs.length)list.append(button(state.pages.includes(index)?'Leggi il ricordo ›':'Apri il ricordo nella borsa ›',()=>inventory('pages'),'unlock6'))
 }
 b.append(button('Tutti i '+(byPlace.length+Number(!!window.interior))+' luoghi',()=>directory(),'small6'))
}
function inventory(tab='items'){
 const all=routesById.filter(completed).sort((a,b)=>state.solved.indexOf(b.id)-state.solved.indexOf(a.id));
 const b=sheet((all.length+(window.interior?.done()?1:(window.interior?.count()||0)))+' oggetti · '+balance()+' ★','La borsa di Cry');
 const nav=el('div','bagNav6');b.append(nav);
 for(let [key,label] of [['items','Oggetti'],['pages','Ricordi'],['people','Aiutanti']])nav.append(button(label,()=>inventory(key),key===tab?'on':''));
 const list=el('div','places bagList6');b.append(list);
 if(tab==='people'){
  list.append(Crew.link(),el('p','','Incontra i compagni nei luoghi del Circeo. Il primo incontro con ognuno vale da 2 a 4 stelle.'));
  for(const [i,name] of helpers.entries()){
   list.append(el('h3','',name),el('p','',i?'«Mi occupo del cancello, del parcheggio e del gozzo. Se qualcosa si blocca, ci penso io.»':'«Per tubi, fontana e piscina chiama me. Ti do una mano anche a risolvere gli enigmi del paese.»'));
   const task=mainJobs.find(j=>!completed(j)&&assist(j)===name);
   if(task)list.append(button('Prossimo incontro · '+task.title,()=>{b.close();openJob(task)}))
  }
  list.append(el('p','','Gli indizi sono gratuiti. Durante ogni prova trovi il nome di chi può aiutarti.'));return
 }
 if(tab==='pages'){
  outings.forEach(([title,numbers,memory],i)=>{
   const jobs=numbers.map(n=>byPlace[100+n]),pending=jobs.filter(j=>!completed(j));
   list.append(el('h3','',title+' · '+(jobs.length-pending.length)+'/'+jobs.length));
   if(state.pages.includes(i)){list.append(el('p','',memory));return}
   list.append(el('p','',jobs.filter(completed).map(j=>spec(j).item).join(' · ')||'Nessun oggetto raccolto.'));
   if(pending.length)list.append(button('Vai a '+where(pending[0])+' ›',()=>{b.close();map(pending[0],true)}));
   else list.append(button('Riunisci gli oggetti · +1 aiuto',()=>{if(state.pages.includes(i))return;state.pages.push(i);state.bonus++;save();inventory('pages');notify('Ricordo sbloccato · un aiuto in più')}))
  });return
 }
 window.interior?.bag(list);
 if(!all.length&&!window.interior?.count())list.append(el('p','','La borsa è vuota. Inizia da Via del Faro oppure esplora i posti del cuore. Gli oggetti che raccogli serviranno nelle prossime missioni.'));
 const needs=requires[current()?.id]||[];
 for(const j of all){
  const next=mainJobs.find(t=>!completed(t)&&requires[t.id]?.includes(j.id));
  const usable=needs.includes(j.id);
  const a=button('',()=>{
   if(j.outing)return inventory('pages');
   if(usable){b.close();if($('visit').hidden)openJob(current());return}
   dialog(spec(j).item,where(j)+' · '+j.result+(next?' Ti servirà per «'+next.title+'».':''),'Chiudi',()=>{})
  });
  const txt=el('div','info5');txt.append(el('strong','',spec(j).item),el('small','',where(j)));a.append(txt,el('span','',usable?'Usa ›':j.outing?'Ricordi ›':next?'Da usare':'Dettagli'));list.append(a)
 }
 b.append(button('I posti del cuore',outingsPage,'small6'))
}
