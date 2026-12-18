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
    $config = require dirname(__DIR__).'/__imc_private_gateway/config.php';
    $db = $config['db'];
    $pdo = new PDO(
        sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $db['host'], $db['port'], $db['core']),
        $db['user'], $db['pass'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
    );
    // Juventus first team only. Do not query or expose other clubs or private Codex fields.
    $stmt = $pdo->prepare(
        "SELECT d.player_id, TRIM(COALESCE(NULLIF(TRIM(d.full_name),''), CONCAT_WS(' ', p.forename, p.surname))) AS name,
                d.position, d.rating
         FROM `IMC Player Codex Global Data` d
         JOIN `IMC Player Codex Global` p ON p.id = d.player_id
         JOIN `IMC Club Codex Global` c ON c.id = d.soccerwiki_club_id
         WHERE c.id = ? AND c.name = ? AND d.player_id > 0
         ORDER BY d.player_id
         LIMIT 251"
    );
    $stmt->execute([110, 'Juventus']);
    $rows = $stmt->fetchAll();
    if (count($rows) > 250) throw new RuntimeException('Unexpected roster size');
    $players = [];
    foreach ($rows as $row) {
        $id = (int)$row['player_id'];
        if ($row['name'] === '') continue;
        if (isset($players[$id])) throw new RuntimeException('Duplicate player id');
        $rating = filter_var($row['rating'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 100]]);
        $players[$id] = ['id' => $id, 'name' => $row['name'], 'position' => trim((string)$row['position']), 'rating' => $rating === false ? null : $rating];
    }
    roster_response(['ok' => true, 'club_id' => 110, 'source' => 'IMC CORE · Club SoccerWiki', 'date' => (new DateTimeImmutable('now', new DateTimeZone('Europe/Rome')))->format('Y-m-d'), 'players' => array_values($players)]);
} catch (Throwable $e) {
    error_log('IMC Manager: Juventus roster source unavailable');
    roster_response(['ok' => false, 'error' => 'roster_unavailable'], 503);
}
