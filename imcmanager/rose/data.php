<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
function respond(array $body, int $status = 200): never {
    http_response_code($status);
    header($status === 200 ? 'Cache-Control: public, max-age=60' : 'Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    respond(['ok'=>false],405);
}
if (array_diff(array_keys($_GET),['club','v'])) respond(['ok'=>false],400);
require_once dirname(__DIR__).'/master.php';
try {
    $map = json_decode(file_get_contents(__DIR__.'/clubs.json'),true,512,JSON_THROW_ON_ERROR);
    $names = array_flip($map);
    $one = isset($_GET['club']);
    $id = $one ? filter_var($_GET['club'],FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]) : null;
    if ($one && !$id) respond(['ok'=>false],404);
    $db = imcm_db();
    $db->beginTransaction();
    // Membership follows the current club. The sync timestamp describes coverage only.
    $summary = "SELECT c.club_id id,c.soccerwiki_club_id,c.name,c.logo_url,c.squad_synced_at updated,
                c.country_code,c.stadium_name,c.stadium_capacity,l.soccerwiki_id lid,
                l.name league,l.country_code league_country,
                COALESCE(p.total,0) total,COALESCE(p.loans,0) loans,p.average,
                COALESCE(p.distinct_ids,0) distinct_ids
                FROM imcm_club_directory c
                LEFT JOIN imcm_competitions l ON l.soccerwiki_kind='league' AND l.soccerwiki_id=c.league_id
                LEFT JOIN (
                    SELECT club_id,COUNT(soccerwiki_player_id) total,COUNT(parent_club_id) loans,
                           ROUND(AVG(rating),1) average,COUNT(DISTINCT soccerwiki_player_id) distinct_ids
                    FROM imcm_players WHERE status='ACTIVE'"
                .($one ? " AND club_id=?" : "")
                ." GROUP BY club_id) p ON p.club_id=c.soccerwiki_club_id"
                .($one ? " WHERE c.club_id=?" : "");
    $stmt=$db->prepare($summary);
    $stmt->execute($one?[$id,$id]:[]);
    [$divisions,$seasonEntries,$covered]=imcm_season($db);
    $clubs=[];
    $linked=0;
    $leagues=[];
    foreach ($stmt as $row) {
        $cid=(int)$row['id'];
        $lid=$row['lid']===null?null:(int)$row['lid'];
        if ($lid!==null) $leagues[$lid]=['name'=>$row['league'],'country'=>$row['league_country']];
        if ($row['distinct_ids']!=$row['total']) throw new RuntimeException('Roster mismatch');
        $linked+=(int)$row['total'];
        $club=['id'=>$cid,'soccerwikiId'=>$row['soccerwiki_club_id']===null?null:(int)$row['soccerwiki_club_id'],
            'seasonDivision'=>$seasonEntries[$cid]['division']??null,'seasonName'=>$seasonEntries[$cid]['name']??null,
            'seasonCovered'=>isset($covered[$lid])||isset($seasonEntries[$cid]),'name'=>$names[$cid]??$seasonEntries[$cid]['name']??$row['name'],'official'=>$row['name'],
            'leagueId'=>$lid,'country'=>$row['country_code'],
            'logo'=>imcm_crest($cid,$row['logo_url']),
            'updated'=>$row['updated']?substr($row['updated'],0,10):null,
            'total'=>(int)$row['total'],'loans'=>(int)$row['loans'],
            'average'=>$row['average']===null?null:(float)$row['average']];
        if ($one) $club+=['league'=>($club['seasonCovered']?($divisions[$club['seasonDivision']]['name']??'Fuori dalle divisioni verificate'):$row['league']),'stadium'=>$row['stadium_name'],
            'capacity'=>$row['stadium_capacity']?(int)$row['stadium_capacity']:null];
        $clubs[$cid]=$club;
    }
    if (!$one) {
        $counts=$db->query("SELECT COUNT(*) total,COUNT(DISTINCT p.soccerwiki_player_id) ids,
           COUNT(c.soccerwiki_club_id) linked,COUNT(p.parent_club_id) loans
           FROM imcm_players p LEFT JOIN imcm_clubs c ON c.soccerwiki_club_id=p.club_id WHERE p.status<>'RETIRED'")->fetch();
        if ((int)$counts['total']!==(int)$counts['ids'] || (int)$counts['linked']!==$linked)
            throw new RuntimeException('Membership mismatch');
        $db->commit();
        respond(['ok'=>true,'clubs'=>array_values($clubs),'leagues'=>(object)$leagues,'divisions'=>(object)$divisions,
            'summary'=>['players'=>(int)$counts['total'],'linked'=>$linked,'unlinked'=>(int)$counts['total']-$linked,
                        'loans'=>(int)$counts['loans']]]);
    }
    if (!isset($clubs[$id])) respond(['ok'=>false],404);
    $players = [];
    $out = [];
    $stmt = $db->prepare("SELECT p.soccerwiki_player_id id,p.forename,p.surname,p.shirt_number,p.nationality_code,
        p.positions,p.rating,p.image_url,p.club_id,p.parent_club_id,c.name current_name,o.name owner_name
        FROM imcm_players p JOIN imcm_clubs c ON c.soccerwiki_club_id=p.club_id
        LEFT JOIN imcm_clubs o ON o.soccerwiki_club_id=p.parent_club_id
        WHERE p.status='ACTIVE' AND (p.club_id=? OR p.parent_club_id=?)
        ORDER BY p.rating DESC,p.surname,p.forename,p.soccerwiki_player_id");
    $stmt->execute([$id,$id]);
    foreach ($stmt as $row) {
        $current=(int)$row['club_id'];
        $owner=(int)$row['parent_club_id'];
        $away=$current!==$id;
        $other=$away?$current:$owner;
        $player=['id'=>(int)$row['id'],'name'=>trim($row['forename'].' '.$row['surname']),
            'number'=>$row['shirt_number']!==null?(int)$row['shirt_number']:null,'nation'=>$row['nationality_code'],
            'position'=>$row['positions'],'rating'=>$row['rating']!==null?(int)$row['rating']:null,
            'image'=>$row['image_url'],'otherClub'=>$other?($names[$other]??($away?$row['current_name']:$row['owner_name'])):null,
            'otherId'=>$other && ($away || $row['owner_name']!==null) ? $other : null];
        if ($away) $out[]=$player;
        else $players[]=$player;
    }
    $db->commit();
    if (count($players)!==(int)$clubs[$id]['total']) throw new RuntimeException('Size mismatch');
    respond(['ok'=>true,'club'=>$clubs[$id],'players'=>$players,'out'=>$out]);
} catch (Throwable $e) {
    error_log('IMC Manager roster read failed at line '.$e->getLine());
    respond(['ok'=>false],503);
}
