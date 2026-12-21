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
function week(){
    static $week;
    if(!$week)$week=json_decode(file_get_contents(__DIR__.'/store/week.json'),true,24,JSON_THROW_ON_ERROR);
    return $week;
}
function profile($row){
    $state=json_decode($row['state'],true,16,JSON_THROW_ON_ERROR);
    $d=$state['day'];
    $locked=$d>0 && $d<7 && !$state['step'] && $state['last']>=date('Y-m-d');
    $catalog=[];
    foreach(week()['chapters'] as $i=>$entry){
        if($i>$d || ($i===$d && $locked))break;
        $catalog[] = array_merge(array_slice($entry,0,4),[count($entry[4])]);
    }
    return ['catalog'=>$catalog,'id'=>(int)$row['id'],'first'=>$row['first'],'avatar'=>json_decode($row['avatar'],true),
        'version'=>(int)$row['version'],'state'=>$state,'locked'=>$locked,
        'trial'=>(bool)$row['trial']];
}
function result($parentView=false){
    global $pid;
    $profiles=[];
    if($pid)foreach(query('SELECT * FROM children WHERE parent=? ORDER BY id',[$pid]) as $row)$profiles[]=profile($row);
    $out=['token'=>$_SESSION['csrf'],'family'=>(bool)$pid,'profiles'=>$profiles];
    if($parentView){
        $out['briefs']=[];
        foreach($profiles as $p){
            $d=$p['state']['day'];
            if(!$p['locked'])continue;
            $id=$p['id'];
            $brief=['day'=>$d,'title'=>week()['chapters'][$d][0],'lines'=>week()['parent'][$d]];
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
function avatar(){
    global $input;
    $out=[];
    foreach(['skin'=>6,'hair'=>6,'color'=>6,'eyes'=>4,'mouth'=>4,'glasses'=>2,'suit'=>8,'element'=>6,'mask'=>3] as $k=>$max){
        $n=$input['avatar'][$k]??null;
        if(!is_int($n)||$n<0||$n>=$max)fail('Scegli tutti i dettagli del personaggio.');
        $out[$k]=$n;
    }
    return json_encode($out);
}
try{
    $local=PHP_SAPI==='cli-server';
    if(!$local && (empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off') && ($_SERVER['SERVER_PORT']??'')!=443)fail('Apri il gioco con HTTPS.',403);
    $dir=__DIR__.'/store';
    if(!is_file($dir.'/.htaccess') || trim(file_get_contents($dir.'/.htaccess'))!=='Require all denied')fail('Archivio in manutenzione.',503);
    umask(0077);
    $db=new PDO('sqlite:'.$dir.'/Kids.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_TIMEOUT=>5]);
    $db->exec('PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000;');
    if(!$db->query('PRAGMA user_version')->fetchColumn()){
        $db->exec('BEGIN IMMEDIATE;
          CREATE TABLE IF NOT EXISTS parents(id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, pin TEXT NOT NULL, created INTEGER NOT NULL);
          CREATE TABLE IF NOT EXISTS children(id INTEGER PRIMARY KEY AUTOINCREMENT, parent INTEGER NOT NULL REFERENCES parents(id) ON DELETE CASCADE, first TEXT NOT NULL, surname TEXT NOT NULL, avatar TEXT NOT NULL, trial INTEGER DEFAULT 0, version INTEGER DEFAULT 0, state TEXT NOT NULL);
          CREATE INDEX IF NOT EXISTS family_idx ON children(parent);
          CREATE TABLE IF NOT EXISTS limits(id TEXT PRIMARY KEY, n INTEGER, expires INTEGER);
          PRAGMA user_version=1; COMMIT;');
    }
    if($_SERVER['REQUEST_METHOD']==='GET')respond(['ready'=>count(week()['chapters'])===7,'week'=>1,'release'=>2]);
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
            $q=query('INSERT OR IGNORE INTO parents(email,pass,pin,created) VALUES(?,?,?,?)',[$email,password_hash($pass,PASSWORD_DEFAULT),password_hash(field('pin'),PASSWORD_DEFAULT),time()]);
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
        if(query('SELECT count(*) FROM children WHERE parent=?',[$pid])->fetchColumn()>=10)fail('Puoi creare fino a 10 profili.');
        guard();
        $s=['day'=>0,'step'=>0,'last'=>'','dragon'=>'','inventory'=>[],'skills'=>[]];
        query('INSERT INTO children(parent,first,surname,avatar,state,trial) VALUES(?,?,?,?,?,?)',[$pid,label('first'),label('surname',false),avatar(),json_encode($s),!empty($input['trial'])?1:0]);
        result();
    }
    $id=(int)($input['id']??0);
    $child=query('SELECT * FROM children WHERE id=? AND parent=?',[$id,$pid])->fetch();
    if(!$child)fail('Profilo non disponibile.',404);
    $p=profile($child);
    if($op==='trial'){
        guard();
        query('UPDATE children SET trial=?,version=version+1 WHERE id=? AND parent=?',[empty($input['trial'])?0:1,$id,$pid]);result();
    }
    if(($input['version']??-1)!==$p['version'])fail('Profilo aggiornato su un altro dispositivo. Ricarica il gioco.',409);
    $state=$p['state'];$a=$child['avatar'];
    $d=$state['day'];$step=$state['step'];
    if($op==='play'){
        $i=$input['day']??null;
        if(!is_int($i)||$i<0||$i>=$d+1||$i>=7)fail('Missione ancora segreta.',403);
        if($i===$d && $p['locked']){
            $grant=$_SESSION['trialTicket'][$id]??null;
            if(!$p['trial']||!$grant||$grant[0]!==$d||$grant[2]<time()||!hash_equals($grant[1],field('ticket')))
                fail('Chiedi al genitore di inserire il PIN.',403);
            unset($_SESSION['trialTicket'][$id]);
            $_SESSION['playingTrial'][$id]=$d;
        }
        respond(['lesson'=>week()['chapters'][$i]]);
    }
    if($op==='avatar')$a=avatar();
    elseif($op==='item'){
        $i=$input['item']??-1;
        if(!is_int($i)||$i<0||$i>=$d)fail('Costruzione non valida.');
        $state['inventory'][$i]=($state['inventory'][$i]+1)%3;
    }elseif($op==='step'){
        $testing=$p['trial'] && ($_SESSION['playingTrial'][$id]??null)===$d;
        if($d>=7||($p['locked']&&!$testing)||$d!==($input['day']??null)||$step!==($input['step']??null))fail('Torna alla mappa e riprendi la missione.');
        if(!empty(week()['chapters'][$d][4][$step]['naming']))$state['dragon']=label('dragon');
        if(in_array(field('subject'),['Matematica','Italiano','Memoria'],true)){
            $key=field('subject');
            $stat=$state['skills'][$key]??[0,0,0];
            $stat[0]++;$stat[1]+=min(99,max(0,(int)($input['errors']??0)));$stat[2]+=empty($input['help'])?0:1;
            $state['skills'][$key]=$stat;
        }
        $state['step']++;
        if($state['step']===count(week()['chapters'][$d][4])){
            $state['inventory'][]=0;
            $state['step']=0; $state['last']=date('Y-m-d'); $state['day']++;
        }
    }else fail('Azione non prevista.');
    $q=query('UPDATE children SET avatar=?,state=?,version=version+1 WHERE parent=? AND id=? AND version=?',[$a,json_encode($state),$pid,$id,$p['version']]);
    if(!$q->rowCount())fail('Ricarica il profilo per allineare i progressi.',409);
    result();
}catch(Throwable $e){fail('Archivio momentaneamente non disponibile. Riprova tra poco.',503);}

