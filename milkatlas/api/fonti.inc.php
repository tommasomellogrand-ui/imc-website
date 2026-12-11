<?php
function voceBoutique($slug): array {
    static $ammesse;
    if ($ammesse === null) {
        $stati = json_decode(file_get_contents(__DIR__.'/../negozi/stati-boutique.json'),true);
        $ammesse = array_column(array_merge($stati['analizzate'] ?? [],$stati['certificate'] ?? []),null,'slug');
    }
    return is_string($slug) ? ($ammesse[$slug] ?? []) : [];
}

function boutiqueConBrand($slug): bool {
    return (bool)voceBoutique($slug);
}
function catalogoHistores($slug): array {
    static $cataloghi = [];
    if ((voceBoutique($slug)['rete'] ?? '') !== 'Histores') return [];
    if (!isset($cataloghi[$slug])) {
        $path = __DIR__.'/../negozi/histores/'.$slug.'.json';
        $cataloghi[$slug] = json_decode(file_get_contents($path),true) ?? [];
    }
    return $cataloghi[$slug];
}
function fonteRetailer($slug,$url): bool {
    static $canali;
    if ($canali === null) $canali = json_decode(file_get_contents(__DIR__.'/../negozi/canali-ufficiali.json'),true);
    if (!is_string($url) || parse_url($url,PHP_URL_SCHEME) !== 'https') return false;
    $host = preg_replace('/^www\./','',strtolower((string)parse_url($url,PHP_URL_HOST)));
    if (in_array($host,['instagram.com','facebook.com'],true)) {
        $path = trim((string)parse_url($url,PHP_URL_PATH),'/');
        $host .= '/' . explode('/',$path)[0];
    }
    return in_array($host,$canali[$slug] ?? [],true);
}
function datiRetailer($slug,array $profilo): array {
    if ($slug==='suit-lecce' && boutiqueConBrand($slug)) {
        $profilo['nome']='Suit';
        $profilo['mapping']='suit';
        $profilo['altro']='Unisex';
        $profilo['stato']='Boutique Analizzata';
        $profilo['categorie']=['Abbigliamento','Borse','Scarpe','Accessori'];
        $profilo['fonti'][]=['Designer Donna','https://suitnegozi.com/pages/designer-donna'];
        $profilo['fonti'][]=['Designer Uomo','https://suitnegozi.com/pages/designer-uomo'];
    }
    if ((voceBoutique($slug)['rete'] ?? '')==='Histores') {
        $profilo['histores']=$slug;
        $profilo['stato']='Boutique Analizzata · Histores';
        $profilo['altro']='Unisex / Altro';
        $profilo['categorie']=voceBoutique($slug)['categorie'];
    }
    if ((voceBoutique($slug)['rete'] ?? '') === 'Camera Buyer') {
        $profilo['camera_buyer'] = $slug;
        $profilo['stato'] = 'Boutique Analizzata · Camera Buyer';
        $profilo['categorie'] = [];
        $profilo['altro'] = 'Unisex';
    }
    $exclude=['Marchi storici','Marchi segnalati','Marchi nel catalogo','Marchi elencati','Pista documentata','Marketplace'];
    $profilo['fatti']=array_values(array_filter($profilo['fatti'] ?? [],static function($fact) use($exclude,$slug) {
        if (!boutiqueConBrand($slug) && preg_match('/brand|marchi|designer/i',$fact[0])) return false;
        foreach ($exclude as $start) if (strpos($fact[0],$start)===0) return false;
        return true;
    }));
    $profilo['fonti']=array_values(array_filter($profilo['fonti'] ?? [], static function($source) use($slug) {
        return fonteRetailer($slug,$source[1]) || !preg_match('/marchi|designer|guida di settore|scheda marchio/i',$source[0]);
    }));
    return $profilo;
}
