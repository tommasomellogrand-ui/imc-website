'use strict';
const shapes=['4-3-3','4-4-2','3-5-2','4-5-1'];
const styles=['Equilibrata','Possesso','Pressing alto','Contropiede'];
const juventusId=110;
const isJuventus=(league,club)=>league==='ita'&&club==='Juventus';
function normalizeRoster(data){
 if(data?.ok!==true||data.club_id!==juventusId||!Array.isArray(data.players)||data.players.length<1||data.players.length>250||
    typeof data.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(data.date))throw Error('Rosa non disponibile');
 const ids=new Set();
 const players=data.players.map(p=>{
  const id=p?.id, name=typeof p?.name==='string'?p.name.trim():'';
  if(!Number.isSafeInteger(id)||id<1||!name||ids.has(id))throw Error('Giocatore non valido');
  ids.add(id);
  const rating=Number.isInteger(p.rating)&&p.rating>=1&&p.rating<=100?p.rating:null;
  return {id,name,position:typeof p.position==='string'?p.position.trim():'',rating};
 });
 return {date:data.date,players};
}
const saveKey='imc-manager.career.2026-27.v1';
function makeCalendar(clubs){
 if(clubs.length<2||clubs.length%2||new Set(clubs).size!==clubs.length)throw Error('Club non validi');
 const cycle=clubs.slice(),first=[];
 for(let round=0;round<clubs.length-1;round++){
  const matches=[];
  for(let i=0;i<cycle.length/2;i++){
   const h=cycle[i],a=cycle[cycle.length-1-i];
   matches.push((i===0?round%2:i%2)?[a,h]:[h,a]);
  }
  first.push(matches);cycle.splice(1,0,cycle.pop());
 }
 return first.concat(first.map(list=>list.map(([home,away])=>[away,home])));
}
function boot(leagues){
 const el=id=>document.getElementById(id);
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 let league=leagues[0],state=null,calendar=[],busy=false;
 const store=x=>{try{localStorage.setItem(saveKey,JSON.stringify(x));return true;}catch{return false;}};
 const recover=()=>{try{
  const x=JSON.parse(localStorage.getItem(saveKey));
  const l=leagues.find(y=>y.id===x?.league);
  if(!l?.clubs.includes(x?.club)||typeof x.manager!=='string'||!x.manager.trim()||!shapes.includes(x.shape)||!styles.includes(x.tactic))return null;
  if(x.mode==='empty')return [x,l];
  if(x.mode==='active'&&isJuventus(x.league,x.club)){
   const snapshot=normalizeRoster({ok:true,club_id:juventusId,date:x.rosterDate,players:x.roster});
   return [{...x,roster:snapshot.players},l];
  }
 }catch{}return null;};
 function renderMode(){
  const allowed=isJuventus(league.id,el('club').value);
  el('active-mode').disabled=!allowed;
  if(!allowed&&el('mode').value==='active')el('mode').value='empty';
 }
 function renderLeagues(){
  const countries=[...new Set(leagues.map(l=>l.nation))];
  const buttons=[];
  const groups=countries.map(nation=>{
   const section=node('section',null,'nation'),head=node('h3',nation),row=node('div',null,'nation-divisions');
   for(const l of leagues.filter(x=>x.nation===nation).sort((a,b)=>a.division-b.division)){
    const b=node('button',null,'league'),n=node('span');
    b.type='button';b.setAttribute('aria-pressed',String(l.id===league.id));
    n.append(node('span',l.name),node('small','Serie '+l.division+' · '+l.clubs.length+' club'));
    b.append(n);buttons.push(b);
    b.onclick=()=>{if(busy)return;league=l;for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn===b));renderOptions();};
    row.append(b);
   }
   section.append(head,row);return section;
  });
  el('leagues').replaceChildren(...groups);
 }
 function renderOptions(){
  el('club').replaceChildren(new Option('Seleziona un club',''),...league.clubs.map(c=>new Option(c,c)));renderMode();
 }
 function tabs(id){
  for(const b of document.querySelectorAll('button[data-panel]')){
   const active=b.dataset.panel===id;b.setAttribute('aria-pressed',String(active));el(b.dataset.panel).hidden=!active;
  }
 }
 function paint(){
  const formation=el('shape').value.split('-').map(Number).reverse().concat(1),labels=['ATT','CEN','DIF','PT'];
  el('pitch').replaceChildren(...formation.map((number,i)=>{const row=node('div',null,'pitch-row');for(let j=0;j<number;j++)row.append(node('span',labels[i],'spot'));return row;}));
 }
 function renderFixtures(){
  const round=calendar[Number(el('round').value)]||[];
  el('fixtures').replaceChildren(...round.filter(m=>el('all').checked||m.includes(state.club)).map(([h,a])=>{
   const row=node('li');row.append(node('span',h,h===state.club?'selected-club':null),node('span','–'),node('span',a,a===state.club?'selected-club':null));return row;
  }));
 }
 function renderTable(){
  el('standings').replaceChildren(...league.clubs.slice().sort((a,b)=>a.localeCompare(b,'it')).map(c=>{
   const row=node('tr'),name=node('th',c,c===state.club?'selected-club':null);
   name.scope='row';row.append(name,node('td','0'),node('td','0'));return row;
  }));
 }
 function showCareer(){
  calendar=makeCalendar(league.clubs);
  el('career-league').textContent=league.name+' · 2026/27';
  el('career-club').textContent=state.club;
  el('career-manager').textContent='Manager: '+state.manager+' · '+(state.mode==='active'?'Rosa attiva':'Rosa vuota');renderRoster();
  el('shape').replaceChildren(...shapes.map(x=>new Option(x,x)));
  el('tactic').replaceChildren(...styles.map(x=>new Option(x,x)));
  el('shape').value=state.shape;el('tactic').value=state.tactic;
  el('round').replaceChildren(...calendar.map((_,i)=>new Option('Giornata '+(i+1),i)));
  el('setup').hidden=true;el('career').hidden=false;tabs('club-panel');paint();renderFixtures();renderTable();
 }
 function renderRoster(){
  const active=state.mode==='active';
  el('roster-wrap').hidden=!active;
  if(!active){el('roster-status').textContent='La carriera è partita a rosa vuota.';return;}
  const list=state.roster.slice().sort((a,b)=>(b.rating??0)-(a.rating??0)||a.name.localeCompare(b.name,'it'));
  const missing=list.filter(p=>p.rating===null).length;
  el('roster-status').textContent=list.length+' giocatori nella rosa Juventus · fotografia '+state.rosterDate.split('-').reverse().join('/')+(missing?' · '+missing+' senza rating':'');
  el('roster-players').replaceChildren(...list.map(p=>{const row=node('tr'),name=node('th'),player=node('a',p.name);player.href='/imcmanager/player/?id='+p.id;name.append(player);name.scope='row';row.append(name,node('td',p.position||'—'),node('td',p.rating??'—'));return row;}));
 }
 el('club').onchange=renderMode;
 el('create').onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const manager=el('manager').value.trim(),club=el('club').value,leagueId=league.id;
  const mode=el('mode').value==='active'?'active':'empty';
  if(!manager||!league.clubs.includes(club)||(mode==='active'&&!isJuventus(leagueId,club)))return;
  const x={manager,league:leagueId,club,mode,shape:shapes[0],tactic:styles[0]};
  if(mode==='active'){
   busy=true;el('start').disabled=true;el('club').disabled=true;el('mode').disabled=true;
   el('create-status').textContent='Carico la rosa Juventus da IMC Manager…';
   try{
    const reply=await fetch('/imcmanager/juventus-roster.php',{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
    if(!reply.ok)throw Error('Rosa non disponibile');
    const snapshot=normalizeRoster(await reply.json());
    x.roster=snapshot.players;x.rosterDate=snapshot.date;
   }catch{el('create-status').textContent='La rosa Juventus non è disponibile. Riprova o scegli una rosa vuota.';return;}
   finally{busy=false;el('start').disabled=false;el('club').disabled=false;el('mode').disabled=false;}
  }
  if(!store(x)){el('create-status').textContent='Il browser non permette il salvataggio locale.';return;}
  state=x;showCareer();
 };
 for(const b of document.querySelectorAll('button[data-panel]'))b.onclick=()=>tabs(b.dataset.panel);
 el('shape').onchange=paint;el('round').onchange=renderFixtures;el('all').onchange=renderFixtures;
 el('tactics').onsubmit=e=>{
  e.preventDefault();const x={...state,shape:el('shape').value,tactic:el('tactic').value};
  if(!shapes.includes(x.shape)||!styles.includes(x.tactic))return;
  if(!store(x)){el('tactic-status').textContent='Salvataggio non riuscito.';return;}
  state=x;el('tactic-status').textContent='Impostazioni salvate.';
 };
 el('reset').onclick=()=>{
  if(!confirm('Eliminare la carriera salvata su questo browser?'))return;
  try{localStorage.removeItem(saveKey);location.reload();}catch{el('reset-status').textContent='Impossibile cancellare il salvataggio.';}
 };
 const existing=recover();
 if(existing){[state,league]=existing;showCareer();}else{renderLeagues();renderOptions();}
}
if(typeof module!=='undefined')module.exports={makeCalendar,normalizeRoster,boot};
if(typeof document!=='undefined')boot(globalThis.IMC_LEAGUES);
