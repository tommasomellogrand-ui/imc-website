'use strict';
const Furnish=(()=>{
 const zones9=['Villa','Vialetti','Giardino','Discesa','Scogli'];
 const focus=[[500,500,1],[507,130,1.66],[550,461,1.68],[487,693,2.1],[518,871,1.74]];
 // Stable indexes are used in saved layouts. Interior y coordinates have an offset of 1001.
 const items=[
 ['Divano',4,24],['Tavolino',2,14],['Tappeto',2,24],['Poltrona',3,16],
 ['Lanterna',1,5],['Panchina',3,13],['Arco',5,17],['Lastricato',2,12],
 ['Limone',3,10],['Gerani',1,6],['Pergola',8,23],['Cipresso',2,8],
 ['Gradini',3,12],['Corrimano',2,14],['Segnapasso',1,4],['Corda',2,14],
 ['Pedana',6,20],['Scaletta',3,9],['Lettino',3,13],['Ombrellone',4,14]
 ];
 const parties=[['Aperitivo',2,'Succo d’arancia e focaccia','Alziamo i bicchieri. Al primo bagno dell’estate!'],['Cena tra amici',4,'Spaghetti e torta al limone','Un ultimo spaghetto, poi la torta la taglia Cry.'],['Cinema sotto le stelle',5,'Popcorn e limonata','Sullo schermo passa un vecchio filmato di famiglia. Ci riconosciamo dalle risate.'],['Festa d’estate',7,'Pizza, cocomero e gelati','Le luci restano accese fino a tardi. Facciamo una foto tutti insieme!']];
 const guests=['Domy','Gianni','Mario','Lia','Rosa','Nico','Vera','Teo'];
 const lines=['«Mamma, questa ce la ricordiamo.»','«Le luci si vedono fino al porto!»','«Stasera lascio le chiavi nella borsa.»','«Ho portato i piatti che abbiamo dipinto.»','«Che profumo di limoni!»','«Tutti a tavola!»','«La prossima volta porto i cuscini.»','«Domani ci vediamo al mare?»'];
 const cost=s=>(s.partySpend||0)+(s.decor||[]).reduce((a,r)=>a+items[r[0]][1],0);
 function link(){
  const strip=el('div','links9');strip.append(button('Arreda la villa',()=>open(0)),button('Feste e serate',()=>open(4,true)));return strip
 }
 const colors=['#188fa2','#e06044','#83a04b'];
 function icon(t,v){
  const c=colors[v],cream='#fff0c6',wood=['#bd7f46','#a35936','#d8b98a'][v],dark='#58392b',green=['#35723c','#4f8638','#678433'][v],stone=['#edd6ae','#efae7a','#bcb7a3'][v];
  const path=(d,f=wood,s=dark,w=2)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>';
  const line=(d,s=dark,w=4)=>path(d,'none',s,w);
  const dot=(x,y,r,f,ry=r)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+ry+'" fill="'+f+'"/>';
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const pot=path('M29 66H71L65 89Q50 96 35 89Z',wood)+dot(50,66,23,'#f8bc79',7)+dot(50,66,18,dark,5);
  const bulb=(x,y)=>dot(x,y,13,'#ffb43066')+dot(x,y,5,'#fff688');
  let art='';
  switch(t){
   case 0:case 3:
    art=line('M16 65V83M84 65V83',dark,7)+path('M9 55V31Q9 21 20 21H80Q91 21 91 31V55L96 78H4Z',c)+path('M9 44H91L96 65H4Z',cream)+path('M3 73V43Q12 36 17 45V73ZM83 73V43Q92 36 97 45V73Z',c)+path('M19 48L23 28 40 33 37 51Z',t===0?'#f7b64f':c)+path('M62 50L60 32 78 28 81 48Z',cream)+line('M20 69H80','#fff8',3);break;
   case 1:art=line('M22 53V79M78 53V79M50 56V87',wood,7)+dot(50,51,46,dark,20)+dot(50,46,46,wood,20)+dot(50,43,41,stone,16)+dot(50,42,16,cream,8)+dot(44,40,6,'#ffb215')+dot(57,38,7,c);break;
   case 2:art=path('M20 23H80L98 80H2Z',c)+line('M24 28H76L90 74H10Z',cream,3)+path('M50 34L75 50 50 68 25 50Z',cream,c)+dot(50,51,10,c,6);break;
   case 4:case 14:art=dot(50,48,38,'#ffb93430')+path('M33 87H67L55 74V45H45V74Z',wood)+path('M36 51L30 19H70L64 51Z','#ffe56a')+path('M25 21L50 4 75 21Z',c)+line('M50 22V50',dark,3)+bulb(49,35);break;
   case 5:art=line('M14 37V84M86 37V84M25 45V76M75 45V76',dark,6)+path('M7 25H93V47H7Z')+path('M15 49H85L98 66H2Z')+line('M9 36H91M12 57H88',cream,2);break;
   case 6:art=line('M14 90V42C14 0 86 0 86 42V90',wood,10)+repeat(13,i=>dot(50+37*Math.sin(i/4-1.5),46-36*Math.cos(i/4-1.5),10,green)+dot(54+37*Math.sin(i/4-1.5),42-36*Math.cos(i/4-1.5),5,i%2?cream:'#e4507f'));break;
   case 7:case 12:case 16:art=repeat(t===16?8:4,i=>{
    const y=22+i*(t===16?7:14),x=21-(y-22)*.33;
    return path('M'+x+' '+y+'H'+(100-x)+'l4 10v6H'+(x-4)+'v-6Z',t===16?wood:stone)+line('M'+(x-3)+' '+(y+11)+'H'+(103-x),'#60362388',3)
   });break;
   case 8:case 9:art=(t===9?pot:line('M50 89V33',wood,9))+repeat(13,i=>{
    let x=50+Math.cos(i*2.4)*Math.sqrt(i)*9,y=(t===9?49:38)+Math.sin(i*2.4)*Math.sqrt(i)*7;
    return dot(x,y,15,green)+dot(x-4,y-4,9,'#94bf43')+dot(x,y,6,t===9?['#de286b','#ff6959','#fff0bc'][v]:'#ffce20')
   });break;
   case 10:art=line('M12 37V93M88 37V93M24 24V69M76 24V69',wood,6)+path('M22 9H78L98 37H2Z',cream)+repeat(5,i=>path('M'+(22+i*11)+' 9h6L'+(13+i*19)+' 37h-10Z',c,'none')+bulb(12+i*19,42));break;
   case 11:art=line('M50 60V92',wood,10)+path('M50 2Q5 84 50 81Q94 84 50 2Z',green)+path('M49 10Q19 81 46 72Z','#96b64f','none');break;
   case 13:case 15:art=line('M10 60V94M50 37V71M90 14V48',wood,8)+line(t===13?'M8 60L92 13M8 73L92 26':'M10 60Q36 74 50 37Q75 51 90 14',t===13?stone:cream,5);break;
   case 17:art=line('M13 44Q14 2 38 22L38 89M58 44Q59 2 83 22L83 89',dark,10)+line('M13 44Q14 2 38 22L38 89M58 44Q59 2 83 22L83 89M38 40H83M38 56H83M38 72H83',stone,6);break;
   case 18:art=line('M9 69V85M82 61V72M53 51V67',wood,6)+path('M4 74L51 44 64 12 96 24 83 56 39 86Z',cream)+path('M14 73L59 48 72 16 87 22 75 53 31 79Z',c,'none');break;
   case 19:art=line('M50 23V89',wood,5)+dot(50,40,48,c,23)+path('M4 40Q13 17 50 9Q85 17 96 40Q50 65 4 40Z',c)+path('M12 44L50 9 33 50ZM50 9L62 51 86 44Z',cream,'none')+dot(50,10,5,wood);break;
  }
  return '<svg viewBox="0 0 100 100" aria-hidden="true">'+dot(52,85,42,'#321c153b',10)+art+'</svg>'
 }
 function render(host,arr,inside=false,selected=-1){
  host.replaceChildren();
  arr.forEach(([t,x,y,v,size,flip],i)=>{
   if((y>1000)!==inside)return;
   const obj=el('div','obj9'+(i===selected?' selected9':''));
   obj.dataset.i=i;obj.innerHTML=icon(t,v);obj.style.cssText='left:'+x/10+'%;top:'+(y%1001)/10+'%;width:'+items[t][2]*[.7,1,1.35][size]*(inside?1.45:1)+'%;z-index:'+(i===selected?3000:t===2?0:y+1)+';transform:translate(-50%,-72%) scaleX('+(flip?-1:1)+')';
   host.append(obj)
  })
 }
 let watch;
 const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
 const list=()=>state.decor||[];
 const nameList=mask=>guests.filter((_,i)=>mask&(1<<i));
 function open(zone=0,festive=false){
  estate();show('studio');watch?.disconnect();
  const photo=document.querySelector('#estate img').cloneNode(),renovations=$('changes').firstChild.cloneNode(true);
  const root=$('studio'),head=el('div','walkHead'),tabs=el('div','tabs9'),view=el('div','view9'),scene=el('div','scene9'),layer=el('div','layer9'),event=el('div','event9'),tray=el('div','tray9'),tools=el('div','tools9');
  const back=button('‹',estate,'round');back.setAttribute('aria-label','Vista della villa');
  const wallet=button('',earn,'minor'),heading=el('b');
  head.append(back,heading,wallet);
  view.append(scene,event,tools);root.replaceChildren(head,tabs,view,tray);
  let draft=null,index=-1,all=false,center,party=null,held=null;
  function earn(){
   dialog('Guadagna stelle','Risolvi la prova del luogo, poi scegli un Match-3 da 1 a 5 ★.','Esplora il Circeo',()=>{journal();directory(true)},'Gioca a Gemme',()=>startMatch(null))
  }
  function reset(){center=focus[zone].slice();all=false;draft=null;index=-1;held=null;draw()}
  function resize(){
   const w=view.clientWidth,h=view.clientHeight;
   if(!w||!h)return;
   if(!zone){scene.style.cssText='inset:0';return}
   const width=all?Math.min(w,h/1.5):Math.max(w,h/1.5)*center[2],height=width*1.5;
   const shift=(d,s,c)=>s<=d?(d-s)/2:clamp(d/2-c*s/1000,d-s,0);
   scene.style.cssText='width:'+width+'px;height:'+height+'px;left:'+shift(w,width,center[0])+'px;top:'+shift(h,height,center[1])+'px'
  }
  watch=new ResizeObserver(resize);watch.observe(view);
  function pieces(){
   const a=list().slice();
   if(draft)a[index]=draft;
   render(layer,a,!zone,index)
  }
  function draw(){
   heading.textContent=party?'Serata di Cry':draft?'Posiziona':'Arreda la villa';
   wallet.textContent=balance()+' ★  +';
   tabs.replaceChildren(...zones9.map((z,i)=>{
    const btn=button(z,()=>{zone=i;reset()},zone===i?'on9':'');btn.disabled=!!draft||!!party;return btn
   }));
   scene.className='scene9 '+(zone?'outside9':'lounge9');
   scene.replaceChildren();
   if(zone)scene.append(photo,renovations);
   else scene.innerHTML='<i class="window9"></i><i class="window9 other9"></i><i class="plinth9"></i>';
   scene.append(layer);event.replaceChildren();tools.replaceChildren();tray.replaceChildren();
   root.classList.toggle('evening9',!!party);root.classList.toggle('night9',!!party?.[3]);
   if(zone&&!party)tools.append(button(all?'Dettaglio':'Panorama',()=>{all=!all;draw()},'glass9'));
   if(!party&&!draft)tools.append(button('Arredi · '+list().length,()=>inventory9(),'glass9'));
   pieces();
   if(party)celebrate();
   else if(draft)editing();
   else catalog();
   resize()
  }
  function catalog(){
   const row=el('div','catalog9'),foot=el('div','foot9');
   for(let k=0;k<4;k++){
    const t=zone*4+k,[name,price]=items[t],a=button('',()=>preview(t));
    a.innerHTML=icon(t,0);a.append(el('span','',name),el('b','',price+' ★'));row.append(a)
   }
   foot.append(button('Tutti gli arredi',()=>inventory9(true),'minor'),button('Feste e serate',plan,'go'));
   tray.append(el('small','','Scegli un oggetto o toccane uno per spostarlo.'),row,foot)
  }
  function preview(t,i=list().length){
   if(i>=80)return notify('Puoi tenere 80 arredi. Toccane uno per recuperare le stelle.');
   index=i;draft=list()[i]?.slice()||[t,center[0],zone?center[1]:1701,0,1,0];
   if(list()[i]){
    if(draft[2]>1000)zone=0;
    else zone=draft[2]>800?4:draft[2]>550?3:draft[2]>320?2:1;
    center=[draft[1],draft[2]%1001,focus[zone][2]];all=false
   }else if(all){all=false}
   draw()
  }
  function inventory9(shop=false){
   const b=sheet(balance()+' ★',shop?'Scegli per '+zones9[zone]:'Arredi di Cry');
   const g=el('div','collection9');
   if(!shop&&!list().length)b.append(el('p','','Non hai ancora scelto un arredo.'),button('Sfoglia il catalogo',()=>inventory9(true),'minor'));
   (shop?items.map((_,t)=>[t,0,0,0]):list()).forEach(([t,x,y,v],i)=>{
    const a=button('',()=>{b.close();preview(t,shop?list().length:i)});
    a.innerHTML=icon(t,v);a.append(el('strong','',items[t][0]),el('small','',shop?items[t][1]+' ★':(y>1000?'Villa':'Esterno')+' · '+(i+1)));g.append(a)
   });b.append(g)
  }
  function editing(){
   const [name,price]=items[draft[0]],fresh=index===list().length,rich=balance()>=price;
   const controls=el('div','controls9'),foot=el('div','foot9');
   const option=(label,k,max)=>button(label,()=>{draft[k]=(draft[k]+1)%max;draw()});
   controls.append(option('Colore',3,3),option(['Piccolo','Medio','Grande'][draft[4]],4,3),option('Specchia',5,2));
   if(!fresh)controls.append(button('Togli',()=>dialog('Togli '+name.toLowerCase()+'?','Recuperi tutte le '+price+' ★.','Recupera '+price+' ★',()=>{state.decor.splice(index,1);save();reset()},'Annulla',()=>{}),'remove9'));
   foot.append(button('Annulla',reset,'minor'),button(fresh?(rich?'Metti · '+price+' ★':'Guadagna ★'):'Salva gratis',()=>{
    if(!draft)return;
    if(fresh&&balance()<price)return earn();
    state.decor=list().slice();state.decor[index]=draft.slice();save();draft=null;index=-1;draw()
   },'go'));
   tray.append(el('strong','',name+' · '+price+' ★'),el('small','',fresh&&!rich?'Ti mancano '+(price-balance())+' ★. Puoi provare la posizione.':'Tocca la scena o trascina per scegliere il punto.'),controls,foot)
  }
  function locate(e){
   const r=scene.getBoundingClientRect();
   draft[1]=clamp(Math.round(1000*(e.clientX-r.left)/r.width),25,975);
   draft[2]=clamp(Math.round(1000*(e.clientY-r.top)/r.height),zone?26:380,980)+(zone?0:1001);pieces()
  }
  view.onpointerdown=e=>{
   if(party||!e.isPrimary||e.target.closest('button'))return;
   if(!draft){
    const piece=e.target.closest('.obj9');
    if(piece){const i=+piece.dataset.i;draft=list()[i].slice();index=i;draw();held=[e.pointerId];view.setPointerCapture(e.pointerId);return}
    if(!zone||all)return;
    const r=scene.getBoundingClientRect();
    held=[e.pointerId,e.clientX,e.clientY,r,view.getBoundingClientRect()]
   }else{held=[e.pointerId];locate(e)}
   view.setPointerCapture(e.pointerId)
  };
  view.onpointermove=e=>{
   if(!held||held[0]!==e.pointerId)return;
   if(draft)return locate(e);
   const [,x,y,r,p]=held;
   center[0]=clamp(Math.round((p.left+p.width/2-r.left+x-e.clientX)/r.width*1000),25,975);
   center[1]=clamp(Math.round((p.top+p.height/2-r.top+y-e.clientY)/r.height*1000),25,975);resize()
  };
  view.onpointerup=view.onpointercancel=()=>{held=null};
  function plan(){
   const b=sheet(balance()+' ★ disponibili','Feste e serate');
   let kind=0,mask=1,night=0,where=zone===1||zone===3?4:zone,menu=0;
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
    choices9('Chi viene con Cry?',guests.map((n,i)=>[i,n]),i=>mask&(1<<i),i=>mask^=1<<i);
    choices9('Quando?',[[0,'Tramonto'],[1,'Sera']],i=>i===night,i=>night=i);
    choices9('In tavola',[[0,parties[kind][2]],[1,'Dolci della Casa del Dolce'],[2,'Pizza di Chez Louis']],i=>i===menu,i=>menu=i);
    const price=parties[kind][1],rich=balance()>=price;
    const go=button(!mask?'Scegli almeno un ospite':rich?'Riepilogo · '+price+' ★':'Guadagna ★',()=>{
     if(!rich)return earn();
     if(!mask)return;
     const row=[kind,where,mask,night,menu];
     dialog(parties[kind][0],zones9[where]+' · '+(night?'Sera':'Tramonto')+' con '+nameList(mask).join(', ')+'. Spendi '+price+' ★ una sola volta. Te ne restano '+(balance()-price)+'. La serata resta nei ricordi.', 'Inizia · '+price+' ★',()=>{
      if(balance()<price)return;
      state.partySpend=(state.partySpend||0)+price;state.parties=[row,...(state.parties||[])].slice(0,20);save();playParty(row)
     },'Cambia',()=>{})
    },'go');
    go.disabled=!mask;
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
  let moment=0;
  function playParty(row){$('book').close();party=row;zone=row[1];moment=0;reset()}
  function celebrate(){
   const [k,z,mask,night,food]=party,names=nameList(mask);
   const chain=el('div','chain9');for(let i=0;i<13;i++)chain.append(el('i'));
   const table=el('div','table9'),friends=el('div','guests9');
   for(const name of ['Cry',...names]){
    const i=guests.indexOf(name)+1;
    const token=el('b',names[moment-1]===name?'speaks9':'',name);
    token.style.setProperty('--hair',['#c69563','#6a3726','#654332','#4f3732','#9e4e2f','#392426','#eae1cf','#c59046','#482b1b'][i]);
    token.style.setProperty('--shirt',['#fffce5','#f99263','#3c88a0','#76a869','#f7a425','#cf4e6d','#f3e196','#12807c','#7582db'][i]);
    token.prepend(el('i',i<2?'glasses9':''));friends.append(token)
   }
   table.innerHTML=icon(1,k%3);event.className='event9 type9-'+k+(z===4?' beach9':'');event.append(chain,friends,table);
   if(k===2)event.append(el('div','cinema9','▶  Estati al Circeo'));
   const last=moment===names.length+1;
   let story=last?parties[k][3]:moment?names[moment-1]+' · '+lines[guests.indexOf(names[moment-1])]:[parties[k][2],'Dolci della Casa del Dolce','Pizza di Chez Louis'][food]+' per Cry e '+names.join(', ')+'.';
   const foot=el('div','foot9');
   foot.append(button('Torna alla villa',estate,'minor'),button(last?'Fine serata':moment?'Avanti':'A tavola',()=>{if(last){party=null;reset()}else{moment++;draw()}},'go'));
   tray.append(el('strong','',parties[k][0]+' · '+zones9[z]),el('div','story9',story),foot)
  }
  reset();if(festive)plan()
 }
 return {open,render,cost,link}
})();
