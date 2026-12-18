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
    require_once dirname(__DIR__).'/master.php';
    $pdo = imcm_db();
    // Only link rosters that are published in the club directory.
    $names = array_flip(json_decode(file_get_contents(__DIR__.'/../rose/clubs.json'),true,512,JSON_THROW_ON_ERROR));
    $rosters = $members = [];
    $pdo->beginTransaction();
    $clubs = $pdo->query("SELECT c.soccerwiki_club_id, c.league_id, c.name,
        (p.club_id IS NOT NULL) AS has_roster,c.squad_synced_at synced
        FROM imcm_clubs c
        JOIN imcm_competitions l ON l.soccerwiki_kind='league' AND l.soccerwiki_id=c.league_id
        LEFT JOIN (SELECT DISTINCT club_id FROM imcm_players WHERE status='ACTIVE') p ON p.club_id=c.soccerwiki_club_id
        ORDER BY c.name,c.soccerwiki_club_id");
    foreach ($clubs as $club) {
        $id = (int)$club['soccerwiki_club_id'];
        $league = (int)$club['league_id'];
        $members[$league][] = ['id'=>$id,'name'=>$club['name'],'hasRoster'=>(bool)$club['has_roster'],
            'partial'=>!$club['synced'] && (bool)$club['has_roster']];
        if ($club['has_roster']) {
            $rosters[$league][] = ['id'=>$id,'name'=>$names[$id]??$club['name']];
        }
    }
    [$divisions,$entries]=imcm_season($pdo);
    $withPlayers=[];
    foreach ($pdo->query("SELECT c.club_id,c.squad_synced_at FROM imcm_club_directory c
        JOIN (SELECT DISTINCT club_id FROM imcm_players WHERE status='ACTIVE') p ON p.club_id=c.soccerwiki_club_id
        WHERE c.stagione_2026_2027 IS NOT NULL") as $c) {
        $withPlayers[(int)$c['club_id']]=(bool)$c['squad_synced_at'];
    }
    foreach ($entries as $id=>$entry) {
        $divisions[$entry['division']]['clubs'][]=['id'=>$id,'name'=>$entry['name'],
            'soccerwikiId'=>$entry['soccerwikiId'],'hasRoster'=>isset($withPlayers[$id]),
            'partial'=>isset($withPlayers[$id])&&!$withPlayers[$id]];
    }
    // The catalog includes competitions outside the career selection.
    $rows = $pdo->query("SELECT soccerwiki_kind,soccerwiki_id,name,country_codes,country_code,
        type,scope,division_level,teams_count,founded_year,logo_url FROM imcm_competitions ORDER BY competition_id");
    // League and cup IDs overlap. Super cups share the cup namespace.
    $localLogos = [];
    foreach (['league'=>'leagues', 'cup'=>'cups'] as $kind=>$folder) {
        $path = '/assets/logos/competitions/'.$folder.'/';
        $dir = dirname(__DIR__).$path;
        if (!is_dir($dir)) continue;
        foreach (new DirectoryIterator($dir) as $file) {
            $name = $file->getFilename();
            if (preg_match('/^([1-9][0-9]*)[.](?:png|jpg|svg|webp|ico)$/D', $name, $match)
                && $file->isFile() && $file->getSize() > 0) {
                $localLogos[$kind][(int)$match[1]] = '/imcmanager'.$path.$name;
            }
        }
    }
    $items = [];
    foreach ($rows as $row) {
        $id = (int)$row['soccerwiki_id'];
        $codes = json_decode($row['country_codes'] ?? '[]', true, 16, JSON_THROW_ON_ERROR);
        if (!$codes && $row['country_code']) $codes = [$row['country_code']];
        $items[] = [
            'kind'=>$row['soccerwiki_kind'],'id'=>$id,'name'=>$row['name'],'countries'=>$codes ?: [],
            'type'=>$row['type'],'scope'=>$row['scope'],'level'=>(int)$row['division_level'] ?: null,
            'teams'=>(int)$row['teams_count'] ?: null,'year'=>(int)$row['founded_year'] ?: null,
            'logo'=>$localLogos[$row['soccerwiki_kind']][$id] ?? $row['logo_url'],
            'clubs'=>$row['soccerwiki_kind']==='league' ? ($members[$id] ?? []) : [],
            'rosters'=>$row['soccerwiki_kind']==='league' ? ($rosters[$id] ?? []) : []
        ];
    }
    $pdo->commit();
    if (!$items) throw new RuntimeException('Empty catalog');
    respond(['ok'=>true,'items'=>$items,'season'=>'2026/2027','divisions'=>array_values($divisions)]);
} catch (Throwable $e) {
    error_log('IMC Manager competition directory unavailable at line '.$e->getLine());
    respond(['ok'=>false],503);
}
