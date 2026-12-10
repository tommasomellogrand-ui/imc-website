<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function h(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

$directory = rtrim(dirname($_SERVER['SCRIPT_NAME']), '/') . '/';
$root = rtrim(dirname($directory), '/') . '/';
$slug = $_GET['slug'] ?? '';
$type = $_GET['tipo'] ?? '';
$profile = null;
$status = 404;
$group = '';
$brandLinks = [];
$canonical = '';

try {
    if (is_string($slug) && strlen($slug) <= 180 && preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $slug)) {
        if ($type === 'sede') {
            $catalog = json_decode(file_get_contents(__DIR__ . '/../sedi.json'), true, 512, JSON_THROW_ON_ERROR);
            foreach ($catalog['sedi'] as $store) {
                if ($store['slug'] !== $slug) continue;
                $network = $catalog['reti'][$store['rete']];
                $group = $network['gruppo'];
                $channels = $catalog['canaliGruppo'][$group];
                $address = $store['indirizzo'] . ', ' . $store['citta'];
                $sources = [['Sedi ufficiali', $network['fonte']], ['Sito del retailer', $channels['sito']]];
                if (isset($channels['instagram'])) $sources[] = ['Instagram del gruppo', $channels['instagram']];
                if (isset($channels['shop'])) $sources[] = ['E-commerce del gruppo', $channels['shop']];
                $sources[] = ['Apri la mappa', 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode($address . ', Italia')];
                $profile = [
                    'nome' => $network['nome'], 'citta' => $store['citta'], 'stato' => $store['indirizzo'],
                    'categorie' => $network['categorie'], 'canali' => [],
                    'fatti' => [['Indirizzo', $address . ' · ' . $store['regione'] . ', Italia'], ['Gruppo', $group]],
                    'fonti' => $sources
                ];
                break;
            }
        } elseif ($type === 'profilo') {
            require_once __DIR__ . '/../api/connection.php';
            $query = connection()->prepare("SELECT p.retailer_id, p.profilo_pubblico, p.verificato_il
                FROM milk_atlas_retailer_profili p JOIN milk_atlas_retailers r ON r.retailer_id = p.retailer_id
                WHERE p.slug = ? AND TRIM(r.insegna) <> ''");
            $query->execute([$slug]);
            if ($row = $query->fetch()) {
                $profile = json_decode($row['profilo_pubblico'], true, 512, JSON_THROW_ON_ERROR);
                $profile['data'] = $row['verificato_il'];
                $brands = connection()->prepare("SELECT b.brand_id, b.nome, rb.tipo_fonte, rb.fonte_url
                    FROM milk_atlas_retailer_brand rb JOIN milk_atlas_brand b ON b.brand_id=rb.brand_id
                    WHERE rb.retailer_id=? ORDER BY b.nome, b.brand_id");
                $brands->execute([$row['retailer_id']]);
                foreach ($brands as $item) {
                    $key = $item['tipo_fonte'];
                    $sections = ['prodotto'=>'Marchi con prodotti documentati','indice_negozio'=>'Elenco designer del retailer',
                        'indice_senza_prodotti'=>'Marchi elencati con zero prodotti online','guida_settore'=>'Marchi segnalati da guide di settore'];
                    $section = $sections[$key] ?? 'Altre segnalazioni da verificare';
                    $brandLinks[$section][] = $item;
                }
            }
        }
        if ($profile !== null) {
            $status = 200;
            $canonical = $directory . ($type === 'sede' ? 'sedi/' : '') . $slug . '/';
        }
    }
} catch (Throwable $e) {
    $profile = null;
    $status = 503;
}
http_response_code($status);
header('Cache-Control: no-cache, no-store, must-revalidate');
$name = $profile['nome'] ?? ($status === 404 ? 'Scheda non trovata' : 'Scheda temporaneamente non disponibile');
$title = $name;
if ($profile) {
    $title .= ' · ' . $profile['citta'];
    if ($type === 'sede') $title .= ' · ' . $profile['stato'];
}
?>
<!doctype html>
<html lang="it"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= h($title) ?> · Milk Atlas</title>
<?php if ($profile): ?><link rel="canonical" href="<?= h($canonical) ?>"><?php endif; ?>
<link rel="icon" href="<?= h($root) ?>logo.webp"><link rel="stylesheet" href="<?= h($root) ?>stile.css?v=boutique-1">
<link rel="stylesheet" href="<?= h($root) ?>brand/scheda.css?v=1">
<link rel="stylesheet" href="<?= h($directory) ?>scheda.css?v=1">
</head><body>
<a class="skip" href="#contenuto">Vai al contenuto</a>
<header><div class="wrap mast"><a class="brand" aria-label="Milk Atlas, home" href="<?= h($root) ?>">MILK<span> ATLAS</span></a>
<nav aria-label="Navigazione principale"><?php foreach (['' => 'Atlante','negozi/' => 'Negozi','brand/' => 'Brand','territori/' => 'Territori'] as $path => $label): ?>
<a href="<?= h($root . $path) ?>"<?= $path === 'negozi/' ? ' aria-current="location"' : '' ?>><?= h($label) ?></a>
<?php endforeach; ?></nav></div></header>
<main id="contenuto" class="wrap dossier retailer">
<a class="back" href="<?= h($directory) ?>?vista=schede">← Boutique approfondite</a>
<div class="opening"><section class="identity">
<?php if ($profile): ?><p class="code"><?= $type === 'sede' ? 'Sede' : 'Boutique' ?></p><?php endif; ?>
<h1><?= h($name) ?></h1></section>
<?php if ($profile): ?><div class="location-box"><strong><?= h($profile['citta']) ?></strong><p><?= h($profile['stato']) ?></p></div><?php endif; ?></div>
<?php if ($profile): ?><div class="fact-grid">
<?php
$mapping = json_decode(file_get_contents(__DIR__ . '/mappatura.json'), true);
$entry = $mapping[$slug] ?? [];
$mode = $entry['mode'] ?? 'Assortimento da verificare';
if (isset($brandLinks['Elenco designer del retailer']) || isset($brandLinks['Marchi con prodotti documentati'])) {
    $mode = 'Assortimento documentato dal retailer';
} elseif (isset($brandLinks['Marchi segnalati da guide di settore'])) {
    $mode = 'Marchi segnalati da fonti di settore';
}
?>
<section class="fact-box full"><h2>Mappatura dell’assortimento</h2><p><strong><?= h($mode) ?></strong></p>
<?php if (!empty($entry['note'])): ?><p><?= h($entry['note']) ?></p><?php endif; ?>
<?php if (!empty($entry['url'])): ?><p><a href="<?= h($entry['url']) ?>"><?= h($entry['label']) ?> ↗</a></p><?php endif; ?>
<?php foreach (($entry['mentions'] ?? []) as $match): ?><p>Marchi già censiti il cui nome compare nella fonte consultata il 10/12/2026: <?= (int)$match['count'] ?> · <a href="<?= h($match['url']) ?>"><?= h($match['scope']) ?></a></p><?php endforeach; ?>
<?php if ($type === 'sede' && !empty($channels['marchi'])): ?><details><summary>Designer del gruppo (<?= count($channels['marchi']) ?>)</summary><p><?= h(implode(' · ', $channels['marchi'])) ?></p></details><?php endif; ?>
<?php if (!empty($entry['review'])): ?><p class="meta">Fonti consultabili al 10/12/2026 · <?= (int)$entry['review'] ?></p><?php endif; ?>
</section>
<?php foreach (['categorie'=>'Categorie','canali'=>'Canali'] as $key=>$label): if (empty($profile[$key])) continue; ?>
<section class="fact-box"><h2><?= h($label) ?></h2><ul class="tags"><?php foreach ($profile[$key] as $v): ?><li><?= h($v) ?></li><?php endforeach; ?></ul></section>
<?php endforeach; ?>
<?php foreach ($profile['fatti'] as [$label,$value]):
    $section = preg_replace('/ \([0-9]+\)$/', '', $label);
    if (isset($brandLinks[$section]) || ($section === 'Marchi nel catalogo del negozio' &&
        (isset($brandLinks['Marchi con prodotti documentati']) || isset($brandLinks['Elenco designer del retailer'])))) continue; ?>
<section class="fact-box"><h2><?= h($label) ?></h2><p><?= h($value) ?></p></section>
<?php endforeach; ?>
<?php foreach ($brandLinks as $section=>$items): ?>
<section class="fact-box full"><h2><?= h($section) ?> (<?= count($items) ?>)</h2><ul class="tags brand-tags">
<?php foreach ($items as $item): ?><li><a href="<?= h($root) ?>brand/<?= rawurlencode(strtolower($item['brand_id'])) ?>/"><?= h($item['nome']) ?></a><?php if (parse_url($item['fonte_url'] ?? '', PHP_URL_SCHEME) === 'https'): ?> <a href="<?= h($item['fonte_url']) ?>" aria-label="<?= h('Fonte per ' . $item['nome']) ?>">↗</a><?php endif; ?></li><?php endforeach; ?>
</ul></section><?php endforeach; ?>
</div>
<?php if ($group): ?><p class="group-link"><a href="<?= h($root . 'marchi/?gruppo=' . rawurlencode($group)) ?>">Consulta i marchi di <?= h($group) ?></a></p><?php endif; ?>
<?php if ($profile['fonti']): ?><section class="source-box"><div><h2>Fonti e link</h2>
<?php if (!empty($profile['data'])): ?><p>Ricerca del <time datetime="<?= h($profile['data']) ?>"><?= h(implode('/',array_reverse(explode('-',$profile['data'])))) ?></time></p><?php endif; ?></div><div class="source-links">
<?php foreach ($profile['fonti'] as [$label,$url]): if (parse_url($url, PHP_URL_SCHEME) !== 'https') continue; ?>
<a href="<?= h($url) ?>" target="_blank" rel="noopener"><?= h($label) ?> ↗</a>
<?php endforeach; ?></div></section><?php endif; ?>
<?php endif; ?></main>
<footer><div class="wrap foot"><b>MILK ATLAS</b><span>Osservatorio della distribuzione moda</span></div></footer>
</body></html>
