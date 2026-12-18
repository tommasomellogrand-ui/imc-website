'use strict';
(()=>{
 const el=id=>document.getElementById(id);
 const params=new URLSearchParams(location.search);
 const fmt=n=>n.toLocaleString('it-IT');
 const text=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const display=code=>globalThis.IMC_COUNTRIES[code]||code||'Nazione non indicata';
 const order=new Intl.Collator('it',{numeric:true,sensitivity:'base'});
 const batch=30;
 let leagues={},divisions={};
 function node(tag,value,cls){
  const n=document.createElement(tag);
  if(value!=null)n.textContent=value;
  if(cls)n.className=cls;
  return n;
 }
 function link(s,url,cls){const a=node('a',s,cls);a.href=url;return a;}
 function emblem(c){
  const box=node('span',c.code||c.name.slice(0,2).toUpperCase(),'emblem');
  box.setAttribute('aria-hidden','true');
  const local='/imcmanager/assets/logos/clubs/'+c.id;
  if(c.logo===local+'.png'||c.logo===local+'.jpg'||/^https:\/\/cdn\.soccerwiki\.org\/images\/logos\/clubs\//.test(c.logo)){
   const img=node('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
   img.onload=()=>box.classList.add('loaded');img.onerror=()=>img.remove();
   img.src=c.logo;box.append(img);
  }
  return box;
 }
 const leagueName=c=>leagues[c.league]?.name||(c.seasonCovered?'Fuori dalle divisioni verificate':'Senza campionato');
 const seats=c=>c.capacity?fmt(c.capacity)+' posti':'Capienza non indicata';
 function size(c){
  if(!c.players)return c.away?'Solo prestiti in uscita':'Senza rosa';
  return fmt(c.players)+(c.players===1?' giocatore':' giocatori')+(c.partial?' · Parziale':'');
 }
 function team(c){
  const url=new URL(location.href);
  url.searchParams.set('id',c.id);
  const a=link(null,url.href,'club-row');
  const identity=node('div',null,'identity');
  const name=node('div');
  name.append(node('strong',c.name),node('small',display(c.country)));
  identity.append(emblem(c),name);
  const venue=node('div',null,'venue');
  venue.append(node('span',c.stadium||'Stadio non indicato'),node('small',seats(c)));
  const league=node('span',leagueName(c),'division');
  if(c.seasonDivision)league.prepend(node('small','Stagione 2026/2027','season'));
  a.append(identity,league,venue,node('span',size(c),c.players?'available':'pending'),node('span','›','arrow'));
  return a;
 }
 function profile(c){
  const back=new URL(location.href);back.searchParams.delete('id');el('back').href=back.href;
  document.title=c.name+' · Club · IMC Manager';
  const header=node('div',null,'headline');
  const name=node('div');
  name.append(node('p',display(c.country)+(c.soccerwikiId===null?' · ID IMC ':' · ID ')+c.id,'eyebrow'),node('h1',c.name));
  header.append(emblem(c),name);
  const facts=node('dl',null,'panel facts');
  function fact(label,value){
   const group=node('div'),dd=node('dd');
   dd.append(value);group.append(node('dt',label),dd);facts.append(group);
  }
  fact('Nazione',display(c.country));
  if(c.seasonCovered)fact('Stagione 2026/2027',c.seasonDivision?link(leagueName(c),'../competizioni/?v=italia2627&archivio=2627&tipo=league&q='+encodeURIComponent(leagueName(c))):'Fuori dalle divisioni verificate');
  fact('Campionato SoccerWiki',c.rawLeague?link(leagues[c.rawLeague].name,'../competizioni/?v=italia2627&archivio=sw&tipo=league&q='+c.rawLeague):'—');
  if(c.soccerwikiId===null)fact('ID SoccerWiki','—');
  fact('Stadio',c.stadium||'Non indicato');
  fact('Capienza',c.capacity?fmt(c.capacity)+' posti':'Non indicata');
  const roster=node('div',null,'panel squad');
  const status=node('div');
  status.append(node('h2','Rosa'),node('span',size(c)));
  roster.append(status);
  if(c.players||c.away||c.seasonDivision)roster.append(link(c.players||!c.away?'Vedi rosa →':'Vedi prestiti →','../rose/?v=italia2627&club='+c.id,'primary'));
  el('detail').replaceChildren(header,facts,roster);
  el('profile').hidden=false;
 }
 function directory(clubs){
  const q=el('q'),country=el('paese'),league=el('lega'),roster=el('rosa');
  const nations=new Set();
  for(const c of clubs){
   nations.add(c.country);
   c.terms=[c.name,c.alias,c.code].map(text);
   c.key=text([c.name,c.alias,c.code,c.stadium,display(c.country),leagueName(c)].join(' '));
  }
  clubs.sort((a,b)=>order.compare(a.name,b.name)||a.id-b.id);
  for(const [number,label] of [[clubs.length,'Club'],[nations.size,'Nazioni'],[clubs.filter(c=>c.players).length,'Con rosa']]){
   const box=node('div');box.append(node('strong',fmt(number)),node('span',label));el('totals').append(box);
  }
  for(const code of [...nations].sort((a,b)=>order.compare(display(a),display(b))))country.add(new Option(display(code),code));
  if(nations.has(params.get('paese')))country.value=params.get('paese');
  function leagueOptions(value){
   const relevant=new Set(clubs.filter(c=>!country.value||c.country===country.value).map(c=>c.league).filter(Boolean));
   const opts=[new Option('Tutti i campionati',''),new Option('Senza campionato','nessuno')];
   const label=id=>leagues[id].name+' · '+display(leagues[id].country);
   for(const id of [...relevant].sort((a,b)=>order.compare(label(a),label(b))||a-b))opts.push(new Option(label(id),id));
   league.replaceChildren(...opts);
   if(value==='nessuno'||relevant.has(Number(value))||relevant.has(value))league.value=value;
  }
  leagueOptions(params.get('lega'));
  q.value=params.get('q')||'';
  if(['si','no'].includes(params.get('rosa')))roster.value=params.get('rosa');
  let page=1,totalPages=1,filtered=[];
  function render(){
   const url=new URL(location.href);
   for(const input of [q,country,league,roster]){
    if(input.value)url.searchParams.set(input.id,input.value);
    else url.searchParams.delete(input.id);
   }
   if(page>1)url.searchParams.set('pagina',page);else url.searchParams.delete('pagina');
   if(url.href!==location.href)history.replaceState(null,'',url);
   const from=(page-1)*batch,rows=filtered.slice(from,from+batch);
   el('results').replaceChildren(...rows.map(team));
   el('count').textContent=filtered.length?fmt(filtered.length)+' club':'Nessun club trovato';
   el('clear').disabled=!(q.value||country.value||league.value||roster.value);
   el('pages').hidden=totalPages<=1;
   el('current').textContent=page+' di '+totalPages;
   el('prev').disabled=page===1;el('next').disabled=page===totalPages;
  }
  function filter(target=1){
   const term=text(q.value),numeric=/^#?\d+$/.test(term);
   filtered=clubs.filter(c=>(!country.value||country.value===c.country)&&
    (!league.value||(league.value==='nessuno'?!c.league:String(c.league)===league.value))&&
    (!roster.value||(roster.value==='si')===Boolean(c.players))&&
    (!term||(numeric?String(c.id)===term.replace('#',''):c.key.includes(term))));
   if(term&&!numeric){
    const rank=c=>c.terms.includes(term)?0:c.terms[0].startsWith(term)?1:2;
    filtered.sort((a,b)=>rank(a)-rank(b));
   }
   totalPages=Math.max(1,Math.ceil(filtered.length/batch));
   page=Math.min(totalPages,Math.max(1,Number.isSafeInteger(target)?target:1));
   render();
  }
  q.oninput=league.onchange=roster.onchange=()=>filter();
  country.onchange=()=>{leagueOptions('');filter();};
  el('clear').onclick=()=>{q.value=country.value=roster.value='';leagueOptions('');filter();q.focus();};
  function turn(delta){
   page+=delta;render();
   el('count').scrollIntoView({block:'start'});
   el('results').firstElementChild?.focus({preventScroll:true});
  }
  el('prev').onclick=()=>turn(-1);el('next').onclick=()=>turn(1);
  filter(Number(params.get('pagina')));
  el('archive').hidden=false;
 }
 async function start(){
  const id=params.get('id');el('retry').hidden=true;
  el('status').textContent='Caricamento dei club…';
  try{
   const res=await fetch('./data.php?v=italia2627'+(id===null?'':'&id='+encodeURIComponent(id)),{signal:AbortSignal.timeout(20000)});
   if(res.status===400||res.status===404){el('status').replaceChildren('Club non trovato. ',link('Tutti i club','./'));return;}
   if(!res.ok)throw Error();
   const data=await res.json();
   if(!data.ok||!data.clubs?.length)throw Error();
   divisions=data.divisions||{};
   leagues={...data.leagues,...divisions};
   const byLeague=new Map(Object.values(divisions).filter(d=>d.level<4).map(d=>[String(d.leagueId),d.code]));
   if(byLeague.has(params.get('lega')))params.set('lega',byLeague.get(params.get('lega')));
   for(const c of data.clubs){
    c.rawLeague=c.league;
    if(c.seasonCovered)c.league=c.seasonDivision;
    if(c.seasonName){c.alias=[c.name,c.alias].join(' ');c.name=c.seasonName;}
   }
   if(id===null)directory(data.clubs);else profile(data.clubs[0]);
   el('status').hidden=true;
  }catch{
   el('status').textContent='Archivio dei club temporaneamente non disponibile.';
   el('retry').hidden=false;
  }
 }
 el('retry').onclick=()=>location.reload();start();
})();
