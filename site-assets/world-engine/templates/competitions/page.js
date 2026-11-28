window.showLeaguePage=async function({world,base,competition,seasons,season}){
 const root=base.replace(/competitions\/$/,'');
 const oldMain=document.querySelector('main');
 const main=document.createElement('main');main.className='cup-wrap';
 const cover=document.querySelector('.world-entry-static img');
 const internationalArtwork=new Map([
  ['smfacup','smfa-champions.webp'],
  ['smfashield','smfa-shield.webp'],
  ['supercup','smfa-super-cup.webp']
 ]);
 const nationsArtwork=new Map([
  ['worldcup','world-cup.webp'],
  ['interqualifier','world-cup-qualifying.webp']
 ]);
 const artwork=competition.competition_group==='NATIONS'
  ?nationsArtwork.get(competition.sm_action)
  :competition.competition_group==='INTERNATIONAL'?internationalArtwork.get(competition.sm_action):null;
 const back=document.createElement('a');back.className='cup-back';back.href=base+'?'+new URLSearchParams({season,group:competition.competition_group});back.textContent='← Competizioni';
 const heading=document.createElement('h1');heading.textContent=competition.nexus_view;
 main.append(back);
 if(artwork){
  const img=new Image(2061,763);
  img.className='cup-banner';img.alt='';img.fetchPriority='high';
  img.src='/site-assets/world-engine/'+artwork;
  main.append(img);
 }else if(cover){
  const img=cover.cloneNode();img.className='cup-banner';img.removeAttribute('style');main.append(img);
 }
 cover?.parentElement.closest('.world-entry-static > *')?.remove();
 main.append(heading);main.insertAdjacentHTML('beforeend',"<div class=\"cup-context\"><label><span class=\"sr-only\">Stagione</span><select id=\"cup-season\"><option>Caricamento…</option></select></label><span id=\"cup-phase\" aria-live=\"polite\"></span></div><nav class=\"cup-tabs\" aria-label=\"Sezioni della competizione\"><button data-main-tab=\"overview\" aria-pressed=\"true\">Results</button><button data-main-tab=\"matches\" aria-pressed=\"false\">Schedule</button><button data-main-tab=\"table\" aria-pressed=\"false\">Standings</button><button data-main-tab=\"stats\" aria-pressed=\"false\">Stats</button></nav><div id=\"cup-view\" aria-live=\"polite\" aria-busy=\"true\"><p class=\"cup-empty\">Caricamento della competizione…</p></div><div class=\"cup-footer\"><span id=\"cup-updated\"></span><button id=\"refresh-cup\">Aggiorna ↻</button></div><dialog id=\"match-dialog\"><button id=\"close-match\" aria-label=\"Chiudi dettaglio\">×</button><div id=\"match-body\"></div></dialog>");
 for(let el=document.querySelector('.world-entry-static')?.nextElementSibling;el&&el!==oldMain;){const next=el.nextElementSibling;el.remove();el=next;}
 oldMain.replaceWith(main);document.title=competition.nexus_view;
 document.body.dataset.competition=competition.competition_key;
 window.leaguePage={name:competition.nexus_view,featuredArtwork:Boolean(artwork),isLeague:competition.sm_action==='league'||/\|IMC\|(risingstarsleague|nextgenleague)(\||$)/i.test(competition.competition_key),world,base:root,context:{seasons:seasons.map(imc_season=>({imc_season})),current_season:season}};
 for(const file of ['cup.css','road.css']){const link=document.createElement('link');link.rel='stylesheet';link.href='/site-assets/world-engine/'+file+'?v=engine2';document.head.append(link);}
 window.IMCStartCompetition();
};