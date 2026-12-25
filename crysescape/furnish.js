'use strict';
const Furnish=(()=>{
 const zones9=['Salotto','','Balcone','','Terrazzo'];
 const parties=[['Aperitivo',2,'Succo d’arancia e focaccia','Alziamo i bicchieri. Al primo bagno dell’estate!'],['Cena tra amici',4,'Spaghetti e torta al limone','Un ultimo spaghetto, poi la torta la taglia Cry.'],['Cinema sotto le stelle',5,'Popcorn e limonata','Sullo schermo passa un vecchio filmato di famiglia. Ci riconosciamo dalle risate.'],['Festa d’estate',7,'Pizza, cocomero e gelati','Le luci restano accese fino a tardi. Facciamo una foto tutti insieme!']];
 const guests=['Domy','Gianni','Mario','Lia','Rosa','Nico','Vera','Teo'];
 const lines=['«Mamma, questa ce la ricordiamo.»','«Le luci si vedono fino al porto!»','«Stasera lascio le chiavi nella borsa.»','«Ho portato i piatti che abbiamo dipinto.»','«Che profumo di limoni!»','«Tutti a tavola!»','«La prossima volta porto i cuscini.»','«Domani ci vediamo al mare?»'];
 const cost=s=>(s.partySpend||0)+Barca.bills(s.casa||[]);
 function link(){
  const strip=el('div','links9');strip.append(button('Arreda casa',estate),button('In famiglia',()=>album13()),button('Feste e serate',()=>open(4,true)));return strip
 }
 const cast=()=>{
  const roster=guests.concat(Crew.all().slice(2,69));
  guestNames13().forEach((n,i)=>{roster[75+i]=n});
  return roster
 };
 const nameList=mask=>Array.isArray(mask)?mask.map(i=>cast()[i]):guests.filter((_,i)=>mask&(1<<i));
 // Drink IDs are permanent. Older memories have no sixth field.
 const drinks17=['Spritz','Gin tonic','Negroni','Mojito','Vino bianco','Vino rosso','Rosé','Prosecco','Birra','Limoncello','Limonata','Aranciata','Spritz analcolico'];
 const sections17=[['Cocktail',[0,1,2,3]],['Vini e bollicine',[4,5,6,7]],['Birra e digestivi',[8,9]],['Analcolici',[10,11,12]]];
 const food17=(kind,menu,legacy=false)=>[legacy?parties[kind][2]:['Focaccia e olive',parties[1][2],'Popcorn e patatine',parties[3][2]][kind],'Dolci della Casa del Dolce','Pizza di Chez Louis'][menu];
 function childDrink17(bits){
  const soft=drinks17.find((_,i)=>i>=10&&(bits&(1<<i)))||'Limonata';
  return 'Per '+cast()[77]+' c’è '+(soft==='Aranciata'?'l’aranciata':soft==='Limonata'?'la limonata':'lo spritz analcolico')+'.';
 }
 function service17(row){
  const [, ,guests, , ,bits]=row;
  if(bits===undefined)return '';
  const menu=drinks17.filter((_,i)=>bits&(1<<i));
  const child=Array.isArray(guests)&&guests.includes(77);
  const family=child?' '+childDrink17(bits):'';
  return (menu.length?menu.join(' · '):'Acqua fresca')+'.'+family
 }
 function drinksPicker17(body,mask,read,write){
  const bar=el('div','bar17'),heading=el('div','barHead17'),note=el('div','pour17');
  heading.append(el('strong','','Da bere'),el('span','','Incluso nella serata'));
  bar.append(heading,el('div','barHelp17','Puoi scegliere più bevande. L’acqua è sempre in tavola.'));
  const repaint=()=>{
   for(const a of bar.querySelectorAll('button')){
    const checked=!!(read()&(1<<Number(a.dataset.drink)));
    a.setAttribute('aria-pressed',String(checked));a.classList.toggle('on9',checked)
   }
   const child=mask.includes(77);
   note.hidden=!child;
   note.textContent=child?childDrink17(read()):''
  };
  for(const [name,ids] of sections17){
   const group=el('div','pick9 choices17');
   for(const i of ids){
    const a=button(drinks17[i],()=>{write(read()^(1<<i));repaint()});
    a.dataset.drink=i;group.append(a)
   }
   bar.append(el('div','type17',name),group)
  }
  note.setAttribute('aria-live','polite');bar.append(note);body.append(bar);repaint()
 }
 function tray17(row){
  const [k,,,,menu,bits]=row;
  const box=el('div','tray17');
  box.append(el('strong','','In tavola'),el('div','',food17(k,menu,bits===undefined)));
  if(bits!==undefined)box.append(el('strong','','Da bere'),el('div','',service17(row)));
  return box
 }
 // Each new party stores the guests' orders, then one result per served drink.
 // A trailing zero means the drink is ready and its Match-3 is still open.
 const menu18=drinks17.concat('Acqua fresca');
 const recipes18=[
  ['#ff7728','Prosecco','Bitter arancione','Soda','Arancia'],
  ['#99dfed','Gin','Acqua tonica','Lime'],
  ['#c4412e','Gin','Vermouth rosso','Bitter rosso','Arancia'],
  ['#c5de69','Rum bianco','Menta','Lime','Zucchero','Soda'],
  ['#f3d366','Vino bianco','Calice da bianco'],
  ['#972443','Vino rosso','Calice ampio'],
  ['#ff949a','Rosé','Calice da rosé'],
  ['#f6d46e','Prosecco','Flûte'],
  ['#eaa126','Birra','Boccale'],
  ['#f9d025','Limoncello','Bicchierino freddo'],
  ['#ffe374','Limone','Acqua','Zucchero'],
  ['#ffa337','Arancia','Acqua frizzante','Zucchero'],
  ['#ff8855','Bitter analcolico','Soda','Arancia'],
  ['#7bd8e7','Acqua','Ghiaccio']
 ];
 const soft18=['Acqua','Menta','Lime','Zucchero','Fragola','Arancia','Limone','Soda','Ghiaccio','Acqua frizzante'];
 function mix18(items){
  const pool=items.slice();
  for(let i=pool.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [pool[i],pool[j]]=[pool[j],pool[i]]
  }
  return pool
 }
 function orders18(mask,bits){
  const list=drinks17.map((_,id)=>id).filter(id=>bits&(1<<id));
  const child=list.find(id=>id>=10)??10;
  const pool=mix18(list.length?list:[13]);
  let n=0;
  return mask.map(id=>id===77?child:pool[n++%pool.length])
 }
 const served18=row=>row[7].filter(Boolean).length;
 const pending18=row=>row.length===8&&served18(row)<row[6].length;
 const winnings18=row=>row[7].reduce((sum,d)=>sum+d*10,0);
 function return18(row){interior.floor(row[1]===4?2:0)}
 function order18(row){
  if(!pending18(row))return playParty(row);
  const i=served18(row),id=row[6][i],who=nameList(row[2])[i],drink=menu18[id];
  const count='Ordine '+(i+1)+' di '+row[6].length;
  if(row[7][i]===0)return ranks18(row,i);
  const b=sheet(count+' · '+zones9[row[1]],who+' ordina');
  const box=el('div','mix18'),hero=el('div','hero18'),glass=el('div','glass18');
  const [color,...recipe]=recipes18[id];
  glass.style.setProperty('--drink',color);
  glass.setAttribute('aria-hidden','true');
  glass.append(el('i'),el('i'),el('i'));
  const words=el('div'),level=el('span');
  words.append(el('strong','',drink),level);
  hero.append(glass,words);
  const picks=el('div','items18'),status=el('div','status18'),guide=el('div','guide18');
  status.setAttribute('role','status');
  const prompt='Scegli '+recipe.length+' elementi. Puoi toccarli in qualsiasi ordine.';
  status.textContent=prompt;
  guide.hidden=true;guide.textContent=recipe.join(' · ');
  const hint=button('Mostra ricetta',()=>{
   guide.hidden=!guide.hidden;
   hint.textContent=guide.hidden?'Mostra ricetta':'Nascondi ricetta';
   hint.setAttribute('aria-expanded',String(!guide.hidden))
  },'later10');
  const done=button('Scegli il Match-3',()=>{
   if(!done.disabled&&served18(row)===i&&row[7].length===i){
    row[7].push(0);save();ranks18(row,i)
   }
  },'go');
  const taken=new Set();
  function update(){
   level.textContent=taken.size+' su '+recipe.length+' nel vassoio';
   glass.style.setProperty('--fill',Math.round(84*taken.size/recipe.length)+'%');
   done.disabled=taken.size!==recipe.length;
   if(!done.disabled)status.textContent='Tutto pronto! Vinci il Match-3 per servire '+who+'.'
  }
  const decoys=id>=10?soft18:id>=4?['Calice da bianco','Flûte','Boccale','Calice ampio','Calice da rosé','Bicchierino freddo','Birra','Prosecco']:['Gin','Menta','Rum bianco','Acqua tonica','Arancia','Zucchero','Limone','Soda'];
  const options=mix18(recipe.concat(mix18(decoys.filter(t=>!recipe.includes(t))).slice(0,recipe.length>4?3:6-recipe.length)));
  for(const item of options){
   const a=button(item,()=>{
    if(taken.has(item)||taken.size===recipe.length)return;
    if(!recipe.includes(item)){
     status.textContent='Qui non serve. Prova con '+recipe.find(t=>!taken.has(t))+'.';
     a.classList.add('wrong18');a.disabled=true;return
    }
    taken.add(item);a.classList.add('ok18');a.disabled=true;
    status.textContent='Hai aggiunto '+item.toLowerCase()+'.';update()
   });
   picks.append(a)
  }
  update();box.append(hero,status,picks,hint,guide,done);b.append(box)
 }
 function ranks18(row,i){
  const id=row[6][i],who=nameList(row[2])[i];
  const b=sheet('Match-3 · Ordine '+(i+1)+' di '+row[6].length,'Servi '+who);
  const panel=el('div','ranks10 drinks18');
  panel.append(el('strong','',menu18[id]+' · Solo monete'),el('p','','Scegli il premio. Se perdi, il drink resta pronto e puoi riprovare gratis.'));
  // Some mission IDs were retired. Use only complete sets of five boards.
  const sets=[];
  for(let base=0;base+4<decks10.length;base+=5){
   if([0,1,2,3,4].every(n=>decks10[base+n]))sets.push(base/5)
  }
  const key=sets[(id*7+i*11+row[0]*5+(state.partySpend||0))%sets.length];
  const again=()=>{return18(row);ranks18(row,i)};
  rankButtons18(panel,key,0,true,true,(d,prize,build)=>{
   const gain=prize*10;
   startMatch({custom:true,party18:true,header:difficulty10[d]+' · '+gain+' monete',build,leave:again,finish(){
    if(!state.parties.includes(row)||row[7][i]!==0)return;
    row[7][i]=prize;state.coins16=coins16()+gain;save();
    return18(row);
    const win=sheet('Ordine '+(i+1)+' di '+row[6].length+' · '+menu18[id],who+' ha il suo drink');
    const last=!pending18(row);
    const line=partyLines13[who]||lines[guests.indexOf(who)]||'«Grazie, Cry! È proprio quello che volevo.»';
    win.append(el('div','gain16','+'+gain+' monete · Saldo '+coins16()),el('blockquote','',line),
     el('p','',last?parties[row[0]][3]:'Prossimo ordine per '+nameList(row[2])[i+1]+'.'),
     el('strong','total18','Guadagno della serata · '+winnings18(row)+' monete'),
     button(last?'Fine serata':'Prossimo ordine',()=>{if(last)win.close();else order18(row)},'go'))
   }})
  });
  panel.append(button('Riprendi più tardi',()=>b.close(),'later10'));
  b.append(panel)
 }
 function open(zone=0,festive=false){interior.floor(festive?2:0);if(festive)plan()}
 function earn(){journal()}
  function plan(){
   const b=sheet(balance()+' ★ disponibili','Feste e serate');
   let kind=0,mask=[0],night=0,where=4,menu=0,drinks=0;
   const body=el('div','plan9');b.append(body);
   const choices9=(label,data,active,change)=>{
    const g=el('div','pick9');data.forEach(([id,name])=>{
     const a=button(name,()=>{change(id);refresh()},active(id)?'on9':'');
     a.setAttribute('aria-pressed',String(!!active(id)));g.append(a)
    });body.append(el('strong','',label),g)
   };
   function refresh(){
    body.replaceChildren();
    choices9('Che cosa organizzi?',parties.map(([n,p],i)=>[i,n+' · '+p+' ★']),i=>kind===i,i=>kind=i);
    choices9('Dove?',[0,2,4].map(i=>[i,zones9[i]]),i=>i===where,i=>where=i);
    choices9('Chi viene con Cry? · '+mask.length+'/8',cast().map((n,i)=>[i,n]).filter(([i])=>i<8||i>=75||Crew.seen(i-6)).sort(([i],[j])=>Number(j===0||j>=75)-Number(i===0||i>=75)),i=>mask.includes(i),i=>{if(mask.includes(i))mask=mask.filter(v=>v!==i);else if(mask.length<8)mask.push(i)});
    choices9('Quando?',[[0,'Tramonto'],[1,'Sera']],i=>i===night,i=>night=i);
    choices9('In tavola',[0,1,2].map(i=>[i,food17(kind,i)]),i=>i===menu,i=>menu=i);
    drinksPicker17(body,mask,()=>drinks,v=>drinks=v);
    const price=parties[kind][1],rich=balance()>=price;
    const go=button(!mask.length?'Scegli almeno un ospite':rich?'Riepilogo · '+price+' ★':'Guadagna ★',()=>{
     if(!rich)return earn();
     if(!mask.length)return;
     const row=[kind,where,mask.slice(),night,menu,drinks,orders18(mask,drinks),[]];
     dialog(parties[kind][0],zones9[where]+' · '+(night?'Sera':'Tramonto')+' con '+nameList(mask).join(', ')+'. Spendi '+price+' ★ una sola volta. Te ne restano '+(balance()-price)+'. Prepara un drink per ogni invitato e vinci da 10 a 50 monete per ogni Match-3.', 'Inizia · '+price+' ★',()=>{
      if(balance()<price)return;
      state.partySpend=(state.partySpend||0)+price;state.parties=[row,...(state.parties||[])].slice(0,20);save();playParty(row)
     },'Cambia',()=>{});
     $('popup').querySelector('.go').before(tray17(row))
    },'go');
    go.disabled=!mask.length;
    body.append(el('small','',rich?'Cibo e bevande inclusi per tutti gli invitati.':'Ti mancano '+(price-balance())+' ★.'),go)
   }
   if(state.parties?.length){
    const header=b.querySelector('.bookTitle'),row=state.parties.find(pending18);
    header.after(button('Le mie serate · '+state.parties.length,memories,'history9'));
    if(row)header.after(button('Riprendi '+parties[row[0]][0]+' · '+served18(row)+'/'+row[6].length+' serviti',()=>{return18(row);order18(row)},'work9 resume18'))
   }
   refresh()
  }
  function memories(){
   const b=sheet('Ultime 20 · Rivedile gratis','Ricordi di Cry');
   for(const row of state.parties||[]){
    const [k,z,mask,night]=row,a=button('',()=>{
     if(pending18(row)){return18(row);order18(row)}else playParty(row)
    },'memory9');
    a.append(el('b','',parties[k][0]+' · '+zones9[z]),el('small','',(night?'Sera':'Tramonto')+' con '+nameList(mask).join(', ')));
    if(row.length>5)a.append(el('span','saved17',service17(row)));
    if(row.length===8)a.append(el('span','saved17',pending18(row)?'Riprendi · '+served18(row)+' su '+mask.length+' serviti':'Completata · '+winnings18(row)+' monete'));
    b.append(a)
   }
  }

 function playParty(row){
  const [k,z,mask,night,food]=row,names=nameList(mask);
  $('book').close();interior.floor(z===4?2:0);
  let moment=0;
  function showParty(){
   const b=sheet(zones9[z]+' · '+(night?'Sera':'Tramonto'),parties[k][0]);
   b.append(el('p','','Cry con '+names.join(', ')));
   if(!moment&&row.length>5){
    if(pending18(row)){
     b.append(tray17(row),el('p','instructions18','Prepara un drink per ogni ospite. Per servirlo vinci un Match-3 da 10 a 50 monete. Puoi riprendere la serata da Feste.'),button('Prendi il primo ordine',()=>order18(row),'go'));return
    }
    b.append(tray17(row),button('A tavola',()=>{moment++;showParty()},'go'));return
   }
   const last=moment===names.length+1;
   let story=last?parties[k][3]:moment?names[moment-1]+' · '+(partyLines13[names[moment-1]]||lines[guests.indexOf(names[moment-1])]||'«Cry, grazie per avermi invitato!»'):food17(k,food,true);
   if(row.length===8){
    const text=last?'Totale della serata · '+winnings18(row)+' monete':menu18[row[6][moment-1]]+' · '+10*row[7][moment-1]+' monete';
    b.append(el('strong','total18',text))
   }
   b.append(el('blockquote','',story),button(last?'Fine serata':moment?'Avanti':'A tavola',()=>{if(last)b.close();else{moment++;showParty()}},'go'))
  }
  showParty()
 }
 return {open,cost,link,plan}
})();
