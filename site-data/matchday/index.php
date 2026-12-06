<?php
declare(strict_types=1);
require dirname(__DIR__,2).'/site-data/core/bootstrap.php';
require dirname(__DIR__,2).'/site-data/competitions/match-teams.php';
require_once dirname(__DIR__,2).'/roadtohistory/competitions/summary-model.php';
try{
 $gw=imc_site_world((string)($_GET['world']??''));
 $mode=(string)($_GET['mode']??'results');
 if(!in_array($mode,['results','schedule'],true))throw new InvalidArgumentException('invalid_mode');
 $c=imc_site_config();$db=imc_site_db($c,imc_site_target($c,$gw));$core=imc_site_db($c,'core');
 $now=new DateTimeImmutable('now',new DateTimeZone('Europe/Rome'));
 $today=$now->format('Y-m-d');
 $home=($_GET['view']??'')==='home'&&!isset($_GET['date']);
 $rt=imc_site_table($gw,'Results');$st=imc_site_table($gw,'Schedule');$mt=imc_site_table($gw,'Match_Report');
 $table=$mode==='results'?$rt:$st;
 $where='1=1';$params=[];
 if(!imc_competition_available($gw,1,'supercup'))$where.=" AND NOT (t.imc_season=1 AND t.sm_action IN ('charityshield','supercup'))";
 if($mode==='results'){$where.=' AND t.home_score IS NOT NULL AND t.away_score IS NOT NULL AND DATE(t.match_date)<=?';$params[]=$today;}
 else{
  // Results alone mark a competition turn played, even if Schedule IDs differ.
  $where.=' AND DATE(t.match_date)>=? AND NOT EXISTS (SELECT 1 FROM `'.$rt.'` r WHERE r.imc_season=t.imc_season AND r.competition_key=t.competition_key AND DATE(r.match_date)=DATE(t.match_date) AND r.home_score IS NOT NULL AND r.away_score IS NOT NULL)';
  $params[]=$today;
  if($home){
   $where.=" AND (DATE(t.match_date)>? OR t.match_time IS NULL OR CAST(t.match_time AS CHAR)='' OR LEFT(CAST(t.match_time AS CHAR),5)>=?)";
   $params[]=$today;$params[]=$now->format('H:i');
  }
 }
 $order=$mode==='results'?'DESC':'ASC';
 $dates=array_column(imc_site_rows($db,'SELECT DISTINCT DATE(t.match_date) match_date FROM `'.$table.'` t WHERE '.$where.' ORDER BY match_date '.$order.' LIMIT 30',$params),'match_date');
 $day=(string)($_GET['date']??($dates[0]??''));
 if($day!==''&&!in_array($day,$dates,true))throw new InvalidArgumentException('invalid_date');
 $rows=[];
 if($day!==''){
  // In Home, surface recent dates across competitions; Matchday remains one date at a time.
  $recentDays=$home&&$mode==='results'?array_slice($dates,0,4):[$day];
  $daysSql=['DATE(t.match_date) IN ('.implode(',',array_fill(0,count($recentDays),'?')).')'];$daysParams=$recentDays;
  if($home){
   // Find the latest played or earliest upcoming date independently for each division.
   $dateFn=$mode==='results'?'MAX':'MIN';
   $rounds=imc_site_rows($db,"SELECT t.competition_key,t.sm_division,t.imc_season,".$dateFn."(DATE(t.match_date)) match_day FROM `".$table."` t WHERE ".$where." AND t.sm_action='league' AND t.competition_group='DOMESTIC' GROUP BY t.competition_key,t.sm_division,t.imc_season ORDER BY t.imc_season DESC",$params);
   $picked=[];
   foreach($rounds as $round){
    $division=$round['competition_key'].'|'.$round['sm_division'];
    if(isset($picked[$division]))continue;$picked[$division]=true;
    $daysSql[]="(t.sm_action='league' AND t.competition_group='DOMESTIC' AND t.competition_key=? AND t.sm_division <=> ? AND t.imc_season=? AND DATE(t.match_date)=?)";
    array_push($daysParams,$round['competition_key'],$round['sm_division'],$round['imc_season'],$round['match_day']);
   }
  }
  $rows=imc_site_rows($db,'SELECT t.* FROM `'.$table.'` t WHERE '.$where.' AND ('.implode(' OR ',$daysSql).') ORDER BY t.competition_key,t.sm_division,t.sm_fixture_id',array_merge($params,$daysParams));
 }
 $labels=[];foreach(imc_site_rows($core,'SELECT competition_key,IMC_View AS nexus_view FROM `IMC Competition Nexus Mapping` WHERE game_world_id=?',[$gw]) as $r)$labels[$r['competition_key']]=$r['nexus_view'];
 // One season-scoped calendar per competition, shared by Home and Matchday.
 $definitions=[];
 foreach(imc_site_rows($core,'SELECT competition_key,sm_action,competition_group,teams_count,expected_match,expected_matchdays FROM `IMC Competition Codex Global` WHERE game_world_id=?',[$gw]) as $definition)$definitions[$definition['competition_key']]=$definition;
 $calendars=[];$summaries=[];
 $seasons=array_values(array_unique(array_column($rows,'imc_season')));
 foreach($seasons as $season){
  $groups=[];
  foreach(['Schedule'=>$st,'Results'=>$rt] as $repository=>$source){
   $scores=$repository==='Results'?' AND home_score IS NOT NULL AND away_score IS NOT NULL':'';
   foreach(imc_site_rows($db,'SELECT sm_fixture_id,competition_key,sm_action,competition_group,competition_stage,competition_round,match_date,home_name,away_name FROM `'.$source.'` WHERE imc_season=?'.$scores.' ORDER BY match_date,sm_fixture_id',[$season]) as $fixture){
    $fixture['played']=$repository==='Results';$groups[$fixture['competition_key']][]=$fixture;
   }
  }
  foreach($groups as $key=>$fixtures){
   $definition=$definitions[$key]??[];$row=$fixtures[0];
   $calendars[$season][$key]=imc_competition_calendar($row,$definition,$fixtures);
   $summaries[$season][$key]=imc_competition_summary($row,$definition,$fixtures,[],[]);
  }
 }
 $reports=[];if($mode==='results'&&$rows){
  $ids=array_values(array_filter(array_unique(array_column($rows,'sm_fixture_id'))));
  foreach(array_chunk($ids,500) as $chunk)foreach(imc_site_rows($db,'SELECT DISTINCT sm_fixture_id FROM `'.$mt.'` WHERE sm_fixture_id IN ('.implode(',',array_fill(0,count($chunk),'?')).')',$chunk) as $r)$reports[(string)$r['sm_fixture_id']]=true;
 }
 $seen=[];$clean=[];$divisions=$gw==='GW001'?[1=>'Platinum',2=>'Gold',3=>'Silver',4=>'Bronze']:[];
 $names=['leaguecup'=>'National Cup','nationalcup'=>'National Cup','leagueshield'=>'League Cup','charityshield'=>'Charity Shield','smfacup'=>'SMFA Champions','smfashield'=>'SMFA Shield','supercup'=>'SMFA Super Cup','worldcup'=>'World Cup','interqualifier'=>'World Cup Qualifiers','worldcupqualifying'=>'World Cup Qualifiers'];
 foreach($rows as $r){
  $fixture=(string)($r['sm_fixture_id']??'');$key=(string)$r['competition_key'];
  $identity=$key.'|'.(($fixture!==''&&$fixture!=='0')?$fixture:($r['fingerprint']??($r['match_date'].'|'.$r['home_name'].'|'.$r['away_name'])));
  if(isset($seen[$identity]))continue;$seen[$identity]=true;
  $action=strtolower((string)$r['sm_action']);$div=(int)($r['sm_division']??0);
  $label=$labels[$key]??null;
  if(!$label)$label=in_array($action,['league','playoff'],true)?($divisions[$div]??'Divisione '.$div).($action==='playoff'?' · Playoff':''):($names[$action]??ucwords(str_replace('_',' ',preg_replace('/^'.preg_quote($gw,'/').'_IMC_/','',$key))));
  $fields=['sm_fixture_id','competition_key','competition_group','sm_action','sm_division','imc_season','match_date','match_time','home_name','away_name','home_score','away_score','home_sm_club_id','away_sm_club_id','home_sm_team_id','away_sm_team_id','home_sm_manager_id','away_sm_manager_id','aggregate_home_score','aggregate_away_score','penalty_home_score','penalty_away_score','sm_matchday','matchday','round','competition_stage','competition_round'];
  $r=array_intersect_key($r,array_flip($fields));$r['competition_name']=$label;$r['turn']=$calendars[$r['imc_season']][$key][substr((string)$r['match_date'],0,10)]??null;$summary=$summaries[$r['imc_season']][$key]??[];$r['turn_progress']=array_intersect_key($summary,array_flip(['played_days','remaining_days','total_days']));$r['has_report']=isset($reports[$fixture]);$clean[]=$r;
 }
 $clean=imc_site_enrich_match_teams($core,$gw,$clean);
 imc_site_out(['ok'=>true,'game_world_id'=>$gw,'mode'=>$mode,'today'=>$today,'date'=>$day?:null,'dates'=>$dates,'rows'=>$clean,'generated_at'=>gmdate('c')]);
}catch(InvalidArgumentException $e){imc_site_out(['ok'=>false,'error'=>$e->getMessage()],422);}catch(Throwable $e){error_log('RTH home matchday: '.$e->getMessage());imc_site_out(['ok'=>false,'error'=>'matchday_unavailable'],500);}
