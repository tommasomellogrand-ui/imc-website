<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
function respond(array $body, int $status = 200): never {
    http_response_code($status);
    header($status === 200 ? 'Cache-Control: public, max-age=60' : 'Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    respond(['ok'=>false],405);
}
try {
    $config = require dirname(__DIR__,2).'/__imc_private_gateway/config.php';
    $db = $config['db'];
    $pdo = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',$db['host'],$db['port'],$db['gold']),
        $db['user'],$db['pass'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
    // Only link rosters that are published in the club directory.
    $names = array_flip(json_decode(file_get_contents(__DIR__.'/../rose/clubs.json'),true,512,JSON_THROW_ON_ERROR));
    $rosters = $members = [];
    $pdo->beginTransaction();
    $clubs = $pdo->query("SELECT c.soccerwiki_club_id, c.league_id, c.name,
        (c.squad_synced_at IS NOT NULL AND EXISTS (
            SELECT 1 FROM imcm_players p WHERE p.club_id=c.soccerwiki_club_id
        )) AS has_roster
        FROM imcm_clubs c
        JOIN imcm_competitions l ON l.soccerwiki_kind='league' AND l.soccerwiki_id=c.league_id
        ORDER BY c.name,c.soccerwiki_club_id");
    foreach ($clubs as $club) {
        $id = (int)$club['soccerwiki_club_id'];
        $league = (int)$club['league_id'];
        $members[$league][] = ['id'=>$id,'name'=>$club['name'],'hasRoster'=>(bool)$club['has_roster']];
        if ($club['has_roster'] && isset($names[$id])) {
            $rosters[$league][] = ['id'=>$id,'name'=>$names[$id]];
        }
    }
    // The catalog includes competitions outside the career selection.
    $rows = $pdo->query("SELECT soccerwiki_kind,soccerwiki_id,name,country_codes,country_code,
        type,scope,division_level,teams_count,founded_year,logo_url FROM imcm_competitions ORDER BY competition_id");
    $items = [];
    foreach ($rows as $row) {
        $id = (int)$row['soccerwiki_id'];
        $codes = json_decode($row['country_codes'] ?? '[]', true, 16, JSON_THROW_ON_ERROR);
        if (!$codes && $row['country_code']) $codes = [$row['country_code']];
        $items[] = [
            'kind'=>$row['soccerwiki_kind'],'id'=>$id,'name'=>$row['name'],'countries'=>$codes ?: [],
            'type'=>$row['type'],'scope'=>$row['scope'],'level'=>(int)$row['division_level'] ?: null,
            'teams'=>(int)$row['teams_count'] ?: null,'year'=>(int)$row['founded_year'] ?: null,
            'logo'=>$row['logo_url'],
            'clubs'=>$row['soccerwiki_kind']==='league' ? ($members[$id] ?? []) : [],
            'rosters'=>$row['soccerwiki_kind']==='league' ? ($rosters[$id] ?? []) : []
        ];
    }
    $pdo->commit();
    if (!$items) throw new RuntimeException('Empty catalog');
    respond(['ok'=>true,'items'=>$items]);
} catch (Throwable $e) {
    error_log('IMC Manager competition directory unavailable at line '.$e->getLine());
    respond(['ok'=>false],503);
}
