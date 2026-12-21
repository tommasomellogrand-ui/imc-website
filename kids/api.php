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
    $choices=array_merge(array_keys(DOORS),WORLDS);
    $ids=$input['worlds']??['ninja'];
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

// The original save remains playable. Its relational history is written in
// the same transaction, including games hidden by the parent.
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
    if((int)$db->query('PRAGMA user_version')->fetchColumn()>=4)return;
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
function profile($row){
    $saved=savedGames($row);
    $games=[];
    foreach($saved['worlds'] as $key)if(!isset(DOORS[$key]))$games[$key]=progress($saved['games'][$key]??emptyProgress(),$key);
    $passport=query('SELECT code,level,xp,completed,medals FROM passport_summary WHERE child_id=?',[$row['id']])->fetch();
    return ['passport'=>$passport,'id'=>(int)$row['id'],'first'=>$row['first'],'avatar'=>json_decode($row['avatar'],true),
        'version'=>(int)$row['version'],'worlds'=>$saved['worlds'],'games'=>$games,'trial'=>(bool)$row['trial']];
}
function result($parentView=false){
    global $pid;
    $profiles=[];
    if($pid)foreach(query('SELECT * FROM children WHERE parent=? ORDER BY id',[$pid]) as $row)$profiles[]=profile($row);
    $out=['token'=>$_SESSION['csrf'],'family'=>(bool)$pid,'profiles'=>$profiles];
    if($parentView){
        if(field('scope')==='family'){
            $key=bin2hex(random_bytes(24));
            $_SESSION['friend_access']=['key'=>$key,'until'=>time()+240];
            $out['access']=$key;
        }
        $out['briefs']=[];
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
function family($id){
    global $pid;
    session_regenerate_id(true);
    $_SESSION=['csrf'=>bin2hex(random_bytes(24)),'id'=>$id];$pid=$id;
    result();
}
function guard(){
    global $pid,$parent;
    checkRate('pin'.$pid,12);
    if(!password_verify(field('pin'),$parent['pin']))fail('PIN non corretto.',403);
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
const AVATAR_PERSONAL=['iris'=>6,'freckles'=>2,'hat'=>5,'hatColor'=>10,'shirt'=>10,'print'=>6,'bottom'=>3,'pants'=>10];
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
        $catalog=$db->query('SELECT (SELECT count(*) FROM worlds) worlds,(SELECT count(*) FROM adventures) adventures,(SELECT count(*) FROM missions) missions')->fetch();
        if((int)$catalog['missions']!==7*count(WORLDS))fail('Catalogo incompleto.',503);
        respond(['ready'=>true,'release'=>8,'doors'=>count(DOORS),'schema'=>(int)$db->query('PRAGMA user_version')->fetchColumn()]+array_map('intval',$catalog));
    }
    if($_SERVER['REQUEST_METHOD']!=='POST'||($_SERVER['HTTP_X_KIDS']??'')!=='1'||($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin')==='cross-site')fail('Richiesta non valida.',403);
    $input=json_decode(file_get_contents('php://input',false,null,0,8193),true,12);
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
    if($op==='open')result();
    if(!hash_equals($_SESSION['csrf'],field('token')))fail('Sessione scaduta. Ricarica il gioco e accedi di nuovo.',401);
    if($op==='login'||$op==='register'){
        $email=strtolower(trim(field('email')));
        $pass=field('pass');
        if(!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($email)>254)fail('Controlla l’indirizzo email.');
        if(strlen($pass)<10||strlen($pass)>72)fail('Usa una password da 10 a 72 byte.');
        checkRate('auth'.($_SERVER['REMOTE_ADDR']??''),40);
        if($op==='register'){
            if(!preg_match('/^[0-9]{4}$/D',field('pin'))||empty($input['adult']))fail('Conferma di essere un adulto e scegli un PIN di 4 cifre.');
            checkRate('new'.($_SERVER['REMOTE_ADDR']??''),10);
            $q=query('INSERT OR IGNORE INTO parents(email,pass,pin,created,first,surname) VALUES(?,?,?,?,?,?)',[$email,password_hash($pass,PASSWORD_DEFAULT),password_hash(field('pin'),PASSWORD_DEFAULT),time(),label('first',false)?:null,label('surname',false)?:null]);
            if(!$q->rowCount())fail('Registrazione non disponibile. Se hai già un account, accedi.');
            family((int)$db->lastInsertId());
        }
        checkRate('login'.$email,18);
        $p=query('SELECT * FROM parents WHERE email=?',[$email])->fetch();
        if(!$p||!password_verify($pass,$p['pass']))fail('Email o password non corrette.',403);
        family((int)$p['id']);
    }
    if(!$pid)fail('Accedi di nuovo per continuare.',401);
    if($op==='logout')family(0);
    if($op==='parent'){guard();result(field('view')==='adults');}
    if($op==='delete'){
        guard();
        if(!password_verify(field('pass'),$parent['pass']))fail('Controlla la password.');
        query('DELETE FROM parents WHERE id=?',[$pid]);
        family(0);
    }
    if($op==='add'){
        guard();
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
    $world=field('world')?:'ninja';
    if($op==='avatar'){
        saveProfile($id,$p['version'],avatar($p['avatar']),$saved,false);
        result();
    }
    if($op==='enter'){
        if(!isset(DOORS[$world])||!in_array($world,$p['worlds'],true))
            fail('Chiedi al genitore di attivare questo mondo.',403);
        if(!in_array(field('mode'),['','gioco-libero','storia','multiplayer'],true))
            fail('Modalità non disponibile.',404);
        respond(['world'=>$world,'mode'=>field('mode')]);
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

