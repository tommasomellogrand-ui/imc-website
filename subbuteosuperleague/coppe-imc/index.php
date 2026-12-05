<?php
$cups = [
    'u21-premier' => ['IMC005|IMC|risingstarsleague|premier', 'Rising Stars Premier'],
    'u21-challenger' => ['IMC005|IMC|risingstarsleague|challenger', 'Rising Stars Challenger'],
    'u18' => ['IMC005|IMC|nextgenleague|premier', 'Next Gen'],
    'club-world-cup' => ['IMC005|IMC|clubworldcup', 'Club World Cup'],
];
$pool = ($_GET['pool'] ?? 'premier') === 'challenger' ? 'challenger' : 'premier';
$selected = match ($league ?? null) {
    'cup' => 'club-world-cup',
    'u18' => 'u18',
    'u21' => 'u21-'.$pool,
    default => $_GET['coppa'] ?? 'u21-premier',
};
if (in_array($selected, ['u18-premier', 'u18-challenger'], true)) $selected = 'u18';
if (!is_string($selected) || !isset($cups[$selected])) { http_response_code(404); exit('Competizione sconosciuta'); }
[$key, $title] = $cups[$selected];
$league = substr($selected, 0, 3);
$routes = ['u21'=>'rising-stars-league','u18'=>'next-gen-league','clu'=>'club-world-cup'];
$route = '/subbuteosuperleague/'.$routes[$league].'/';

?>
<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title><?= $title ?> · Subbuteo Super League</title>
<link rel="stylesheet" href="/subbuteosuperleague/managers/style.css"><link rel="stylesheet" href="/roadtohistory/imc-cups/cup.css"><link rel="stylesheet" href="/site-assets/css/imc-ivory.css">
<style>.cup-wrap{--accent:#103e30}.cup-world-nav{display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0}.cup-world-nav a{padding:.5rem;color:#103e30}.cup-world-nav [aria-current]{background:#103e30;color:white}.cup-wrap h1{font-size:clamp(1.4rem,4vw,2.6rem)}.cup-banner{width:100%;height:auto}</style>
<script defer src="/roadtohistory/imc-cups/cup-model.js?v=1"></script><script defer src="/subbuteosuperleague/coppe-imc/cup.js?v=matchday2"></script><link rel="stylesheet" href="/roadtohistory/imc-cups/matchday.css"><script defer src="/site-assets/js/site-changes.js"></script></head><body data-competition="<?= $key ?>" style="--accent:#103e30">
<header class="top"><div class="wrap top-inner"><a class="brand" href="/subbuteosuperleague/" aria-label="Subbuteo Super League, home"><img src="/site-assets/images/imc-logo.png" alt="IMC"><span>SUBBUTEO SUPER LEAGUE<small>ITALIAN MASTERS CLUB</small></span></a><div class="top-links"><a class="desktop" href="/">IMC ↗</a><details class="menu"><summary aria-label="Apri menu">☰</summary><nav aria-label="Menu Subbuteo Super League"><a href="/subbuteosuperleague/">Home</a><a href="/subbuteosuperleague/competitions/">Competizioni</a><a href="/subbuteosuperleague/clubs/">Clubs</a><a href="/subbuteosuperleague/nations/">Nations</a><a href="/subbuteosuperleague/managers/">Manager</a><a href="/subbuteosuperleague/transfers/">Mercato</a><a href="/subbuteosuperleague/playercodex/">Player Codex</a><a href="/subbuteosuperleague/trophyroom/">Trophy Room</a><a href="/subbuteosuperleague/risingstarsleague/">Rising Stars League</a><a href="/">Torna a IMC ↗</a><a href="/clubhouse/">Club House ↗</a></nav></details></div></div></header><main class="cup-wrap"><a href="/subbuteosuperleague/competitions/">← Competizioni</a><img class="cup-banner" src="/subbuteosuperleague/cover-imc005.webp" alt="Subbuteo Super League"><h1><?= $title ?></h1><?php if ($league === 'u21'): ?><a href="<?= $route ?>club/">Club · Rose e acquisti</a><?php endif ?><div class="cup-context"><label><span class="sr-only">Stagione</span><select id="cup-season"><option>Caricamento…</option></select></label><span id="cup-phase" aria-live="polite"></span></div><nav class="cup-tabs" aria-label="Sezioni della competizione"><button data-main-tab="overview" aria-pressed="true">Overview</button><button data-main-tab="matches" aria-pressed="false">Partite</button><button data-main-tab="table" aria-pressed="false">Classifica</button><button data-main-tab="stats" aria-pressed="false">Statistiche</button></nav><div id="cup-view" aria-live="polite" aria-busy="true"><p class="cup-empty">Caricamento della competizione…</p></div><div class="cup-footer"><span id="cup-updated"></span><button id="refresh-cup">Aggiorna ↻</button></div></main><dialog id="match-dialog"><button id="close-match" aria-label="Chiudi dettaglio">×</button><div id="match-body"></div></dialog><footer><div class="wrap footer-inner"><span>SUBBUTEO SUPER LEAGUE · ITALIAN MASTERS CLUB</span><nav aria-label="Collegamenti generali"><a href="/">Torna a IMC ↗</a><a href="/clubhouse/">Club House ↗</a></nav></div></footer></body></html>