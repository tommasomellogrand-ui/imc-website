<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function reply(array $result,int $status=200): never {
    http_response_code($status);
    header($status===200?'Cache-Control: public, max-age=60':'Cache-Control: no-store');
    echo json_encode($result,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
if (($_SERVER['REQUEST_METHOD']??'')!=='GET') {
    header('Allow: GET');
    reply(['ok'=>false],405);
}
$id=isset($_GET['id'])?filter_var($_GET['id'],FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]):null;
if ($id===false) reply(['ok'=>false],400);
try {
    // Read the protected IMC Manager master only. A missing file must never be recreated.
    $path=dirname(__DIR__).'/database/IMCM_Master.sqlite';
    if (!is_file($path) || is_link($path) || !is_readable($path)) throw new RuntimeException('Master unavailable');
    $pdo=new PDO('sqlite:'.$path,null,null,[
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,
        PDO::SQLITE_ATTR_OPEN_FLAGS=>PDO::SQLITE_OPEN_READONLY
    ]);
    $pdo->exec('PRAGMA query_only=ON');
    $aliases=array_flip(json_decode(file_get_contents(__DIR__.'/../rose/clubs.json'),true,512,JSON_THROW_ON_ERROR));
    $sql="SELECT c.soccerwiki_club_id AS id,c.name,c.short_name,c.country_code,
        c.stadium_name,c.stadium_capacity,c.logo_url,l.soccerwiki_id AS league,l.name AS league_name,
        l.country_code AS league_country,CASE WHEN c.squad_synced_at IS NULL THEN 0 ELSE COALESCE(p.total,0) END AS players
        FROM imcm_clubs c
        LEFT JOIN imcm_competitions l ON l.soccerwiki_kind='league' AND l.soccerwiki_id=c.league_id
        LEFT JOIN (SELECT club_id,COUNT(*) AS total FROM imcm_players GROUP BY club_id) p ON p.club_id=c.soccerwiki_club_id";
    if ($id!==null) $sql.=" WHERE c.soccerwiki_club_id=?";
    $stmt=$pdo->prepare($sql);
    $stmt->execute($id===null?[]:[$id]);
    $clubs=[]; $leagues=[];
    while ($r=$stmt->fetch()) {
        $cid=(int)$r['id'];
        $league=$r['league']===null?null:(int)$r['league'];
        if ($league!==null) $leagues[$league]=['name'=>$r['league_name'],'country'=>$r['league_country']];
        $clubs[]=['id'=>$cid,'name'=>$r['name'],'alias'=>$aliases[$cid]??null,'code'=>$r['short_name'],
            'country'=>$r['country_code'],'league'=>$league,'stadium'=>$r['stadium_name'],
            'capacity'=>$r['stadium_capacity']===null?null:(int)$r['stadium_capacity'],
            'logo'=>$r['logo_url'],'players'=>(int)$r['players']];
    }
    if ($id!==null&&!$clubs) reply(['ok'=>false],404);
    header('X-IMC-Source: SQLite');
    reply(['ok'=>true,'clubs'=>$clubs,'leagues'=>(object)$leagues]);
} catch(Throwable $e) {
    error_log('IMC Manager club directory unavailable at line '.$e->getLine());
    reply(['ok'=>false],503);
}
