<?php
declare(strict_types=1);
require_once __DIR__.'/master.php';
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out(array $data,int $http=200):never {
    http_response_code($http);
    echo json_encode($data,JSON_THROW_ON_ERROR);
    exit;
}
function ensure(bool $ok,string $why='invalid_input'):void {
    if (!$ok) throw new InvalidArgumentException($why);
}
function payload():array {
    if (($_SERVER['REQUEST_METHOD']??'')!=='POST') out(['ok'=>false],405);
    $input=file_get_contents('php://input',false,null,0,4000001);
    if (!$input || strlen($input)>4000000) out(['ok'=>false],413);
    $envelope=json_decode($input,true,10);
    $raw=$envelope['payload']??null;
    $sig=$envelope['signature']??null;
    $key=@file_get_contents(__DIR__.'/database/import.key');
    if (!is_string($raw)||!is_string($sig)||!is_string($key)||strlen($key)!==64||
        !hash_equals(hash_hmac('sha256',$raw,$key),$sig)) out(['ok'=>false],403);
    $msg=json_decode($raw,true,20,JSON_THROW_ON_ERROR);
    if (!is_int($msg['ts']??null)||abs(time()-$msg['ts'])>90) out(['ok'=>false],403);
    ensure(is_array($msg['body']??null));
    $dir=__DIR__.'/database';
    $receipt=$dir.'/seen-'.hash('sha256',$sig);
    $once=@fopen($receipt,'xb');
    if (!$once) out(['ok'=>false],409);
    fclose($once);
    foreach(glob($dir.'/seen-*')?:[] as $old) {
        if(preg_match('/^seen-[a-f0-9]{64}$/D',basename($old)) && @filemtime($old)<time()-300) @unlink($old);
    }
    return $msg;
}
function allowed(string $type):array {
    return match ($type) {
        'clubs'=>['imcm_clubs',['soccerwiki_club_id'],'name short_name country_code league_id league_name stadium_name stadium_capacity logo_url'],
        'players'=>['imcm_players',['soccerwiki_player_id'],'forename surname short_name nationality_code date_of_birth positions preferred_foot height_cm weight_kg image_url club_id parent_club_id shirt_number rating market_value status'],
        'competitions'=>['imcm_competitions',['soccerwiki_kind','soccerwiki_id'],'name short_name country_code country_codes type scope division_level teams_count founded_year logo_url source_url active review_note'],
        default=>throw new InvalidArgumentException('unsupported')
    };
}
function saveRows(PDO $db,string $type,array $rows,string $now,bool $roster=false):array {
    [$table,$keys,$fields]=allowed($type);
    $legal=array_merge($keys,explode(' ',$fields));
    $where=implode(' AND ',array_map(fn($k)=>$k.'=?',$keys));
    $find=$db->prepare("SELECT * FROM $table WHERE $where");
    $stats=['added'=>0,'updated'=>0,'unchanged'=>0]; $seen=[];
    ensure(count($rows)>0 && count($rows)<=1000 && array_is_list($rows));
    foreach ($rows as $item) {
        ensure(is_array($item) && !array_diff(array_keys($item),$legal));
        $ids=[];
        foreach ($keys as $k) {
            $id=$item[$k]??null;
            ensure($k==='soccerwiki_kind'?in_array($id,['league','cup'],true):(is_int($id)&&$id>0));
            $ids[]=$id;
        }
        $key=implode('/',$ids);
        ensure(!isset($seen[$key]),'duplicate_id');
        $seen[$key]=true;
        $find->execute($ids); $prev=$find->fetch(); $find->closeCursor();
        if ($type==='players') {
            $state=$item['status']??($roster?'ACTIVE':null);
            ensure(in_array($state,['ACTIVE','FREE_AGENT','RETIRED'],true),'player_status_required');
            ensure(!$roster || $state==='ACTIVE','inactive_roster_member');
            ensure(!$prev || $prev['status']!=='RETIRED' || $state==='RETIRED','retired_player');
            $item['status']=$state;
            if ($state==='ACTIVE') {
                ensure(($item['club_id']??0)>0,'missing_club');
                ensure(($item['parent_club_id']??null)!==$item['club_id'],'invalid_loan');
                $item['parent_club_id']=$item['parent_club_id']??null;
            } else {
                $item['club_id']=$item['parent_club_id']=$item['shirt_number']=null;
            }
        }
        if (isset($item['country_codes']) && is_array($item['country_codes'])) {
            ensure(array_is_list($item['country_codes']));
            foreach ($item['country_codes'] as $c) ensure(is_string($c) && preg_match('/^[A-Z]{3}$/D',$c)===1);
            $item['country_codes']=json_encode($item['country_codes'],JSON_THROW_ON_ERROR);
        }
        $values=[];
        foreach ($item as $k=>$v) {
            if ($v===null && !($type==='players' && ($k==='parent_club_id' ||
                ($item['status']!=='ACTIVE' && in_array($k,['club_id','shirt_number'],true))))) continue;
            ensure(is_string($v)||is_int($v)||$v===null);
            if (is_string($v)) ensure(strlen($v)<=4096 && trim($v)!=='');
            if ($v!==null && in_array($k,['league_id','club_id','parent_club_id','rating','height_cm','weight_kg','shirt_number','market_value','stadium_capacity','active','teams_count','division_level','founded_year'],true)) ensure(is_int($v) && $v>=0);
            if (in_array($k,['logo_url','image_url','source_url'],true)) ensure(is_string($v)&&preg_match('~^https://(?:[a-z0-9-]+[.])*soccerwiki[.]org/~i',$v)===1);
            if ($k==='rating') ensure($v>=1 && $v<=100);
            if ($k==='active') ensure($v<=1);
            $values[$k]=$v;
        }
        if (!$prev && $type!=='players') ensure(isset($values['name']));
        if (!$prev && $type==='competitions') ensure(isset($values['source_url'],$values['country_codes'],$values['type']),'incomplete_competition');
        $changed=!$prev;
        if ($prev) foreach ($values as $k=>$v) {
            if ($prev[$k]!==$v) { $changed=true; break; }
        }
        if (!$changed && (!$roster||!empty($prev['squad_synced_at']))) {
            ++$stats['unchanged']; continue;
        }
        $values['updated_at']=$now;
        if (!$prev) $values['created_at']=$now;
        if ($roster) $values['squad_synced_at']=$now;
        if ($type==='players') $values['profile_synced_at']=$now;
        if ($type==='competitions') $values['synced_at']=$now;
        $columns=array_keys($values);
        if ($prev) {
            $set=implode(',',array_map(fn($k)=>$k.'=?',$columns));
            $db->prepare("UPDATE $table SET $set WHERE $where")->execute(array_merge(array_values($values),$ids));
            ++$stats['updated'];
        } else {
            $binds=implode(',',array_fill(0,count($columns),'?'));
            $db->prepare("INSERT INTO $table (".implode(',',$columns).") VALUES ($binds)")->execute(array_values($values));
            ++$stats['added'];
        }
        $find->execute($ids); $saved=$find->fetch(); $find->closeCursor();
        ensure((bool)$saved,'missing_record');
        foreach($values as $k=>$v) ensure($saved[$k]===$v,'readback_failed');
    }
    return $stats;
}
function applyData(PDO $db,array $body,string $now):array {
    $action=$body['action']??'';
    if ($action==='players') {
        $rows=$body['rows']??null;
        ensure(is_array($rows) && array_is_list($rows),'invalid_players');
        foreach ($rows as $p) {
            ensure(is_array($p) && !empty($p['surname']) && isset($p['status']),'missing_identity');
            if ($p['status']!=='RETIRED') ensure(isset($p['positions'],$p['rating'],$p['date_of_birth'],$p['nationality_code']),'incomplete_player');
        }
        return ['players'=>saveRows($db,'players',$rows,$now)];
    }
    if ($action==='roster') {
        $club=$body['club']??[]; $players=$body['players']??[];
        $id=$club['soccerwiki_club_id']??null;
        ensure(is_int($id)&&$id>0 && !empty($club['name']) && is_array($players) && count($players)<=150);
        foreach ($players as $p) {
            ensure(($p['club_id']??null)===$id && ($p['parent_club_id']??null)!==$id && array_key_exists('parent_club_id',$p));
            ensure(!empty($p['surname']) && isset($p['positions'],$p['rating'],$p['date_of_birth'],$p['nationality_code']));
        }
        $clubs=saveRows($db,'clubs',[$club],$now,true);
        $stats=saveRows($db,'players',$players,$now,true);
        if ($stats['added'] || $stats['updated']) $db->prepare('UPDATE imcm_clubs SET squad_synced_at=?,updated_at=? WHERE soccerwiki_club_id=?')->execute([$now,$now,$id]);
        $cnt=$db->prepare('SELECT count(*) FROM imcm_players WHERE club_id=?');
        $cnt->execute([$id]); $extra=(int)$cnt->fetchColumn()-count($players);
        return ['club'=>$clubs,'players'=>$stats,'verified'=>count($players),'extra'=>$extra];
    }
    ensure(in_array($action,['clubs','competitions'],true) && is_array($body['rows']??null));
    return [$action=>saveRows($db,$action,$body['rows'],$now)];
}
function verifyImport(PDO $db,string $now):array {
    $cid=999999991; $pid=999999992;
    foreach (['imcm_clubs'=>'soccerwiki_club_id','imcm_players'=>'soccerwiki_player_id','imcm_competitions'=>'soccerwiki_id'] as $tbl=>$field)
        ensure(!$db->query("SELECT 1 FROM $tbl WHERE $field IN (999999991,999999992)")->fetchColumn(),'test_conflict');
    $club=['soccerwiki_club_id'=>$cid,'name'=>"Test à l'essai",'country_code'=>'ITA','league_id'=>$cid];
    $player=['soccerwiki_player_id'=>$pid,'club_id'=>$cid,'parent_club_id'=>null,'surname'=>'Prova','positions'=>'GK','rating'=>81,'date_of_birth'=>'2000-01-01','nationality_code'=>'ITA'];
    $batch=['action'=>'roster','club'=>$club,'players'=>[$player]];
    $cup=['action'=>'competitions','rows'=>[['soccerwiki_kind'=>'league','soccerwiki_id'=>$cid,'name'=>'Test','source_url'=>'https://en.soccerwiki.org/league.php?leagueid=999999991','country_codes'=>['ITA'],'type'=>'league','scope'=>'national','active'=>1]]];
    $out=[];
    $out[]=applyData($db,$cup,$now);
    $out[]=applyData($db,['action'=>'clubs','rows'=>[$club]],$now);
    $out[]=applyData($db,$batch,$now);
    $batch['players'][0]['rating']=82;
    $out[]=applyData($db,$batch,$now);
    $out[]=applyData($db,$batch,$now);
    ensure($out[0]['competitions']['added']===1 && $out[1]['clubs']['added']===1 && $out[2]['players']['added']===1 && $out[3]['players']['updated']===1 && $out[4]['players']['unchanged']===1,'test_failed');
    $retired=['action'=>'players','rows'=>[array_merge($player,['status'=>'RETIRED'])]];
    $st=applyData($db,$retired,$now);
    $query=$db->prepare("SELECT status,club_id,parent_club_id,shirt_number FROM imcm_players WHERE soccerwiki_player_id=?");
    $query->execute([$pid]);
    ensure($st['players']['updated']===1 && $query->fetch()===['status'=>'RETIRED','club_id'=>null,'parent_club_id'=>null,'shirt_number'=>null],'retirement_failed');
    $query->closeCursor();
    ensure(applyData($db,$retired,$now)['players']['unchanged']===1,'retirement_idempotence');
    return ['verified'=>['clubs','competitions','roster','update','idempotence','retirement']];
}
try {
    $msg=payload();
    $body=$msg['body'];
    $test=($body['action']??'')==='verify';
    $simulate=$test || ($body['dry_run']??false)===true;
    $db=imcm_db(true);
    $db->exec('BEGIN IMMEDIATE');
    $now=gmdate('Y-m-d H:i:s');
    $result=$test?verifyImport($db,$now):applyData($db,$body,$now);
    ensure(!$db->query('PRAGMA foreign_key_check')->fetch(),'missing_relationship');
    $db->exec($simulate?'ROLLBACK':'COMMIT');
    if ($simulate) $result['rollback']=true;
    if ($test) {
        ensure(!$db->query('SELECT 1 FROM imcm_players WHERE soccerwiki_player_id=999999992')->fetchColumn(),'rollback_failed');
    }
    out(['ok'=>true,'storage'=>'SQLite']+$result);
} catch(Throwable $e) {
    if (isset($db)) { try { $db->exec('ROLLBACK'); } catch(Throwable $ignored) {} }
    error_log('IMCM SQLite import '.get_class($e).' line '.$e->getLine());
    out(['ok'=>false,'error'=>$e instanceof InvalidArgumentException?$e->getMessage():'write_failed'],422);
}
