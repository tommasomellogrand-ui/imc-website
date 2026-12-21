<?php
declare(strict_types=1);
ini_set('display_errors','0');
date_default_timezone_set('Europe/Rome');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
function respond($result,$status=200) {
    http_response_code($status);
    echo json_encode($result,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
    exit;
}
function fail($error,$status=400){respond(['error'=>$error],$status);}
function query($sql,$p=[]){
    global $db;
    $q=$db->prepare($sql); $q->execute($p); return $q;
}
function field($name){global $input; return is_string($input[$name]??null)?$input[$name]:'';}
function label($name,$required=true){
    $s=trim(field($name));
    if((!$required && $s==='')||preg_match("/^[\p{L}][\p{L}\p{M} '.’-]{0,31}$/uD",$s)) return $s;
    fail('Usa un nome di massimo 32 caratteri, solo lettere, spazi, punti, trattini o apostrofi.');
}
function checkRate($key,$max){
    $now=time();
    $id=hash('sha256','kids:'.$key.':'.floor($now/900));
    query('DELETE FROM limits WHERE expires < ?',[$now]);
    query('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=n+1',[$id,$now+900]);
    if(query('SELECT n FROM limits WHERE id=?',[$id])->fetchColumn()>$max) fail('Troppi tentativi. Riprova tra 15 minuti.',429);
}
const WORLDS=['ninja','space','reef','dino','magic'];
// Doors and existing seven-day adventures have separate identities.
const DOORS=['ninjago'=>'LEGO NINJAGO','star-wars'=>'LEGO Star Wars','harry-potter'=>'LEGO Harry Potter','friends'=>'LEGO Friends','city'=>'LEGO City'];
function week($world){
    static $weeks=[];
    if(!in_array($world,WORLDS,true))fail('Mondo non disponibile.');
    $file=$world==='ninja'?'week':$world;
    if(!isset($weeks[$world]))$weeks[$world]=json_decode(file_get_contents(__DIR__.'/store/'.$file.'.json'),true,24,JSON_THROW_ON_ERROR);
    return $weeks[$world];
}
function selection(){
    global $input;
    $choices=array_keys(DOORS);
    $ids=$input['worlds']??$choices;
    if(!is_array($ids)||!count($ids)||count($ids)>count($choices))fail('Scegli almeno un mondo.');
    foreach($ids as $key)if(!in_array($key,$choices,true))fail('Mondo non valido.');
    return array_values(array_unique($ids));
}
function emptyProgress(){
    return ['day'=>0,'step'=>0,'last'=>'','dragon'=>'','inventory'=>[],'skills'=>[]];
}
function savedGames($row){
    $s=json_decode($row['state'],true,16,JSON_THROW_ON_ERROR);
    // Convert pre-hub profiles in memory. Persist on the next successful edit only.
    if(!isset($s['games']))$s=['worlds'=>['ninja'],'games'=>['ninja'=>$s]];
    return $s;
}
function birthDate(){
    $date=field('birth_date');
    if($date==='')return null;
    if(!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D',$date,$m)
        || !checkdate((int)$m[2],(int)$m[3],(int)$m[1]) || $date>date('Y-m-d'))
        fail('Controlla la data di nascita.');
    return $date;
}

// Keep the original adventure history and earned awards for existing passports.
function syncHistory($childId,$saved,$changed=null){
    $keys=array_unique(array_merge($saved['worlds'],array_keys($saved['games'])));
    if($changed!==null)$keys=[$changed];
    else query('UPDATE child_adventures SET active=0 WHERE child_id=? AND active=1',[$childId]);
    foreach($keys as $key){
        if(isset(DOORS[$key]))continue;
        $game=$saved['games'][$key]??emptyProgress();
        $day=$game['day'];
        if(!is_int($day)||$day<0||$day>7)throw new RuntimeException('Invalid progress');
        $active=(int)in_array($key,$saved['worlds'],true);
        query('INSERT INTO child_adventures(child_id,adventure_id,active,completed_days,step,last_played)
               VALUES(?,?,?,?,?,?) ON CONFLICT(child_id,adventure_id) DO UPDATE SET
               active=excluded.active,completed_days=excluded.completed_days,
               step=excluded.step,last_played=excluded.last_played',
               [$childId,$key,$active,$day,$game['step'],$game['last']?:null]);
        for($i=0;$i<$day;$i++){
            // Legacy saves know only the most recent date. Leave earlier dates unknown.
            $date=$i===$day-1?($game['last']?:null):null;
            query('INSERT INTO child_progress(child_id,adventure_id,day,completed_on)
                   VALUES(?,?,?,?) ON CONFLICT(child_id,adventure_id,day) DO NOTHING',
                   [$childId,$key,$i+1,$date]);
            query('INSERT INTO builds(child_id,adventure_id,day,status) VALUES(?,?,?,?)
                   ON CONFLICT(child_id,adventure_id,day) DO UPDATE SET status=excluded.status
                   WHERE status<>excluded.status',[$childId,$key,$i+1,$game['inventory'][$i]??0]);
        }
        if($day===7)query('INSERT INTO child_achievements(child_id,achievement_id,earned_on)
            VALUES(?,?,?) ON CONFLICT(child_id,achievement_id) DO NOTHING',[$childId,$key,$game['last']?:null]);
    }
}
function initBuildLand(){
    global $db;
    if((int)$db->query('PRAGMA user_version')->fetchColumn()>=5)return;
    $db->exec('BEGIN IMMEDIATE');
    try{
        if((int)$db->query('PRAGMA user_version')->fetchColumn()===0){
            $db->exec('
          CREATE TABLE IF NOT EXISTS parents(id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, pin TEXT NOT NULL, created INTEGER NOT NULL);
          CREATE TABLE IF NOT EXISTS children(id INTEGER PRIMARY KEY AUTOINCREMENT, parent INTEGER NOT NULL REFERENCES parents(id) ON DELETE CASCADE, first TEXT NOT NULL, surname TEXT NOT NULL, avatar TEXT NOT NULL, trial INTEGER DEFAULT 0, version INTEGER DEFAULT 0, state TEXT NOT NULL);
          CREATE INDEX IF NOT EXISTS family_idx ON children(parent);
          CREATE TABLE IF NOT EXISTS limits(id TEXT PRIMARY KEY, n INTEGER, expires INTEGER);
          PRAGMA user_version=1;');
        }
        if((int)$db->query('PRAGMA user_version')->fetchColumn()===1){
            $db->exec(<<<'SQL'
ALTER TABLE parents ADD COLUMN first TEXT;
ALTER TABLE parents ADD COLUMN surname TEXT;
ALTER TABLE children ADD COLUMN birth_date TEXT;
CREATE TABLE passports(
    child_id INTEGER PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE,
    code TEXT NOT NULL UNIQUE DEFAULT (lower(hex(randomblob(12)))),
    issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    level INTEGER NOT NULL DEFAULT 1 CHECK(level>0)
);
CREATE TRIGGER issue_passport AFTER INSERT ON children BEGIN
    INSERT INTO passports(child_id) VALUES(NEW.id);
END;
INSERT INTO passports(child_id) SELECT id FROM children;
CREATE TABLE worlds(id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL);
CREATE TABLE adventures(
    id TEXT PRIMARY KEY NOT NULL,
    world_id TEXT NOT NULL REFERENCES worlds(id),
    title TEXT NOT NULL
);
CREATE TABLE missions(
    adventure_id TEXT NOT NULL REFERENCES adventures(id),
    day INTEGER NOT NULL CHECK(day>0),
    title TEXT NOT NULL, build_name TEXT NOT NULL,
    xp INTEGER NOT NULL CHECK(xp>=0),
    PRIMARY KEY(adventure_id,day)
);
CREATE TABLE achievements(
    id TEXT PRIMARY KEY NOT NULL, adventure_id TEXT NOT NULL REFERENCES adventures(id),
    name TEXT NOT NULL
);
CREATE TABLE child_adventures(
    child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    adventure_id TEXT NOT NULL REFERENCES adventures(id),
    active INTEGER NOT NULL CHECK(active IN (0,1)),
    completed_days INTEGER NOT NULL CHECK(completed_days>=0),
    step INTEGER NOT NULL CHECK(step>=0), last_played TEXT,
    PRIMARY KEY(child_id,adventure_id)
);
CREATE TABLE child_progress(
    child_id INTEGER NOT NULL, adventure_id TEXT NOT NULL, day INTEGER NOT NULL,
    completed_on TEXT, confirmed_at TEXT,
    PRIMARY KEY(child_id,adventure_id,day),
    FOREIGN KEY(child_id,adventure_id) REFERENCES child_adventures(child_id,adventure_id) ON DELETE CASCADE,
    FOREIGN KEY(adventure_id,day) REFERENCES missions(adventure_id,day)
);
CREATE TABLE builds(
    child_id INTEGER NOT NULL, adventure_id TEXT NOT NULL, day INTEGER NOT NULL,
    status INTEGER NOT NULL CHECK(status IN (0,1,2)),
    PRIMARY KEY(child_id,adventure_id,day),
    FOREIGN KEY(child_id,adventure_id,day) REFERENCES child_progress(child_id,adventure_id,day) ON DELETE CASCADE
);
CREATE TABLE child_achievements(
    child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL REFERENCES achievements(id), earned_on TEXT,
    PRIMARY KEY(child_id,achievement_id)
);
CREATE VIEW passport_summary AS
    SELECT p.child_id,p.code,p.level,
    (SELECT coalesce(sum(m.xp),0) FROM child_progress g JOIN missions m USING(adventure_id,day)
       WHERE g.child_id=p.child_id) AS xp,
    (SELECT count(*) FROM child_progress g WHERE g.child_id=p.child_id) AS completed,
    (SELECT count(*) FROM child_achievements a WHERE a.child_id=p.child_id) AS medals
    FROM passports p;
SQL
            );
            $titles=[
                'ninja'=>['Ninja Club','Salva il drago dei sette sigilli','Custode del Drago'],
                'space'=>['Posta stellare','Riaccendi le stelle con Ada','Pilota delle stelle'],
                'reef'=>['Baia delle sirene','Ritrova le note perdute di Nila','Voce dell’oceano'],
                'dino'=>['Valle dei dinosauri','Aiuta Pip a ritrovare il branco','Custode della valle'],
                'magic'=>['Regno degli unicorni','Riporta i colori nel regno di Luna','Custode dei colori']
            ];
            $awards=[100,120,130,140,150,160,200];
            foreach(WORLDS as $key){
                [$name,$title,$medal]=$titles[$key];
                $chapters=week($key)['chapters'];
                if(count($chapters)!==count($awards))throw new RuntimeException('Incomplete adventure');
                query('INSERT INTO worlds VALUES(?,?)',[$key,$name]);
                query('INSERT INTO adventures VALUES(?,?,?)',[$key,$key,$title]);
                query('INSERT INTO achievements VALUES(?,?,?)',[$key,$key,$medal]);
                foreach($chapters as $i=>$c)
                    query('INSERT INTO missions VALUES(?,?,?,?,?)',[$key,$i+1,$c[0],$c[1],$awards[$i]]);
            }
            foreach(query('SELECT id,state FROM children') as $row)syncHistory($row['id'],savedGames($row));
            if($db->query('PRAGMA foreign_key_check')->fetch())throw new RuntimeException('Invalid references');
            $db->exec('PRAGMA user_version=2');
        }
        if((int)$db->query('PRAGMA user_version')->fetchColumn()===2){
            $db->exec(<<<'SQL'
CREATE TABLE game_names(
    child_id INTEGER PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE,
    nickname TEXT NOT NULL UNIQUE,
    listed INTEGER NOT NULL DEFAULT 1 CHECK(listed IN (0,1))
);
CREATE VIEW missing_game_names AS
    SELECT c.id AS child_id,
        trim(substr('Koala Panda Volpe Tigre Gufo  Falco Gatto Leone ',1+6*abs(random()%8),6))||' '||
        trim(substr('Blu    Verde  Oro    Viola  Rosa   Sole   Neve   Rubino ',1+7*abs(random()%8),7))||' '||
        hex(randomblob(4)) AS nickname
    FROM children c WHERE NOT EXISTS(SELECT 1 FROM game_names g WHERE g.child_id=c.id);
CREATE TRIGGER issue_game_name AFTER INSERT ON children BEGIN
    INSERT INTO game_names(child_id,nickname)
        SELECT child_id,nickname FROM missing_game_names WHERE child_id=NEW.id;
END;
INSERT INTO game_names(child_id,nickname) SELECT child_id,nickname FROM missing_game_names;
CREATE TABLE friend_codes(
    child_id INTEGER PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE,
    digest TEXT NOT NULL UNIQUE,
    suffix TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);
CREATE TABLE friendships(
    ref TEXT PRIMARY KEY NOT NULL,
    sender INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    recipient INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL, expires_at INTEGER, accepted_at INTEGER,
    suffix TEXT NOT NULL,
    CHECK(sender<>recipient),
    CHECK((accepted_at IS NULL)<>(expires_at IS NULL))
);
CREATE UNIQUE INDEX one_friend_pair ON friendships(min(sender,recipient),max(sender,recipient));
CREATE INDEX friends_sent ON friendships(sender);
CREATE INDEX friends_received ON friendships(recipient);
CREATE INDEX friends_expiry ON friendships(expires_at) WHERE accepted_at IS NULL;
CREATE INDEX codes_expiry ON friend_codes(expires_at);
PRAGMA user_version=3;
SQL
            );
        }
        if((int)$db->query('PRAGMA user_version')->fetchColumn()===3){
            foreach(DOORS as $key=>$name)query('INSERT INTO worlds(id,name) VALUES(?,?)',[$key,$name]);
            $db->exec('PRAGMA user_version=4');
        }
        if((int)$db->query('PRAGMA user_version')->fetchColumn()===4){
            $db->exec("ALTER TABLE parents ADD COLUMN kit TEXT NOT NULL DEFAULT '[]'");
            $db->exec('PRAGMA user_version=5');
        }
        $db->exec('COMMIT');
    }catch(Throwable $e){
        $db->exec('ROLLBACK');
        throw $e;
    }
}
function saveProfile($id,$version,$avatar,$saved,$changed=null){
    global $pid,$db;
    $db->beginTransaction();
    $q=query('UPDATE children SET avatar=?,state=?,version=version+1 WHERE parent=? AND id=? AND version=?',
             [$avatar,json_encode($saved,JSON_THROW_ON_ERROR),$pid,$id,$version]);
    if(!$q->rowCount()){
        $db->rollBack();
        fail('Ricarica il profilo per allineare i progressi.',409);
    }
    if($changed!==false)syncHistory($id,$saved,$changed);
    $db->commit();
}
function progress($state,$world){
    $d=$state['day'];
    $locked=$d>0 && $d<7 && !$state['step'] && $state['last']>=date('Y-m-d');
    $catalog=[];
    foreach(week($world)['chapters'] as $i=>$entry){
        if($i>$d || ($i===$d && $locked))break;
        $catalog[] = array_merge(array_slice($entry,0,4),[count($entry[4])]);
    }
    return ['catalog'=>$catalog,'state'=>$state,'locked'=>$locked];
}
// Timed play has its own sequential progression, independent of the story calendar.
const TIMED_SECONDS=1800;
const TIMED_LEVELS=10;
function timedPlans(){
    static $plans=null;
    if($plans!==null)return $plans;
    $raw=<<<'PLANS'
[ninjago]
La tempesta sul monte|Disegna un rifugio sul monte per il cristallo della valle.|Costruisci la montagna e il dojo seguendo il tuo progetto.|Trova un percorso sicuro per portare il cristallo a valle.|Ripercorri l’avventura insieme all’adulto.|Jay|Una frana blocca la porta del dojo.
Il cancello del vento|Decidi quanto spazio serve al ninja per entrare. L’adulto misura con due dita la sua altezza.|Alza due colonne. L’adulto prepara la cima del portale. Provate a unire le colonne senza stringere il passaggio.|L’adulto porta il ninja sotto il portale con un carico sulla testa. Se urta, alza la cima.|Allargate il varco per far passare due ninja insieme. Quale parte potete lasciare com’è?|Kai|Il carico è più alto del previsto. Guadagnate un gradino di altezza riusando solo i pezzi del portale.
I sassi del silenzio|Scegli due rive sul tavolo. L’adulto indica un punto nel fiume dove nessuno può atterrare.|Crea tre isole di forme diverse. L’adulto sposta le rive finché il ninja può attraversare con piccoli salti.|Provate il percorso in entrambi i sensi. A ogni salto il ninja deve stare fermo su un’isola.|L’adulto sposta un’isola. Trova un nuovo percorso e insegnaglielo senza parlare.|Nya|Una delle tre isole è scomparsa. Per ogni salto potete spostare soltanto l’isola rimasta alle vostre spalle.
Il nascondiglio a sorpresa|Scegli un oggetto da custodire. L’adulto sceglie da quale lato arriverà la sentinella.|Costruisci una parete con una nicchia. L’adulto fa un pannello rimovibile. Aggiungete un segno che solo voi conoscete.|La sentinella guarda davanti e ai lati. L’oggetto deve restare invisibile e uscire senza smontare la parete.|Scambiatevi i posti. L’adulto nasconde l’oggetto e tu spieghi come ritrovarlo con due indizi.|Zane|La sentinella ha trovato uno specchio. Il nascondiglio deve restare invisibile anche da dietro.
Il ponte di bambù|Scegli la distanza tra due rocce. L’adulto prepara un ninja e un carico da trasportare.|Costruisci due appoggi della stessa altezza. L’adulto unisce i pezzi del ponte. Insieme rinforzate il centro sovrapponendo i giunti.|Fermate il ninja con il carico al centro. Se il ponte si piega, scegliete dove mettere un rinforzo.|Provate ad allontanare le rocce di un dito. Riuscite a riusare gli stessi pezzi?|Lloyd|Il carico si è sdoppiato. Fate incontrare due viaggiatori al centro senza appoggiare altri piloni nel fiume.
La torre dei segnali|Inventate due segnali per dire «via» e «aspetta». L’adulto sceglie un punto lontano del tavolo.|Costruisci una torre con base larga e cima stretta. L’adulto crea due segnali intercambiabili con sagome diverse.|Dall’altro lato del tavolo l’adulto deve riconoscere tre segnali di fila. Cambiali senza far cadere la torre.|Ora l’adulto invia i segnali e tu muovi il ninja. Create un terzo segnale per tornare indietro.|Jay|La nebbia nasconde i colori. Girate i segnali e rendeteli riconoscibili solo dal loro contorno.
Il campo delle ombre|Decidi quale prova richiede un salto e quale un giro. L’adulto indica il traguardo.|Costruisci un ostacolo basso e uno da aggirare. L’adulto aggiunge un passaggio coperto. Collegate le tre prove con tracce sul tavolo.|Guida l’adulto a voce. Il ninja deve superare tutti e tre gli ostacoli senza spostarli.|Girate il campo e ripetete il tragitto al contrario. Modificate solo il punto più difficile.|Kai|Il passaggio coperto cambia posto. Spostate il tetto sopra il bivio e lasciate due vie per uscire.
L’approdo del drago|Apri due dita come ali per scegliere l’ingombro del drago. L’adulto indica una zona che deve restare libera.|Fai una piattaforma rialzata con due accessi. L’adulto costruisce un drago stilizzato. Trovate spazio per una vedetta e per le ali.|Atterrate da due direzioni. Mentre il drago è fermo, il ninja deve poter salire e scendere.|L’adulto allarga le ali. Trasforma la piattaforma mantenendo la vedetta e almeno un accesso.|Nya|La vedetta occupa metà dell’approdo. Liberate una zona di atterraggio spostando solo due elementi.
Le due facce del tempio|Scegliete il segno del sole e quello della luna. A ogni segno corrisponde un ingresso diverso.|Costruisci un cortile con due porte. L’adulto prepara una parete mobile che chiuda una porta alla volta. Create un posto per ciascun segno.|Muovi la parete tre volte. Ogni volta soltanto il passaggio indicato deve condurre al cortile.|L’adulto nasconde il segno. Osserva la parete e indovina quale segno serve. Poi scambiatevi.|Zane|Il vento apre una porta. Trovate un fermo rimovibile che tenga chiuso un varco senza bloccare l’altro.
La fortezza dei quattro venti|Scegliete quattro luoghi da collegare. Servono un ingresso, un ponte, una torre e un rifugio.|Tu costruisci ingresso e rifugio. L’adulto prepara torre e ponte. Concordate la larghezza dei passaggi e unite tutto intorno a un cortile.|Il ninja entra, attraversa il ponte e raggiunge la torre. Ora togliete il ponte e tornate al rifugio per un’altra strada.|Ciascuno modifica una sola parte. Provate entrambe le strade e presentate la fortezza con una dimostrazione a due voci.|Lloyd|Una frana chiude il cortile. Unite torre e rifugio senza passare dal cortile né rimettere il ponte.
[star-wars]
Il primo atterraggio|Scegli un punto sul tavolo per atterrare. L’adulto indica con una mano da dove arriva la navetta.|Costruisci una pista piatta con un segno al centro. L’adulto crea una piccola navetta. Aggiungi un bordo solo su un lato.|Atterrate sulla pista tre volte. La navetta deve fermarsi al centro senza toccare il bordo.|Scambiatevi il comando. Date un nome al pianeta e inventate il suono dell’atterraggio perfetto.|Luke Skywalker|La tempesta copre il centro. Inventate due riferimenti ai lati per atterrare ancora nello stesso punto.
La cabina del pilota|Scegli il pilota e prova quanto spazio occupa da seduto. L’adulto decide dove sarà il muso.|Costruisci sedile e schienale. L’adulto aggiunge un pannello dei comandi. Sistemate una finestra aperta davanti.|Guarda dal posto del pilota. Deve vedere la pista e poter uscire senza staccare il pannello.|L’adulto fa il copilota dalla torre. Inventa tre comandi e fagli indovinare a cosa servono.|Han Solo|Il pilota indossa un casco più alto. Guadagnate spazio senza sollevare l’intera cabina.
Le ali gemelle|Disegna nell’aria un’ala corta o lunga. L’adulto ripete il gesto dall’altro lato.|Costruisci il corpo dell’astronave e un’ala. L’adulto copia l’ala a specchio anche usando pezzi diversi. Unite le parti.|Confrontate le due punte appoggiando la nave sul tavolo. Devono arrivare alla stessa distanza dal centro.|Trasformate entrambe le ali per un volo tra rocce strette. Controllate che siano ancora simmetriche.|Chewbecca|Un’ala perde un pezzo. Ripristinate la simmetria senza recuperare il pezzo e senza accorciare l’altra ala.
Il piccolo droide corriere|Decidi cosa consegnerà il droide. L’adulto sceglie il luogo di partenza e uno di arrivo.|Crea un corpo con una testa riconoscibile. L’adulto costruisce una tasca sul retro. Unite le parti lasciando un’apertura.|Fate scivolare il droide per due curve. Il carico deve restare a bordo e uscire all’arrivo.|Cambiate il carico con uno più lungo. Scegliete come regolare la tasca senza rifare il droide.|Principessa Leia|La base cambia il punto di consegna. Aggiungete un’apertura laterale per scaricare vicino a una parete.
La dogana lunare|Scegli due merci con forme diverse. L’adulto assegna una banchina a ciascuna.|Costruisci una nave con due stive separate. L’adulto crea i contrassegni delle banchine. Lasciate un accesso per ogni stiva.|L’adulto chiama le banchine in ordine casuale. Scarica la merce giusta senza muovere l’altra.|Invertite le destinazioni. Cambiate solo i contrassegni e ripetete la consegna a ruoli scambiati.|Obi-Wan Kenobi|Una banchina può aprirsi solo dall’alto. Cambiate un accesso lasciando utilizzabile l’altro.
La radio orbitale|Inventate un codice con tre posizioni per chiamare tre lune. L’adulto dispone le lune sul tavolo.|Fai una torre con una punta orientabile a mano. L’adulto costruisce una console con i tre simboli delle lune.|L’adulto indica un simbolo. Orienta la punta verso la luna giusta senza spostare la base. Provate tutti i simboli.|Mandate una sequenza di tre messaggi. Il ricevente li ripete nello stesso ordine.|Luke Skywalker|Due lune sono allineate. Aggiungete un segno per distinguere la luna vicina da quella lontana.
Il passaggio degli asteroidi|L’adulto sceglie tre rocce. Tu decidi quale sarà vicina al decollo e quale vicino all’arrivo.|Fai una navetta con due ali che si possano togliere. L’adulto crea una rotta con un varco largo e uno stretto. Prevedete un posto per le ali staccate.|Attraversate il varco largo, riducete la navetta e attraversate quello stretto portando con voi le ali.|L’adulto cambia una curva. Ritornate alla base decidendo quando rimontare le ali.|Han Solo|Un’ala deve restare montata. Studiate come superare il varco con la nave asimmetrica e il carico a bordo.
Il porto dei due mondi|Scegliete due navette di larghezze diverse, anche immaginarie. L’adulto ne misura gli ingressi con le dita.|Crea due moli a diverse altezze. L’adulto costruisce una passerella staccabile. Inventate un appoggio che la adatti a entrambi.|Portate un passeggero da ciascuna navetta alla stessa sala d’attesa. La passerella deve restare stabile in due posizioni.|Scambiate le navette. Adattate un solo appoggio per riaprire entrambi i moli.|Chewbecca|Manca un sostegno. Trasformate una parte del molo in appoggio comune senza chiudere la sala d’attesa.
La capsula di soccorso|Scegli il punto in cui una nave immobile chiede aiuto. L’adulto prepara due passeggeri da recuperare.|Costruisci il mezzo di soccorso. L’adulto prepara una capsula con due posti. Create un aggancio accessibile anche a pieno carico.|Staccate la capsula, caricate i due passeggeri e riagganciatela. La nave deve tornare alla base senza perderli.|Simulate un guasto a un lato della nave. Trovate un secondo punto di aggancio e ripetete il recupero.|Principessa Leia|Una capsula non può più girarsi. Create un attracco che consenta di entrare e uscire dallo stesso lato.
La base sulla doppia luna|Affidatevi due compiti ciascuno. Servono una pista, un magazzino, un’antenna e una navetta da carico.|Tu prepari pista e nave. L’adulto crea magazzino e antenna. Concordate le misure di un carico che possa passare da un modulo all’altro.|Ricevete il segnale, caricate la nave, decollate e consegnate su entrambe le lune. Riportate indietro un campione.|Trasferite la base sull’altra luna, scambiando di posto due moduli. Ripetete la missione senza perdere il collegamento.|Obi-Wan Kenobi|La pista è occupata. Ricavate un secondo punto di arrivo accanto al magazzino senza interrompere le comunicazioni.
[harry-potter]
Il banco degli incantesimi|Scegli un oggetto che farà da libro. L’adulto sistema un allievo davanti al banco immaginario.|Costruisci un banco basso con un piano piatto. L’adulto aggiunge un leggio. Decidete insieme come tenere il libro in vista.|Mettete il libro sul leggio e sedete l’allievo. Il libro deve restare al suo posto anche quando l’allievo si alza.|Inventate una parola magica. Quando la pronunciate, scambiate la posizione del libro e dell’allievo.|Hermione Granger|Compare un secondo libro. Trovategli posto sul banco senza chiudere il primo.
La casa del gufo|Apri la mano come un’ala. L’adulto sceglie un pezzo che rappresenta il gufo e uno che fa da lettera.|Costruisci un posatoio con un piccolo tetto. L’adulto aggiunge un posto per le lettere all’esterno.|Il gufo atterra dal davanti. L’adulto ritira la lettera senza spostare il gufo né sollevare il tetto.|Spostate la posta dall’altro lato e inventate una consegna notturna, parlando sottovoce.|Luna Lovegood|Arriva una busta doppia. Deve passare senza togliere il tetto né spostare il gufo.
Tre pozioni in ordine|Scegli tre ingredienti diversi per forma. L’adulto inventa un nome buffo per ognuno.|Costruisci un calderone e un ripiano con tre spazi. L’adulto sistema i tre ingredienti e ti mostra una sequenza.|Ripeti la ricetta nel calderone e rimetti gli ingredienti nei loro posti. Fate una seconda prova a ruoli invertiti.|Cambiate un ingrediente. Decidete quale effetto produce la pozione e mostratelo con un gesto.|Ron Weasley|Un ingrediente si divide in due. Cambiate una sola parte del ripiano per custodire entrambe le metà nello stesso posto.
La porta del ritratto|Decidi chi abita nel quadro. L’adulto inventa una parola d’ordine che faccia ridere il ritratto.|Costruisci un muro con un’apertura. L’adulto prepara un quadro da togliere a mano. Insieme inventate un appoggio per tenerlo chiuso.|Con la parola giusta il quadro si apre e passa un allievo. Richiudetelo tre volte senza far cadere il muro.|A turno cambiate il personaggio del ritratto e il modo in cui chiede la parola d’ordine.|Harry Potter|Il ritratto deve restare in piedi anche quando il passaggio è aperto. Costruitegli un secondo appoggio.
La serra delle radici|Scegli una pianta bassa e una alta da inventare. L’adulto segna il punto in cui arriva la luce.|Crea due vasi con piante estraibili. L’adulto costruisce la parete e una copertura per la serra. Lasciate un lato aperto.|Togliete la pianta più alta senza muovere la piccola. Spostate i vasi perché entrambe vedano la luce.|Fate crescere la pianta bassa di due pezzi. Adattate la serra conservando un passaggio per il giardiniere.|Neville Paciock|La luce arriva dal lato opposto. Spostate la copertura e fate arrivare la luce a entrambe le piante senza scambiare i vasi.
La scala che cambia idea|Scegli un’aula al piano basso e una più in alto. L’adulto decide dove si parte.|Costruisci due pianerottoli. L’adulto prepara una scala staccabile. Inventate una prolunga per arrivare al piano più alto.|Fate salire un allievo in entrambe le aule con la stessa scala. Controllate che i gradini restino accessibili.|L’adulto sposta un’aula. Trova un altro modo per appoggiare la scala e guida il ritorno.|Hermione Granger|La scala perde un gradino. Riutilizzate il pezzo come sostegno e mantenete raggiungibili entrambe le aule.
Il labirinto della biblioteca|Tu scegli il libro da cercare. L’adulto indica un punto d’ingresso e uno d’uscita.|Costruisci due file di scaffali con un bivio. L’adulto aggiunge una parete che scorre a mano e una sala di lettura.|Con la parete chiusa arrivate al libro. Aprendola trovate una scorciatoia per uscire senza tornare al bivio.|Scambiatevi i posti. A turno fate da guida descrivendo il percorso senza indicare la strada.|Luna Lovegood|Un libro gigante blocca la scorciatoia. Spostate un solo scaffale per uscire senza tornare al bivio.
La bottega delle bacchette|Inventate tre bacchette di lunghezze diverse. Decidete chi farà il cliente e chi gestirà la bottega.|Prepara un espositore a gradini. L’adulto costruisce tre custodie, anche di carta. Unite un banco con uno scomparto segreto.|Il cliente indica una bacchetta. Estraetela senza smuovere le altre e mettetela nella custodia giusta.|Un cliente vuole una bacchetta più lunga di tutte. Trasformate una custodia e un gradino per accoglierla.|Ron Weasley|Un ordine deve partire in segreto. La custodia più corta deve sparire sotto il banco e uscire dal retro.
Il treno delle valigie|Scegliete due bagagli e un animale da portare a scuola. L’adulto traccia una curva fra due fermate.|Tu costruisci la locomotiva e un vagone. L’adulto prepara il secondo vagone e il binario immaginario. Unite i vagoni o guidateli vicini lungo la curva.|Alla prima fermata fate scendere l’animale. Alla seconda scaricate i bagagli senza separare il convoglio.|Cambiate l’ordine dei vagoni. Inventate una fermata in galleria e trovate un modo per raggiungere ogni bagaglio.|Harry Potter|Una valigia è stata dimenticata. Aggiungete un posto per caricarla durante la fermata senza staccare i vagoni.
Il castello delle stanze mobili|Scegliete quattro ambienti magici. Uno deve essere nascosto e uno deve stare più in alto degli altri.|Costruite due stanze a testa, anche solo con i contorni. Usate una misura comune per le porte. Unite una scala spostabile e un ingresso segreto.|Un allievo visita tutte le stanze. L’adulto cambia di posto due ambienti mentre l’allievo resta dentro. Ritrovate l’uscita.|A turno raccontate come raggiungere la camera nascosta. Fate un ultimo scambio di stanze e provate di nuovo.|Neville Paciock|Le scale non raggiungono più la stanza alta. Usate una delle altre stanze come pianerottolo, mantenendo segreto il passaggio nascosto.
[friends]
Un picnic a Heartlake|Scegli il posto del picnic e il cibo da condividere. L’adulto porta due amici al tavolo.|Costruisci una panca e un tavolino. L’adulto prepara i piatti, anche disegnati. Decidete come sistemare i due amici.|Entrambi devono raggiungere il cibo. Provate a far alzare un amico senza far cadere il pranzo.|Invitate un terzo amico. Trasformate la panca o aggiungete una seduta e inventate il brindisi.|Liann|Il prato è bagnato da un lato. Spostate i due posti sul lato asciutto senza allontanarli dal tavolo.
La cuccia su misura|Tu scegli un animale e gli dai un nome. L’adulto mostra quanto spazio serve per farlo dormire.|Crea una cuccia con ingresso e parete sul fondo. L’adulto costruisce un tetto che si possa alzare.|Fate entrare l’animale e ritiratelo dall’alto. Controllate che il tetto si richiuda ogni volta.|Aggiungete un punto dove tenere la ciotola. Scambiatevi i ruoli per la prima visita alla cuccia.|Autumn|L’animale arriva con una coperta. Create un posto asciutto sotto il tetto che lasci libero l’ingresso.
La gelateria dei gusti strani|Inventate insieme tre gusti e scegliete una forma diversa per riconoscerli. L’adulto fa il primo ordine.|Crea un bancone con tre vaschette. L’adulto prepara i coni, anche di carta, e uno spazio per la fila.|Servi due gusti nell’ordine richiesto. Il cliente deve riconoscerli dalla forma e rimetterli al posto giusto.|Scambiate i ruoli. Create il gusto del giorno unendo due forme e dategli un nome da ricordare.|Aliya|Due clienti vogliono lo stesso gusto. Dividete una porzione in due e segnate quale vaschetta è vuota.
Il palco del parco|Scegli chi sale sul palco e che musica farà. L’adulto mostra da dove arriverà il pubblico.|Costruisci una pedana con gradini. L’adulto allinea due file di posti. Cercate un punto per l’ingresso degli artisti.|Guardate dal posto più lontano. Spostate le sedute finché tutti vedono l’artista e lasciano libero il passaggio.|L’adulto batte un ritmo e tu lo ripeti. Aggiungete un secondo artista senza coprire il primo.|Paisley|In prima fila si apre un ombrello. Cambiate la disposizione del pubblico senza spostare il palco.
L’ambulanza degli animali|Scegli un animale da accompagnare in clinica. L’adulto decide dove fermarsi per farlo salire.|Costruisci un furgone con spazio sul retro. L’adulto prepara una barella di pezzi o carta piegata. Create una rampa rimovibile.|Caricate l’animale sulla barella, fate scorrere il furgone lungo una curva e scaricatelo senza farlo rotolare.|L’adulto sceglie un secondo animale più grande. Adattate la rampa e provate il trasporto di ritorno.|Autumn|La rampa si accorcia. Usate una parte del veicolo come gradino intermedio per tenere la barella quasi orizzontale.
Il giardino di tutti|Decidete dove saranno i fiori, la panchina e l’acqua. L’adulto sceglie un mezzo che farà da passeggino.|Costruisci le aiuole e una panchina. L’adulto crea il punto per l’acqua. Lasciate un sentiero continuo, largo quanto il passeggino.|Percorrete il sentiero fino a ogni zona e fate inversione senza entrare nelle aiuole. Allargate la curva più stretta.|Spostate l’ingresso dalla parte opposta. Raggiungete di nuovo ogni zona conservando tutti i fiori.|Liann|La fontana perde acqua. Disegnate una pozzanghera sulla curva e deviate il sentiero senza togliere le aiuole.
Il laboratorio delle sorprese|L’adulto ordina due regali di forme diverse. Tu scegli i simboli che indicheranno i destinatari.|Crea un banco per preparare i pacchi e un ripiano per ritirarli. L’adulto fa due scatole apribili. Aggiungete i simboli.|Uno di voi mescola i pacchi, l’altro consegna ogni regalo controllando simbolo e forma. Scambiate i ruoli.|Arriva un ordine doppio. Unite le scatole per trasportarle insieme, mantenendole apribili una per volta.|Nova|Le etichette spariscono. Inventate un codice riconoscibile al tatto per consegnare i pacchi senza aprirli.
La casa sull’albero|Scegliete due attività da fare tra i rami. L’adulto misura con le dita la larghezza della stanza più grande.|Costruisci un tronco con due sostegni laterali. L’adulto crea due terrazzini. Collegate i piani con una salita e aggiungete una ringhiera.|Fate salire due amici. Spostateli entrambi sullo stesso terrazzo e controllate che la casa resti in equilibrio.|Spostate una terrazza e create un nuovo accesso. Mostratevi a vicenda la vista dal posto preferito.|Nova|Il vento impedisce di usare la salita. Costruite un secondo accesso dal lato opposto lasciando entrambi i terrazzi in equilibrio.
La festa con la pioggia|Scegliete dove mettere la torta, la musica e il tavolo degli invitati. L’adulto decide da dove arriverà la pioggia immaginaria.|Tu fai due tavoli e un palco. L’adulto prepara due tetti mobili. Create un passaggio tra le tre aree.|Quando l’adulto dice «piove», proteggete torta e invitati. Quando torna il sole, liberate la pista senza spostare i tavoli.|Cambiate la direzione della pioggia. Modificate solo i ripari e fate arrivare un invitato con una torta più alta.|Paisley|Il palco si bagna. Trasferite la musica sotto un riparo, tenete asciutta la torta e lasciate un corridoio fra i tavoli.
Il festival di Heartlake|Scegliete il tema della festa e quattro spazi. Uno deve offrire un angolo tranquillo per chi vuole riposare.|Tu costruisci ingresso e palco. L’adulto crea un chiosco e l’angolo tranquillo. Unite le parti con strade per passare in due e un segnale per ogni zona.|Uno accompagna un ospite dal palco al riposo. L’altro porta un vassoio dal chiosco all’ingresso. Incontratevi senza bloccare la strada.|Chiudete un tratto per la parata. Inventate una deviazione per entrambi, poi inaugurate il festival a due voci.|Aliya|Il chiosco ha una coda lunghissima. Create una zona di attesa che non invada il percorso verso l’angolo tranquillo.
[city]
La fermata dell’autobus|Scegli dove aspetteranno i passeggeri. L’adulto fa passare una mano come se fosse l’autobus.|Costruisci una panchina e un cartello. L’adulto disegna o indica la strada. Decidete insieme dove lasciare il varco.|Il passeggero si alza e sale sul bus senza urtare il cartello. Riprovate arrivando dall’altro lato.|L’adulto annuncia il nome della fermata. Aggiungi un posto per chi viaggia con una valigia.|Duke DeTain|Una bicicletta occupa il varco. Create un parcheggio vicino alla panchina e liberate lo spazio per salire.
Il garage del quartiere|Scegli un veicolo, anche un pezzo che scivola. L’adulto lo usa per misurare la larghezza dell’ingresso.|Crea due pareti e un posto auto. L’adulto costruisce il tetto. Provate a montarlo sopra le pareti.|Entrate e uscite in retromarcia senza muovere il garage. Se serve, cambiate la distanza fra le pareti.|Aggiungete un cartello che segnala se il posto è libero. A turno guidate e cambiate il cartello.|Freya McCloud|Arriva un mezzo con un lampeggiante sul tetto. Fatelo entrare senza allargare il garage.
Il semaforo parlante|Scegliete due segni per «fermi» e «via». L’adulto traccia una strada e un passaggio pedonale.|Tu crei il semaforo con segnali da scambiare a mano. L’adulto fa un marciapiede per chi aspetta di attraversare.|L’adulto muove il veicolo mentre tu cambi i segnali. Il pedone attraversa soltanto quando il mezzo si ferma.|Invertite i ruoli e aggiungete una fermata. Riuscite a far attraversare tre pedoni a turno?|Sindaco Fleck|Il semaforo resta spento. Inventate due gesti che facciano attraversare a turno pedoni e veicoli.
Il furgone dei pacchi|Scegli due pacchi di forme diverse. L’adulto assegna loro due indirizzi e indica una curva stretta.|Costruisci il furgone con un vano aperto dietro. L’adulto crea un separatore e un portellone da appoggiare e togliere.|Fate scorrere il furgone lungo la curva. Alla prima casa scaricate il pacco giusto lasciando il secondo dentro.|L’adulto cambia l’ordine delle fermate. Riorganizzate il vano per consegnare ancora più facilmente.|Shirley Keeper|Un pacco deve restare in piedi. Trasformate il separatore in un sostegno che lo tenga fermo nelle curve.
Il ponte sul porto|Scegliete una barca e un veicolo. L’adulto indica la larghezza del canale che la barca deve attraversare.|Costruisci i piloni sulle rive. L’adulto unisce i pezzi della strada. Controllate lo spazio sotto il ponte prima di fissarlo.|La barca passa sotto mentre il veicolo si ferma sopra. Provate anche con il veicolo al centro.|Alzate la cabina della barca. Modificate il ponte per farla passare mantenendo la strada in piano.|Harl Hubbs|La riva destra è più bassa. Rimettete la strada in piano modificando solo uno dei due piloni.
La caserma dei pompieri|Scegliete due punti di un edificio da raggiungere. L’adulto decide dove parcheggiare il mezzo di soccorso.|Tu fai un mezzo con una base per la scala. L’adulto prepara l’edificio con finestre a due altezze. Create una scala allungabile aggiungendo pezzi.|Usate la scala per toccare prima una finestra e poi l’altra. Il mezzo deve restare appoggiato al tavolo.|Spostate il parcheggio di lato. Adattate insieme la scala perché arrivi ancora a entrambe le finestre.|Freya McCloud|La finestra più alta è dietro un balcone. Raggiungetela avvicinando la scala da un lato senza spostare il mezzo.
Il centro di riciclo|Scegliete tre tipi di carico da distinguere per forma. L’adulto disegna o indica tre punti di raccolta.|Costruisci un camion con contenitore che si possa staccare. L’adulto prepara tre depositi. Abbinate una forma a ogni deposito.|Raccogliete cinque pezzi misti, staccate il contenitore e distribuite il carico. Controllate a vicenda gli abbinamenti.|Un deposito è pieno. Create un’area temporanea e segnate il percorso per recuperare il materiale più tardi.|Shirley Keeper|Un carico contiene due materiali uniti. Separate i pezzi e create un punto di controllo prima dei depositi.
La stazione di scambio|Decidete dove si incontrano il treno e l’autobus. L’adulto sceglie un bagaglio che viaggerà su entrambi.|Tu fai treno e banchina. L’adulto costruisce bus e fermata. Collegate le fermate con un percorso che eviti i binari.|Fate cambiare mezzo a due viaggiatori con il bagaglio. Controllate che il passaggio resti libero anche col treno fermo.|Invertite il senso di marcia del bus. Spostate una sola parte della stazione per accorciare il cambio.|Duke DeTain|La banchina è affollata. Separate chi arriva da chi parte senza far attraversare i binari a nessuno.
Il cantiere che si sposta|Scegliete il posto per due case. L’adulto segna una strada che deve restare percorribile durante i lavori.|Tu costruisci la base di un mezzo da lavoro e due muri. L’adulto crea un braccio mobile a mano e una barriera. Unite il mezzo e provate a spostare i muri.|Trasferite un muro alla volta oltre la barriera aiutandovi con le dita. Un veicolo deve poter passare nel frattempo.|Spostate il cantiere sul lato opposto. Modificate il braccio o la barriera per servire anche la seconda casa.|Harl Hubbs|La barriera non si può aprire. Fate raggiungere al braccio entrambi i muri lasciando libera la strada.
La città in un isolato|Decidete dove saranno ospedale, parco, stazione e porto. Scegliete una strada che più tardi potrebbe essere chiusa.|Costruite due luoghi a testa, anche solo con le sagome. Unite le strade e preparate un ponte, una fermata e due mezzi di larghezza diversa.|L’autobus collega stazione e parco. Un mezzo di soccorso va dal porto all’ospedale. Fate incrociare i due percorsi senza spostare gli edifici.|Chiudete la strada scelta e inventate una deviazione per entrambi i mezzi. Fate un giro guidato della città scambiandovi il comando.|Sindaco Fleck|Il ponte si deve aprire per una nave. Indicate con segnali due itinerari che funzionino sia a ponte aperto sia a ponte chiuso.
PLANS;
    $plans=[];
    foreach(explode("\n",$raw) as $line){
        if($line[0]==='['){$k=trim($line,"[]\r");continue;}
        $plan=explode('|',trim($line));
        if(count($plan)!==7)throw new RuntimeException('Invalid timed play plan');
        $plans[$k][]=$plan;
    }
    foreach(DOORS as $k=>$label)if(count($plans[$k])!==TIMED_LEVELS)throw new RuntimeException('Incomplete timed play');
    return $plans;
}
function timedLeft($run){
    return max(0,$run['left']-($run['since']===null?0:max(0,time()-$run['since'])));
}
// Guided learning pilot. Include the current activity and read-only recaps of completed steps.
function stormBand($child){
    if(empty($child['birth_date']))return 1;
    $age=(new DateTimeImmutable($child['birth_date']))->diff(new DateTimeImmutable('today'))->y;
    return $age<5?0:($age<7?1:2);
}
function stormInit($band){
    return ['band'=>$band,'page'=>0,'miss'=>0,'order'=>0,'at'=>0,'stats'=>[]];
}
function stormCards($band){
    $small=$band===0;$older=$band===2;
    $cards=[];
    $task=function($time,$name,$text,$adult,$checks=[])use(&$cards){
        $cards[]=compact('time','name','text','adult','checks')+['type'=>'build'];
    };
    $quiz=function($time,$name,$text,$choices,$key,$hint,$word='')use(&$cards){
        $cards[]=compact('time','name','text','choices','key','hint','word')+['type'=>'quiz'];
    };
    $task('0–2','Allarme nella valle','Il cielo di Ninjago si fa viola. Un fulmine ha spezzato il vecchio dojo, la scuola dei ninja. Sotto le travi brilla ancora il cristallo che illumina la valle. Hai mezz’ora per costruirgli un rifugio in cima al monte. Riuscirai a raggiungerlo anche nella tempesta?',
        'Affida il cristallo al bambino. Chiedi che cosa dovete proteggere e dove costruirete il nuovo dojo.');
    $task('2–5','Disegna il tuo progetto','Prendi foglio e matita. Dopo ogni passaggio, metti la spunta.',
        'Chiedi di inventare il nome della scuola e il simbolo da disegnare sulla bandiera.',
        ['Un grande triangolo per la montagna','Un rettangolo in cima per il dojo','Un triangolo per il tetto','Tre quadrati a scaletta sul fianco','Una bandiera con il tuo simbolo nel punto più alto']);
    if($older){
        $quiz('2–5','Geometria','Quanti lati hanno in tutto i due triangoli e il rettangolo, contando ogni figura da sola?',['9','12','10'],2,'Conta 3 lati, poi altri 3, poi i 4 del rettangolo.');
        $quiz('2–5','Geometria','Copri il progetto. Quali figure hai disegnato per arrivare al dojo?',['Tre quadrati','Due triangoli','Quattro cerchi'],0,'Ricorda la forma e il numero dei gradini.');
    }else{
        $quiz('2–5','Geometria','Guarda la montagna e il tetto. Quanti triangoli hai disegnato?',['1','2','3'],1,'Segui con il dito prima il monte e poi il tetto.');
        $quiz('2–5','Geometria','Dove sventola la bandiera rispetto al tetto?',['Sopra','Sotto'],0,'Indica con il dito il punto più alto.');
    }
    $math='Matematica';
    $quiz('5–8',$math,[
        'Prendi 2 pezzi e aggiungine 1. Quanti sono?','Prendi 4 pezzi e aggiungine 3. Quanti sono in tutto?','Nel deposito ci sono 24 pezzi. Ne arrivano altri 13. Quanti ne hai ora?'
    ][$band],[['2','3','4'],['6','7','8'],['27','37','47']][$band],1,'Unisci i gruppi e conta. Puoi usare la matita per segnare le decine.');
    $quiz('5–8',$math,[
        'Metti da parte 1 dei 3 pezzi. Quanti ne restano?','Metti da parte 2 dei 7 pezzi. Quanti ne restano?','Dei 37 pezzi ne tieni 12 per il tetto. Quanti ne restano?'
    ][$band],[['2','1','3'],['5','4','6'],['25','35','24']][$band],0,'Sposta i pezzi che vuoi tenere da parte o barrali sul foglio. Conta quelli rimasti.');
    $quiz('5–8','Sequenze','Rosso, blu, rosso, blu, rosso… Quale colore viene dopo?',['Rosso','Giallo','Blu'],2,'Ripeti a coppie. Rosso e blu, rosso e blu…');
    $task('8–13','Costruite la montagna','Scegli il pezzo più lungo per la base. Alterna due colori come nella sequenza. Puoi usare quelli che hai.',
        'Confrontate l’altezza con la figura. Contate gli strati e date un colpetto leggero alla base. Se traballa, allargatela.',
        ['Una base larga e stabile','Pezzi sfalsati che uniscono lo strato sotto','Strati sempre più stretti, alti almeno quanto la figura','Una cima piatta con spazio per il dojo e la figura']);
    $words=[
        ['MONT_GNA',['A','E','I'],0,'È alta e ha una cima.','MONTAGNA','La ___ è alta.'],
        ['SCA_A',['M','L','P'],1,'Ha tanti gradini.','SCALA','Salgo sulla ___.'],
        ['TET_O',['T','S','R'],0,'Copre la casa e ripara dalla pioggia.','TETTO','La pioggia batte sul ___.'],
        ['BANDI_RA',['A','E','O'],1,'Sventola nel punto più alto.','BANDIERA','Il vento muove la ___.'],
        ['CRISTA_LO',['L','N','M'],0,'La pietra che illumina la valle.','CRISTALLO','Il ___ brilla nel buio.']
    ];
    foreach($words as $i=>[$gap,$opts,$key,$hint,$word,$phrase]){
        if($small){$gap='_'.substr($word,1);$opts=[['S','M'],['B','S'],['T','C'],['B','M'],['T','C']][$i];$key=array_search($word[0],$opts,true);}
        $quiz('13–15','Italiano',($i===0?'Un lampo ha cancellato cinque lettere dal messaggio. ':'').'Tocca la lettera mancante. '.($older?str_replace('___',$gap,$phrase):$gap),$opts,$key,$hint,$word);
    }
    $task('15–20','Il messaggio ritrovato','«Sulla montagna costruisci il tetto, prepara la scala, proteggi il cristallo e alza la bandiera!» Usa il progetto e lascia qualche pezzo libero.',
        'Hai 20 secondi per trovare il cristallo senza smontare i muri. Conta ad alta voce. Poi rimettilo al suo posto e porta la figura a valle.',
        ['Tre pareti e una porta davanti','Un tetto che si può sollevare','Un nascondiglio per il cristallo','Una scala di almeno tre gradini','La bandiera nel punto più alto']);
    $cards[]=['type'=>'secret','time'=>'20–23','name'=>'Il cielo si oscura','text'=>'Passa il dispositivo all’adulto e chiudi gli occhi. Una sorpresa sta per cambiare il percorso.'];
    $quiz('20–23',$math,'Una frana ha distrutto la scala, bloccato la porta e fatto cadere la bandiera! '.['Hai 2 pezzi e ne trovi altri 2. Quanti sono?','Recuperi 3 pezzi dalla scala, 2 dal sentiero e 1 dalla bandiera. Quanti pezzi hai?','Recuperi 18 pezzi dalla scala, 12 dal sentiero e 6 dalla bandiera. Quanti pezzi hai?'][$band],[['3','5','4'],['5','7','6'],['32','38','36']][$band],2,'Disegna un puntino per ogni pezzo. Conta tutti i puntini.');
    $quiz('20–23',$math,['Ti servono 4 pezzi. Solo 3 sono interi. Quanti ne mancano?','Servono 6 pezzi ma solo 4 sono interi. Quanti ne mancano?','Servono 36 pezzi ma solo 28 sono interi. Quanti ne mancano?'][$band],[['1','2','3'],['2','3','4'],['8','6','12']][$band],0,'Parti dal numero dei pezzi interi. Conta quanti passi mancano al totale.');
    $quiz('20–23','Orientamento','Guarda la porta di fronte a te. Davanti c’è la frana. Alla tua destra c’è un burrone. Da quale lato puoi salire?',['Davanti','A sinistra','A destra'],1,'Indica la mano destra. Il sentiero sicuro è dall’altra parte.');
    $task('23–27','Aprite un nuovo passaggio','Usa i pezzi recuperati e quelli di riserva. Non spostare la montagna, il foglio della frana o il cristallo. Lascia in piedi il dojo.',
        'Fai scegliere al bambino una soluzione e provatela insieme. Se la figura scivola, cercate un appoggio più largo.',
        ['A sinistra costruisco una rampa, un ponte o una scala','Apro una seconda porta sul fianco senza demolire il dojo','Rimetto la bandiera e rinforzo la sua base']);
    $quiz('27–29','Comprensione','Che cosa ha distrutto la scala?',['La frana','Il cristallo','La bandiera'],0,'Ricorda che cosa ha bloccato anche la porta.');
    $quiz('27–29','Comprensione','Che cosa dovevi proteggere per tenere accesa la valle?',['La scala','Il tetto','Il cristallo'],2,'Era nascosto nel dojo e brillava.');
    $cards[]=['type'=>'sort','time'=>'27–29','name'=>'Ordine degli eventi','text'=>'Tocca le azioni dalla prima all’ultima. Racconta la vostra avventura.',
        'choices'=>['Arriva la frana','Disegno il progetto','Apro un nuovo passaggio','Costruisco il dojo'],'key'=>[1,3,0,2],'hint'=>'Prima viene il progetto. La frana arriva quando il dojo è già costruito.'];
    $task('29–30','Il viaggio di ritorno','Porta la figura dalla valle al rifugio e torna con il cristallo. Se qualcosa cede, riparalo e riprova. Anche a tempo finito potete continuare.',
        'Seguite il percorso insieme. Spuntate solo i passaggi riusciti.',
        ['Raggiungo la cima','Evito la frana','Entro dalla seconda porta','Recupero il cristallo','Torno a valle con il cristallo','La bandiera è ancora in piedi']);
    $cards[]=['type'=>'end','time'=>'30','name'=>'La valle si riaccende','text'=>'Una dopo l’altra, le finestre della valle tornano a brillare. Racconta all’adulto quale pezzo ha salvato la tua costruzione.'];
    return $cards;
}
function stormView($s,$left){
    $cards=stormCards($s['band']);
    $card=$cards[$s['page']];
    if($card['type']==='secret'&&$left>600){
        $card=['type'=>'wait','time'=>'15–20','name'=>'Il rifugio è pronto','text'=>'Mentre aspetti il temporale, fai salire e scendere la figura. Rinforza i punti deboli e prova a trovare il cristallo in 20 secondi.'];
    }
    if($card['type']==='sort')$card['picked']=array_slice($card['key'],0,$s['order']);
    if($s['miss']>=3)$card['guide']=$card['type']==='sort'?$card['key'][$s['order']]:$card['key'];
    unset($card['key']);
    if($s['miss']<2)unset($card['hint']);
    if(!empty($card['word'])){
        $card['clue']=!empty($s['band'])?'':$cards[$s['page']]['hint'];
        unset($card['word']);
    }
    $previous=[];
    foreach(array_slice($cards,0,$s['page']) as $past){
        $item=['name'=>$past['name'],'text'=>$past['text']];
        if($past['type']==='build'){
            $item['checks']=$past['checks'];
            $item['adult']=$past['adult'];
        }elseif($past['type']==='quiz'){
            $item['answer']=$past['word']?:$past['choices'][$past['key']];
        }elseif($past['type']==='sort'){
            $item['answer']=implode(' → ',array_map(fn($i)=>$past['choices'][$i],$past['key']));
        }elseif($past['type']==='secret'){
            $item['text']='Il temporale è arrivato. Avete preparato la sorpresa insieme.';
        }
        $previous[]=$item;
    }
    return $card+['previous'=>$previous,'marked'=>$s['marked']??[],'page'=>$s['page'],'count'=>count($cards)-1,'miss'=>$s['miss'],'band'=>$s['band']];
}
function stormMove(&$s,$left,$action){
    global $input;
    $c=stormCards($s['band'])[$s['page']];
    $type=$c['type'];
    if(($input['page']??null)!==$s['page']||$type==='end')fail('Riapri la prova corrente.');
    if($type==='secret'){
        if($left>600)fail('Il temporale non è ancora arrivato.');
        if($action==='brief'){
            guard();
            $_SESSION['storm']=[(int)$input['id'],$input['version'],time()+300];
            respond(['instructions'=>'Senza farti vedere, stacca la scala e la bandiera. Blocca la porta davanti con un foglietto. Lascia il cristallo al suo posto. Restituisci i pezzi tolti. Poi premi il pulsante e invita il bambino a riaprire gli occhi.']);
        }
        [$id,$v,$until]=$_SESSION['storm']??[null,null,0];
        if($until<time()||$id!==$input['id']||$v!==$input['version'])fail('Riapri il messaggio con il PIN.');
        unset($_SESSION['storm']);
    }elseif($action!=='lesson')fail('Azione non disponibile.');
    $quiz=$type==='quiz'||$type==='sort';
    if($quiz){
        $answer=$input['answer']??null;
        $key=$type==='sort'?$c['key'][$s['order']]:$c['key'];
        if(!is_int($answer)||!isset($c['choices'][$answer]))fail('Scegli una risposta.');
        if($answer!==$key){
            $s['miss']++;
            $s['wrong']=true;
            if($s['miss']===2)$s['hints']=($s['hints']??0)+1;
            $s['errors']=($s['errors']??0)+1;
            return '';
        }
        $s['miss']=0;
        if($type==='sort'&&++$s['order']<count($c['key']))return '';
    }elseif(!empty($c['checks'])&&($input['checks']??0)!==count($c['checks']))fail('Controllate tutti i passaggi insieme.');
    $elapsed=TIMED_SECONDS-$left;
    if($quiz||$c['name']==='Disegna il tuo progetto'){
        $name=$quiz?$c['name']:'Disegno';
        $row=$s['stats'][$name]??['total'=>0,'first'=>0,'errors'=>0,'hints'=>0,'seconds'=>0];
        $row['total']++;
        if(empty($s['wrong']))$row['first']++;
        $row['errors']+=$s['errors']??0;
        $row['hints']+=$s['hints']??0;
        $row['seconds']+=max(0,$elapsed-$s['at']);
        $s['stats'][$name]=$row;
    }
    unset($s['wrong'],$s['errors'],$s['hints']);
    unset($s['marked']);
    $s['page']++;$s['at']=$elapsed;
    return $c['word']??($quiz?'Esatto!':'');
}

function timedView($saved,$world,$child){
    $slot=$saved['timed'][$world]??['done'=>0];
    $run=$slot['run']??null;
    $result=['done'=>$slot['done'],'duration'=>TIMED_SECONDS,
        'plans'=>array_slice(timedPlans()[$world],0,min(TIMED_LEVELS,$slot['done']+1))];
    if($run)$result['run']=['figure'=>$run['figure']??null,'number'=>$run['number'],'paused'=>$run['since']===null,'left'=>timedLeft($run)];
    // Send the change of plan only when the build phase ends.
    if($world==='ninjago'){
        $result['suggested']=stormBand($child);
        $result['awarded']=isset($slot['stormAward']);
    }
    if($world==='ninjago'&&($run['number']??null)===1){
        $result['card']=stormView($run['storm']??stormInit($result['suggested']),$result['run']['left']);
    }elseif($run&&$result['run']['left']<=600)$result['twist']=$result['plans'][$run['number']-1][6];
    foreach($result['plans'] as $i=>$entry)unset($result['plans'][$i][6]);
    return $result;
}
function timedUpdate($child,$saved,$world){
    global $input;
    $slot=$saved['timed'][$world]??['done'=>0];
    $run=$slot['run']??null;
    $n=$input['number']??null;
    $action=field('action');
    if(!is_int($n)||$n<1||$n>min(TIMED_LEVELS,$slot['done']+1))fail('Completa prima la missione precedente.',403);
    $storm=$world==='ninjago'&&$n===1;
    $feedback='';
    if($action==='start'){
        if($run)fail('C’è già una missione in corso.');
        if(($input['together']??null)!==true)fail('Iniziate insieme a un adulto.');
        $slot['run']=['number'=>$n,'figure'=>selectedFigure(),'since'=>time(),'left'=>TIMED_SECONDS];
        if($storm){
            $band=$input['band']??stormBand($child);
            if(!in_array($band,[0,1,2],true))fail('Scegli una fascia di età.');
            $slot['run']['storm']=stormInit($band);
        }
    }else{
        if(!$run||$run['number']!==$n)fail('Riapri la missione in corso.');
        $left=timedLeft($run);
        if($storm&&$action==='restart'){
            if(($input['confirmed']??null)!==true)fail('Confermate di voler ricominciare.');
            $band=$run['storm']['band']??stormBand($child);
            $slot['run']=['number'=>1,'figure'=>$run['figure']??null,'since'=>time(),'left'=>TIMED_SECONDS,'storm'=>stormInit($band)];
            if(($_SESSION['storm'][0]??null)===(int)$child['id'])unset($_SESSION['storm']);
        }elseif($action==='pause'&&$run['since']!==null){
            if($storm&&isset($run['storm'])&&is_array($input['marked']??null)){
                $state=$run['storm'];
                $checks=stormCards($state['band'])[$state['page']]['checks']??[];
                $run['storm']['marked']=array_values(array_filter(array_keys($checks),fn($i)=>in_array($i,$input['marked'],true)));
            }
            $slot['run']=array_replace($run,['since'=>null,'left'=>$left]);
        }elseif($storm&&in_array($action,['lesson','brief'],true)){
            if($run['since']===null)fail('Riprendi la missione.');
            if(!isset($slot['run']['storm']))$slot['run']['storm']=stormInit(stormBand($child));
            $feedback=stormMove($slot['run']['storm'],$left,$action);
        }elseif($action==='resume'&&$run['since']===null){
            $slot['run']['since']=time();
        }elseif($action==='finish'){
            if($left>0)fail('Il tempo di gioco non è ancora finito.');
            if($storm){
                $s=$run['storm']??null;
                if(!$s||stormView($s,$left)['type']!=='end')fail('Completate tutte le prove prima di confermare.');
                $slot['stormAward']=true;
                $slot['reports']=array_slice(array_merge($slot['reports']??[],[['band'=>$s['band'],'stats'=>$s['stats']]]),-2);
            }
            guard();
            if($n>$slot['done']){
                $slot['done']=$n;
                $slot['confirmed'][]=time();
            }
            unset($slot['run']);
        }elseif($action==='stopReplay'&&$n<=$slot['done']){
            unset($slot['run']);
        }else fail('Azione non disponibile.');
    }
    $saved['timed'][$world]=$slot;
    saveProfile((int)$child['id'],(int)$child['version'],$child['avatar'],$saved,false);
    $view=timedView($saved,$world,$child);
    if($feedback)$view['feedback']=$feedback;
    result(false,$view);
}
function profile($row){
    $saved=savedGames($row);
    // Retired adventures stay in the original save, never in the playable catalog.
    $enabled=array_values(array_intersect(array_keys(DOORS),$saved['worlds']));
    $passport=query('SELECT code,level,xp,completed,medals FROM passport_summary WHERE child_id=?',[$row['id']])->fetch();
    if(!empty($saved['timed']['ninjago']['stormAward'])){
        $passport['xp']+=100;
        $passport['medals']++;
        $passport['storm']=true;
    }
    $timed=[];
    foreach($saved['timed']??[] as $k=>$slot){
        if(!isset(DOORS[$k]))continue;
        $passport['completed']+=$slot['done'];
        if(in_array($k,$enabled,true))$timed[$k]=['done'=>$slot['done'],'inProgress'=>isset($slot['run'])];
    }
    return ['timed'=>$timed,'passport'=>$passport,'id'=>(int)$row['id'],'first'=>$row['first'],'avatar'=>json_decode($row['avatar'],true),
        'version'=>(int)$row['version'],'worlds'=>$enabled,'games'=>[],'trial'=>(bool)$row['trial']];
}
function confirmedFriends($id){
    $rows=query('SELECT c.first AS name,c.avatar FROM friendships f
        JOIN children c ON c.id=CASE WHEN f.sender=? THEN f.recipient ELSE f.sender END
        WHERE (f.sender=? OR f.recipient=?) AND f.accepted_at IS NOT NULL
        ORDER BY f.created_at DESC',[$id,$id,$id])->fetchAll();
    return array_map('friendDisplay',$rows);
}
function result($parentView=false,$timedPlay=null){
    global $pid;
    $profiles=[];
    if($pid)foreach(query('SELECT * FROM children WHERE parent=? ORDER BY id',[$pid]) as $row){
        $profiles[]=profile($row)+['friends'=>confirmedFriends($row['id'])];
    }
    $out=['token'=>$_SESSION['csrf'],'family'=>(bool)$pid,'profiles'=>$profiles];
    $out['figures']=figureList();
    $out['kit']=$pid?json_decode(query('SELECT kit FROM parents WHERE id=?',[$pid])->fetchColumn(),true,8,JSON_THROW_ON_ERROR):[];
    if(isset($_SESSION['welcomeSent'])){
        $out['welcomeSent']=$_SESSION['welcomeSent'];
        unset($_SESSION['welcomeSent']);
    }
    if($timedPlay!==null)$out['timedPlay']=$timedPlay;
    if($parentView){
        if(field('scope')==='family'){
            $key=bin2hex(random_bytes(24));
            $_SESSION['friend_access']=['key'=>$key,'until'=>time()+240];
            $out['access']=$key;
            $out['adultName']=query('SELECT first FROM parents WHERE id=?',[$pid])->fetchColumn()?:'';
        }
        $out['briefs']=[];
        foreach(query('SELECT id,state FROM children WHERE parent=?',[$pid]) as $r){
            $reports=savedGames($r)['timed']['ninjago']['reports']??[];
            if($reports)$out['briefs']['storm'.$r['id']]=$reports;
        }
        foreach($profiles as $p)foreach($p['games'] as $world=>$game){
            $d=$game['state']['day'];
            if(!$game['locked'])continue;
            $id=$p['id'].'-'.$world;
            $brief=['day'=>$d,'title'=>week($world)['chapters'][$d][0],'lines'=>week($world)['parent'][$d]];
            if($p['trial']){
                $brief['ticket']=bin2hex(random_bytes(24));
                $_SESSION['trialTicket'][$id]=[$d,$brief['ticket'],time()+300];
            }
            $out['briefs'][$id]=$brief;
        }
    }
    respond($out);
}
// Password and PIN share the same verification rules, including existing accounts.
function protectSecret($value){
    if(defined('PASSWORD_ARGON2ID'))return password_hash($value,PASSWORD_ARGON2ID,['memory_cost'=>19456,'time_cost'=>2,'threads'=>1]);
    // bcrypt has a 72 byte input limit.
    return 'bl1:'.password_hash(base64_encode(hash('sha384',$value,true)),PASSWORD_BCRYPT);
}
function matchesSecret($value,$hash){
    if($value==='')return false;
    if(str_starts_with($hash,'bl1:'))return password_verify(base64_encode(hash('sha384',$value,true)),substr($hash,4));
    if(str_starts_with($hash,'$2')&&(strlen($value)>72||str_contains($value,"\0")))return false;
    return password_verify($value,$hash);
}
function sendReminder($email){
    // Only the email holds the key. Only the registering session holds the sealed data.
    try{
        if(!function_exists('mail')||!function_exists('openssl_encrypt'))return false;
        $key=random_bytes(32);
        $nonce=random_bytes(12);
        $sealed=openssl_encrypt(json_encode([field('pass'),field('pin')],JSON_THROW_ON_ERROR),'aes-256-gcm',$key,OPENSSL_RAW_DATA,$nonce,$tag);
        if($sealed===false)return false;
        $link='https://www.italianmastersclub.it/kids/buildland/#promemoria='.bin2hex($key);
        $body="Benvenuto in BuildLand!\n\nPer vedere una sola volta la password e il PIN genitore, apri questo link entro 15 minuti nello stesso browser usato per registrarti, senza uscire dall’account.\n\n".$link."\n\nSe il link si apre in un altro browser, copialo in quello usato per la registrazione. Non inoltrarlo.\n\nCon questo account puoi creare un profilo per ogni bambino. Scegli Cambia profilo e poi Aggiungi un bambino.\n\nSe non hai richiesto la registrazione, ignora questa email.";
        $headers=['From'=>'BuildLand <postmaster@italianmastersclub.it>','Content-Type'=>'text/plain; charset=UTF-8'];
        if(!@mail($email,'BuildLand - Promemoria di registrazione',$body,$headers))return false;
        $_SESSION['reminder']=['until'=>time()+900,'box'=>$sealed,'nonce'=>$nonce,'tag'=>$tag];
        return true;
    }catch(Throwable $e){return false;}
}
function revealReminder(){
    $r=$_SESSION['reminder']??null;
    $key=field('key');
    if(!$r||$r['until']<=time()||!preg_match('/^[a-f0-9]{64}$/D',$key))fail('Promemoria scaduto, già usato o aperto in un altro browser.');
    $plain=openssl_decrypt($r['box'],'aes-256-gcm',hex2bin($key),OPENSSL_RAW_DATA,$r['nonce'],$r['tag']);
    if($plain===false)fail('Apri il link ricevuto al momento della registrazione.');
    unset($_SESSION['reminder']);
    session_write_close();
    respond(['values'=>json_decode($plain,true,4,JSON_THROW_ON_ERROR)]);
}
function figureList(){
    $all=[];
    foreach(timedPlans() as $key=>$plans)$all[$key]=array_values(array_unique(array_column($plans,5)));
    return $all;
}
const KIT_TYPES=['classic','duplo','technic','base','long','wheels','hinges','minifigure','doll','duploFigure','animals','paper','qty0','qty1','qty2','qty3','qty4','qty5'];
function familyKit(){
    global $input;
    $kit=$input['kit']??[];
    $allowed=array_merge(KIT_TYPES,array_keys(DOORS),...array_values(figureList()));
    if(!is_array($kit)||count($kit)>count($allowed))fail('Controlla i pezzi selezionati.');
    foreach($kit as $item)if(!in_array($item,$allowed,true))fail('Controlla i pezzi selezionati.');
    return json_encode(array_values(array_unique($kit)),JSON_THROW_ON_ERROR);
}
function selectedFigure(){
    global $input;
    $figure=field('figure');
    $allowed=array_merge(['minifigure','doll','duploFigure'],...array_values(figureList()));
    if(($input['physical']??false)!==true||!in_array($figure,$allowed,true))fail('Preparate e confermate un personaggio LEGO fisico.');
    return $figure;
}
function family($id,$welcome=null){
    global $pid;
    session_regenerate_id(true);
    $_SESSION=['csrf'=>bin2hex(random_bytes(24)),'id'=>$id];$pid=$id;
    if($welcome!==null)$_SESSION['welcomeSent']=sendReminder($welcome);
    result();
}
function guard(){
    global $pid,$parent;
    checkRate('pin'.$pid,12);
    if(!matchesSecret(field('pin'),$parent['pin']))fail('PIN non corretto.',403);
    query("DELETE FROM limits WHERE id=?",[hash("sha256","kids:pin".$pid.":".floor(time()/900))]);
}
function friendRequest($id){
    global $db,$pid;
    $now=time();
    $grant=$_SESSION['friend_access']??null;
    if(!$grant||$grant['until']<=$now||!hash_equals($grant['key'],field('access')))
        fail('Accesso genitore scaduto. Inserisci di nuovo il PIN.',403);
    $action=field('action');
    if($action==='send')checkRate('friend-send'.$pid,60);
    if(!in_array($action,['list','show','send','accept','reject','cancel','remove'],true))
        fail('Operazione non disponibile.');
    $db->exec('BEGIN IMMEDIATE');
    try{
        if(!query('SELECT 1 FROM children WHERE id=? AND parent=?',[$id,$pid])->fetchColumn())
            throw new DomainException('Profilo non disponibile.');
        query('DELETE FROM friend_codes WHERE expires_at<=?',[$now]);
        query('DELETE FROM friendships WHERE accepted_at IS NULL AND expires_at<=?',[$now]);
        if($action==='show'){
            // Honour an earlier opt-out until that parent restores the profile.
            query('UPDATE game_names SET listed=1 WHERE child_id=?',[$id]);
        }elseif($action==='send'){
            $dest=(int)query('SELECT n.child_id FROM game_names n JOIN children c ON c.id=n.child_id
                         WHERE n.nickname=? AND n.listed=1 AND c.parent<>?',[field('target'),$pid])->fetchColumn();
            if(!$dest)throw new DomainException('Profilo non disponibile. Aggiorna l’elenco.');
            $existing=query('SELECT 1 FROM friendships WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)',
                [$id,$dest,$dest,$id])->fetchColumn();
            if($existing)throw new DomainException('Questi profili sono già collegati o hanno una richiesta in sospeso.');
            query('INSERT INTO friendships(ref,sender,recipient,created_at,expires_at,suffix) VALUES(?,?,?,?,?,?)',
                  [bin2hex(random_bytes(16)),$id,$dest,$now,$now+604800,'']);
        }elseif($action!=='list'){
            $ref=field('ref');
            if($action==='accept'){
                $change=query('UPDATE friendships SET accepted_at=?,expires_at=NULL
                               WHERE ref=? AND recipient=? AND accepted_at IS NULL AND expires_at>?',[$now,$ref,$id,$now]);
            }elseif($action==='reject'){
                $change=query('DELETE FROM friendships WHERE ref=? AND recipient=? AND accepted_at IS NULL',[$ref,$id]);
            }elseif($action==='cancel'){
                $change=query('DELETE FROM friendships WHERE ref=? AND sender=? AND accepted_at IS NULL',[$ref,$id]);
            }else{
                $change=query('DELETE FROM friendships WHERE ref=? AND (sender=? OR recipient=?) AND accepted_at IS NOT NULL',[$ref,$id,$id]);
            }
            if(!$change->rowCount())throw new DomainException('La richiesta non è più disponibile. Aggiorna l’elenco.');
        }
        // The random key stays internal to the UI. Never match children by display name.
        $rows=query("SELECT f.ref,
                     CASE WHEN f.accepted_at IS NOT NULL THEN 'friends'
                          WHEN f.recipient=? THEN 'received' ELSE 'sent' END AS kind,
                     n.nickname AS target,c.first AS name,c.avatar
                     FROM friendships f JOIN game_names n ON n.child_id=CASE WHEN f.sender=? THEN f.recipient ELSE f.sender END
                     JOIN children c ON c.id=n.child_id
                     WHERE f.sender=? OR f.recipient=? ORDER BY f.created_at DESC",[$id,$id,$id,$id])->fetchAll();
        $listed=(bool)query('SELECT listed FROM game_names WHERE child_id=?',[$id])->fetchColumn();
        $needle=substr(trim(field('search')),0,192);
        $where=' FROM game_names n JOIN children c ON c.id=n.child_id
                 WHERE c.parent<>? AND n.listed=1 AND instr(upper(c.first),upper(?))>0';
        $total=(int)query('SELECT count(*)'.$where,[$pid,$needle])->fetchColumn();
        $page=min(max(0,(int)field('page')),max(0,(int)ceil($total/20)-1));
        $directory=query('SELECT n.nickname AS target,c.first AS name,c.avatar'.$where.
            ' ORDER BY c.first COLLATE NOCASE,n.nickname LIMIT 20 OFFSET ?',[$pid,$needle,$page*20])->fetchAll();
        $rows=array_map('friendDisplay',$rows);
        $directory=array_map('friendDisplay',$directory);
        $pending=query('SELECT c.id,count(*) AS n FROM children c JOIN friendships f ON f.recipient=c.id
                     WHERE c.parent=? AND f.accepted_at IS NULL GROUP BY c.id',[$pid])->fetchAll(PDO::FETCH_KEY_PAIR);
        $db->exec('COMMIT');
    }catch(Throwable $e){
        $db->exec('ROLLBACK');
        if($e instanceof DomainException)fail($e->getMessage());
        throw $e;
    }
    respond(['listed'=>$listed,'directory'=>$directory,'total'=>$total,'page'=>$page,'pending'=>$pending,'links'=>$rows]);
}
// Fields present on the original avatars, including the Ninja Club equipment.
const AVATAR_CORE=['skin'=>6,'hair'=>12,'color'=>10,'eyes'=>5,'mouth'=>6,'glasses'=>3,'suit'=>8,'element'=>6,'mask'=>3];
// Additional personal features are optional for profiles saved before this release.
const AVATAR_PERSONAL=['iris'=>6,'freckles'=>2,'hat'=>5,'hatColor'=>10,'shirt'=>10,'print'=>12,'bottom'=>3,'pants'=>10];
const AVATAR_DEFAULTS=['iris'=>0,'freckles'=>0,'hat'=>0,'hatColor'=>0,'shirt'=>1,'print'=>0,'bottom'=>0,'pants'=>6];
function friendDisplay($record){
    $avatar=json_decode($record['avatar'],true);
    $record['avatar']=[];
    foreach(['skin','hair','color','eyes','mouth','glasses'] as $part)
        $record['avatar'][$part]=(int)($avatar[$part]??0);
    foreach(AVATAR_DEFAULTS as $part=>$default)
        $record['avatar'][$part]=(int)($avatar[$part]??$default);
    return $record;
}
function avatar($previous=[]){
    global $input;
    $in=$input['avatar']??null;
    if(!is_array($in))fail('Scegli il tuo avatar.');
    $out=[];
    foreach(AVATAR_CORE+AVATAR_PERSONAL as $k=>$max){
        $n=array_key_exists($k,$in)?$in[$k]:(isset(AVATAR_DEFAULTS[$k])?($previous[$k]??AVATAR_DEFAULTS[$k]):null);
        if(!is_int($n)||$n<0||$n>=$max)fail('Controlla le scelte del tuo avatar.');
        $out[$k]=$n;
    }
    return json_encode($out,JSON_THROW_ON_ERROR);
}
try{
    $local=PHP_SAPI==='cli-server';
    if(!$local && (empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off') && ($_SERVER['SERVER_PORT']??'')!=443)fail('Apri il gioco con HTTPS.',403);
    $dir=__DIR__.'/store';
    if(!is_file($dir.'/.htaccess') || trim(file_get_contents($dir.'/.htaccess'))!=='Require all denied')fail('Archivio in manutenzione.',503);
    umask(0077);
    $db=new PDO('sqlite:'.$dir.'/Kids.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_TIMEOUT=>5]);
    $db->exec('PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000;');
    initBuildLand();
    if($_SERVER['REQUEST_METHOD']==='GET'){
        foreach(WORLDS as $world)if(count(week($world)['chapters'])!==7)fail('Contenuti incompleti.',503);
        $catalog=$db->query('SELECT (SELECT count(*) FROM adventures) adventures,(SELECT count(*) FROM missions) missions')->fetch();
        if((int)$catalog['missions']!==7*count(WORLDS))fail('Catalogo incompleto.',503);
        respond(['ready'=>true,'release'=>14,'timedMissions'=>array_sum(array_map('count',timedPlans())),'timedSeconds'=>TIMED_SECONDS,'doors'=>count(DOORS),'worlds'=>count(DOORS),'schema'=>(int)$db->query('PRAGMA user_version')->fetchColumn()]+array_map('intval',$catalog));
    }
    if($_SERVER['REQUEST_METHOD']!=='POST'||($_SERVER['HTTP_X_KIDS']??'')!=='1'||($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin')==='cross-site')fail('Richiesta non valida.',403);
    $input=json_decode(file_get_contents('php://input',false,null,0,131073),true,12);
    if(!is_array($input))fail('Richiesta non valida.');
    ini_set('session.use_strict_mode','1');
    ini_set('session.use_only_cookies','1');
    session_name('KIDSFAMILY');
    session_set_cookie_params(['lifetime'=>0,'path'=>'/kids/','secure'=>!$local,'httponly'=>true,'samesite'=>'Lax']);
    if(!session_start())fail('Sessione non disponibile.',503);
    $_SESSION['csrf']=$_SESSION['csrf']??bin2hex(random_bytes(24));
    $pid=(int)($_SESSION['id']??0);
    $parent=$pid?query('SELECT * FROM parents WHERE id=?',[$pid])->fetch():null;
    if(!$parent)$pid=0;
    $op=field('op');
    if(($_SESSION['reminder']['until']??0)<=time())unset($_SESSION['reminder']);
    if($op==='open')result();
    if(!hash_equals($_SESSION['csrf'],field('token')))fail('Sessione scaduta. Ricarica il gioco e accedi di nuovo.',401);
    if($op==='login'||$op==='register'){
        $email=strtolower(trim(field('email')));
        $pass=field('pass');
        if(!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($email)>254)fail('Controlla l’indirizzo email.');
        if($pass==='')fail('Scegli una password.');
        checkRate('auth'.($_SERVER['REMOTE_ADDR']??''),40);
        if($op==='register'){
            if(field('pin')===''||empty($input['adult']))fail('Conferma di essere un adulto e scegli un PIN.');
            checkRate('new'.($_SERVER['REMOTE_ADDR']??''),10);
            $q=query('INSERT OR IGNORE INTO parents(email,pass,pin,created,first,surname,kit) VALUES(?,?,?,?,?,?,?)',[$email,protectSecret($pass),protectSecret(field('pin')),time(),label('first',false)?:null,label('surname',false)?:null,familyKit()]);
            if(!$q->rowCount())fail('Registrazione non disponibile. Se hai già un account, accedi.');
            family((int)$db->lastInsertId(),$email);
        }
        checkRate('login'.$email,18);
        $p=query('SELECT * FROM parents WHERE email=?',[$email])->fetch();
        if(!$p||!matchesSecret($pass,$p['pass']))fail('Email o password non corrette.',403);
        family((int)$p['id']);
    }
    if(!$pid)fail('Accedi di nuovo per continuare.',401);
    if($op==='logout')family(0);
    if($op==='reminder')revealReminder();
    if($op==='kit'){
        $grant=$_SESSION['friend_access']??null;
        if(!$grant||$grant['until']<=time()||!hash_equals($grant['key'],field('access')))fail('Riapri l’area genitori con il PIN.',403);
        query('UPDATE parents SET first=?,kit=? WHERE id=?',[label('first',false)?:null,familyKit(),$pid]);
        result();
    }
    if($op==='parent'){guard();result(field('view')==='adults');}
    if($op==='delete'){
        guard();
        if(!matchesSecret(field('pass'),$parent['pass']))fail('Controlla la password.');
        query('DELETE FROM parents WHERE id=?',[$pid]);
        family(0);
    }
    if($op==='prepareChild'){
        guard();
        $draft=['worlds'=>selection(),'first'=>label('first'),'surname'=>label('surname',false),'birth_date'=>birthDate()??'','trial'=>!empty($input['trial'])];
        $id=bin2hex(random_bytes(24));
        $_SESSION['new_child']=['id'=>$id,'draft'=>$draft,'until'=>time()+1800];
        respond(['draft'=>$id]);
    }
    if($op==='add'){
        if(field('draft')!==''){
            $pending=$_SESSION['new_child']??null;
            if(!$pending||$pending['until']<=time()||!hash_equals($pending['id'],field('draft')))
                fail('Il tempo per creare il profilo è scaduto. Premi Annulla e riapri la creazione del profilo.');
            $input=$pending['draft']+['avatar'=>$input['avatar']??null];
        }else guard();
        $s=['worlds'=>selection(),'games'=>[]];
        $values=[$pid,label('first'),label('surname',false),avatar(),json_encode($s),!empty($input['trial'])?1:0,birthDate(),$pid];
        $db->beginTransaction();
        $q=query('INSERT INTO children(parent,first,surname,avatar,state,trial,birth_date)
                  SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM children WHERE parent=?)<10',$values);
        if(!$q->rowCount()){
            $db->rollBack();
            fail('Puoi creare fino a 10 profili.');
        }
        syncHistory((int)$db->lastInsertId(),$s);
        $db->commit();
        unset($_SESSION['new_child']);
        result();
    }
    $id=(int)($input['id']??0);
    if($op==='friends')friendRequest($id);
    $child=query('SELECT * FROM children WHERE id=? AND parent=?',[$id,$pid])->fetch();
    if(!$child)fail('Profilo non disponibile.',404);
    $p=profile($child);
    if($op==='trial'){
        guard();
        query('UPDATE children SET trial=?,version=version+1 WHERE id=? AND parent=?',[empty($input['trial'])?0:1,$id,$pid]);result();
    }
    if(($input['version']??-1)!==$p['version'])fail('Profilo aggiornato su un altro dispositivo. Ricarica il gioco.',409);
    $saved=savedGames($child);
    if($op==='worlds'){
        guard();
        $saved['worlds']=selection();
        saveProfile($id,$p['version'],$child['avatar'],$saved);
        foreach(WORLDS as $world)unset($_SESSION['trialTicket'][$id.'-'.$world],$_SESSION['playingTrial'][$id.'-'.$world]);
        result();
    }
    $world=field('world');
    if($op==='avatar'){
        saveProfile($id,$p['version'],avatar($p['avatar']),$saved,false);
        result();
    }
    if($op==='enter'||$op==='timed'){
        if(!isset(DOORS[$world])||!in_array($world,$p['worlds'],true))
            fail('Chiedi al genitore di attivare questo mondo.',403);
        if(!in_array(field('mode'),['','gioco-libero','missioni-a-tempo','storia','multiplayer'],true))
            fail('Modalità non disponibile.',404);
        if($op==='timed'){
            if(field('mode')!=='missioni-a-tempo')fail('Seleziona Missioni a tempo.',400);
            timedUpdate($child,$saved,$world);
        }
        $reply=['world'=>$world,'mode'=>field('mode')];
        if(field('mode')==='missioni-a-tempo')$reply['timedPlay']=timedView($saved,$world,$child);
        respond($reply);
    }
    if(!isset($p['games'][$world]))fail('Questo mondo non è attivo sul profilo.',403);
    $slot=$id.'-'.$world;
    $game=$p['games'][$world];
    $state=$game['state'];$a=$child['avatar'];
    $d=$state['day'];$step=$state['step'];
    if($op==='play'){
        $i=$input['day']??null;
        if(!is_int($i)||$i<0||$i>=$d+1||$i>=7)fail('Missione ancora segreta.',403);
        if($i===$d && $game['locked']){
            $grant=$_SESSION['trialTicket'][$slot]??null;
            if(!$p['trial']||!$grant||$grant[0]!==$d||$grant[2]<time()||!hash_equals($grant[1],field('ticket')))
                fail('Chiedi al genitore di inserire il PIN.',403);
            unset($_SESSION['trialTicket'][$slot]);
            $_SESSION['playingTrial'][$slot]=$d;
        }
        respond(['lesson'=>week($world)['chapters'][$i]]);
    }
    if($op==='item'){
        $i=$input['item']??-1;
        if(!is_int($i)||$i<0||$i>=$d)fail('Costruzione non valida.');
        $state['inventory'][$i]=($state['inventory'][$i]+1)%3;
    }elseif($op==='step'){
        $testing=$p['trial'] && ($_SESSION['playingTrial'][$slot]??null)===$d;
        if($d>=7||($game['locked']&&!$testing)||$d!==($input['day']??null)||$step!==($input['step']??null))fail('Torna alla mappa e riprendi la missione.');
        if(!empty(week($world)['chapters'][$d][4][$step]['naming']))$state['dragon']=label('dragon');
        $key=week($world)['chapters'][$d][4][$step]['subject']??'';
        if(in_array($key,['Matematica','Italiano','Memoria'],true)){
            $stat=$state['skills'][$key]??[0,0,0];
            $stat[0]++;$stat[1]+=min(99,max(0,(int)($input['errors']??0)));$stat[2]+=empty($input['help'])?0:1;
            $state['skills'][$key]=$stat;
        }
        $state['step']++;
        if($state['step']===count(week($world)['chapters'][$d][4])){
            $state['inventory'][]=0;
            $state['step']=0; $state['last']=date('Y-m-d'); $state['day']++;
        }
    }else fail('Azione non prevista.');
    $saved['games'][$world]=$state;
    saveProfile($id,$p['version'],$a,$saved,$world);
    result();
}catch(Throwable $e){
    if(isset($db)&&$db->inTransaction())$db->rollBack();
    fail('Archivio momentaneamente non disponibile. Riprova tra poco.',503);}

