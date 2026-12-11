<?php
declare(strict_types=1);
require_once __DIR__.'/../api/connection.php';
function h($value): string {return htmlspecialchars((string)$value,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
function linkFiera($slug,$id=null): string {return './?'.http_build_query(array_filter(['fiera'=>$slug,'edizione'=>$id]));}
function periodo($e): string {return date('d/m/Y',strtotime($e['dal'])).' – '.date('d/m/Y',strtotime($e['al']));}
$slug=$_GET['fiera']??''; $id=$_GET['edizione']??''; $q=$_GET['q']??'';
$fiera=null; $ed=null; $error=''; $fiere=[]; $edizioni=[]; $brands=[];
try {
    if (!is_string($slug)||!is_string($id)||!is_string($q)||strlen($q)>400) throw new InvalidArgumentException();
    $db=connection();
    if ($slug==='') {
        $st=$db->prepare("SELECT f.slug,f.nome,GROUP_CONCAT(DISTINCT e.citta ORDER BY e.citta SEPARATOR ', ') citta,COUNT(*) edizioni FROM milk_atlas_fiere f JOIN milk_atlas_fiere_edizioni e ON e.fiera=f.slug WHERE LOCATE(?, f.nome)>0 OR EXISTS (SELECT 1 FROM milk_atlas_fiere_edizioni x WHERE x.fiera=f.slug AND LOCATE(?, x.citta)>0) GROUP BY f.slug,f.nome ORDER BY f.nome");
        $st->execute([$q,$q]); $fiere=$st->fetchAll();
    } else {
        $st=$db->prepare('SELECT * FROM milk_atlas_fiere WHERE slug=?');$st->execute([$slug]);$fiera=$st->fetch();
        if (!$fiera) throw new OutOfBoundsException();
        $st=$db->prepare('SELECT e.*,(SELECT COUNT(*) FROM milk_atlas_fiere_brand b WHERE b.edizione_id=e.id) marchi FROM milk_atlas_fiere_edizioni e WHERE fiera=? ORDER BY (catalogo IS NOT NULL) DESC,dal DESC');
        $st->execute([$slug]);$edizioni=$st->fetchAll();
        foreach ($edizioni as $e) {if ($id===''||$id===$e['id']) {$ed=$e;break;}}
        if (!$ed) throw new OutOfBoundsException();
        $st=$db->prepare('SELECT b.brand_id,b.nome,r.espositore,r.padiglione,r.stand FROM milk_atlas_fiere_brand r JOIN milk_atlas_brand b ON b.brand_id=r.brand_id WHERE r.edizione_id=? AND (LOCATE(?,b.nome COLLATE utf8mb4_unicode_ci)>0 OR LOCATE(?,r.nome_catalogo)>0) ORDER BY b.nome COLLATE utf8mb4_unicode_ci');
        $st->execute([$ed['id'],$q,$q]);$brands=$st->fetchAll();
    }
} catch (InvalidArgumentException $e) {http_response_code(400);$error='Ricerca non valida.';}
catch (OutOfBoundsException $e) {http_response_code(404);$error='Fiera o edizione non trovata.';}
catch (Throwable $e) {http_response_code(503);$error='Archivio temporaneamente non disponibile.';}
header('Cache-Control: no-cache, must-revalidate');
$fontiCatalogo=json_decode(file_get_contents(__DIR__.'/cataloghi.json'),true);
$title=$fiera['nome']??'Fiere';
?>
<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title><?=h($title)?> · Milk Atlas</title><link rel="icon" href="../logo.webp"><link rel="stylesheet" href="../stile.css"><script defer src="../iniziali.js?v=1"></script></head><body>
<a class="skip" href="#contenuto">Vai al contenuto</a><header><div class="wrap mast"><a class="brand" href="../">MILK<span> ATLAS</span></a><nav aria-label="Navigazione principale"><a href="../">Atlante</a><a href="../negozi/">Boutique</a><a href="../brand/">Brand</a><a href="./" aria-current="page">Fiere</a><a href="../territori/">Territori</a></nav></div></header>
<main id="contenuto"><div class="wrap intro"><?php if ($slug):?><a href="./">← Tutte le fiere</a><?php endif;?><h1><?=h($title)?></h1></div><section class="wrap section compact">
<?php if ($error):?><p role="alert"><?=h($error)?></p>
<?php elseif ($ed):?><nav aria-label="Edizioni"><strong>Edizioni</strong><?php foreach ($edizioni as $e):?> · <a href="<?=h(linkFiera($slug,$e['id']))?>" <?=$ed['id']===$e['id']?'aria-current="page"':''?>><?=h(periodo($e))?></a><?php endforeach;?></nav>
<h2><?=h($ed['citta'])?> · <?=h(periodo($ed))?></h2><p><?=h($ed['collezione'])?> <a href="<?=h($ed['fonte'])?>"><?= $ed['catalogo']?'Catalogo ufficiale':'Scheda ModemOnline'?> ↗</a></p>
<?php if ($ed['marchi']):?><h2><?=intval($ed['marchi'])?> brand censiti</h2><form class="filters"><input type="hidden" name="fiera" value="<?=h($slug)?>"><input type="hidden" name="edizione" value="<?=h($ed['id'])?>"><label>Cerca un brand<input type="search" name="q" value="<?=h($q)?>"></label><button class="btn">Cerca</button></form>
<?php if (!$brands):?><p>Nessun brand trovato.</p><?php endif;?><div class="brand-grid"><?php foreach ($brands as $b):?><article class="brand-entry"><h3><a href="../brand/<?=h(strtolower($b['brand_id']))?>/"><?=h($b['nome'])?></a></h3><?php if ($b['espositore']):?><p>Espositore · <?=h($b['espositore'])?></p><?php endif;?><?php if ($b['stand']):?><p>Pad. <?=h($b['padiglione'])?> · Stand <?=h($b['stand'])?></p><?php endif;?></article><?php endforeach;?></div>
<?php else:?><p>Nessuna partecipazione ancora censita per questa edizione.</p><?php endif;?>
<?php if (!empty($fontiCatalogo[$slug])):?><section aria-label="Cataloghi della manifestazione"><h2>Cataloghi e archivi della fiera</h2><p>Ogni fonte si riferisce alla stagione indicata dall’organizzatore o dall’archivio.</p><ul><?php foreach ($fontiCatalogo[$slug] as $documento):?><li><a href="<?=h($documento['url'])?>"><?=h($documento['titolo'])?> ↗</a></li><?php endforeach;?></ul>
<?php if ($slug==='tranoi-paris'):?><p><strong>Tranoï Homme · gennaio 2007.</strong> La guida Modem documenta, tra gli altri, Annapurna e Backlash al salone di Parigi.</p><?php endif;?></section><?php endif;?>
<?php else:?><form class="filters"><label>Cerca per fiera o città<input type="search" name="q" value="<?=h($q)?>"></label><button class="btn">Cerca</button></form><p><?=count($fiere)?> manifestazioni</p><div class="brand-grid"><?php foreach ($fiere as $f):?><article class="brand-entry"><h2><a href="<?=h(linkFiera($f['slug']))?>"><?=h($f['nome'])?></a></h2><p><?=h($f['citta'])?> · <?=intval($f['edizioni'])?> <?=intval($f['edizioni'])===1?'edizione':'edizioni'?><?=isset($fontiCatalogo[$f['slug']])?' · Cataloghi e archivi':''?></p></article><?php endforeach;?></div><?php endif;?></section></main></body></html>
