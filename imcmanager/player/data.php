<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function sendPlayers(array $body, int $status=200): never {
    http_response_code($status);
    header($status===200 ? 'Cache-Control: public, max-age=60' : 'Cache-Control: no-store');
    echo json_encode($body,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
if (($_SERVER['REQUEST_METHOD']??'')!=='GET') {
    header('Allow: GET');
    sendPlayers(['ok'=>false],405);
}
foreach ($_GET as $v) if (!is_string($v) || strlen($v)>256) sendPlayers(['ok'=>false],400);
foreach (['id','club','pagina'] as $key) {
    if (isset($_GET[$key]) && !filter_var($_GET[$key],FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]))
        sendPlayers(['ok'=>false],400);
}
function foldName(string $s): string {
    $s=strtr($s,['ø'=>'o','Ø'=>'O','ł'=>'l','Ł'=>'L','Đ'=>'D','đ'=>'d','ı'=>'i','ß'=>'ss']);
    if (function_exists('iconv')) {
        $latin=@iconv('UTF-8','ASCII//TRANSLIT//IGNORE',$s);
        if ($latin!==false && !str_contains($latin,'?')) $s=$latin;
    }
    return function_exists('mb_strtolower') ? mb_strtolower($s,'UTF-8') : strtolower($s);
}
try {
    require_once dirname(__DIR__).'/master.php';
    $db=imcm_db();
    $names=array_flip(json_decode(file_get_contents(__DIR__.'/../rose/clubs.json'),true,512,JSON_THROW_ON_ERROR));
    $db->beginTransaction();
    $base=" FROM imcm_players p LEFT JOIN imcm_clubs c ON c.soccerwiki_club_id=p.club_id";
    $cols="p.soccerwiki_player_id id,p.status,p.forename,p.surname,p.nationality_code nation,p.positions position,
        p.rating,p.image_url image,p.club_id club,c.name clubName,p.parent_club_id owner,p.date_of_birth birth";
    $detail=isset($_GET['id']);
    $payload=['ok'=>true];
    if ($detail) {
        $fields=array_column($db->query("PRAGMA table_info(imcm_players)")->fetchAll(),'name');
        foreach (['preferred_foot'=>'foot','height_cm'=>'height','weight_kg'=>'weight'] as $field=>$alias) {
            if (in_array($field,$fields,true)) $cols.=",p.$field AS $alias";
        }
        $sql="SELECT $cols,p.shirt_number number,
            o.name ownerName,l.name leagueName,l.soccerwiki_id league,c.soccerwiki_club_id roster_club
            $base LEFT JOIN imcm_clubs o ON o.soccerwiki_club_id=p.parent_club_id
            LEFT JOIN imcm_competitions l ON l.soccerwiki_kind='league' AND l.soccerwiki_id=c.league_id
            WHERE p.soccerwiki_player_id=?";
        $args=[(int)$_GET['id']];
    } else {
        $where=[]; $args=[];
        $status=strtoupper($_GET['status']??'');
        if ($status==='') $where[]="p.status IN ('ACTIVE','FREE_AGENT')";
        elseif (in_array($status,['ACTIVE','FREE_AGENT','RETIRED'],true)) {
            $where[]='p.status=?'; $args[]=$status;
        } elseif ($status!=='ALL') sendPlayers(['ok'=>false],400);
        $q=trim($_GET['q']??'');
        if (preg_match('/^#?[0-9]+$/D',$q)) {
            $where[]='p.soccerwiki_player_id=?';
            $args[]=ltrim($q,'#');
        } elseif ($q!=='') {
            $fn=method_exists($db,'createFunction')?'createFunction':'sqliteCreateFunction';
            $db->$fn('player_key',static function($first,$last,$club,$name) use($names) {
                return foldName("$first $last $name ".($names[$club]??''));
            },4);
            $where[]='instr(player_key(p.forename,p.surname,p.club_id,c.name),?)>0';
            $args[]=foldName($q);
        }
        foreach (['club'=>'p.club_id','nazione'=>'p.nationality_code'] as $field=>$column) {
            if (isset($_GET[$field])) { $where[]=$column.'=?'; $args[]=$_GET[$field]; }
        }
        $role=$_GET['ruolo']??'';
        if ($role!=='') {
            $where[]="(CASE WHEN p.positions LIKE 'GK%' THEN 'P'
                WHEN (p.positions LIKE 'D%' AND p.positions NOT LIKE 'DM%') OR p.positions LIKE 'WB%' THEN 'D'
                WHEN p.positions LIKE 'F%' OR p.positions LIKE 'ST%' OR p.positions LIKE 'CF%' THEN 'A'
                WHEN length(p.positions)>0 THEN 'C' END)=?";
            $args[]=$role;
        }
        if (($_GET['prestito']??'')==='si') $where[]='p.parent_club_id IS NOT NULL';
        $filter=$where?' WHERE '.implode(' AND ',$where):'';
        $order=match($_GET['ordine']??'') {
            'nome'=>'','eta'=>'p.date_of_birth DESC,',default=>'p.rating DESC,'
        };
        $count=$db->prepare("SELECT COUNT(*) $base $filter");
        $count->execute($args);
        $total=(int)$count->fetchColumn();
        $count->closeCursor();
        $limit=30;
        $pages=max(1,(int)ceil($total/$limit));
        $page=min($pages,(int)($_GET['pagina']??1));
        $offset=($page-1)*$limit;
        $payload+=['matches'=>$total,'page'=>$page,'pages'=>$pages];
        if (isset($_GET['filtri'])) {
            $counts=['ACTIVE'=>0,'FREE_AGENT'=>0,'RETIRED'=>0];
            foreach ($db->query('SELECT status,COUNT(*) n FROM imcm_players GROUP BY status') as $row)
                $counts[$row['status']]=(int)$row['n'];
            $payload['counts']=$counts;
            $payload['total']=$counts['ACTIVE']+$counts['FREE_AGENT'];
            $payload['archiveTotal']=array_sum($counts);
            $payload['nations']=$db->query("SELECT DISTINCT nationality_code FROM imcm_players WHERE length(nationality_code)>0")->fetchAll(PDO::FETCH_COLUMN);
            $clubs=[];
            foreach ($db->query("SELECT DISTINCT p.club_id,c.name $base WHERE c.name IS NOT NULL") as $c) {
                $clubs[]=['id'=>(int)$c['club_id'],'name'=>$names[$c['club_id']]??$c['name']];
            }
            $payload['clubs']=$clubs;
        }
        $sql="SELECT $cols $base $filter ORDER BY $order p.surname COLLATE NOCASE,p.forename COLLATE NOCASE,p.soccerwiki_player_id LIMIT $limit OFFSET $offset";
    }
    $stmt=$db->prepare($sql);
    $stmt->execute($args);
    $today=new DateTimeImmutable('today',new DateTimeZone('Europe/Rome'));
    $rows=[];
    foreach ($stmt as $p) {
        foreach (['id','rating','club','owner','number','height','weight','league'] as $k)
            if (isset($p[$k])) $p[$k]=(int)$p[$k];
        $p['retired']=$p['status']==='RETIRED';
        $p['name']=trim($p['forename'].' '.$p['surname']);
        unset($p['forename'],$p['surname']);
        $p['clubName']=$names[$p['club']]??$p['clubName'];
        $date=substr((string)$p['birth'],0,10);
        $b=DateTimeImmutable::createFromFormat('!Y-m-d',$date,$today->getTimezone());
        $valid=$b && $b->format('Y-m-d')===$date && $b<=$today && $b->format('Y')>1900;
        $p['age']=$valid?$b->diff($today)->y:null;
        if ($detail) {
            $p['birth']=$valid?$date:null;
            $p['ownerName']=$names[$p['owner']]??$p['ownerName'];
            $p['roster']=$p['status']==='ACTIVE' && isset($p['roster_club']);
            unset($p['roster_club']);
        } else unset($p['birth']);
        $rows[]=$p;
    }
    $db->commit();
    if ($detail && !$rows) sendPlayers(['ok'=>false],404);
    sendPlayers($payload+['players'=>$rows]);
} catch(Throwable $e) {
    error_log('IMC Manager player read failed at line '.$e->getLine());
    sendPlayers(['ok'=>false],503);
}
