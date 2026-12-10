export const fonti = {
  elements: 'https://www.pavingroup.com/boutiques/pavin-elements/',
  luxury: 'https://www.pavingroup.com/boutiques/pavin-luxury-goods/',
  designers: 'https://www.pavingroup.com/designers/',
  pavin: 'https://www.pavingroup.com/',
  antonia: 'https://www.antonia.it/pages/locations',
  shop: 'https://www.antonia.it/collections/saldi-uomo-scarpe'
};

export const reti = {
  elements: {nome:'Pavin Elements', gruppo:'Pavin Group',categorie:['Abbigliamento','Borse','Accessori'], fonte:fonti.elements},
  luxury: {nome:'Pavin Luxury Goods', gruppo:'Pavin Group',categorie:['Calzature','Borse','Accessori'], fonte:fonti.luxury},
  antonia: {nome:'Antonia', gruppo:'Antonia',categorie:['Abbigliamento','Calzature','Accessori'], fonte:fonti.antonia}
};

export const sedi = [
  ['elements','Padova','Veneto','Via Santa Lucia 39'],
  ['elements','Vicenza','Veneto','Corso Palladio 108'],
  ['elements','Verona','Veneto','Via Giuseppe Mazzini 35'],
  ['elements','Affi','Veneto','Via Giovanni Pascoli 11'],
  ['elements','Udine','Friuli-Venezia Giulia','Piazza Giacomo Matteotti 10'],
  ['elements','Bolzano','Trentino-Alto Adige','Via Museo 13'],
  ['luxury','Padova','Veneto','Via San Fermo 40'],
  ['luxury','Verona','Veneto','Via Cappello 9'],
  ['luxury','Vicenza','Veneto','Corso Palladio 27'],
  ['luxury','Treviso','Veneto','Via XX Settembre 1'],
  ['luxury','Trento','Trentino-Alto Adige','Galleria Garbari 1'],
  ['luxury','Torino','Piemonte','Piazza San Carlo 208'],
  ['antonia','Milano','Lombardia','Via Cusani 5'],
  ['antonia','Milano','Lombardia','Via Sant’Andrea 10']
].map(([rete,citta,regione,indirizzo])=>({rete,citta,regione,indirizzo}));

export const prodotti = [
  {marchio:'Adidas Originals',nome:'Samba OG bianche',categoria:'Calzature',euro:140,stagione:'PE 2026',fonte:'https://www.antonia.it/en-eu/products/adidas-originals-white-samba-og-sneakers-ih9148whi'},
  {marchio:'New Balance',nome:'Made in USA 1300 rosa',categoria:'Calzature',euro:220,fonte:fonti.shop},
  {marchio:'ASICS',nome:'Comme des Garçons Shirt × ASICS Gel bianche e blu',categoria:'Calzature',euro:360,fonte:fonti.shop},
  {marchio:'The Row',nome:'Sneakers in suede nere',categoria:'Calzature',euro:1130,fonte:fonti.shop}
].map(p=>({...p,gruppo:'Antonia'}));

export const designerPavin = ['Aquazzura','Aspesi','Barbour','Birkenstock','Canada Goose','Chloé','Fendi','Gucci','Herno','Hogan','Jil Sander','Jimmy Choo','Max Mara'];
export const gruppi = {
  'Pavin Group':{sito:fonti.pavin,instagram:'https://www.instagram.com/pavin_official/',marchi:designerPavin},
  'Antonia':{sito:'https://www.antonia.it/',shop:'https://www.antonia.it/',marchi:prodotti.map(p=>p.marchio)}
};
export const unici = values=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,'it'));
