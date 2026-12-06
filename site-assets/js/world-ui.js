(() => {
 const section = location.pathname.split('/')[1];
 if (!['','index.html','clubhouse','imc_campus','nexus','roadtohistory','halloffamers','kickoff','sensiblesocceracademy','subbuteosuperleague','worldleague','masterleagueworld','scudetto'].includes(section)) return;
 if (document.getElementById('imc-site-changes')) return;
 const script = document.createElement('script');
 script.id = 'imc-site-changes';
 script.src = '/site-assets/js/site-changes.js?v=push-only1';
 document.head.append(script);
})();
/* Dedicated worlds: Nexus navigation, with routes scoped to the current world. */
(()=>{'use strict';
const worlds={roadtohistory:['Road To History','players'],halloffamers:['Hall Of Famers','playercodex'],kickoff:['Kick Off','playercodex'],sensiblesocceracademy:['Sensible Soccer Academy','playercodex'],subbuteosuperleague:['Subbuteo Super League','playercodex'],worldleague:['World League','playercodex'],masterleagueworld:['Master League World','playercodex'],scudetto:['Scudetto','playercodex']};
const slug=location.pathname.split('/')[1],world=worlds[slug];if(!world)return;
document.querySelectorAll('.top .menu nav a[href="/clubhouse/"]').forEach(a=>{a.href='/imc_campus/world_center/';a.textContent='World Center';});
const base='/'+slug+'/',page=location.pathname,home=page===base+'home/'||page===base+'home/index.html'||page===base||page===base+'index.html'||page===base+'index.php';
document.body.classList.add('imc-world-ui');
  const icon=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const icons={home:icon('<path d="M3 10 12 3l9 7v11h-6v-7H9v7H3z"/>'),cup:icon('<path d="M7 3h10v5a5 5 0 0 1-10 0zM12 13v7M8 21h8M7 5H3v3a4 4 0 0 0 4 4M17 5h4v3a4 4 0 0 1-4 4"/>'),club:icon('<path d="M3 10 12 3l9 7M5 9v12h14V9M10 21v-7h4v7M9 10h6"/>'),manager:icon('<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3z"/>'),more:icon('<circle cx="4" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="20" cy="12" r="1"/>')};


icons.shield=icon('<path d="m12 2 9 4v7c0 5-9 9-9 9S3 18 3 13V6z"/>');icons.transfer=icon('<path d="M4 7h16m-5-5 5 5-5 5M20 17H4m5-5-5 5 5 5"/>');icons.book=icon('<path d="M12 4v17M12 4C8 1 4 2 2 3v17c4-2 7-2 10 1 3-3 6-3 10-1V3c-2-1-6-2-10 1Z"/>');icons.star=icon('<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>');icons.tv=icon('<rect x="3" y="5" width="18" height="15" rx="1"/><path d="m10 9 5 3-5 3zM8 2l4 3 4-3"/>');
icons.calendar=icon('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h3"/>');
icons.flag=icon('<path d="M5 21V3c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>');
const links=[['Competizioni','cup',base+'competitions/'],['Manager','manager',base+'managers/'],['Club','shield',base+'clubs/'],['Nations','flag',base+'nations/'],['Transfers','transfer',base+'transfers/'],['Player Codex','book',base+world[1]+'/'],['Trophy Room','star',base+'trophyroom/'],['World Center','club','/imc_campus/world_center/']];
if(slug==='roadtohistory')links.push(['All To Play For','tv',base+'alltoplayfor/']);
if(slug==='subbuteosuperleague')links.push(['Rising Stars League','star',base+'risingstarsleague/']);
function addWorldMenu(banner){
  const primary=[['Matchday','calendar',base+'matchday/'],...links.slice(0,7)];
  const grid=document.createElement('nav');
  grid.className='nx-world-shortcuts compact-world-menu';
  grid.setAttribute('aria-label','Sezioni '+world[0]);
  grid.innerHTML=primary.map(([label,id,url])=>'<a href="'+url+'">'+icons[id]+'<span>'+label+'</span></a>').join('');
  banner.after(grid);

  if(slug==='roadtohistory'){
   const feature=document.createElement('a');
   feature.className='top-magazine';feature.href=base+'alltoplayfor/';
   feature.innerHTML=icons.tv+'<span>All To Play For</span><span aria-hidden="true">↗</span>';
   banner.after(feature);
  }
}
const bannerSelector='main>.hero, .stadium-hero';
if(home&&!document.querySelector('.world-entry-static')){
 const banner=document.querySelector(bannerSelector);
 if(banner){
  addWorldMenu(banner);
  document.querySelector('.stadium-controls')?.remove();
  const old=document.querySelector('.world-sections');
  if(old)old.closest('section').hidden=true;
 }
}else if(!document.querySelector('.world-entry-static')){
 mountWorldHeader().catch(error=>console.error('World header:',error));
}
async function mountWorldHeader(){
 const response=await fetch(base+'index.html');
 if(!response.ok)throw Error(response.status);
 const layout=new DOMParser().parseFromString(await response.text(),'text/html');
 const banner=layout.querySelector(bannerSelector);
 if(!banner)throw Error('Missing home banner');
 // Isolate the home typography and banner rules from the section's own theme.
 const head=layout.head;
 head.querySelectorAll(':not(style):not(link[rel="stylesheet"]):not(meta[name="viewport"])').forEach(el=>el.remove());
 const target=layout.createElement('base');target.href=new URL(base,location.origin).href;target.target='_top';head.prepend(target);
 const style=layout.createElement('style');
 style.textContent='html, html body.imc-world-ui{margin:0!important;padding:0!important;min-height:0!important;height:auto!important;overflow:hidden}main{display:flow-root}';
 head.append(style);
 const main=layout.createElement('main');main.append(banner);
 layout.body.replaceChildren(main);layout.body.classList.add('imc-world-ui');
 addWorldMenu(banner);
 main.querySelectorAll('a[href^="#"]').forEach(a=>a.href=base+a.getAttribute('href'));
 const frame=document.createElement('iframe');
 frame.title='Banner e sezioni · '+world[0];frame.className='world-entry-block';
 frame.style.cssText='display:block;width:100%;border:0;height:1px;margin:0';
 frame.addEventListener('load',()=>{
  const content=frame.contentDocument?.querySelector('main');if(!content)return;
  const resize=()=>{frame.style.height=Math.ceil(content.getBoundingClientRect().height)+'px'};
  new ResizeObserver(resize).observe(content);resize();
 });
 frame.srcdoc='<!doctype html>'+layout.documentElement.outerHTML;
 const header=document.querySelector('header.top')||document.querySelector('body>header');
 if(header)header.after(frame);else document.body.prepend(frame);
 document.querySelector('.arc-board')?.remove();
}

const clubPages=[['rosteroverview','Roster Overview'],['roster','Roster'],['directory','Club']];
const clubPath=page.slice(base.length);
const clubPage=['roadtohistory','kickoff','sensiblesocceracademy'].includes(slug)
 ? (/^club\/(rosteroverview|roster|directory)\/(?:index\.php)?$/.exec(clubPath)?.[1]
    ?? (/^clubs\/(?:index\.html)?$/.test(clubPath)
     ? (new URLSearchParams(location.search).get('view')==='clubs'?'directory':'rosteroverview') : ''))
 : '';
if(clubPage){
 const anchor=document.querySelector('main label[for="search"], main #tabs');
 if(anchor){
  const nav=document.createElement('nav');
  nav.className='nx-world-shortcuts compact-world-menu club-directory-tabs';
  nav.setAttribute('aria-label','Pagine Club');
  nav.innerHTML=clubPages.map(([route,label])=>'<a href="'+base+'club/'+route+'/"'+(route===clubPage?' aria-current="page"':'')+'>'+label+'</a>').join('');
  const header=document.querySelector('header.top');
  if(header){
   const theme=getComputedStyle(header);
   nav.style.setProperty('--club-menu-bg',theme.backgroundColor);
   nav.style.setProperty('--club-menu-text',theme.color);
  }
  const style=document.createElement('style');
  style.textContent=`
   html body .club-directory-tabs{grid-template-columns:repeat(3,minmax(0,1fr));width:100%;margin:0 0 14px}
   html body .club-directory-tabs a{min-height:44px;padding:6px 4px;font:700 clamp(11px,2.8vw,14px)/1.2 Inter,sans-serif}
   html body .club-directory-tabs a[aria-current=page]{background:var(--club-menu-bg,#172a38);color:var(--club-menu-text,#fff);border-bottom:3px solid var(--world-accent,#b99a56)}
  `;
  document.head.append(style);
  anchor.before(nav);
 }
}

const entry=document.querySelector('.world-entry-static');
if(entry){
 const card=document.createElement('div');
 card.className='imc-section-plate';
 if(slug==='roadtohistory') card.classList.add('rth-section-plate');
 const heading=document.querySelector('.page-heading h1, main h1:not(.world-entry-static h1), #matchday .section-head h2');
 const directory=page.endsWith('/')||page.endsWith('/index.html');
 const primarySection=page.slice(base.length).split('/')[0];
 const labels={home:'Home',matchday:'Matchday',competitions:'Competizioni',managers:'Manager',clubs:'Club',nations:'Nations',transfers:'Transfers',players:'Player Codex',playercodex:'Player Codex',trophyroom:'Trophy Room'};
 const clubDirectory=clubPage&&document.querySelector('main #list');
 const isDirectory=clubDirectory||directory&&page.slice(base.length).replace(/index\.html$/,'').split('/').filter(Boolean).length===1;
 const update=()=>{
  const name=clubDirectory?'Club':isDirectory&&labels[primarySection]||heading?.childNodes[0]?.textContent?.trim()||document.title.split(/[|·]/)[0];
  card.textContent=name.replace(/\.$/,'').trim();
 };
 update();entry.after(card);
 document.body.classList.add('has-section-plate');
 if(heading){
  heading.classList.add('plate-original-title');
  if(heading.closest('.page-heading')&&isDirectory)heading.closest('.page-heading').classList.add('plate-original-heading');
  new MutationObserver(update).observe(heading,{childList:true,characterData:true,subtree:true});
 }
 if(isDirectory)document.body.classList.add('plate-directory');
}
if(!document.getElementById('nx-universal-nav')){
 const nav=document.createElement('nav');nav.id='nx-universal-nav';nav.setAttribute('aria-label','Navigazione '+world[0]);
 const active=home?'home':page.includes('/competitions/')?'cup':page.includes('/managers/')?'manager':'more';
 nav.innerHTML=[['Home','home',base+'home/'],['Competizioni','cup',base+'competitions/'],['World Center','club','/imc_campus/world_center/'],['Manager','manager',base+'managers/']].map(([label,id,url])=>'<a href="'+url+'"'+(id==='club'?' class="nx-clubhouse-center"':'')+(active===id?' aria-current="page"':'')+'><span class="nx-nav-icon">'+icons[id]+'</span><span>'+label+'</span></a>').join('')+'<button id="nx-universal-more" type="button" aria-haspopup="dialog" aria-controls="nx-universal-dialog" aria-expanded="false"><span class="nx-nav-icon">'+icons.more+'</span><span>Altro</span></button>';
 const dialog=document.createElement('dialog');dialog.id='nx-universal-dialog';dialog.setAttribute('aria-labelledby','nx-world-dialog-title');dialog.innerHTML='<div><h2 id="nx-world-dialog-title">'+world[0]+'</h2><button type="button" aria-label="Chiudi menu">×</button></div><section>'+links.map(([label,id,url])=>'<a href="'+url+'">'+label+'</a>').join('')+'</section>';
 if(slug==='roadtohistory')for(const [path,label]of [['rth-champions-league','Champions League'],['rth-europa-league','Europa League'],['rth-conference-league','Conference League'],['rth-club-world-cup','Club World Cup']]){const a=document.createElement('a');a.href=base+path+'/';a.textContent=label;dialog.querySelector('section').append(a);}
 document.body.append(nav,dialog);const more=nav.querySelector('button');more.onclick=()=>{dialog.showModal();more.setAttribute('aria-expanded','true')};dialog.querySelector('button').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{more.setAttribute('aria-expanded','false');more.focus()});dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
}
})();

(async function showManagerPortraits() {
  const cards = document.querySelector('#cards');
  if (!cards || !/\/managers\/(?:index\.html)?$/.test(location.pathname)) return;
  document.body.classList.add('manager-album');
  const heading = document.querySelector('.page-heading h1');
  const count = document.createElement('span');
  const summary = document.querySelector('#summary');
  heading.append(' ', count);
  const updateCount = () => {
    const match = summary.textContent.match(/^([0-9]+) manager/);
    count.textContent = match ? match[1] : '';
    summary.hidden = Boolean(match);
  };
  new MutationObserver(updateCount).observe(summary, {childList:true, subtree:true, characterData:true});
  updateCount();
  document.querySelector('[data-mode="active"]').textContent = 'Attivi';
  document.querySelector('#search').placeholder = 'Cerca manager o squadra';
  const response = await fetch('/clubhouse/data.php', {cache:'no-store'});
  if (!response.ok) return;
  const directory = await response.json();
  const portraits = new Map((directory.managers || []).map(manager => [
    manager.manager_id, manager.face_image_url || manager.bust_image_url
  ]));
  function addPortrait(card) {
    const id = new URL(card.href).searchParams.get('manager');
    const src = portraits.get(id);
    if (!src || card.querySelector('.imc-manager-portrait')) return;
    const url = new URL(src, location.origin);
    if (url.protocol !== 'https:') return;
    const photo = document.createElement('img');
    photo.className = 'imc-manager-portrait';
    photo.alt = '';
    photo.loading = 'lazy';
    photo.width = 76;
    photo.height = 76;
    photo.addEventListener('error', () => photo.remove(), {once:true});
    photo.src = url.href;
    card.prepend(photo);
  }
  function refresh() { cards.querySelectorAll('a.manager-card').forEach(addPortrait); }
  new MutationObserver(refresh).observe(cards, {childList:true});
  refresh();
})().catch(() => {});

;(()=>{if(document.querySelector('script[src*="/site-assets/names/display.js"]'))return;const s=document.createElement('script');s.src='/site-assets/names/display.js?v=1';document.head.append(s)})();

// Feed delle home dei mondi. Gli endpoint sono gli stessi delle rispettive sezioni.
(async function worldHomeFeed() {
 const root = document.getElementById('home-content');
 if (!root) return;
 const base = '/' + location.pathname.split('/')[1] + '/';

 const dashboard=document.createElement('section');
 dashboard.className='imc-home-dashboard';
 dashboard.setAttribute('aria-label','Risultati e calendario');
 const element=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!=null)e.textContent=value;return e;};
 const dashGrid=element('div','imc-home-dashboard-grid');
 dashboard.append(dashGrid);
 const worldAccent={roadtohistory:'#9c7836',halloffamers:'#865a2f',kickoff:'#2a684d',sensiblesocceracademy:'#244ab0',subbuteosuperleague:'#2b694e',worldleague:'#2c507c',masterleagueworld:'#673c7b',scudetto:'#28664c'};
 dashboard.style.setProperty('--home-accent',worldAccent[base.split('/')[1]]||'#253347');
 const cards={};
 for(const [key,title,href,action] of [
  ['results','Ultimi risultati',base+'matchday/','Tutti i risultati'],
  ['next','Prossime partite','#imc-home-upcoming','Tutte le prossime partite'],
  ['spot','In evidenza',base+'competitions/','Apri competizione']
 ]){
  const card=element('article','imc-home-card');
  if(key==='spot')card.classList.add('imc-home-spot');
  const body=element('div','imc-home-card-body','Caricamento…');
  const link=element('a','imc-home-card-action',action+' →');
  link.href=href;if(key==='spot')link.hidden=true;
  card.append(element('h2','imc-fixture-heading',title),body,link);dashGrid.append(card);cards[key]={body,link};
 }
 const dashStyle=document.createElement('style');dashStyle.textContent=`
 .imc-home-dashboard{box-sizing:border-box;width:min(100%,1120px);padding:0 12px;margin:16px auto 20px;font-family:Inter,sans-serif;color:var(--text,#192b43)}
 .imc-home-dashboard .imc-home-dashboard-title{font:800 clamp(18px,3vw,24px)/1.2 Inter,sans-serif;margin:0 0 10px;text-transform:none;letter-spacing:0}
 .imc-home-dashboard-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .imc-home-dashboard .imc-home-card{box-sizing:border-box;min-width:0;background:#fff;color:#192b43;border:1px solid #dce0e6;border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:6px;box-shadow:0 3px 10px #192b4309}
 .imc-home-dashboard .imc-home-card-body{font:550 13px/1.4 Inter,sans-serif;overflow-wrap:anywhere}
 .imc-home-dashboard .imc-home-card-body>small{display:block;color:#546277;margin:0 0 4px;font-size:12px}
 .imc-home-dashboard .imc-home-mini-match{display:grid;grid-template-columns:minmax(0,1fr) max-content minmax(0,1fr);gap:4px;align-items:center;padding:5px 0;border-bottom:1px solid #edf0f3;font-size:12px;line-height:1.25}
 .imc-home-dashboard .imc-home-mini-match strong{font-variant-numeric:tabular-nums;white-space:nowrap}
 .imc-home-dashboard .imc-home-mini-match span:last-child{text-align:right}
 .imc-home-dashboard .imc-home-card-action{margin-top:auto;color:#203a59;font:700 12px/1.4 Inter,sans-serif;text-decoration:underline;text-underline-offset:2px;min-height:36px;align-content:center}
 .imc-home-dashboard .imc-home-spot{grid-column:1/-1;border-left:3px solid var(--accent,#aa8841)}
 .imc-home-dashboard .imc-home-spot .imc-home-card-body strong{display:block}
 #imc-home-upcoming{scroll-margin-top:100px}
 .imc-home-calendar>summary{cursor:pointer;min-height:44px;display:flex;align-items:center;gap:8px;font:750 15px/1.3 Inter,sans-serif;padding:0 12px;background:#fff;color:#192b43;border:1px solid #dce0e6;border-radius:8px}
 .imc-home-calendar>summary::before{content:'+';font-size:20px;line-height:1}
 .imc-home-calendar[open]>summary::before{content:'−'}
 .imc-home-calendar .imc-home-calendar-content{margin-top:14px}
 @media(min-width:730px){.imc-home-dashboard-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.imc-home-dashboard .imc-home-spot{grid-column:1/-1}.imc-home-dashboard .imc-home-card{padding:14px}.imc-home-dashboard .imc-home-mini-match{font-size:13px}}
 @media(max-width:540px){.world-entry-static :is(.hero,.stadium-hero) img{max-height:180px;object-fit:contain;object-position:center}.imc-home-dashboard{margin:12px auto}.imc-home-dashboard .imc-home-card{padding:9px;gap:4px}.imc-home-dashboard .imc-home-card h3{font-size:14px}.imc-home-dashboard .imc-home-mini-match{font-size:11px}}

 .imc-home-dashboard{margin:18px auto 16px}
 .imc-home-dashboard .imc-home-card{border:1px solid #e4e9ef;border-top:3px solid var(--home-accent);border-radius:14px;box-shadow:0 6px 20px #192b430a;padding:14px;gap:8px}
 .imc-home-dashboard .imc-home-card-body>small{font-size:12px;color:#586579}
 .imc-home-dashboard .imc-home-mini-match{gap:7px;min-height:42px;padding:7px 0;font-size:12px}
 
 .imc-home-dashboard .imc-home-team{display:flex;align-items:center;gap:6px;min-width:0;font-weight:650;line-height:1.2}
 .imc-home-dashboard .imc-home-team-name{min-width:0;overflow-wrap:anywhere}
 .imc-home-dashboard .imc-home-team--away{flex-direction:row-reverse;text-align:right}
 .imc-home-dashboard .imc-home-crest{width:26px;height:26px;flex:0 0 26px;display:grid;place-items:center;position:relative;font-size:9px;font-weight:750;color:#64738a;background:#edf1f7;border-radius:6px}
 .imc-home-dashboard .imc-home-crest--flag{height:20px}
 .imc-home-dashboard .imc-home-crest img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain;object-position:center;background:#fff;border-radius:4px}
 .imc-home-dashboard .imc-home-spot{border-left:1px solid #e4e9ef;background:linear-gradient(150deg,#f3f6fa 0,#fff 68%)}
 .imc-home-dashboard .imc-home-spot .imc-home-event-title{color:#172944;font-size:14px;margin-bottom:4px}
 .imc-home-dashboard .imc-home-spot .imc-home-event-extra{margin-top:5px;font-weight:650;color:#354c65}
 .imc-home-dashboard .imc-home-card-action{color:#1b3d60;border-top:1px solid #eef0f3;text-decoration:none;padding-top:4px}
 .imc-home-dashboard .imc-home-card-action:is(:hover,:focus-visible){text-decoration:underline}
 @media(max-width:729px){.imc-home-dashboard-grid{grid-template-columns:minmax(0,1fr)}.imc-home-dashboard .imc-home-spot{grid-column:auto}.imc-home-dashboard .imc-home-card{padding:10px 12px;gap:5px}.imc-home-dashboard .imc-home-card-action{min-height:40px}}
 @media(prefers-reduced-motion:no-preference){html:has(#imc-home-upcoming:target){scroll-behavior:smooth}}
 
 `;document.head.append(dashStyle);
 const scheduleSource=read('matchday/data.php?mode=schedule&view=home');
 const fixtureSource=scheduleSource.then(data=>{
  const day=data.date;
  return data.rows.filter(r=>matchDay(r)===day).sort((a,b)=>String(a.match_time||'').localeCompare(String(b.match_time||''))).map(r=>({
   match:r,competition:r.competition_key,competitionName:r.competition_name,images:[r.home_logo_url,r.away_logo_url],day,title:r.home_name+' – '+r.away_name,
   detail:[r.match_time&&r.match_time.slice(0,5),r.competition_name].filter(Boolean).join(' · ')
  }));
 });
 const progressSource=read('competitions/progress.php');
 const resultSource=read('matchday/data.php?mode=results&view=home');
 const cardUnavailable='Dati temporaneamente non disponibili.';
 const linkFor=(row,season)=>base+'competitions/view.html?'+new URLSearchParams({season:row.imc_season||season,competition:row.competition_key,group:row.competition_group});
 const isFinal=row=>{
  const phase=[row.turn?.label,row.turn?.number_label,row.turn?.phase_number_label,row.competition_round,row.competition_stage,row.round,row.stage].filter(Boolean).join(' ');
  return /(?:^|[^\p{L}])(?:finale|final)(?:[^\p{L}]|$)/iu.test(phase)&&!/(?:quarti|ottavi|sedicesimi)\s+di\s+finale|quarter[- ]?final|semi[- ]?final|andata/i.test(phase);
 };
 const dateLabel=day=>/^\d{4}-\d{2}-\d{2}$/.test(day||'')?day.split('-').reverse().join('/'):'';

 const team=(row,side)=>{
  const name=row[side+'_name']||'—';
  const unit=element('div','imc-home-team imc-home-team--'+side);
  const isNation=row.competition_group==='NATIONS';
  const crest=element('span','imc-home-crest'+(isNation?' imc-home-crest--flag':''),name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase());
  crest.setAttribute('aria-hidden','true');
  const src=row[side+'_logo_url'];
  if(src){
   try{
    const url=new URL(src,location.origin);
    if(url.protocol==='https:'){
     const img=element('img');img.alt='';img.src=url.href;img.decoding='async';img.loading='lazy';
     img.onerror=()=>img.remove();crest.append(img);
    }
   }catch{}
  }
  unit.append(crest,element('span','imc-home-team-name',name));
  return unit;
 };
 const mini=(row,display)=>{const e=element('div','imc-home-mini-match');e.append(team(row,'home'),element('strong',null,display),team(row,'away'));return e;};
 const matchDay=row=>String(row.match_date||'').slice(0,10);
 const roundFor=(row,league=false)=>{
  const t=row.turn||{};
  const clean=value=>String(value??'').trim();
  if(league)return clean(t.number_label||t.label);
  if(row.sm_action==='friendly')return '';
  const round=clean(row.competition_round||row.round),stage=clean(row.competition_stage);
  const label=clean(t.label),name=stage+' '+round;
  // A named round on the fixture is more precise than a turn shared by the whole date.
  const phases=[[/ottav|round of 16/i,'Ottavi di finale'],[/quart|quarter.?final/i,'Quarti di finale'],[/semifinal|semi[- ]final|semi[- ]finali/i,'Semifinali'],[/\bfinal(?:e|s)?\b/i,'Finale']];
  const named=phases.find(([pattern])=>pattern.test(name))||phases.find(([pattern])=>pattern.test(label));
  if(named){
   const leg=value=>/\b(?:andata|first leg)\b/i.test(value)?'Andata':/\b(?:ritorno|second leg)\b/i.test(value)?'Ritorno':'';
   return [named[1],leg(name)||leg(label)].filter(Boolean).join(' · ');
  }
  if(/\bgironi\b|group stage/i.test(label||stage)){
   if(label&&/\d/.test(label))return label;
   const groupNumber=round.match(/^(?:(?:giornata|turno|round|matchday)\s*)?(\d+)$/i)?.[1];
   const groupTurn=clean(t.phase_number_label)||(groupNumber?'Giornata '+groupNumber:'');
   return ['Gironi',groupTurn].filter(Boolean).join(' · ');
  }
  if(label&& !/^(?:turno|in corso|in programma)$/i.test(label))return label;
  const n=round.match(/^(?:(?:giornata|turno|round|matchday)\s*)?(\d+)$/i)?.[1];
  if(t.number_label||n)return clean(t.number_label||'Turno '+n);
  if(round&&!/^(?:turno|in corso|in programma)$/i.test(round))return round;
  return '';
 };
 const paintMatches=(key,data,empty,render)=>{
  const body=cards[key].body;if(!data.rows.length){body.textContent=empty;return;}
  const recent=key==='results';
  const byTime=(a,b)=>String(a.match_time||'').localeCompare(String(b.match_time||''));
  const recentDates=new Set((data.dates||[data.date]).slice(0,4));
  const allLeagues=new Map(),other=new Map();
  for(const row of data.rows){
   const league=row.sm_action==='league'&&row.competition_group==='DOMESTIC';
   const day=matchDay(row);
   if(!league&&!(recent?recentDates.has(day):day===data.date))continue;
   const groups=league?allLeagues:other;
   const identity=(row.competition_key||row.competition_name)+'|'+(league?(row.sm_division??''):day+'|'+roundFor(row));
   if(!groups.has(identity))groups.set(identity,[]);
   groups.get(identity).push(row);
  }
  const descriptors=[];
  if(recent){
   // Group by competition and date, not by competition alone.
   for(const rows of allLeagues.values()){
    const newest=rows.map(matchDay).sort().at(-1);
    const dates=new Set(rows.map(matchDay).filter(day=>recentDates.has(day)||day===newest));
    for(const day of dates){
     const shown=rows.filter(r=>matchDay(r)===day).sort((a,b)=>byTime(b,a)).slice(0,2);
     if(shown.length)descriptors.push({row:shown[0],day,shown,league:true});
    }
   }
  }else for(const rows of allLeagues.values()){
   const season=Math.max(...rows.map(r=>Number(r.imc_season)||0));
   const candidates=rows.filter(r=>(Number(r.imc_season)||0)===season);
   const dates=candidates.map(matchDay).sort();
   const day=recent?dates.at(-1):dates[0];
   const shown=candidates.filter(r=>matchDay(r)===day).sort(byTime).slice(0,2);
   if(shown.length)descriptors.push({row:shown[0],day,shown,league:true});
  }
  descriptors.sort((a,b)=>(Number(a.row.sm_division)||0)-(Number(b.row.sm_division)||0)||String(a.row.competition_name).localeCompare(String(b.row.competition_name),'it'));
  const groups=recent?[...other.values()]:[...other.values()].sort((a,b)=>byTime(a[0],b[0])).slice(0,3);
  for(const rows of groups){
   const shown=rows.sort(recent?(a,b)=>byTime(b,a):byTime).slice(0,2);
   descriptors.push({row:shown[0],day:matchDay(shown[0]),shown,league:false});
  }
  if(recent)descriptors.sort((a,b)=>b.day.localeCompare(a.day)||byTime(b.row,a.row));
  body.replaceChildren();
  if(!descriptors.length){body.textContent=empty;return;}
  for(const {row,day,shown,league} of descriptors){
   const section=element('section','imc-home-fixture-group');
   const label=row.competition_name||'Partite';
   const turn=roundFor(row,league);
   const sub=[dateLabel(day),turn].filter(Boolean).join(' · ');
   const head=element('header','imc-fixture-band');
   const title=element('h3');
   if(row.competition_key&&row.competition_group&&row.imc_season){const link=element('a',null,label);link.href=linkFor(row,row.imc_season)+'&tab='+(recent?'results':'schedule');title.append(link);}else title.textContent=label;
   head.append(title);
   if(sub)head.append(element('small',null,sub));
   section.append(head,...shown.map(render));body.append(section);
  }
 };
 scheduleSource.then(data=>paintMatches('next',data,'Nessuna partita in programma.',row=>mini(row,row.match_time?.slice(0,5)||'–'))).catch(()=>{cards.next.body.textContent=cardUnavailable;});
 resultSource.then(data=>paintMatches('results',data,'Nessun risultato disponibile.',row=>mini(row,row.home_score+'–'+row.away_score))).catch(()=>{cards.results.body.textContent=cardUnavailable;});
 Promise.allSettled([resultSource,progressSource]).then(([result,progress])=>{
  const localToday=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome'}).format(new Date());
  const finalDay=result.value?.date;
  const yesterday=new Date(localToday+'T12:00:00Z');yesterday.setUTCDate(yesterday.getUTCDate()-1);
  const recentFinal=finalDay>=yesterday.toISOString().slice(0,10)&&result.value?.rows.find(row=>matchDay(row)===finalDay&&isFinal(row));
  const spot=cards.spot;
  const highlight=(name,detail,href)=>{spot.body.replaceChildren(element('strong',null,name),element('small',null,detail));spot.link.href=href;spot.link.hidden=false;};
  if(recentFinal&&recentFinal.competition_key&&recentFinal.competition_group){

   const resultText=recentFinal.home_score+'–'+recentFinal.away_score;
   spot.body.replaceChildren(element('strong','imc-home-event-title',recentFinal.competition_name+' · Finale'),mini(recentFinal,resultText));
   if(recentFinal.penalty_home_score!=null&&recentFinal.penalty_away_score!=null){
    spot.body.append(element('small','imc-home-event-extra','Ai rigori '+recentFinal.penalty_home_score+'–'+recentFinal.penalty_away_score));
   }else if(recentFinal.aggregate_home_score!=null&&recentFinal.aggregate_away_score!=null){
    spot.body.append(element('small','imc-home-event-extra','Totale '+recentFinal.aggregate_home_score+'–'+recentFinal.aggregate_away_score));
   }
   spot.link.href=linkFor(recentFinal,recentFinal.imc_season);spot.link.hidden=false;
   return;
  }
  if(progress.status==='fulfilled'){
   const data=progress.value;
   const ranking={IMC:0,NATIONS:1,INTERNATIONAL:2,DOMESTIC:3};
   const next=data.rows.flatMap(row=>{
    const p=data.progress[row.competition_key];if(!p||p.complete||row.sm_action==='friendly')return [];
    return (p.calendar_turns||[p.next_turn]).filter(t=>t?.date&&t.date>=localToday).map(t=>({row,t}));
   }).sort((a,b)=>a.t.date.localeCompare(b.t.date)||((ranking[a.row.competition_group]??4)-(ranking[b.row.competition_group]??4)));
   const pick=next[0];
   if(pick){highlight(pick.row.nexus_view,[dateLabel(pick.t.date),pick.t.label||pick.t.number_label].filter(Boolean).join(' · '),linkFor(pick.row,data.season));return;}
  }
  spot.body.textContent=progress.status==='rejected'?cardUnavailable:'Nessun evento da evidenziare.';
 });

 const feed = document.createElement('div');
 feed.className = 'wrap imc-home-feed';
 const style=document.createElement('style');style.textContent='.imc-feed-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin:20px 0}.imc-feed-tabs button{font:600 14px Inter,sans-serif;padding:14px 3px;background:white;color:#253347;border:1px solid #ccc;border-radius:3px}.imc-feed-tabs button[aria-selected="true"]{background:#253347;color:white;border-bottom:3px solid #b49248}.imc-home-feed section[hidden]{display:none!important}.imc-home-feed section{background:white;padding:12px 16px;border:1px solid #ddd;border-radius:4px;margin-bottom:24px}.imc-home-feed li{display:flex;align-items:center;gap:12px;min-height:80px}.imc-feed-images{display:flex;align-items:center;gap:6px;flex-shrink:0}.imc-feed-images img{width:36px;height:42px;object-fit:contain}.imc-feed-images img.portrait{width:48px;height:58px;object-fit:cover;object-position:top}.imc-feed-copy{min-width:0;overflow-wrap:anywhere}.imc-feed-copy div{font-size:13px;color:#566174;margin-top:6px}.imc-feed-more{font:600 14px Inter,sans-serif;padding:10px 18px;margin-top:12px;background:white;border:1px solid #bbb}';style.textContent+='.imc-home-feed{font-family:Inter,sans-serif!important;font-size:14px!important}.imc-home-feed .imc-upcoming-date{font:600 15px/1.4 Inter,sans-serif!important;padding:12px 14px;background:#f5f5f2;border:1px solid #ddd;margin:0 0 14px}.imc-home-feed .imc-upcoming-competition{display:block!important;min-height:0;border:1px solid #d8d8d4;border-radius:3px;overflow:hidden;margin:0 0 14px;padding:0}.imc-home-feed .imc-upcoming-heading{font:700 15px/1.4 Inter,sans-serif!important;letter-spacing:0!important;text-transform:none!important;margin:0!important;padding:12px 14px;background:#f1f2ef;color:#253347!important;border-bottom:1px solid #ddd}.imc-home-feed .imc-upcoming-match{display:grid;grid-template-columns:minmax(0,1fr) 44px minmax(0,1fr);align-items:center;gap:8px;padding:14px 10px;min-height:110px;border-bottom:1px solid #eee}.imc-home-feed .imc-upcoming-match:last-child{border-bottom:0}.imc-upcoming-team{display:grid;justify-items:center;text-align:center;gap:5px;min-width:0}.imc-home-feed .imc-upcoming-team img{width:32px;height:32px;object-fit:contain}.imc-home-feed .imc-upcoming-team strong{font:600 14px/1.35 Inter,sans-serif!important;overflow-wrap:anywhere}.imc-home-feed .imc-upcoming-team small{font:400 12px/1.4 Inter,sans-serif!important;color:#596477}.imc-home-feed .imc-upcoming-time{font:600 12px/1.4 Inter,sans-serif!important;text-align:center}';document.head.append(style);
 const tabs=document.createElement('div');tabs.className='imc-feed-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Aggiornamenti del mondo');feed.append(tabs);
 root.prepend(feed);
 cards.next.link.addEventListener('click',()=>tabs.firstElementChild?.click());
 const calendar=element('details','imc-home-turns imc-home-calendar');
 const overview=element('div','imc-home-calendar-content');
 overview.id='imc-home-calendar-content';
 const calendarToggle=element('summary',null,'Vedi calendario');
 calendarToggle.setAttribute('aria-controls',overview.id);
 calendar.append(calendarToggle,overview);root.insertBefore(calendar,feed);root.prepend(dashboard);
 const turnsStyle=document.createElement('style');turnsStyle.textContent=`
 .imc-home-turns{font-family:Inter,sans-serif;margin:20px auto;padding:0 12px;max-width:1120px;color:#192b43}
 .imc-home-turns .imc-home-calendar-content>h2{font:750 19px/1.3 Inter,sans-serif;margin:0 0 18px}
 .imc-home-turns .imc-calendar-day{margin:0 0 22px}.imc-home-turns .imc-calendar-date{font:750 15px/1.3 Inter,sans-serif;margin:0 0 10px;padding:0 0 8px;border-bottom:1px solid #dce0e6;color:#192b43;text-transform:none;letter-spacing:0}
 .imc-home-turns .imc-turn-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch}
 .imc-home-turns article{--category:#2d587c;--category-bg:#edf4fa;min-width:0;padding:0;background:#fff;border:1px solid #dce0e6;border-radius:9px;overflow:hidden;box-shadow:0 2px 6px #192b4306}
 .imc-home-turns article[data-group=INTERNATIONAL]{--category:#65478d;--category-bg:#f2edfa}.imc-home-turns article[data-group=IMC]{--category:#956b19;--category-bg:#fbf4e3}.imc-home-turns article[data-group=NATIONS]{--category:#24644d;--category-bg:#eaf5ee}
 .imc-home-turns .imc-calendar-card-head{display:block;background:var(--category-bg);border-top:3px solid var(--category);padding:9px 7px;color:var(--category)}
 .imc-home-turns .imc-calendar-card-head small{display:block;font:650 9px/1.2 Inter,sans-serif;margin:0 0 4px}
 .imc-home-turns h3{font:750 12px/1.3 Inter,sans-serif;margin:0;overflow-wrap:anywhere;text-transform:none;letter-spacing:0}.imc-home-turns a{color:inherit;text-decoration:none}
 .imc-home-turns .imc-calendar-card-body{display:grid;gap:6px;padding:9px 7px;font:600 11px/1.35 Inter,sans-serif;overflow-wrap:anywhere}
 .imc-home-turns .imc-calendar-card-body small{font:400 10px/1.3 Inter,sans-serif;color:#5b697c}
 .imc-home-turns .imc-turn-divisions{display:block;border-top:1px solid #edf0f3;padding-top:6px;font:400 9px/1.4 Inter,sans-serif;color:#5b697c}
 @media(min-width:700px){.imc-home-turns .imc-turn-grid{gap:12px}.imc-home-turns h3{font-size:15px}.imc-home-turns .imc-calendar-card-head{padding:12px}.imc-home-turns .imc-calendar-card-body{font-size:13px;padding:12px}}
 `;document.head.append(turnsStyle);
 const renderCalendar=data=>{
  const heading=document.createElement('h2');heading.textContent='Calendario · Stagione '+data.season;overview.append(heading);
  const names={DOMESTIC:'Domestic',INTERNATIONAL:'International',IMC:'IMC',NATIONS:'Nations'},days=new Map();
  const calendarToday=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome'}).format(new Date());
  const competitionLink=row=>base+'competitions/view.html?'+new URLSearchParams({season:row.imc_season||data.season,competition:row.competition_key,group:row.competition_group});
  let domesticShown=false;
  for(const row of data.rows){
   const p=data.progress[row.competition_key];if(!p||p.complete||!names[row.competition_group])continue;
   const domestic=row.sm_action==='league'&&row.competition_group==='DOMESTIC';
   if(domestic&&domesticShown)continue;if(domestic)domesticShown=true;
   const turns=(p.calendar_turns||[p.next_turn]).filter(t=>t?.date&&t.date>=calendarToday);
   for(const t of turns.length?turns:[null]){
    const date=t?.date||'';if(!days.has(date))days.set(date,[]);days.get(date).push({row,p,t,domestic});
   }
  }
  for(const date of [...days.keys()].sort((a,b)=>a===''?1:b===''?-1:a.localeCompare(b))){
   const section=document.createElement('section');section.className='imc-calendar-day';section.dataset.date=date;
   const dateTitle=document.createElement('h2');dateTitle.className='imc-calendar-date';
   if(date){const time=document.createElement('time');time.dateTime=date;time.textContent=new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long'}).format(new Date(date+'T12:00:00'));dateTitle.append(time);}else dateTitle.textContent='Data da definire';
   const grid=document.createElement('div');grid.className='imc-turn-grid';section.append(dateTitle,grid);
   for(const {row,p,t,domestic} of days.get(date)){
    const card=document.createElement('article');card.dataset.competition=row.competition_key;card.dataset.group=row.competition_group;
    const head=document.createElement('header');head.className='imc-calendar-card-head';const category=document.createElement('small');category.textContent=names[row.competition_group];
    const title=document.createElement('h3'),link=document.createElement('a');link.href=domestic?base+'competitions/?group=DOMESTIC':competitionLink(row);link.textContent=domestic?'Leagues':row.nexus_view;title.append(link);head.append(category,title);
    const body=document.createElement('div');body.className='imc-calendar-card-body';const turn=document.createElement('strong');
    if(t?.phase){const phase=document.createElement('small');phase.className='imc-turn-phase';phase.textContent=t.phase;body.append(phase);}
    turn.textContent=t?[t.phase_number_label||t.number_label,t.phase==='Group Stage'?null:t.label].filter((v,i,a)=>v&&a.indexOf(v)===i&&!(v===t.label&&t.number_label?.startsWith(v+' di '))).join(' · ')||'Turno in programma':'In programma';body.append(turn);
    if(!t&&p.total_days){const count=document.createElement('small');count.textContent=p.played_days+' di '+p.total_days+' turni giocati';body.append(count);}
    if(domestic){const divisions=document.createElement('small');divisions.className='imc-turn-divisions';divisions.setAttribute('aria-label','Divisioni');divisions.textContent=data.rows.filter(r=>r.sm_action==='league'&&r.competition_group==='DOMESTIC').map(r=>r.nexus_view).join(' · ');body.append(divisions);}
    card.append(head,body);grid.append(card);
   }
   overview.append(section);
  }
  if(!days.size){const empty=document.createElement('p');empty.textContent='Nessun turno in programma.';overview.append(empty);}
 };
 let calendarStarted=false;
 calendar.addEventListener('toggle',()=>{
  calendarToggle.textContent=calendar.open?'Chiudi calendario':'Vedi calendario';
  if(!calendar.open||calendarStarted)return;
  calendarStarted=true;overview.textContent='Caricamento…';
  progressSource.then(data=>{overview.replaceChildren();renderCalendar(data);}).catch(()=>{overview.textContent='Calendario temporaneamente non disponibile.';});
 });
 const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Rome'}).format(new Date());
 const formatDate = day => day.split('-').reverse().join('/');
 async function read(path) {
   const response = await fetch(base + path, {cache:'no-store'});
   if (!response.ok) throw Error('HTTP ' + response.status);
   const data = await response.json();
   if (!data.ok) throw Error('Dati non disponibili');
   return data;
 }
 function fixtures(){return fixtureSource;}
 async function awards() {
   const data = await read('trophyroom/data.php');
   return data.rows.filter(r=>r.winner_name && r.won_date && r.won_date <= today).map(r=>({
     images:[r.winner_logo_url],portrait:r.winner_manager_photo_url,day:r.won_date,title:r.winner_name,detail:[r.nexus_view || r.trophy_type,r.winner_manager_name].filter(Boolean).join(' · ')
   }));
 }
 async function changes() {
   const response=await fetch('/site-assets/world-engine/events.php?world='+encodeURIComponent(location.pathname.split('/')[1]),{cache:'no-store'});
   if(!response.ok)throw Error('events');
   const data=await response.json();if(!data.ok)throw Error('events');return data.events;
 }
 async function section(label,source,empty,limit) {
   const box = document.createElement('section');
   const heading = document.createElement('h2');
   heading.textContent = label;
   const index=tabs.children.length;
   const tab=document.createElement('button');tab.type='button';tab.id='imc-feed-tab-'+index;tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(index===0));tab.tabIndex=index===0?0:-1;tab.textContent=label;
   box.id=index===0?'imc-home-upcoming':'imc-feed-panel-'+index;box.setAttribute('role','tabpanel');box.setAttribute('aria-labelledby',tab.id);tab.setAttribute('aria-controls',box.id);box.hidden=index!==0;
   tab.onclick=()=>{for(const button of tabs.children){const active=button===tab;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;document.getElementById(button.getAttribute('aria-controls')).hidden=!active;}};
   tab.onkeydown=e=>{const buttons=Array.from(tabs.children);let next;if(e.key==='ArrowRight')next=(index+1)%buttons.length;if(e.key==='ArrowLeft')next=(index+buttons.length-1)%buttons.length;if(e.key==='Home')next=0;if(e.key==='End')next=buttons.length-1;if(next!==undefined){e.preventDefault();buttons[next].click();buttons[next].focus();}};
   tabs.append(tab);feed.append(box);
   const status = document.createElement('p');
   status.textContent = 'Caricamento…';
   box.append(status);
   try {
     let events = await source();
     if (limit) events = events.sort((a,b)=>b.day.localeCompare(a.day)).slice(0,limit);
     if (!events.length) { status.textContent = empty; return; }
     const list = document.createElement('ul');
     list.style.cssText = 'list-style:none;padding:0;margin:0 0 1.5rem';
     for (const event of events) {
       const row = document.createElement('li');
       row.style.cssText = 'padding:.7rem 0;border-bottom:1px solid #ddd';
       const images=document.createElement('span');images.className='imc-feed-images';
       for(const [src,portrait] of [[event.portrait,true],...(event.images||[]).map(src=>[src,false])]){if(!src)continue;let url;try{url=new URL(src,location.origin)}catch{continue}if(url.protocol!=='https:')continue;const img=document.createElement('img');img.src=url.href;img.alt='';img.loading='lazy';if(portrait)img.className='portrait';img.onerror=()=>img.remove();images.append(img);}
       const copy=document.createElement('div');copy.className='imc-feed-copy';row.append(images,copy);
       const title = document.createElement('strong');
       title.textContent = event.title;
       const detail = document.createElement('div');
       detail.textContent = (source===fixtures ? event.detail.split(' · ')[0] : event.detail);
       copy.append(title,detail);
       if(source===fixtures){
         const match=event.match;
         row.replaceChildren();row.className='imc-upcoming-match';row.removeAttribute('style');
         for(const side of ['home','away']){
           const team=document.createElement('div');team.className='imc-upcoming-team';
           const logo=document.createElement('img');logo.alt='';logo.loading='lazy';
           if(match[side+'_logo_url']){logo.src=match[side+'_logo_url'];logo.onerror=()=>logo.remove();team.append(logo);}
           const name=document.createElement('strong');name.textContent=match[side+'_name'];
           const manager=document.createElement('small');manager.textContent=match[side+'_imc_manager_name']||'—';
           team.append(name,manager);row.append(team);
           if(side==='home'){const time=document.createElement('span');time.className='imc-upcoming-time';time.textContent=match.match_time?match.match_time.slice(0,5):'–';row.append(time);}
         }
         let group=Array.from(list.children).find(item=>item.dataset.competition===event.competition);
         if(!group){group=document.createElement('li');group.dataset.competition=event.competition;group.className='imc-upcoming-competition';const title=document.createElement('h3');title.textContent=event.competitionName;title.className='imc-upcoming-heading';const games=document.createElement('ul');games.style.cssText='list-style:none;padding:0;margin:0';group.append(title,games);list.append(group);}
         group.querySelector('ul').append(row);
       }else{
         let group=Array.from(list.children).find(item=>item.dataset.day===event.day);
         if(!group){group=document.createElement('li');group.dataset.day=event.day;group.style.cssText='display:block;min-height:0;padding:0;border:0';const date=document.createElement('div');date.className='imc-upcoming-date';date.textContent=formatDate(event.day);const entries=document.createElement('ul');entries.style.cssText='list-style:none;padding:0;margin:0 0 16px';group.append(date,entries);list.append(group);}
         group.querySelector('ul').append(row);
       }
     }
     let visible=events.length;
     const more=document.createElement('button');more.type='button';more.className='imc-feed-more';more.textContent='Carica altri';
     const paginate=()=>{Array.from(list.children).forEach((row,index)=>{row.hidden=index>=visible;row.style.display=index>=visible?'none':'';});more.hidden=visible>=events.length;};
     more.onclick=()=>{visible+=5;paginate();};paginate();status.replaceWith(list);box.append(more);if(source===fixtures){const date=document.createElement('div');date.className='imc-upcoming-date';date.textContent=formatDate(events[0].day);box.prepend(date);}
   } catch {
     status.textContent = 'Dati temporaneamente non disponibili.';
   }
 }
 await Promise.all([
   section('Prossime partite',fixtures,'Nessuna partita in programma.'),
   section('Trofei',awards,'Nessun trofeo assegnato.',10),
   section('Allenatori',changes,'Nessun cambio registrato.',10)
 ]);
})();
