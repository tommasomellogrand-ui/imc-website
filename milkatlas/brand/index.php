<?php
declare(strict_types=1);

ini_set('display_errors', '0');
require_once __DIR__ . '/../api/connection.php';

function escape(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function pageLink(int $page, string $search, bool $analizzati): string {
    $params = $search !== '' ? ['q' => $search] : [];
    if ($analizzati) $params['vista'] = 'analizzati';
    if ($page > 1) {
        $params['pagina'] = $page;
    }
    return './' . ($params ? '?' . http_build_query($params) : '');
}

$profiles = json_decode((string)file_get_contents(__DIR__.'/analizzati.json'), true) ?: [];
$analizzati = ($_GET['vista'] ?? '') === 'analizzati';
$search = $_GET['q'] ?? '';
$page = $_GET['pagina'] ?? '1';
$invalid = !is_string($search) || strlen($search) > 400
    || !is_string($page) || !preg_match('/^[1-9][0-9]{0,5}$/D', $page);
$search = $invalid ? '' : trim($search);
$records = [];
$error = '';
$total = 0;
if ($invalid) {
    http_response_code(400);
    $error = 'Ricerca non valida.';
} else {
    try {
        $db = connection();
        $from = ' FROM milk_atlas_brand';
        $args = [];
        $where = [];
        if ($analizzati) {
            $args = array_keys($profiles);
            $where[] = $args ? 'brand_id IN ('.implode(',',array_fill(0,count($args),'?')).')' : '1=0';
        }
        if ($search !== '') {
            $where[] = "(nome COLLATE utf8mb4_unicode_ci LIKE ? ESCAPE '!' OR brand_id = ?)";
            $args = array_merge($args, ['%' . strtr($search, ['!' => '!!', '%' => '!%', '_' => '!_']) . '%', strtoupper($search)]);
        }
        if ($where) $from .= ' WHERE '.implode(' AND ', $where);
        $count = $db->prepare('SELECT COUNT(*)' . $from);
        $count->execute($args);
        $total = (int)$count->fetchColumn();
        $size = 30;
        $pages = max(1, (int)ceil($total / $size));
        $page = min((int)$page, $pages);
        $offset = ($page - 1) * $size;
        $list = $db->prepare('SELECT brand_id, nome, fonte, fonti_url' . $from
            . ' ORDER BY nome COLLATE utf8mb4_unicode_ci, brand_id LIMIT ' . $size . ' OFFSET ' . $offset);
        $list->execute($args);
        $records = $list->fetchAll();
    } catch (Throwable $e) {
        http_response_code(503);
        $error = 'Archivio temporaneamente non disponibile. Riprova tra poco.';
    }
}
header('Cache-Control: no-cache, must-revalidate');
header('Content-Type: text/html; charset=utf-8');
?>
<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#18362c">
  <meta name="description" content="Consulta l’anagrafica dei brand censiti da Milk Atlas e le fonti pubbliche di ogni brand.">
  <title>Brand · Milk Atlas</title>
  <link rel="icon" href="../logo.webp">
  <link rel="stylesheet" href="../stile.css?v=86e2bc9239">
<script defer src="../iniziali.js?v=1"></script></head>
<body>
<a href="#contenuto" class="skip">Vai al contenuto</a>
<header><div class="wrap mast">
  <a class="brand" aria-label="Milk Atlas, home" href="../">MILK<span> ATLAS</span></a>
  <nav aria-label="Navigazione principale"><a href="../">Atlante</a><a href="../negozi/">Boutique</a><a href="./" aria-current="page">Brand</a><a href="../fiere/">Fiere</a><a href="../territori/">Territori</a></nav>
</div></header>
<main id="contenuto">
  <div class="wrap intro"><h1>Brand</h1><p>L’anagrafica dei brand censiti da Milk Atlas, con le fonti di ogni scheda.</p></div>
  <nav class="wrap viste" aria-label="Sezioni brand">
    <a href="./" <?= !$analizzati ? 'aria-current="page"' : '' ?>>Archivio Brand</a>
    <a href="./?vista=analizzati" <?= $analizzati ? 'aria-current="page"' : '' ?>>Brand Analizzati</a>
  </nav>
  <section class="wrap section compact" aria-label="<?= $analizzati ? 'Brand Analizzati' : 'Archivio brand' ?>">
    <form class="filters" action="./" method="get" role="search">
      <?php if ($analizzati): ?><input type="hidden" name="vista" value="analizzati"><?php endif; ?>
      <label>Cerca un brand<input type="search" name="q" value="<?= escape($search) ?>" maxlength="100" placeholder="Nome del brand o codice BRD"></label>
      <button class="btn" type="submit">Cerca</button>
      <?php if ($search !== '' || $invalid): ?><a href="<?= $analizzati ? './?vista=analizzati' : './' ?>" class="reset">Azzera ricerca</a><?php endif; ?>
    </form>
    <?php if ($error !== ''): ?><p role="alert"><?= escape($error) ?></p>
    <?php elseif (!$total): ?><p role="status">Nessun brand trovato.</p>
    <?php else: ?>
      <p class="count" role="status"><strong><?= $total ?> brand</strong> <?= $search !== '' ? 'nella ricerca' : ($analizzati ? 'con analisi pubblicata' : 'in archivio') ?> · <?= $offset + 1 ?>–<?= $offset + count($records) ?> di <?= $total ?></p>
      <div class="brand-grid">
      <?php foreach ($records as $brand): $profile = $profiles[$brand['brand_id']] ?? null; ?>
        <article class="brand-entry">
          <h2><a href="./<?= escape(strtolower($brand['brand_id'])) ?>/"><?= escape($brand['nome']) ?></a></h2>
          <p class="meta"><?= escape($brand['brand_id']) ?></p>
          <?php if ($profile): ?>
          <p class="meta">Brand analizzato · <?= escape($profile['data']) ?></p>
          <p><?= escape($profile['sottotitolo']) ?></p>
          <a class="pill" href="./<?= escape(strtolower($brand['brand_id'])) ?>/">Apri analisi ›</a>
          <?php else: ?>
          <details><summary>Fonti</summary>
            <p><?= escape($brand['fonte']) ?></p>
            <div class="sources">
            <?php foreach ((array)json_decode($brand['fonti_url'], true) as $label => $url):
                if (!is_string($url) || !filter_var($url, FILTER_VALIDATE_URL) || !in_array(parse_url($url, PHP_URL_SCHEME), ['http','https'], true)) continue; ?>
              <a href="<?= escape($url) ?>"><?= escape(is_numeric($label) ? (string)parse_url($url, PHP_URL_HOST) : (string)$label) ?></a>
            <?php endforeach; ?>
            </div>
          </details>
          <?php endif; ?>
        </article>
      <?php endforeach; ?>
      </div>
      <?php if ($pages > 1): ?>
        <nav class="brand-pages" aria-label="Pagine dei brand">
          <?php if ($page > 1): ?><a rel="prev" href="<?= escape(pageLink($page - 1, $search, $analizzati)) ?>">Precedente</a><?php endif; ?>
          <span>Pagina <?= $page ?> di <?= $pages ?></span>
          <?php if ($page < $pages): ?><a rel="next" href="<?= escape(pageLink($page + 1, $search, $analizzati)) ?>">Successiva</a><?php endif; ?>
        </nav>
      <?php endif; ?>
    <?php endif; ?>
  </section>
</main>
<footer><div class="wrap foot"><b>MILK ATLAS</b><span>Osservatorio della distribuzione moda</span></div></footer>
</body></html>
