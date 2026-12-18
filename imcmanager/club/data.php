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
    require_once dirname(__DIR__).'/master.php';
    $pdo=imcm_db();
    $aliases=array_flip(json_decode(file_get_contents(__DIR__.'/../rose/clubs.json'),true,512,JSON_THROW_ON_ERROR));
    $sql="SELECT c.club_id AS id,c.soccerwiki_club_id,c.name,c.short_name,c.country_code,
        c.stadium_name,c.stadium_capacity,c.logo_url,l.soccerwiki_id AS league,l.name AS league_name,
        l.country_code AS league_country,COALESCE(p.total,0) AS players,c.squad_synced_at synced,COALESCE(o.away,0) AS away
        FROM imcm_club_directory c
        LEFT JOIN imcm_competitions l ON l.soccerwiki_kind='league' AND l.soccerwiki_id=c.league_id
        LEFT JOIN (SELECT club_id,COUNT(*) AS total FROM imcm_players WHERE status='ACTIVE' GROUP BY club_id) p ON p.club_id=c.soccerwiki_club_id
        LEFT JOIN (SELECT parent_club_id,COUNT(*) AS away FROM imcm_players WHERE status='ACTIVE' AND parent_club_id IS NOT NULL
                   GROUP BY parent_club_id) o ON o.parent_club_id=c.soccerwiki_club_id";
    if ($id!==null) $sql.=" WHERE c.club_id=?";
    $stmt=$pdo->prepare($sql);
    $stmt->execute($id===null?[]:[$id]);
    [$divisions,$seasonEntries,$covered]=imcm_season($pdo);
    $clubs=[]; $leagues=[];
    while ($r=$stmt->fetch()) {
        $cid=(int)$r['id'];
        $league=$r['league']===null?null:(int)$r['league'];
        if ($league!==null) $leagues[$league]=['name'=>$r['league_name'],'country'=>$r['league_country']];
        $clubs[]=['id'=>$cid,'soccerwikiId'=>$r['soccerwiki_club_id']===null?null:(int)$r['soccerwiki_club_id'],
            'seasonDivision'=>$seasonEntries[$cid]['division']??null,'seasonName'=>$seasonEntries[$cid]['name']??null,
            'seasonCovered'=>isset($covered[$league])||isset($seasonEntries[$cid]),'name'=>$r['name'],'alias'=>$aliases[$cid]??null,'code'=>$r['short_name'],
            'country'=>$r['country_code'],'league'=>$league,'stadium'=>$r['stadium_name'],
            'capacity'=>$r['stadium_capacity']===null?null:(int)$r['stadium_capacity'],
            'logo'=>imcm_crest($cid,$r['logo_url']),'players'=>(int)$r['players'],
            'partial'=>!$r['synced'] && $r['players']>0,'away'=>(int)$r['away']];
    }
    if ($id!==null&&!$clubs) reply(['ok'=>false],404);
    reply(['ok'=>true,'clubs'=>$clubs,'leagues'=>(object)$leagues,'divisions'=>(object)$divisions]);
} catch(Throwable $e) {
    error_log('IMC Manager club directory unavailable at line '.$e->getLine());
    reply(['ok'=>false],503);
}
