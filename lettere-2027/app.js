'use strict';
const $=id=>document.getElementById(id);
const modal=$('modal'), content=$('content'), action=$('action'), clock=$('clock');
const two=n=>String(n).padStart(2,'0');
const format=(t,options)=>new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',...options}).format(new Date(t*1000));
const date=t=>format(t,{day:'numeric',month:'long'}).replace(/^1 /,'1° ');
let data, start, timer, busy=false;
let code=location.hash.slice(1);
try{
  if(!code) code=sessionStorage.getItem('invito27')||'';
}catch{}
window.addEventListener('hashchange',()=>location.reload());
const stars=$('stars');
for(let i=0;i<270;i++){
 const node=document.createElement('span'),size=Math.random()*1.7+.6;
 node.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;opacity:'+(Math.random()*.7+.18)+';width:'+size+'px;height:'+size+'px';
 if(i%18===0){node.className='bright';node.style.animationDelay=-i*.19+'s'}
 stars.append(node);
}
function node(tag,text,parent=content){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
}
function show(label,title){
 $('label').textContent=label;$('heading').textContent=title;content.replaceChildren();
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;$('heading').focus({preventScroll:true});
}
$('close').onclick=()=>modal.close();
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
function read(i,back=false){
 if(!data)return;
 const intro=i===-1;
 if(!intro&&!data.opened[i])return;
 const [title,one,more,ps]=intro?data.intro:data.opened[i];
 show(intro?'Prima di cominciare':'Lettera '+two(i+1)+'   ·   '+date(data.dates[i])+' 2027',title);
 node('p',one);node('p',more);node('p',ps).className='ps';node('div',data.from).className='signature';
 const b=node('button',back?'Tutte le lettere':'Chiudi');b.className='return';b.onclick=back?archive:()=>modal.close();
}
function archive(){
 show('2027   ·   '+data.opened.length+' su 52 disponibili','Le nostre lettere');
 let group,month,current=Math.max(0,data.opened.length-1);
 const intro=node('button','La dedica di '+data.from);intro.className='intro';intro.onclick=()=>read(-1,true);
 data.dates.forEach((t,i)=>{
   const m=format(t,{month:'long'});
   if(m!==month){
    month=m;group=node('details','');node('summary',m,group);
    group.addEventListener('toggle',()=>{if(group.open)content.querySelectorAll('details').forEach(el=>{if(el!==group)el.open=false})});
   }
   if(i===current)group.open=true;
   const b=node('button','',group);b.className='row';node('span',two(i+1),b);node('span',data.opened[i]?.[0]||'Busta chiusa',b);node('time',date(t),b);
   b.disabled=!data.opened[i];b.onclick=()=>read(i,true);
 });
}
$('archive').onclick=archive;
$('dedication').onclick=()=>read(-1);
function tick(){
 const n=data.opened.length;if(n>=52)return;
 const left=Math.ceil(data.dates[n]-data.now-(performance.now()-start)/1000);
 if(left<=0){clearInterval(timer);clock.hidden=true;load();return}
 const digits=[Math.floor(left/86400),Math.floor(left%86400/3600),Math.floor(left%3600/60),left%60];
 clock.querySelectorAll('strong').forEach((el,i)=>el.textContent=two(digits[i]));
}
let fetchingPhoto=false;
async function loadPhoto(){
 if(fetchingPhoto||$('photo').hasAttribute('src'))return;
 fetchingPhoto=true;
 try{
  const response=await fetch('index.php?api=photo',{method:'POST',body:new URLSearchParams({invite:code}),cache:'no-store'});
  if(!response.ok||!response.headers.get('content-type')?.includes('image/jpeg'))return;
  const img=$('photo');
  img.src=URL.createObjectURL(await response.blob());
  await img.decode();
  $('portrait').hidden=false;
  $('keepsake').classList.add('family');
 }catch{
  $('photo').removeAttribute('src');
 }finally{fetchingPhoto=false}
}
$('portrait').onclick=()=>{
 show('PS: I Love You','Noi tre');
 const full=$('photo').cloneNode();
 full.removeAttribute('id');
 full.className='fullPhoto';
 content.append(full);
};
function display(){
 const n=data.opened.length;
 $('title').textContent='Per '+data.to;
 loadPhoto();
 $('lead').textContent='Ogni venerdì, una lettera e un po’ di tempo per noi.';
 $('archive').hidden=$('dedication').hidden=false;
 $('envelope').disabled=false;
 $('envelope').setAttribute('aria-label',n?'Apri la lettera '+n:'Leggi la dedica');
 $('envelope').onclick=action.onclick=()=>read(n-1);
 action.hidden=!n;action.textContent='Apri la lettera '+two(n);
 $('message').textContent=n?(n===52?'Tutte le 52 lettere sono tue.':'La prossima si apre il '+date(data.dates[n])):'La prima lettera si apre il 1° gennaio 2027';
 $('message').className=n?'':'locked';
 clock.hidden=n>0;
 clearInterval(timer);if(n<52){timer=setInterval(tick,1000);tick()}
}
async function load(){
 if(busy)return;
 if(!code){$('message').textContent='Apri il link completo che hai ricevuto per entrare.';return}
 busy=true;
 try{
  const res=await fetch('index.php?api=1',{method:'POST',body:new URLSearchParams({invite:code}),cache:'no-store'});
  if(res.status===403){$('message').textContent='Questo invito non è valido. Riapri il link originale.';action.hidden=true;return}
  if(!res.ok)throw Error();
  const result=await res.json();
  if(!result.to||result.dates?.length!==52)throw Error();
  data=result;
  try{sessionStorage.setItem('invito27',code)}catch{}
  start=performance.now();display();
  if(modal.open&&content.querySelector('details'))archive();
 }catch{
  $('message').textContent='Non riesco a raggiungere la posta. Riproviamo?';
  action.textContent='Riprova';action.onclick=load;action.hidden=false;
 }finally{busy=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
window.addEventListener('online',load);
window.addEventListener('pageshow',e=>{if(e.persisted)load()});
load();
