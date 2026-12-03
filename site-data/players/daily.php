<?php
declare(strict_types=1);
require dirname(__DIR__).'/core/bootstrap.php';
require_once dirname(__DIR__).'/competitions/match-teams.php';
require_once dirname(__DIR__).'/players/media.php';
try {
 $gw=imc_site_world($_GET['world']??null);
 $cfg=imc_site_config();
 $core=imc_site_db($cfg,'core');
 $world=imc_site_db($cfg,'custom');
 $tab=$_GET['tab']??'changes';
 if(!in_array($tab,['changes','new'],true))throw new InvalidArgumentException();
 $rome=new DateTimeZone('Europe/Rome');$utc=new DateTimeZone('UTC');
 // The Soccer Manager update dated 2 December 2026 was imported the following morning.
 // Keep the original timestamps for history and use the corrected date for the daily tabs.
 $displayTimestamp="CASE WHEN imported_at BETWEEN '2026-12-03 06:39:12' AND '2026-12-03 06:43:39' THEN DATE_SUB(imported_at, INTERVAL 1 DAY) ELSE imported_at END";
 $days=[];
 foreach(imc_site_rows($core,'SELECT DISTINCT '.$displayTimestamp.' AS display_at FROM `IMC Daily Updates` WHERE source_tab=? ORDER BY display_at DESC',[$tab]) as $stamp){
  $days[(new DateTimeImmutable($stamp['display_at'],$utc))->setTimezone($rome)->format('Y-m-d')]=true;
 }
 $days=array_keys($days);
 $day=($_GET['day']??'')?:($days[0]??null);
 $rows=[];
 $lookup=imc_site_team_lookup(imc_site_rows($core,'SELECT id,name,image_url FROM `IMC Club Codex Global`'),imc_site_rows($core,'SELECT `Club ID` entity_id,`SM World Club ID` world_id FROM `IMC Game World Club Mapping` WHERE `Game World`=?',[$gw]));
 if(in_array($day,$days,true)){
  $start=new DateTimeImmutable($day,$rome);
  $events=imc_site_rows($core,'SELECT player_id,full_name,age,position,rating,image_url,nationality,market_value,rating_delta,(SELECT prev.position FROM `IMC Daily Updates` prev WHERE prev.player_id=cur.player_id AND prev.imported_at<cur.imported_at ORDER BY prev.imported_at DESC LIMIT 1) previous_position FROM `IMC Daily Updates` cur WHERE source_tab=? AND ('.$displayTimestamp.')>=? AND ('.$displayTimestamp.')<? ORDER BY imported_at DESC',[$tab,$start->setTimezone($utc)->format('Y-m-d H:i:s'),$start->modify('+1 day')->setTimezone($utc)->format('Y-m-d H:i:s')]);
  foreach(array_chunk($events,300) as $batch){
   $ids=array_column($batch,'player_id');
   $clubs=array_column(imc_site_rows($world,'SELECT player_id,current_club,current_sm_club_id FROM `'.imc_site_table($gw,'Player_Codex').'` WHERE player_id IN ('.implode(',',array_fill(0,count($ids),'?')).')',$ids),null,'player_id');
   foreach($batch as $r){
    $id=$r['player_id'];if(isset($rows[$id]))continue;
    $club=$clubs[$id]??[];$name=$club['current_club']??null;
    $entity=$lookup['world'][(int)($club['current_sm_club_id']??0)]??$lookup['name'][imc_site_team_name_key((string)$name)]??null;
    $rows[$id]=$r+['current_club'=>$name,'club_logo_url'=>$entity!==null?imc_site_player_image_url($lookup['id'][$entity]['image_url']??null):null];
   }
  }
 }
 imc_site_out(['ok'=>true,'days'=>$days,'day'=>$day,'rows'=>array_values($rows)]);
}catch(Throwable $e){imc_site_out(['ok'=>false,'error'=>'daily_unavailable'],500);}
