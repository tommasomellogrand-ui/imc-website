'use strict';
(()=>{
 const el=id=>document.getElementById(id);
 const params=new URLSearchParams(location.search);
 // The cached pre-status page used a paragraph with id=status and no message node.
 // A single replacement keeps search, pagination and the selected player intact.
 if(!el('message')||el('status')?.tagName!=='SELECT'){
  const url=new URL(location.href);
  if(params.get('v')!=='player3'){
   url.searchParams.set('v','player3');
   location.replace(url.href);
  }else{
   const notice=el('message')||document.querySelector('p[role="status"]');
   if(notice){
    url.searchParams.set('refresh',Date.now());
    const reload=document.createElement('a');
    reload.href=url.href;
    reload.textContent='Ricarica la pagina';
    notice.replaceChildren('Pagina da aggiornare. ',reload);
   }
  }
  return;
 }
 const fmt=n=>n.toLocaleString('it-IT');
 const nation=code=>globalThis.IMC_COUNTRIES[code]||code||'—';
 const names=new Intl.Collator('it',{sensitivity:'base'});
 const controls=['q','status','club','nazione','ruolo','ordine','prestito'];
 let page=1,request,timer;
 function node(tag,text,cls){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
 }
 function link(label,url,cls){
  const a=node('a',label,cls);
  a.href=url;
  return a;
 }
 function face(p){
  const box=node('span',p.name.split(/\s+/).slice(0,2).map(s=>s.charAt(0)).join('').toUpperCase(),'emblem');
  box.setAttribute('aria-hidden','true');
  if(/^https:\/\/cdn\.soccerwiki\.org\/images\/player\//.test(p.image)){
   const img=node('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
   img.onload=()=>box.classList.add('loaded');img.onerror=()=>img.remove();
   img.src=p.image;box.append(img);
  }
  return box;
 }
 function score(p){
  const box=node('div',null,'score');
  box.append(node('b',p.rating??'—'),node('span','Rating'));
  return box;
 }
 function row(p){
  const url=new URL(location.href);url.searchParams.set('id',p.id);
  const a=link(null,url.href,'club-row player-row');
  const who=node('div',null,'identity'),info=node('div');
  info.append(node('strong',p.name),node('small',[nation(p.nation),p.age==null?'':p.age+' anni'].filter(Boolean).join(' · ')));
  who.append(face(p),info);
  const club=node('span',p.retired?'Ritirato':p.clubName||'Svincolato','division');
  if(p.retired)club.classList.add('retired');
  if(p.owner)club.append(node('small','In prestito'));
  a.append(who,club,node('span',p.position||'—','venue'),score(p),node('span','›','arrow'));
  return a;
 }
 function profile(p){
  const back=new URL(location.href);back.searchParams.delete('id');
  if(p.retired&&!back.searchParams.has('status'))back.searchParams.set('status','RETIRED');
  el('back').href=back.href;
  document.title=p.name+' · Player · IMC Manager';
  const head=node('div',null,'headline'),name=node('div');
  name.append(node('p','Player · ID '+p.id,'eyebrow'),node('h1',p.name));
  head.append(face(p),name,score(p));
  const facts=node('dl',null,'panel facts');
  function fact(label,value){
   const group=node('div'),dd=node('dd');
   dd.append(value||'—');group.append(node('dt',label),dd);facts.append(group);
  }
  fact('Stato',p.retired?'Ritirato':p.club?'In attività':'Svincolato');
  fact('Nazionalità',nation(p.nation));
  fact('Nascita',p.birth?p.birth.split('-').reverse().join('/')+' · '+p.age+' anni':null);
  fact('Ruoli',p.position);
  const foot={R:'Destro',L:'Sinistro',B:'Entrambi',RIGHT:'Destro',LEFT:'Sinistro',BOTH:'Entrambi'};
  if(p.foot)fact('Piede',foot[String(p.foot).toUpperCase()]||p.foot);
  if(p.height)fact('Altezza',p.height+' cm');
  if(p.weight)fact('Peso',p.weight+' kg');
  if(p.number&&!p.retired)fact('Numero di maglia',String(p.number));
  if(p.retired){
   el('detail').replaceChildren(head,facts);
   el('profile').hidden=false;
   return;
  }
  const team=node('div',null,'panel squad'),box=node('div');
  box.append(node('p','Club attuale','eyebrow'));
  const club=node('h2');
  club.append(p.club&&p.clubName?link(p.clubName,'../club/?id='+p.club):'Svincolato');
  box.append(club);
  if(p.league)box.append(link(p.leagueName,'../competizioni/?tipo=league&q='+p.league));
  if(p.owner){
   const loan=node('span','In prestito da ');
   loan.append(p.ownerName?link(p.ownerName,'../club/?id='+p.owner):'club ID '+p.owner);box.append(loan);
  }
  team.append(box);
  if(p.roster)team.append(link('Vedi rosa →','../rose/?v=menu4&club='+p.club,'primary'));
  el('detail').replaceChildren(head,facts,team);
  el('profile').hidden=false;
 }
 function setup(data){
  el('totals').replaceChildren();
  for(const [value,title] of [[data.archiveTotal,'In archivio'],[data.counts.ACTIVE,'Con club'],[data.counts.FREE_AGENT,'Svincolati'],[data.counts.RETIRED,'Ritirati']]){
   const box=node('div');box.append(node('strong',fmt(value)),node('span',title));el('totals').append(box);
  }
  // Insert the options in one batch, including when a failed load is retried.
  function options(id,values){
   const select=el(id),fragment=document.createDocumentFragment();
   for(const [name,value] of values)fragment.append(new Option(name,value));
   select.replaceChildren(select.options[0],fragment);
  }
  options('club',data.clubs.sort((a,b)=>names.compare(a.name,b.name)).map(c=>[c.name,c.id]));
  options('nazione',data.nations.sort((a,b)=>names.compare(nation(a),nation(b))).map(code=>[nation(code),code]));
  for(const opt of el('status').options){
   if(data.counts[opt.value]!=null)opt.text=opt.text.replace(/\s+\([\d.]+\)$/,'')+' ('+fmt(data.counts[opt.value])+')';
  }
  for(const key of controls){
   const field=el(key);
   if(key==='prestito')field.checked=params.get(key)==='si';
   else field.value=params.get(key)||'';
   field[key==='q'?'oninput':'onchange']=()=>change(1,key==='q');
  }
  syncFilters();
  el('clear').onclick=()=>{
   for(const k of controls)el(k).value='';
   el('prestito').checked=false;el('q').focus();change(1);
  };
  el('prev').onclick=()=>change(page-1,false,true);
  el('next').onclick=()=>change(page+1,false,true);
 }
 function syncFilters(){
  const disabled=['RETIRED','FREE_AGENT'].includes(el('status').value);
  el('club').disabled=el('prestito').disabled=disabled;
  if(disabled){
   el('club').value='';el('prestito').checked=false;
   params.delete('club');params.delete('prestito');
  }
 }
 function change(target,delay=false,scroll=false){
  syncFilters();
  clearTimeout(timer);
  request?.abort();request=null;
  for(const key of controls){
   const v=key==='prestito'?(el(key).checked?'si':''):el(key).value.trim();
   if(v)params.set(key,v);else params.delete(key);
  }
  if(target>1)params.set('pagina',target);else params.delete('pagina');
  el('results').setAttribute('aria-busy','true');
  el('prev').disabled=el('next').disabled=true;
  timer=setTimeout(()=>load(false,scroll),delay?250:0);
 }
 function render(data,scroll){
  page=data.page;
  if(page>1)params.set('pagina',page);else params.delete('pagina');
  const url=new URL(location.href);url.search=params.toString();
  if(url.href!==location.href)history.replaceState(null,'',url);
  el('results').replaceChildren(...data.players.map(row));
  el('results').removeAttribute('aria-busy');
  el('count').textContent=data.matches?fmt(data.matches)+(data.matches===1?' giocatore':' giocatori'):'Nessun giocatore trovato';
  el('clear').disabled=!controls.some(key=>params.has(key));
  el('pages').hidden=data.pages<=1;
  el('current').textContent=page+' di '+data.pages;
  el('prev').disabled=page===1;el('next').disabled=page===data.pages;
  el('archive').hidden=false;
  if(scroll){
   el('count').scrollIntoView({block:'start'});
   el('results').firstElementChild?.focus({preventScroll:true});
  }
 }
 async function load(first=true,scroll=false){
  const detail=params.has('id');
  const query=new URLSearchParams({v:'status2'});
  if(!detail&&['RETIRED','FREE_AGENT'].includes(params.get('status'))){
   params.delete('prestito');params.delete('club');
  }
  if(detail)query.set('id',params.get('id'));
  else {
   for(const key of [...controls,'pagina'])if(params.get(key))query.set(key,params.get(key));
   if(first)query.set('filtri','1');
  }
  const task=request=new AbortController();
  const timeout=setTimeout(()=>task.abort(),20000);
  el('retry').hidden=true;
  try{
   const r=await fetch('./data.php?'+query,{signal:task.signal});
   if(request!==task)return;
   if(r.status===404||r.status===400){
    el('message').replaceChildren(detail?'Giocatore non trovato. ':'Filtri non validi. ',link('Tutti i giocatori','./'));
    el('message').hidden=false;return;
   }
   if(!r.ok)throw Error();
   const data=await r.json();
   if(request!==task)return;
   if(!data.ok)throw Error();
   if(detail)profile(data.players[0]);
   else {if(first)setup(data);render(data,scroll);}
   el('message').hidden=true;
  }catch{
   if(request!==task)return;
   el('message').hidden=false;
   el('message').textContent='Archivio dei giocatori temporaneamente non disponibile.';
   el('retry').hidden=false;
   el('retry').onclick=()=>load(first,scroll);
  }finally{clearTimeout(timeout);}
 }
 load();
})();
