'use strict';
(()=>{
 const archive='?v=rose261218b';
 // Cached pages using leagues.js lack the country map and the paging button.
 function loadCountries(){
  if(globalThis.IMC_COUNTRIES)return Promise.resolve();
  return new Promise(resolve=>{
   const script=document.createElement('script');
   const timer=setTimeout(resolve,3500);
   script.onload=script.onerror=()=>{clearTimeout(timer);resolve();};
   script.src='../paesi.js?v=2';
   document.head.append(script);
  });
 }
 const el=id=>document.getElementById(id);
 function node(tag,text,cls){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
 }
 function link(name,id,cls){
  const a=node('a',name,cls);
  a.href=archive+'&club='+id;
  return a;
 }
 const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const fmt=n=>n==null?'—':n.toLocaleString('it-IT',{minimumFractionDigits:1,maximumFractionDigits:1});
 const nation=code=>globalThis.IMC_COUNTRIES?.[code]||code||'';
 function picture(url,name,cls){
  const box=node('span',name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase(),cls);
  if((cls==='crest'&&/^\/imcmanager\/assets\/logos\/clubs\/[1-9]\d*\.(?:png|jpg)$/.test(url))||/^https:\/\/cdn\.soccerwiki\.org\/images\//.test(url)){
   const img=node('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
   img.onload=()=>{box.classList.add('loaded');};
   img.onerror=()=>img.remove();img.src=url;box.append(img);
  }
  box.setAttribute('aria-hidden','true');
  return box;
 }
 function stats(where,values){
  el(where).replaceChildren(...values.map(([value,label])=>{
   const box=node('div');box.append(node('strong',value),node('span',label));return box;
  }));
 }
 function card(c){
  const a=link(null,c.id,'team');
  const box=node('div',null,'club-info');
  box.append(node('strong',c.name),node('span',c.total?c.total+(c.total===1?' giocatore':' giocatori')+(c.updated?'':' · Parziale'):'Senza giocatori',c.total?'ready':''));
  a.append(picture(c.logo,c.name,'crest'),box);
  if(c.total){
   const avg=node('div',null,'avg');avg.append(node('strong',fmt(c.average)),node('span','Media'));a.append(avg);
  }
  a.append(node('span','›','arrow'));return a;
 }
 function directory(clubs,leagues,divisions={}){
  if(!el('more')){
   const button=node('button','Mostra altre squadre');
   button.id='more';button.type='button';button.hidden=true;
   el('groups').after(button);
  }
  const availability=el('availability');
  if(!availability.querySelector('option[value="partial"]')){
   availability.replaceChildren(new Option('Tutti i club',''),new Option('Con giocatori','ready'),
    new Option('Rose parziali','partial'),new Option('Rose sincronizzate','synced'),new Option('Senza giocatori','waiting'));
  }
  const remap=new Map();
  if(divisions['FRA-2627-4C'])delete leagues[360];
  for(const d of Object.values(divisions)){
   delete leagues[d.leagueId];
   leagues[d.code]=d;
   if(d.level<4)remap.set(String(d.leagueId),d.code);
  }
  for(const c of clubs)if(c.seasonCovered)c.leagueId=c.seasonDivision;
  const count=clubs.filter(c=>c.total).length;
  const total=clubs.reduce((sum,c)=>sum+c.total,0);
  const number=n=>n.toLocaleString('it-IT');
  stats('totals',[[number(clubs.length),'Club'],[number(count),'Con giocatori'],[number(total),'In rosa']]);
  const order=new Intl.Collator('it',{numeric:true,sensitivity:'base'});
  const label=id=>leagues[id]?[nation(leagues[id].country),leagues[id].name].filter(Boolean).join(' · '):'Senza campionato';
  const ids=Object.keys(leagues).sort((a,b)=>order.compare(label(a),label(b))||a-b);
  for(const id of ids)el('division').add(new Option(label(id),id));
  el('division').add(new Option('Senza campionato','nessuno'));
  const controls=['search','division','availability'];
  const params=new URLSearchParams(location.search);
  const previous={ita:51,ita2:52,ger:39,ger2:40,fra:36,fra2:37,esp:89,esp2:90,eng:28,eng2:29};
  if(Object.hasOwn(previous,params.get('division')))params.set('division',previous[params.get('division')]);
  if(remap.has(params.get('division')))params.set('division',remap.get(params.get('division')));
  for(const key of controls)el(key).value=params.get(key)||'';
  const sections=new Map();
  for(const c of clubs){
   const key=c.leagueId?String(c.leagueId):'nessuno';
   if(!sections.has(key))sections.set(key,{key,name:leagues[key]?.name||'Senza campionato',
    country:leagues[key]?.country,teams:[],synced:0,ready:0});
   const group=sections.get(key);
   if(c.total){group.ready++;if(c.updated)group.synced++;}
   c.terms=fold([c.name,c.official,c.id,nation(c.country)].join(' '));
   group.teams.push(c);
  }
  const groups=[...sections.values()].sort((a,b)=>Number(!a.country)-Number(!b.country)||
   b.synced-a.synced||Number(!a.ready)-Number(!b.ready)||order.compare(label(a.key),label(b.key)));
  for(const g of groups)g.teams.sort((a,b)=>Number(!a.total)-Number(!b.total)||order.compare(a.name,b.name)||a.id-b.id);
  const batch=60;
  let visible=[],shown=0;
  function more(){
   const first=shown;
   const dest=el('groups');
   for(const {group,teams,offset} of visible){
    const from=Math.max(0,first-offset),to=Math.min(teams.length,first+batch-offset);
    if(to<=from)continue;
    if(!from){
     const section=node('section',null,'league-group');
     const head=node('h2',group.name);
     head.append(node('small',[nation(group.country),number(teams.length)+' club'].filter(Boolean).join(' · ')));
     group.grid=node('div',null,'teams');
     section.append(head,group.grid);dest.append(section);
    }
    const cards=teams.slice(from,to).map(card);
    group.grid.append(...cards);
    if(first&&first===shown)cards[0].focus({preventScroll:true});
    shown+=cards.length;
   }
   const last=visible.at(-1);
   el('more').hidden=!last||shown>=last.offset+last.teams.length;
  }
  function draw(){
   const q=fold(el('search').value),division=el('division').value,availability=el('availability').value;
   const filters=new URLSearchParams();
   for(const key of controls)if(el(key).value)filters.set(key,el(key).value);
   const url=location.pathname+archive+(filters.toString()?'&'+filters:'');
   if(url!==location.pathname+location.search)history.replaceState(null,'',url);
   el('clear').hidden=!filters.toString();
   let count=0;
   visible=[];shown=0;
   for(const group of groups){
    if(division&&division!==group.key)continue;
    const teams=group.teams.filter(c=>(!q||c.terms.includes(q))&&(!availability||
     (availability==='waiting'?!c.total:c.total&&(availability==='ready'||(availability==='synced')===!!c.updated))));
    if(teams.length){visible.push({group,teams,offset:count});count+=teams.length;}
   }
   el('groups').replaceChildren();
   el('results').textContent=count?number(count)+(count===1?' squadra':' squadre'):'Nessuna squadra per questi filtri.';
   more();
  }
  for(const key of controls)el(key).oninput=draw;
  el('more').onclick=more;
  el('clear').onclick=()=>{if(remap.has(params.get('division')))params.set('division',remap.get(params.get('division')));
  for(const key of controls)el(key).value='';draw();};
  el('directory').hidden=false;draw();
 }
 function role(p){
  const pos=p.position||'';
  if(pos.startsWith('GK'))return 'Portieri';
  if(/^(D(?!M)|WB)/.test(pos))return 'Difensori';
  if(/^(F|ST|CF|FW)/.test(pos))return 'Attaccanti';
  return 'Centrocampisti';
 }
 function rows(where,players,away=false){
  if(!players.length){el(where).replaceChildren(node('p','Nessun giocatore per questi filtri.','note'));return;}
  const t=node('table');t.className='players';
  const header=t.createTHead().insertRow();
  for(const label of ['N°','Giocatore','Ruolo','Rating']){
   const th=node('th',label);th.scope='col';header.append(th);
  }
  const body=t.createTBody();
  for(const p of players){
   const row=body.insertRow(),th=node('th'),person=node('div',null,'person'),info=node('div');
   const profile=node('a',p.name);
   profile.href='../player/?v=player3&id='+p.id;
   const name=node('strong');name.append(profile);
   th.scope='row';info.append(name,node('small',p.nation));
   if(p.otherClub){
    const loan=node('small',away?'In prestito a ':'In prestito da ','loan');
    loan.append(p.otherId?link(p.otherClub,p.otherId):p.otherClub);info.append(loan);
   }
   person.append(picture(p.image,p.name,'portrait'),info);th.append(person);
   const rating=node('td');rating.append(node('strong',p.rating??'—','rating'));
   row.append(node('td',p.number??'–'),th,node('td',p.position||'—'),rating);
  }
  el(where).replaceChildren(t);
 }
 function profile({club:c,players,out}){
  document.title=c.name+' · Rose club · IMC Manager';
  el('competition').textContent=[nation(c.country),c.league||'Senza campionato'].filter(Boolean).join(' · ');
  el('club-name').textContent=c.name;
  const details=node('a','Scheda club →','back');
  details.href='../club/?v=italia2627&id='+c.id;
  el('venue').after(details);
  el('badge').append(picture(c.logo,c.name,'crest'));
  el('venue').textContent=[c.stadium,c.capacity?c.capacity.toLocaleString('it-IT')+' posti':null].filter(Boolean).join(' · ');
  el('date').textContent=!c.total?'Nessun giocatore assegnato al momento.':c.updated?'Ultima sincronizzazione della rosa il '+c.updated.split('-').reverse().join('/'):'Rosa parziale. Sono visibili i giocatori importati finora.';
  el('player-filters').hidden=!c.total;
  if(c.total){
   stats('figures',[[c.total,'In rosa'],[fmt(c.average),'Media rating'],[c.loans,'In prestito da altri club']]);
   const sort={rating:(a,b)=>(b.rating||0)-(a.rating||0),number:(a,b)=>(a.number??1000)-(b.number??1000),name:(a,b)=>a.name.localeCompare(b.name,'it')};
   function draw(){
    const q=fold(el('player').value),dept=el('role').value;
    rows('list',players.filter(p=>fold(p.name).includes(q)&&(!dept||role(p)===dept)).sort(sort[el('sort').value]));
   }
   for(const k of ['player','role','sort'])el(k).oninput=draw;
   draw();
  }
  if(out.length){el('away').hidden=false;rows('loans',out,true);}
  el('profile').hidden=false;
 }
 async function start(){
  const countryMap=loadCountries();
  const back=el('profile').querySelector('.back');
  if(back)back.href=archive;
  const club=new URLSearchParams(location.search).get('club');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),30000);
  let data;
  try{
   const res=await fetch('./data.php'+archive+(club!==null?'&club='+encodeURIComponent(club):''),{signal:controller.signal,cache:'no-cache'});
   if(res.status===404){el('status').replaceChildren('Club non presente. ',linkBack());return;}
   if(!res.ok)throw Error('HTTP '+res.status);
   data=await res.json();
  }finally{clearTimeout(timer);}
  await countryMap;
  if(!data.ok)throw Error();
  if(club===null)directory(data.clubs,data.leagues,data.divisions);else profile(data);
  el('status').hidden=true;
 }
 function linkBack(){const a=node('a','Tutte le squadre');a.href=archive;return a;}
 start().catch(error=>{
  console.error('Caricamento rose',error);
  const retry=node('button','Riprova');retry.onclick=()=>location.reload();
  el('status').replaceChildren('Dati temporaneamente non disponibili. ',retry,' ',linkBack());
 });
})();
