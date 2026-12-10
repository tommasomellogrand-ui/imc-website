<?php
declare(strict_types=1);
ini_set('display_errors', '0');
require_once __DIR__ . '/../api/connection.php';
function h($value): string { return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function publicUrl($s): bool {
    return is_string($s) && filter_var($s, FILTER_VALIDATE_URL) && in_array(parse_url($s, PHP_URL_SCHEME), ['http','https'], true);
}
$id = $_GET['id'] ?? '';
$brand = null;
$stores = [];
$status = 404;
if (is_string($id) && preg_match('/^brd-[0-9]{6}$/D', $id)) {
    try {
        $db = connection();
        $q = $db->prepare('SELECT brand_id,nome,paese_iso,sito_web,instagram,fonte,fonti_url,verificato_il FROM milk_atlas_brand WHERE brand_id=?');
        $q->execute([strtoupper($id)]);
        $brand = $q->fetch();
        if ($brand) {
            $q = $db->prepare("SELECT r.insegna,r.citta,p.slug, p.profilo_pubblico->>'$.nome' AS profilo_nome, rb.tipo_fonte,rb.fonte_url FROM milk_atlas_retailer_brand rb JOIN milk_atlas_retailers r ON r.retailer_id=rb.retailer_id LEFT JOIN milk_atlas_retailer_profili p ON p.retailer_id=r.retailer_id WHERE rb.brand_id=? ORDER BY COALESCE(profilo_nome,r.insegna),r.citta");
            $q->execute([$brand['brand_id']]);
            $stores = $q->fetchAll();
            $status = 200;
        }
    } catch (Throwable $e) { $brand = null; $status = 503; }
}
http_response_code($status);
header('Content-Type: text/html; charset=utf-8');
$title = $brand ? $brand['nome'] : ($status===404 ? 'Brand non trovato' : 'Scheda temporaneamente non disponibile');
$base = '/milkatlas/';
$labels = ['prodotto'=>'Prodotto in catalogo','indice_negozio'=>'Elenco marchi del negozio','indice_senza_prodotti'=>'Elencato con zero prodotti online','guida_settore'=>'Segnalazione di una guida'];
?>
<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= h($title) ?> · Milk Atlas</title>
<?php if ($brand): ?><link rel="canonical" href="https://www.italianmastersclub.it/milkatlas/brand/<?= h($id) ?>/"><?php endif; ?>
<link rel="icon" href="<?= $base ?>logo.webp"><link rel="stylesheet" href="<?= $base ?>stile.css"></head><body>
<a class="skip" href="#contenuto">Vai al contenuto</a><header><div class="wrap mast"><a class="brand" href="<?= $base ?>">MILK<span> ATLAS</span></a><nav aria-label="Navigazione principale"><a href="<?= $base ?>">Atlante</a><a href="<?= $base ?>negozi/">Negozi</a><a href="<?= $base ?>brand/" aria-current="true">Brand</a><a href="<?= $base ?>marchi/">Marchi</a><a href="<?= $base ?>territori/">Territori</a></nav></div></header>
<main id="contenuto"><div class="wrap intro"><a href="<?= $base ?>brand/">Tutti i brand</a><h1><?= h($title) ?></h1>
<?php if ($brand): ?><p><?= h($brand['brand_id']) ?><?php if ($brand['paese_iso']): ?> · <?= h($brand['paese_iso']) ?><?php endif; ?></p>
<?php foreach (['sito_web'=>'Sito ufficiale','instagram'=>'Instagram'] as $field=>$label): if (publicUrl($brand[$field])): ?><a href="<?= h($brand[$field]) ?>"><?= h($label) ?></a> <?php endif; endforeach; ?></div>
<section class="wrap section compact"><h2>Boutique collegate (<?= count($stores) ?>)</h2>
<?php if (!$stores): ?><p>Nessuna boutique ancora collegata in Milk Atlas.</p><?php else: ?><ul>
<?php foreach ($stores as $r): ?><li><strong><?php if ($r['slug']): ?><a href="<?= $base ?>negozi/<?= rawurlencode($r['slug']) ?>/"><?= h($r['profilo_nome'] ?: $r['insegna']) ?></a><?php else: ?><?= h($r['insegna']) ?><?php endif; ?></strong> · <?= h($r['citta']) ?> · <?php if (publicUrl($r['fonte_url'])): ?><a href="<?= h($r['fonte_url']) ?>"><?= h($labels[$r['tipo_fonte']] ?? 'Fonte') ?></a><?php else: ?><?= h($labels[$r['tipo_fonte']] ?? 'Fonte') ?><?php endif; ?></li>
<?php endforeach; ?></ul><?php endif; ?></section>
<section class="wrap section compact"><h2>Fonti del marchio</h2><p><?= h($brand['fonte']) ?><?php if ($brand['verificato_il']): ?> · Verifica del <?= h(date('d/m/Y', strtotime($brand['verificato_il']))) ?><?php endif; ?></p><div class="sources">
<?php foreach ((array)json_decode($brand['fonti_url'] ?? '[]', true) as $label=>$url): if (publicUrl($url)): ?><a href="<?= h($url) ?>"><?= h(is_numeric($label) ? parse_url($url, PHP_URL_HOST) : str_replace('_',' ',(string)$label)) ?></a><?php endif; endforeach; ?>
</div></section><?php else: ?></div><?php endif; ?></main><footer><div class="wrap foot"><b>MILK ATLAS</b><span>Osservatorio della distribuzione moda</span></div></footer></body></html>