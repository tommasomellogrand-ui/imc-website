const form = document.querySelector('#ricerca-retailers');
const country = form.elements.paese;
const results = document.querySelector('#elenco-retailers');
const status = document.querySelector('#stato-retailers');
const pages = document.querySelector('#pagine-retailers');
const endpoint = new URL('../api/retailers.php', import.meta.url);
const params = new URLSearchParams(location.search);
const names = new Intl.DisplayNames(['it'], {type:'region'});
const number = new Intl.NumberFormat('it');
const countryName = code => /^[A-Z]{2}$/.test(code || '') ? names.of(code) : '—';
const initialCountry = params.get('paese') || '';
form.elements.farfetch.value = params.get('farfetch') === '1' ? '1' : '';
form.elements.q.value = params.get('q') || '';
form.elements.citta.value = params.get('citta') || '';
if (/^[A-Z]{2}$/.test(initialCountry)) country.add(new Option(countryName(initialCountry), initialCountry, true, true));
let page = Math.max(1, Number(params.get('pagina')) || 1);
let timer, current, countriesReady = false;

function node(tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}
function makeTable(rows, links = [], farfetch = []) {
  const table = document.createElement('table');
  table.className = 'retailers';
  const header = table.createTHead().insertRow();
  for (const label of ['Insegna','Città','Provincia','Regione','Paese']) {
    const cell = node('th', label);
    cell.scope = 'col';
    header.append(cell);
  }
  const body = table.createTBody();
  for (const [index, record] of rows.entries()) {
    const row = body.insertRow();
    for (const value of [record.insegna, record.citta, record.provincia, record.regione, countryName(record.paese_iso)]) {
      const cell = row.insertCell();
      if (cell.cellIndex === 0 && links[index]) {
        const profile = node('a',value);
        profile.href = new URL('./'+encodeURIComponent(links[index])+'/',import.meta.url).href;
        cell.append(profile);
      } else cell.textContent = value || '—';
      if (cell.cellIndex === 0 && farfetch[index]) {
        const badge = node('span', 'Farfetch');
        badge.className = 'flag-farfetch';
        cell.append(' ', badge);
      }
    }
  }
  return table;
}
function button(label, fn, disabled = false) {
  const el = node('button', label);
  el.type = 'button';
  el.className = 'btn';
  el.disabled = disabled;
  el.onclick = fn;
  return el;
}
async function load() {
  current?.abort();
  const controller = new AbortController();
  current = controller;
  const url = new URL(endpoint);
  const local = new URL(location.href);
  for (const [k,v] of [...new FormData(form), ['pagina', String(page)]]) {
    const value = v.trim();
    if (value && !(k === 'pagina' && page === 1)) {
      url.searchParams.set(k,value);
      local.searchParams.set(k,value);
    } else local.searchParams.delete(k);
  }
  history.replaceState(null,'',local);
  if (!countriesReady) url.searchParams.set('opzioni','1');
  status.textContent = 'Caricamento delle anagrafiche…';
  pages.replaceChildren();
  results.replaceChildren();
  try {
    const response = await fetch(url, {signal:controller.signal});
    if (!response.ok) throw Error();
    const data = await response.json();
    if (current !== controller) return;
    if (data.paesi) {
      const chosen = country.value;
      country.replaceChildren(new Option('Tutti i paesi',''));
      for (const code of data.paesi.sort((a,b)=>countryName(a).localeCompare(countryName(b),'it'))) country.add(new Option(countryName(code),code));
      country.value = chosen;
      countriesReady = true;
    }
    page = data.pagina;
    status.textContent = data.totale ? number.format(data.totale)+' anagrafiche con insegna · Pagina '+number.format(page)+' di '+number.format(data.pagine) : 'Nessun risultato. Modifica i filtri di ricerca.';
    if (data.retailers.length) results.append(makeTable(data.retailers,data.schede.map((slug,i)=>slug || data.schede_base?.[i]),data.farfetch));
    if (data.pagine > 1) pages.append(button('Precedente',()=>{page--;load()},page===1),button('Successiva',()=>{page++;load()},page===data.pagine));
  } catch (error) {
    if (controller.signal.aborted) return;
    status.textContent = 'Archivio temporaneamente non disponibile.';
    pages.append(button('Riprova',load));
  }
}
form.oninput = () => {current?.abort(); clearTimeout(timer); page=1; timer=setTimeout(load,270)};
form.onsubmit = event => {event.preventDefault();clearTimeout(timer);page=1;load()};
form.onreset = () => {clearTimeout(timer);page=1;setTimeout(()=>{country.value='';load()},0)};
load();
