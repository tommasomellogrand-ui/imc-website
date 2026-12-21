'use strict'
const stage=$('#stage'),modal=$('#modal'),sound=$('#sound'),parents=$('#parents')
const enc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const btn=(id,label,cls='plain',extra='')=>`<button type="button" class="${cls}" data-go="${id}" ${extra}>${label}</button>`
const title=s=>'<h2>'+s+'</h2>'
const action=(text,extra='')=>'<button class="gold" type="submit" '+extra+'>'+text+'</button>'
const input=(label,key,opt='')=>`<label>${label}<input name="${key}" ${opt}></label>`
const pinField=()=>input('PIN genitore','pin','required type="password" autocapitalize="off" spellcheck="false" autocomplete="off"')
const nameRules='maxlength="32" autocomplete="off"'
let data,me,voice=true,busy=false,msgTimer,voiceLine='',day,step,replay,errors,help,mode='menu',newAvatar,profileDraft,dragonName='',started=false
function msg(t){const n=$('#notice');n.textContent=t;clearTimeout(msgTimer);msgTimer=setTimeout(()=>n.textContent='',4500)}
function stop(){if(window.speechSynthesis)window.speechSynthesis.cancel()}
function say(t,explicit=false){
 stop();voiceLine=t
 if(!voice&&!explicit)return
 if(!window.speechSynthesis){if(explicit)msg('Voce non disponibile su questo browser.');return}
 let u=new SpeechSynthesisUtterance(t);u.lang='it-IT';u.rate=.88;u.pitch=1.05
 const voices=speechSynthesis.getVoices(),italian=voices.find(v=>v.lang.startsWith('it')&&v.localService)||voices.find(v=>v.lang.startsWith('it'))
 if(italian)u.voice=italian
 u.onerror=e=>{if(explicit&&!['canceled','interrupted'].includes(e.error))msg('Voce italiana non disponibile sul dispositivo.')}
 speechSynthesis.speak(u)
}
function soundIcon(){sound.innerHTML=icon(voice?'sound':'mute');sound.setAttribute('aria-label',voice?'Disattiva voce':'Attiva voce')}
soundIcon();sound.onclick=()=>{voice=!voice;soundIcon();if(voice)say(voiceLine||'Voce attiva.',true);else stop()}
parents.innerHTML=icon('parent')+'<span>Genitori</span>'
parents.onclick=()=>{if(!busy&&data)data.family?gate():auth('login')}
$('#home').onclick=()=>{if(data&&!busy){if(modal.open)modal.close();hub()}}
function show(html,cls=''){
 clearTimed()
 stop();voiceLine='';document.body.dataset.screen=cls;stage.className=cls;stage.innerHTML=html;scrollTo(0,0)
}
function dialog(html){
 stop();modal.innerHTML=btn('close',icon('close'),'close','aria-label="Chiudi"')+html+'<p class="error" role="alert"></p>'
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function error(t){
 const note=modal.querySelector('.friendFeedback')
 if(note&&modal.open){note.textContent=t;note.scrollIntoView({block:'center'});return}
 if(modal.open&&modal.querySelector('.error'))modal.querySelector('.error').textContent=t;else msg(t)}
async function call(op,body={}){
 if(busy)return false
 busy=true;document.body.setAttribute('aria-busy','true')
 try{
  const r=await fetch('/kids/api.php',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-Kids':'1'},body:JSON.stringify({op,world:active,token:data?.token,id:me?.id,version:me?.version,...body}),signal:AbortSignal.timeout?AbortSignal.timeout(18000):undefined})
  const v=await r.json()
  if(!r.ok||v.error){
   if((op==='friends'||op==='kit')&&r.status===403){gate();error(v.error);return false}
   if(r.status===401||r.status===409){if(modal.open)modal.close();show('<div class="panel">'+title('Riprendi il gioco')+'<p>'+enc(v.error)+'</p>'+btn('reload','Ricarica','gold')+'</div>');return false}
   throw Error(v.error||'Riprova tra poco.')
  }
  if(op==='prepareChild'||op==='reminder'||op==='play'||op==='friends'||op==='enter'||(op==='timed'&&body.action==='brief'))return v
  const {briefs,access,adultName:owner,...publicData}=v
  data=publicData;select(data.profiles.find(p=>p.id===me?.id),active);return access?{briefs,access,owner}:briefs||true
 }catch(e){error(e.name==='Error'?e.message:'Collegamento interrotto. Riprova o ricarica la pagina.');return false}
 finally{busy=false;document.body.removeAttribute('aria-busy')}
}
const score=p=>awards.slice(0,p.state.day).reduce((a,b)=>a+b,0)
function route(done=0){
 return '<nav aria-label="Le sette missioni">'+many(7,i=>btn('day:'+i,(i<done?seals[i]:i+1)+(i<done?'<small>'+icon('tick')+'</small>':i>done||i===done&&me?.locked?'<small>'+icon('lock')+'</small>':''),'day '+(i<done?'won':i===done?'here':''),'aria-label="Giorno '+(i+1)+(me?.catalog[i]?' · '+me.catalog[i][0]:' · Missione segreta')+'"'))+'</nav>'
}
function welcome(){
 show(`<div class="welcomeScene">
 <div class="welcomeTools">${btn('learn',icon('help')+' Come si gioca','glass learn')}</div>
 <div class="welcomeLogo"><div>${icon('star')} Benvenuti a ${icon('star')}</div>
 <h1>Build<strong>Land</strong></h1></div>
 <div class="travelLine">Scegli un mondo.<br>Costruiscilo con i tuoi mattoncini!</div>
 <img class="welcomeArt" fetchpriority="high" src="/kids/welcome.webp" alt="Sette piccoli esploratori con un mattoncino rosso, tra un castello e un dinosauro.">
 <div class="welcomeBase">
 <div class="welcomeButtons">${btn('login',icon('play')+' Ho già un account','brickBtn enter')}${btn('register',icon('parent')+' Registrati','brickBtn signUp')}</div>
 <p>Un’avventura al giorno, insieme ai genitori.</p>
 </div></div>`,'welcome')
}
function guide(){
 dialog(title('Impariamo giocando')+`<div class="guide">
 <section><b>1. Scegliete un mondo</b>Un genitore crea l’account e sceglie le avventure. Insieme inventate un avatar e ottenete il passaporto BuildLand.</section>
 <section><b>2. Costruite insieme</b>Usate i mattoncini che avete a casa. Un adulto legge ogni passaggio e aiuta il bambino a contare, comporre parole e ricordare sequenze.</section>
 <section><b>3. Scoprite la sorpresa</b>Al termine della missione, passate lo schermo al genitore. Solo lui può usare il PIN per leggere e raccontare cosa succederà domani.</section>
 </div>${btn('register','Registrati','gold')}<div>${btn('login','Ho già un account')}</div>`)
}
function home(){
 mode='menu'
 if(!data.family)return welcome()
 if(!me)return picker()
 if(!active)return portal()
 const d=me.state.day
 show(`<div class="panel map"><div class="strip">${btn('hub','I miei mondi')}<b>${score(me)} XP</b></div>
 <div class="pair">${toy(me.avatar,active)}${active==='ninja'?dragon:badge(active)}</div>
 <div class="kicker">${enc(me.first)} · ${realms[active].name}${me.trial?' · Prova':''}</div>
 ${title(d===7?realms[active].final:me.locked?'Missione di oggi compiuta!':me.catalog[d][0])}
 <p>${d===7?'Hai raccolto i sette sigilli!':('Giorno '+(d+1)+' di 7 · '+(me.locked?'Una sorpresa per domani':(me.state.step?'Prova '+(me.state.step+1)+' di '+me.catalog[d][4]:(d===6?'40–60 minuti':'20–30 minuti'))))}</p>
 ${route(d)}
 ${me.locked?'<p>'+invitation+'</p>'+passButton()+'<div>'+btn('day:'+(d-1),'Rigioca la missione')+'</div>':btn(d===7?'book':'day:'+d,icon('play')+(d===7?'I miei tesori':me.state.step?'Continua':'Gioca'),'gold')}
 <div class="row">${btn('edit','Il mio avatar')}${btn('book','I miei tesori')}</div></div>`)
}
let adultName='',reminderKey='',revealTimer
const figureTypes={minifigure:'Un omino LEGO',doll:'Una mini-doll LEGO',duploFigure:'Un personaggio LEGO DUPLO'}
function kitForm(edit=false){
 const options=edit?data.kit||[]:[]
 const checks=entries=>'<div class="binChecks">'+entries.map(([key,label])=>`<label><input type="checkbox" name="kit" value="${enc(key)}" ${options.includes(key)?'checked':''}>${enc(label)}</label>`).join('')+'</div>'
 const boxes=[
  ['Mattoncini',[['classic','Classici'],['duplo','DUPLO'],['technic','Technic']]],
  ['Pezzi e materiali',[['base','Basi'],['long','Pezzi lunghi'],['wheels','Ruote'],['hinges','Snodi e cerniere'],['paper','Carta e matita']]],
  ['Personaggi',[['minifigure','Omini'],['doll','Mini-doll'],['duploFigure','Figure DUPLO'],['animals','Animali']]]
 ]
 return `<details class="brickBox" ${edit?'open':''}><summary>Quali LEGO avete a casa?</summary>
  <p>Vale per tutti i bambini. Puoi completare la lista anche più tardi in Genitori → Account.</p>
  ${boxes.map(([label,entries])=>'<b>'+label+'</b>'+checks(entries)).join('')}
  <label>Quanti personaggi LEGO avete?
  <select name="quantity"><option value="">Da verificare</option>${[0,1,2,3,4,5].map(i=>'<option value="qty'+i+'" '+(options.includes('qty'+i)?'selected':'')+'>'+(i===5?'5 o più':i)+'</option>').join('')}</select></label>
  <b>Set e personaggi dei mondi</b><p>Apri un mondo e spunta solo le figure che possedete davvero.</p>
  ${Object.keys(doors).map(k=>`<details><summary>${doors[k].name}</summary>${checks([[k,'Abbiamo un set'],...(data.figures?.[k]||[]).map(name=>[name,name])])}</details>`).join('')}
 </details>`
}
function readKit(f){
 const fd=new FormData(f),kit=fd.getAll('kit'),qty=fd.get('quantity')
 if(qty)kit.push(qty)
 return kit
}
function adultFields(edit=false){
 return input('Nome del genitore · facoltativo','first',nameRules+' autocomplete="given-name" value="'+enc(edit?adultName:'')+'"')+kitForm(edit)
}
function auth(op){
 const reg=op==='register'
 dialog(title(reg?'Crea un account':'Accedi')+`<p>${reg?'Un solo account genitore per tutti i bambini. Ogni profilo avrà il suo passaporto.':'Entra con l’email del genitore.'}</p>
 <form data-form="${op}">${input('Email del genitore','email','required type="email" autocomplete="username" maxlength="254"')}${input('Password','pass','required type="password" autocomplete="'+(reg?'new':'current')+'-password"')}
 ${reg?pinField()+'<p class="formHint">Il PIN apre l’area genitori. Puoi usare anche lettere e simboli. Scegli due segreti lunghi e diversi.</p>'+adultFields()+'<label class="check"><input type="checkbox" required name="adult"> Sono il genitore o tutore e autorizzo la creazione dei profili.</label><p class="formHint">Riceverai per email un link monouso per vedere password e PIN entro 15 minuti in questo browser.</p>':''}
 ${action(reg?'Crea account':'Accedi')}</form>
 ${btn(reg?'login':'register',reg?'Ho già un account':'Crea un account')}
 <details><summary>Dati e accesso</summary><p>Conserva password e PIN. Il promemoria funziona solo durante la prima sessione. Account, dotazione di famiglia e progressi sono salvati sul server. Gli amici vedono solo il nome del profilo e l’avatar. Per eliminare i dati apri Genitori → Account.</p></details>`)
}
function picker(){
 lobbyPage='passport'
 select(null)
 show(`<div class="panel chooseFamily">${title(data.profiles.length?'Chi gioca?':'Crea il primo profilo')}
 <div class="profiles">${data.profiles.map(p=>btn('pick:'+p.id,toy(p.avatar)+'<b>'+enc(p.first)+'</b><small>Livello '+p.passport.level+'</small>','choice')).join('')}</div>
 ${data.profiles.length<10?btn('newChild',icon('lock')+' Aggiungi un bambino','gold'):''}
 <p>Ogni bambino ha il suo avatar, i suoi amici e i suoi progressi.</p>${btn('logout','Esci dall’account')}</div>`,'profileStage')
}
function newProfileReady(){
 leaveDoors()
 if(data.profiles.length>1)return picker()
 const name=enc(me.first)
 home()
 dialog(title('Il passaporto è pronto!')+'<p>Puoi creare un altro profilo con lo stesso account.</p><div class="profileNext">'+btn('close','Gioca con '+name,'gold')+btn('newChild',icon('lock')+' Aggiungi un altro bambino','addSibling')+'</div>')
}
function reminderPrompt(key){
 if(!data.family)return dialog(title('Promemoria di registrazione')+'<p>Apri il link nello stesso browser usato per registrarti, entro 15 minuti e prima di uscire dall’account.</p>')
 reminderKey=key
 dialog('<section data-private>'+title('Promemoria del genitore')+'<p>Assicurati che solo tu possa leggere lo schermo. Puoi aprire il promemoria una volta sola.</p>'+btn('showSecrets','Mostra password e PIN','gold')+'</section>')
}
async function showSecrets(){
 if(!reminderKey)return
 const token=reminderKey
 const out=await call('reminder',{key:token})
 if(!out||!modal.open||document.hidden||reminderKey!==token)return
 reminderKey=''
 dialog('<section data-private class="reminderBox">'+title('Solo per il genitore')+
  '<p>La schermata si chiuderà tra 45 secondi.</p><b>Password</b><pre>'+enc(out.values[0])+'</pre><b>PIN genitore</b><pre>'+enc(out.values[1])+'</pre>'+btn('close','Nascondi subito','gold')+'</section>')
 revealTimer=setTimeout(()=>{if(modal.querySelector('.reminderBox'))conceal()},45000)
}
function reminderLink(){
 const m=location.hash.match(/^#promemoria=([a-f0-9]{64})$/)
 if(!m)return ''
 history.replaceState(history.state,'',location.pathname+location.search)
 return m[1]
}
window.addEventListener('hashchange',()=>{const key=reminderLink();if(key&&data)reminderPrompt(key)})

function add(){
 const delivery=data.welcomeSent===undefined?'':data.welcomeSent?'Controlla la posta. Apri il promemoria in questo browser entro 15 minuti.':'Invio email non riuscito. L’account è attivo. Conserva la password e il PIN.'
 delete data.welcomeSent
 dialog((delivery?'<p class="mailStatus">'+delivery+'</p>':'')+'<div class="kicker">Area genitori</div>'+title('Nuovo profilo')+'<p>Gli altri genitori vedranno solo il nome del profilo e l’avatar. Puoi usare un soprannome.</p><form data-form="add">'+input('Nome del profilo','first','required '+nameRules)+input('Cognome · facoltativo','surname',nameRules)+input('Data di nascita · facoltativa','birth_date','type="date" max="'+new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome'}).format(new Date())+'"')+'<h3>Scegli uno o più mondi</h3>'+worldPicks()+pinField()+'<label class="check"><input name="trial" type="checkbox"> Modalità prova. Il genitore può anticipare ogni nuova missione con il PIN.</label>'+action('Crea il tuo avatar')+'</form>')
}
let familyAccess='',selectedChild=0,friendData=null,friendFilter='',parentTab='friends'
function gate(){
 clearBriefs()
 dialog(`<div class="parentGate"><span class="lockMark">${icon('lock')}</span>${title('Area genitori')}
 <p>Collega gli amici, scegli i mondi e scopri la missione di domani.</p>
 <form data-form="gate">${pinField()}${action('Entra nell’area genitori')}</form>
 ${btn('close','Torna al gioco')}</div>`)
}
function familyPanel(content){
 const tabs=data.profiles.length?[['friends','Amici'],['games','Avventure'],['settings','Account']]:[['settings','Account']]
 const profiles=data.profiles.map(p=>{
  const n=friendData?.pending?.[p.id]||0
  return btn('childPanel:'+p.id,toy(p.avatar)+'<span>'+enc(p.first)+(n?' · '+n+(+n===1?' richiesta':' richieste'):'')+'</span>','childButton','aria-pressed="'+(p.id===selectedChild)+'"')
 }).join('')
 dialog(`<div class="familyPanel" data-private>
 <div class="familyHeading">${icon('lock')} Area genitori</div>
 ${profiles?'<div class="childBar" role="group" aria-label="Seleziona il profilo">'+profiles+'</div>':''}
 <div class="parentTabs">${tabs.map(([key,label])=>btn('parentTab:'+key,label,'pt','aria-pressed="'+(key===parentTab)+'"')).join('')}</div>
 <div class="familyBody">${content}</div></div>`)
}
function activeChild(){return data.profiles.find(p=>p.id===selectedChild)}
async function dashboard(tab=parentTab){
 parentTab=tab
 const p=activeChild()
 if(!p)parentTab='settings'
 if(parentTab==='settings')return familyPanel(`<h3>La mia famiglia</h3>${p?'':'<p>Crea il primo profilo e scegli i mondi per il tuo bambino.</p>'}<div class="familySettings">
 ${data.profiles.length<10?btn('add','+ Aggiungi un bambino','primary'):''}</div>
 <form data-form="kit" class="kitEdit">${adultFields(true)}<button class="primary" type="submit">Salva dati di famiglia</button></form>
 <div class="familySettings">${btn('logout','Esci dall’account')}${btn('delete','Elimina account','danger')}</div>`)
 if(tab==='games')return familyPanel(`<div class="familyTitle"><h3>Avventure di ${enc(p.first)}</h3>${btn('configure:'+p.id,'Scegli mondi','primary')}</div>
 ${p.worlds.map(k=>'<section class="familyCard"><h3>'+doors[k].name+'</h3>Missioni a tempo · '+timedText(p,k)+(k==='ninjago'?stormReport(p.id):'')+'</section>').join('')}
 ${btn('trial:'+p.id,p.trial?'Attiva calendario giornaliero':'Attiva modalità prova')}`)
 if(!friendData)familyPanel('<p role="status">Cerco i profili…</p>'+btn('link:list','Aggiorna'))
 await friendship('list')
}
async function friendship(action,params={}){
 if(!familyAccess||!activeChild())return gate()
 const key=familyAccess
 const out=await call('friends',{action,id:selectedChild,access:key,search:friendFilter,page:String(friendData?.page||0),...params})
 if(!out||!modal.open||document.hidden||key!==familyAccess)return
 friendData=out
 const child=activeChild()
 child.friends=out.links.filter(l=>l.kind==='friends').map(({name,avatar})=>({name,avatar}))
 if(me?.id===child.id&&stage.querySelector('.passportFriends')){
  me.friends=child.friends
  stage.querySelector('.passportFriends').innerHTML=passportFriends()
 }
 const messages={send:'Richiesta inviata. In attesa dell’altro genitore.',accept:'Amicizia confermata.',reject:'Richiesta rifiutata.',remove:'Amicizia rimossa.',cancel:'Richiesta annullata.',show:'Profilo visibile nell’elenco.'}
 renderFriends(messages[action]||'')
}
function renderFriends(message=''){
 const p=activeChild(),{listed,links,directory,total,page}=friendData
 const sections=[['received','Richieste ricevute'],['friends','Amici'],['sent','Richieste inviate']]
 const linkButton=(act,id,label,cls='secondary')=>btn('link:'+act+':'+id,label,cls)
 const person=child=>'<span class="friendPerson">'+toy(child.avatar)+'<span>'+enc(child.name)+'</span></span>'
 function group(kind,label){
  const list=links.filter(l=>l.kind===kind)
  if(!list.length)return ''
  return '<section class="familyCard"><h3>'+label+' ('+list.length+')</h3>'+list.map(l=>
   '<div class="friendRow">'+person(l)+'<span class="decide">'+(kind==='received'?
    linkButton('accept',l.ref,'Accetta','primary')+linkButton('reject',l.ref,'Rifiuta'):
    kind==='sent'?linkButton('cancel',l.ref,'Annulla'):btn('unlink:'+l.ref,'Rimuovi','secondary'))+'</span></div>').join('')+'</section>'
 }
 const listing=directory.map((child,i)=>{
  const link=links.find(l=>l.target===child.target)
  const status=link?'<span class="friendStatus">'+({friends:'Amici',sent:'In attesa',received:'Da accettare'})[link.kind]+'</span>':btn('request:'+i,'Invia richiesta','primary')
  return '<div class="friendRow">'+person(child)+status+'</div>'
 }).join('')
 const pages=Math.ceil(total/20)
 familyPanel(`<div class="familyTitle"><h3>Amici di ${enc(p.first)}</h3>${btn('link:list','Aggiorna','secondary')}</div>
 ${!listed?'<p class="friendNote">Questo profilo era stato nascosto. '+btn('link:show','Mostra nell’elenco','secondary')+'</p>':''}
 <div role="status" class="friendFeedback">${enc(message)}</div>
 ${group(...sections[0])}
 <section class="familyCard directory"><h3>Tutti i bambini <small>(${total})</small></h3>
 <p class="friendNote">Scegli un bambino e invia la richiesta. L’altro genitore può accettarla o rifiutarla.</p>
 <form data-form="searchFriends"><input type="search" name="search" aria-label="Cerca per nome" maxlength="60" placeholder="Cerca per nome" value="${enc(friendFilter)}"><button type="submit" class="secondary">Cerca</button></form>
 ${friendFilter?btn('allFriends','Mostra tutti','secondary'):''}
 ${listing||'<p class="friendNote">'+(friendFilter?'Nessun risultato. Controlla il nome.':'Non ci sono ancora profili di altre famiglie.')+'</p>'}
 ${pages>1?'<div class="row">'+(page?btn('page:'+(page-1),'Indietro','secondary'):'')+' '+(page+1)+' / '+pages+' '+(page<pages-1?btn('page:'+(page+1),'Avanti','secondary'):'')+'</div>':''}
 </section>
 ${group(...sections[1])}
 ${group(...sections[2])}
 ${btn('close','Torna al gioco','secondary')}`)
}
const invitation='Mostra a un genitore quello che hai costruito. Passagli il dispositivo. Solo lui può raccontarti cosa farai domani!'
const passButton=()=>btn('handoff',icon('lock')+' Passa al genitore','gold')
let privateBriefs={},lesson=null,privacyTimer
function clearBriefs(){
 adultName='';familyAccess='';selectedChild=0;friendData=null;friendFilter='';privateBriefs={};clearTimeout(privacyTimer)
}
modal.addEventListener('close',()=>{
 if(!modal.open&&modal.querySelector('.stepReview')){stop();voiceLine=''}
 if(!modal.open){clearTimeout(revealTimer);reminderKey='';clearBriefs();modal.replaceChildren()}
})
function conceal(){
 if(modal.open&&modal.querySelector('[data-private]')){
  modal.replaceChildren();modal.close()
 }
 clearBriefs()
}
window.addEventListener('pagehide',conceal)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){conceal();return}
 if(mode==='timed'&&timedSession?.run)timedClock()
 if(!busy&&me&&stage.querySelector('.passportFriends')&&!modal.open){
  call('open').then(ok=>{
   const friends=stage.querySelector('.passportFriends')
   if(ok&&me&&friends)friends.innerHTML=passportFriends()
  })
 }
 if(!busy&&me?.locked&&mode==='menu'&&!modal.open)call('open').then(ok=>{if(ok&&mode==='menu'&&!modal.open)home()})
})
function passToParent(){
 clearBriefs();dialog(title('Per il genitore')+'<p>Prendi il dispositivo e tieni lo schermo rivolto verso di te. Leggerai in silenzio il messaggio per domani.</p><form data-form="handoff">'+pinField()+action('Leggi il messaggio')+'</form>'+btn('close','Più tardi'))
}
function reveal(id,k=active){
 const p=viewAs(data.profiles.find(x=>x.id===id),k),b=privateBriefs[id+'-'+k]
 if(!p||!b){modal.close();home();return}
 const line=b.lines[0].replaceAll('{nome}',p.first).replaceAll('{drago}',p.state.dragon||'il drago')
 dialog(`<div data-private class="parentNote">
 <div class="kicker">${realms[k].name} · Giorno ${b.day+1}</div>
 ${title(enc(b.title))}
 <h3>Da raccontare a ${enc(p.first)}</h3>
 <blockquote>«${enc(line)}»</blockquote>
 <h3>Da tenere a portata di mano</h3>
 <p>${enc(b.lines[1])}</p>
 ${btn('close','Nascondi il messaggio','gold')}
 ${b.ticket?btn('testNext:'+id+':'+k,'Avvia ora in modalità prova'):''}
 </div>`)
}
let active='',draft=null
const viewAs=(p,k)=>p&&k&&p.games[k]?{...p,...p.games[k]}:p
const styleWorld=k=>{
 document.body.dataset.world=k
 if(k){
 document.body.style.setProperty('--tint',realms[k].tint)
 document.body.style.setProperty('--deep',realms[k].bg)
 }
}
function select(p,k=''){
 active=p?.games[k]?k:''
 seals=realms[active]?.secret||''
 me=viewAs(p,active)
 styleWorld(active)
}
function hub(page='passport'){
 lobbyPage=page
 leaveDoors()
 select(data.profiles.find(p=>p.id===me?.id))
 profileDraft=null;draft=null
 home()
}
const doorPath=()=>location.pathname.match(/^\/kids\/buildland\/(ninjago|star-wars|harry-potter|friends|city)(?:\/(gioco-libero|missioni-a-tempo|storia|multiplayer))?\/?$/)
const doorURL=(world,section='')=>'/kids/buildland/'+world+'/'+(section?section+'/':'')
const sections={
 'gioco-libero':['Gioco Libero','Costruite a modo vostro','blocks'],
 'missioni-a-tempo':['Missioni a tempo','10 missioni da 30 minuti','clock'],
 storia:['Storia','Scoprite le avventure','pages'],
 multiplayer:['Multiplayer','Giocate con gli amici','team']
}
const modeSymbol=k=>'<span class="modeMark '+k+'">'+icon(k)+'</span>'
// The server determines what is unlocked and how much time is left.
// Only the countdown display runs locally, including after the screen sleeps.
let timedSession=null,timedTick=0
const phaseLabels=['Progettate','Costruite','Mettete alla prova','Giocate e migliorate']
const phaseMinutes=[5,15,5,5]
const timedCount=(p,k)=>p.timed?.[k]?.done||0
const timedText=(p,k)=>timedCount(p,k)+'/10'+(p.timed?.[k]?.inProgress?' · In corso':'')
function clearTimed(){
 clearInterval(timedTick)
 timedSession=null
}
function timedSeconds(){
 const {run,received}=timedSession
 return run.paused?run.left:Math.max(0,run.left-Math.max(0,Math.floor((Date.now()-received)/1000)))
}
const timedClockValue=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
function timedPhase(left){
 return left>1500?0:left>600?1:left>300?2:left>0?3:4
}
function showTwist(){
 const box=$('#timedTwist')
 if(!box||!timedSession)return
 box.classList.add('revealed')
 box.innerHTML='<b>Imprevisto!</b><p>'+enc(timedSession.twist)+'</p>'
}
async function requestTwist(ctx){
 if(ctx.waiting||busy||document.hidden||Date.now()<(ctx.retryAt||0))return
 ctx.waiting=true
 ctx.retryAt=Date.now()+15000
 const reply=await call('enter',{world:ctx.k,mode:'missioni-a-tempo'})
 ctx.waiting=false
 if(timedSession!==ctx)return
 if(reply?.timedPlay?.twist){
  ctx.twist=reply.timedPlay.twist
  showTwist()
  if(!modal.open)say('Imprevisto! '+ctx.twist)
 }else if($('#timedTwist')){
  $('#timedTwist').innerHTML='Ricollegatevi per scoprire l’imprevisto. '+btn('fp:retry','Riprova')
 }
}
function timedClock(){
 if(!timedSession?.run||!$('#timedTime'))return
 const t=timedSeconds(),phase=timedPhase(t)
 $('#timedTime').textContent=timedClockValue(t)
 $('#timedProgress').value=timedSession.duration-t
 if(timedSession.isStorm)return stormClock(timedSession,t)
 if(t<=600&&!timedSession.twist)requestTwist(timedSession)
 if(timedSession.phase===phase)return
 timedSession.phase=phase
 stage.querySelectorAll('.fpStep').forEach((el,i)=>{
  el.classList.toggle('isNow',phase===i)
  el.classList.toggle('isPast',i<phase)
 })
 $('#timedPhase').textContent=t?(timedSession.run.paused?'In pausa':phaseLabels[phase]):'Tempo completato'
 if(!t){
  clearInterval(timedTick)
  $('#timedControl').innerHTML=btn('fp:confirm',icon('lock')+' Conferma con PIN','gold')
  $('#timedTip').textContent='Mostra la costruzione all’adulto. Potete rifinirla prima di confermare.'
 }
}
// The pilot uses the existing profile, timed session and speech controls.
const stormBands=['3–4 anni','5–6 anni','7–8 anni']
function stormReport(id){
 const reports=privateBriefs['storm'+id]
 if(!reports?.length)return ''
 const last=reports[reports.length-1],prev=reports[0]
 const total=(r,k)=>Object.values(r.stats).reduce((a,b)=>a+b[k],0)
 const change=total(last,'first')-total(prev,'first')
 return `<details class="stormReport"><summary>La tempesta sul monte · ${stormBands[last.band]}</summary>
 <p>${total(last,'total')} attività, incluso il disegno. ${total(last,'first')-1} su 16 risposte al primo tentativo.
 ${reports.length>1&&prev.band===last.band?'Rispetto alla volta precedente '+(change>0?'+':'')+change+'.':''}</p>
 ${Object.entries(last.stats).map(([name,s])=>`<p><b>${enc(name)}</b> · ${timedClockValue(s.seconds)}<br>${name==='Disegno'?'Progetto completato':s.first+'/'+s.total+' al primo tentativo · Errori '+s.errors+' · Indizi '+s.hints}</p>`).join('')}
 <small>I tempi includono la lettura, escludono le pause e si fermano allo zero.</small></details>`
}
function chooseFigure(k,wanted=''){
 const kit=data.kit||[],all=data.figures||{}
 const names=[...(all[k]||[]),...Object.values(all).flat(),...Object.keys(figureTypes)]
 return (wanted&&kit.includes(wanted)?wanted:names.find(name=>kit.includes(name)))||''
}
function figureName(key){return figureTypes[key]||key}
function figureInfo(k,wanted,run){
 const chosen=run?.figure||chooseFigure(k,wanted)
 const caption=wanted&&chosen&&chosen!==wanted?'Alternativa LEGO':'Personaggio LEGO'
 const note=!run&&!chosen?'Indicate il personaggio LEGO che avete in mano prima di iniziare.':
  chosen&&wanted&&chosen!==wanted?'Al posto di '+enc(wanted)+' usate '+enc(figureName(chosen))+'. Il compito resta lo stesso.':''
 return `<div class="fpFigure"><span>${caption}</span><b>${enc(figureName(chosen)||wanted||'Da scegliere')}</b></div>${note?'<p class="figureNote">'+note+'</p>':''}`
}
function physicalForm(k,wanted=''){
 const selected=chooseFigure(k,wanted)
 const options=list=>list.map(key=>'<option value="'+enc(key)+'" '+(key===selected?'selected':'')+'>'+enc(figureName(key))+'</option>').join('')
 const groups=Object.entries(data.figures||{}).map(([id,list])=>'<optgroup label="'+doors[id].name+'">'+options(list)+'</optgroup>').join('')
 return `<fieldset class="physicalForm"><legend>Il vostro personaggio LEGO</legend>
 <label>Scegliete la figura che avete davanti
 <select name="figure" required><option value="">Scegli un personaggio</option>${options(Object.keys(figureTypes))}${groups}</select></label>
 <label class="check"><input type="checkbox" required name="physical" value="yes"> Abbiamo qui il personaggio LEGO e i pezzi per costruire.</label></fieldset>`
}
function materials(k,n){
 const has=key=>data.kit?.includes(key)
 const part=({
  ninjago:['paper','long','base','hinges','long','base','long','base','hinges','long'],
  'star-wars':['base','base','long','hinges','base','hinges','long','long','hinges','base'],
  'harry-potter':['base','long','base','hinges','base','long','base','paper','wheels','base'],
  friends:['base','hinges','paper','base','wheels','base','hinges','long','hinges','base'],
  city:['base','long','base','wheels','long','long','wheels','wheels','hinges','base']
 })[k][n-1]
 const advice={
  wheels:['Ruote','Senza ruote fate scorrere il mezzo su una base piatta.'],
  base:['Basi','Senza base lavorate sul tavolo e unite i pezzi dal basso.'],
  hinges:['Snodi o cerniere','Senza snodi create una parte staccabile e spostatela a mano.'],
  long:['Pezzi lunghi','Se mancano pezzi lunghi unite i corti con un secondo strato sfalsato.'],
  paper:['Carta e matita',k==='ninjago'?'Procuratevi anche un foglio e una matita per disegnare.':'Usate pezzi colorati se non avete carta.']
 }[part]
 const base=has('classic')?'Usate i mattoncini classici.':has('duplo')?'Usate i DUPLO e adattate le misure alla figura.':has('technic')?'Scegliete travi e connettori per la struttura.':'Verificate di avere mattoncini adatti alla costruzione.'
 return '<p class="materialNote"><b>Prima di iniziare</b> '+base+' '+(has(part)?advice[0]+' in lista.':advice[1])+'</p>'
}
function freePlay(k){
 return '<p>Costruite insieme a un adulto, senza timer né punti. Il personaggio LEGO deve partecipare al gioco.</p>'+figureInfo(k,'',null)+
  '<form data-form="freePlay">'+physicalForm(k)+action('Iniziamo insieme')+'</form>'
}
const lifeBuilds=[
 ['Una casa per quattro','Quattro amici vanno a vivere insieme. Riuscite a sistemarli tutti sotto lo stesso tetto?',[
 'Mettete i quattro personaggi sul tavolo. Disegnate la pianta della casa con una fila di mattoncini e lasciate un varco per la porta.',
 'Costruite quattro letti lunghi almeno quanto i personaggi. Sistemate anche un tavolo al centro.',
 'Alzate i muri e provate a far passare ciascun personaggio dalla porta al suo letto. Contate quanti pezzi avete usato per il muro più lungo.',
 'Arriva un ospite! Preparate un quinto posto senza allargare la casa. Se avete quattro personaggi, uno interpreta anche l’ospite.']],
 ['Il ponte del quartiere','Due amici abitano su una riva e due sull’altra. Costruite un ponte per farli incontrare.',[
 'Segnate le due rive sul tavolo con due file di mattoncini. Mettete due personaggi su ogni riva.',
 'Create due piloni alti lo stesso numero di mattoncini. Costruite la strada unendo i pezzi con giunti sfalsati.',
 'Fate attraversare il ponte ai personaggi uno alla volta. Quanti riescono a stare sul ponte insieme?',
 'Due amici partono dai lati opposti. Aggiungete uno spazio per incrociarsi senza scendere dal ponte.']],
 ['Il mercato del sabato','Due venditori aprono il mercato e due clienti fanno la spesa.',[
 'Scegliete chi vende e chi compra. Costruite due banchi con un passaggio per i clienti.',
 'Preparate tre prodotti per banco usando mattoncini di colori o forme diverse.',
 'Ogni cliente prende due prodotti. Contate quelli rimasti su ciascun banco e poi tutti insieme.',
 'Comincia a piovere! Costruite una copertura per i due banchi lasciando il passaggio libero.']]
]
function lifePage(i=0,step=-1){
 const [name,story,steps]=lifeBuilds[i]
 const qty=(data.kit||[]).find(x=>x.startsWith('qty'))
 const cast=Object.values(data.figures||{}).flat().filter(x=>data.kit?.includes(x)).slice(0,4)
 const intro=`<div class="lifeOptions">${lifeBuilds.map(([n],j)=>btn('life:'+j,n,'lifePick','aria-pressed="'+(i===j)+'"')).join('')}</div>
 <h2>${name}</h2><p>${story}</p>
 <p class="materialNote"><b>Servono un adulto, 4 personaggi LEGO e mattoncini di base.</b> Nessun set a tema. Il quinto personaggio è facoltativo.</p>
 ${cast.length?'<p class="lifeCast">Dalla vostra lista potete usare '+cast.map(enc).join(', ')+(cast.length<4?' e '+(4-cast.length)+(cast.length===3?' altro personaggio LEGO':' altri personaggi LEGO'):'')+'.</p>':''}
 ${qty&&Number(qty.slice(3))<4?'<p>La lista di casa indica meno di quattro personaggi. Raccoglietene quattro prima di iniziare.</p>':''}
 <form data-form="life" data-build="${i}"><label class="check"><input name="ready" type="checkbox" required> Siamo insieme a un adulto e abbiamo qui quattro personaggi LEGO e i mattoncini.</label>${action('Iniziamo insieme')}</form>`
 const finish=step===steps.length
 const task=`<h2>${name}</h2><div class="lifeStep">${finish?'Costruzione completata!':'Tappa '+(step+1)+' di '+steps.length}</div>
 <p>${finish?'Raccontatevi quale modifica ha funzionato meglio e perché.':steps[step]}</p>
 ${finish?btn('life:'+i,'Altre costruzioni','gold'):btn('life:'+i+':'+(step+1),step===3?'Abbiamo finito':'Avanti','gold')}
 <div>${btn('life:'+i+(step>0?':'+(step-1):''),'‹ Indietro','plain')}</div>`
 show(`<div class="doorFrame lifeFrame"><div class="doorBar">${btn('hub','‹ Gioca','glass')}<span>${enc(me.first)}</span></div>
 <div class="doorHero"><div class="doorAvatar">${toy(me.avatar)}</div><div><h1>LEGO Life</h1><p>La vita di tutti i giorni</p></div></div>
 <section class="modeIntro">${step<0?intro:task}</section></div>`,'doorStage')
 document.body.style.setProperty('--tint','#1dbca0')
 document.body.style.setProperty('--deep','#006681')
}

function stormPrepare(){
 const ctx=timedSession
 dialog(title('Giochiamo in due')+`<p>Tenete a portata di mano il PIN del genitore. Servirà per l’imprevisto e per confermare la missione.</p>
 <form data-form="fpStart">${physicalForm(ctx.k,ctx.plans[0][5])}<fieldset class="stormBands"><legend>Scegliete il livello delle prove</legend>
 ${stormBands.map((label,i)=>`<label class="check"><input type="radio" name="band" value="${i}" ${i===ctx.suggested?'checked':''}>${label}</label>`).join('')}</fieldset>
 <label class="check"><input type="checkbox" required> Sono l’adulto e giocherò insieme a te per tutta la missione.</label>${action('Avvia i 30 minuti')}</form>`)
}
function stormAnswers(c){
 const picked=c.picked||[]
 const prompt=c.miss>=3?'Facciamolo insieme. Tocca la risposta evidenziata.':c.miss===2?'Un indizio per te. '+c.hint:c.miss?'Ci sei quasi! Riprova con calma.':''
 const order=picked.length?'<ol>'+picked.map(i=>'<li>'+enc(c.choices[i])+'</li>').join('')+'</ol>':''
 return `${order}${prompt?'<p class="stormHint" role="status">'+enc(prompt)+'</p>':''}
 <div class="stormChoices ${c.type==='sort'?'ordered':''}">${c.choices.map((v,i)=>picked.includes(i)?'':btn('storm:answer:'+i,enc(v),'stormChoice'+(c.guide===i?' suggested':''))).join('')}</div>`
}
// Review completed steps without replacing the live form or submitting answers.
function stormNavigation(c){
 const item=(name,label,d,disabled=false)=>btn('storm:'+name,svg('0 0 24 24','<path d="'+d+'"/>')+'<span>'+label+'</span>','stepTool',disabled?'disabled':'')
 return `<div role="navigation" class="stepTools" aria-label="Navigazione della missione">
 ${item('back','Tappa precedente','M19 12H5m7-7-7 7 7 7',!c.page)}
 ${item('list','Elenco tappe','M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11')}
 ${item('restart','Ricomincia missione','M4 4v6h6M4 10a8.3 8.3 0 1 1 1 7')}</div>`
}
function stormReview(index){
 const {card,run}=timedSession
 const history=card.previous
 const current=card.type==='end'?'al traguardo':'alla tappa '+(card.page+1)
 const clock=`<div class="stepTime">${icon('clock')} <span id="stepReviewClock">${timedClockValue(timedSeconds())}</span>${run.paused?' · In pausa':''}</div>`
 const close=btn('close','Torna '+current,'stepReturn')
 if(index===undefined){
  const list=history.map((item,i)=>btn('storm:view:'+i,`<b>${i+1}</b><span>${enc(item.name)}</span>${icon('tick')}`,'stepRow')).join('')
  dialog(`<section class="stepReview">${clock}${title('Elenco tappe')}
   ${close}<p>${list?'Scegli una tappa completata per rileggerla.':'Qui troverai le tappe completate.'}</p>
   ${list}${btn('close','<b>'+(card.type==='end'?icon('star'):card.page+1)+'</b><span>'+enc(card.name)+'</span><small>Qui</small>','stepRow active','aria-current="step"')}
   ${card.page+1<card.count?'<p>'+icon('lock')+' Le altre tappe si aprono una alla volta.</p>':''}</section>`)
  return
 }
 const c=history[index]
 if(!c)return
 const checks=c.checks?.length?'<ul>'+c.checks.map(v=>'<li>'+enc(v)+'</li>').join('')+'</ul>':''
 dialog(`<section class="stepReview">${clock}
 <div class="stepCaption">Tappa ${index+1} di ${card.count} · Completata</div>
 ${title(enc(c.name))}
 ${btn('storm:listen:'+index,icon('sound')+' Riascolta','stepListen')}
 <p>${enc(c.text)}</p>${checks}
 ${c.answer?'<p class="stepAnswer">'+icon('tick')+' '+enc(c.answer)+'</p>':''}
 ${c.adult?'<aside><b>Per l’adulto</b> '+enc(c.adult)+'</aside>':''}
 <div class="stepBrowse">${index?btn('storm:view:'+(index-1),'‹ Precedente'):''}${btn('storm:list','Elenco tappe')}

 ${index+1<card.page?btn('storm:view:'+(index+1),'Successiva ›'):''}</div>${close}</section>`)
}
function stormRestart(){
 dialog(`<section class="stepReview">${title('Ricominciare la missione?')}
 <p>Ripartirete dalla tappa 1 con 30 minuti e lo stesso livello. Perderete le risposte e le spunte di questa partita. I premi già ottenuti restano nel passaporto.</p>
 ${btn('close','Annulla','stepReturn')}
 ${btn('storm:reset','Sì, ricomincia da capo','stepReset')}</section>`)
}

function stormActivity(c,paused,feedback){
 if(paused)return '<h2>Missione in pausa</h2><p>Il tempo è fermo. Riprendete insieme quando siete pronti.</p>'
 const label=c.page===0?'Disegniamo il progetto':c.page===1?'Disegno pronto':c.checks?.length?'Controllato insieme':'Continua'
 const checks=(c.checks||[]).map((t,i)=>`<label class="stormCheck"><input type="checkbox" required ${c.marked?.includes(i)?'checked':''}><span>${enc(t)}</span></label>`).join('')
 let controls=''
 if(c.choices)controls=stormAnswers(c)
 else if(c.type==='secret')controls=btn('storm:private',icon('lock')+' Messaggio per l’adulto','gold')
 else if(c.type==='wait'||c.type==='end')controls='<div id="stormGate" aria-live="polite"></div>'
 else controls=`<form data-form="stormBuild">${checks}${c.adult?'<aside><b>Per l’adulto</b> '+enc(c.adult)+'</aside>':''}${action(label)}</form>`
 const text=c.text.split(' ').map(w=>w.includes('_')?'<strong class="stormWord">'+enc(w)+'</strong>':enc(w)).join(' ')
 return `<article class="stormActivity" data-page="${c.page}">
 <div class="fpLine"><b>${c.time} min</b><small>${c.type==='end'?'Traguardo':'Tappa '+(c.page+1)+' di '+c.count}</small>
 ${btn('storm:read',icon('sound'),'fpRead','aria-label="Riascolta la prova"')}</div>
 ${feedback?'<div role="status" class="stormGood">'+icon('tick')+' '+enc(feedback)+'</div>':''}
 <h2 tabindex="-1">${enc(c.name)}</h2><p>${text}</p>${c.clue?'<p>'+enc(c.clue)+'</p>':''}${controls}</article>`
}
function stormRead(explicit=false){
 const c=timedSession?.card
 if(!c||timedSession.run.paused)return
 const help=$('.stormHint')?.textContent
 const text=c.text.replace(/[A-Z]*_[A-Z]*/g,'parola da completare')
 say([$('.stormGood')?.textContent,c.name,text,c.clue,...(c.checks||[]),help||c.choices?.filter((v,i)=>!c.picked?.includes(i)).join(', '),c.adult?'Per l’adulto. '+c.adult:''].filter(Boolean).join('. '),explicit)
}
function stormPage(info,path){
 const {run,card:c,done,plans}=info,k='ninjago'
 const intro=`<div class="fpTitle"><span>Missione 1 di 10</span><span>${icon('clock')} 30 min</span></div>
 <h2>${enc(plans[0][0])}</h2>${figureInfo(k,plans[0][5],run)}${materials(k,1)}
 <p>Un temporale minaccia la valle. Disegna un rifugio, costruiscilo in cima al monte e metti in salvo il cristallo.</p>
 <aside><b>Preparate insieme</b> Un personaggio LEGO, mattoncini adatti all’età, carta, matita e un oggetto per il cristallo.</aside>
 ${btn('fp:prepare',icon('play')+(done?' Rigioca insieme':' Iniziamo insieme'),'gold')}
 <p class="stormNote">Al minuto 20 arriva un imprevisto. Tenete qualche pezzo da parte!</p>`
 const tools=run?`<div class="fpTicker">
 <div><small id="timedPhase">${run.paused?'In pausa':'Tempo rimasto'}</small><b id="timedTime" role="timer">${timedClockValue(run.left)}</b></div>
 ${btn('fp:'+(run.paused?'resume':'pause'),run.paused?'Riprendi':'Pausa','fpPause')}
 <progress id="timedProgress" value="${info.duration-run.left}" max="${info.duration}" aria-label="Tempo trascorso"></progress></div>
 ${stormNavigation(c)}
 ${stormActivity(c,run.paused,info.feedback)}
 <p class="stormNote">I minuti indicati sono una guida. Il tempo scorre anche a schermo spento. Usate Pausa per fermarlo.</p>`:intro
 mode='timed';styleWorld(k)
 show(`<div class="doorFrame fpWrap stormWrap">
 <div class="doorBar">${btn('door:'+k,'‹ Modalità','glass')}<span>${enc(me.first)}</span></div>
 <div class="fpHeading">${toy(me.avatar,k)}<div><div>Ninjago · Missioni a tempo</div><h1 tabindex="-1">${run?enc(plans[0][0]):'Missione 01'}</h1></div>${badge(k)}</div>
 <div class="fpSheet">${run?figureInfo(k,plans[0][5],run):''}${tools}${run&&done?btn('fp:stopReplay','Lascia la ripetizione'):''}${path}</div></div>`,'doorStage')
 timedSession={...info,k,n:1,received:Date.now(),isStorm:true}
 stage.querySelector('h1').focus({preventScroll:true})
 if(run){
  timedTick=setInterval(timedClock,500);timedClock()
  if(!modal.open&&!document.hidden)stormRead()
 }
}
function stormClock(ctx,t){
 const clock=$('#stepReviewClock')
 if(clock)clock.textContent=timedClockValue(t)
 if(ctx.run.paused)return
 const gate=$('#stormGate'),wait=ctx.card.type==='wait'
 if(!t)$('#timedPhase').textContent='Tempo finito · continua pure'
 if(!gate)return
 if(t>(wait?600:0)){
  const s=wait?'Il temporale arriva tra '+timedClockValue(t-600):'Potete confermare allo scadere dei 30 minuti.'
  if(gate.textContent!==s)gate.textContent=s
 }else if(wait){
  if(busy||document.hidden||modal.open||ctx.refresh)return
  ctx.refresh=true
  gate.innerHTML=btn('reload','Scopri l’imprevisto','gold')
  call('enter',{world:ctx.k,mode:'missioni-a-tempo'}).then(v=>{
   if(timedSession===ctx&&v?.timedPlay)timedPage(ctx.k,v.timedPlay)
  })
 }else if(!gate.querySelector('button'))gate.innerHTML=btn('fp:confirm',icon('lock')+' Conferma con PIN','gold')
}
function stormAction(key,val){
 if(!timedSession?.isStorm||busy)return
 const page=timedSession.card.page
 if(key==='back')return stormReview(page-1)
 if(key==='list')return stormReview()
 if(key==='view')return stormReview(Number(val))
 if(key==='listen'){
  const c=timedSession.card.previous[Number(val)]
  if(c)say([c.name,c.text,...(c.checks||[]),c.answer,c.adult?'Per l’adulto. '+c.adult:''].filter(Boolean).join('. '),true)
  return
 }
 if(key==='restart')return stormRestart()
 if(key==='reset')return timedAction('restart',0,{confirmed:true})
 if(key==='read')return stormRead(true)
 if(key==='answer')return timedAction('lesson',0,{page,answer:Number(val)})
 if(key==='ready')return timedAction('lesson',0,{page})
 if(key==='private')dialog('<div data-private>'+title('Solo per l’adulto')+'<p>Gira lo schermo verso di te. Leggi in silenzio il messaggio.</p><form data-form="stormPin">'+pinField()+action('Apri il messaggio')+'</form></div>')
}
async function stormBrief(pin){
 const ctx=timedSession
 const reply=await call('timed',{world:ctx.k,mode:'missioni-a-tempo',number:1,action:'brief',page:ctx.card.page,pin})
 if(reply?.instructions&&ctx===timedSession&&modal.open&&!document.hidden&&modal.querySelector('[data-form="stormPin"]')){
  dialog('<div data-private>'+title('Prepara la frana')+'<p>'+enc(reply.instructions)+'</p>'+btn('storm:ready','È tutto pronto','gold')+'</div>')
 }
}

function timedPage(k,info,choose=0){
 const {run,done,plans}=info
 const n=run?.number||choose||Math.min(10,done+1)
 const mission=plans[n-1]
 const r=doors[k]
 const isReplay=n<=done
 const chosen=run?'Missione '+n+(isReplay?' · Ripetizione':''):isReplay?'Missione '+n+' · Completata':'Missione '+n+' di 10'
 const list=many(10,i=>{
  const num=i+1,finished=num<=done,locked=num>done+1
  const label='Missione '+num+(finished?', completata':locked?', bloccata':'')+(plans[i]?', '+plans[i][0]:'')
  return btn('fp:pick:'+num,'<span>'+num+'</span>'+(finished?icon('tick'):locked?icon('lock'):''),
   'fpNum'+(finished?' passed':''),
   'aria-label="'+enc(label)+'" '+(n===num?'aria-current="step" ':'')+(locked||run&&n!==num?'disabled':''))
 })
 const tools=run?`<div class="fpTicker">
  <div><small id="timedPhase" aria-live="polite"></small><b id="timedTime" role="timer">${timedClockValue(run.left)}</b></div>
  <div id="timedControl">${btn('fp:'+(run.paused?'resume':'pause'),run.paused?'Riprendi':'Pausa','fpPause')}</div>
  <progress id="timedProgress" value="${info.duration-run.left}" max="${info.duration}" aria-label="Tempo trascorso"></progress></div>
  <p id="timedTip">${run.paused?'Il tempo è fermo. Riprendete insieme quando volete.':'Il tempo scorre anche a schermo spento. Usate Pausa per fermarlo.'}</p>`:
  `<div class="fpIntro">${materials(k,n)}
   ${btn('fp:prepare',icon('play')+(isReplay?'Rigioca insieme':'Iniziamo insieme'),'gold')}</div>`
 const steps=phaseLabels.map((t,i)=>`<section class="fpStep"><div class="fpLine">
  <span class="fpIndex">${i+1}</span><b>${t}</b><small>${phaseMinutes[i]} min</small>
  ${btn('fp:read:'+i,icon('sound'),'fpRead','aria-label="Ascolta la fase '+(i+1)+'"')}</div>
  <p>${enc(mission[i+1])}</p></section>`).join('')
 const path=`<section class="fpMap"><div class="fpLine"><b>Le tue missioni</b><small>${done} / 10</small></div>
  <div class="fpNumbers" role="group" aria-label="Missioni in ordine di difficoltà">${list}</div>
  <p>${done===10?'Percorso completato! Puoi rigiocare ogni missione.':run?'Una missione alla volta. Il timer si salva sul profilo.':'Completa una missione per aprire la successiva.'}</p></section>`
 if(k==='ninjago'&&n===1)return stormPage(info,path)
 mode='timed'
 styleWorld(k)
 show(`<div class="doorFrame fpWrap">
  <div class="doorBar">${btn('door:'+k,'‹ Modalità','glass')}<span>${enc(me.first)}</span></div>
  <div class="fpHeading">${toy(me.avatar,k)}<div><div>${r.name}</div><h1 tabindex="-1">Missioni a tempo</h1></div>${badge(k)}</div>
  <div class="fpSheet">
   ${run?'':path}
   <div class="fpTitle"><span>${chosen}</span><span>${icon('clock')} 30 min</span></div>
   <h2>${enc(mission[0])}</h2>
   ${figureInfo(k,mission[5],run)}
   ${tools}
   <div id="timedTwist" aria-live="polite">${icon('lock')} <span>Al minuto 20 arriva un imprevisto. Tenete qualche pezzo da parte!</span></div>
   <div class="fpSteps">${steps}</div>
   ${run?path:''}
   ${run&&isReplay?btn('fp:stopReplay','Lascia la ripetizione'):''}
  </div></div>`,'doorStage')
 timedSession={...info,k,n,received:Date.now()}
 stage.querySelector('h1').focus({preventScroll:true})
 if(info.twist)showTwist()
 if(run){timedTick=setInterval(timedClock,500);timedClock()}
}
async function timedAction(task,val,extra={}){
 const ctx=timedSession
 if(!ctx||mode!=='timed'||busy)return
 const {n,k,plans,done,run}=ctx
 if(task==='pick'){
  if(!run&&plans[val-1])timedPage(k,ctx,val)
  return
 }
 if(task==='retry'){ctx.retryAt=0;return requestTwist(ctx)}
 if(task==='read')return say(phaseLabels[val]+'. '+(val===2&&ctx.twist?'Imprevisto! '+ctx.twist+' ':'')+plans[n-1][val+1],true)
 if(task==='prepare'){
  if(ctx.isStorm)return stormPrepare()
  dialog(title('Giochiamo in due')+'<p>Preparate il vostro personaggio LEGO. Tu e un adulto avete 30 minuti. L’adulto ti aiuta in ogni fase e alla fine conferma la missione con il PIN del genitore.</p><p>Scegliete pezzi adatti all’età e lasciate spazio per la costruzione.</p>'+
   '<form data-form="fpStart">'+physicalForm(k,plans[n-1][5])+'<label class="check"><input type="checkbox" required> Sono l’adulto e giocherò insieme a te per tutta la missione.</label>'+action('Avvia i 30 minuti')+'</form>')
  return
 }
 if(task==='confirm'){
  if(!run||timedSeconds()>0)return
  dialog('<div data-private>'+title('Conferma del genitore')+'<p>'+enc(plans[n-1][0])+' · 30 minuti</p><form data-form="fpFinish"><label class="check"><input type="checkbox" required> Confermo che abbiamo completato insieme la costruzione e la prova, affrontando l’imprevisto.</label>'+pinField()+action('Conferma missione')+'</form></div>')
  return
 }
 if(ctx.isStorm&&task==='pause'){
  extra.marked=[...stage.querySelectorAll('.stormCheck input')].flatMap((el,i)=>el.checked?[i]:[])
 }
 if(task==='stopReplay'&&!confirm('Lasciare la ripetizione? I progressi già ottenuti restano salvati.'))return
 const before=location.pathname
 const ok=await call('timed',{world:k,mode:'missioni-a-tempo',number:n,action:task,...extra})
 if(!ok)return
 if(modal.open)modal.close()
 if(location.pathname!==before)return openAddress()
 const result=data.timedPlay
 if(!result)return location.reload()
 if(task==='finish'){
  mode='timedWon'
  styleWorld(k)
  const next=done===n-1&&n<10
  show(`<div class="panel fpWon"><div class="kicker">${doors[k].name} · Missioni a tempo</div>
   ${badge(k)}${title(result.done===10&&n>done?'Dieci su dieci!':'Missione completata!')}
   <p>${enc(plans[n-1][0])}</p>
   ${ctx.isStorm?'<p>'+(!ctx.awarded?'+100 XP · ':'')+'Medaglia Costruttore della montagna · Cristallo della valle</p>':''}<p>${n<=done?'Ripetizione riuscita!':next?'Avete sbloccato la missione '+(n+1)+'.':'Avete completato tutte le missioni di questo mondo.'}</p>
   ${btn('door:'+k+':missioni-a-tempo',next?'Missione '+(n+1):'Le tue missioni','gold')}
   <div>${btn('hub','Torna al passaporto')}</div></div>`,'doorStage')
  say('Missione completata! Complimenti a tutti e due!')
  return
 }
 timedPage(k,result)
}

function worldTiles(enabled){
 return Object.keys(doors).filter(k=>me.worlds.includes(k)===enabled).map(k=>{
  const r=doors[k],allowed=me.worlds.includes(k)
  return btn('door:'+k,`<span class="costume">${toy(me.avatar)}${badge(k)}</span>
   <span class="worldText"><b>${r.name}</b><span>${r.about}</span>
   ${allowed&&me.timed?.[k]?'<span class="fpCount">Missioni a tempo · '+timedText(me,k)+'</span>':''}
   <span class="worldLink">${icon(allowed?'play':'lock')}${allowed?'Entra':'Attiva con un genitore'}</span></span>`,
   'worldTile entrance'+(allowed?'':' inactive'),'style="'+hue(k)+'"')
 }).join('')
}
function leaveDoors(){
 if(doorPath())history.pushState(null,'','/kids/buildland/')
 document.title='BuildLand · Avventure con i mattoncini'
}
function openAddress(){
 const route=doorPath()
 if(route&&me&&data.family)return enterDoor(route[1],route[2]||'',false)
 home()
}
window.addEventListener('popstate',e=>{
 if(!data||busy)return
 lobbyPage=e.state?.lobby==='games'?'games':'passport'
 if(modal.open)modal.close()
 if(me)select(data.profiles.find(p=>p.id===me.id))
 profileDraft=null
 openAddress()
})
async function enterDoor(k,section='',push=true){
 if(!doors[k]||!me||!data.family||busy)return
 if(!me.worlds.includes(k)){
  if(!push){history.replaceState(null,'','/kids/buildland/');portal()}
  return configure(me,k,section)
 }
 const path=location.pathname
 const ok=await call('enter',{world:k,mode:section})
 if(path!==location.pathname)return openAddress()
 if(!ok||ok.world!==k||ok.mode!==section){
  if(!push&&stage.textContent.trim()==='Caricamento…')portal()
  return
 }
 if(push&&location.pathname!==doorURL(k,section))history.pushState(null,'',doorURL(k,section))
 lobbyPage='games'
 mode='door'
 const r=doors[k],s=sections[section]
 styleWorld(k)
 const heading=s?s[0]:r.name
 document.title=heading+' · '+(s?r.name+' · ':'')+'BuildLand'
 if(section==='missioni-a-tempo')return timedPage(k,ok.timedPlay,!push&&k==='ninjago'&&new URLSearchParams(location.search).get('missione')==='1'?1:0)
 let body
 if(!section){
  body=`<div class="doorModes">${Object.entries(sections).map(([m,[label,desc,symbol]])=>
   btn('door:'+k+':'+m,modeSymbol(symbol)+'<span><b>'+label+'</b><small>'+desc+'</small></span>'+icon('play'),'modeTile')).join('')}</div>`
 }else{
  const intro=section==='gioco-libero'?
   freePlay(k):
   section==='storia'?'<p>La prima storia di questo mondo è in preparazione.</p>':
   '<p>Un genitore può già collegare gli amici con il PIN. Le partite insieme saranno disponibili più avanti.</p>'+btn('manageFriends',icon('lock')+' Gestisci amici','gold')
  body='<section class="modeIntro">'+modeSymbol(s[2])+intro+'</section>'
 }
 show(`<div class="doorFrame">
  <div class="doorBar">${btn(section?'door:'+k:'hub','‹ '+(section?'Modalità':'I miei mondi'),'glass')}<span>${enc(me.first)}</span></div>
  <div class="doorHero"><div class="doorAvatar">${toy(me.avatar,k)}${badge(k)}</div>
  <div>${s?'<div class="doorTag">'+r.name+'</div>':''}<h1 tabindex="-1">${heading}</h1>
   ${s?'':'<p>Scegli come giocare</p>'}</div></div>
  ${body}</div>`,'doorStage')
 stage.querySelector('h1').focus({preventScroll:true})
 say(r.name+'. '+(s?s[0]:'Scegli come giocare. Gioco libero, missioni a tempo, storia o multiplayer.'))
}

function worldPicks(enabled=Object.keys(doors)){
  const list=keys=>'<div class="picks">'+keys.map(k=>[k,realms[k]]).map(([k,v])=>`<label class="pick" style="${hue(k)}"><input type="checkbox" name="worlds" value="${k}" ${enabled.includes(k)?'checked':''}><span>${badge(k)}</span><div><b>${v.name}</b>${v.about}</div></label>`).join('')+'</div>'
 return list(Object.keys(doors))
}
function configure(p,k='',section=''){
 const preselected=k?[...p.worlds,k]:p.worlds
 dialog(title(k?'Attiva '+doors[k].name:'Scegli i mondi')+'<p>Per '+enc(p.first)+'. Puoi nascondere un mondo e riattivarlo più avanti. I progressi restano salvati.</p><form data-form="worlds" data-id="'+p.id+'" data-door="'+k+'" data-section="'+section+'">'+worldPicks(preselected)+pinField()+action(k?'Conferma e apri':'Salva mondi')+'</form>')
}
let lobbyPage='passport'
function switchPage(page){
 if(page===lobbyPage)return
 lobbyPage=page
 history.pushState({lobby:page},'',location.href)
 portal()
 stage.querySelector('.passportNav [aria-current]')?.focus({preventScroll:true})
}
function passportTabs(){
 return '<nav class="passportNav" aria-label="BuildLand">'+
  [['passport','Passaporto','pages'],['games','Gioca','play']].map(([key,title,mark])=>
   btn('lobby:'+key,icon(mark)+title,'passportTab',lobbyPage===key?'aria-current="page"':'')).join('')+'</nav>'
}
function passportWorld(k){
 const r=doors[k],count=timedCount(me,k),limit=10
 const name=r.name.replace(/^LEGO /,'')
 const playing=me.timed?.[k]?.inProgress
 return `<li style="${hue(k)}"><div class="passportStamp">${badge(k)}</div>
  <b>${name}</b><span aria-label="${count} missioni su ${limit}">${count}/${limit}</span>
  ${playing?'<small>In corso</small>':''}</li>`
}
function passportFriends(){
 const friends=me.friends||[]
 return `<div class="passportHeading"><h3>${icon('team')} I miei amici <span>${friends.length}</span></h3>
 ${btn('manageFriends',icon('lock')+' Gestisci','friendGate','aria-label="Gestisci amici con un genitore"')}</div>
 ${friends.length?'<ul class="friendAlbum">'+friends.map(f=>'<li><div>'+toy(f.avatar)+'</div><b>'+enc(f.name)+'</b></li>').join('')+'</ul>':
 '<p class="friendsNote">Chiedi a un genitore di aggiungere un amico. Quando accetta, lo vedrai qui!</p>'}`
}
function passportBook(){
 const pp=me.passport
 return `<section class="passport" aria-label="Passaporto BuildLand">
  <div class="passportTop"><span>${icon('star')} Passaporto BuildLand</span>${btn('switch','Cambia profilo','changeUser')}</div>
  <div class="travelBook">
   <div class="travelID">
    ${btn('edit','<span class="portrait">'+toy(me.avatar)+'</span><span class="editLabel">Modifica avatar</span>','editPortrait')}
    <div class="idName"><h1>${enc(me.first)}</h1><b>${icon('star')} Livello ${pp.level}</b></div>
    <code>BL · ${enc(pp.code.toUpperCase())}</code>
    <div class="passportTotals">${[[pp.xp,'Punti XP'],[pp.completed,'Missioni'],[pp.medals,'Medaglie']].map(([n,label])=>'<div><b>'+n+'</b>'+label+'</div>').join('')}</div>
    ${pp.storm?'<div class="passAward">'+icon('star')+' Costruttore della montagna · Cristallo della valle</div>':''}
   </div>
   <div class="travelPages">
    <section class="passportWorlds">
     <div class="passportHeading"><h3>${icon('blocks')} I miei mondi <span>${me.worlds.length}</span></h3></div>
     ${me.worlds.length?'<ul class="stampAlbum">'+me.worlds.map(passportWorld).join('')+'</ul>':btn('configure:'+me.id,icon('lock')+' Scegli i mondi con un genitore','friendGate')}
    </section>
    <section class="passportFriends">${passportFriends()}</section>
   </div>
  </div></section>`
}
function portal(){
 document.title=(lobbyPage==='games'?'Gioca':'Passaporto')+' · BuildLand'
 if(!doorPath())history.replaceState({lobby:lobbyPage},'',location.href)
 const panel=lobbyPage==='games'?gameLibrary():passportBook()
 show('<div class="lobby '+lobbyPage+'View">'+passportTabs()+panel+'</div>','lobbyStage')
}
function gameLibrary(){
 const activeTiles=worldTiles(true),available=worldTiles(false)
 return `<div class="worldHead"><h2>I miei mondi</h2>${btn('configure:'+me.id,icon('lock')+' Scegli mondi','changeUser')}</div>
 ${btn('life:0',icon('blocks')+'<span><b>LEGO Life</b><small>Casa, ponte e mercato · 4 personaggi</small></span>'+icon('play'),'lifeEntry')}
 <div class="allWorlds">${activeTiles||available}</div>
 ${activeTiles&&available?'<details class="earlier"><summary>Altri mondi da attivare</summary><div class="allWorlds">'+available+'</div></details>':''}`
}
async function startDay(i,ticket=''){
 if(!me)return dialog(title('Giorno '+(i+1))+art(i?'key':'gate')+'<p>'+(i?'Questa missione è ancora segreta.':'Costruisci con i tuoi mattoncini e conquista un sigillo al giorno.')+'</p>'+btn('register','Inizia','gold')+btn('login','Accedi'))
 const s=me.state
 if(i>s.day||i===s.day&&me.locked&&!ticket){
  const next=i===s.day
  const t=next?'Questa missione si apre domani. '+invitation:'Questa missione è segreta. Prima completa le altre!'
  dialog(title('Giorno '+(i+1))+art('key')+'<p>'+t+'</p>'+(next?passButton():'')+btn('close','Torna alla mappa',next?'plain':'gold'))
  say(t);return
 }
 const response=await call('play',{day:i,ticket})
 if(!response)return
 lesson=response.lesson
 day=i;replay=i<s.day;step=replay?0:s.step;dragonName=s.dragon;mission()
}

const fabricLabels=['Rosso','Blu','Verde acqua','Giallo','Viola','Bianco','Blu notte','Rosa','Arancione','Celeste']
const appearance={
 skin:['Pelle',['Gialla','Chiara','Pesca','Ambrata','Bruna','Scura'],skins],
 freckles:['Lentiggini',['Senza','Con']],
 mouth:['Bocca e sorriso',['Sorriso','Denti','Seria','Sorrisetto','Risata','Stupore'],null,'mouth'],
 eyes:['Espressione',['Vivaci','Felici','Grandi','Occhiolino','Ciglia'],null,'eyes'],
 iris:['Colore degli occhi',['Marroni','Neri','Azzurri','Verdi','Nocciola','Grigi'],irises],
 glasses:['Occhiali',['Senza','Tondi','Quadrati']],
 hair:['Pettinatura',['Senza capelli','Ciuffo','Lunghi','Ricci','A punta','Chignon','Caschetto','Coda alta','Codini','Mossi lunghi','Due chignon','Corti'],null,'head'],
 color:['Colore dei capelli',['Neri','Castani','Ramati','Biondi','Rosa','Viola','Biondo chiaro','Castano chiaro','Rossi','Blu'],hairs],
 hat:['Cosa metti in testa?',['Niente','Cappellino','Berretto','Fiocco','Cappello'],null,'head'],
 hatColor:['Colore dell’accessorio',fabricLabels,fabrics],
 shirt:['Colore della maglietta',fabricLabels,fabrics],
 print:['Disegno sulla maglietta',['Tinta unita','Stella','Cuore','Righe','Fulmine','Mattoncino','Calcio','Basket','Unicorno','Arcobaleno','Farfalla','Fiore'],null,'shirt'],
 bottom:['Cosa indossi?',['Pantaloni','Pantaloncini','Gonna']],
 pants:['Colore',fabricLabels,fabrics]
}
const editorTabs=[
 ['Viso','skin','mouth','freckles'],['Occhi','eyes','iris','glasses'],
 ['Capelli','hair','color'],['Cappelli','hat','hatColor'],['Vestiti']
]
let tab=0
let clothesPart=0
function wardrobe(){
 const toggle=['Maglietta','Pantaloni e gonna'].map((name,i)=>
  btn('clothes:'+i,name,'pieceTab','aria-pressed="'+(clothesPart===i)+'"')).join('')
 const garments=appearance.bottom[1].map((name,i)=>`
  <label class="garment"><input type="radio" name="bottom" value="${i}" ${newAvatar.bottom===i?'checked':''}>
   <span>${svg('16 151 108 49','<g stroke="#281835" stroke-width="3" stroke-linejoin="round">'+everydayBottom(i,'currentColor')+'</g>','garmentArt')}
   <b>${name}</b>${icon('tick')}</span></label>`).join('')
 const lower=`<fieldset class="garments" style="--cloth:${fabrics[newAvatar.pants]}">
  <legend>Scegli il capo</legend><div>${garments}</div></fieldset>`+avatarOptions('pants')
 return '<div class="pieceTabs" role="group" aria-label="Vestiti">'+toggle+'</div>'+
  (clothesPart?lower:avatarOptions('print')+avatarOptions('shirt'))
}
function updateGarment(){
 stage.querySelector('.studioModel').innerHTML=toy(newAvatar)
 const choices=stage.querySelector('.garments')
 choices.style.setProperty('--cloth',fabrics[newAvatar.pants])
 stage.querySelector('.studioOptions .swatches legend').innerHTML=garmentColorLabel()
}
function garmentColorLabel(){
 return ['Colore dei pantaloni','Colore dei pantaloncini','Colore della gonna'][newAvatar.bottom]+' <span>'+fabricLabels[newAvatar.pants]+'</span>'
}
stage.addEventListener('change',e=>{
 if(!e.target.matches('.garments input[name="bottom"]'))return
 newAvatar.bottom=Number(e.target.value)
 updateGarment()
})
function avatarOptions(key){
 if(key==='hatColor'&&!newAvatar.hat)return ''
 const [title,labels,swatches,crop]=appearance[key]
 const chosen=newAvatar[key]
 const choices=labels.map((label,i)=>{
  const selected=i===chosen
  const demo={...newAvatar,[key]:i}
  if(key==='hair')demo.hat=0
  const inner=swatches?'<span style="background:'+swatches[i]+'">'+(selected?icon('tick'):'')+'</span>':crop?toy(demo,'',crop):enc(label)
  return btn('opt:'+key+':'+i,inner,'avatarChoice','aria-pressed="'+selected+'" title="'+enc(label)+'" aria-label="'+enc(label)+'"')
 }).join('')
 return `<fieldset class="avatarSet ${swatches?'swatches':crop?'samples '+crop:'labels'}">
 <legend>${key==='pants'?garmentColorLabel():title+(swatches||crop?' <span>'+enc(labels[chosen])+'</span>':'')}</legend>
 <div style="--count:${labels.length}">${choices}</div></fieldset>`
}
function editor(fresh){
 if(fresh){
  tab=0;clothesPart=0
  newAvatar={...baseAvatar,...(me?.avatar||{})}
 }
 const first=enc(me?.first||profileDraft.first)
 const panel=`<div class="studio">
  <div class="studioPreview"><h2>Il mio avatar</h2>
  <div class="studioModel">${toy(newAvatar)}</div><b>${first}</b>
  <p>Questo è il tuo look sul passaporto. In ogni mondo indosserai la sua divisa.</p></div>
  <div class="studioControls"><div class="studioTabs" role="group" aria-label="Personalizza il tuo avatar">
  ${editorTabs.map(([name],i)=>btn('tab:'+i,name,'category','aria-pressed="'+(i===tab)+'"')).join('')}</div>
  <div class="studioOptions${tab===4?' wardrobe':''}">${tab===4?wardrobe():editorTabs[tab].slice(1).map(avatarOptions).join('')}</div>
  <div class="studioActions">${btn('cancelToy','Annulla','backAvatar')}${btn('saveToy',icon('tick')+' Salva avatar','saveAvatar')}</div>
  </div></div>`
 if(fresh)show(panel,'avatarStudio')
 else{
  const focus=document.activeElement?.dataset.go
  stage.innerHTML=panel
  if(tab===4){
   const studio=stage.querySelector('.studio')
   if(studio.getBoundingClientRect().bottom>innerHeight)studio.scrollIntoView({block:'end'})
  }
  if(focus)stage.querySelector('[data-go="'+focus+'"]')?.focus({preventScroll:true})
 }
}
function book(){
 dialog(title('I miei tesori')+'<b>'+score(me)+' XP · '+me.state.day+'/7 sigilli</b>'+
 (me.state.dragon?'<p>Il mio drago · '+enc(me.state.dragon)+'</p>':'')+
 (me.state.day?'<p>Tocca lo stato di una costruzione per cambiarlo.</p>':'<p>Completa la prima missione per conquistare il tuo primo sigillo.</p>')+
 me.state.inventory.map((v,i)=>`<section class="summary"><h3>${seals[i]} · ${me.catalog[i][1]}</h3><div>${me.catalog[i][2]} · ${me.catalog[i][3]}</div>${btn('item:'+i,['Disponibile','Modificata','Smontata'][v],'chip')}</section>`).join(''))
}

const expand=t=>t.replaceAll('{nome}',me.first).replaceAll('{drago}',dragonName||'Il drago').replaceAll('{elemento}',elements[me.avatar.element]).replaceAll('{potere}',powers[me.avatar.element])
let used=[],formed='',hidden=false,solved=false
const current=()=>lesson[4][step]
function mission(){
 mode='mission';errors=0;help=false;used=[];formed='';hidden=false;solved=false
 const q=current(),n=lesson[4].length
 let text=expand(q.text),read=q.title+'. '+text
 if(q.art&&/[0-9]/.test(q.art))read+=' '+q.art.replaceAll('−',' meno ').replaceAll('+',' più ').replaceAll('?',' quale numero?')
 if(q.options&&typeof q.options[0]==='string')read+=' '+q.options.map(x=>({'△':'triangolo','□':'quadrato','○':'cerchio'}[x]||x)).join(', ')+'.'
 if(q.memory)read+=' '+[...q.goal].map(k=>chips[k][1]).join(', ')
 show(`<div class="panel quest"><div class="strip">${btn('menu','Pausa')}<b>${replay?'Ripasso':'Giorno '+(day+1)} · ${step+1}/${n}</b>${btn('listen',icon('sound'),'listen','aria-label="Riascolta"')}</div>
 <progress max="${n}" value="${step+1}"></progress>
 <div class="kicker">${lesson[0]}</div>${title(q.title)}
 ${art(q.art)}<p class="task">${enc(text)}</p>
 <div id="play"></div><div id="feedback" role="status"></div>
 <div class="bottom">${step?btn('review','Rileggi prima'):''}${q.hint?btn('hint',icon('help')+' Aiuto'):''}</div></div>`,'inGame')
 instruction=read;renderPlay();say(read)
}
function renderPlay(){
 let q=current(),body=''
 if(solved)body=btn('next',icon('tick')+' Continua','gold')
 else if(q.options)body='<div class="answers">'+q.options.map((x,i)=>btn('answer:'+i,x,'choice')).join('')+'</div>'
 else if(q.goal){
  const block=(k)=>'<span class="dot" style="background:'+chips[k][0]+'" aria-label="'+chips[k][1]+'"></span>'
  const slots=q.parts.map((_,i)=>{let k=q.parts[used[i]];return '<span class="slot">'+(q.memory?(hidden?(k?block(k):''):block(q.goal[i])):k||'')+'</span>'}).join('')
  body='<div class="slots">'+slots+'</div>'
  if(q.memory&&!hidden)body+=btn('hide','Nascondi i colori','gold')
  else body+='<div class="answers tiles">'+q.parts.map((x,i)=>btn('piece:'+i,q.memory?block(x):x,'choice',used.includes(i)?'disabled':'')).join('')+'</div>'
 }else if(q.naming){
  body='<form data-form="dragon">'+input('Nome del drago','dragon','required '+nameRules+' value="'+enc(dragonName)+'"')+'<div>'+['Rubino','Lampo','Nuvola'].map(t=>btn('name:'+t,t,'chip')).join('')+'</div>'+action('Ho scelto!')+'</form>'
 }else body=btn('next',(q.button==='Ho fatto!'?icon('tick'):'')+q.button,'gold')
 $('#play').innerHTML=body
}
function feedback(t,good=false){let n=$('#feedback');n.textContent=t;n.className=good?'good':'';say(t)}
function correct(){
 solved=true;renderPlay();feedback(current().memory?'Perfetto! Hai ricordato i colori.':current().goal?'Ben fatto! '+current().goal+'.':'Risposta giusta!',true)
}
function retry(){errors++;feedback(errors>=2?current().hint:'Quasi! Prova ancora.');if(errors>=2)help=true}
async function advance(){
 const q=current()
 if(!replay&&!await call('step',{day,step,subject:q.subject,help,errors,dragon:dragonName}))return
 step++
 if(step<lesson[4].length)return mission()
 mode='award'
 const ending=day===6?'Hai conquistato il titolo di '+realms[active].final+'!':'Sigillo '+seals[day]+' conquistato!'
 show(`<div class="panel reward"><div class="kicker">Giorno ${day+1} completato</div>${title(lesson[3])}
 <div class="pair">${toy(me.avatar,active)}<div class="seal">${seals[day]}</div></div>
 <h3>${day===6?seals:'Sigillo '+seals[day]} · ${replay?'Ripasso completato':'+'+awards[day]+' XP'}</h3>
 <p>${lesson[1]} · ${lesson[2]}</p>
 <p>${day===6?'Hai finito questa avventura. Conserva le tue costruzioni!':(replay?'Puoi tornare alla mappa.':invitation)}</p>
 ${!replay&&day<6?passButton()+'<div>'+btn('menu','Torna alla mappa')+'</div>':btn('menu','Torna alla mappa','gold')}${btn('book','I miei tesori')}</div>`)
 say(ending+' '+lesson[3]+'. '+(replay?'':awards[day]+' punti esperienza. ' + (day<6?invitation:'')))
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-go]');if(!b||busy)return
 const [op,key,val]=b.dataset.go.split(':'),i=Number(key)
 switch(op){
 case 'parentTab':return dashboard(key)
 case 'childPanel':selectedChild=i;friendData=null;friendFilter='';return dashboard(parentTab==='settings'?'friends':parentTab)
 case 'link':return friendship(key,{ref:val})
 case 'page':return friendship('list',{page:key})
 case 'allFriends':friendFilter='';return friendship('list',{page:'0'})
 case 'request':return friendship('send',{target:friendData.directory[i].target})
 case 'unlink':{
  const link=friendData.links.find(l=>l.ref===key)
  if(link&&confirm('Rimuovere '+link.name+' dagli amici di '+activeChild().first+'?'))return friendship('remove',{ref:key})
  return
 }
 case 'reload':return location.reload()
 case 'close':return modal.close()
 case 'handoff':return passToParent()
 case 'reveal':return reveal(i,val)
 case 'learn':return guide()
 case 'hub':return hub('games')
 case 'lobby':return switchPage(key)
 case 'storm':return stormAction(key,val)
 case 'fp':return timedAction(key,Number(val))
 case 'door':return enterDoor(key,val)
 case 'manageFriends':return gate()
 case 'configure':return configure(data.profiles.find(p=>p.id===i))
 case 'testNext':{
  const b=privateBriefs[i+'-'+val]
  if(!b?.ticket)return
  select(data.profiles.find(p=>p.id===i),val)
  conceal();leaveDoors();home();return startDay(b.day,b.ticket)
 }
 case 'newChild':return add()
 case 'showSecrets':return showSecrets()
 case 'life':if(me)return lifePage(i,val===undefined?-1:Number(val));return
 case 'register':case 'login':return auth(op)
 case 'logout':if(await call('logout')){leaveDoors();profileDraft=null;modal.close();home()}return
 case 'switch':leaveDoors();return picker()
 case 'pick':lobbyPage='passport';select(data.profiles.find(p=>p.id===i));return openAddress()
 case 'menu':return home()
 case 'day':return startDay(i)
 case 'parentEntry':return gate()
 case 'add':return familyAccess?add():gate()
 case 'book':return book()
 case 'item':if(await call('item',{item:i}))book();return
 case 'edit':return editor(true)
 case 'cancelToy':profileDraft=null;return home()
 case 'clothes':
  clothesPart=i
  return editor()
 case 'opt':
  newAvatar[key]=+val
  if(tab===4){
   const set=b.closest('fieldset')
   for(const option of set.querySelectorAll('button')){
    option.setAttribute('aria-pressed',String(option===b))
    if(key!=='print')option.querySelector('span').innerHTML=option===b?icon('tick'):''
   }
   if(key==='pants')return updateGarment()
   stage.querySelector('.studioModel').innerHTML=toy(newAvatar)
   set.querySelector('legend span').textContent=appearance[key][1][+val]
   if(key==='shirt')stage.querySelector('.wardrobe .shirt').outerHTML=avatarOptions('print')
   return
  }
  return editor()
 case 'tab':
  tab=i;editor()
  stage.querySelector('.studioControls').scrollTop=0
  return
 case 'saveToy':{
  const adding=!me
  if(await call(adding?'add':'avatar',{...profileDraft,avatar:newAvatar})){
   lobbyPage='passport'
   if(adding){select(data.profiles.at(-1));profileDraft=null;return newProfileReady()}
   profileDraft=null;if(doorPath())return openAddress();home();say('Ciao '+me.first+'. Il tuo avatar è pronto! Scegli un mondo.')
  }return}
 case 'trial':{
  const p=data.profiles.find(p=>p.id===i)
  dialog(title(p.trial?'Calendario giornaliero':'Modalità prova')+'<p>'+enc(p.first)+' · I progressi vengono conservati.</p><form data-form="trial" data-id="'+i+'">'+pinField()+action('Conferma')+'</form>');return}
 case 'delete':return dialog(title('Elimina account')+'<p>Tutti i profili, i personaggi e i progressi della famiglia saranno cancellati definitivamente.</p><form data-form="delete">'+input('Password','pass','type="password" required')+pinField()+action('Elimina definitivamente')+'</form>'+btn('close','Annulla'))
 case 'listen':{if(!voice){voice=true;soundIcon()}
  say(instruction,true);return}
 case 'hint':help=true;if(current().memory){hidden=false;used=[];formed='';renderPlay()}return feedback(current().hint)
 case 'review':{
  let q=lesson[4][step-1];dialog(title(q.title)+art(q.art)+'<p>'+enc(expand(q.text))+'</p>'+btn('close','Torna alla prova','gold'));say(expand(q.text));return}
 case 'next':return advance()
 case 'hide':hidden=true;renderPlay();return feedback('Rifai la fila. Poi tocca i colori in ordine.')
 case 'name':$('[name=dragon]').value=key;say(key);return
 case 'answer':return current().options[i]===current().answer?correct():retry()
 case 'piece':{
  const q=current(),v=q.parts[i];if(used.includes(i))return
  if(!q.goal.startsWith(formed+v))return retry()
  used.push(i);formed+=v
  if(formed===q.goal)return correct()
  renderPlay();return feedback(q.memory?chips[v][1]:v)
 }
 case 'kit':return kit(data.profiles.find(p=>p.id===i),val)
 case 'print':return window.print()
 }
})
document.addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return
 const f=e.target,v=Object.fromEntries(new FormData(f)),op=f.dataset.form
 if(op==='register')v.kit=readKit(f)
 if(op==='kit'){
  if(!familyAccess)return gate()
  if(await call('kit',{first:v.first,kit:readKit(f),access:familyAccess})){
   adultName=v.first;await dashboard('settings');msg('Dati di famiglia salvati.')
  }
  return
 }
 if(op==='life')return lifePage(Number(f.dataset.build),0)
 if(op==='freePlay'){
  if(v.physical!=='yes'||!v.figure)return
  f.parentElement.innerHTML='<h2>Gioco libero</h2><p>Personaggio LEGO scelto</p><h3>'+enc(figureName(v.figure))+'</h3><p>Costruite insieme a un adulto un luogo da esplorare con il vostro personaggio. Avete tutto il tempo che volete.</p>'
  return
 }
 if(op==='stormBuild')return timedAction('lesson',0,{page:timedSession.card.page,checks:f.querySelectorAll('input:checked').length})
 if(op==='stormPin')return stormBrief(v.pin)
 if(op==='fpStart')return timedAction('start',0,{together:true,physical:v.physical==='yes',figure:v.figure,...(v.band?{band:Number(v.band)}:{})})
 if(op==='fpFinish')return timedAction('finish',0,{pin:v.pin})
 if(op==='searchFriends'){friendFilter=v.search.trim();return friendship('list',{page:'0'})}
 if(op==='dragon'){if(!v.dragon.trim())return msg('Scegli un nome.');dragonName=v.dragon.trim();return advance()}
 if(op==='worlds'||op==='add'){
  v.worlds=new FormData(f).getAll('worlds')
  if(!v.worlds.length)return error('Scegli almeno un mondo.')
  if(op==='worlds'){
   const p=data.profiles.find(p=>p.id===+f.dataset.id)
   if(await call('worlds',{...v,id:p.id,version:p.version})){
    modal.close();select(data.profiles.find(x=>x.id===p.id))
    if(f.dataset.door&&me.worlds.includes(f.dataset.door))return enterDoor(f.dataset.door,f.dataset.section)
    leaveDoors();home()
   }
   return
  }
  if(!v.first.trim())return error('Scegli un nome.')
  const pending=await call('prepareChild',v)
  if(!pending||!modal.open||!f.isConnected)return
  lobbyPage='passport';profileDraft={first:v.first,draft:pending.draft}
  select(null);modal.close();editor(true);return
 }
 if(op==='gate'||op==='handoff'){
  const briefs=await call('parent',{...v,view:'adults',scope:op==='gate'?'family':'story'})
  if(!briefs||!modal.open||!f.isConnected||document.hidden)return
  clearBriefs();privacyTimer=setTimeout(conceal,240000)
  if(op==='handoff'){privateBriefs=briefs;reveal(me.id);return}
  adultName=briefs.owner||'';familyAccess=briefs.access;privateBriefs=briefs.briefs||{}
  selectedChild=me?.id||data.profiles[0]?.id||0
  await dashboard('friends')
  return
 }
 if(op==='trial'){let id=+f.dataset.id;if(await call('trial',{id,pin:v.pin,trial:!data.profiles.find(p=>p.id===id).trial})){clearBriefs();modal.close();openAddress();msg('Modalità aggiornata.')}return}
 if(await call(op,v)){lobbyPage='passport';modal.close();if(data.profiles.length===1)select(data.profiles[0]);openAddress();if(op==='register')add()}
})
let instruction=''
async function boot(){
 const key=reminderLink()
 if(await call('open')){if(data.profiles.length===1)select(data.profiles[0]);openAddress();if(key)reminderPrompt(key)}
 else show('<div class="panel">'+title('Connessione non disponibile')+btn('reload','Riprova','gold')+'</div>')
}
boot()

function kit(p,k){
 const dims=[['Viso',10,7],['Busto',13,11],['Gamba',5,9]]
 dialog(title('Stampa · '+realms[k].name)+'<p>Misura le superfici della tua figura neutra. Regola larghezza e altezza in millimetri. I valori iniziali sono indicativi.</p><div class="measures">'+dims.map(([k,w,h],i)=>'<b>'+k+'</b>'+input('Larghezza','w'+i,'type="number" step="0.1" min="2" max="22" value="'+w+'"')+input('Altezza','h'+i,'type="number" min="2" max="22" step="0.1" value="'+h+'"')).join('')+'</div><p>Prova su carta normale. Imposta A4 e scala 100%, senza adattare al foglio. Controlla che la linea stampata misuri 5 cm.</p>'+btn('print','Stampa A4','gold')+btn('close','Chiudi'))
 const paper=document.createElement('article');paper.id='printKit';document.body.append(paper)
 function draw(){
  let fields=[...modal.querySelectorAll('input')];modal.querySelector('[data-go=print]').disabled=fields.some(f=>!f.value||!f.checkValidity())
  const [fw,fh,bw,bh,lw,lh]=fields.map(f=>Math.min(22,Math.max(2,+f.value||2)))
  const a=outfit(p.avatar,k),t=suits[a.suit],e=colors[a.element]
  function sticker(w,h,view,art){return `<svg width="${w}mm" height="${h}mm" viewBox="${view}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${art}</svg>`}
  function face(mask){
    const person={...baseAvatar,...a}
    const scarf=mask?'<path d="M25 78Q70 72 115 78V109H25Z" fill="'+t+'"/>':''
    const faceArt='<rect x="32" y="31" width="76" height="69" fill="'+skins[a.skin]+'"/><g stroke="#281835" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+toyHead(person,false)+scarf+'</g>'
    return sticker(fw,fh,'32 31 76 69',faceArt+'<rect x="33" y="32" width="74" height="67" rx="5" stroke="#382536" fill="none" stroke-width="1"/>')
  }
  function torso(back){return sticker(bw,bh,'0 0 130 110',`<path fill="${t}" stroke="#241839" stroke-width="2" d="M17 1H113L129 109H1Z"/><path fill="#281839" opacity=".7" d="M23 1L65 52L107 1H90L65 28L40 1Z"/><path stroke="#ffd464" stroke-width="5" fill="none" d="M28 0L65 45M100 0L30 88"/><path fill="#241839" d="M6 80H124L127 101H3Z"/><path fill="${e}" stroke="#ffe884" stroke-width="4" d="M65 72l18 18-18 18-18-18Z"/>${!back&&k!=='ninja'?'<g transform="translate(37 6) scale(.47)" stroke="#281941" fill="none" stroke-width="4" stroke-linejoin="round">'+emblems[k]+'</g>':''}${back?'<circle cx="65" cy="45" r="31" fill="#231733"/><path fill="'+e+'" d="M65 19L72 37L91 45L72 52L65 71L58 52L39 45L58 37Z"/>':''}`)}
  const leg=sticker(lw,lh,'0 0 50 90',`<rect x="1" y="1" width="48" height="88" fill="${t}" stroke="#241839" stroke-width="2"/><path fill="#271c39" d="M0 54H50V90H0Z"/><path stroke="${e}" stroke-width="6" d="M0 63H50M0 74H50"/>`)
  paper.innerHTML=`<div class="kitTop"><div><b>BUILDLAND · ${realms[k].name}</b><h1>${enc(p.first)}</h1>${k==='ninja'?'Ninja del '+elements[a.element]:'Il mio avatar'}</div>${toy(a,k)}</div>
  <h3>Adesivi per la tua figura</h3><div class="parts"><div>Viso</div><div>Maschera</div><div>Busto</div><div>Schiena</div><div>Gambe</div></div>
  ${many(3,()=>'<div class="parts">'+[face(0),face(a.mask||1),torso(false),torso(true),leg+leg].map(v=>'<div>'+v+'</div>').join('')+'</div>')}
  <div class="ruler"></div><b>50 mm</b><p>Per un adulto · Stampa su A4 al 100%, senza intestazioni. Misura la linea di 50 mm. Prova gli adesivi su carta comune e regola le misure se necessario.</p>
  <p>Ritaglia lungo i bordi. Scegli un volto, applica il busto e la schiena, poi una striscia su ogni gamba. Lascia liberi gli snodi. Usa carta adesiva rimovibile.</p>
  <h3>I tuoi sette sigilli</h3><div class="badges">${[...realms[k].secret].map(x=>'<b>'+x+'</b>').join('')}</div>`
 }
 modal.querySelector('.measures').oninput=draw;draw()
 modal.addEventListener('close',()=>paper.remove(),{once:true})
}

