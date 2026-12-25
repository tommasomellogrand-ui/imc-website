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
 function open(zone=0,festive=false){interior.floor(festive?2:0);if(festive)plan()}
 function earn(){journal()}
  function plan(){
   const b=sheet(balance()+' ★ disponibili','Feste e serate');
   let kind=0,mask=[0],night=0,where=4,menu=0;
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
    choices9('In tavola',[[0,parties[kind][2]],[1,'Dolci della Casa del Dolce'],[2,'Pizza di Chez Louis']],i=>i===menu,i=>menu=i);
    const price=parties[kind][1],rich=balance()>=price;
    const go=button(!mask.length?'Scegli almeno un ospite':rich?'Riepilogo · '+price+' ★':'Guadagna ★',()=>{
     if(!rich)return earn();
     if(!mask.length)return;
     const row=[kind,where,mask,night,menu];
     dialog(parties[kind][0],zones9[where]+' · '+(night?'Sera':'Tramonto')+' con '+nameList(mask).join(', ')+'. Spendi '+price+' ★ una sola volta. Te ne restano '+(balance()-price)+'. La serata resta nei ricordi.', 'Inizia · '+price+' ★',()=>{
      if(balance()<price)return;
      state.partySpend=(state.partySpend||0)+price;state.parties=[row,...(state.parties||[])].slice(0,20);save();playParty(row)
     },'Cambia',()=>{})
    },'go');
    go.disabled=!mask.length;
    body.append(el('small','',rich?'Il costo comprende tutti gli invitati.':'Ti mancano '+(price-balance())+' ★.'),go)
   }
   if(state.parties?.length)b.querySelector('.bookTitle').after(button('Rivedi le serate · '+state.parties.length,memories,'history9'));
   refresh()
  }
  function memories(){
   const b=sheet('Ultime 20 · Rivedile gratis','Ricordi di Cry');
   for(const row of state.parties||[]){
    const [k,z,mask,night]=row,a=button('',()=>playParty(row),'memory9');
    a.append(el('b','',parties[k][0]+' · '+zones9[z]),el('small','',(night?'Sera':'Tramonto')+' con '+nameList(mask).join(', ')));b.append(a)
   }
  }

 function playParty(row){
  const [k,z,mask,night,food]=row,names=nameList(mask);
  $('book').close();interior.floor(z===4?2:0);
  let moment=0;
  function showParty(){
   const b=sheet(zones9[z]+' · '+(night?'Sera':'Tramonto'),parties[k][0]);
   b.append(el('p','','Cry con '+names.join(', ')));
   const last=moment===names.length+1;
   let story=last?parties[k][3]:moment?names[moment-1]+' · '+(partyLines13[names[moment-1]]||lines[guests.indexOf(names[moment-1])]||'«Cry, grazie per avermi invitato!»'):[parties[k][2],'Dolci della Casa del Dolce','Pizza di Chez Louis'][food];
   b.append(el('blockquote','',story),button(last?'Fine serata':moment?'Avanti':'A tavola',()=>{if(last)b.close();else{moment++;showParty()}},'go'))
  }
  showParty()
 }
 return {open,cost,link,plan}
})();
