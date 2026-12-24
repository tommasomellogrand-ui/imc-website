'use strict';
// Stops 100+ are fictional episodes in real places. Coordinates mark the area, not literal doors.
const stops=[
 ['La Bussola','Lungomare Circe',13.1024,41.2375,'Trova il nostro ombrellone','Nel libro sotto il lettino spunta una foto di Cry con il cappello di paglia.'],
 ['La Stiva','Lungomare Circe, 32',13.09925,41.2331,'Servi i tavoli sul mare','Il cuoco scrive la ricetta degli spaghetti alle vongole dietro la comanda di Domy.'],
 ['Casa del Dolce','Via Sabaudia, 103',13.088851,41.243893,'Riempi il vassoio di bombe','Domy apre la scatola. «Quella con la crema è tua, mamma. Ho già messo il caffè sul fuoco!»'],
 ['Ristorante Il Convento','Piazza Mazzini, 4',13.08891,41.23286,'Sistema i posti a cena','Il tavolo è pronto. Cry porta a casa i segnaposto scritti a mano per rifarli in terrazza.'],
 ['Chez Louis','Viale Tittoni, 36',13.0941,41.24253,'Componi la pizza di famiglia','Domy si è ricordata anche dello spicchio senza olive. Sulla scatola disegna la villa.'],
 ['Tiki Bar','Corso Vittorio Emanuele',13.09003,41.232325,'Miscela il Tramonto di Cry','Arancia, lime e granatina. Domy trascrive la ricetta analcolica sul sottobicchiere.'],
 ['Il Veliero','Viale Europa, 41',13.10871,41.24471,'Guida il pedalò tra le boe','Nello scomparto del pedalò Cry ritrova il cappellino con una vela ricamata.'],
 ['Saporetti','Torre Paola · Sabaudia',13.03604,41.248897,'Allinea il profilo di Torre Paola','La torre coincide con il profilo della vecchia foto. Domy mette lo scatto nuovo accanto al primo.'],
 ['Le Streghe','Lungomare Pontino · Sabaudia',13.03152,41.2611,'Ricorda i simboli delle cabine','Dietro l’ultimo sportello è rimasta la conchiglia dipinta di quando Domy era piccola.'],
 ['Oasi di Kufra','Lungomare Pontino · Sabaudia',13.009469,41.300459,'Ritrova la camera delle vacanze','Nel cassetto della camera Domy ritrova il diario con la copertina color sabbia.'],
 ['Bar Centrale','Piazza Vittorio Veneto, 27',13.08853,41.23351,'Prepara il vassoio della colazione','Sul retro della cartolina del bar Cry scrive «Domenica si fa colazione a casa nostra».'],
 ['Tabaccheria della Torre','Accanto al Bar Centrale · Piazza Vittorio Veneto, 43',13.08873,41.23356,'Compra le sigarette di Cry','Cry ripone il pacchetto nella tasca laterale della borsa. Domy la aspetta in piazza.'],
 ['Pro Loco','Piazza Lanzuisi, 1',13.08838,41.23321,'Ritira il pass per il parcheggio','Cry mette il pass sul cruscotto. Ora può lasciare la macchina e fare un giro in paese.'],
 ['Bancomat di La Cona','Viale Tittoni, 90',13.09689,41.24216,'Preleva i contanti per la spesa','Cry separa le banconote per il mercato e conserva la ricevuta nel portafoglio.'],
 ['Macelleria Paride','Via Sabaudia, 61',13.09064,41.24372,'Pesa la carne per la grigliata','Cry mette i pacchi nella borsa termica. Domy aggiunge un rametto di rosmarino.'],
 ['Eurosconto','Via Ludovico Domenichelli · La Cona',13.09680,41.24262,'Trova il kit per la terrazza','Tra gli scaffali Cry trova anche le mollette di legno per appendere le foto sotto il pergolato.'],
 ['Perilli Altavilla','Lungomare Circe, 21',13.096244,41.230731,'Prepara Cry per la festa','Cry si guarda nello specchio. «Il ciuffo lo lasciamo così. E gli occhiali vanno sulla testa!»'],
 ['La Conchiglia sul Mare','Lungomare Circe, 13',13.09603,41.23051,'Ritrova la cabina di famiglia','Domy apre la cabina e ritrova il vecchio telo che useranno sugli scogli.'],
 ['Villa Penelope','Via Ammiraglio Bergamini, 1',13.09512,41.22929,'Ricomponi le cartoline degli ospiti','Le cartoline diventano un piccolo album per la camera degli ospiti.'],
 ['Hotel Maga Circe','Via Ammiraglio Bergamini, 7',13.09521,41.22857,'Ricalca i riflessi in piscina','Lia trasforma il riflesso in un motivo per il bordo della piscina della villa.'],
 ['C1 Cafe','Via Ammiraglio Bergamini · Porto',13.09336,41.22698,'Prepara il vassoio per la barca','Cry consegna la colazione sul molo. Mario le tiene da parte il cornetto caldo.'],
 ['Il Grottino al Porto','Via Ammiraglio Bergamini, 58',13.09374,41.22706,'Ricostruisci la ricetta del sugo','Cry trascrive i passaggi nel quaderno delle cene in giardino.'],
 ['Locanda degli Artisti','Via Ammiraglio Bergamini, 48',13.09397,41.22723,'Appendi i quadri del porto','Domy sceglie una stampa per il salotto della villa.'],
 ['Mariolino Pescheria','Via Ammiraglio Bergamini, 24',13.09420,41.22738,'Pesa il pescato per la grigliata','La cassetta è pronta. Gianni passa a ritirarla prima di salire in villa.'],
 ['AnnarellAmmare','Via Ammiraglio Bergamini, 14',13.09445,41.22756,'Abbina le pizze agli invitati','Cry segna i gusti di tutti sul retro del menù per la prossima serata.'],
 ['Parcheggio del porto','Via Ammiraglio Bergamini · Banchina',13.09362,41.22679,'Porta il carrello al molo','Mario scarica i cuscini del gozzo. Nessuno è finito in acqua!'],
 ['Cinema Anna Magnani','Piazza Vittorio Veneto · Centro storico',13.08881,41.23304,'Monta il film di famiglia','Alla fine della pellicola si vede Cry salutare dal balcone di Casa Barca.'],
 ['Chiesa di San Felice Martire','Centro storico · Piazza Lanzuisi',13.08919,41.23279,'Ricorda la sequenza delle campane','Domy annota i rintocchi accanto a una foto della piazza.'],
 ['Carabinieri','Piazza Luigi Lanzuisi, 2',13.08864,41.23273,'Riconosci il mazzo smarrito','Cry torna a casa con le vecchie chiavi della rimessa.'],
 ['Assassino – Paninari a Sangue Caldo','Piazzale San Francesco, 7',13.08888,41.23256,'Componi il panino di Mario','Mario divide il panino con Gianni sulla panchina prima di tornare in villa.'],
 ['Scuderie Templari','Via Giuseppe Garibaldi, 2/4',13.08935,41.23251,'Ricopia il motivo della tovaglietta','Vera userà il ricamo per preparare i tovaglioli della festa.'],
 ['Mercato','Centro storico · Zona piazzale San Francesco',13.08903,41.23235,'Compra i limoni per la granita','Con il succo Cry prepara la granita e con le scorze profuma la cucina.'],
 ['Grey Goose Caffè','Centro storico · Belvedere',13.08862,41.23226,'Consegna le colazioni al belvedere','Cry lascia un posto libero per Domy con la tazzina già pronta.']
];
const tags=['lido spiaggia','ristorante','pasticceria forno','trattoria','chez luis pizza pizzeria','aperitivo','pedalò','spiaggia','spiaggia','oasi di cupra hotel','caffè paese','tabaccaio del paese sigarette bar centrale','parcheggio pro loco','sportello atm la cina','macellaio carne la cona','negozio dei cinesi bazar casalinghi emporio'];
tags.push('parrucchiera parrucchiere capelli salone la conchiglia mare','spiaggia stabilimento conchiglia','hotel penelope','piscina maga circe','bar c1 cafè caffè porto','ristorante porto','ristorante porto','pesce pescheria porto','annarella ammare ristorante porto','parcheggio porto auto','cinema film paese','chiesa campane paese','chiavi caserma paese','panini paninari paese','ristorante templari paese','mercato limoni paese','grey goose caffe caffè paese');
const outings=[
 ['Una mattina in paese',[12,10,11,2],'Domy mette sul tavolo la cartolina del bar. «Ti ricordi quando mi portavi a scegliere le bombe? La prossima volta ti ci porto io.»'],
 ['La borsa da spiaggia',[0,6,7,8],'Cry appoggia le due foto di Torre Paola sul ripiano della rimessa. Tra uno scatto e l’altro Domy è diventata più alta di lei.'],
 ['Una sera al Circeo',[9,1,3,5],'Tra le pagine del diario spunta una lista di desideri. Domy ne spunta uno con la penna del ristorante. «Una casa da cui si vede il mare.»'],
 ['La prima grigliata',[13,14,15,4],'Le foto oscillano sul filo della terrazza. Cry ha ordinato la pizza anche per chi arriva tardi. A casa sua c’è sempre posto.'],
 ['La festa sul lungomare',[16,17,18,19],'Domy ritrova il fermaglio di Cry sulla prima pagina dell’album. «Lo metti anche stasera?»'],
 ['Un tavolo al porto',[20,21,22,23,24],'Sul tavolo della villa arrivano i piatti del porto. Mario appende la stampa del gozzo proprio sopra la credenza.'],
 ['Dal molo alla piazza',[25,26,27,28],'Nel filmato si vedono le chiavi della rimessa in mano a Cry. «E io che le cercavo da un’estate!»'],
 ['Domenica in paese',[29,30,31,32],'Il profumo dei limoni e il ricamo sulla tovaglia riportano Cry alle colazioni in piazza con Domy.']
];
zones.push('I posti del cuore');
stops.forEach(([name,address,x,y,title,result],n)=>{
 const place=100+n;
 landmarks.push([name,...geo(x,y)]);
 byPlace.push({place,id:100+place,ch:2,cost:0,side:true,outing:true,address,title,result})
});
mainJobs[0].cost=0;
const routesById=[...mainJobs,...byPlace.filter(j=>j.side)];
const jobId=id=>routesById.find(j=>j.id===id);
const requires={1:[0],2:[1],3:[2],5:[4],6:[5],7:[6],9:[7,8],10:[9],12:[11],13:[12],15:[11,12,13,14],17:[16],18:[16],19:[16,18],20:[17,19],22:[21],23:[22],24:[23],25:[21,22,24],27:[26],28:[27],29:[27],30:[27,28,29]};
const storyKey=j=>j.place<0?300+j.id:j.place;
const events={};
const spec=j=>events[storyKey(j)];
const kit=(id,person,item,prompt,kind,data,answer)=>{events[id]={person,item,prompt,kind,data,answer}};
const partsOf=s=>s.split('|');
const pick=(i,p,o,q,goods,a)=>kit(i,p,o,q,'pick',partsOf(goods),a.split('').map(Number));
const order=(i,p,o,q,goods)=>kit(i,p,o,q,'order',partsOf(goods));
const pair=(i,p,o,q,goods)=>kit(i,p,o,q,'pair',partsOf(goods).map(s=>s.split('/')));
const sum=(i,p,o,q,units,values,n,goal)=>kit(i,p,o,q,'sum',{units,values,n,goal});
const ink=(i,p,o,q,bits,mirror=0)=>kit(i,p,o,q,'ink',bits,mirror);
const path=(i,p,o,q,route)=>kit(i,p,o,q,'path',route);
const set=(i,p,o,q,goods,values)=>kit(i,p,o,q,'set',partsOf(goods),values);
const flip=(i,p,o,q,moves)=>kit(i,p,o,q,'flip',moves);
const faces=(i,p,o,q,icons)=>kit(i,p,o,q,'faces',partsOf(icons));
// The outings are accessible from the first minute.
kit(100,'Domy','Foto col cappello','Conta le file dal mare. Siamo una fila dietro la seconda, due posti a destra della passerella centrale. Il numero sul parasole è sbiadito.','beach',null,14);
pair(101,'Nico · sala','Ricetta delle vongole','Il vento ha mischiato le comande. Ricongiungi ogni tavolo al piatto richiesto.','2 · niente pesce/Orto grigliato|5 · pesce intero/Orata al forno|7 · pasta lunga/Spaghetti alle vongole|9 · solo crudo/Tartare di tonno');
set(102,'Domy','Vassoio di bombe','Una dozzina per domattina. Due al cioccolato, il doppio alla crema. Al pistacchio due in più di quelle vuote.','Crema|Cioccolato|Pistacchio|Vuote',[4,2,4,2]);
order(103,'Domy','Segnaposto di lino','Fila vista mare, da sinistra. Io sto tra te e Tom, subito alla tua destra. Zia si siede all’estremità destra, vicino a nonna. Tu sei al primo posto.','Cry|Domy|Tom|Nonna|Zia');
pick(104,'Leo · banco pizza','Pizza della domenica','Dividi la pizza in quattro gusti. Una verdura viola, un formaggio affumicato, un salume piccante e un fungo. Niente olive.','Scamorza affumicata|Zucchine|Porcini|Prosciutto cotto|Melanzane|Olive|Salame piccante|Mozzarella','0246');
kit(105,'Domy','Ricetta del Tramonto','Prepara il mio analcolico. Devi versare esattamente 4 cl di granatina. Hai solo due misurini da 5 e 3 cl.','pour');
path(106,'Teo · spiaggia','Cappellino con vela','Passa le boe in ordine e rientra al pontile seguendo il percorso più corto.',[20,15,10,11,12,7,2,3,4,9,14,13,18,23,24]);
ink(107,'Domy','Dittico di Torre Paola','La vecchia stampa è al contrario. Riporta la sagoma della torre come la vediamo dalla spiaggia.', '10100111001100011110',1);
faces(108,'Domy','Conchiglia dipinta','Le cabine hanno simboli a coppie. Ricordali prima che il bagnino chiuda gli sportelli.','☾|✶|☀|♨|⚓|♧');
pick(109,'Domy','Diario color sabbia','La camera era lato mare. Il piano era pari, la somma delle tre cifre era 9 e il numero finiva con una cifra dispari.','225 · Lago|324 · Mare|243 · Mare|441 · Lago|421 · Mare|432 · Mare','2');
pair(110,'Marta · al banco','Cartolina del bar','Prima di sederci, aiutami con il vassoio dei soliti quattro.','Cry · poco latte/Macchiato|Domy · cacao in tazza/Cioccolata|Tom · solo caffè/Espresso|Zia · senza caffeina e latte/Orzo in acqua');
sum(111,'Cry','Pacchetto di sigarette','Per le mie sigarette servono 5,70 € di gioco. Trova la cifra esatta con cinque monete.','cent',[200,50,100,20,200,10,50,100],5,570);
pick(112,'Ada · sportello','Pass parcheggio','Controlla il pass della nostra storia. La targa finisce per 27, serve per tutto luglio in zona blu, anche dopo le 18.','27 · Blu · fino alle 18|72 · Blu · luglio 24 h|27 · Blu · agosto 24 h|27 · Blu · luglio 24 h|27 · Verde · luglio 24 h|27 · Blu · solo oggi','3');
set(113,'Cry','Busta per la spesa','Sportello di gioco. Preleva 120 € in sei banconote, con un solo taglio da 50. Non occorrono carte o codici.','10 €|20 €|50 €',[3,2,1]);
sum(114,'Domy','Borsa termica','Quattro pacchi per sei persone, 300 grammi a testa. La bilancia deve segnare il peso esatto.','g',[280,430,540,370,480,520,610,320],4,1800);
pick(115,'Cry','Kit da terrazza','Mi servono tre articoli. Fissa le foto senza forarle, proteggi il tavolo dalla pioggia e illumina il pergolato senza presa.','Puntine|Lampadine a filo|Mollette di legno|Telo incerato|Luci solari|Tovaglia di lino|Graffette','234');
// The six renovation chapters. Inventory prerequisites refer to earlier story beats.
pick(4,'Domy','Calco della serratura','Mamma, sulla busta si legge un numero di due cifre. La seconda è il doppio della prima e la somma fa nove. Sulla colonna c’è un limone.','18 · Limone|36 · Pino|42 · Vela|36 · Limone|63 · Limone|24 · Limone','3');
pick(51,'Aldo · fabbro','Buono del fabbro','Il calco ha 5 denti e foro tondo. Trova il preventivo in ottone con queste misure, entro 35 €.','5 · Tondo · Ferro · 29 €|4 · Tondo · Ottone · 31 €|5 · Tondo · Ottone · 34 €|5 · Ovale · Ottone · 25 €|5 · Tondo · Ottone · 38 €|6 · Tondo · Ottone · 33 €','2');
order(52,'Aldo · fabbro','Chiave col limone','Allinea le cinque tacche della chiave. Il sole fra mare e pino, il pino subito prima della luna. Prima la casa, poi il mare.','Casa|Mare|Sole|Pino|Luna');
flip(303,'Cry','Numero in ceramica','La chiave gira a metà. Fai rientrare tutti i perni color ottone della serratura.',[0,4,6,7]);
path(304,'Domy','Spazzola di saggina','Segui il rampicante dalla base al bordo. Staccalo senza strappare i fiori.',[0,5,10,15,16,17,12,7,8,9,14,19,24]);
flip(305,'Cry','Disegno della vasca','La patina resiste tra le piastrelle. Pulisci tutti i riquadri color rame.',[1,2,4,5,8]);
pick(306,'Gianni · idraulico','Raccordo rotto · 20 mm','Confronta le due letture di ogni tubo. La perdita è sul tratto con il calo più forte a parità di tempo.','A · 82 → 70|B · 76 → 48|C · 96 → 76|D · 70 → 29|E · 62 → 27|F · 89 → 57','3');
pick(50,'Gianni · idraulico','Gomito in ottone da 20 mm','Il pezzo rotto è un gomito di ottone a 90°, da 20 mm, con due filetti interni (F/F). Quale ricambio combacia?','20 mm · F/F · 45° · Ottone|25 mm · F/F · 90° · Ottone|20 mm · M/F · 90° · Ottone|20 mm · F/F · 90° · PVC|20 mm · F/F · 90° · Ottone|20 mm · M/M · 90° · Ottone','4');
ink(30,'Lia · ceramista','Bordo di maiolica','Ricostruisci la metà mancante della greca. Le due estremità del bordo si guardano.','1101001101001011',1);
kit(309,'Gianni · idraulico','Fontana in funzione','Ho rimontato il gomito nuovo. Ruota i tratti di tubo finché l’acqua raggiunge ogni casella.','pipes');
set(60,'Rosa · vivaio','Vasi per la fontana','Prendiamo 15 vasi. I gerani sono il doppio delle lavande. Quattro vasi di basilico e due di salvia.','Gerani|Lavande|Basilico|Salvia',[6,3,4,2]);
sum(96,'Nino · falegname','Progetto del pergolato','Unisci tre travi per una campata esatta di cinque metri, senza tagli.','cm',[130,154,180,190,195,220,211,167],3,500);
pick(34,'Domy','Sei sedie di paglia','Sulla ricevuta c’è scritto “Corte”. La porta ha un numero dispari, una sedia impagliata e un’insegna verde.','14 · Verde · Paglia|21 · Verde · Cuoio|17 · Blu · Paglia|15 · Verde · Paglia|13 · Rossa · Cuoio|20 · Verde · Paglia','3');
pick(32,'Vera · sartoria','Tovaglia in lino','Il tavolo per sei misura 180 × 90 cm. Voglio una caduta di 25 cm su tutti i lati, in lino naturale.','Lino 205 × 115|Cotone 230 × 140|Lino 230 × 140|Lino 230 × 115|Lino 215 × 140|Lino 240 × 145','2');
sum(90,'Domy','Cesta della cena','Al banco del mercato prendi quattro cestini di pomodori diversi per le bruschette. Ci servono due chili.','g',[240,370,610,530,320,490,700,460],4,2000);
pair(315,'Domy','Foto della prima cena','Sistema la tavola. Porta ciascun oggetto nella posizione descritta sul mio biglietto.','A sinistra del piatto/Forchetta|A destra, lama interna/Coltello|Sopra, per il dolce/Cucchiaino|In alto a destra/Calice');
ink(39,'Lia · ceramista','Cartone della stella','Ricalca la stella sul cartone per il fondo della piscina.','00100111110111001010');
pick(74,'Gianni · idraulico','Pompa della piscina','L’etichetta del modello dice serie M, seconda cifra tripla della prima e finale B. Cerca il pezzo nel furgone.','M24B|N26B|M26D|M39B|M36B|N39B','3');
sum(79,'Teo · trasporti','Bancale di tessere','Riempi il bancale con quattro scatole intere. Il carico previsto è di 96 kg.','kg',[16,23,26,31,34,19,25,28],4,96);
ink(319,'Lia · ceramista','Stella posata','Le tessere si posano dal lato opposto al cartone. Rifletti il disegno dal basso verso l’alto.','00100111110111001010',2);
kit(320,'Cry','Chiave della piscina','Per provare il galleggiante servono 4 litri esatti nella tanica grande. Usa i due recipienti da 5 e 3 litri.','pour');
ink(0,'Domy','Profilo della grotta','Seguendo il disegno della cartolina riporta l’arco che si vede dal mare.','01110100011000110001');
path(5,'Domy','Traccia della scalinata','Ritrova sul disegno il tratto di ringhiera tra le svolte numerate.',[20,21,16,11,6,7,8,13,18,19,14,9,4]);
kit(10,'Domy','Sequenza dei lampi','Osserva la sequenza del faro. Poi riproducila sulle lanterne da sinistra a destra, nell’ordine dei lampi.','signal',[0,2,1,1,3,0]);
pick(19,'Nico · luci','Lanterne del sentiero','Metti nella borsa entrambe le lampade da esterno a luce calda, una da parete e una da terra.','Calda · Interno · Palo|Calda · Esterno · Parete|Fredda · Esterno · Palo|Calda · Esterno · Palo|Neutra · Esterno · Parete|Calda · Interno · Parete','13');
flip(325,'Domy','Foto della scala accesa','Spegni le spie arancioni del quadro per accendere la luce di ogni gradino.',[0,2,3,4,7]);
pick(40,'Domy','Foto del gozzo','Guarda le prue. Cerchiamo una striscia verde tra due blu con il nome che finisce in O.','Argo · Verde Blu Verde|Circe · Blu Verde Blu|Milo · Blu Blu Verde|Argo · Blu Verde Blu|Enea · Blu Verde Blu|Vento · Verde Blu Blu','3');
order(41,'Toni · maestro d’ascia','Ricevuta del cantiere','Rimetti in ordine le foto del restauro. Prima si vede il gozzo sulla gru, alla fine il collaudo. Il colore viene dopo il fondo.','Alaggio|Vecchie tavole rimosse|Tavole nuove|Fondo|Colore|Collaudo');
sum(80,'Toni · cordaio','Cime di ormeggio','Scegli tre spezzoni per i tre ormeggi. Il disegno ne richiede 38 metri in tutto.','m',[7,9,12,15,16,19,22],3,38);
pick(89,'Domy','Remi della villa','Scegli i due remi gemelli di frassino lunghi 220 cm. Uno per lato.','220 · Frassino · Sinistra|225 · Frassino · Destra|220 · Pino · Destra|220 · Frassino · Destra|200 · Frassino · Sinistra|220 · Faggio · Sinistra','03');
path(330,'Cry','Diario di bordo','Dal pontile alla casa. Segui i punti sulla carta di Domy e torna all’ormeggio prima del tramonto.',[24,19,14,9,4,3,2,7,12,11,10,15,20]);
// Coast, promontory and old town
ink(1,'Domy','Schizzo della caletta','Riporta le pieghe della scogliera viste da ovest.','11100110000110011110',1);
ink(2,'Lia · ceramista','Motivo sedimentario','Ripeti la venatura chiara per il bordo della doccia.','00110110000011110000');
path(3,'Domy','Negativo del bivio','Segui le pietre del viale visibili sul negativo di casa.',[0,1,6,11,16,17,18,13,8,9,4]);
pick(6,'Lia · ceramista','Cornice ad arco','La nicchia è larga 48 cm e alta 70. Trova l’arco più alto che ci sta, senza tagliare.','49 × 70|46 × 72|44 × 66|47 × 68|45 × 65|48 × 71','3');
order(7,'Rosa · giardino','Studio del sole','Ordina i momenti in cui il sole raggiunge il tavolo, dal primo raggio al crepuscolo.','06.58|07.15|09.04|12.12|16.50|19.03');
ink(8,'Domy','Stampa di Torre Fico','Usa il reticolo del mirino per trasferire la sagoma in verticale.','01100111001100011110');
sum(9,'Rosa · giardino','Paletti del vialetto','Servono 32 paletti. Carica tre fasci interi nel bagagliaio.','pz',[4,7,9,11,12,14,18],3,32);
ink(11,'Nino · falegname','Sagoma dei basamenti','Copia il profilo dei gradoni alla base della torre.','00100011101111110001');
ink(12,'Lia · ceramista','Disegno della lunetta','Completa il vetro a specchio per la finestra ad arco.','00110010101110010001',1);
faces(13,'Lia · ceramista','Campione di smalto','Cerca le coppie di riflessi sull’acqua.','💧|🌗|🐟|💎|⚓|☀');
pick(14,'Domy','Cartolina datata','La foto è precedente al 1990. Le ultime due cifre sommate fanno 15 e l’anno è pari.','1987|1996|1976|1984|1986|1969','4');
ink(15,'Domy','Ritratto al fortino','Capovolgi la vecchia veduta in verticale per far coincidere le mura.','10101111111010110001',2);
pair(16,'Lia · ceramista','Pietra degli stipiti','Sotto la torre ritrova i colori del campionario. Abbina ogni campione al materiale che lo ispira.','Grigio argento/Ardesia|Bianco latte/Gesso|Rosso bruciato/Mattone|Nero lucido/Ossidiana');
order(17,'Zia Lia','Fiaba di Circe','Riunisci i fogli della fiaba in ordine di racconto. Prima la nave, ultima la partenza.','Nave in vista|Sbarco|Incontro con la maga|Incantesimo|Incantesimo spezzato|Ritorno a bordo');
set(18,'Nino · falegname','Modello frangisole','Distribuisci 18 lamelle. Cinque a est. A sud tre più che a ovest.','Est|Sud|Ovest',[5,8,5]);
ink(20,'Nino · falegname','Trama di pietra','Imita l’incastro delle pietre per la pavimentazione del parcheggio.','11001001101110000011');
pick(21,'Cry','Pianta della panca','Vorrei il tramonto davanti e il vento da nord alle spalle della siepe. Scegli la seduta verso ovest con la siepe a nord.','Seduta N · Siepe O|Seduta O · Siepe S|Seduta E · Siepe N|Seduta O · Siepe N|Seduta S · Siepe O','3');
sum(22,'Nino · falegname','Sagoma della panca','Per la dima larga 176 cm metti in fila tre cartoni senza sovrapporli.','cm',[41,53,64,59,71,76,80],3,176);
faces(23,'Domy','Foto dei tralicci','Cerca le coppie di provini dello stesso rullino.','📡|⛰|📻|🌙|🌲|🌊');
path(24,'Nino · falegname','Profilo inciso','Traccia il crinale sul pannello della rimessa.',[20,15,16,11,6,7,2,3,8,13,14,19,24]);
ink(25,'Domy','Carta del monte','Segna i rilievi sulla carta in controluce, specchiando i punti.','00100011101110111111',1);
pick(26,'Domy','Cornice da parete','La stampa misura 13 × 18. Cerco un bordo di 2 cm su tutti i lati in legno chiaro.','15 × 20 · Faggio|17 × 22 · Ebano|17 × 22 · Faggio|19 × 24 · Faggio|13 × 18 · Rovere','2');
ink(27,'Domy','Panorama del lago','Nella foto si vede la torre riflessa nel lago. Riporta il riflesso.','00100011000110011111',2);
set(28,'Rosa · giardino','Planimetria del cortile','Dividi il cortile in 16 settori. Tieni quattro per il passaggio, il doppio per i tavoli e il resto per le aiuole.','Passaggio|Tavoli|Aiuole',[4,8,4]);
path(29,'Gianni · idraulico','Schema di raccolta','Collega le gronde alla cisterna sul mio disegno.',[4,3,8,13,12,11,6,5,10,15,20]);
faces(31,'Vera · sartoria','Tovaglioli ricamati','Riunisci le iniziali ricamate con lo stesso filo.','C|D|T|G|M|L');
sum(33,'Nino · falegname','Disegno dei gradini','Scegli quattro rampe del modellino per arrivare esattamente a 47 alzate.','alzate',[7,9,12,14,16,19,22,10],4,47);
pair(35,'Aldo · ferramenta','Maniglie in ottone','Ogni maniglia va in un cassetto con la stessa distanza tra i fori. Converti i cm in mm.','Credenza 9,6 cm/96 mm|Comò 12,8 cm/128 mm|Tavolo 6,4 cm/64 mm|Mobile 16 cm/160 mm');
order(36,'Lia · ceramista','Targa della villa','Disponi le lettere capovolte dal vento per leggere il nome del promontorio, CIRCEO.','C|I|R|C|E|O');
ink(37,'Nino · falegname','Profilo del corrimano','Riporta sul legno la curva dei gradini, dal lato opposto.','11000011000011000011',1);
flip(38,'Domy','Cornice dorata','Rimuovi le macchie dal bordo dorato della foto.',[1,3,6,8]);
// Port and La Cona
pick(42,'Mario · meccanico','Pietra ruvida','Gli scalini misurano 85 × 30 cm. Trova la lastra ruvida che non richiede tagli.','85 × 31 · Grezza|85 × 30 · Levigata|85 × 30 · Bocciardata|80 × 35 · Grezza|86 × 30 · Ruvida','2');
kit(43,'Mario · meccanico','Timone restaurato','Ripeti i segnali del cantiere per identificare la cassa del nostro timone.','signal',[3,1,0,2,1,3]);
ink(44,'Vera · sartoria','Tela a righe','Sul campione le righe si alternano. Tessi il lato che guarda il giardino.','10010100101001010010',1);
order(45,'Domy','Ritaglio di giornale','Sistema le righe del titolo, partendo dal nome del luogo.','Circeo,|una scoperta|tra le rocce|racconta|la preistoria');
order(46,'Toni · cantiere','Rosa dei venti','Segui la bussola in senso orario partendo da nord.','Tramontana N|Grecale NE|Levante E|Scirocco SE|Ostro S|Ponente O');
sum(47,'Nino · falegname','Doghe per la pedana','La pedana raggiunge i tre metri. Usa quattro pezzi senza scarti.','cm',[44,56,85,92,115,67,83],4,300);
faces(48,'Domy','Stampa di Torre Vittoria','Riunisci le vedute duplicate prima di montare la stampa.','🏰|🗼|🏠|⛵|🌲|🌅');
order(49,'Lia · ceramista','Tavolozza del tramonto','Ordina i campioni dai toni più chiari al buio. Il rosa viene prima del rosso.','Giallo pallido|Rosa|Rosso|Viola scuro|Nero');
order(53,'Mario · meccanico','Dischi per pavimenti','Dal più ruvido al più fine. Ordina i dischi per numero crescente di grana.','P40|P80|P120|P220|P400|P800');
order(54,'Mario · meccanico','Buono per la ghiaia','Prima libera il piazzale. Il camion dei sassi precede il rullo, poi i mobili e per ultime le piante.','Sgombero|Ghiaia|Rullo|Mobili|Piante');
sum(55,'Mario · meccanico','Spago per i posti auto','Un rettangolo di 8 metri per 5. Scegli tre rocchetti per coprire esattamente il perimetro di 26 metri.','m',[3,6,7,9,10,13,16],3,26);
pick(56,'Vera · sartoria','Tessuto da esterni','Due campioni resistono sia al sole che alla pioggia. Mettili entrambi nella borsa.','Lino · Sole|Tela · Sole e pioggia|Raso · Interno|Nylon · Pioggia|Acrilico · Sole e pioggia|Cotone · Sole','14');
pair(57,'Mario · meccanico','Cerniere delle persiane','Abbina ogni sportello alla sua cerniera. Il numero indica i fori, S e D il verso.','3 · Sinistra/S3|4 · Destra/D4|2 · Destra/D2|4 · Sinistra/S4');
set(58,'Vera · sartoria','Reti per le camere','Taglia dodici reti. In mansarda due, al primo piano il doppio, il resto al piano terra.','Mansarda|Primo piano|Piano terra',[2,4,6]);
faces(59,'Zia Lia','Busta delle estati','Le stampe hanno piccoli timbri sul retro. Metti insieme i ricordi della stessa estate.','82|91|04|06|13|18');
// Mezzomonte, the beaches, Sisto and the countryside
ink(61,'Gianni · idraulico','Schizzo dello zampillo','Ricalca la curva dell’acqua prima di scegliere l’ugello.','01110100011000100001');
pair(62,'Rosa · vivaio','Cassette di terracotta','Riconosci le aromatiche dalle etichette con la ricetta di casa.','Pesto/Basilico|Salsa alla menta/Menta|Burro e foglie argentate/Salvia|Patate agli aghi/Rosmarino');
ink(63,'Rosa · vivaio','Pianta dei dieci orti','Usa le dieci stanze come modello dell’orto, dal lato opposto.','11001100010111000101',1);
order(64,'Domy','Pagina di Selvapiana','I ritagli vanno nell’album partendo dal più vecchio.','Maggio 1980|Luglio 1980|Aprile 1986|Giugno 1991|Marzo 2000');
sum(65,'Rosa · vivaio','Terriccio per le aiuole','Tre aiuole da 40 litri. Scegli quattro sacchi interi per riempirle.','l',[15,22,24,36,45,21,30],4,120);
pick(66,'Rosa · vivaio','Telo per la serra','Copri una superficie di 3 × 5 metri con 50 cm di avanzo su ciascun lato. Prendi il telo trasparente della misura esatta.','3,5 × 5,5 · Chiaro|4 × 6 · Scuro|4 × 6 · Chiaro|4 × 5 · Chiaro|5 × 7 · Chiaro','2');
ink(67,'Domy','Freccia in legno','Sul cartello di ritorno la freccia deve puntare dalla parte opposta.','00100000101111100010',1);
order(68,'Rosa · vivaio','Vasi grandi','Carica i vasi partendo dal diametro maggiore.','52 cm|43 cm|37 cm|29 cm|24 cm|19 cm');
pick(69,'Mario · meccanico','Carriola riparata','Sulla nostra ruota ci sono otto raggi e un mozzo da 20. Il telaio era verde.','Verde · 6 · 20|Rosso · 8 · 20|Verde · 8 · 18|Verde · 8 · 20|Blu · 8 · 18','3');
ink(70,'Lia · ceramista','Fregio per la doccia','Specchia la merlatura della torre sul bordo destro.','11010100101111101001',1);
pair(71,'Vera · sartoria','Stuoie da spiaggia','Il numero sulla stuoia indica i centimetri. Abbina le misure ai lettini.','1,55 m/155|1,80 m/180|1,95 m/195|1,70 m/170');
flip(72,'Mario · meccanico','Lampare del portico','Spegni le spie incandescenti per recuperare i vecchi paralumi.',[0,2,5,6]);
pick(73,'Vera · sartoria','Ombrelloni crema','Servono due ombrelloni color crema. La base accoglie solo aste da 32 mm, sia dritte che curve.','Crema · 30 · Curva|Sabbia · 32 · Dritta|Crema · 32 · Curva|Bianco · 32 · Curva|Crema · 32 · Dritta|Crema · 34 · Dritta','24');
faces(75,'Lia · ceramista','Vetro satinato','Ritrova le coppie di simboli incisi sui vetri.','◈|◉|☀|♢|✤|✧');
ink(76,'Domy','Acquerelli delle due cale','Affianca il secondo acquerello al primo. Le due spiagge si guardano.','10000111000111000011',1);
set(77,'Gianni · idraulico','Copertura avvolgibile','La copertura ha venti stecche. Quattro finali, le centrali sono il triplo delle iniziali.','Iniziali|Centrali|Finali',[4,12,4]);
faces(78,'Domy','Foto del primo bagno','Riconosci le fantasie degli ombrelloni uguali nei provini.','☂|☀|⚓|☁|☾|✹');
sum(81,'Toni · cantiere','Parabordi di famiglia','Ritira tre coppie di parabordi. La somma dei diametri indicati sui tre cartellini è 69 cm.','cm',[13,17,21,24,28,32,35],3,69);
order(82,'Vera · sartoria','Bandierina ricamata','Ricama sul gagliardetto il vecchio nome ARGO, poi la stella.','A|R|G|O|★');
ink(83,'Vera · sartoria','Telo di prua','Capovolgi la sagoma della prua per il taglio della stoffa.','00100011000111011111',2);
pick(84,'Toni · cantiere','Registro di Argo','La barca ha quattro lettere, finisce in O e fu registrata dopo il 1978 ma prima del 1984.','ARGO 1977|ALBA 1980|ARGO 1982|VENTO 1981|ORO 1983','2');
set(85,'Rosa · vivaio','Ghirlanda del varo','Infila diciotto camelie. Le rosse sono sei, le bianche il doppio delle rosa.','Bianche|Rosa|Rosse',[8,4,6]);
pick(86,'Domy','Cassetta degli ami','Sulla nostra scatola c’è una C incisa, due ganci e il fondo color mare.','C · 1 · Blu|D · 2 · Blu|C · 2 · Blu|C · 2 · Rosso|G · 2 · Verde','2');
ink(87,'Nino · falegname','Mattoni della rimessa','Completa a specchio il disegno a spina di pesce.','10010010010010001001',1);
pair(88,'Mario · meccanico','Banco del nonno','Riordina il banco mettendo ogni attrezzo accanto al lavoro giusto.','Misura/Metro|Stringi/Morsa|Leviga/Carta abrasiva|Segna/Matita');
order(91,'Rosa · vivaio','Progetto della siepe','Dal cancello verso casa i colori seguono l’alba. Bianco, poi rosa. Il rosso fra corallo e viola.','Bianco|Rosa|Corallo|Rosso|Viola');
sum(92,'Nino · falegname','Cassette dell’orto','Quattro cassette affiancate devono coprire esattamente 240 cm.','cm',[35,42,46,57,65,68,72,83],4,240);
sum(93,'Domy','Pane per la cena','Tre pagnotte per un totale di un chilo e mezzo. Niente avanzi.','g',[280,360,450,530,600,690,760],3,1500);
set(94,'Rosa · vivaio','Piante di pomodoro','Nell’orto ci sono 24 posti. Metà per i datterini, quattro cuori di bue, il resto ciliegini.','Ciliegini|Cuori di bue|Datterini',[8,4,12]);
order(95,'Zia Lia','Ricetta della conserva','Ricostruisci il titolo del quaderno. Inizia con “La”, finisci con “nonna”.','La|conserva|di pomodoro|della|nonna');
pair(97,'Domy','Bottiglie da credenza','Scegli la bottiglia giusta per ciascun ripiano. Il numero sul vetro è in millilitri.','25 cl/250|75 cl/750|1 litro/1000|50 cl/500');
faces(98,'Domy','Cesto in vimini','Prima di chiudere il cesto trova le coppie del servizio da due.','🥄|🥛|🍴|🍽|🍎|🥐');
path(99,'Rosa · vivaio','Glicine del pergolato','Accompagna il glicine sui sostegni, dal vaso alla trave più alta.',[24,23,22,17,12,13,8,3,2,1,0]);

// Port, seafront and historic centre. The activities and dialogue are fictional.
pick(116,'Domy','Fermaglio di madreperla','Mamma, per la festa scegli due accessori. Devono stare fra i capelli, essere color avorio e senza strass.','Pettine avorio liscio|Fermaglio oro|Spilla avorio|Cerchietto avorio con strass|Forcina avorio opaca|Nastro rosso','04');
pick(117,'Cry','Telo a righe','La cabina ha un numero pari tra 30 e 60. Le cifre sommate danno 9 e le unità sono il doppio delle decine.','42|54|36|45|48|39','2');
faces(118,'Domy','Album degli ospiti','Riunisci le coppie di cartoline prima che gli ospiti ripartano.','☀|♧|⚓|✿|☾|♢|✦|♬');
ink(119,'Lia · ceramista','Bozzetto dei riflessi','Per il mosaico ci serve il disegno riflesso nell’acqua.','01100100111001010110',2);
set(120,'Mario · meccanico','Vassoio del molo','Dieci bevande. Due tè, il doppio di caffè rispetto ai cappuccini e due spremute in meno dei caffè.','Caffè|Cappuccini|Tè|Spremute',[4,2,2,2]);
order(121,'Cry','Ricetta del porto','Parti dall’olio e finisci con il prezzemolo. Metti l’aglio prima dei pomodorini e unisci la pasta soltanto quando il sugo è pronto.','Olio|Aglio|Pomodorini|Pasta|Prezzemolo');
order(122,'Domy','Stampa del gozzo','Il faro è al centro. La vela è subito a destra del faro. A sinistra ci sono l’ancora, poi il gozzo. Il tramonto chiude la fila.','Ancora|Gozzo|Faro|Vela|Tramonto');
sum(123,'Gianni · idraulico','Cassetta del pescato','Scegli quattro confezioni diverse per arrivare a due chili esatti.','g',[280,320,410,470,510,590,620,740],4,2000);
pair(124,'Cry','Menù della pizza','Abbina ogni richiesta alla sua pizza.','Mario · solo pomodoro e origano/Marinara|Domy · mozzarella e basilico/Margherita|Cry · verdure grigliate/Ortolana|Gianni · salame piccante/Diavola');
path(125,'Mario · meccanico','Cuscini da barca','Passa tra le auto e raggiungi il gozzo con il carrello seguendo le soste numerate.',[20,21,16,11,12,17,18,19,14,9,8,7,2,3,4]);
order(126,'Domy','Pellicola delle vacanze','Dal mattino alla sera. Dopo il caffè c’è il bagno, poi il pranzo al porto. Il saluto dal balcone viene dopo il tramonto.','Caffè|Bagno|Pranzo|Tramonto|Saluto');
kit(127,'Domy','Cartolina del campanile','Guarda quali campane si illuminano. Ripeti i sei rintocchi nello stesso ordine.','signal',[3,1,2,0,2,1]);
pick(128,'Cry','Chiavi della rimessa','Nel cassetto degli oggetti ritrovati, cerca tre chiavi su un anello con un ciondolo blu. Una sola chiave è in ottone.','3 chiavi · blu · 2 ottone|2 chiavi · blu · 1 ottone|3 chiavi · verde · 1 ottone|3 chiavi · blu · 1 ottone|4 chiavi · blu · 1 ottone','3');
order(129,'Mario · meccanico','Panino del meccanico','Dal basso. Sul pane va l’insalata. La carne sta fra insalata e formaggio. Il pomodoro tocca il pane di sopra.','Base|Insalata|Carne|Formaggio|Pomodoro|Calotta');
ink(130,'Vera · sartoria','Ricamo della cena','Riporta il ricamo sul rovescio della stoffa, come in uno specchio.','10100111100010101100',1);
sum(131,'Cry','Limoni del mercato','Servono tre sacchetti per un chilo e mezzo di limoni. Usa soltanto quelli già pesati.','g',[220,340,380,460,510,580,660,740],3,1500);
pair(132,'Domy','Tazzina del belvedere','Il vento ha sparso i bigliettini. Rimetti ogni colazione al posto giusto.','Cry · senza caffeina/Decaffeinato|Gianni · solo frutta/Spremuta|Mario · caffè e poca schiuma/Macchiato|Domy · tè e agrumi/Tè al limone');
