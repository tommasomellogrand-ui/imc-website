<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Cache-Control: no-store, private');
header('Vary: Cookie');
header('X-Robots-Tag: noindex, nofollow, noarchive');
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
function stopRequest(int $status):void {http_response_code($status);exit;}
function invite($code) {
    if(!is_string($code)||!preg_match('/^[a-zA-Z0-9_-]{22}$/D',$code))return false;
    $key=base64_decode(strtr($code,'-_','+/').'==',true);
    return $key!==false && hash_equals('fae8c873cab64603714cc990eb3ce351414ab8a07ca3047c311a43436ff3a891',hash('sha256',$key))?$key:false;
}
$post=$_SERVER['REQUEST_METHOD']==='POST';
if($post && ($_SERVER['HTTP_X_CRY']??'')!=='1')stopRequest(403);
// The deploy job stamps the page after all its dependencies are present.
$build='000000000021';
if(isset($_GET['build'])){
    header('Content-Type: text/plain; charset=utf-8');
    echo $build;exit;
}
// The launcher may retrieve an icon without the Safari cookie. Only the small
// icon and manifest get expiring URLs. Neither URL grants game access.
function homeAsset(string $build,bool $signedIn):string {
    $file=__DIR__.'/touch.bin';
    if(!is_file($file))return '';
    $asset=file_get_contents($file);
    if($asset===false||strlen($asset)<64)return '';
    $sign=static function(int $day) use ($asset,$build):string{
        return hash_hmac('sha256','launcher-'.$build.'-'.$day,substr($asset,0,32));
    };
    $day=intdiv(time(),86400);
    if(isset($_GET['touch'])||isset($_GET['launcher'])){
        $v=$_GET['touch']??$_GET['launcher'];
        if(!is_string($v)||(!hash_equals($sign($day),$v)&&!hash_equals($sign($day-1),$v)))stopRequest(403);
        if(isset($_GET['touch'])){
            header('Content-Type: image/png');echo substr($asset,32);exit;
        }
        $app=json_decode(file_get_contents(__DIR__.'/app.webmanifest'),true);
        $app['icons']=[['src'=>'/crysescape/index.php?touch='.$v,'sizes'=>'180x180','type'=>'image/png','purpose'=>'any']];
        header('Content-Type: application/manifest+json');echo json_encode($app);exit;
    }
    return $signedIn?$sign($day):'';
}
if(isset($_GET['touch'])||isset($_GET['launcher'])){
    homeAsset($build,false);stopRequest(404);
}
function rememberCry(string $code):void {
    foreach(['/crysescape/','/cryescape/'] as $path){
        setcookie('ce_v1',$code,['expires'=>time()+86400*180,'path'=>$path,'secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
    }
}
if(isset($_GET['enter'])){
    if(!$post || invite($_POST['key']??'')===false)stopRequest(403);
    rememberCry($_POST['key']);
    stopRequest(204);
}
$key=invite($_COOKIE['ce_v1']??'');
if(isset($_GET['bridge'])){
    if(!$post)stopRequest(405);
    if(!$key)stopRequest(200);
    rememberCry($_COOKIE['ce_v1']);stopRequest(204);
}
if(isset($_GET['episode'])){
    if(!$key)stopRequest(403);
    $cipher=file_get_contents(__DIR__.'/episode.bin');
    $module=openssl_decrypt(substr($cipher,12,-16),'aes-128-gcm',$key,OPENSSL_RAW_DATA,substr($cipher,0,12),substr($cipher,-16));
    if($module===false)stopRequest(500);
    header('Content-Type: application/javascript; charset=utf-8');echo $module;exit;
}
if(isset($_GET['art'])){
    if(!$key)stopRequest(403);
    $name=$_GET['art'];
    if(!in_array($name,['cover','map'],true))stopRequest(404);
    $data=file_get_contents(__DIR__.'/'.$name.'.bin');
    $pic=openssl_decrypt(substr($data,12,-16),'aes-128-gcm',$key,OPENSSL_RAW_DATA,substr($data,0,12),substr($data,-16));
    if($pic===false)stopRequest(500);
    header('Content-Type: image/webp');echo $pic;exit;
}
if(isset($_GET['journey'])){
    if(!$key)stopRequest(403);
    if($_GET['journey']!=='11')stopRequest(409);
    header('Content-Type: application/json');
    try{
        $db=new PDO('sqlite:'.__DIR__.'/villa.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
        $db->exec('PRAGMA busy_timeout=3500');
        $db->exec('CREATE TABLE IF NOT EXISTS journey11 (id INTEGER PRIMARY KEY, rev INTEGER NOT NULL, payload TEXT)');
        $db->exec('INSERT OR IGNORE INTO journey11 VALUES(1,0,NULL)');
        if($post){
            $raw=file_get_contents('php://input',false,null,0,24577);
            $s=json_decode($raw,true);
            if(strlen($raw)>24576||!is_array($s))stopRequest(422);
            foreach(['rev'=>2147483646,'next'=>31,'level'=>320,'credit'=>500,'spent'=>500,'bonus'=>200] as $k=>$max){
                if(!isset($s[$k])||!is_int($s[$k])||$s[$k]<0||$s[$k]>$max)stopRequest(422);
            }
            foreach(['styles'=>2,'side'=>150,'trials'=>250,'solved'=>250,'pages'=>11] as $k=>$max){
                if(!isset($s[$k])||!is_array($s[$k])||count($s[$k])>200)stopRequest(422);
                foreach($s[$k] as $v)if(!is_int($v)||$v<0||$v>$max)stopRequest(422);
            }
            foreach(['gemLevel23'=>320,'gemBis23'=>1000000,'untilRepair'=>8,'lastRepair'=>5,'coins16'=>1000000000,'starCost16'=>100000000,'casa15'=>1,'lastPartner'=>72,'fixedCount'=>1000000,'started'=>1,'met'=>511,'repeats'=>10000000,'roomWins'=>4095,'clues'=>63,'encore'=>1000000,'partySpend'=>1000000] as $k=>$max){
                if(array_key_exists($k,$s)&&(!is_int($s[$k])||$s[$k]<0||$s[$k]>$max))stopRequest(422);
            }
            foreach(['casa'=>[59,3,8,20,3,5],'parties'=>[3,4,255,1,2]] as $k=>$limits){
                if(!array_key_exists($k,$s))continue;
                $rows=$s[$k];
                if(!is_array($rows)||array_values($rows)!==$rows||count($rows)>($k==='casa'?160:20))stopRequest(422);
                foreach($rows as $row){
                    if(!is_array($row)||array_values($row)!==$row)stopRequest(422);
                    if($k==='parties'&&count($row)===8){
                        $results=array_pop($row);
                        $orders=array_pop($row);
                        if(!is_array($row[2])||!is_int($row[5])||!is_array($orders)||array_values($orders)!==$orders||
                            count($orders)!==count($row[2])||!is_array($results)||array_values($results)!==$results||
                            count($results)>count($orders))stopRequest(422);
                        foreach($orders as $pos=>$drink){
                            if(!is_int($drink)||$drink<0||$drink>13)stopRequest(422);
                            if(($row[2][$pos]??null)===77){
                                $soft=$row[5]&7168;
                                if($drink!==($soft&1024?10:($soft&2048?11:($soft&4096?12:10))))stopRequest(422);
                            }elseif($row[5]===0?$drink!==13:!($row[5]&(1<<$drink)))stopRequest(422);
                        }
                        foreach($results as $pos=>$rank){
                            if(!is_int($rank)||$rank<0||$rank>5||($rank===0&&$pos!==count($results)-1))stopRequest(422);
                        }
                    }
                    if($k==='parties'&&count($row)===6){
                        $drinks=array_pop($row);
                        if(!is_int($drinks)||$drinks<0||$drinks>8191)stopRequest(422);
                    }
                    if(count($row)!==count($limits))stopRequest(422);
                    if($k==='parties'&&is_array($row[2])){
                        if(array_values($row[2])!==$row[2]||!count($row[2])||count($row[2])>8)stopRequest(422);
                        foreach($row[2] as $idx)if(!is_int($idx)||$idx<0||$idx>77)stopRequest(422);
                        $row[2]=0;
                    }
                    foreach($limits as $i=>$max){
                        $v=$row[$i];
                        if($k==='casa'&&($i===2||$i===3)){
                            if((!is_int($v)&&!is_float($v))||!is_finite($v)||$v<0||$v>=$max)stopRequest(422);
                        }elseif(!is_int($v)||$v<0||$v>$max)stopRequest(422);
                    }
                }
            }
            foreach(['names'=>60,'gifts'=>69,'ready'=>798] as $k=>$max){
                if(!array_key_exists($k,$s))continue;
                $vals=$s[$k];
                if(!is_array($vals)||array_values($vals)!==$vals||count($vals)>$max)stopRequest(422);
                foreach($vals as $value){
                    if($k==='names'&&(!is_string($value)||!preg_match("/^\p{L}[\p{L}\p{M} ’'.-]{0,27}$/uD",$value)))stopRequest(422);
                    if($k==='gifts'&&!in_array($value,[0,2,3,4],true))stopRequest(422);
                    if($k==='ready'&&(!is_int($value)||$value<0||$value>797||($value>=684&&$value<708)))stopRequest(422);
                }
            }
            if(isset($s['friend'])&&(!is_int($s['friend'])||$s['friend']< -1||($s['friend']>8+count($s['names']??[])&&($s['friend']<69||$s['friend']>72))))stopRequest(422);
            if(array_key_exists('repair',$s)){
                $r=$s['repair'];
                if(!is_array($r)||count($r)!==4||($s['untilRepair']??null)!==0)stopRequest(422);
                foreach(['kind'=>5,'deck'=>23,'won'=>4,'partner'=>72] as $field=>$limit){
                    if(!isset($r[$field])||!is_int($r[$field])||$r[$field]<($field==='partner'?-1:0)||$r[$field]>$limit)stopRequest(422);
                }
                $idx=$r['partner'];
                if($idx>8+count($s['names']??[])&&$idx<69)stopRequest(422);
                if(intdiv($r['deck'],4)!==$r['kind']||($idx<0&&$r['won']>0)||($idx>=0&&$idx<9&&!(($s['met']??3)&(1<<$idx))))stopRequest(422);
            }elseif(($s['untilRepair']??3)===0)stopRequest(422);
            if(array_key_exists('medals',$s)){
                $scores=$s['medals'];
                if(!is_array($scores)||!in_array(count($scores),[684,798],true)||array_values($scores)!==$scores)stopRequest(422);
                foreach($scores as $points)if(!in_array($points,[0,1,2,3,4,5],true))stopRequest(422);
            }
            if(isset($s['nook'])&&(!is_int($s['nook'])||$s['nook']<0||$s['nook']>127))stopRequest(422);
            if(count($s['styles'])!==6||$s['credit']!==0)stopRequest(422);
            foreach(['styles','side','trials','solved','pages'] as $k){
                if(array_values($s[$k])!==$s[$k])stopRequest(422);
                if($k!=='styles'&&count(array_unique($s[$k]))!==count($s[$k]))stopRequest(422);
            }
            for($i=0;$i<$s['next'];$i++)if(!in_array($i,$s['solved'],true))stopRequest(422);
            foreach($s['side'] as $v)if(!in_array(100+$v,$s['solved'],true))stopRequest(422);
            $legacyLevel=$s['gemLevel23']??$s['level'];
            if($legacyLevel>$s['level']||($s['gemBis23']??0)>($s['encore']??0))stopRequest(422);
            if($s['spent']>1+intdiv($legacyLevel,3)+$s['bonus']+intdiv(count($s['side']),3))stopRequest(422);
            $st=$db->prepare('UPDATE journey11 SET rev=rev+1,payload=? WHERE id=1 AND rev=?');
            $st->execute([$raw,$s['rev']]);
            if(!$st->rowCount())http_response_code(409);
        }
        $r=$db->query('SELECT rev,payload FROM journey11 WHERE id=1')->fetch(PDO::FETCH_ASSOC);
        $data=json_decode($r['payload']??'{}',true);
        $data['rev']=(int)$r['rev'];
        echo json_encode($data);
    }catch(Throwable $e){stopRequest(503);}
    exit;
}
if(isset($_GET['album'])){
    if(!$key)stopRequest(403);
    header('Content-Type: application/json');
    try{
        $db=new PDO('sqlite:'.__DIR__.'/villa.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
        $db->exec('PRAGMA busy_timeout=3500');
        $db->exec('CREATE TABLE IF NOT EXISTS stamps (id INTEGER PRIMARY KEY)');
        if($post){
            $ids=json_decode($_POST['wins']??'[]',true);
            if(!is_array($ids)||count($ids)>1200)stopRequest(422);
            foreach($ids as $v)if(!is_int($v)||$v<0||$v>=1200)stopRequest(422);
            $db->beginTransaction();
            $stmt=$db->prepare('INSERT OR IGNORE INTO stamps VALUES(?)');
            foreach($ids as $v)$stmt->execute([$v]);
            $db->commit();
        }
        echo json_encode(array_map('intval',$db->query('SELECT id FROM stamps')->fetchAll(PDO::FETCH_COLUMN)));
    }catch(Throwable $e){stopRequest(503);}
    exit;
}
if(isset($_GET['progress'])){
    if(!$key)stopRequest(403);
    header('Content-Type: application/json');
    try{
        $db=new PDO('sqlite:'.__DIR__.'/villa.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
        $db->exec('PRAGMA busy_timeout=3500');
        $db->exec('CREATE TABLE IF NOT EXISTS adventure (id INTEGER PRIMARY KEY, step INTEGER NOT NULL)');
        $db->exec('INSERT OR IGNORE INTO adventure VALUES(1,0)');
        $pro=$_GET['progress']==='2';
        $id=$pro?2:1;
        if($pro){
            $old=(int)$db->query('SELECT step FROM adventure WHERE id=1')->fetchColumn();
            $initial=[0,3,7,11,16,21,27][intdiv($old,2)]+$old%2;
            $db->prepare('INSERT OR IGNORE INTO adventure VALUES(2,?)')->execute([$initial]);
        }
        if($post){
            $step=filter_var($_POST['step']??null,FILTER_VALIDATE_INT);
            if($step===false||$step<0||$step>($pro?27:12))stopRequest(422);
            $db->prepare('UPDATE adventure SET step=? WHERE id=? AND step < ?')->execute([$step,$id,$step]);
        }
        echo json_encode(['step'=>(int)$db->query('SELECT step FROM adventure WHERE id='.$id)->fetchColumn()]);
    }catch(Throwable $e){stopRequest(503);}
    exit;
}
$iconCode=$key?homeAsset($build,true):'';
$iconUrl=$iconCode?'/crysescape/index.php?touch='.$iconCode:'/crysescape/icon.png?v='.$build;
$manifestUrl=$iconCode?'/crysescape/index.php?launcher='.$iconCode:'/crysescape/app.webmanifest?v='.$build;
if($key)rememberCry($_COOKIE['ce_v1']);
?><!doctype html>
<html lang="it" data-build="<?=$build?>"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Cry’s Escape</title><meta name="theme-color" content="#064750"><meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Cry’s Escape"><link rel="manifest" href="<?=$manifestUrl?>"><link rel="apple-touch-icon" sizes="<?=$iconCode?'180x180':'512x512'?>" href="<?=$iconUrl?>"><link rel="icon" href="/crysescape/icon.png?v=<?=$build?>"><link rel="preload" href="/crysescape/inter-normal.woff2?v=1" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/crysescape/style.css?v=<?=$build?>">
</head><body>
<?php if(!$key): ?>
<main class="locked"><form id="invitation" class="card">
<img src="/crysescape/icon.png?v=<?=$build?>" alt="" width="90" height="90"><h1>Cry’s Escape</h1>
<p id="info" role="status">Apri il link privato o incolla qui l’invito per entrare in casa.</p>
<input aria-label="Invito" type="password" id="invite" placeholder="Link o codice d’invito" required autocomplete="off">
<button class="go">Entra</button></form></main><script src="/crysescape/login.js?v=<?=$build?>"></script>
<?php else: ?>
<main id="stage"><section id="home"><img id="art" src="/crysescape/index.php?art=cover" alt="Cry’s Escape"><div id="homeActions"><button id="start" class="go" disabled>DIARIO DI CRY<span id="resume">La casa di Cry</span></button><button id="openAtlas" class="minor" disabled>Esplora il Circeo</button></div></section>
<section id="journal" hidden><div id="diaryhead"></div><div id="paper"></div><nav id="journeys"></nav></section>
<section hidden id="studio"></section><section hidden id="annex"></section><section hidden id="visit"></section>
<section hidden id="garden"><div id="estate" hidden></div>
<div class="rail"><button class="round back" aria-label="Copertina">‹</button><b id="progress"></b><button id="zoom" class="round" aria-label="Ingrandisci mappa">＋</button></div><div id="atlas" hidden></div><button id="travel" class="minor">Esplora il Circeo</button><div id="mission" class="card"></div></section>
<section hidden id="puzzle">
<div class="rail"><button class="round back" aria-label="Torna a casa">‹</button><b id="level"></b><button class="round" id="help" aria-label="Come si gioca">?</button></div>
<div id="table"><div id="stats"><div><small>MOSSE</small><strong id="moves"></strong></div><div><small>OBIETTIVI</small><div id="goals"></div></div></div>
<div id="grid" aria-label="Gemme da scambiare"></div>
<div id="tools5">
<div class="funds16"><span id="purse16"></span><span id="stars16"></span><span id="helps16"></span></div>
<button id="hint16" title="Indizio gratuito"><b>?</b><span>Indizio</span></button>
<button id="hammer"><b>⚒︎</b><span>Martello</span></button>
<button id="extra"><b>+3</b><span>Mosse</span></button>
<button id="bomb16"><b>✹</b><span>Bomba</span></button>
<button id="mix16"><b>⤨</b><span>Mescola</span></button>
</div>
<div id="tip" role="status"></div></div></section>
<section id="mini" hidden><div class="gamebar"><button class="round back" aria-label="Esci">‹</button><div><span id="where"></span><h2 id="kind"></h2></div><button class="round" id="resetGame" aria-label="Ricomincia">↻</button></div><div id="playArea"><p id="guide"></p><div id="board"></div><div id="gtools"></div><div id="message" role="status"></div></div></section>
<dialog id="friends11" class="card"></dialog><dialog id="book" class="card"></dialog><dialog id="popup" class="card"></dialog><div role="status" hidden id="notice"></div></main>
<script src="/crysescape/circeo.js?v=<?=$build?>"></script><script src="/crysescape/world.js?v=<?=$build?>"></script><script src="/crysescape/atlas.js?v=<?=$build?>"></script><script src="/crysescape/games.js?v=<?=$build?>"></script><script src="/crysescape/diary.js?v=<?=$build?>"></script><script src="/crysescape/tide.js?v=<?=$build?>"></script><script src="/crysescape/places.js?v=<?=$build?>"></script><script src="/crysescape/visit.js?v=<?=$build?>"></script><script src="/crysescape/index.php?episode=<?=$build?>"></script><script src="/crysescape/furnish.js?v=<?=$build?>"></script><script src="/crysescape/play.js?v=<?=$build?>"></script>
<?php endif; ?></body></html>
