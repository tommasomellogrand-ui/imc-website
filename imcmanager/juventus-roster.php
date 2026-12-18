<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function roster_response(array $payload, int $status = 200): never {
    http_response_code($status);
    header($status === 200 ? 'Cache-Control: public, max-age=120' : 'Cache-Control: no-store');
    echo json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    header('Allow: GET');
    roster_response(['ok' => false], 405);
}
if (!empty($_GET)) {
    roster_response(['ok' => false], 400);
}

try {
    require_once __DIR__.'/master.php';
    $pdo=imcm_db();
    $stmt=$pdo->prepare(
        "SELECT p.soccerwiki_player_id player_id, TRIM(COALESCE(p.forename,'') || ' ' || COALESCE(p.surname,'')) AS name,
                p.positions AS position,p.rating,c.squad_synced_at
         FROM imcm_players p JOIN imcm_clubs c ON c.soccerwiki_club_id=p.club_id
         WHERE p.status='ACTIVE' AND p.club_id=? AND c.squad_synced_at IS NOT NULL AND p.soccerwiki_player_id>0
         ORDER BY p.soccerwiki_player_id LIMIT 251"
    );
    $stmt->execute([110]);
    $rows = $stmt->fetchAll();
    if (!$rows || count($rows) > 250) throw new RuntimeException('Unexpected roster size');
    $players = [];
    foreach ($rows as $row) {
        $id = (int)$row['player_id'];
        if ($row['name'] === '') continue;
        if (isset($players[$id])) throw new RuntimeException('Duplicate player id');
        $rating = filter_var($row['rating'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 100]]);
        $players[$id] = ['id' => $id, 'name' => $row['name'], 'position' => trim((string)$row['position']), 'rating' => $rating === false ? null : $rating];
    }
    roster_response(['ok' => true, 'club_id' => 110, 'source' => 'IMC Manager · SQLite', 'date' => substr($rows[0]['squad_synced_at'],0,10), 'players' => array_values($players)]);
} catch (Throwable $e) {
    error_log('IMC Manager: Juventus roster source unavailable');
    roster_response(['ok' => false, 'error' => 'roster_unavailable'], 503);
}
