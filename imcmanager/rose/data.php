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
if (array_diff(array_keys($_GET),['club'])) respond(['ok'=>false],400);
function connectRoster(array $db, string $key): PDO {
    return new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',$db['host'],$db['port'],$db[$key]),
        $db['user'],$db['pass'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
}
try {
    $map = json_decode(file_get_contents(__DIR__.'/clubs.json'),true,512,JSON_THROW_ON_ERROR);
    $names = array_flip($map);
    $one = isset($_GET['club']);
    $id = $one ? filter_var($_GET['club'],FILTER_VALIDATE_INT) : null;
    if ($one && !isset($names[$id])) respond(['ok'=>false],404);
    $ids = $one ? (string)$id : implode(',',array_map('intval',array_keys($names)));
    $config = require dirname(__DIR__,2).'/__imc_private_gateway/config.php';
    $core = connectRoster($config['db'],'core');
    $db = connectRoster($config['db'],'gold');
    $clubs = [];
    foreach ($core->query("SELECT id,name,image_url FROM `IMC Club Codex Global` WHERE id IN ($ids)") as $row) {
        $cid = (int)$row['id'];
        $clubs[$cid] = ['id'=>$cid,'name'=>$names[$cid],'official'=>html_entity_decode($row['name'],ENT_QUOTES|ENT_HTML5,'UTF-8'),
            'logo'=>$row['image_url'],'updated'=>null,'total'=>null,'average'=>null,'loans'=>null];
    }
    if (count($clubs)!==($one?1:count($map))) throw new RuntimeException('Club mapping');
    // Keep the summary and the player list on the same snapshot during imports.
    $db->beginTransaction();
    $summary = "SELECT c.soccerwiki_club_id id,c.core_club_id,c.squad_synced_at updated,c.stadium_name,c.stadium_capacity,
                COUNT(p.soccerwiki_player_id) total,COUNT(p.parent_club_id) loans,ROUND(AVG(p.rating),1) average,
                COUNT(DISTINCT p.soccerwiki_player_id) distinct_ids
                FROM imcm_clubs c LEFT JOIN imcm_players p ON p.club_id=c.soccerwiki_club_id
                WHERE c.soccerwiki_club_id IN ($ids) AND c.squad_synced_at IS NOT NULL
                GROUP BY c.soccerwiki_club_id,c.core_club_id,c.squad_synced_at,c.stadium_name,c.stadium_capacity";
    foreach ($db->query($summary) as $row) {
        $cid = (int)$row['id'];
        if ((int)$row['core_club_id']!==$cid || $row['distinct_ids']!=$row['total']) throw new RuntimeException('Roster mismatch');
        if ((int)$row['total']===0) continue;
        $clubs[$cid] = array_replace($clubs[$cid],[
            'updated'=>substr($row['updated'],0,10),'total'=>(int)$row['total'],'loans'=>(int)$row['loans'],
            'average'=>$row['average']===null?null:(float)$row['average'],
            'stadium'=>$row['stadium_name'],'capacity'=>$row['stadium_capacity']?(int)$row['stadium_capacity']:null]);
    }
    if (!$one) {
        $db->commit();
        respond(['ok'=>true,'clubs'=>array_values($clubs)]);
    }
    $players = [];
    $out = [];
    $stmt = $db->prepare("SELECT p.soccerwiki_player_id id,p.forename,p.surname,p.shirt_number,p.nationality_code,
        p.positions,p.rating,p.image_url,p.club_id,p.parent_club_id,c.name current_name,o.name owner_name
        FROM imcm_players p JOIN imcm_clubs c ON c.soccerwiki_club_id=p.club_id
        LEFT JOIN imcm_clubs o ON o.soccerwiki_club_id=p.parent_club_id
        WHERE (p.club_id=? OR p.parent_club_id=?) AND c.squad_synced_at IS NOT NULL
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
            'otherId'=>isset($names[$other])?$other:null];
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
