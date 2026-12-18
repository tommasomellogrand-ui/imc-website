'use strict';
(()=>{
 // Country codes follow SoccerWiki, including its legacy federation codes.
 const countries={
  ABW:"Aruba", AFG:"Afghanistan", AIA:"Anguilla", ALB:"Albania", ALG:"Algeria", AND:"Andorra",
  ANG:"Angola", ANT:"Antigua e Barbuda", ARG:"Argentina", ARM:"Armenia", ASM:"Samoa Americane", AUS:"Australia",
  AUT:"Austria", AZE:"Azerbaigian", BDI:"Burundi", BEL:"Belgio", BEN:"Benin", BER:"Bermuda",
  BFA:"Burkina Faso", BGD:"Bangladesh", BHR:"Bahrein", BHS:"Bahamas", BIH:"Bosnia ed Erzegovina", BLR:"Bielorussia",
  BLZ:"Belize", BOL:"Bolivia", BOT:"Botswana", BRA:"Brasile", BRB:"Barbados", BRN:"Brunei",
  BTN:"Bhutan", BUL:"Bulgaria", CAN:"Canada", CAR:"Repubblica Centrafricana", CHA:"Ciad", CHI:"Cile",
  CHN:"Cina", CIV:"Costa d’Avorio", CMR:"Camerun", COD:"Congo - Kinshasa", COK:"Isole Cook", COL:"Colombia",
  COM:"Comore", CON:"Congo-Brazzaville", CPV:"Capo Verde", CRC:"Costa Rica", CRO:"Croazia", CUB:"Cuba",
  CYP:"Cipro", CZE:"Cechia", DEN:"Danimarca", DJI:"Gibuti", DOM:"Repubblica Dominicana", ECU:"Ecuador",
  EGY:"Egitto", ELS:"El Salvador", ENG:"Inghilterra", EQG:"Guinea Equatoriale", ERI:"Eritrea", ESP:"Spagna",
  EST:"Estonia", ETH:"Etiopia", FIN:"Finlandia", FJI:"Figi", FRA:"Francia", FRO:"Isole Fær Øer",
  GAB:"Gabon", GAM:"Gambia", GEO:"Georgia", GER:"Germania", GHA:"Ghana", GIB:"Gibilterra",
  GNB:"Guinea-Bissau", GRE:"Grecia", GRL:"Groenlandia", GRN:"Grenada", GUA:"Guatemala", GUF:"Guyana Francese",
  GUI:"Guinea", GUY:"Guyana", HAI:"Haiti", HKG:"RAS di Hong Kong", HON:"Honduras", HUN:"Ungheria",
  IDN:"Indonesia", IND:"India", IRL:"Irlanda", IRN:"Iran", IRQ:"Iraq", ISL:"Islanda",
  ISR:"Israele", ITA:"Italia", JAM:"Giamaica", JOR:"Giordania", JPN:"Giappone", KAZ:"Kazakistan",
  KEN:"Kenya", KGZ:"Kirghizistan", KHM:"Cambogia", KIR:"Kiribati", KNA:"Saint Kitts e Nevis", KOR:"Corea del Sud",
  KOS:"Kosovo", KSA:"Arabia Saudita", KWT:"Kuwait", LAO:"Laos", LBR:"Liberia", LCA:"Saint Lucia",
  LEB:"Libano", LES:"Lesotho", LIB:"Libia", LIE:"Liechtenstein", LKA:"Sri Lanka", LTU:"Lituania",
  LUX:"Lussemburgo", LVA:"Lettonia", MAC:"Macedonia del Nord", MCA:"RAS di Macao", MDG:"Madagascar", MDV:"Maldive",
  MEX:"Messico", MLI:"Mali", MLT:"Malta", MMR:"Myanmar (Birmania)", MNG:"Mongolia", MNT:"Montenegro",
  MOL:"Moldavia", MOR:"Marocco", MOZ:"Mozambico", MRI:"Mauritius", MRT:"Mauritania", MTQ:"Martinica",
  MWI:"Malawi", MYS:"Malaysia", NAM:"Namibia", NCL:"Nuova Caledonia", NDA:"Curaçao", NED:"Paesi Bassi",
  NGA:"Nigeria", NIC:"Nicaragua", NIG:"Niger", NIR:"Irlanda del Nord", NKR:"Corea del Nord", NOR:"Norvegia",
  NPL:"Nepal", NWZ:"Nuova Zelanda", OMN:"Oman", PAK:"Pakistan", PAN:"Panama", PAR:"Paraguay",
  PER:"Perù", PHL:"Filippine", PLW:"Palau", PNG:"Papua Nuova Guinea", POL:"Polonia", POR:"Portogallo",
  PRI:"Portorico", PSE:"Territori Palestinesi", PYF:"Polinesia Francese", QAT:"Qatar", REU:"Riunione", ROM:"Romania",
  RSA:"Sudafrica", RUS:"Russia", RWA:"Ruanda", SCG:"Serbia", SCO:"Scozia", SEN:"Senegal",
  SGP:"Singapore", SLB:"Isole Salomone", SLE:"Sierra Leone", SLO:"Slovenia", SMA:"San Marino", SOM:"Somalia",
  STP:"São Tomé e Príncipe", SUD:"Sudan", SUI:"Svizzera", SUR:"Suriname", SVK:"Slovacchia", SWE:"Svezia",
  SWZ:"Eswatini", SYR:"Siria", TAJ:"Tagikistan", TCA:"Isole Turks e Caicos", THA:"Thailandia", TKL:"Tokelau",
  TKM:"Turkmenistan", TLS:"Timor Est", TOG:"Togo", TON:"Tonga", TRI:"Trinidad e Tobago", TUN:"Tunisia",
  TUR:"Turchia", TUV:"Tuvalu", TZA:"Tanzania", UAE:"Emirati Arabi Uniti", UGA:"Uganda", UKR:"Ucraina",
  URU:"Uruguay", USA:"Stati Uniti", UZB:"Uzbekistan", VCT:"Saint Vincent e Grenadine", VEN:"Venezuela", VNM:"Vietnam",
  VUT:"Vanuatu", WAL:"Galles", WSM:"Samoa", YEM:"Yemen", ZAM:"Zambia", ZIM:"Zimbabwe",
 };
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
  if(/^https:\/\/cdn\.soccerwiki\.org\/images\/logos\//.test(item.logo)){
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
   const entry=node(club.published?'a':'div');
   entry.append(node('span',club.name));
   if(club.published){
    entry.href='../rose/?club='+club.id;
    entry.append(node('small','Vedi rosa →'));
   }else{
    entry.append(node('small',club.hasRoster?'Rosa importata':'Senza rosa'));
   }
   row.append(entry);
   list.append(row);
  }
  return list;
 }
 function card(item){
  const box=node('details'),head=node('summary'),title=node('span',null,'title');
  title.append(node('strong',item.name),node('small',[kinds[item.type],item.place||scopes[item.scope]].join(' · ')));
  const coverage=item.clubs.length+(item.clubs.length===1?' club associato · ':' club associati · ')+(item.rosters.length===1?'1 rosa':item.rosters.length+' rose');
  const extra=item.kind==='league'?coverage:item.year?'Dal '+item.year:'';
  if(item.kind==='league')title.append(node('small',coverage,'mobile-count'));
  head.append(emblem(item),title,node('span',extra,'extra'));
  const detail=node('div',null,'detail');
  const facts=[scopes[item.scope]];
  if(item.level)facts.push('Livello '+item.level);
  if(item.teams)facts.push(item.teams+' squadre su SoccerWiki');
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
  const source=node('a','SoccerWiki · ID '+item.id+' ↗','source');
  source.href='https://en.soccerwiki.org/'+(item.kind==='league'?'league.php?leagueid=':'cup.php?cupid=')+item.id;
  source.target='_blank';source.rel='noopener noreferrer';
  detail.append(source);
  box.append(head,detail);
  return box;
 }
 function render(append=false){
  if(!append)limit=batch;
  const q=fold(search.value);
  const filtered=items.filter(x=>(!country.value||x.countries.includes(country.value))&&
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
  byId('reset').disabled=!(type||q||country.value||scope.value);
  const url=new URL(location.href);
  for(const [key,value] of Object.entries({q:search.value,paese:country.value,ambito:scope.value,tipo:type})){
   if(value)url.searchParams.set(key,value);
   else url.searchParams.delete(key);
  }
  if(location.href!==url.href)history.replaceState(null,'',url);
  if(append)list.children[start]?.querySelector('summary')?.focus({preventScroll:true});
 }
 function init(data){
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
  byId('reset').onclick=()=>{type=country.value=scope.value=search.value='';render();search.focus();};
  render();
  byId('catalog').hidden=false;
  byId('status').hidden=true;
 }
 async function load(){
  byId('retry').hidden=true;
  byId('status').textContent='Caricamento delle competizioni…';
  try{
   const response=await fetch('./data.php?v=2');
   if(!response.ok)throw Error();
   const data=await response.json();
   if(!data.ok||!data.items?.length)throw Error();
   init(data.items);
  }catch{
   byId('status').textContent='Il catalogo non è disponibile al momento.';
   byId('retry').hidden=false;
  }
 }
 byId('retry').onclick=load;
 load();
})();
