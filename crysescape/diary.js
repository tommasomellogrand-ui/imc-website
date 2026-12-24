'use strict';
// Numbers 0–99 index the geodata. Negative destinations are parts of the estate.
const parts=['Ingresso','Fontana','Terrazza','Piscina','Discesa al mare','Rimessa'];
const projects=['Il cancello chiuso','La fontana dimenticata','A cena con Domy','Il mosaico sommerso','Le luci della scogliera','Il gozzo di famiglia'];
const plots=[
 '«Mamma, guarda sotto il rampicante. Si vede ancora il nostro numero!»',
 '«Te la ricordi quando zampillava? Ho trovato un ritratto di te, proprio qui.»',
 '«Quest’estate si cena tutti fuori. E stavolta prepariamo la tavola insieme.»',
 '«Sul fondo c’era una stella marina. Ho conservato il disegno su una cartolina.»',
 '«Dal mare voglio riconoscere casa seguendo le luci dei gradini.»',
 '«Mi hai promesso un giro al tramonto. È ora di tirare fuori il gozzo!»'
];
const choices=[
 ['Verde pino','Blu notte','Ferro antico'],['Acqua turchese','Blu cobalto','Verde salvia'],['Miele','Rosa di sera','Bianco luna'],
 ['Laguna','Oltremare','Giada'],['Ambra','Perla','Pesca'],['Legno di teak','Rosso corallo','Blu mare']
];
const tints=[
 ['#28503d','#153764','#493d3a'],['#54dcd9','#3a87fc','#83b692'],['#ffd055','#ff9ac2','#fffcef'],
 ['#24d9d4','#1d76ff','#3ac48a'],['#ffb438','#fcfcff','#ff9669'],['#bc7633','#e53f3c','#2279b5']
];
// Each entry is a distinct errand, a keepsake or a job, and its visible consequence.
const notes=[
 ['Ritrova il profilo della grotta','Domy confronta il vecchio disegno con la costa. Il profilo indica la prima curva della scala.'],
 ['Disegna la caletta a ovest','Cry riconosce la seconda insenatura. La disegna sul retro della cartolina della villa.'],
 ['Ricalca le strisce di roccia','Le venature chiare diventano il motivo del bordo del mosaico.'],
 ['Riconosci il bivio di casa','Nella foto di Domy, il bivio è nascosto dai rami. Cry ritrova il punto in cui iniziava la siepe.'],
 ['Individua il vecchio cancello','Il numero sulla colonna coincide con quello della busta di famiglia. È la villa giusta.'],
 ['Rintraccia la vecchia svolta','La curva del sentiero compare in una diapositiva. Ora Cry sa dove finiva la vecchia ringhiera.'],
 ['Scegli una cornice per il presepe','La sagoma dell’arco ispira la nicchia che Cry vuole ricavare in salotto.'],
 ['Controlla la luce del mattino','Cry segna sul taccuino il lato più luminoso per la colazione in terrazza.'],
 ['Inquadra la torre dalla costa','Una fotografia in verticale completa la coppia di stampe per il corridoio.'],
 ['Ritira i paletti per il vialetto','Il giardiniere consegna i paletti numerati. Adesso si possono segnare i bordi del viale.'],
 ['Prova il ritmo delle lanterne','Dal belvedere Domy studia i lampi del faro. Sceglie luci basse e continue per la scala.'],
 ['Disegna il basamento della torre','La nuova base dei lampioncini riprenderà la forma della torre.'],
 ['Ricopia il motivo della lunetta','Cry ne fa uno schizzo per la vetrata dell’ingresso.'],
 ['Fotografa i riflessi della vasca','Il campione di smalto scelto da Domy diventa il blu della doccia esterna.'],
 ['Ritrova la data della cartolina','Una veduta della batteria permette a Cry di datare la vacanza della prima estate.'],
 ['Sovrapponi due vedute del fortino','Domy riconosce il promontorio sullo sfondo di un vecchio ritratto. Lo aggiunge all’album.'],
 ['Abbina la pietra degli stipiti','La tonalità della torre è quella che mancava alla tavolozza delle finestre.'],
 ['Recupera il racconto della maga','Domy registra la fiaba di Cry per la serata dei bambini in giardino.'],
 ['Scegli le schermature frangisole','Cry osserva come le lamelle proiettano ombra. Annota l’inclinazione per il pergolato.'],
 ['Ritira le lampade di prova','L’elettricista incontra Cry in piazza e le consegna due modelli da provare al crepuscolo.'],
 ['Copia il disegno delle mura','Cry riprende lo schema dei blocchi per la pavimentazione del parcheggio.'],
 ['Orienta la panca panoramica','La vista dalle Crocette suggerisce come disporre la seduta del giardino.'],
 ['Incontra il falegname al piazzale','Domy ritira la sagoma in cartone della panca. Passerà dal cancello.'],
 ['Ritrova la foto delle antenne','Il profilo dei tralicci identifica uno scatto da inserire nel trittico del salotto.'],
 ['Traccia la cresta del monte','Cry disegna la sagoma da incidere sul pannello della rimessa.'],
 ['Prepara la carta del promontorio','Cry e Domy segnano il profilo della montagna sulla mappa da appendere all’ingresso.'],
 ['Incornicia la veduta del picco','Domy sceglie una cornice stretta per la foto del pianerottolo.'],
 ['Allinea la torre nella panoramica','La veduta di Torre Paola completa la parete del soggiorno dedicata alla costa.'],
 ['Studia il cortile nella pianta','Cry trova un modello per separare la zona pranzo dalle aiuole.'],
 ['Disegna il percorso della pioggia','La cisterna ispira il recupero dell’acqua per i vasi della terrazza.'],
 ['Ritira le ceramiche in piazza','La ceramista ha riprodotto il bordo della fontana dalla foto di Domy. Le tessere sono pronte.'],
 ['Scegli le iniziali ricamate','Cry fa aggiungere una C e una D ai tovaglioli della domenica.'],
 ['Ordina la tovaglia su misura','La bottega accorcia il lino per il tavolo lungo della terrazza.'],
 ['Conta le alzate nel disegno','Cry confronta il ritmo della scalinata con il progetto dei gradini di casa.'],
 ['Ritrova la bottega delle sedie','L’impagliatore riconosce il modello di famiglia e prepara sei sedute.'],
 ['Ritira le maniglie in ottone','Domy trova due maniglie gemelle per la credenza della cucina.'],
 ['Scegli la scritta della targa','Il lettering di una vecchia insegna diventa il modello per il nome della villa.'],
 ['Prova il corrimano sagomato','Cry sceglie il profilo più comodo per scendere dalla terrazza alla piscina.'],
 ['Fai restaurare la cornice ovale','Il restauratore pulisce il bordo dorato della foto preferita di Cry.'],
 ['Ricomponi il cartone del mosaico','La disegnatrice completa la stella marina e consegna lo schema numerato per il fondo della piscina.'],
 ['Riconosci il gozzo al molo','Domy ingrandisce la foto del porto. Sotto il telo si distingue la prua dipinta a mano.'],
 ['Consegna il gozzo al cantiere','Il maestro d’ascia controlla il fasciame e sostituisce le tavole rovinate.'],
 ['Scegli le pedate antiscivolo','Il campione in pietra lavorata è quello che Cry cercava per la scala esterna.'],
 ['Riprendi il vecchio timone','Il falegname consegna a Domy il timone restaurato con il marchio di famiglia.'],
 ['Fotografa le tende a righe','Cry sceglie una tela a righe sottili per la zona d’ombra sul prato.'],
 ['Recupera il ritaglio sulle grotte','Domy trova la pagina mancante del quaderno di escursioni di famiglia.'],
 ['Studia la rosa dei venti','Cry prende ispirazione dal nome della villa per la bussola dipinta sul tavolino.'],
 ['Ritira le doghe della pedana','La consegna è arrivata al piazzale. Le doghe serviranno davanti alla rimessa.'],
 ['Trova la torre nella vecchia stampa','Cry riconosce la torre sul lato destro. Domy sistema la didascalia in album.'],
 ['Raccogli i colori del tramonto','Domy compone una tavolozza per la parete ovest della terrazza.'],
 ['Compra il raccordo a La Cona','Cry confronta la filettatura col campione. Il nuovo raccordo entra nella borsa degli attrezzi.'],
 ['Recupera il preventivo del fabbro','Con il disegno della serratura e le misure di Via del Faro il fabbro può preparare la chiave.'],
 ['Ritira la chiave del cancello','Domy aspetta il fabbro al piazzale. La chiave nuova ha un piccolo portachiavi a forma di limone.'],
 ['Ritira i dischi per la lucidatrice','Il marmista consegna a Cry il kit per far risplendere il pavimento dell’ingresso.'],
 ['Fissa la consegna della ghiaia','La ghiaia chiara arriverà alla villa prima del furgone dei mobili.'],
 ['Recupera il rocchetto di spago','Domy usa lo spago per segnare il perimetro del parcheggio sotto i pini.'],
 ['Scegli il tessuto impermeabile','Il tappezziere prepara le fodere per i cuscini delle sdraio.'],
 ['Ritira le cerniere delle persiane','Cry trova il modello che combacia con i vecchi fori del telaio.'],
 ['Scegli le zanzariere','Domy prova una rete sottile che lascia passare la brezza nelle camere.'],
 ['Incontra la zia con le vecchie foto','Una busta di stampe riporta alla villa le estati di tre generazioni.'],
 ['Scegli i fiori per la vasca','Dal vivaio di Mezzomonte arrivano i vasi. Domy lascia libero il bordo per sedersi accanto all’acqua.'],
 ['Studia il profilo del getto','Cry annota la curva dell’acqua per evitare che la fontana bagni il vialetto.'],
 ['Ritira le cassette di terracotta','Il ceramista ha inciso il nome delle aromatiche su ogni cassetta.'],
 ['Ricalca la pianta delle dieci camere','Dieci piccoli riquadri diventano il progetto dell’orto di Cry.'],
 ['Completa la pagina su Selvapiana','Domy aggiunge la vecchia fotografia al quaderno dei luoghi da raccontare ai nipoti.'],
 ['Ordina il terriccio per le aiuole','Cry abbina le misure dell’orto ai sacchi disponibili per la consegna.'],
 ['Ritira il telo per la serra','Il vivaista taglia il telo della piccola serra dietro la cucina.'],
 ['Disegna il segnavia del giardino','Il simbolo del sentiero ispira le frecce in legno per gli ospiti della villa.'],
 ['Carica i vasi sul furgone','Domy sistema i vasi in ordine di grandezza per farli arrivare interi.'],
 ['Ritrova la vecchia carriola','Il vicino ha rimesso a posto la ruota. Cry può trasportare le piante sul vialetto.'],
 ['Disegna il fregio della torre','La sagoma entra nel bordo a mosaico della doccia esterna.'],
 ['Scegli le stuoie per i lettini','Domy prova la trama più morbida per il solarium della piscina.'],
 ['Recupera le lampare di scena','Due vecchie lampare dismesse diventano paralumi per il portico.'],
 ['Ritira gli ombrelloni color crema','Cry controlla che il tessuto si abbini alle tende a righe.'],
 ['Incontra il tecnico della piscina','Il tecnico riconosce il modello della pompa e prepara il ricambio.'],
 ['Scegli il vetro satinato','La luce sulla cala suggerisce la finitura del divisorio della doccia.'],
 ['Completa la coppia di acquerelli','Domy dipinge la seconda cala per la stanza degli ospiti.'],
 ['Ritira il campione di copertura','Cry sceglie una copertura avvolgibile per proteggere il mosaico.'],
 ['Recupera la foto del primo bagno','Domy riconosce l’ombrellone di famiglia sullo sfondo e mette la data alla foto.'],
 ['Prenota il trasporto delle piastrelle','Il corriere riserva un bancale alle tessere di ricambio della piscina.'],
 ['Ritira la cima per l’ormeggio','Il cordaio ha preparato due cime della lunghezza richiesta dal cantiere.'],
 ['Riprendi i parabordi','Domy ritrova i vecchi parabordi con le iniziali di Cry e li porta in rimessa.'],
 ['Ricama il nome della barca','Una sirena stilizzata completa la bandierina cucita da Domy.'],
 ['Ritira il telo di prua','Il velaio ha seguito la sagoma tracciata dal maestro d’ascia.'],
 ['Sfoglia il registro delle barche','Cry scopre il primo nome del gozzo su un vecchio foglio con la scritta Argo.'],
 ['Prepara i fiori del varo','Domy ordina una ghirlanda di camelie da appendere in rimessa.'],
 ['Rintraccia la cassetta degli ami','Una sigla sotto il coperchio permette a Cry di riconoscere la cassetta di famiglia.'],
 ['Scegli i mattoni per il ricovero','Cry prova la disposizione a spina di pesce davanti alla rimessa.'],
 ['Recupera il banco da lavoro','Al podere è rimasto il banco del nonno. Domy lo destina alla rimessa degli attrezzi.'],
 ['Consegna i remi per il varo','Il cantiere riceve i due remi restaurati e conferma la prova in mare.'],
 ['Prepara la spesa per la cena','Domy sceglie pomodori e basilico a Borgo Montenero. Stasera si mangia in terrazza.'],
 ['Disegna la siepe di confine','Cry alterna le tonalità della siepe sul disegno dell’ingresso.'],
 ['Ordina le cassette per l’orto','Il falegname taglia gli angolari per i nuovi letti rialzati.'],
 ['Ritira il pane per gli ospiti','Domy mette da parte una pagnotta per le bruschette di Cry.'],
 ['Scegli le piantine di pomodoro','Le piantine tornano alla villa con le etichette delle varietà.'],
 ['Ritrova la ricetta della conserva','La pagina macchiata di sugo torna nel ricettario di famiglia.'],
 ['Consegna il disegno del pergolato','Il carpentiere di San Vito conferma le misure delle travi della terrazza.'],
 ['Ritira le bottiglie per il limoncello','Cry sceglie bottiglie basse che entrano nella credenza restaurata.'],
 ['Trova la cesta da picnic','Domy recupera il vecchio cestino di vimini per il primo giro in barca.'],
 ['Scegli il glicine del pergolato','Cry porta a casa la pianta che farà ombra sulla tavolata delle domeniche.']
];
const routes=[
 [[4,1], [51,2], [52,2], [-1,2,'Apri il cancello','La chiave gira. Sotto le foglie del viale si intravede la vecchia fontana.',8]],
 [[-2,2,'Libera la fontana dalle erbacce','Sotto l’edera Domy trova una busta con un ritratto sbiadito.',4],
 [-2,3,'Pulisci la vasca','La patina viene via e compare un bordo di ceramica scheggiato.'],
 [-2,2,'Individua la perdita','Il raccordo è crepato. Cry conserva il campione da portare a La Cona.'],
 [50,3],[30,4],[-2,5,'Rimetti in funzione la fontana','Tubi e ceramiche tornano al loro posto. Il primo getto raggiunge il centro della vasca.'],[60,3]],
 [[96,2],[34,3],[32,2],[90,2],[-3,4,'Apparecchia sotto il pergolato','Si accendono le luci sopra il tavolo. Domy tira fuori una cartolina della piscina.',3]],
 [[39,3],[74,2],[79,3],[-4,4,'Posa il mosaico','La stella marina si ricompone al centro della vasca.',2],[-4,3,'Riempi la piscina','Il tecnico conferma la tenuta. Sotto l’acqua la stella sembra muoversi.']],
 [[0,2],[5,2],[10,3],[19,2],[-5,4,'Accendi il sentiero','Le luci seguono la scala. In fondo si distingue la porta della rimessa.',9]],
 [[40,2],[41,4],[80,2],[89,3],[-6,5,'Rimetti il gozzo in mare','Dalla barca si vedono la scala illuminata e le finestre aperte. «Mamma, siamo tornate a casa.»',4]]
];
const mainJobs=[],byPlace=Array(100);
for(const [ch,route] of routes.entries()){
 route.forEach(([place,cost,title,result,mini],n)=>{
  const job={id:mainJobs.length,ch,n,place,cost,title:title||notes[place][0],result:result||notes[place][1],mini,final:n===route.length-1};
  mainJobs.push(job);if(place>=0)byPlace[place]=job
 })
}
for(let i=0;i<100;i++)if(!byPlace[i]){
 const [title,result]=notes[i],ch=[4,4,0,2,5,0,1,3,5,2][Math.floor(i/10)];
 byPlace[i]={place:i,id:100+i,ch,title,result,cost:1+i%3,side:true,mini:({2:2,3:4,15:3,17:8,20:9,27:2,38:4,45:3,59:4,63:9,72:3,78:4,86:8,95:4})[i]}
}
