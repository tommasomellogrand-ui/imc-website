const form=document.querySelector('form'), field=document.querySelector('input'), msg=document.querySelector('#info');
async function enter(v){
  const key=v.trim().split('#').pop();
  form.querySelector('button').disabled=true;
  msg.textContent='Apro il cancello…';
  try {
    let r=await fetch('index.php?enter=1',{method:'POST',headers:{'X-Cry':'1'},body:new URLSearchParams({key})});
    if(r.status===204){location.replace(location.pathname+location.search);return}
    msg.textContent='Invito non valido. Incolla il link completo.';
  }catch{msg.textContent='Controlla la connessione e riprova.'}
  form.querySelector('button').disabled=false;
}
form.onsubmit=e=>{e.preventDefault();enter(field.value)};
addEventListener('hashchange',()=>{if(location.hash.length>1)enter(location.hash)});
if(location.hash.length>1)enter(location.hash);
else if(location.pathname.startsWith('/cryescape/')&&!new URLSearchParams(location.search).has('migrated')){
 // Safari sends the original path-scoped cookie only to the original path.
 fetch('/crysescape/index.php?bridge=1',{method:'POST',headers:{'X-Cry':'1'},cache:'no-store'})
  .then(r=>{if(r.status===204&&!field.value&&!form.querySelector('button').disabled){
     const u=new URL(location.href);u.searchParams.set('migrated','1');location.replace(u.href)
   }}).catch(()=>{})
}
