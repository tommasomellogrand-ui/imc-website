<?php
function cambiEuro(): array {
    $backup = json_decode(file_get_contents(__DIR__ . '/cambi.json'), true);
    $cache = sys_get_temp_dir() . '/milkatlas-ecb-' . substr(hash('sha256', __DIR__),0,12) . '.json';
    $stored = is_file($cache) ? json_decode((string)@file_get_contents($cache), true) : null;
    $last = is_array($stored) && !empty($stored['rates']) && $stored['date'] >= $backup['date'] ? $stored : $backup;
    if (is_file($cache) && filemtime($cache) > time()-900) return $last;
    $raw = @file_get_contents('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', false, stream_context_create(['http'=>['timeout'=>3]]));
    if ($raw && function_exists('simplexml_load_string')) {
        $xml = @simplexml_load_string($raw, 'SimpleXMLElement', LIBXML_NONET);
        $days = $xml ? $xml->xpath('//*[@time]') : [];
        if ($days && (string)$days[0]['time'] >= $last['date']) {
            $rates = [];
            foreach ($days[0]->xpath('./*[@currency]') as $node) {
                if ((float)$node['rate'] > 0) $rates[(string)$node['currency']] = (float)$node['rate'];
            }
            if (isset($rates['JPY'],$rates['USD'])) $last = ['date'=>(string)$days[0]['time'],'rates'=>$rates];
        }
    }
    $tmp = tempnam(sys_get_temp_dir(),'atlasfx');
    if ($tmp && file_put_contents($tmp,json_encode($last)) !== false) rename($tmp,$cache);
    return $last;
}
