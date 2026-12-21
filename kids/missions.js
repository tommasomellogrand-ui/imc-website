const elements=['Fuoco','Ghiaccio','Terra','Fulmine','Energia','Aria']
const powers=['scalda','gela','sposta','illumina','incanta','soffia via']
const colors=['#fa6041','#50c8ff','#65cd86','#ffbb22','#bf89ff','#95dce0']
const awards=[100,120,130,140,150,160,200], seals='INSIEME'
const story=(title,text,art='dragon',button='Avanti')=>({title,text,art,button})
const build=(title,text,art='bricks')=>story(title,text,art,'Ho fatto!')
const quiz=(title,text,options,answer,hint,subject='Italiano',art='')=>({title,text,options,answer,hint,subject,art})
const count=(expr,opts,n,h)=>quiz('Conta con me','Tocca il risultato giusto.',opts,n,h,'Matematica',expr)
const word=(title,text,goal,parts,hint,subject='Italiano')=>({title,text,goal,parts,hint,subject})
const week=[
['Il monastero abbandonato','Monastero','Mappa del regno','Giovane costruttore',[
story('Il richiamo del Maestro','Ciao {nome}! Sette sigilli proteggevano il regno. Stanotte sono scomparsi. Un’ombra ha rapito il drago. Ci aiuti a ritrovarlo?','dragon','Eccomi!'),
build('Prepara i tuoi giochi','Scegli un ninja. Prepara mattoncini, fogli, matite e una scatola per i tesori. Se ti manca un colore, puoi cambiarlo!'),
build('Cerca i materiali','Metti sul tavolo 3 mattoncini rossi, 2 blu e 1 giallo. Toccali uno alla volta e contali.','rrrbbg'),
count('3 + 2 + 1',[5,6,7],6,'Vicino ai tre rossi metti i due blu. Sono cinque. Ora aggiungi il giallo.'),
build('Ricostruisci il monastero','Crea un ingresso con due colonne e un tetto. Puoi usare tutti i pezzi che vuoi. Lascia spazio per il ninja e i sette sigilli.','gate'),
build('La tua mappa','Disegna il monastero su un foglio e metti il ninja all’ingresso. Conserva la mappa, ci servirà ancora.','map'),
quiz('Sotto il pavimento','Qual è la prima lettera di ISOLA?',['A','I','O'],'I','Ascolta bene. I … sola. Cerca la lettera con un tratto dritto.','Italiano','ISOLA'),
build('Il primo sigillo','Forma la I con i mattoncini. Poi scrivi I su un foglietto e mettilo nella scatola.','I'),
build('Allenamento ninja','In uno spazio libero fai 5 salti o batti le mani 5 volte. Poi fai fare al ninja 3 passi avanti e 2 indietro.','star'),
story('Un fiume di fuoco','Il monastero è salvo! Ma oltre l’ingresso scorre un fiume di lava. Conserva il monastero. Ci servirà un ponte.','gate','Prendi il sigillo')]],
['Il fiume di lava','Ponte','Scaglia del drago','Ingegnere ninja',[
story('Impronte nella cenere','{nome}, sull’altra sponda vedo delle impronte. Forse il drago è passato di qui!'),
build('Il fiume','Disegna la lava su un foglio e mettilo accanto al monastero. Aggiungi il fiume alla mappa.','map'),
build('Due gruppi di pezzi','Prendi 4 pezzi di un colore e 3 di un altro. Mettili vicini.','rrrrbbb'),
count('4 + 3',[6,7,8],7,'Parti da quattro. Conta altri tre passi sulle dita.'),
build('Costruisci il ponte','Unisci le sponde con un ponte che regga il ninja. Lascia sotto uno spazio largo almeno 6 bottoncini per una piccola nave.','bridge'),
quiz('Una nave in arrivo','Completa la parola NAVE. Quale lettera manca?',['M','N','T'],'N','Pronuncia lentamente. Na … ve. Cerca la N.','Italiano','_ A V E'),
build('Attraversa il ponte','Porta il ninja dall’altra parte. Se il ponte traballa, rinforzalo. Fai passare sotto un pezzo lungo 6 bottoncini.','bridge'),
build('Una scaglia dorata','Scegli un pezzo per la scaglia del drago. Scrivi N su un foglietto. Conserva entrambi nella scatola.','N'),
story('Una traccia','La scaglia brilla! Le impronte portano alla grotta. Tieni il ponte vicino al monastero.','dragon','Prendi il sigillo')]],
['La grotta misteriosa','Grotta segreta','Pergamena misteriosa','Esploratore',[
story('La montagna','Una luce dorata filtra tra le rocce. Il tuo potere del {elemento} ci aprirà la strada!'),
build('Otto massi','Metti 8 mattoncini davanti al ninja. Usa il tuo potere e {potere} 3 massi. Toglili dal sentiero.'),
count('8 − 3',[4,6,5],5,'Conta solo i pezzi rimasti davanti al ninja.'),
build('Una parete segreta','Costruisci una grotta. Lascia un ingresso e crea una stanza dietro una parete che puoi togliere. Nascondi un pezzo dentro.','cave'),
{title:'Il codice dei colori',text:'Guarda i colori e ricordali. Quando sei pronto, nascondili e ricrea la fila con i tuoi pezzi.',memory:true,goal:'RBGV',parts:['V','G','R','B'],hint:'Riguarda i colori. Inizia con il rosso.',subject:'Memoria'},
word('La pietra parlante','Unisci le due sillabe per dire SASSO.','SASSO',['SO','SAS'],'Prima SAS, poi SO.'),
build('La pergamena','Disegna una torre su un foglio e nascondilo dietro la parete. Scrivi la S di sasso su un altro foglietto per la scatola.','S'),
story('Una figura sulla torre','Il ninja trova la pergamena. Sopra la torre si muove un’ombra. La fortezza è vicina!','tower','Prendi il sigillo')]],
['La fortezza delle ombre','Fortezza','Chiave della prigione','Maestro delle ombre',[
quiz('Le due torri','Una torre ha 8 guardiani, l’altra 5. Tocca il numero più piccolo per incontrarne meno.',[8,5],5,'Fai una fila di otto pezzi e una di cinque. Qual è la più corta?','Matematica','tower'),
build('La fortezza','Costruisci due torri, una alta e una bassa. Uniscile con un muro. Lascia una porta e un passaggio segreto.','tower'),
build('Le forme magiche','Sul tavolo crea il contorno di un quadrato, di un rettangolo e di un triangolo. Puoi anche disegnarli.','shapes'),
quiz('Il passaggio segreto','Quale forma ha tre lati?',['□','△','○'],'△','Segui il bordo del triangolo con il dito e conta i lati.','Matematica'),
quiz('La lettera nascosta','Segui l’alfabeto italiano. Quale lettera viene dopo la H?',['E','I','O'],'I','Prova a dire effe, gi, acca, i, elle.','Italiano','F G H _ L'),
build('Entra di nascosto','Porta il ninja sulla torre alta senza usare la porta principale. Nascondi una chiave fatta di mattoncini sulla torre.','tower'),
build('La seconda I','Scrivi un’altra I su un foglietto. Metti il foglietto e la chiave nella scatola.','I'),
story('Un ruggito lontano','Senti quel ruggito? Il drago è vivo! È nella prigione sotto la fortezza. Porta con te la chiave.','dragon','Prendi il sigillo')]],
['Il drago prigioniero','Prigione e rifugio','Amicizia del drago','Amico dei draghi',[
story('Un piccolo ruggito','{nome}, prendi il drago o costruiscilo con i tuoi pezzi. Ha paura. Avvicina il ninja piano piano.'),
build('La prigione','Crea quattro pareti e una porta che si apre. Metti il drago dentro. Recupera la chiave dalla scatola.','gate'),
story('La serratura','La chiave ha tre numeri segreti. Risolvi tre prove. Scrivi ogni risposta su un foglio, in ordine.','key'),
count('3 + 2',[4,5,6],5,'Conta tre dita, poi altre due.'),
count('7 − 4',[3,4,5],3,'Prepara sette pezzi e togline quattro. Conta quelli rimasti.'),
count('4 + 4',[6,7,8],8,'Prendi quattro pezzi e altri quattro. Conta le due file insieme.'),
word('Apri la serratura','Tocca in ordine i tre numeri che hai scritto.','538',['8','5','3'],'Le risposte erano cinque, tre e otto.','Matematica'),
word('Libera il tuo amico','Metti le lettere in ordine per formare DRAGO.','DRAGO',['A','G','O','D','R'],'Prova a dire DRA … GO.'),
quiz('Il quinto sigillo','Con quale vocale inizia ELMO?',['O','E','A'],'E','Ascolta il primo suono. E … lmo.','Italiano','ELMO'),
build('Un nuovo amico','Apri la porta e crea un rifugio. Dai al drago 5 pezzi di cibo. Inventa il suo verso! Scrivi E per la scatola.','dragon'),
{title:'Come si chiama?',text:'Dai un nome al tuo drago. Puoi scegliere uno dei nomi o scriverne uno tuo.',naming:true,art:'dragon'},
story('Un incantesimo','{drago} ti rivela un segreto. L’ombra è un incantesimo! Per spezzarlo andate al Tempio degli Elementi.','dragon','Prendi il sigillo')]],
['Il tempio degli elementi','Tempio','Cristallo personale','Custode degli elementi',[
build('Quattro elementi','Cerca due pezzi rossi, due blu, due verdi e due gialli. Metti insieme i pezzi dello stesso colore.','rrbbvvgg'),
count('2 + 2 + 2 + 2',[6,8,10],8,'Conta a coppie. Due, quattro, sei…'),
build('Il tempio','Costruisci quattro colonne. Fai i due lati uguali, come in uno specchio. Metti un altare al centro.','gate'),
build('Sette posti','Lascia un posto per {drago} e sette spazi per i sigilli. Scegli un pezzo speciale per il cristallo del {elemento}.','star'),
quiz('Prima colonna','Quale numero viene dopo?',[3,4,5],4,'Aggiungi uno al tre.','Matematica','1  2  3  ?'),
quiz('Seconda colonna','Conta a due a due. Quale numero manca?',[7,8,9],8,'Aggiungi due pezzi a una fila di sei.','Matematica','2  4  6  ?'),
quiz('Terza colonna','Conta all’indietro. Quale numero manca?',[6,9,7],7,'Togli uno da otto.','Matematica','10  9  8  ?'),
quiz('Quarta colonna','Completa la parola MAESTRO.',['N','M','S'],'M','La prima lettera è la stessa di mamma.','Italiano','_ A E S T R O'),
build('Prepara il regno','Scrivi M per la scatola. Metti in fila monastero, ponte, grotta, fortezza, prigione e tempio. Puoi disegnare ciò che manca.','map'),
story('La vigilia','Sei sigilli brillano nel tempio. Manca solo l’ultimo. {drago} sarà al tuo fianco!','dragon','Prendi il sigillo')]],
['Il segreto dei sette sigilli','Portale dei mondi','Portale attivo','Custode del Drago',[
story('Il ritorno dell’ombra','{nome}, l’ombra è tornata! Metti il ninja e {drago} al monastero. Portali in ogni luogo. Puoi fermarti e riprendere quando vuoi.'),
word('Al monastero','Tocca le cinque vocali in ordine.','AEIOU',['O','A','U','E','I'],'Dille ad alta voce. A, E, I, O, U.'),
build('Raggiungi il ponte','Fai arrivare i due amici al ponte. Per passare dovrai risolvere due somme.','bridge'),
count('2 + 4',[5,7,6],6,'Parti da quattro e aggiungi due.'),
count('5 + 4',[9,8,10],9,'Mostra cinque dita e altre quattro. Contale tutte.'),
{title:'Dentro la grotta',text:'Porta i due amici nella grotta. Ricorda questa fila di colori, poi nascondila e rifalla con i pezzi.',memory:true,goal:'GVBR',parts:['B','V','R','G'],hint:'Parti dal giallo e ripeti i colori a voce.',subject:'Memoria'},
quiz('Alla fortezza','Porta gli amici alla fortezza. Qual è il numero più grande?',[6,9,7],9,'Confronta tre file di sei, nove e sette pezzi.','Matematica','tower'),
build('Alla prigione','Raggiungi la prigione. Togli due pareti e risolvi le due prove.','gate'),
count('9 − 2',[6,7,8],7,'Togli due pezzi da una fila di nove.'),
count('6 − 3',[3,2,4],3,'Togli tre pezzi da una fila di sei.'),
word('Al tempio','Porta i due amici al tempio. Riordina le lettere della parola AMICO.','AMICO',['C','I','M','O','A'],'Ascolta le parti. A … MI … CO.'),
quiz('L’ultimo enigma','Se gridi tra le montagne, ripeto la tua voce. Chi sono?',['Vento','Eco','Pioggia'],'Eco','Se dici ciao, rispondo ciao … ciao …','Italiano','cave'),
build('Il settimo sigillo','Scrivi la E di eco. Porta tutti e sette i foglietti al tempio. Mettili in ordine, dal primo giorno fino a oggi.','E'),
word('La parola segreta','Tocca i sigilli in ordine di giorno e scopri la parola magica.','INSIEME',['I','N','S','I','E','M','E'],'Prova a leggere IN … SIE … ME.'),
story('Insieme','INSIEME! Anche il ninja più forte ha bisogno di un amico. L’ombra è svanita. Ora create un passaggio verso altri mondi!'),
build('Il Portale dei Mondi','Alza due colonne accanto al tempio, uniscile con un arco. Lascia posto per il ninja. Aggiungi il cristallo e un colore diverso dal tuo.','gate'),
build('Oltre il portale','Fai passare il ninja e {drago} sotto l’arco. Inventa un mondo che potrebbero trovare dall’altra parte. Racconta il tuo finale!','dragon'),
story('Custode del Drago','{nome}, hai salvato il regno! Oltre il portale ci sono altri draghi e altri ninja. Un giorno qualcuno avrà bisogno di te.','star','Conquista il titolo')]]
]
