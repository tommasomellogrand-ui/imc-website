<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function reply(array $data, int $code = 200): void {
    http_response_code($code);
    header($code === 200 ? 'Cache-Control: public, max-age=60' : 'Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function param(string $key): string {
    $value = $_GET[$key] ?? '';
    if (!is_string($value) || strlen($value) > 160) {
        reply(['errore' => 'Parametro non valido.'], 400);
    }
    return trim($value);
}

require_once __DIR__ . '/connection.php';
require_once __DIR__.'/fonti.inc.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    reply(['errore' => 'Metodo non disponibile.'], 405);
}

try {
    $search = param('q');
    $city = param('citta');
    $country = param('paese');
    $page = param('pagina');
    if (($country !== '' && !preg_match('/^[A-Z]{2}$/D', $country))
        || ($page !== '' && !preg_match('/^[1-9][0-9]{0,5}$/D', $page))) {
        reply(['errore' => 'Filtro non valido.'], 400);
    }

    $db = connection();
    if (param('profili') === '1') {
        $items = [];
        $profiles = $db->query("SELECT p.slug, p.verificato_il, p.profilo_pubblico
            FROM milk_atlas_retailer_profili p JOIN milk_atlas_retailers r ON r.retailer_id = p.retailer_id
            WHERE TRIM(r.insegna) <> '' ORDER BY r.insegna, r.citta, r.retailer_id");
        foreach ($profiles as $row) {
            $item = json_decode($row['profilo_pubblico'], true, 512, JSON_THROW_ON_ERROR);
            $item = datiRetailer($row['slug'],$item);
            $items[] = ['slug' => $row['slug'], 'data' => $row['verificato_il']] +
                array_intersect_key($item, array_flip(['nome','citta','stato','categorie','canali','fatti','fonti']));
        }
        reply(['profili' => $items]);
    }
    $source = " FROM milk_atlas_retailers WHERE insegna IS NOT NULL AND TRIM(insegna) <> ''";
    $args = [];
    $farfetch = 'EXISTS (SELECT 1 FROM milk_atlas_retailer_farfetch f WHERE f.retailer_id = milk_atlas_retailers.retailer_id)';
    if (param('farfetch') === '1') {
        $source .= ' AND ' . $farfetch;
    }
    if ($country !== '') {
        $source .= ' AND paese_iso = ?';
        $args[] = $country;
    }
    if ($city !== '') {
        $source .= ' AND citta = ?';
        $args[] = $city;
    }
    if ($search !== '') {
        $pattern = '%' . strtr($search, ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
        $source .= " AND (insegna LIKE ? ESCAPE '!' OR citta LIKE ? ESCAPE '!' OR provincia LIKE ? ESCAPE '!' OR regione LIKE ? ESCAPE '!')";
        array_push($args, $pattern, $pattern, $pattern, $pattern);
    }
    $count = $db->prepare('SELECT COUNT(*)' . $source);
    $count->execute($args);
    $total = (int)$count->fetchColumn();
    if (param('riepilogo') === '1') {
        $brands = (int)$db->query('SELECT COUNT(*) FROM milk_atlas_brand')->fetchColumn();
        reply(['totale' => $total, 'brand_totale' => $brands]);
    }
    $size = 30;
    $last = max(1, (int)ceil($total / $size));
    $page = min(max(1, (int)$page), $last);
    $offset = ($page - 1) * $size;
    $publicFields = 'LOWER(HEX(CAST(retailer_id AS CHAR))) AS chiave, insegna, citta, provincia, regione, paese_iso';
    $rows = $db->prepare('SELECT ' . $publicFields . ', ' . $farfetch . ' AS farfetch, (SELECT p.slug FROM milk_atlas_retailer_profili p WHERE p.retailer_id = milk_atlas_retailers.retailer_id) AS scheda' . $source . ' ORDER BY insegna, citta, retailer_id LIMIT ' . $size . ' OFFSET ' . $offset);
    $rows->execute($args);
    $records = [];
    $links = [];
    $flags = [];
    $baseLinks = [];
    foreach ($rows as $record) {
        $links[] = $record['scheda'];
        $baseLinks[] = 'archivio-' . $record['chiave'];
        unset($record['chiave']);
        $flags[] = (bool)$record['farfetch'];
        unset($record['scheda'], $record['farfetch']);
        $records[] = $record;
    }
    $data = ['totale' => $total, 'pagina' => $page, 'pagine' => $last, 'retailers' => $records, 'schede' => $links, 'schede_base' => $baseLinks, 'farfetch' => $flags];
    if (param('opzioni') === '1') {
        $data['paesi'] = $db->query("SELECT DISTINCT paese_iso FROM milk_atlas_retailers WHERE TRIM(insegna) <> '' AND paese_iso IS NOT NULL AND paese_iso <> '' ORDER BY paese_iso")->fetchAll(PDO::FETCH_COLUMN);
    }
    reply($data);
} catch (Throwable $e) {
    reply(['errore' => 'Archivio temporaneamente non disponibile.'], 503);
}
