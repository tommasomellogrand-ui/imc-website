<?php
declare(strict_types=1);
ini_set('display_errors', '0');
require_once __DIR__ . '/../api/connection.php';
function h($value): string { return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
require_once __DIR__.'/../api/fonti.inc.php';
function publicUrl($s): bool {
    return is_string($s) && filter_var($s, FILTER_VALIDATE_URL) && in_array(parse_url($s, PHP_URL_SCHEME), ['http','https'], true);
}
$id = $_GET['id'] ?? '';
$brand = null;
$stores = [];
$fiere = [];
$societa = [];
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
            $stores = array_values(array_filter($q->fetchAll(), static function($store){
                return $store['tipo_fonte'] !== 'guida_settore' && fonteRetailer($store['slug'],$store['fonte_url']);
            }));
            $fairQuery=$db->prepare('SELECT f.nome,f.slug,e.id,e.dal,e.al,e.citta FROM milk_atlas_fiere_brand r JOIN milk_atlas_fiere_edizioni e ON e.id=r.edizione_id JOIN milk_atlas_fiere f ON f.slug=e.fiera WHERE r.brand_id=? ORDER BY e.dal DESC,f.nome');
            $fairQuery->execute([$brand['brand_id']]);
            $fiere=$fairQuery->fetchAll();
            $companyQuery = $db->prepare('SELECT s.ragione_sociale,r.vat,r.ruolo,r.fonte,r.seconda_fonte,r.verificato_il FROM milk_atlas_brand_societa r JOIN milk_atlas_societa_iva s ON s.vat=r.vat WHERE r.brand_id=? ORDER BY s.ragione_sociale,r.ruolo');
            $companyQuery->execute([$brand['brand_id']]);
            $societa = $companyQuery->fetchAll();
            $status = 200;
        }
    } catch (Throwable $e) { $brand = null; $status = 503; }
}
if (is_string($id) && preg_match('/^designer-[0-9a-f]{24}$/D', $id)) {
    $extra = json_decode(file_get_contents(__DIR__ . '/../negozi/designer.json'), true);
    foreach ($extra['gruppi'] as $set) {
        foreach ($set['names'] as $name) {
            if ('designer-' . substr(hash('sha256', $name),0,24) !== $id) continue;
            $brand = ['brand_id'=>'','nome'=>$name,'fonte'=>$set['section'],'fonti_url'=>json_encode([$set['url']]),
                'verificato_il'=>'2026-12-10','paese_iso'=>'','sito_web'=>'','instagram'=>''];
            $status = 200;
            break 2;
        }
    }
}
$pilotSlug = 'franz-kraler-cortina-d-ampezzo';
$pilotCatalog = json_decode(file_get_contents(__DIR__.'/../negozi/franz-kraler.json'), true) ?? [];
foreach ($pilotCatalog as $record) {
    if (!is_string($id) || !isset($record['links'][$id])) continue;
    $sample = reset($record['samples']);
    $url = $sample ? 'https://franzkraler.com/products/'.rawurlencode($sample) : $record['designer'];
    if (!$brand && strpos($id,'designer-') === 0) {
        $brand = ['brand_id'=>'','nome'=>$record['links'][$id],'fonte'=>'Catalogo Franz Kraler','fonti_url'=>json_encode([$url]),'verificato_il'=>'2026-12-11','paese_iso'=>'','sito_web'=>'','instagram'=>''];
        $status = 200;
    }
    if ($brand && !in_array($pilotSlug,array_column($stores,'slug'),true)) {
        $stores[] = ['citta'=>'Shop online','slug'=>$pilotSlug,'profilo_nome'=>'Franz Kraler','insegna'=>'Franz Kraler','tipo_fonte'=>$sample?'prodotto':'indice_negozio','fonte_url'=>$url];
    }
    break;
}
http_response_code($status);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');
$title = $brand ? $brand['nome'] : ($status===404 ? 'Brand non trovato' : 'Scheda temporaneamente non disponibile');
$base = '/milkatlas/';
$labels = ['prodotto'=>'Prodotto in catalogo','indice_negozio'=>'Elenco marchi del negozio','indice_senza_prodotti'=>'Elencato con zero prodotti online','guida_settore'=>'Segnalazione di una guida'];
?>
<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= h($title) ?> · Milk Atlas</title>
<?php if ($brand): ?><link rel="canonical" href="https://www.italianmastersclub.it/milkatlas/brand/<?= h($id) ?>/"><?php endif; ?>
<link rel="icon" href="<?= $base ?>logo.webp"><link rel="stylesheet" href="<?= $base ?>stile.css"><link rel="stylesheet" href="<?= $base ?>brand/scheda.css?v=1"></head><body>
<a class="skip" href="#contenuto">Vai al contenuto</a><header><div class="wrap mast"><a class="brand" href="<?= $base ?>">MILK<span> ATLAS</span></a><nav aria-label="Navigazione principale"><a href="<?= $base ?>">Atlante</a><a href="<?= $base ?>negozi/">Negozi</a><a href="<?= $base ?>brand/" aria-current="true">Brand</a><a href="<?= $base ?>fiere/">Fiere</a><a href="<?= $base ?>territori/">Territori</a></nav></div></header>
<main id="contenuto" class="wrap dossier">
<a class="back" href="<?= $base ?>brand/">← Tutti i brand</a>
<div class="opening">
  <section class="identity">
    <?php if ($brand): ?><p class="code"><?= h($brand['brand_id']) ?><?php if ($brand['paese_iso']): ?> · <?= h($brand['paese_iso']) ?><?php endif; ?></p><?php endif; ?>
    <h1><?= h($title) ?></h1>
    <?php if ($brand): foreach (['sito_web'=>'Sito ufficiale','instagram'=>'Instagram'] as $field=>$label): if (publicUrl($brand[$field])): ?>
      <a class="channel" href="<?= h($brand[$field]) ?>"><?= h($label) ?> ↗</a>
    <?php endif; endforeach; endif; ?>
  </section>
  <?php if ($brand && ($brand['brand_id'] || $stores)): ?><a href="#boutique" class="store-count"><span>Boutique collegate</span><strong><?= count($stores) ?></strong><span class="down" aria-hidden="true">↓</span></a><?php endif; ?>
</div>
<?php if ($brand): ?>
<?php if ($brand['brand_id'] || $stores): ?><section id="boutique" class="store-section"><h2>Boutique</h2>
<?php if (!$stores): ?><p class="empty-box">Nessuna boutique ancora collegata in Milk Atlas.</p>
<?php else: ?><ul class="store-grid">
<?php foreach ($stores as $r): ?>
  <li class="store-box">
    <p class="city"><?= h($r['citta']) ?></p>
    <h3><?php if ($r['slug']): ?><a href="<?= $base ?>negozi/<?= rawurlencode($r['slug']) ?>/"><?= h($r['profilo_nome'] ?: $r['insegna']) ?></a><?php else: ?><?= h($r['insegna']) ?><?php endif; ?></h3>
    <div class="evidence"><?php if (publicUrl($r['fonte_url'])): ?><a href="<?= h($r['fonte_url']) ?>"><?= h($labels[$r['tipo_fonte']] ?? 'Fonte') ?> ↗</a><?php else: ?><?= h($labels[$r['tipo_fonte']] ?? 'Fonte') ?><?php endif; ?></div>
  </li>
<?php endforeach; ?></ul><?php endif; ?></section><?php endif; ?>
<?php if ($brand['brand_id']): ?><details class="store-section" id="fiere"><summary><strong>Fiere (<?= count($fiere) ?>)</strong></summary><?php if (!$fiere): ?><p>Nessuna presenza fieristica censita.</p><?php else: ?><ul class="store-grid"><?php foreach ($fiere as $f): ?><li class="store-box"><a href="<?= $base ?>fiere/?fiera=<?= rawurlencode($f['slug']) ?>&amp;edizione=<?= rawurlencode($f['id']) ?>"><?= h($f['nome']) ?></a><p><?= h($f['citta']) ?> · <?= h(date('d/m/Y',strtotime($f['dal']))) ?> – <?= h(date('d/m/Y',strtotime($f['al']))) ?></p></li><?php endforeach; ?></ul><?php endif; ?></details><?php endif; ?><?php if ($societa): ?>
<section class="store-section" id="dati-societari"><h2>Dati societari</h2>
<ul class="store-grid"><?php foreach ($societa as $impresa): ?>
<li class="store-box">
  <p class="city"><?= h($impresa['ruolo']) ?></p>
  <h3><?= h($impresa['ragione_sociale']) ?></h3>
  <p>Partita IVA / VAT <strong><?= h($impresa['vat']) ?></strong></p>
  <p>Fonte verificata il <?= h(date('d/m/Y', strtotime($impresa['verificato_il']))) ?></p>
  <div class="source-links"><?php foreach (['fonte'=>'Fonte','seconda_fonte'=>'Seconda fonte'] as $campo=>$etichetta): ?>
  <?php if (publicUrl($impresa[$campo])): ?><a href="<?= h($impresa[$campo]) ?>"><?= h($etichetta) ?> ↗</a><?php endif; endforeach; ?></div>
</li><?php endforeach; ?></ul></section>
<?php endif; ?>
<section class="source-box"><div><h2>Fonti del marchio</h2><?php if ($brand['verificato_il']): ?><p>Verifica del <?= h(date('d/m/Y', strtotime($brand['verificato_il']))) ?></p><?php endif; ?></div>
<div><strong><?= h($brand['fonte']) ?></strong><div class="source-links">
<?php foreach ((array)json_decode($brand['fonti_url'] ?? '[]', true) as $label=>$url): if (publicUrl($url)): ?><a href="<?= h($url) ?>"><?= h(is_numeric($label) ? parse_url($url, PHP_URL_HOST) : str_replace('_',' ',(string)$label)) ?> ↗</a><?php endif; endforeach; ?>
</div></div></section><?php endif; ?></main><footer><div class="wrap foot"><b>MILK ATLAS</b><span>Osservatorio della distribuzione moda</span></div></footer></body></html>