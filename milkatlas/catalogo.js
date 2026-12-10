export const fonti = {
  elements: 'https://www.pavingroup.com/boutiques/pavin-elements/',
  luxury: 'https://www.pavingroup.com/boutiques/pavin-luxury-goods/',
  designers: 'https://www.pavingroup.com/designers/',
  pavin: 'https://www.pavingroup.com/',
  antonia: 'https://www.antonia.it/pages/locations',
  shop: 'https://www.antonia.it/collections/saldi-uomo-scarpe'
};

const response = await fetch(new URL('./sedi.json', import.meta.url));
if (!response.ok) throw new Error('Elenco sedi temporaneamente non disponibile');
export const {reti, sedi, canaliGruppo} = await response.json();

export const prodotti = [
  {marchio:'Adidas Originals',nome:'Samba OG bianche',categoria:'Calzature',euro:140,stagione:'PE 2026',fonte:'https://www.antonia.it/en-eu/products/adidas-originals-white-samba-og-sneakers-ih9148whi'},
  {marchio:'New Balance',nome:'Made in USA 1300 rosa',categoria:'Calzature',euro:220,fonte:fonti.shop},
  {marchio:'ASICS',nome:'Comme des Garçons Shirt × ASICS Gel bianche e blu',categoria:'Calzature',euro:360,fonte:fonti.shop},
  {marchio:'The Row',nome:'Sneakers in suede nere',categoria:'Calzature',euro:1130,fonte:fonti.shop}
].map(p=>({...p,gruppo:'Antonia'}));

export const designerPavin = ['Aquazzura','Aspesi','Barbour','Birkenstock','Canada Goose','Chloé','Fendi','Gucci','Herno','Hogan','Jil Sander','Jimmy Choo','Max Mara'];
export const gruppi = {
  'Pavin Group':{...canaliGruppo['Pavin Group'],marchi:designerPavin},
  'Antonia':{...canaliGruppo.Antonia,marchi:prodotti.map(p=>p.marchio)}
};
export const unici = values=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,'it'));
