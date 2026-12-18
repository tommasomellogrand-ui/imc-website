'use strict';
(()=>{
 const countries=globalThis.IMC_COUNTRIES||{};
 const kinds={league:'Campionato',cup:'Coppa',supercup:'Supercoppa'};
 const scopes={national:'Nazionale',continental:'Continentale',international:'Internazionale'};
 const labels={'':'Tutte',league:'Campionati',cup:'Coppe',supercup:'Supercoppe'};
 const byId=id=>document.getElementById(id);
 const search=byId('search'),country=byId('country'),scope=byId('scope');
 const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const display=code=>countries[code]||code;
 const collator=new Intl.Collator('it',{sensitivity:'base',numeric:true});
 const params=new URLSearchParams(location.search);
 const batch=30;
 // Older cached pages (including the menu4 link) predate the archive selector.
 const version=byId('version')||createArchiveSelector();
 function createArchiveSelector(){
  const label=node('label','Archivio','version');
  const select=node('select');
  select.id='version';
  select.append(new Option('IMC · Stagione 2026/2027 e altre competizioni','imc'),
   new Option('Stagione 2026/2027 · Divisioni verificate','2627'),
   new Option('SoccerWiki · Importazione originale','sw'));
  label.append(select);
  byId('catalog').prepend(label);
  return select;
 }
 let type='',items=[],limit=batch;
 function node(tag,text,cls){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
 }
 function emblem(item){
  const box=node('span',item.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase(),'emblem');
  box.setAttribute('aria-hidden','true');
  const prefix='/imcmanager/assets/logos/competitions/'+(item.kind==='league'?'leagues':'cups')+'/'+item.id;
  if(['png','jpg','svg','webp','ico'].some(ext=>item.logo===prefix+'.'+ext)||/^https:\/\/cdn\.soccerwiki\.org\/images\/logos\//.test(item.logo)){
   // White artwork needs contrast against the light cards.
   if(['cup:224','cup:232','cup:233','cup:234','cup:239','league:395'].includes(item.kind+':'+item.id))box.classList.add('reverse');
   const img=node('img');
   img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
   img.onload=()=>box.classList.add('loaded');
   img.onerror=()=>img.remove();
   img.src=item.logo;box.append(img);
  }
  return box;
 }
 function clubList(item,q){
  const list=node('ul',null,'clubs');
  const matches=c=>!!q&&!/^#?\d+$/.test(q)&&c.key.includes(q);
  const clubs=item.clubs.slice().sort((a,b)=>Number(matches(b))-Number(matches(a))||collator.compare(a.name,b.name));
  for(const club of clubs){
   const row=node('li',null,matches(club)?'match':'');
   const entry=node('a');
   entry.href='../club/?v=italia2627&id='+club.id;
   entry.append(node('span',club.name),node('small',club.partial?'Rosa parziale ›':club.hasRoster?'Con rosa ›':'Senza rosa ›'));
   row.append(entry);
   list.append(row);
  }
  return list;
 }
 function card(item){
  const box=node('details'),head=node('summary'),title=node('span',null,'title');
  title.append(node('strong',item.name),node('small',[kinds[item.type],item.place||scopes[item.scope]].join(' · ')));
  if(item.code)title.append(node('small','Stagione 2026/2027','season'));
  const coverage=item.clubs.length+(item.clubs.length===1?' club associato · ':' club associati · ')+(item.rosters.length===1?'1 rosa':item.rosters.length+' rose');
  const extra=item.kind==='league'?coverage:item.year?'Dal '+item.year:'';
  if(item.kind==='league')title.append(node('small',coverage,'mobile-count'));
  head.append(emblem(item),title,node('span',extra,'extra'));
  const detail=node('div',null,'detail');
  const facts=[scopes[item.scope]];
  if(item.level)facts.push('Livello '+item.level);
  if(item.code){
   facts.push(item.teams+' partecipanti');
   const local=item.clubs.filter(c=>c.soccerwikiId===null).length;
   if(local)facts.push(local+' con solo ID IMC');
  }else if(item.teams)facts.push(item.teams+' squadre su SoccerWiki');
  if(item.year)facts.push('Fondazione '+item.year);
  detail.append(node('p',facts.join(' · ')));
  if(item.clubs.length){
   const q=fold(search.value);
   const area=node('div');
   detail.append(node('strong','Club associati ('+item.clubs.length+')'),area);
   const populate=()=>{if(!area.firstElementChild)area.append(clubList(item,q));};
   box.ontoggle=()=>{if(box.open)populate();};
   if(q&&!/^#?\d+$/.test(q)&&!item.label.includes(q)&&item.clubs.some(c=>c.key.includes(q))){
    populate();
    box.open=true;
   }
  }else if(item.kind==='league'){
   detail.append(node('p','Nessun club associato al momento.'));
  }
  const source=node('a',item.code?'Fonte stagione ↗':'SoccerWiki · ID '+item.id+' ↗','source');
  source.href=item.code?item.source:'https://en.soccerwiki.org/'+(item.kind==='league'?'league.php?leagueid=':'cup.php?cupid=')+item.id;
  source.target='_blank';source.rel='noopener noreferrer';
  if(item.code){
   const directory=node('a','Vedi tutti i club ›','source');
   directory.href='../club/?v=italia2627&lega='+encodeURIComponent(item.code);
   detail.append(directory);
  }
  detail.append(source);
  if(item.kind==='league'&&type==='league'&&(fold(search.value).replace(/^#/,'')===String(item.id)||(item.code&&fold(search.value)===fold(item.name))))box.open=true;
  box.append(head,detail);
  return box;
 }
 function render(append=false){
  if(!append)limit=batch;
  const q=fold(search.value);
  const filtered=items.filter(x=>(version.value==='sw'?!x.code:version.value==='2627'?!!x.code:!x.originalOnly)&&(!country.value||x.countries.includes(country.value))&&
   (!scope.value||x.scope===scope.value)&&(!q||(/^#?\d+$/.test(q)?String(x.id)===q.replace('#',''):x.key.includes(q))));
  for(const button of byId('types').children){
   button.setAttribute('aria-pressed',String(type===button.value));
   button.firstElementChild.textContent=button.value?filtered.filter(x=>x.type===button.value).length:filtered.length;
  }
  const rows=filtered.filter(x=>!type||x.type===type);
  const list=byId('results');
  if(!append)list.replaceChildren();
  const start=list.childElementCount;
  list.append(...rows.slice(start,limit).map(card));
  if(!rows.length)list.append(node('p','Nessuna competizione trovata. Prova a cambiare i filtri.','empty'));
  byId('more').hidden=rows.length<=limit;
  byId('count').textContent=rows.length===1?'1 competizione':rows.length+' competizioni';
  byId('reset').disabled=!(type||q||country.value||scope.value||version.value!=='imc');
  const url=new URL(location.href);
  for(const [key,value] of Object.entries({q:search.value,paese:country.value,ambito:scope.value,tipo:type,archivio:version.value==='imc'?'':version.value})){
   if(value)url.searchParams.set(key,value);
   else url.searchParams.delete(key);
  }
  if(location.href!==url.href)history.replaceState(null,'',url);
  if(append)list.children[start]?.querySelector('summary')?.focus({preventScroll:true});
 }
 function init(data,divisions){
  byId('types').replaceChildren();
  country.options.length=1;
  const originals=new Map(data.filter(i=>i.kind==='league').map(i=>[i.id,i]));
  for(const d of divisions){
   const parent=originals.get(d.leagueId);
   if(!parent)continue;
   parent.originalOnly=true;
   data.push({...parent,...d,originalOnly:false,rosters:d.clubs.filter(c=>c.hasRoster)});
  }
  // The old French fourth group exists only in the SoccerWiki archive.
  if(divisions.some(d=>d.code==='FRA-2627-4C')&&originals.has(360))originals.get(360).originalOnly=true;
  // Keep the former Regionalliga Süd in the SoccerWiki archive.
  if(divisions.some(d=>d.code==='GER-2627-4SUEDWEST')&&originals.has(42))originals.get(42).originalOnly=true;
  // Spanish coverage ends at Segunda Federación. Preserve the legacy Tercera groups in the source archive.
  if(divisions.some(d=>d.code==='ESP-2627-4G5')){
   for(const id of [287,289,295,304,314,315,334,335,341])if(originals.has(id))originals.get(id).originalOnly=true;
  }
  if(divisions.length){
   // Obsolete Italian divisions remain searchable in the original import.
   for(const id of [163,169])if(originals.has(id))originals.get(id).originalOnly=true;
  }
  if(['sw','2627'].includes(params.get('archivio')))version.value=params.get('archivio');
  version.onchange=()=>{type='';country.value=scope.value=search.value='';render();};
  const codes=new Set();
  for(const item of data){
   item.countries.forEach(c=>codes.add(c));
   item.place=item.countries.map(display).join(', ');
   item.label=fold([item.name,item.place,...item.countries].join(' '));
   const published=new Map(item.rosters.map(c=>[c.id,c.name]));
   item.clubs??=item.rosters;
   for(const c of item.clubs){
    c.published=published.has(c.id);
    c.key=fold([c.name,published.get(c.id)].join(' '));
   }
   item.key=[item.label,...item.clubs.map(c=>c.key)].join('\n');
  }
  // Lead with Italy, then cross-border tournaments and the other countries.
  const rank=x=>x.countries.includes('ITA')?0:x.countries.length?2:1;
  const order={league:0,cup:1,supercup:2};
  items=data.sort((a,b)=>rank(a)-rank(b)||collator.compare(a.place,b.place)||
   order[a.type]-order[b.type]||(a.level??999)-(b.level??999)||collator.compare(a.name,b.name)||a.id-b.id);
  for(const code of [...codes].sort((a,b)=>collator.compare(display(a),display(b)))){
   country.add(new Option(display(code),code));
  }
  for(const [key,label] of Object.entries(labels)){
   const button=node('button');
   button.type='button';button.value=key;
   button.append(node('strong'),node('span',label));
   button.onclick=()=>{type=key;render();};
   byId('types').append(button);
  }
  if(codes.has(params.get('paese')))country.value=params.get('paese');
  if(Object.keys(scopes).includes(params.get('ambito')))scope.value=params.get('ambito');
  if(Object.keys(labels).includes(params.get('tipo')))type=params.get('tipo');
  search.value=params.get('q')||'';
  search.oninput=country.onchange=scope.onchange=()=>render();
  byId('more').onclick=()=>{limit+=batch;render(true);};
  byId('reset').onclick=()=>{type=country.value=scope.value=search.value='';version.value='imc';render();search.focus();};
  render();
  byId('catalog').hidden=false;
  byId('status').hidden=true;
 }
 async function load(){
  byId('retry').hidden=true;
  byId('status').textContent='Caricamento delle competizioni…';
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),30000);
  try{
   const response=await fetch('./data.php?v=italia2627',{signal:controller.signal,cache:'no-cache'});
   if(!response.ok)throw Error();
   const data=await response.json();
   if(!data.ok||!data.items?.length)throw Error();
   init(data.items,data.divisions||[]);
  }catch(error){
   console.error('Caricamento competizioni',error);
   byId('status').textContent=controller.signal.aborted?'Il server ha impiegato troppo tempo a rispondere.':'Il catalogo non è disponibile al momento.';
   byId('retry').hidden=false;
  }finally{
   clearTimeout(timeout);
  }
 }
 byId('retry').onclick=load;
 load();
})();
