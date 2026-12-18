'use strict';
const shapes=['4-3-3','4-4-2','3-5-2','4-5-1'];
const styles=['Equilibrata','Possesso','Pressing alto','Contropiede'];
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
 let league=leagues[0],state=null,calendar=[];
 const store=x=>{try{localStorage.setItem(saveKey,JSON.stringify(x));return true;}catch{return false;}};
 const recover=()=>{try{const x=JSON.parse(localStorage.getItem(saveKey));const l=leagues.find(y=>y.id===x?.league);if(l?.clubs.includes(x?.club)&&typeof x.manager==='string'&&x.manager.trim()&&shapes.includes(x.shape)&&styles.includes(x.tactic)&&x.mode==='empty')return [x,l];}catch{}return null;};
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
    b.onclick=()=>{league=l;for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn===b));renderOptions();};
    row.append(b);
   }
   section.append(head,row);return section;
  });
  el('leagues').replaceChildren(...groups);
 }
 function renderOptions(){
  el('club').replaceChildren(new Option('Seleziona un club',''),...league.clubs.map(c=>new Option(c,c)));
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
  el('career-manager').textContent='Manager: '+state.manager+' · Rosa vuota';
  el('shape').replaceChildren(...shapes.map(x=>new Option(x,x)));
  el('tactic').replaceChildren(...styles.map(x=>new Option(x,x)));
  el('shape').value=state.shape;el('tactic').value=state.tactic;
  el('round').replaceChildren(...calendar.map((_,i)=>new Option('Giornata '+(i+1),i)));
  el('setup').hidden=true;el('career').hidden=false;tabs('club-panel');paint();renderFixtures();renderTable();
 }
 el('create').onsubmit=e=>{
  e.preventDefault();const manager=el('manager').value.trim(),club=el('club').value;
  if(!manager||!league.clubs.includes(club))return;
  const x={manager,league:league.id,club,mode:'empty',shape:shapes[0],tactic:styles[0]};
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
if(typeof module!=='undefined')module.exports={makeCalendar,boot};
if(typeof document!=='undefined')boot(globalThis.IMC_LEAGUES);
