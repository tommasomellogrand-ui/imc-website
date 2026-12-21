<?php
declare(strict_types=1);
ini_set('display_errors','0');
date_default_timezone_set('Europe/Rome');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store, private, max-age=0');
header('X-Robots-Tag: noindex, nofollow, noarchive');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; style-src 'self'");
const OWNER='20758115058acad7e16caa9fc2b7c9ed9aa4921cf038999cc2f79fa6e9502711';
const HERE='/kids/buildland/admin/';
const DOORS=['ninjago'=>'LEGO NINJAGO','star-wars'=>'LEGO Star Wars','harry-potter'=>'LEGO Harry Potter','friends'=>'LEGO Friends','city'=>'LEGO City'];
const WORLDS=DOORS+['ninja'=>'Ninja Club','space'=>'Posta stellare','reef'=>'Baia delle sirene','dino'=>'Valle dei dinosauri','magic'=>'Regno degli unicorni'];
const PAGE=15;
function esc($v){return htmlspecialchars((string)$v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
function post($key){return is_string($_POST[$key]??null)?trim($_POST[$key]):'';}
function reject($status,$msg){http_response_code($status);exit(esc($msg));}
function go(){header('Location: '.HERE,true,303);exit;}
function resetAdmin(){
    if(!session_regenerate_id(true))reject(503,'Sessione non disponibile.');
    $_SESSION=['csrf'=>bin2hex(random_bytes(32))];
}
function csrf(){echo '<input type="hidden" name="csrf" value="'.esc($_SESSION['csrf']).'">';}
function sql($s,$a=[]){global $db;$q=$db->prepare($s);$q->execute($a);return $q;}
function limitAdmin($key,$max,$window=900){
    $id=hash('sha256','buildland-admin/'.$key.'/'.intdiv(time(),$window));
    sql('DELETE FROM limits WHERE expires < ?',[time()]);
    sql('INSERT INTO limits(id,n,expires) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=n+1',[$id,time()+$window*2]);
    return (int)sql('SELECT n FROM limits WHERE id=?',[$id])->fetchColumn()<=$max;
}
function challenge(){
    $email=strtolower(post('email'));
    if(!limitAdmin('request/'.($_SERVER['REMOTE_ADDR']??''),12))return 'Troppi tentativi. Riprova tra 15 minuti.';
    if(!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($email)>254)return 'Verifica l’indirizzo inserito.';
    $allowed=hash_equals(OWNER,hash('sha256',$email));
    if($allowed){
        if(!limitAdmin('send',1,60)||!limitAdmin('mail',5))return 'Attendi un minuto prima di richiedere un altro codice. Massimo 5 invii ogni 15 minuti.';
        $code=(string)random_int(10000000,99999999);
        $body="Codice per il pannello amministrativo BuildLand\n\n".$code."\n\nScade tra 10 minuti. Inseriscilo solo su https://www.italianmastersclub.it".HERE."\nNon condividerlo. Se non hai chiesto tu il codice, ignora questo messaggio.";
        $headers=['From'=>'BuildLand <postmaster@italianmastersclub.it>','Content-Type'=>'text/plain; charset=UTF-8'];
        if(!function_exists('mail')||!mail($email,'BuildLand - Codice di accesso',$body,$headers))return 'Invio non riuscito. Riprova tra poco.';
    }
    resetAdmin();
    $_SESSION['challenge']=['expires'=>time()+600,'left'=>5,'owner'=>$allowed?OWNER:'',
        'hash'=>password_hash($allowed?$code:bin2hex(random_bytes(20)),PASSWORD_DEFAULT)];
    go();
}
function verify(){
    $c=$_SESSION['challenge']??null;
    if(!$c||$c['expires']<=time()||$c['left']<=0){
        unset($_SESSION['challenge']);return 'Codice scaduto. Richiedine uno nuovo.';
    }
    $_SESSION['challenge']['left']--;
    $code=post('code');
    if(!preg_match('/^[0-9]{8}$/D',$code)||!password_verify($code,$c['hash'])||!hash_equals(OWNER,$c['owner'])){
        if($c['left']<=1){unset($_SESSION['challenge']);return 'Tentativi esauriti. Richiedi un nuovo codice.';}
        return 'Codice non valido. Riprova nello stesso browser.';
    }
    resetAdmin();
    $_SESSION['admin']=OWNER;
    $_SESSION['until']=time()+900;
    go();
}
function readProgress($raw){
    $s=json_decode($raw,true,24,JSON_THROW_ON_ERROR);
    if(!isset($s['games']))$s=['worlds'=>['ninja'],'games'=>['ninja'=>$s]];
    $records=[];
    foreach(WORLDS as $key=>$name){
        $active=in_array($key,$s['worlds'],true);
        if(!$active&&!isset($s['games'][$key])&&!isset($s['timed'][$key]))continue;
        $g=$s['games'][$key]??[];
        $records[$key]=['name'=>$name,'active'=>$active,'done'=>(int)($s['timed'][$key]['done']??$g['day']??0),
        'step'=>(int)($g['step']??0),'last'=>$g['last']??'','skills'=>$g['skills']??[]];
    }
    return $records;
}
function dashboard(){
    global $db;
    $db->exec('PRAGMA query_only=ON');
    $db->beginTransaction();
    $since=strtotime('today -6 days');
    $stats=sql('SELECT count(*) AS families, count(CASE WHEN created>=? THEN 1 END) AS recent FROM parents',[$since])->fetch();
    $stats['profiles']=$stats['trial']=$stats['missions']=0;
    $worlds=array_fill_keys(array_keys(WORLDS),[0,0]);
    $updated=(int)$db->query('PRAGMA user_version')->fetchColumn()>=2;
    if($updated){
        $stats['profiles']=(int)sql('SELECT count(*) FROM children')->fetchColumn();
        $stats['trial']=(int)sql('SELECT count(*) FROM children WHERE trial=1')->fetchColumn();
        $stats['missions']=(int)sql('SELECT count(*) FROM child_progress')->fetchColumn();
        if((int)$db->query('PRAGMA user_version')->fetchColumn()>=4){
            $stats['missions']+=(int)sql("SELECT sum(json_extract(j.value,'$.done')) FROM children c,json_each(c.state,'$.timed') j")->fetchColumn();
            foreach(sql("SELECT j.value AS id,count(*) AS total FROM children c, json_each(c.state,'$.worlds') j GROUP BY j.value") as $entry){
                if(isset(DOORS[$entry['id']]))$worlds[$entry['id']]=[(int)$entry['total'],0];
            }
        }
        foreach(sql('SELECT adventure_id,count(*) AS total,sum(completed_days>=7) AS done FROM child_adventures WHERE active=1 GROUP BY adventure_id') as $r){
            if(isset($worlds[$r['adventure_id']]))$worlds[$r['adventure_id']]=[(int)$r['total'],(int)$r['done']];
        }
    }else{
        foreach(sql('SELECT trial,state FROM children') as $c){
            $stats['profiles']++;$stats['trial']+=(int)$c['trial'];
            foreach(readProgress($c['state']) as $k=>$w){
                $stats['missions']+=$w['done'];
                if($w['active']){$worlds[$k][0]++;if($w['done']>=7)$worlds[$k][1]++;}
            }
        }
    }
    $ownerName=$updated?"trim(coalesce(p.first,'') || ' ' || coalesce(p.surname,''))":"''";
    $filter=$_SESSION['filter']??'all';
    $term=$_SESSION['search']??'';
    $where='1=1';$args=[];
    if($term!==''){
        $where.=" AND (instr(lower(p.email),lower(?))>0 OR CAST(p.id AS TEXT)=? OR instr(lower($ownerName),lower(?))>0 OR EXISTS(SELECT 1 FROM children c WHERE c.parent=p.id AND instr(lower(c.first || ' ' || c.surname),lower(?))>0))";
        $args=[$term,$term,$term,$term];
    }
    if($filter==='new'){$where.=' AND p.created>=?';$args[]=$since;}
    if($filter==='trial')$where.=' AND EXISTS(SELECT 1 FROM children c WHERE c.parent=p.id AND c.trial=1)';
    if($filter==='empty')$where.=' AND NOT EXISTS(SELECT 1 FROM children c WHERE c.parent=p.id)';
    $count=(int)sql('SELECT count(*) FROM parents p WHERE '.$where,$args)->fetchColumn();
    $pages=max(1,(int)ceil($count/PAGE));
    $page=max(1,min($pages,(int)($_SESSION['page']??1)));
    $rows=sql('SELECT p.id,p.email,p.created,'.$ownerName.' AS owner,(SELECT count(*) FROM children c WHERE c.parent=p.id) AS profiles FROM parents p WHERE '.$where.' ORDER BY p.created DESC,p.id DESC LIMIT '.PAGE.' OFFSET '.(($page-1)*PAGE),$args)->fetchAll();
    foreach($rows as &$row){
        if((int)$row['id']!==($_SESSION['detail']??0))continue;
        $row['children']=[];
        $extras=$updated?",s.level,s.medals,s.xp, CASE WHEN c.birth_date IS NOT NULL AND date(c.birth_date) <= date(?) THEN cast(strftime('%Y', ?) AS integer)-cast(strftime('%Y', c.birth_date) AS integer)-(strftime('%m-%d', ?)<strftime('%m-%d', c.birth_date)) END AS age":'';
        $join=$updated?' LEFT JOIN passport_summary s ON s.child_id=c.id ':' ';
        $today=date('Y-m-d');
        foreach(sql('SELECT c.id,c.first,c.surname,c.trial,c.state'.$extras.' FROM children c'.$join.'WHERE c.parent=? ORDER BY c.id',$updated?[$today,$today,$today,$row['id']]:[$row['id']]) as $c){
            if($updated&&!empty(json_decode($c['state'],true,24,JSON_THROW_ON_ERROR)['timed']['ninjago']['stormAward'])){
                $c['xp']+=100;
                $c['medals']++;
            }
            $c['games']=readProgress($c['state']);unset($c['state']);
            $row['children'][]=$c;
        }
    }unset($row);
    $db->commit();
    return compact('stats','worlds','rows','page','pages','count','filter','term');
}
try{
    $local=PHP_SAPI==='cli-server';
    if(!$local&&(empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off')&&($_SERVER['SERVER_PORT']??'')!=443)reject(403,'Apri il pannello con HTTPS.');
    $dir=dirname(__DIR__,2).'/store';
    if(!is_file($dir.'/Kids.sqlite')||trim((string)file_get_contents($dir.'/.htaccess'))!=='Require all denied')reject(503,'Archivio non disponibile.');
    $method=$_SERVER['REQUEST_METHOD'];
    if(!in_array($method,['GET','POST'],true))reject(405,'Metodo non supportato.');
    ini_set('session.use_strict_mode','1');ini_set('session.use_only_cookies','1');
    session_name('BUILDADMIN');
    session_set_cookie_params(['lifetime'=>0,'path'=>HERE,'secure'=>!$local,'httponly'=>true,'samesite'=>'Strict']);
    if(!session_start())reject(503,'Sessione non disponibile.');
    $_SESSION['csrf']=$_SESSION['csrf']??bin2hex(random_bytes(32));
    $admin=isset($_SESSION['admin'])&&hash_equals(OWNER,$_SESSION['admin'])&&($_SESSION['until']??0)>time();
    $error='';
    if(!$admin&&isset($_SESSION['admin'])){resetAdmin();$error='Sessione scaduta. Accedi nuovamente.';}
    if($method==='POST'){
        if(!hash_equals($_SESSION['csrf'],post('csrf'))||($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin')!=='same-origin')reject(403,'Sessione scaduta. Riapri il pannello.');
        $op=post('op');
        if($op==='logout'||$op==='cancel'){resetAdmin();go();}
    }
    if($admin||$method==='POST'){
        $db=new PDO('sqlite:'.$dir.'/Kids.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_TIMEOUT=>5]);
    }
    if($admin){
        if($method==='POST'){
            unset($_SESSION['detail']);
            if($op==='find'){
                $term=post('term');$_SESSION['search']=strlen($term)<=254?$term:'';
                $_SESSION['filter']=in_array(post('filter'),['trial','new','empty'],true)?post('filter'):'all';
                $_SESSION['page']=1;
            }elseif($op==='page')$_SESSION['page']=max(1,(int)post('page'));
            elseif($op==='detail')$_SESSION['detail']=(int)post('family');
            elseif($op==='clear')unset($_SESSION['search'],$_SESSION['page'],$_SESSION['filter']);
            elseif($op!=='refresh')reject(400,'Azione non disponibile.');
            go();
        }
        $_SESSION['until']=time()+900;
        extract(dashboard(),EXTR_SKIP);
    }elseif($method==='POST'){
        if($op==='request')$error=challenge();
        elseif($op==='verify')$error=verify();
        else reject(403,'Accedi al pannello.');
    }
    $pending=isset($_SESSION['challenge'])&&$_SESSION['challenge']['expires']>time();
}catch(Throwable $e){reject(503,'Pannello temporaneamente non disponibile. Riprova tra poco.');}
?>
<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>BuildLand · Amministrazione</title>
<link rel="stylesheet" href="/kids/buildland/admin/panel.css?v=1">
<?php if($admin): ?><script defer src="/kids/buildland/admin/panel.js?v=1"></script><?php endif ?>
</head>
<body class="<?=$admin?'dashboard':'welcome'?>">
<header><div class="shell bar">
<a class="brand" href="/kids/buildland/" aria-label="BuildLand, torna al gioco"><svg viewBox="0 0 52 46" width="46" aria-hidden="true"><circle cx="26" cy="23" r="18" fill="#6ec7ff"/><path fill="#59e5be" d="M17 8l5 8-7 9-6-4 3-9zm23 10-10 4 2 11 8-3z"/><path d="M8 23C-15 50 61 19 43 9" fill="none" stroke="#ffcd40" stroke-width="5" stroke-linecap="round"/></svg>BUILD<span>LAND</span></a>
<span class="tag">Admin</span>
<?php if($admin): ?><form method="post"><?php csrf() ?><button name="op" value="logout">Esci</button></form><?php else: ?><a class="back" href="/kids/buildland/">Torna al gioco</a><?php endif ?>
</div></header>
<?php if(!$admin): ?>
<main class="auth">
<section class="box login">
<svg class="lock" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="14" fill="#eee7ff"/><g stroke="#5738ac" stroke-width="2.6" fill="none"><path d="M17 21v-4a7 7 0 0 1 14 0v4M24 26v5"/><rect x="13" y="21" width="22" height="16" rx="4"/></g></svg>
<div class="eyebrow">Area riservata</div>
<h1><?=$pending?'Controlla la posta':'Accesso admin'?></h1>
<p><?=$pending?'Se l’indirizzo è autorizzato, riceverai un codice di 8 cifre. Inseriscilo qui entro 10 minuti.':'Inserisci l’email dell’amministratore per ricevere un codice di accesso monouso.'?></p>
<?php if($error): ?><p role="alert"><?=esc($error)?></p><?php endif ?>
<form method="post"><?php csrf() ?>
<?php if($pending): ?>
<label>Codice di accesso<input type="text" name="code" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" autocomplete="one-time-code" required></label>
<button class="primary" name="op" value="verify">Accedi al pannello</button>
<button name="op" value="cancel" formnovalidate>Cambia email o richiedi un nuovo codice</button>
<?php else: ?>
<label>Email amministratore<input type="email" name="email" autocomplete="email" maxlength="254" inputmode="email" autocapitalize="off" required></label>
<button class="primary" name="op" value="request">Ricevi il codice <span aria-hidden="true">→</span></button>
<?php endif ?>
</form>
</section>
</main>
<?php else: ?>
<main class="shell" data-until="<?=esc($_SESSION['until'])?>">
<div class="top">
<div><div class="eyebrow">Panoramica</div><h1>Famiglie e profili</h1>
<p>Aggiornato il <?=date('d/m/Y · H:i')?> · Ora italiana</p></div>
<form method="post"><?php csrf() ?><button name="op" value="refresh">↻ Aggiorna</button></form>
</div>
<section class="numbers" aria-label="Totali">
<?php foreach(['families'=>'Famiglie','recent'=>'Iscritte negli ultimi 7 giorni','profiles'=>'Profili bambini','trial'=>'Profili in prova','missions'=>'Missioni completate'] as $key=>$name): ?>
<div class="box metric"><span><?=esc($name)?></span><b><?=number_format((int)$stats[$key],0,',','.')?></b></div>
<?php endforeach ?>
</section>
<div class="layout">
<section class="box list" id="famiglie">
<div class="sub"><h2>Registrazioni</h2><span class="pill"><?=$count?> <?=$count===1?'famiglia':'famiglie'?></span></div>
<form class="filter" method="post" action="<?=HERE?>"><?php csrf() ?>
<input type="search" aria-label="Cerca per email, nome o ID famiglia" placeholder="Email, nome o ID famiglia" name="term" value="<?=esc($term)?>" maxlength="254">
<select name="filter" aria-label="Filtra registrazioni">
<?php foreach(['all'=>'Tutte le famiglie','new'=>'Ultimi 7 giorni','empty'=>'Senza profili','trial'=>'Con profili in prova'] as $key=>$label): ?><option value="<?=$key?>" <?=$key===$filter?'selected':''?>><?=$label?></option><?php endforeach ?>
</select><button class="primary" name="op" value="find">Cerca</button>
<?php if($term!==''||$filter!=='all'): ?><button class="text" name="op" value="clear">Azzera filtri</button><?php endif ?>
</form>
<div class="line labels"><span>Famiglia</span><span>Iscrizione</span><span>Profili</span><span></span></div>
<?php if(!$rows): ?><p class="empty"><?=$stats['families']?'Nessuna famiglia corrisponde alla ricerca.':'Le nuove registrazioni appariranno qui.'?></p><?php endif ?>
<?php foreach($rows as $r): $open=isset($r['children']); ?>
<article class="family <?=$open?'opened':''?>">
<form class="line" method="post"><?php csrf() ?>
<input type="hidden" name="family" value="<?=$open?0:(int)$r['id']?>">
<div class="who"><b><?=esc($r['owner']?:$r['email'])?></b><?php if($r['owner']): ?><span><?=esc($r['email'])?></span><?php endif ?><small>Famiglia #<?=(int)$r['id']?></small></div>
<div class="when"><?=date('d/m/Y',(int)$r['created'])?><small><?=date('H:i',(int)$r['created'])?></small></div>
<div class="howmany"><span class="mobile">Profili </span><?=(int)$r['profiles']?></div>
<button name="op" value="detail" aria-expanded="<?=$open?'true':'false'?>"><?=$open?'Chiudi':'Dettagli'?></button></form>
<?php if($open): ?>
<div class="inside">
<?php if(!$r['children']): ?><p>Questa famiglia non ha ancora creato profili.</p><?php endif ?>
<?php foreach($r['children'] as $c): ?>
<section class="child"><div class="sub"><h3><?=esc(trim($c['first'].' '.$c['surname']))?><?=isset($c['age'])?' · '.(int)$c['age'].' anni':''?></h3>
<span class="pill"><?=$c['trial']?'Prova':'Giornaliero'?></span></div>
<?php if(isset($c['level'])): ?><p>Passaporto · Livello <?=(int)$c['level']?> · <?=(int)$c['xp']?> XP · Medaglie <?=(int)$c['medals']?></p><?php endif ?>
<?php foreach($c['games'] as $k=>$g): ?>
<?php if(isset(DOORS[$k])): ?><div class="game sub"><b><?=esc($g['name'])?></b><span><?=!$g['active']?'Nascosto · ':''?>Missioni a tempo · <?=$g['done']?>/10</span></div><?php continue; endif ?>
<div class="game">
<div class="sub"><b><?=esc($g['name'])?></b><b><?=$g['done']?>/7</b></div>
<progress max="7" value="<?=$g['done']?>" aria-label="<?=esc($g['name'])?>"></progress>
<small><?=!$g['active']?'Nascosto · ':''?><?=$g['done']>=7?'Avventura completata':($g['step']?'Giorno '.($g['done']+1).' · Passaggio '.($g['step']+1):($g['done']?'In attesa della prossima missione':'Da iniziare'))?><?php if($g['last']): ?> · Ultima missione completata il <?=esc(date('d/m/Y',strtotime($g['last'])))?><?php endif ?></small>
<?php if($g['skills']): ?><details><summary>Attività didattiche</summary>
<?php foreach($g['skills'] as $subject=>$values): ?><small><b><?=esc($subject)?></b> · Prove <?=(int)$values[0]?> · Tentativi da ripetere <?=(int)$values[1]?> · Aiuti <?=(int)$values[2]?></small><?php endforeach ?></details><?php endif ?>
</div>
<?php endforeach ?></section>
<?php endforeach ?></div>
<?php endif ?></article>
<?php endforeach ?>
<?php if($pages>1): ?><form class="paging" method="post"><?php csrf() ?><input type="hidden" name="op" value="page"><button name="page" value="<?=$page-1?>" <?=$page===1?'disabled':''?>>← Indietro</button><span><?=$page?> / <?=$pages?></span><button name="page" value="<?=$page+1?>" <?=$page===$pages?'disabled':''?>>Avanti →</button></form><?php endif ?>
</section>
<aside class="box">
<h2>Mondi scelti</h2><p>Profili con il mondo attivo e avventure concluse.</p>
<?php foreach($worlds as $key=>[$total,$completed]): ?>
<div class="world <?=$key?>"><div class="sub"><b><?=esc(WORLDS[$key])?></b><b><?=$total?></b></div>
<progress max="<?=max(1,$stats['profiles'])?>" value="<?=$total?>" aria-label="<?=esc(WORLDS[$key])?>"></progress><?php if(!isset(DOORS[$key])): ?><small>Avventure concluse · <?=$completed?></small><?php endif ?></div>
<?php endforeach ?>
</aside>
</div>
<footer>Consultazione in sola lettura · I totali includono i profili in prova. La sessione scade dopo 15 minuti di inattività.</footer>
</main>
<?php endif ?>
</body></html>
