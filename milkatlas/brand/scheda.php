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
            $q = $db->prepare("SELECT r.retailer_id,r.insegna,r.citta,r.paese_iso,p.slug, p.profilo_pubblico->>'$.nome' AS profilo_nome, rb.tipo_fonte,rb.fonte_url FROM milk_atlas_retailer_brand rb JOIN milk_atlas_retailers r ON r.retailer_id=rb.retailer_id LEFT JOIN milk_atlas_retailer_profili p ON p.retailer_id=r.retailer_id WHERE rb.brand_id=? ORDER BY COALESCE(profilo_nome,r.insegna),r.citta");
            $q->execute([$brand['brand_id']]);
            $stores = array_values(array_filter($q->fetchAll(), static function($store) use ($id){
                if ((voceBoutique($store['slug'])['rete'] ?? '')==='Histores' && !isset(catalogoHistores($store['slug'])[$id])) return false;
                if ($store['slug']==='suit-lecce') {
                    static $suit;
                    if ($suit===null) $suit=json_decode(file_get_contents(__DIR__.'/../negozi/suit-mapping.json'),true);
                    if (!isset($suit[$id])) return false;
                }
                return associazioneAttiva($store['slug'],$id) && $store['tipo_fonte'] !== 'guida_settore' && fonteRetailer($store['slug'],$store['fonte_url']);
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
$pilotRecord = null;
$pilotCatalog = catalogoFranz();
foreach (boutiqueConBrand($pilotSlug) ? $pilotCatalog : [] as $record) {
    if (!is_string($id) || !isset($record['links'][$id])) continue;
    $pilotRecord = $record;
    $pilotAnchor = 'catalogo-'.array_key_first($record['links']).(count($record['links'])>1?'-collab':'');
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
if ($brand) {
    parse_str((string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_QUERY), $filters);
    $departments = ['Donna','Uomo','Bambino'];
    $categories = ['Abbigliamento','Borse','Scarpe'];
    $department = in_array($filters['reparto'] ?? '',$departments,true) ? $filters['reparto'] : '';
    $category = in_array($filters['categoria'] ?? '',$categories,true) ? $filters['categoria'] : '';
    $assortment = ($filters['vista'] ?? '') === 'assortimento' || (!isset($filters['vista']) && ($department || $category));
    if (!$assortment) { $department = ''; $category = ''; }
    $catalogs = array_filter([$pilotSlug=>$pilotRecord]);
    if ($id === 'brd-002456' && boutiqueConBrand('suit-lecce')) $catalogs['suit-lecce'] = json_decode(file_get_contents(__DIR__.'/gucci-suit.json'),true);
    $countries = $cities = $shops = [];
    foreach ($stores as $r) {
        $key = $r['slug'] ?: $r['retailer_id'];
        $isPilot = $r['slug'] === $pilotSlug;
        $country = $isPilot ? 'IT' : strtoupper(trim((string)$r['paese_iso']));
        if ($country !== '') $countries[$country] = $country;
        $places = $isPilot ? ["Cortina d’Ampezzo",'Dobbiaco','Bolzano'] : array_filter([trim((string)$r['citta'])]);
        if (!isset($shops[$key])) $shops[$key] = ['store'=>$r,'places'=>[],'country'=>$country,'measured'=>isset($catalogs[$r['slug']])];
        foreach ($places as $place) {
            $shops[$key]['places'][$place] = $place;
            $cities[$place] = $place;
        }
    }
    ksort($countries); natcasesort($cities);
    $countryFilter = is_string($filters['paese'] ?? null) && isset($countries[$filters['paese']]) ? $filters['paese'] : '';
    $cityFilter = is_string($filters['citta'] ?? null) && isset($cities[$filters['citta']]) ? $filters['citta'] : '';
    $visibleShops = [];
    foreach ($shops as $shop) {
        if ($countryFilter !== '' && $countryFilter !== $shop['country']) continue;
        if ($cityFilter !== '' && !isset($shop['places'][$cityFilter])) continue;
        if ($assortment && !$shop['measured']) continue;
        $shop['count'] = $shop['measured'] ? (int)($catalogs[$shop['store']['slug']]['counts'][$department.'|'.$category] ?? 0) : null;
        $visibleShops[] = $shop;
    }
    usort($visibleShops,static function($a,$b) use ($assortment){
        if (!$assortment) return strcmp($a['country'],$b['country']) ?: strcasecmp(implode(',',$a['places']),implode(',',$b['places'])) ?: strcasecmp($a['store']['insegna'],$b['store']['insegna']);
        return (($b['count'] ?? -1) <=> ($a['count'] ?? -1)) ?: strcasecmp($a['store']['insegna'],$b['store']['insegna']);
    });
}
http_response_code($status);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');
$title = $brand ? $brand['nome'] : ($status===404 ? 'Brand non trovato' : 'Scheda temporaneamente non disponibile');
$base = '/milkatlas/';
$analysis = $brand && $brand['brand_id'] ? (json_decode((string)file_get_contents(__DIR__.'/analizzati.json'), true)[$brand['brand_id']] ?? null) : null;
$title = $analysis['titolo'] ?? $title;
$labels = ['prodotto'=>'Prodotto in catalogo','indice_negozio'=>'Elenco brand della boutique','indice_senza_prodotti'=>'Elencato con zero prodotti online','guida_settore'=>'Segnalazione di una guida'];
?>
<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= h($title) ?> · Milk Atlas</title>
<?php if ($brand): ?><link rel="canonical" href="https://www.italianmastersclub.it/milkatlas/brand/<?= h($id) ?>/"><?php endif; ?>
<link rel="icon" href="<?= $base ?>logo.webp"><link rel="stylesheet" href="<?= $base ?>stile.css"><link rel="stylesheet" href="<?= $base ?>brand/scheda.css?v=1"><?php if ($brand): ?><link rel="stylesheet" href="<?= $base ?>negozi/franz-kraler.css?v=2"><link rel="stylesheet" href="<?= $base ?>brand/gucci.css?v=2"><?php endif; ?><?php if ($analysis): ?><link rel="stylesheet" href="<?= $base ?>brand/analisi.css?v=2"><?php else: ?><script defer src="<?= $base ?>iniziali.js?v=1"></script><?php endif; ?></head><body<?= $brand ? ' class="fk-profile gucci-profile"' : '' ?>>
<a class="skip" href="#contenuto">Vai al contenuto</a><header><div class="wrap mast"><a class="brand" href="<?= $base ?>">MILK<span> ATLAS</span></a><nav aria-label="Navigazione principale"><a href="<?= $base ?>">Atlante</a><a href="<?= $base ?>negozi/">Boutique</a><a href="<?= $base ?>brand/" aria-current="true">Brand</a><a href="<?= $base ?>fiere/">Fiere</a><a href="<?= $base ?>territori/">Territori</a></nav></div></header>
<main id="contenuto" class="wrap dossier">
<?php if ($analysis):
    $states = json_decode((string)file_get_contents(__DIR__.'/../negozi/stati-boutique.json'), true);
    $certified = array_fill_keys(array_column($states['certificate'] ?? [], 'slug'), true);
    $reviewed = array_diff_key(array_fill_keys(array_column($states['analizzate'] ?? [], 'slug'), true), $certified);
    $numReviewed = count(array_intersect_key($shops, $reviewed));
    $numCertified = count(array_intersect_key($shops, $certified));
    $totalItems = array_sum(array_column($analysis['reparti'], 'voci'));
    $euro = static function($amount) { return number_format($amount, 2, ',', '.').' €'; };
    $priceTable = static function(array $prices) use ($euro) { ?>
      <table class="ma-table"><thead><tr><th scope="col">Categoria</th><th scope="col">Donna</th><th scope="col">Uomo</th></tr></thead>
      <tbody><?php foreach ($prices as $row): ?>
        <tr<?= !empty($row['principale']) ? ' class="ma-family"' : '' ?>><th scope="row"><?= h($row['nome']) ?></th>
        <?php foreach (['donna','uomo'] as $side): $cell = $row[$side]; ?>
          <td><?php if ($cell): ?><a href="<?= h($cell['url']) ?>"><?= h($euro($cell['media'])) ?></a>
            <small><?= (int)$cell['lette'] ?> / <?= h($cell['totale'] ?? 'n.d.') ?></small><?php else: ?>—<?php endif; ?></td>
        <?php endforeach; ?></tr>
      <?php endforeach; ?></tbody></table>
    <?php }; ?>
<div class="ma-analysis">
  <div class="ma-top"><a href="<?= $base ?>brand/?vista=analizzati">← Brand Analizzati</a>
    <span><?= h($brand['brand_id']) ?> · <?= h($analysis['data']) ?></span></div>
  <div class="ma-title"><h1><?= h($title) ?></h1><div><small><?= h($analysis['origine']) ?></small><p><?= h($analysis['sottotitolo']) ?></p></div></div>
  <div class="ma-panels">
    <section><h2><span>01</span>Identità</h2>
      <p><a class="ma-lead" href="<?= h($analysis['storia']) ?>"><?= h($analysis['azienda']) ?></a></p>
      <p><?= h($analysis['fondatori']) ?></p>
      <p><a href="<?= h($analysis['sede_url']) ?>"><?= h($analysis['sede']) ?></a></p>
      <p><a href="<?= h($analysis['proprieta_url']) ?>"><?= h($analysis['proprieta']) ?></a></p>
      <div class="ma-links"><?php foreach ($analysis['canali'] as $label=>$link): ?><a href="<?= h($link) ?>"><?= h($label) ?></a><?php endforeach; ?></div>
    </section>
    <section><h2><span>02</span>Posizionamento</h2>
      <p><a class="ma-lead" href="<?= h($analysis['fascia_url']) ?>"><?= h($analysis['fascia']) ?></a></p>
      <p><?= h($analysis['stile']) ?></p>
      <p><strong><?= h($analysis['vendita']) ?></strong></p>
      <p class="ma-note"><?= h($analysis['produzione']) ?></p>
    </section>
    <section class="ma-full">
      <div class="ma-head"><h2><span>03</span><?= h($analysis['catalogo'] ?? 'Catalogo italiano') ?></h2><strong><?= number_format($totalItems,0,',','.') ?> <?= h($analysis['unita'] ?? 'voci nei tre reparti') ?></strong></div>
      <table class="ma-table ma-catalog"><thead><tr><th scope="col">Reparto</th><th scope="col">Voci</th><th scope="col">Quota</th><th scope="col">Categorie principali</th></tr></thead><tbody>
      <?php foreach ($analysis['reparti'] as $dept): ?>
        <tr><th scope="row"><a href="<?= h($dept['url']) ?>"><?= h($dept['nome']) ?></a></th><td><strong><?= (int)$dept['voci'] ?></strong></td>
        <td><?= number_format(100*$dept['voci']/max(1,$totalItems),1,',','.') ?>%</td><td><?= h($dept['info']) ?></td></tr>
      <?php endforeach; ?></tbody></table>
      <div class="ma-bar" aria-hidden="true"><?php foreach ($analysis['reparti'] as $dept): ?><span style="flex:<?= (int)$dept['voci'] ?>"></span><?php endforeach; ?></div>
      <p class="ma-note">Fonte <?= h($analysis['fonte'] ?? $title.' Italia') ?> · <?= h($analysis['nota']) ?></p>
    </section>
    <section class="ma-full" id="prezzi">
      <div class="ma-head"><h2><span>04</span>Prezzo medio per categoria</h2><strong><?= h($analysis['fonte'] ?? $title.' Italia') ?></strong></div>
      <?php if (!empty($analysis['categorie'])): ?>
      <table class="ma-table"><thead><tr><th scope="col">Categoria</th><th scope="col">Media</th><th scope="col">Schede</th></tr></thead>
      <tbody><?php foreach ($analysis['categorie'] as $row): $values=$row['listini']; ?>
        <tr><th scope="row"><?= h($row['nome']) ?></th>
          <td><a href="<?= h($row['url']) ?>"><?= h($euro(array_sum($values)/count($values))) ?></a></td><td><?= count($values) ?></td></tr>
      <?php endforeach; ?></tbody></table>
      <p class="ma-note"><?= h($analysis['nota_prezzi'] ?? 'Media aritmetica dei prezzi di listino in euro sul sito ufficiale francese. Ogni scheda pesa una volta. Seleziona un prezzo per aprire la fonte.') ?></p>
      <p><a href="<?= h($analysis['esempio']) ?>"><?= h($analysis['insight']) ?></a></p>
      <details><summary>Prezzi minimi, massimi e metodo di calcolo</summary>
        <table class="ma-table"><thead><tr><th scope="col">Categoria</th><th scope="col">Minimo</th><th scope="col">Massimo</th></tr></thead>
        <tbody><?php foreach ($analysis['categorie'] as $row): ?>
          <tr><th scope="row"><?= h($row['nome']) ?></th><td><?= h($euro(min($row['listini']))) ?></td><td><?= h($euro(max($row['listini']))) ?></td></tr>
        <?php endforeach; ?></tbody></table>
        <?php foreach ($analysis['metodo'] as $note): ?><p class="ma-note"><?= h($note) ?></p><?php endforeach; ?>
      </details>
      <?php else: ?>
      <?php $priceTable(array_filter($analysis['prezzi'],static function($row){ return $row['sintesi']; })); ?>
      <p class="ma-note">Sotto ogni media di listino trovi le schede lette sul totale. Seleziona un prezzo per aprire la fonte ufficiale. Le medie parziali riguardano le prime schede visibili.</p>
      <details><summary>Dettaglio prezzi · Donna, Uomo e Junior</summary>
        <?php $priceTable($analysis['prezzi']); ?>
        <p class="ma-note">Ogni scheda pesa una volta nella propria categoria, anche se il modello appare in più colori. Le categorie possono sovrapporsi. Per i saldi si usa il listino originale. “n.d.” indica un totale non disponibile nella sezione Accessori. Il trattino indica dati insufficienti.</p>
        <h3>Junior</h3>
        <?php foreach ($analysis['junior'] as $item): ?><p><a href="<?= h($item['url']) ?>"><?= h($item['nome']) ?></a> · <?= h($item['info']) ?></p><?php endforeach; ?>
      </details>
      <?php if (!empty($analysis['farfetch'])): $comparison=$analysis['farfetch']; ?>
      <details><summary><?= h($comparison['categoria']) ?> su Farfetch · confronto separato</summary>
        <table class="ma-table"><thead><tr><th scope="col">Reparto</th><th scope="col"><?= h($title) ?> Italia</th><th scope="col">Farfetch Italia</th></tr></thead><tbody>
        <?php foreach ($analysis['prezzi'] as $row): if ($row['nome'] !== $comparison['categoria']) continue;
          foreach (['donna','uomo'] as $j=>$side): ?><tr><th scope="row"><?= ucfirst($side) ?></th>
          <?php foreach ([$row[$side],$comparison['prezzi'][$j]] as $obs): ?><td><a href="<?= h($obs['url']) ?>"><?= h($euro($obs['media'])) ?></a><small><?= (int)$obs['lette'] ?> schede</small></td><?php endforeach; ?>
          </tr><?php endforeach; endforeach; ?></tbody></table>
        <p class="ma-note">Farfetch Italia · Prima pagina di tre, prezzi originali, suggerimenti esclusi. I due assortimenti possono includere modelli diversi. I dati Farfetch restano separati dalle medie ufficiali e dal conteggio delle boutique.</p>
      </details>
    <?php endif; ?>
    <?php endif; ?>
    </section>
    <section class="ma-full ma-network">
      <div class="ma-head"><h2><span>05</span>Distribuzione Milk Atlas</h2><a href="#boutique">Elenco boutique ↓</a></div>
      <div class="ma-numbers">
        <div><strong><?= count($shops) ?></strong>insegne collegate</div>
        <div><strong><?= $numReviewed ?></strong>analizzate</div>
        <div><strong><?= $numCertified ?></strong>certificate</div>
        <div><strong><?= count($countries) ?></strong><?= count($countries)===1 ? 'paese' : 'paesi' ?></div>
      </div>
      <?php if ($reviewed): ?><p><?= h($title) ?> compare in <?= $numReviewed ?> delle <?= count($reviewed) ?> <a href="<?= $base ?>negozi/?vista=analizzate">boutique analizzate</a> (<?= number_format(100*$numReviewed/count($reviewed),1,',','.') ?>%).</p><?php endif; ?>
      <p>Fonte esclusiva · Mappatura boutique Milk Atlas. Ogni insegna conta una volta, anche con più sedi.</p>
    </section>
  </div>
</div>
<?php else: ?>
<a class="back" href="<?= $base ?>brand/">← Tutti i brand</a>
<div class="opening">
  <section class="identity">
    <?php if ($brand): ?><p class="code"><?= h($brand['brand_id']) ?><?php if ($brand['paese_iso']): ?> · <?= h($brand['paese_iso']) ?><?php endif; ?></p><?php endif; ?>
    <h1><?= h($title) ?></h1>
    <?php if ($brand): foreach (['sito_web'=>'Sito ufficiale','instagram'=>'Instagram'] as $field=>$label): if (publicUrl($brand[$field])): ?>
      <a class="channel" href="<?= h($brand[$field]) ?>"><?= h($label) ?> ↗</a>
    <?php endif; endforeach; endif; ?>
  </section>
  <?php if ($brand): ?><a href="#boutique" class="store-count"><span>Boutique collegate</span><strong><?= count($shops) ?></strong><span class="down" aria-hidden="true">↓</span></a><?php endif; ?>
</div>
<?php endif; ?>
<?php if ($brand): ?>
<section id="boutique" class="fk-catalog store-section">
<?php $geo=array_filter(['paese'=>$countryFilter,'citta'=>$cityFilter]); ?>
<nav class="gucci-views" aria-label="Viste del brand"><?php foreach (['distribuzione'=>'Distribuzione','assortimento'=>'Assortimento online'] as $value=>$label): ?>
<a href="?<?= h(http_build_query(['vista'=>$value]+$geo)) ?>#boutique" <?= ($assortment === ($value === 'assortimento')) ? 'aria-current="page"' : '' ?>><?= h($label) ?></a><?php endforeach; ?></nav>
<div class="fk-heading"><h2><?= $assortment ? 'Assortimento online' : 'Distribuzione' ?></h2><p><?= count($countries) ?> <?= count($countries)===1 ? 'paese' : 'paesi' ?> · Catalogo conteggiato per <strong><?= count(array_filter(array_column($shops,'measured'))) ?> boutique su <?= count($shops) ?></strong></p></div>
<form method="get" action="#boutique"><input type="hidden" name="vista" value="<?= $assortment?'assortimento':'distribuzione' ?>">
<?php $fields=[['paese','Paese',$countries,$countryFilter],['citta','Città',$cities,$cityFilter]];
if ($assortment && empty($analysis['categorie'])) $fields=array_merge($fields,[['reparto','Reparto',$departments,$department],['categoria','Categoria',$categories,$category]]);
foreach ($fields as [$field,$label,$options,$selected]): ?>
<label><?= h($label) ?><br><select name="<?= h($field) ?>"><option value="">Tutti</option><?php foreach ($options as $option): ?><option<?= $option===$selected?' selected':'' ?>><?= h($option) ?></option><?php endforeach; ?></select></label>
<?php endforeach; ?><button>Applica filtri</button></form>
<p><?= $visibleShops ? count($visibleShops).' boutique nella selezione' : ($assortment ? 'Nessun catalogo conteggiato per questa selezione.' : 'Nessuna boutique collegata per questa selezione.') ?></p>
<svg width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute"><defs>
<symbol id="fk-abbigliamento" viewBox="0 0 24 24"><path d="m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4c-1 4-7 4-8 0Z"/></symbol>
<symbol id="fk-borse" viewBox="0 0 24 24"><path d="M4.5 8h15l1 12h-17l1-12Z M8.5 9V6a3.5 3.5 0 0 1 7 0v3"/></symbol>
<symbol id="fk-scarpe" viewBox="0 0 24 24"><path d="m3 8 4 2 3-3 3 4 3 2 4 1c1 .4 2 2 2 4H2V9l1-1Z M3 15.5c5 1 13 1 18 1 M11 11l2-1 M13 13l2-1"/></symbol>
</defs></svg>
<?php $countryNames=['BE'=>'Belgio','MT'=>'Malta','IT'=>'Italia','ES'=>'Spagna','DE'=>'Germania','US'=>'Stati Uniti','GB'=>'Regno Unito','FR'=>'Francia','CA'=>'Canada','CH'=>'Svizzera']; $groups=[];
foreach ($visibleShops as $shop) $groups[$assortment?'':$shop['country']][]=$shop;
foreach ($groups as $country=>$group): ?>
<?php if (!$assortment): ?><h3 class="country-title"><?= h($countryNames[$country] ?? $country) ?></h3><?php endif; ?>
<ul class="store-grid"><?php foreach ($group as $shop): $r = $shop['store']; ?>
<li class="store-box"><p class="city"><?= h(implode(' · ',$shop['places'])) ?> · <?= h($shop['country']) ?></p>
<h3><?php if ($r['slug']): ?><a href="<?= $base ?>negozi/<?= rawurlencode($r['slug']) ?>/?tab=brand<?= $r['slug']===$pilotSlug ? '&amp;'.h(http_build_query(['reparto'=>$department,'categoria'=>$category])).'#'.rawurlencode($id === 'brd-002456' ? 'gucci' : $pilotAnchor) : '' ?>"><?= h($r['profilo_nome'] ?: $r['insegna']) ?></a><?php else: ?><?= h($r['insegna']) ?><?php endif; ?></h3>
<?php if ($r['slug']): ?><a class="shop-locations" href="<?= $base ?>negozi/<?= rawurlencode($r['slug']) ?>/?tab=sedi">Vedi sedi ↗</a><?php endif; ?>
<?php if ($assortment): $record=$catalogs[$r['slug']]; $samples=[]; $domain=$r['slug']===$pilotSlug?'franzkraler.com':'suitnegozi.com';
foreach ($record['samples'] as $pair=>$handle) $samples[$pair]='https://'.$domain.'/products/'.rawurlencode($handle); ?>
<p class="verification">Shop online dell’insegna · 11 dicembre 2026</p>
<p class="fk-count"><strong><?= $shop['count'] ?></strong> prodotti <?= h($brand['nome']) ?> online</p>
<?php if ($department || $category): ?><p><?= (int)$record['counts']['|'] ?> prodotti <?= h($brand['nome']) ?> complessivi</p><?php endif; ?><?php if ($category): $den=(int)($record['counts'][$department.'|'] ?? 0); if ($den): ?>
<p class="shop-share"><?= $shop['count'] ?> su <?= $den ?> prodotti <?= h($brand['nome']) ?> <?= $department ? h($department) : 'complessivi' ?> · <strong><?= number_format(100*$shop['count']/$den,1,',','.') ?>%</strong></p><?php endif; endif; ?>
<details class="fk-breakdown"><summary>Prodotti per reparto</summary><?php if (!$department && isset($record['counts']['Unisex|Borse']) && (!$category || $category==='Borse')): ?><p class="verification">Il totale Borse include 1 articolo unisex.</p><?php endif; ?>
<table aria-label="<?= h('Prodotti per reparto di '.$record['name']) ?>"><thead><tr><td></td>
<?php foreach ($departments as $d): if ($department !== '' && $department !== $d) continue; ?><th scope="col"><?= h($d) ?></th><?php endforeach; ?>
</tr></thead><tbody>
<?php foreach ($categories as $c): if ($category !== '' && $category !== $c) continue; ?>
<tr><th scope="row"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#fk-<?= h(strtolower($c)) ?>"/></svg><span><?= h($c) ?></span></th>
<?php foreach ($departments as $d): if ($department !== '' && $department !== $d) continue;
$key = $d.'|'.$c; ?><td><?php if (isset($samples[$key])): ?>
<a href="<?= h($samples[$key]) ?>" aria-label="<?= h($record['name'].' · '.$d.' · '.$c.' · '.$record['counts'][$key].' prodotti. Apri un prodotto di esempio') ?>"><?= (int)$record['counts'][$key] ?></a>
<?php else: ?><span>0</span><?php endif; ?></td><?php endforeach; ?></tr><?php endforeach; ?>
</tbody></table></details>
<?php else: ?><p><?= $shop['measured']?'Catalogo conteggiato':'Brand verificato · prodotti da conteggiare' ?></p><div class="evidence"><a href="<?= h($r['fonte_url']) ?>"><?= h($labels[$r['tipo_fonte']] ?? 'Fonte') ?> ↗</a></div><?php endif; ?></li>
<?php endforeach; ?></ul><?php endforeach; ?></section>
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
<?php if (!$analysis): ?><section class="source-box"><div><h2>Fonti del brand</h2><?php if ($brand['verificato_il']): ?><p>Verifica del <?= h(date('d/m/Y', strtotime($brand['verificato_il']))) ?></p><?php endif; ?></div>
<div><strong><?= h($brand['fonte']) ?></strong><div class="source-links">
<?php foreach ((array)json_decode($brand['fonti_url'] ?? '[]', true) as $label=>$url): if (publicUrl($url)): ?><a href="<?= h($url) ?>"><?= h(is_numeric($label) ? parse_url($url, PHP_URL_HOST) : str_replace('_',' ',(string)$label)) ?> ↗</a><?php endif; endforeach; ?>
</div></div></section><?php endif; endif; ?></main><footer><div class="wrap foot"><b>MILK ATLAS</b><span>Osservatorio della distribuzione moda</span></div></footer></body></html>