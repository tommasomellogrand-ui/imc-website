import {fonti,reti,sedi,prodotti,designerPavin,gruppi,unici} from './catalogo.js?v=c5753aeaef';

const page=document.body.dataset.page;
const base=new URL('./',import.meta.url);
const clean=s=>s.toLocaleLowerCase('it').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function link(route,params={}){
  const u=new URL(route+'/',base);
  for(const [k,v] of Object.entries(params)) if(v) u.searchParams.set(k,v);
  return esc(u.href);
}
const fonte=(url,label)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(label)+'</a>';
const maps=s=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([s.indirizzo,s.citta,'Italia'].join(', '));
const conteggio=(n,s,p)=>n+' '+(n===1?s:p);
const cities=unici(sedi.map(s=>s.citta));
const regions=unici(sedi.map(s=>s.regione));
const brands=unici(Object.values(gruppi).flatMap(g=>g.marchi));
const euro=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0});
let profili=[];
let erroreProfili=false;
const form=document.querySelector('#filters');
const results=document.querySelector('#results');
const count=document.querySelector('#count');

function optionList(name,label,options,all){
  return '<label>'+label+'<select name="'+name+'"><option value="">'+all+'</option>'+options.map(v=>'<option>'+esc(v)+'</option>').join('')+'</select></label>';
}
function filters(){
  const fields=['<label>Ricerca<input type="search" name="q" placeholder="'+(page==='marchi'?'Nome del marchio o articolo':'Città, insegna o indirizzo')+'"></label>'];
  if(page==='negozi'){
    fields.push(optionList('rete','Insegna',unici([...Object.values(reti).map(r=>r.nome),...profili.map(p=>p.nome)]),'Tutte le insegne'),optionList('citta','Città',unici([...cities,...profili.map(p=>p.citta)]),'Tutte le città'),optionList('categoria','Categoria dell’insegna',unici([...Object.values(reti).flatMap(r=>r.categorie),...profili.flatMap(p=>p.categorie)]),'Tutte le categorie'),optionList('canale','Canali del retailer',['Boutique','E-commerce','Instagram','Marketplace'],'Tutti i canali'));
  }else if(page==='marchi'){
    fields.push(optionList('gruppo','Retailer',Object.keys(gruppi),'Tutti i retailer'),optionList('categoria','Categoria osservata',unici(prodotti.map(p=>p.categoria)),'Tutte le categorie'),optionList('fascia','Prezzo osservato',['Fino a 150 €','Oltre 150–300 €','Oltre 300 €'],'Tutte le fasce'));
  }else fields.push(optionList('regione','Regione',regions,'Tutte le regioni'));
  form.innerHTML=fields.join('')+'<button type="reset" class="reset">Azzera filtri</button>';
  const params=new URL(location.href).searchParams;
  for(const el of form.elements) if(el.name && params.has(el.name)) el.value=params.get(el.name);
  form.onsubmit=e=>e.preventDefault();
  form.addEventListener('input',refresh);
  form.addEventListener('reset',()=>setTimeout(refresh,0));
}
function contact(s){
  const r=reti[s.rete],g=gruppi[r.gruppo];
  const links=[fonte(r.fonte,'Fonte delle sedi'),fonte(g.sito,'Sito del retailer'),fonte(maps(s),'Apri la mappa')];
  if(g.instagram) links.push(fonte(g.instagram,'Instagram del gruppo'));
  if(g.shop) links.push(fonte(g.shop,'E-commerce'));
  return '<details><summary>'+esc(r.nome)+' · '+esc(s.citta)+' <span class="meta">/ '+esc(s.indirizzo)+'</span></summary><p>'+esc(s.indirizzo)+', '+esc(s.citta)+' · '+esc(s.regione)+'</p><p>Categorie dell’insegna · '+esc(r.categorie.join(', '))+'</p><div class="sources">'+links.join('')+'</div><a class="pill" href="'+link('marchi',{gruppo:r.gruppo})+'">Marchi del retailer</a></details>';
}
function locations(f){
  return sedi.filter(s=>{
    const r=reti[s.rete],g=gruppi[r.gruppo];
    return (!f.rete||r.nome===f.rete)&&(!f.citta||s.citta===f.citta)&&(!f.categoria||r.categorie.includes(f.categoria))&&(!f.canale||f.canale==='Boutique'||(f.canale==='Instagram'?g.instagram:f.canale==='E-commerce'&&g.shop))&&clean([r.nome,r.gruppo,s.indirizzo,s.citta,s.regione].join(' ')).includes(clean(f.q||''));
  }).sort((a,b)=>a.citta.localeCompare(b.citta,'it')||a.rete.localeCompare(b.rete));
}
function profileCard(p, selected){
  const facts=p.fatti.map(([label,info])=>'<p><b>'+esc(label)+'</b> · '+esc(info)+'</p>').join('');
  const sources=p.fonti.filter(([,url])=>url.startsWith('https://')).map(([label,url])=>fonte(url,label)).join('');
  const day=p.data.split('-').reverse().join('/');
  return '<details id="scheda-'+esc(p.slug)+'"'+(selected?' open':'')+'><summary>'+esc(p.nome)+' · '+esc(p.citta)+' <span class="meta">/ '+esc(p.stato)+'</span></summary>'+facts+(sources?'<div class="sources">'+sources+'</div>':'')+'<p class="meta">Ricerca del '+esc(day)+'</p></details>';
}
function renderStores(f){
  const selected=new URL(location.href).searchParams.get('profilo');
  const list=locations(f);
  const items=profili.filter(p=>(!f.rete||f.rete===p.nome)&&(!f.citta||f.citta===p.citta)&&(!f.categoria||p.categorie.includes(f.categoria))&&(!f.canale||p.canali.includes(f.canale))&&clean([p.nome,p.citta,...p.fatti.map(v=>v[1])].join(' ')).includes(clean(f.q||'')));
  count.textContent=conteggio(items.length,'profilo retailer','profili retailer')+' · '+conteggio(list.length,'scheda di sede','schede di sede');
  const profiles=items.map(p=>profileCard(p,selected===p.slug)).join('');
  const message=erroreProfili?'<p role="status">Profili retailer temporaneamente non disponibili. <a href="">Ricarica la pagina</a></p>':'';
  return message+profiles+list.map(contact).join('');
}
async function loadStores(selected){
  try{
    const response=await fetch(new URL('api/retailers.php?profili=1',base));
    if(!response.ok) throw Error();
    profili=(await response.json()).profili;
    if(!Array.isArray(profili)) throw Error();
  }catch{profili=[];erroreProfili=true}
  filters();refresh();
  if(selected) document.getElementById('scheda-'+selected)?.scrollIntoView({block:'start'});
}
function priceMatch(p,range){
  if(!range)return true;
  if(range==='Fino a 150 €')return p.euro<=150;
  if(range==='Oltre 150–300 €')return p.euro>150&&p.euro<=300;
  return p.euro>300;
}
function renderBrands(f){
  const rows=[];
  const q=clean(f.q||'');
  for(const brand of brands){
    for(const [group,g] of Object.entries(gruppi)){
      if(!g.marchi.includes(brand)||(f.gruppo&&f.gruppo!==group))continue;
      const matches=prodotti.filter(p=>p.marchio===brand&&p.gruppo===group&&priceMatch(p,f.fascia)&&(!f.categoria||p.categoria===f.categoria)&&(clean(brand).includes(q)||clean(p.nome).includes(q)));
      if(!matches.length&&(f.fascia||f.categoria||!clean(brand).includes(q)))continue;
      let info='<p>'+esc(group)+' · Marchio dichiarato dal gruppo.</p><div class="sources">'+fonte(fonti.designers,'Elenco designer del gruppo')+'</div>';
      if(matches.length){
        info=matches.map(p=>'<p><b>'+esc(p.nome)+'</b> · '+esc(p.categoria)+' · '+euro.format(p.euro)+(p.stagione?' · '+esc(p.stagione):'')+'</p><div class="sources">'+fonte(p.fonte,'Fonte del prezzo')+'</div>').join('');
      }
      rows.push('<details><summary>'+esc(brand)+' <span class="meta">/ '+esc(group)+(matches.length?' · '+conteggio(matches.length,'articolo osservato','articoli osservati'):' · Elenco designer')+'</span></summary>'+info+'</details>');
    }
  }
  count.textContent=conteggio(rows.length,'abbinamento marchio–retailer','abbinamenti marchio–retailer');
  return rows.length?'<p class="fine">Il campione riporta articoli e prezzi pubblicati sullo shop oppure marchi citati dal gruppo. La disponibilità nella singola boutique richiede una verifica dedicata.</p>'+rows.join(''):'';
}
function renderTerritories(f){
  const list=locations(f).filter(s=>!f.regione||s.regione===f.regione);
  count.textContent=conteggio(unici(list.map(s=>s.citta)).length,'città','città')+' · '+conteggio(list.length,'sede','sedi');
  return unici(list.map(s=>s.regione)).map(reg=>{
    const local=list.filter(s=>s.regione===reg);
    return '<section class="group"><h2>'+esc(reg)+'</h2>'+unici(local.map(s=>s.citta)).map(city=>{
      const stores=local.filter(s=>s.citta===city);
      return '<div class="row"><div><h3><a href="'+link('negozi',{citta:city,vista:'schede'})+'">'+esc(city)+'</a></h3><p class="meta">'+esc(unici(stores.map(s=>reti[s.rete].nome)).join(' · '))+'</p></div><a href="'+link('negozi',{citta:city,vista:'schede'})+'">'+conteggio(stores.length,'sede','sedi')+'</a></div>';
    }).join('')+'</section>';
  }).join('');
}
function refresh(){
  const filters=Object.fromEntries(new FormData(form));
  const url=new URL(location.href);
  for(const [key,value] of Object.entries(filters)){if(value)url.searchParams.set(key,value);else url.searchParams.delete(key)}
  history.replaceState(null,'',url);
  const render={negozi:renderStores,marchi:renderBrands,territori:renderTerritories}[page];
  results.innerHTML=render(filters)||'<p class="empty">Nessun risultato. Modifica la ricerca o azzera i filtri.</p>';
}
if(page==='home'){
  const stats=[[sedi.length,'sedi approfondite','negozi'],[cities.length,'città coperte','territori']];
  const statsBox=document.querySelector('#stats');
  statsBox.innerHTML=stats.map(([n,label,route])=>'<a href="'+link(route,route==='negozi'?{vista:'schede'}:{})+'"><strong>'+n+'</strong><u>'+label+'</u></a>').join('');
  fetch(new URL('api/retailers.php?riepilogo=1',base)).then(response=>{
    if(!response.ok) throw Error();
    return response.json();
  }).then(data=>{
    if(Number.isInteger(data.brand_totale)) statsBox.insertAdjacentHTML('beforeend','<a href="'+link('brand')+'"><strong>'+data.brand_totale.toLocaleString('it-IT')+'</strong><u>brand censiti</u></a>');
    if(Number.isInteger(data.totale)) statsBox.insertAdjacentHTML('afterbegin','<a href="'+link('negozi')+'"><strong>'+data.totale.toLocaleString('it-IT')+'</strong><u>retailer con insegna</u></a>');
  }).catch(()=>{});
}else if(page==='negozi'){
  const archive=document.querySelector('#archivio');
  if(!archive){
    // Older cached store pages use different markup. Keep any selected filters.
    const current=new URL(location.href);
    const fresh=new URL('negozi/index.html',base);
    fresh.search=current.search;
    fresh.searchParams.set('versione','archivio-2');
    if(current.href!==fresh.href) location.replace(fresh.href);
  }else{
    const params=new URL(location.href).searchParams;
    const curated=params.get('vista')==='schede'||['rete','categoria','canale'].some(key=>params.has(key));
    document.querySelector('#archivio').hidden=curated;
    document.querySelector('#approfondimenti').hidden=!curated;
    document.querySelector(curated?'#link-schede':'#link-archivio').setAttribute('aria-current','page');
    if(curated){count.textContent='Caricamento delle schede…';loadStores(params.get('profilo'))}else{import('./negozi/retailers.js?v=ffa94d3383')}
  }
}else{filters();refresh()}
