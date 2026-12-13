<?php
declare(strict_types=1);

require_once __DIR__.'/../api/fonti.inc.php';
ini_set('display_errors', '0');
header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function h(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function labelBrand(string $text): string {
    $text = strtr($text, ['del negozio'=>'della boutique', 'del retailer'=>'della boutique', 'dal retailer'=>'dalla boutique']);
    return preg_replace(['/\\bMarchi(?:o)?\\b/u','/\\bmarchi(?:o)?\\b/u'], ['Brand','brand'], $text);
}

function brandText(string $text, array $names, string $root): string {
    if (!$names || $text === '') return h($text);
    $keys = array_keys($names);
    usort($keys, static function($a,$b){ return strlen((string)$b) <=> strlen((string)$a); });
    $pattern = '~(?<![\pL\pN])(' . implode('|',array_map(static function($v){return preg_quote((string)$v,'~');},$keys)) . ')(?![\pL\pN])~u';
    $pieces = preg_split($pattern,$text,-1,PREG_SPLIT_DELIM_CAPTURE);
    $html = '';
    foreach ($pieces as $i=>$piece) {
        $html .= ($i % 2) ? '<a href="' . h($root) . 'brand/' . rawurlencode(strtolower($names[$piece])) . '/">' . h($piece) . '</a>' : h($piece);
    }
    return $html;
}

$directory = rtrim(dirname($_SERVER['SCRIPT_NAME']), '/') . '/';
$root = rtrim(dirname($directory), '/') . '/';
$slug = $_GET['slug'] ?? '';
$type = $_GET['tipo'] ?? '';
$profile = null;
$status = 404;
$group = '';
$brandLinks = [];
$brandAmmessi = boutiqueConBrand($slug);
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
            $query = connection()->prepare("SELECT r.paese_iso, r.partita_iva, r.ragione_sociale, p.retailer_id, p.profilo_pubblico, p.verificato_il
                FROM milk_atlas_retailer_profili p JOIN milk_atlas_retailers r ON r.retailer_id = p.retailer_id
                WHERE p.slug = ? AND TRIM(r.insegna) <> ''");
            $query->execute([$slug]);
            $row = $query->fetch();
            if (!$row && preg_match('/^archivio-([a-f0-9]+)$/D', $slug, $match)) {
                $baseQuery = connection()->prepare("SELECT retailer_id, insegna, citta, regione, provincia, paese_iso FROM milk_atlas_retailers WHERE retailer_id = UNHEX(?) AND TRIM(insegna) <> ''");
                $baseQuery->execute([$match[1]]);
                if ($baseRow = $baseQuery->fetch()) {
                    $profile = ['nome'=>$baseRow['insegna'],'citta'=>$baseRow['citta'] ?? '', 'stato'=>'Boutique in archivio',
                        'fonti'=>[],'categorie'=>[],'canali'=>[],'fatti'=>[]];
                    $country = $baseRow['paese_iso'];
                    $place = array_filter([$baseRow['citta'],$baseRow['provincia'],$baseRow['regione']]);
                    if ($place) $profile['fatti'][] = ['Territorio',implode(' · ',array_unique($place))];
                    $isFollie = strtoupper(trim($baseRow['insegna']))==='LE FOLLIE SHOP' && strtoupper(trim($baseRow['citta']))==='AFFI' && $country==='IT';
                    if ($isFollie) {
                        $profile['stato']='Analisi del catalogo in corso';
                        $profile['data']='2026-12-11';
                        $profile['categorie']=['Abbigliamento','Borse','Scarpe','Accessori'];
                        $profile['canali']=['Boutique','Shop online'];
                        $profile['fonti']=[['Shop ufficiale','https://www.lefollieshop.com/it/'],['Sedi ufficiali','https://www.lefollieshop.com/it/stores'],['Borse Donna','https://www.lefollieshop.com/it/donna-accessori-borse/c-138-0-0-1/']];
                        $profile['fatti'][]=['Assortimento online','374 denominazioni negli indici ufficiali · 228 in stagione e 146 ulteriori nei saldi'];
                        $profile['fatti'][]=['Reparti online','Donna · Uomo'];
                        $profile['fatti'][]=['Prezzi','Conteggi globali e fasce di prezzo in verifica.'];
                        $profile['fatti'][]=['Brand osservati nelle borse donna','Bb Couture · Cuoieria Fiorentina · Coccinelle · Loristella · Twin Set · Gianni Chiarini · Twin Set Actitude · Kurt Geiger · The Bridge · Rue Madam Paris'];
                    }
                }
            }
            if ($row) {
                $isFollie = $row['retailer_id'] === 'RET-002908';
                $profile = json_decode($row['profilo_pubblico'], true, 512, JSON_THROW_ON_ERROR);
                $profile['data'] = $row['verificato_il'];
                $country = $row['paese_iso'];
                if ($brandAmmessi) {
                $brands = connection()->prepare("SELECT b.brand_id, b.nome, rb.tipo_fonte, rb.fonte_url
                    FROM milk_atlas_retailer_brand rb JOIN milk_atlas_brand b ON b.brand_id=rb.brand_id
                    WHERE rb.retailer_id=? ORDER BY b.nome, b.brand_id");
                $brands->execute([$row['retailer_id']]);
                foreach ($brands as $item) {
                    if (!associazioneAttiva($slug,$item['brand_id']) || !fonteRetailer($slug,$item['fonte_url']) || $item['tipo_fonte']==='guida_settore') continue;
                    $key = $item['tipo_fonte'];
                    $sections = ['prodotto'=>'Marchi con prodotti documentati','indice_negozio'=>'Elenco designer del retailer',
                        'indice_senza_prodotti'=>'Marchi elencati con zero prodotti online','guida_settore'=>'Marchi segnalati da guide di settore'];
                    $section = $sections[$key] ?? 'Altre segnalazioni da verificare';
                    $brandLinks[$section][] = $item;
                }
                }
            }
        }
        if ($profile && $brandAmmessi) {
            $supplement = json_decode(file_get_contents(__DIR__ . '/designer.json'),true);
            $set = $supplement['gruppi'][$supplement['negozi'][$slug] ?? ''] ?? null;
            if ($set && fonteRetailer($slug,$set['url'])) {
                require_once __DIR__ . '/../api/connection.php';
                $names = $set['names'];
                $query = connection()->prepare('SELECT nome,brand_id FROM milk_atlas_brand WHERE nome IN (' . implode(',',array_fill(0,count($names),'?')) . ') ORDER BY brand_id');
                $query->execute($names);
                $ids = [];
                foreach ($query as $item) $ids[strtolower($item['nome'])] = $item['brand_id'];
                foreach ($names as $name) {
                    $duplicate = false;
                    foreach ($brandLinks as $items) foreach ($items as $item) {
                        if (strcasecmp($item['nome'],$name)===0) $duplicate = true;
                    }
                    if ($duplicate) continue;
                    $brandLinks[$set['section']][] = ['nome'=>$name,'fonte_url'=>$set['url'],
                        'brand_id'=>$ids[strtolower($name)] ?? 'designer-' . substr(hash('sha256',$name),0,24)];
                }
            }
        }
        if ($profile !== null) {
            $profile = datiRetailer($slug,$profile);
            $profile['catalogo_compatto'] = (voceBoutique($slug)['catalogo'] ?? '')==='prodotti' ? $slug : ($profile['camera_buyer'] ?? '');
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
$linkedNames = [];
foreach ($brandLinks as $items) foreach ($items as $item) $linkedNames[$item['nome']] = $item['brand_id'];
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
<link rel="stylesheet" href="<?= h($directory) ?>scheda.css?v=retail-cover-1">
<?php $mapped = (!empty($profile['catalogo_compatto']) || !empty($profile['histores']) || in_array($profile['mapping'] ?? '', ['vitale','suit'],true));
$franzPilot = $slug === 'franz-kraler-cortina-d-ampezzo'; ?>
<link rel="stylesheet" href="<?= h($directory) ?>franz-kraler.css?v=5">
<script defer src="<?= h($directory) ?>selezioni.js?v=1"></script><script defer src="<?= h($root) ?>iniziali.js?v=1"></script></head><body class="fk-profile">
<a class="skip" href="#contenuto">Vai al contenuto</a>
<header><div class="wrap mast"><a class="brand" aria-label="Milk Atlas, home" href="<?= h($root) ?>">MILK<span> ATLAS</span></a>
<nav aria-label="Navigazione principale"><?php foreach (['' => 'Atlante','negozi/' => 'Boutique','brand/' => 'Brand','fiere/' => 'Fiere','territori/' => 'Territori'] as $path => $label): ?>
<a href="<?= h($root . $path) ?>"<?= $path === 'negozi/' ? ' aria-current="location"' : '' ?>><?= h(labelBrand($label)) ?></a>
<?php endforeach; ?></nav></div></header>
<main id="contenuto" class="wrap dossier retailer">
<a class="back" href="<?= h($directory) ?><?= $franzPilot ? '?vista=schede' : ((!empty($isFollie) || $mapped) ? '?vista=analizzate' : '') ?>">← <?= $franzPilot ? 'Boutique Certificate' : ((!empty($isFollie) || $mapped) ? 'Boutique Analizzate' : 'Archivio Boutique') ?></a>
<?php
$locations = [];
$locationSource = '';
$city = $profile['citta'] ?? '';
$photos = [
    'Taranto'=>['d/d6/Taranto_-_Ponte_Girevole.jpg','Ponte Girevole','Alessio Agrusti'],
    'Milano'=>['7/71/Panoramic_view_from_Duomo,_Milan.jpg','Panorama dalle terrazze del Duomo','Góngora']
];
$photo = $photos[$city] ?? null;
if ($profile && $type === 'sede') {
    foreach ($catalog['sedi'] as $branch) {
        if ($branch['rete'] === $store['rete']) {
            $locations[] = [$branch['citta'], $branch['indirizzo'].', '.$branch['citta'], $directory.'sedi/'.$branch['slug'].'/'];
        }
    }
    $locationSource = $network['fonte'];
} elseif ($mapped && isset($profile['sedi_verificate'])) {
    $locations = $profile['sedi_verificate'];
    $locationSource = $profile['fonte_sedi'];
} elseif ($profile) {
    foreach ($profile['fatti'] as [$label,$value]) {
        if ($label !== 'Sedi pubblicate da Camera Buyer Italia') continue;
        foreach (array_unique(explode(' · ', $value)) as $line) {
            $line = trim($line);
            if ($line === '') continue;
            $heading = preg_match('/ - [0-9]{4,6} (.+?)(?: *\(|$)/u',$line,$m) ? trim($m[1]) : '';
            $locations[] = [$heading,$line,''];
        }
        foreach ($profile['fonti'] as [$labelFonte,$url]) {
            if (stripos($labelFonte,'Camera Buyer') !== false) $locationSource = $url;
        }
    }
    if (!empty($isFollie)) {
        $locations = [['Le Follie Affi','Via Pascoli 36, Affi',''],['Le Follie Outlet Affi','Via Crivellin 9, Affi',''],['Le Follie Verona','Via S. Rocchetto 13b, Verona',''],['Le Follie Bardolino · Chiuso','Via Manzoni 10, Bardolino','']];
        $locationSource='https://www.lefollieshop.com/it/stores';
    } elseif ($slug === 'andriani-boutique-taranto') {
        $locations = [['Donna','Via Federico di Palma 107, Taranto',''],['Uomo','Via Federico di Palma 130, Taranto','']];
        $locationSource = 'https://www.andrianistore.it/negozi';
    } elseif ($slug === 'michi-d-amato-bari') {
        $locations = [['Bari','Via Nicolò Putignani 49, Bari',''],['Bari','Via Nicolò Putignani 78, Bari','']];
        $locationSource = 'https://www.michidamato.com/pages/contattaci';
    }
}
?>
<section class="retail-cover<?= $photo ? ' with-photo' : '' ?>">
<div class="cover-copy"><?php if ($city): ?><p class="cover-place"><?= h($city) ?></p><?php endif; ?>
<h1><?= h($name) ?></h1>
<?php if ($profile): ?><?php if ($franzPilot): ?><p class="cover-status">Boutique multibrand · Shop online · Camera Buyer Italia</p><p class="fk-channels"><a href="https://franzkraler.com/">Sito ufficiale ↗</a><a href="https://www.instagram.com/franzkralershop/">Instagram ↗</a><a href="https://www.facebook.com/FranzKraler.Official">Facebook ↗</a></p><?php else: ?><p class="cover-status"><?= h($profile['stato']) ?></p><?php endif; ?>
<a class="cover-link" href="<?= h($canonical) ?>?tab=sedi"><?= $franzPilot ? '5 sedi sul sito ufficiale' : ($locations ? count($locations).' '.(count($locations)===1?'sede censita':'sedi censite') : 'Sedi e orari') ?> <span aria-hidden="true">↗</span></a><?php endif; ?></div>
<?php if ($photo): $file = basename($photo[0]); ?><figure class="city-view"><img src="<?= h('https://thumb.wikimedia.org/wikipedia/commons/thumb/'.$photo[0].'/960px-'.$file) ?>" alt="<?= h($city.' · '.$photo[1]) ?>">
<figcaption><?= h($photo[1]) ?> · <a href="<?= h('https://commons.wikimedia.org/wiki/File:'.$file) ?>"><?= h($photo[2]) ?></a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA</a></figcaption></figure><?php endif; ?>
</section>
<?php if ($profile):
$tabs = ['commerciale'=>'Panoramica','brand'=>'Brand','prezzi'=>'Brand Mix','sedi'=>'Sedi'];
if (!$brandAmmessi) unset($tabs['brand'],$tabs['prezzi']);
if ($mapped) unset($tabs['prezzi']);
parse_str((string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_QUERY), $publicQuery);
$requested = $publicQuery['tab'] ?? '';
$active = is_string($requested) && isset($tabs[$requested]) ? $requested : 'commerciale';
function tabCampo(string $field): string {
    if (preg_match('/prezz|shop diretto|prodotto/i',$field)) return 'prezzi';
    if (preg_match('/^sedi?($| )|indirizzo|territorio|orar|recension|superficie|catasto/i',$field)) return 'sedi';
    if (preg_match('/marchi|brand|designer|maker/i',$field)) return 'brand';
    return 'commerciale';
}
function euroBilancio($v): string {
    if ($v === '') return 'Da verificare';
    return (is_numeric($v) ? number_format((float)$v,0,',','.') : h($v)) . ' €';
}
$allDetails = json_decode(file_get_contents(__DIR__.'/dossier.json'),true)[$slug] ?? [];
$details = array_filter($allDetails, static function($v) use ($active){return tabCampo($v[0]) === $active;});
?>
<nav class="dossier-tabs" aria-label="Sezioni della scheda"><?php foreach ($tabs as $id=>$text): ?>
<a href="<?= h($canonical) ?>?tab=<?= h($id) ?>"<?= $id === $active ? ' aria-current="page"' : '' ?>><?= h($text) ?></a><?php endforeach; ?></nav>
<?php
function compactBrandCatalog($slug, $brandLinks) {
    $rows = json_decode(file_get_contents(__DIR__.((voceBoutique($slug)['catalogo'] ?? '')==='prodotti' ? '/cataloghi/' : '/camera-buyer/').$slug.'.json'), true, 512, JSON_THROW_ON_ERROR);
    $index = riferimentiBrand($slug);
    $names = $fallback = [];
    foreach ($brandLinks as $items) foreach ($items as $item) {
        $id = strtolower($item['brand_id']);
        if (preg_match('/^brd-[0-9]{6}$/D',$id)) {
            $names[$id] = $item['nome'];
            $fallback[strtolower($item['nome'])][$id] = $item['nome'];
        }
    }
    $catalog = [];
    foreach ($rows as [$name,$url,$reparti]) {
        $links = [];
        if ($index === null) {
            $candidate = $fallback[strtolower($name)] ?? [];
            if (count($candidate) === 1) $links = $candidate;
        } else {
            foreach ($index[$name] ?? [] as $code) {
                if (isset($names[$code])) $links[$code] = $names[$code];
            }
        }
        // Collapse spelling variants, but preserve explicit collaborations and departments.
        $key = count($links)===1 && !preg_match('/\s+[x×]\s+/iu',$name) ? array_key_first($links) : 'label:'.$name;
        if (!isset($catalog[$key])) {
            $catalog[$key] = ['name'=>$name,'designer'=>$url,'links'=>$links,'labels'=>[],
                'counts'=>[],'samples'=>[],'tags'=>[]];
        }
        $catalog[$key]['labels'][]=$name;
        $catalog[$key]['labels']=array_values(array_unique($catalog[$key]['labels']));
        foreach (explode(', ', $reparti) as $dept) {
            if ($dept === 'unisex') $dept = 'Altro';
            $catalog[$key]['tags'][$dept ?: 'Indice brand'] = ['dept'=>$dept,'cat'=>'','url'=>$url];
        }
    }
    return $catalog;
}
function atlasCatalogPanel($active,$publicQuery,$root,$franzPilot,$follie,$brandLinks,$profile) {
    $departments = $mixDepartments = ['Donna','Uomo','Bambino'];
    $categories = ['Abbigliamento','Borse','Scarpe'];
    $mixCategories = array_merge($categories,['Accessori']);
    $mapped = (!empty($profile['catalogo_compatto']) || !empty($profile['histores']) || in_array($profile['mapping'] ?? '', ['vitale','suit'],true));
    $hasCounts = $franzPilot || $follie;
    $subtitle = $franzPilot ? ($active==='brand'?'Shop online · Verificato l’11 dicembre 2026':'Tutto il catalogo online · 11 dicembre 2026') : ($follie?'Shop online · Rilevazione parziale dell’11 dicembre 2026':'Assortimento documentato della boutique');
    $emptyMix = ['products'=>null,'brands'=>null,'median'=>null,'sale'=>null,'bands'=>[]];
    $catalog = [];
    $mix = ['|'=>$emptyMix];
    if ($franzPilot) {
        if ($active==='brand') $catalog=catalogoFranz();
        else {
            $mix=json_decode(file_get_contents(__DIR__.'/franz-kraler-mix.json'),true);
            $mixCategories=array_merge($mixCategories,['Casa','Viaggio']);
        }
    } elseif ($follie) {
        $categories=$mixCategories;
        $data=json_decode(file_get_contents(__DIR__.'/le-follie-catalogo.json'),true);
        foreach ($data['labels'] as $name=>$id) {
            $key=$id ?: $name;
            if (!isset($catalog[$key])) $catalog[$key]=['name'=>$name,'links'=>[],'samples'=>[],'counts'=>[],'items'=>[],'tags'=>[]];
            elseif ($catalog[$key]['name']!==$name) $catalog[$key]['name'].=' · '.$name;
            if ($id) $catalog[$key]['links'][strtolower($id)]=$catalog[$key]['name'];
            foreach ($data['categories']['byLabel'][$name] ?? [] as $i) {
                $tag=$data['categories']['pages'][$i];
                $catalog[$key]['tags'][$tag['dept'].' · '.$tag['cat']]=$tag;
            }
        }
        $buckets=[];
        foreach ($data['products'] as $p) {
            $key=$data['labels'][$p['name']] ?: $p['name'];
            $d=$p['dept']; $c=$p['cat'];
            $catalog[$key]['samples'][$d.'|'.$c]=$p['url'];
            $catalog[$key]['items'][]=$p;
            foreach (['|',$d.'|','|'.$c,$d.'|'.$c] as $pair) {
                $catalog[$key]['counts'][$pair]=1+($catalog[$key]['counts'][$pair] ?? 0);
                if ($active==='prezzi') $buckets[$pair][]=[$key,$p['price'],$p['url']];
            }
        }
        $mix['fasce']=['Base · 0–100 €','Entry · 101–250 €','Contemporary · 251–500 €','Affordable · 501–1.000 €','Luxury · 1.001–2.000 €','Real Luxury · Oltre 2.000 €'];
        foreach ($buckets as $pair=>$rows) {
            $prices=array_column($rows,1); sort($prices,SORT_NUMERIC); $n=count($prices);
            $bands=array_fill(0,6,[0,null]);
            foreach ($rows as [$key,$price,$url]) {
                foreach ([100,250,500,1000,2000,PHP_INT_MAX] as $i=>$max) if ($price<=$max) {
                    ++$bands[$i][0]; $bands[$i][1]=[$price,null,$url]; break;
                }
            }
            $mix[$pair]=['products'=>$n,'brands'=>count(array_unique(array_column($rows,0))),'median'=>($prices[intdiv($n-1,2)]+$prices[intdiv($n,2)])/2,'sale'=>null,'bands'=>$bands];
        }
    } elseif (!empty($profile['catalogo_compatto'])) {
        $catalog = compactBrandCatalog($profile['catalogo_compatto'], $brandLinks);
        $categories = [];
        $departments[] = 'Altro';
        $subtitle = ((voceBoutique($profile['catalogo_compatto'])['catalogo'] ?? '')==='prodotti' ? 'Prodotti e marchi sul sito ufficiale · ' : 'Indice ufficiale della boutique · ').(voceBoutique($profile['catalogo_compatto'])['verifica'] ?? '11 dicembre 2026');
    } else {
        if ($mapped) {
            $departments[] = 'Altro';
            $categories = $profile['categorie'];
            $mapping = !empty($profile['histores']) ? catalogoHistores($profile['histores']) : json_decode(file_get_contents(__DIR__.'/'.$profile['mapping'].'-mapping.json'),true);
            $subtitle = 'Reparti e categorie dal sito ufficiale · 11 dicembre 2026';
        }
        foreach ($brandLinks as $entries) foreach ($entries as $item) {
            $id=strtolower($item['brand_id']);
            if ($mapped && !isset($mapping[$id])) continue;
            $catalog[$id]=['name'=>$item['nome'],'links'=>[$id=>$item['nome']],'samples'=>[],'counts'=>[],'designer'=>$item['fonte_url']];
            if ($mapped && isset($mapping[$id])) {
                $catalog[$id]['name']=$catalog[$id]['links'][$id]=$mapping[$id]['nome'];
                $catalog[$id]['tags']=$mapping[$id]['tags'];
                $catalog[$id]['labels']=$mapping[$id]['denominazioni'] ?? [];
                $catalog[$id]['designer']=reset($catalog[$id]['tags'])['url'] ?? $item['fonte_url'];
            }
        }
    }
    if ($active==='brand') {
$department = in_array($publicQuery['reparto'] ?? '', $departments, true) ? $publicQuery['reparto'] : '';
$category = in_array($publicQuery['categoria'] ?? '', $categories, true) ? $publicQuery['categoria'] : '';
$visible = [];
$productTotal = 0;
foreach ($catalog as $record) {
    if ($mapped && isset($publicQuery['q']) && is_string($publicQuery['q']) && stripos($record['name'].' '.implode(' ', $record['labels'] ?? []).' '.implode(' ', $record['links'] ?? []),trim($publicQuery['q']))===false) continue;
    $samples = [];
    foreach ($record['samples'] as $pair=>$handle) {
        [$d,$c] = explode('|',$pair);
        if (($department === '' || $department === $d) && ($category === '' || $category === $c)) {
            $samples[$d.'|'.$c] = $franzPilot ? 'https://franzkraler.com/products/'.rawurlencode($handle) : $handle;
        }
    }
    $tags=array_filter($record['tags'] ?? [],static function($t) use ($department,$category){return (!$department || $department===$t['dept']) && (!$category || $category===$t['cat']);});
    if ($samples || $tags || ($department === '' && $category === '')) {
        $productCount = $record['counts'][$department.'|'.$category] ?? 0;
        $productTotal += $productCount;
        $visible[] = [$record,$samples,$productCount];
    }
}
usort($visible, static function($a,$b) { return ($b[2] <=> $a[2]) ?: strcasecmp($a[0]['name'],$b[0]['name']); });
?>
<section class="brand-board fk-catalog" id="brand-boutique"><div class="fk-heading"><div><h2>Brand in catalogo</h2>
<p><?= h($subtitle) ?></p></div><div class="fk-totals"><?php if (!$mapped): ?><div><strong><?= $hasCounts ? number_format($productTotal,0,',','.') : '—' ?></strong><span><?= $franzPilot?'Prodotti online':'Prodotti documentati' ?></span></div><?php endif; ?><div><strong><?= count($visible) ?></strong><span>Voci in catalogo</span></div></div></div>
<form method="get" action="#brand-boutique">
<input type="hidden" name="tab" value="brand"><?php if ($mapped): ?><label>Cerca Brand <input type="search" name="q" value="<?= h(is_string($publicQuery['q'] ?? null) ? $publicQuery['q'] : '') ?>"></label><?php endif; ?>
<?php foreach ([['reparto','Reparto',$departments,$department],['categoria','Categoria',$categories,$category]] as [$field,$label,$options,$selected]): ?>
<label><?= h(labelBrand($label)) ?><br><select name="<?= h($field) ?>"><option value="">Tutti</option><?php foreach ($options as $option): ?><option<?= $option===$selected?' selected':'' ?>><?= h($option) ?></option><?php endforeach; ?></select></label>
<?php endforeach; ?><button>Applica filtri</button></form>

<?php if (!$visible): ?><p><?= $mapped ? 'Nessun brand documentato per questa selezione.' : 'Nessun prodotto documentato nello shop online per questa selezione.' ?></p><?php endif; ?>

<ul class="designer-grid">
<?php foreach ($visible as [$record,$samples,$productCount]): ?><li id="<?= !empty($profile['catalogo_compatto']) && preg_match('/\s+[x×]\s+/iu',$record['name']) ? 'collab-'.substr(sha1($record['name']),0,16) : (isset($record['links']['brd-002456']) ? 'gucci' : h('catalogo-'.(array_key_first($record['links']) ?: substr(sha1($record['name']),0,10)).(count($record['links'])>1?'-collab':''))) ?>">
<?php if (count($record['links'])!==1 || (preg_match('/\s+[x×]\s+/iu',$record['name']) && strcasecmp($record['name'],reset($record['links']))!==0)): ?><strong><?= h($record['name']) ?></strong><?php endif; ?>
<?php foreach ($record['links'] as $code=>$name): ?><a class="designer-name" href="<?= h($root) ?>brand/<?= rawurlencode($code) ?>/"><?= h($name) ?> ↗</a><?php endforeach; ?>
<?php if (!$mapped): ?><p class="fk-count"><strong><?= $productCount || $franzPilot ? $productCount : '—' ?></strong> <?= $franzPilot ? ($productCount===1?'prodotto online':'prodotti online') : ($productCount===1?'prodotto documentato':'prodotti documentati') ?></p><?php endif; ?>
<?php if ($samples): ?><details class="fk-breakdown"><summary>Prodotti per reparto</summary>
<table aria-label="<?= h('Prodotti per reparto di '.$record['name']) ?>"><thead><tr><td></td>
<?php foreach ($departments as $d): if ($department !== '' && $department !== $d) continue; ?><th scope="col"><?= h($d) ?></th><?php endforeach; ?>
</tr></thead><tbody>
<?php foreach ($categories as $c): if ($category !== '' && $category !== $c) continue; ?>
<tr><th scope="row"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#fk-<?= h(strtolower($c)) ?>"/></svg><span><?= h($c) ?></span></th>
<?php foreach ($departments as $d): if ($department !== '' && $department !== $d) continue;
$key = $d.'|'.$c; ?><td><?php if (isset($samples[$key])): ?>
<a href="<?= h($samples[$key]) ?>" aria-label="<?= h($record['name'].' · '.$d.' · '.$c.' · '.$record['counts'][$key].' prodotti. Apri un prodotto di esempio') ?>"><?= (int)$record['counts'][$key] ?></a>
<?php else: ?><span><?= $franzPilot?'0':'—' ?></span><?php endif; ?></td><?php endforeach; ?></tr><?php endforeach; ?>
</tbody></table></details>
<?php else: ?><?php if (!empty($record['designer'])): ?><a class="designer-source" href="<?= h($record['designer']) ?>">Fonte catalogo ↗</a><?php endif; ?><?php endif; ?>
<?php if (!empty($record['items'])): $listed=array_filter($record['items'],static function($p) use($department,$category){return (!$department || $department===$p['dept']) && (!$category || $category===$p['cat']);}); if ($listed): ?><details><summary>Articoli documentati</summary><?php foreach($listed as $p): ?><p><a href="<?= h($p['url']) ?>"><?= h($p['type'].' · '.$p['color']) ?> ↗</a><br><?= h($p['code'].' · '.number_format($p['price'],2,',','.').' €') ?></p><?php endforeach; ?></details><?php endif; endif; ?>
<?php if (!empty($record['labels']) && (count($record['labels'])>1 || strcasecmp($record['labels'][0],$record['name'])!==0)): ?><p><?= h(implode(' · ',$record['labels'])) ?></p><?php endif; ?>
<?php if ($mapped && !array_filter(array_column($record['tags'],'cat'))): ?><p>Categoria da verificare</p><?php endif; ?>
<?php if (!empty($record['tags'])): ?><details><summary>Categorie in catalogo</summary><?php foreach($record['tags'] as $label=>$tag): ?><p><a href="<?= h($tag['url']) ?>"><?php if ($mapped && $tag['cat']): ?><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><use href="#fk-<?= h(strtolower($tag['cat'])) ?>"/></svg> <?php endif; ?><?= h($label==='Altro'?'Altro ('.($profile['altro'] ?? 'Lifestyle').')':$label) ?> ↗</a></p><?php endforeach; ?></details><?php endif; ?></li><?php endforeach; ?></ul></section>
<?php } else {
$dep=in_array($publicQuery['reparto'] ?? '',$mixDepartments,true) ? $publicQuery['reparto'] : '';
$cat=in_array($publicQuery['categoria'] ?? '',$mixCategories,true) ? $publicQuery['categoria'] : '';
$selection=$mix[$dep.'|'.$cat] ?? $emptyMix;
$money=static function($amount){return number_format($amount,((float)(int)$amount===(float)$amount)?0:2,',','.').' €';};
?>
<section class="fk-catalog fk-mix"><?php $views=['globale'=>$mix['|']]; if ($dep || $cat) $views['selezione']=$selection;
foreach ($views as $scope=>$selection): ?>
<section class="mix-result" id="mix-<?= $scope ?>"><div class="mix-title"><h<?= $scope==='globale'?2:3 ?>><?= $scope==='globale'?'Brand Mix complessivo':h(implode(' · ',array_filter([$dep,$cat]))) ?></h<?= $scope==='globale'?2:3 ?>><p><?= $scope==='globale'?$subtitle:'Selezione filtrata' ?></p></div>
<div class="fk-metrics"><?php foreach ([['Brand',$selection['brands'] ?? '—'],[$franzPilot?'Prodotti online':'Prodotti documentati',$selection['products'] ?? '—'],['Prezzo mediano',$selection['median']!==null?$money($selection['median']):'—'],['Articoli ribassati',$selection['sale'] ?? '—']] as [$label,$value]): ?><div><strong><?= h((string)$value) ?></strong><?= h(labelBrand($label)) ?></div><?php endforeach; ?></div>

<?php if (!$selection['products']): ?><p><?= $hasCounts?'Nessun prodotto online rilevato per questa selezione.':'Dati di assortimento da rilevare.' ?></p><?php else: ?>
<section class="fact-box mix-prices"><h3>Fasce di prezzo</h3><p>Ogni prodotto conta una volta. I centesimi oltre soglia passano alla fascia successiva.</p>
<?php foreach ($selection['bands'] as $i=>[$n,$ex]): [$name,$range]=explode(' · ',$mix['fasce'][$i],2); $pct=100*$n/$selection['products']; ?>
<?= $ex?'<details class="mix-band"><summary>':'<div class="mix-band"><div class="mix-empty">' ?>
<span class="mix-band-name"><b><?= h($name) ?></b><small><?= h($range) ?></small></span><span class="mix-band-value"><b><?= (int)$n ?> articoli</b><small><?= number_format($pct,1,',','.') ?>%</small></span><span class="mix-track" aria-hidden="true"><i style="width:<?= round($pct,2) ?>%"></i></span>
<?php if ($ex): ?></summary><p><a href="<?= h($ex[2]) ?>">Vedi un prodotto in questa fascia ↗</a> · <?= $money($ex[0]) ?><?php if ($ex[1]>$ex[0]): ?> · Listino <?= $money($ex[1]) ?><?php endif; ?></p></details><?php else: ?></div></div><?php endif; endforeach; ?></section><?php endif; ?></section>
<?php if ($scope==='globale'): ?>
<form method="get" class="mix-filter" action="#mix-filtri" id="mix-filtri"><input type="hidden" name="tab" value="prezzi"><h3>Filtra il mix</h3>
<label>Reparto<br><select name="reparto"><option value="">Tutti</option><?php foreach ($mixDepartments as $v): ?><option<?= $v===$dep?' selected':'' ?>><?= h($v) ?></option><?php endforeach; ?></select></label>
<fieldset><legend>Categoria</legend><div class="mix-options"><?php foreach (array_merge([''],$mixCategories) as $catIcon): ?><label><input type="radio" name="categoria" value="<?= h($catIcon) ?>" <?= $catIcon===$cat?'checked':'' ?>><span><svg class="mix-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#fk-<?= h(strtolower($catIcon ?: 'tutte')) ?>"/></svg><?= h($catIcon ?: 'Tutte') ?></span></label><?php endforeach; ?></div></fieldset><button>Applica filtri</button><?php if ($dep || $cat): ?><a href="?tab=prezzi">Azzera filtri</a><?php endif; ?></form><?php endif; endforeach; ?></section>
<?php } } ?>
<?php if ($profile): ?><svg width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute"><defs>
<symbol id="fk-abbigliamento" viewBox="0 0 24 24"><path d="m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4c-1 4-7 4-8 0Z"/></symbol>
<symbol id="fk-borse" viewBox="0 0 24 24"><path d="M4.5 8h15l1 12h-17l1-12Z M8.5 9V6a3.5 3.5 0 0 1 7 0v3"/></symbol>
<symbol id="fk-scarpe" viewBox="0 0 24 24"><path d="m3 8 4 2 3-3 3 4 3 2 4 1c1 .4 2 2 2 4H2V9l1-1Z M3 15.5c5 1 13 1 18 1 M11 11l2-1 M13 13l2-1"/></symbol>
<symbol id="fk-accessori" viewBox="0 0 24 24"><path d="m2 12 2-6h16l2 6M2 12h8l-1 5H4Zm12 0h8l-2 5h-5Zm-4 1q2-2 4 0"/></symbol>
<symbol id="fk-casa" viewBox="0 0 24 24"><path d="m2 11 10-8 10 8M5 10v11h14V10M10 21v-7h4v7"/></symbol>
<symbol id="fk-viaggio" viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M9 6V3h6v3M8 7v12m8-12v12M7 21v1m10-1v1"/></symbol>
<symbol id="fk-tutte" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></symbol>
</defs></svg><?php endif; ?>
<section class="dossier-panel" aria-label="<?= h($tabs[$active]) ?>">
<?php if (in_array($active,['brand','prezzi'],true)) atlasCatalogPanel($active,$publicQuery,$root,$franzPilot,!empty($isFollie),$brandLinks,$profile); ?>
<?php if (in_array($active,['brand','prezzi'],true) && ($franzPilot || !empty($isFollie) || $mapped)): ?>
<?php elseif ($mapped && $active==='commerciale'): 
$entries=!empty($profile['catalogo_compatto']) ? compactBrandCatalog($profile['catalogo_compatto'],$brandLinks) : (!empty($profile['histores']) ? catalogoHistores($profile['histores']) : json_decode(file_get_contents(__DIR__.'/'.$profile['mapping'].'-mapping.json'),true));
$byDept=[]; $matrix=[];
foreach ($entries as $id=>$item) foreach ($item['tags'] as $tag) {
    if ($tag['dept'] !== '') $byDept[$tag['dept']][$id]=true;
    if ($tag['cat']!=='') $matrix[$tag['cat']][$tag['dept']][$id]=true;
}
?>
<section class="fk-catalog"><div class="fk-heading"><h2>Panoramica</h2><p>Brand presenti sul sito ufficiale · <?= h(voceBoutique($slug)['verifica'] ?? '11 dicembre 2026') ?></p></div>
<div class="fk-metrics"><a href="?tab=brand"><strong><?= count($entries) ?></strong>Brand</a><?php foreach ($byDept as $d=>$groupIds): ?><a href="?tab=brand&amp;reparto=<?= rawurlencode($d) ?>"><strong><?= count($groupIds) ?></strong><?= h($d==='Altro'?'Altro ('.($profile['altro'] ?? 'Lifestyle').')':$d) ?></a><?php endforeach; ?></div>
<div class="fk-table-scroll"><table><caption>Brand Per Reparto E Categoria</caption><thead><tr><th>Categoria</th><?php foreach (['Donna','Uomo','Bambino','Altro'] as $d): ?><th><?= h($d) ?></th><?php endforeach; ?></tr></thead><tbody>
<?php foreach ($profile['categorie'] as $c): ?><tr><th><?= h($c) ?></th><?php foreach (['Donna','Uomo','Bambino','Altro'] as $d): ?><td><?php if (isset($matrix[$c][$d])): ?><a href="?<?= h(http_build_query(['tab'=>'brand','reparto'=>$d,'categoria'=>$c])) ?>"><?= count($matrix[$c][$d]) ?></a><?php else: ?>—<?php endif; ?></td><?php endforeach; ?></tr><?php endforeach; ?></tbody></table></div><p>— Combinazione senza brand documentati.</p></section>
<?php elseif (!empty($isFollie) && $active==='commerciale'): 
$inventory = json_decode(file_get_contents(__DIR__.'/le-follie-catalogo.json'),true,512,JSON_THROW_ON_ERROR);
$items=$inventory['products'];
$labels=$inventory['labels'];
$departments=['Donna','Uomo','Bambino'];
$categories=['Abbigliamento','Borse','Scarpe','Accessori'];
$matrix=[];
foreach ($items as $item) {
    $key=$labels[$item['name']] ?: $item['name'];
    $matrix[$item['cat']][$item['dept']][$key]=true;
}
?>
<section class="fk-catalog"><div class="fk-heading"><h2><?= h($tabs[$active]) ?></h2>
<p>Rilevazione parziale del catalogo online · 11/12/2026. I conteggi si riferiscono agli articoli documentati, indipendentemente dal numero di taglie.</p></div>
<div class="fk-metrics"><a href="?tab=brand"><strong><?= count($labels) ?></strong>Denominazioni negli indici</a><a href="?tab=brand"><strong><?= count(array_unique(array_filter($labels))) ?></strong>Brand collegati</a><a href="?tab=prezzi"><strong><?= count($items) ?></strong>Articoli documentati</a></div>
<div class="fk-table-scroll"><table><caption>Brand con articoli documentati</caption><thead><tr><th>Categoria</th><?php foreach($departments as $d): ?><th><?= h($d) ?></th><?php endforeach; ?></tr></thead><tbody><?php foreach($categories as $c): ?><tr><th><?= h($c) ?></th><?php foreach($departments as $d): $n=count($matrix[$c][$d] ?? []); ?><td><?php if ($n): ?><a href="?<?= h(http_build_query(['tab'=>'brand','reparto'=>$d,'categoria'=>$c])) ?>"><?= $n ?></a><?php else: ?>—<?php endif; ?></td><?php endforeach; ?></tr><?php endforeach; ?></tbody></table></div>
<p class="fine">Il trattino indica che mancano articoli verificati per quella combinazione.</p>
<p><a href="https://www.lefollieshop.com/it/indice-brand/i-0-0-0/">Indice di stagione ↗</a> · <a href="https://www.lefollieshop.com/it/indice-brand/i-1-0-1/">Indice saldi ↗</a></p></section>
<?php elseif ($franzPilot && $active !== 'brand'):
$info=json_decode(file_get_contents(__DIR__.'/franz-kraler-profilo.json'),true);
$mixDepartments=['Donna','Uomo','Bambino'];
$mixCategories=['Abbigliamento','Borse','Scarpe','Accessori','Casa','Viaggio'];
if ($active!=='sedi') $mix=json_decode(file_get_contents(__DIR__.'/franz-kraler-mix.json'),true);
if ($active==='commerciale'):
$catalog=catalogoFranz();
$productTotal=0; $withProducts=0;
foreach ($catalog as $item) { $count=(int)($item['counts']['|'] ?? 0); $productTotal+=$count; if ($count>0) $withProducts++; }
?>
<h2>Panoramica</h2><p>Boutique a Cortina d’Ampezzo, Dobbiaco e Bolzano. Assortimento online verificato l’11 dicembre 2026.</p>
<div class="fk-metrics"><?php foreach ([['brand',number_format($productTotal,0,',','.'),'Prodotti online'],['brand',$withProducts,'Brand con prodotti'],['sedi',array_sum(array_map('count',$info['cities'])),'Sedi sul sito ufficiale']] as [$target,$value,$label]): ?>
<a href="?tab=<?= h($target) ?>"><strong><?= h((string)$value) ?></strong><?= h(labelBrand($label)) ?> ↗</a><?php endforeach; ?></div>
<p>Altre <?= count($catalog)-$withProducts ?> voci figurano nell’indice designer.</p>
<section class="fact-box fk-overmix"><h2>Brand per reparto e categoria</h2>
<p>Numero di brand con prodotti online. Seleziona un conteggio per vedere articoli e prezzi.</p>
<div class="fk-table-scroll"><table><thead><tr><th scope="col">Categoria</th><?php foreach (array_merge($mixDepartments,['']) as $dep): ?><th scope="col"><?= h($dep ?: 'Totale') ?></th><?php endforeach; ?></tr></thead><tbody>
<?php foreach (array_merge([''],$mixCategories) as $cat): ?><tr><th scope="row"><svg class="mix-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#fk-<?= h(strtolower($cat ?: 'tutte')) ?>"/></svg><?= h($cat ?: 'Tutte') ?></th><?php foreach (array_merge($mixDepartments,['']) as $dep): $n=$mix[$dep.'|'.$cat]['brands']; ?><td><?php if ($n): ?><a href="?<?= h(http_build_query(['tab'=>'prezzi','reparto'=>$dep,'categoria'=>$cat])) ?>" aria-label="<?= h(($dep ?: 'Tutti i reparti').' · '.($cat ?: 'Tutte le categorie').' · '.$n.' brand') ?>"><?= $n ?></a><?php else: ?>0<?php endif; ?></td><?php endforeach; ?></tr><?php endforeach; ?></tbody></table></div>
<p class="verification">Ogni brand conta una volta nel totale e può comparire in più reparti o categorie.</p></section>
<details class="fact-box fk-sources"><summary>Fonti e link</summary><p><a href="https://franzkraler.com/en-eu/pages/designer">Indice designer ↗</a> · <a href="https://franzkraler.com/pages/stores">Sedi ufficiali ↗</a> · <a href="https://www.camerabuyer.it/en/stores/franz-kraler">Camera Buyer Italia ↗</a></p></details>
<?php elseif ($active==='sedi'): ?>
<h2>Sedi</h2><p>Cinque indirizzi pubblicati da Franz Kraler · <a href="https://franzkraler.com/pages/stores">Elenco ufficiale ↗</a></p>
<?php foreach ($info['cities'] as $place=>$branches): ?><section class="branch-list"><h3><?= h($place) ?></h3><ul><?php foreach ($branches as [$format,$address,$path]): ?><li><strong><?= h($format) ?></strong><p><?= h($address) ?></p><div><a href="<?= h('https://franzkraler.com/pages/franz-kraler-store-'.$path) ?>">Scheda ufficiale ↗</a><a href="<?= h('https://www.google.com/maps/search/?api=1&query='.rawurlencode($address.' '.$place)) ?>">Mappa ↗</a></div></li><?php endforeach; ?></ul></section><?php endforeach; ?>
<details class="fact-box fk-sources"><summary>Segnalazioni Camera Buyer da verificare</summary><p>Cortina, Corso Italia 76–78 · Franz Kraler – Louis Vuitton. Operatività da verificare.</p><p>Cortina, Corso Italia 107 · Camera Buyer indica Dior. Franz Kraler presenta lo stesso indirizzo come Franz Kraler x BOGNER.</p><a href="https://www.camerabuyer.it/en/stores/franz-kraler">Scheda Camera Buyer ↗</a></details>
<?php endif; else: ?>
<?php if ($active === 'sedi' && $locations): ?>
<section class="branch-list"><div class="branch-heading"><h2>Punti vendita</h2>
<?php if ($locationSource): ?><a href="<?= h($locationSource) ?>">Fonte delle sedi ↗</a><?php endif; ?></div>
<ul><?php foreach ($locations as [$heading,$address,$url]): ?><li>
<?php if ($heading): ?><h3><?= h($heading) ?></h3><?php endif; ?><p><?= h($address) ?></p>
<div><a href="<?= h('https://www.google.com/maps/search/?api=1&query='.rawurlencode($address)) ?>">Apri mappa ↗</a>
<?php if ($url && $url !== $canonical): ?><a href="<?= h($url) ?>">Scheda sede →</a><?php endif; ?></div></li><?php endforeach; ?></ul></section>
<?php endif; ?>
<?php if ($active === 'bilanci'):
$archive = json_decode(file_get_contents(__DIR__.'/bilanci.json'),true);
$verified = $archive['identita_verificate'][$slug] ?? null;
$iso = strtoupper(trim($country ?? ($verified['paese'] ?? '')));
$vat = strtoupper(preg_replace('/[.\s-]+/', '', (string)($row['partita_iva'] ?? '')));
if ($iso && substr($vat,0,2) === $iso) $vat = substr($vat,2);
$key = $vat !== '' && preg_match('/^[A-Z]{2}$/D',$iso) ? hash('sha256',$iso.':'.$vat) : '';
$conflict = $verified && $iso !== '' && $verified['paese'] !== $iso;
$registryMismatch = !$conflict && $verified && $key !== '' && $key !== $verified['chiave'];
// L'identità riscontrata sul sito del retailer prevale sull'anagrafica storica dello stesso Paese.
if ($verified && !$conflict) $key = $verified['chiave'];
$entity = $conflict ? null : ($archive['societa'][$key] ?? null);
$identified = $entity !== null;
if (!$identified && !$conflict && $iso === 'IT' && preg_match('/^\d{11}$/D',$vat)
    && trim((string)($row['ragione_sociale'] ?? '')) !== '' && count(array_unique(str_split($vat))) > 1) {
    $sum = 0;
    for ($i=0; $i<11; $i++) {
        $digit = (int)$vat[$i];
        if ($i % 2 === 1) $digit = $digit < 5 ? $digit*2 : $digit*2-9;
        $sum += $digit;
    }
    $identified = $sum % 10 === 0;
}
$years = $entity['esercizi'] ?? [];
$state = $years ? 'Bilancio disponibile' : ($identified ? 'Società identificata · bilancio da reperire' : 'Società da identificare');
?>
<section class="fact-box"><h2>Fatturato e bilanci</h2><p class="financial-status"><strong><?= h($state) ?></strong></p>
<?php if ($registryMismatch): ?><p class="meta">Gestore verificato sulla <a href="<?= h($verified['fonte']) ?>">fonte del retailer</a>. Anagrafica storica da riallineare.</p><?php endif; ?>
<?php if ($years): ?><p><strong><?= h($entity['nome']) ?></strong> · Valori complessivi della società per esercizio. La ripartizione per punto vendita è da verificare.</p>
<div class="financial-scroll"><table class="retailers"><thead><tr><th>Esercizio</th><th>Fatturato</th><th>Utile netto</th><th>Fonte</th></tr></thead><tbody>
<?php foreach ($years as [$year,$sales,$profit,$url]): ?><tr><th scope="row"><?= h($year) ?></th><td><?= euroBilancio($sales) ?></td><td><?= euroBilancio($profit) ?></td><td><a href="<?= h($url) ?>">Dati <?= h($year) ?> ↗</a></td></tr><?php endforeach; ?>
</tbody></table></div><p class="meta">Valori da repertori pubblici. Bilancio integrale depositato da acquisire.</p>
<?php else: ?><p><?= $identified ? 'Identità fiscale associata. Nessun esercizio documentato in archivio.' : ($conflict ? 'I dati fiscali delle fonti richiedono un controllo.' : 'Occorre confermare l’identità fiscale del gestore.') ?></p><?php endif; ?></section><?php endif; ?>
<?php if ($active==='brand'): ?>
<?php
$mapping = json_decode(file_get_contents(__DIR__ . '/mappatura.json'), true);
$entry = $mapping[$slug] ?? [];
$mode = $brandLinks ? ($entry['mode'] ?? 'Fonte ufficiale del retailer') : 'Catalogo ufficiale da verificare';
if (isset($brandLinks['Elenco designer del retailer']) || isset($brandLinks['Marchi con prodotti documentati'])) {
    $mode = 'Assortimento documentato dal retailer';
} elseif (isset($brandLinks['Marchi segnalati da guide di settore'])) {
    $mode = 'Marchi segnalati da fonti di settore';
}
?>
<section class="fact-box full"><h2>Mappatura dell’assortimento</h2><p><strong><?= h(labelBrand($mode)) ?></strong></p>
<?php if (!empty($entry['note'])): ?><p><?= brandText($entry['note'],$linkedNames,$root) ?></p><?php endif; ?>
<?php if (!empty($entry['url'])): ?><p><a href="<?= h($entry['url']) ?>"><?= h($entry['label']) ?> ↗</a></p><?php endif; ?>
<?php foreach (($entry['mentions'] ?? []) as $match): ?><p>Brand già censiti il cui nome compare nella fonte consultata il 10/12/2026: <?= (int)$match['count'] ?> · <a href="<?= h($match['url']) ?>"><?= h($match['scope']) ?></a></p><?php endforeach; ?>

<?php if (!empty($entry['review'])): ?><p class="meta">Fonti consultabili al 10/12/2026 · <?= (int)$entry['review'] ?></p><?php endif; ?>
</section>
<?php if ($group): ?><p class="group-link"><a href="<?= h($root . 'marchi/?gruppo=' . rawurlencode($group)) ?>">Consulta i brand di <?= h($group) ?></a></p><?php endif; ?>
<?php endif; ?><div class="fact-grid"><?php if ($details): ?><section class="fact-box full"><h2><?= h($tabs[$active]) ?></h2><dl>
<?php foreach ($details as [$field,$value,$source]): ?><dt><strong><?= h(labelBrand($field)) ?></strong></dt><dd><?= brandText($value,$linkedNames,$root) ?><?php if ($source): ?> · <a href="<?= h($source) ?>">Fonte</a><?php endif; ?></dd><?php endforeach; ?>
</dl></section><?php endif; ?>
<?php if ($active === 'commerciale'): ?><?php foreach (['categorie'=>'Categorie','canali'=>'Canali'] as $key=>$label): if (empty($profile[$key])) continue; ?>
<section class="fact-box"><h2><?= h(labelBrand($label)) ?></h2><ul class="tags"><?php foreach ($profile[$key] as $v): ?><li><?= h($v) ?></li><?php endforeach; ?></ul></section>
<?php endforeach; ?>
<?php endif; ?><?php foreach ($profile['fatti'] as [$label,$value]):
    if (tabCampo($label) !== $active || ($locations && $label === 'Sedi pubblicate da Camera Buyer Italia')) continue;
    $section = preg_replace('/ \([0-9]+\)$/', '', $label);
    if (isset($brandLinks[$section]) || ($section === 'Marchi nel catalogo del negozio' &&
        (isset($brandLinks['Marchi con prodotti documentati']) || isset($brandLinks['Elenco designer del retailer'])))) continue; ?>
<section class="fact-box"><h2><?= h(labelBrand($label)) ?></h2><p><?php
$localCodes = ['JP'=>'JPY','CN'=>'CNY','US'=>'USD','CA'=>'CAD','AU'=>'AUD','HK'=>'HKD','NZ'=>'NZD','SG'=>'SGD','GB'=>'GBP','TR'=>'TRY','CH'=>'CHF'];
$local = $localCodes[$country ?? ''] ?? '';
$symbols = ['¥'=>in_array($local,['JPY','CNY'],true)?$local:'','£'=>'GBP','₺'=>'TRY','$'=>in_array($local,['USD','CAD','AUD','HKD','NZD','SGD'],true)?$local:''];
$unit = '(?:JPY|CHF|GBP|USD|TRY|CNY|CAD|AUD|HKD|NZD|SGD|SEK|NOK|DKK|PLN|CZK|HUF|INR|BRL|MXN|ZAR|KRW|THB|IDR|ILS|RON|MYR|PHP|ISK|[¥£₺$])';
$amount = '[0-9]+(?:[.,][0-9]+)*';
$pattern = '~(?<![\pL\pN])('.$unit.')\s*('.$amount.')|('.$amount.')\s*('.$unit.')(?![\pL\pN])~u';
preg_match_all($pattern,$value,$hits,PREG_SET_ORDER|PREG_OFFSET_CAPTURE);
$offset = 0;
$converted = false;
foreach ($hits as $hit) {
    [$original,$start] = $hit[0];
    echo brandText(substr($value,$offset,$start-$offset),$linkedNames,$root);
    $prefix = $hit[1][1] >= 0;
    $symbol = $prefix ? $hit[1][0] : $hit[4][0];
    $code = $symbols[$symbol] ?? $symbol;
    $number = $prefix ? $hit[2][0] : $hit[3][0];
    require_once __DIR__ . '/cambi.inc.php';
    $fx = $fx ?? cambiEuro();
    if (isset($fx['rates'][$code])) {
        $plain = preg_replace('/[.,](?=\d{3}(?:[.,]|$))/','',$number);
        $eur = (float)str_replace(',','.',$plain) / $fx['rates'][$code];
        echo '<strong>'.number_format($eur,2,',','.').' €</strong> ('.h($number.' '.$code).')';
        $converted = true;
    } else echo h($original);
    $offset = $start + strlen($original);
}
echo brandText(substr($value,$offset),$linkedNames,$root);
if ($converted) echo '</p><p class="meta"><a href="https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml">Cambio BCE del '.h(date('d/m/Y',strtotime($fx['date']))).'</a>';
?></p></section>
<?php endforeach; ?>
<?php if (in_array($active,['prezzi','sedi'],true) && !($active === 'sedi' && $locations) && !$details && !array_filter($profile['fatti'],static function($v) use ($active){return tabCampo($v[0])===$active;})): ?>
<p class="empty-box"><?= $active==='prezzi' ? 'Prezzi retail da verificare sul sito della boutique.' : 'Indirizzi, orari e recensioni da verificare.' ?></p><?php endif; ?>
</div><?php if ($active === 'commerciale'): ?><?php if ($profile['fonti']): ?><section class="source-box"><div><h2>Fonti e link</h2>
<?php if (!empty($profile['data'])): ?><p>Ricerca del <time datetime="<?= h($profile['data']) ?>"><?= h(implode('/',array_reverse(explode('-',$profile['data'])))) ?></time></p><?php endif; ?></div><div class="source-links">
<?php foreach ($profile['fonti'] as [$label,$url]): if (parse_url($url, PHP_URL_SCHEME) !== 'https') continue; ?>
<a href="<?= h($url) ?>" target="_blank" rel="noopener"><?= h(labelBrand($label)) ?> ↗</a>
<?php endforeach; ?></div></section><?php endif; ?>
<?php endif; endif; ?></section><?php endif; ?></main>
<footer><div class="wrap foot"><b>MILK ATLAS</b><span>Osservatorio della distribuzione moda</span></div></footer>
</body></html>
