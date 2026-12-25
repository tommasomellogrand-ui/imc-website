<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet');
header('Cache-Control: no-store, private, max-age=0');
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
function deny(int $status) {
    http_response_code($status);
    echo '{}';
    exit;
}
function calendarFor(array $data, DateTimeImmutable $now): array {
    $day = new DateTimeImmutable('2027-01-01 00:00:00',new DateTimeZone('Europe/Rome'));
    $result = ['intro'=>$data['intro'],'to'=>$data['to'],'from'=>$data['from'],'now'=>$now->getTimestamp(),'dates'=>[],'opened'=>[]];
    foreach($data['letters'] as $letter){
        $result['dates'][]=$day->getTimestamp();
        if($day <= $now) $result['opened'][]=$letter;
        $day=$day->modify('+1 week');
    }
    return $result;
}
if(isset($_GET['api'])){
    header('Content-Type: application/json; charset=utf-8');
    $code=$_POST['invite']??'';
    if(!is_string($code)||strlen($code)!==43) deny(403);
    $photo = $_GET['api'] === 'photo';
    $box=json_decode(file_get_contents(__DIR__.($photo ? '/photo.bin' : '/letters.bin')),true);
    if(!is_array($box)||count($box)!==5) deny(503);
    if(!hash_equals($box[0],hash('sha256',$code))) deny(403);
    $private=explode("\n",file_get_contents(__DIR__.'/safe-key.php'),2)[1];
    if(!openssl_private_decrypt(base64_decode($box[1]),$key,$private,OPENSSL_PKCS1_OAEP_PADDING)) deny(503);
    $raw=openssl_decrypt(base64_decode($box[3]),'aes-256-gcm',$key,OPENSSL_RAW_DATA,base64_decode($box[2]),base64_decode($box[4]),$box[0]);
    if($raw===false) deny(503);
    if($photo){
        header('Content-Type: image/jpeg');
        echo $raw;
        exit;
    }
    $data=json_decode($raw,true);
    if(count($data['letters']??[])!==52) deny(503);
    echo json_encode(calendarFor($data,new DateTimeImmutable('now')),JSON_UNESCAPED_UNICODE);
    exit;
}
?>
<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#10172e">
<meta name="robots" content="noindex,nofollow">
<title>PS: I Love You</title>
<link rel="preload" as="font" type="font/woff2" crossorigin href="italic.woff2">
<link rel="stylesheet" href="style.css?v=2">
<script src="app.js?v=2" defer></script>
</head>
<body>
<div class="sky" aria-hidden="true"><div id="stars"></div><div class="moon"></div></div>
<header>
<div class="brand"><svg viewBox="0 0 32 25" aria-hidden="true"><rect x="1" y="2" width="30" height="21" rx="3"/><path d="M2 4l14 11L30 4M2 22l10-10m18 10L20 12"/></svg>PS: I Love You</div>
<button id="archive" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v15H3zM3 10h18M8 3v4m8-4v4M8 15h1m3 0h1m3 0h1"/></svg>Le 52 lettere</button>
</header>
<main>
<div class="kicker">Un anno insieme <b>✦</b> 2027</div>
<h1 id="title">Per te</h1>
<p id="lead">Un invito per ogni venerdì dell’anno.</p>
<div id="keepsake">
<button id="portrait" hidden aria-label="Ingrandisci la nostra foto"><img id="photo" alt="Noi tre insieme"></button>
<button class="paper" id="envelope" aria-label="Leggi la dedica" disabled>
<span class="side"></span><span class="bottom"></span><span class="flap"></span>
<span class="wax"><span>♥</span></span>
</button>
</div>
<section id="info" aria-live="polite">
<p id="message">Sto preparando le buste…</p>
<button class="cta" id="action" hidden>Apri la lettera</button>
</section>
<div id="clock" hidden aria-label="Tempo all’apertura"><div><strong>00</strong>giorni</div><i>:</i><div><strong>00</strong>ore</div><i>:</i><div><strong>00</strong>minuti</div><i>:</i><div><strong>00</strong>secondi</div></div>
<button id="dedication" hidden>Leggi la dedica</button>
<noscript>Attiva JavaScript per aprire il tuo invito.</noscript>
</main>
<dialog id="modal" aria-labelledby="heading"><div class="sheet"><div class="top"><small id="label"></small><button aria-label="Chiudi" id="close">×</button></div><h2 id="heading" tabindex="-1"></h2><div id="content"></div></div></dialog>
</body></html>
