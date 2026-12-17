<?php
declare(strict_types=1);
require_once __DIR__.'/core.php';
/* IMC Universal Gateway · ingress-only path
 * Technical boundary only: envelope, target namespace, transport/persistence.
 * Payload row fields are intentionally opaque to the Gateway.
 */

function imc_ingress_out(array $data, int $status = 200): never {
    if(($GLOBALS['imc_legacy_read']??false)&&isset($data['rows']))$data['rows']=imc_world_compat_rows($data['rows']);else $data=imc_world_payload($data);
    imc_publish_committed_rows($data);
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function imc_ingress_cfg(): array {
    $file = dirname(__DIR__) . '/__imc_private_gateway/config.php';
    if (!is_file($file)) throw new RuntimeException('gateway_configuration_not_found');
    $cfg = require $file;
    if (!is_array($cfg) || !isset($cfg['db'])) throw new RuntimeException('gateway_configuration_invalid');
    return $cfg;
}

function imc_ingress_ident(string $value): string {
    if (!preg_match('/^[A-Za-z_][A-Za-z0-9_]{0,63}$/', $value)) {
        throw new InvalidArgumentException('invalid_identifier');
    }
    return '`' . $value . '`';
}

function imc_ingress_table_ident(string $value, string $gw): string {
    if ($value === 'IMC_Game_World_Season') return '`IMC_Game_World_Season`';
    if (!preg_match('/^(?:GW(?:00[1-9]|01[0-5])|IMC-00[6-9]|IMC-010)_IMC_[A-Za-z0-9_-]{1,80}$/', $value) || !str_starts_with($value, $gw . '_IMC_')) {
        throw new InvalidArgumentException('target_not_allowed');
    }
    return '`' . str_replace('`', '', imc_physical_table($value)) . '`';
}

function imc_ingress_route(array $body, array $cfg): array {
    $gw = strtoupper(trim((string)($body['game_world_id'] ?? '')));
    $database = trim((string)($body['target_database'] ?? ''));
    $table = trim((string)($body['target_table'] ?? ''));
    if (!preg_match('/^(?:GW(?:00[1-9]|01[0-5])|IMC-00[6-9]|IMC-010)$/', $gw)) throw new InvalidArgumentException('invalid_game_world');

    $gold = array_map('strtoupper', (array)($cfg['gold_worlds'] ?? []));
    $custom = array_map('strtoupper', (array)($cfg['custom_worlds'] ?? []));
    if (in_array($gw, $gold, true)) $expected = (string)($cfg['db']['gold'] ?? '');
    elseif (preg_match('/^IMC-(?:00[6-9]|010)$/D',$gw) || isset($GLOBALS['imc_dynamic_worlds'][$gw]) || in_array($gw, $custom, true)) $expected = (string)($cfg['db']['custom'] ?? '');
    else throw new InvalidArgumentException('unsupported_game_world');

    if ($database === '' || !hash_equals($expected, $database)) throw new InvalidArgumentException('target_not_allowed');
    imc_ingress_table_ident($table, $gw);
    $action = strtolower(trim((string)($body['action'] ?? '')));
    if ($table === 'IMC_Game_World_Season' && $action !== 'read') throw new InvalidArgumentException('target_not_allowed');
    return ['game_world_id' => $gw, 'database' => $database, 'table' => $table];
}

function imc_ingress_db(array $cfg, string $database): PDO {
    return new IMCWorldPDO(
        sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['db']['host'], $cfg['db']['port'], $database),
        $cfg['db']['user'],
        $cfg['db']['pass'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]
    );
}

function imc_ingress_scalar(mixed $value): mixed {
    if (is_array($value) || is_object($value)) {
        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    }
    if (is_bool($value)) return $value ? 1 : 0;
    return $value;
}

function imc_ingress_where(array $where, array &$values): string {
    if (!$where) return '';
    $parts = [];
    foreach ($where as $key => $value) {
        $column = imc_ingress_ident((string)$key);
        if ($value === null) $parts[] = $column . ' IS NULL';
        else { $parts[] = $column . ' = ?'; $values[] = imc_ingress_scalar($value); }
    }
    return ' WHERE ' . implode(' AND ', $parts);
}

// Canonical ordinary reports carry their complete identity. The separate legacy
// World Cup importer keeps its existing normalization path.
function imc_ingress_canonical_report_batch(string $table, array $rows): bool {
    $physical=imc_physical_table($table);
    if (!preg_match('/^(IMC00[1-8])_Match_Reports$/D',$physical,$m)||!$rows) return false;
    foreach ($rows as $row) {
        $season=(int)($row['imc_season']??0);
        if (($row['game_world_id']??'')!==$m[1]||$season<1||empty($row['sm_action'])||$row['sm_action']==='worldcup'
            ||!str_starts_with((string)($row['competition_key']??''),$m[1].'|S'.str_pad((string)$season,2,'0',STR_PAD_LEFT).'|')
            ||str_contains((string)$row['competition_key'],'|NATIONS|worldcup')) return false;
    }
    return true;
}

/**
 * The registered World Cup group fixture supplies identity and edition. Create its
 * result inside the existing world lock and transaction, before the report trigger
 * reads the authoritative manager IDs from Results.
 */
function imc_ingress_worldcup_group_results(PDO $pdo, array $target, array &$rows): int {
    if (!preg_match('/^IMC[0-9]{3}_Match_Reports$/D', $target['reports'])) return 0;
    if (!(int)$pdo->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='IMC_World_Cup_Fixtures'")->fetchColumn()) return 0;
    $schedule = imc_ident($target['schedule']);
    $results = imc_ident($target['results']);
    $created = 0;
    foreach ($rows as &$row) {
        if (!is_array($row) || !$row) throw new InvalidArgumentException('invalid_row');
        $fixtureId = (int)($row['sm_fixture_id'] ?? 0);
        $home = (int)($row['home_sm_club_id'] ?? 0);
        $away = (int)($row['away_sm_club_id'] ?? 0);
        $date = $row['match_date'] ?? null;
        $season = (int)($row['imc_season'] ?? 0);
        if ($fixtureId > 0) {
            $q = $pdo->prepare('SELECT * FROM IMC_World_Cup_Fixtures WHERE world_id=? AND sm_fixture_id=? AND group_name IS NOT NULL LIMIT 2');
            $q->execute([$target['world'], $fixtureId]);
        } elseif ($home > 0 && $away > 0) {
            $q = $pdo->prepare('SELECT * FROM IMC_World_Cup_Fixtures WHERE world_id=? AND home_id=? AND away_id=? AND group_name IS NOT NULL AND (? IS NULL OR match_date=?) AND (?=0 OR imc_season=?) LIMIT 2');
            $q->execute([$target['world'], $home, $away, $date, $date, $season, $season]);
        } else continue;
        $matches = $q->fetchAll(PDO::FETCH_ASSOC);
        if (!$matches) continue;
        if (count($matches) !== 1) throw new InvalidArgumentException('worldcup_fixture_ambiguous');
        $f = $matches[0];
        if (($home && $home !== (int)$f['home_id']) || ($away && $away !== (int)$f['away_id'])
            || ($date !== null && $date !== $f['match_date']) || ($season && $season !== (int)$f['imc_season'])) {
            throw new InvalidArgumentException('worldcup_fixture_mismatch');
        }
        if ($fixtureId === 0) {
            $q = $pdo->prepare("SELECT 1 FROM $schedule WHERE game_world_id=? AND home_sm_team_id=? AND away_sm_team_id=? AND sm_fixture_id<>? AND (? IS NULL OR match_date=?) AND (?=0 OR imc_season=?) LIMIT 1");
            $q->execute([$target['world'], $home, $away, $f['sm_fixture_id'], $date, $date, $season, $season]);
            if ($q->fetchColumn()) throw new InvalidArgumentException('worldcup_fixture_ambiguous');
        }
        $row['sm_fixture_id'] = $f['sm_fixture_id'];
        $row['match_date'] = $f['match_date'];
        $row['imc_season'] = $f['imc_season'];
        $row['home_sm_club_id'] = $f['home_id'];
        $row['away_sm_club_id'] = $f['away_id'];
        if (!isset($row['home_score'], $row['away_score'])) continue;

        // The legacy report trigger can also find a result without an SM ID.
        // Attach its ID before the report is inserted so the same row is reused.
        $q = $pdo->prepare("SELECT sm_fixture_id FROM $results WHERE game_world_id=? AND (sm_fixture_id=? OR ((sm_fixture_id IS NULL OR sm_fixture_id=0) AND sm_action='worldcup' AND imc_season=? AND match_date=? AND home_sm_club_id=? AND away_sm_club_id=?)) LIMIT 2 FOR UPDATE");
        $q->execute([$target['world'], $f['sm_fixture_id'], $f['imc_season'], $f['match_date'], $f['home_id'], $f['away_id']]);
        $present = $q->fetchAll(PDO::FETCH_ASSOC);
        if (count($present) > 1) throw new InvalidArgumentException('worldcup_result_ambiguous');
        if ($present) {
            if (!(int)($present[0]['sm_fixture_id'] ?? 0)) {
                $q = $pdo->prepare("UPDATE $results SET sm_fixture_id=? WHERE game_world_id=? AND (sm_fixture_id IS NULL OR sm_fixture_id=0) AND sm_action='worldcup' AND imc_season=? AND match_date=? AND home_sm_club_id=? AND away_sm_club_id=?");
                $q->execute([$f['sm_fixture_id'], $target['world'], $f['imc_season'], $f['match_date'], $f['home_id'], $f['away_id']]);
            }
            continue;
        }
        $q = $pdo->prepare("INSERT INTO $results
            (game_world_id,imc_season,sm_fixture_id,competition_key,sm_action,competition_group,
             competition_group_name,competition_stage,competition_round,match_date,home_sm_club_id,home_name,
             away_sm_club_id,away_name,home_score,away_score,result_status,fingerprint,imported_at)
            VALUES (?,?,?,?,'worldcup','NATIONS',?,?,?,?,?,?,?,?,?,?,'COMPLETED',?,?)");
        $q->execute([
            $target['world'], $f['imc_season'], $f['sm_fixture_id'], $target['world'].'|NATIONS|worldcup',
            $f['group_name'], $f['competition_stage'], $f['competition_round'], $f['match_date'],
            $f['home_id'], $f['home_name'] ?? $row['home_name'] ?? null,
            $f['away_id'], $f['away_name'] ?? $row['away_name'] ?? null,
            $row['home_score'], $row['away_score'],
            hash('sha256', $target['world'].'|worldcup|'.$f['sm_fixture_id']),
            $row['imported_at'] ?? date('Y-m-d H:i:s'),
        ]);
        $created += $q->rowCount();
    }
    unset($row);
    return $created;
}

function imc_ingress_insert_many(PDO $pdo, string $table, string $gw, array $rows, bool $atomic): array {
    if (imc_ingress_canonical_report_batch($table,$rows)) return imc_ingress_insert_rows($pdo,$table,$gw,$rows,$atomic);
    require_once __DIR__.'/worldcup-automation.php';
    $target = imc_wc_target($table);
    if ($target !== null) {
        $outcome = imc_wc_import($pdo, $table, true, function () use ($pdo, $table, $gw, $rows, $target) {
            $created = imc_physical_table($table) === $target['reports']
                ? imc_ingress_worldcup_group_results($pdo, $target, $rows) : 0;
            return imc_ingress_insert_rows($pdo, $table, $gw, $rows, false) + ['worldcup_group_results_created' => $created];
        });
        return $outcome['written']+['normalization'=>$outcome['normalization']];
    }
    return imc_ingress_insert_rows($pdo,$table,$gw,$rows,$atomic);
}

function imc_ingress_insert_rows(PDO $pdo, string $table, string $gw, array $rows, bool $atomic): array {
    if (!$rows || count($rows) > 500) throw new InvalidArgumentException('invalid_batch');
    $tableSql = imc_ingress_table_ident($table, $gw);
    $written = 0;
    if ($atomic) $pdo->beginTransaction();
    try {
        foreach ($rows as $row) {
            if (!is_array($row) || !$row) throw new InvalidArgumentException('invalid_row');
            $columns = array_keys($row);
            foreach ($columns as $column) imc_ingress_ident((string)$column);
            $columnSql = implode(',', array_map(fn($c) => imc_ingress_ident((string)$c), $columns));
            $placeholders = implode(',', array_fill(0, count($columns), '?'));
            $stmt = $pdo->prepare("INSERT INTO {$tableSql} ({$columnSql}) VALUES ({$placeholders})");
            $stmt->execute(array_map('imc_ingress_scalar', array_values($row)));
            $written += $stmt->rowCount();
        }
        if ($atomic) $pdo->commit();
    } catch (Throwable $e) {
        if ($atomic && $pdo->inTransaction()) $pdo->rollBack();
        if (!$atomic && $written > 0) imc_publish_committed_rows(['ok'=>true,'written_rows'=>$written,'table'=>$table]);
        throw $e;
    }
    return ['received' => count($rows), 'inserted' => $written, 'written_rows' => $written, 'skipped_rows' => 0, 'failed' => 0, 'rolled_back' => false, 'errors' => []];
}

function imc_ingress_read(PDO $pdo, string $table, string $gw, array $body): array {
    $values = [];
    $tableSql = imc_ingress_table_ident($table, $gw);
    $sql = 'SELECT * FROM ' . $tableSql . imc_ingress_where(is_array($body['where'] ?? null) ? $body['where'] : [], $values);
    if (!empty($body['order_by'])) {
        $direction = strtoupper((string)($body['order'] ?? 'ASC'));
        if (!in_array($direction, ['ASC', 'DESC'], true)) throw new InvalidArgumentException('invalid_order');
        $sql .= ' ORDER BY ' . imc_ingress_ident((string)$body['order_by']) . ' ' . $direction;
    }
    $limit = max(1, min(100000, (int)($body['limit'] ?? 100)));
    $offset = max(0, (int)($body['offset'] ?? 0));
    $sql .= ' LIMIT ' . ($limit + 1) . ' OFFSET ' . $offset;
    $stmt = $pdo->prepare($sql);
    $stmt->execute($values);
    $rows = $stmt->fetchAll();
    $hasMore = count($rows) > $limit;
    if ($hasMore) array_pop($rows);
    return ['rows' => $rows, 'row_count' => count($rows), 'returned_rows' => count($rows), 'limit' => $limit, 'offset' => $offset, 'has_more' => $hasMore, 'next_offset' => $hasMore ? $offset + count($rows) : null];
}

// Complete one existing ordinary report without replacing known values or JSON.
function imc_ingress_merge_missing(mixed $current,mixed $incoming): mixed {
    if ($current===null||$current==='') return $incoming;
    if (is_array($current)) return $current ? $current : $incoming;
    if (is_object($current)&&is_object($incoming)) {
        $out=clone $current;
        foreach(get_object_vars($incoming) as $key=>$value) $out->$key=imc_ingress_merge_missing($current->$key??null,$value);
        return $out;
    }
    return $current;
}
function imc_ingress_worldcup_report_key(array $row,string $world,int $season): bool {
    if ($season<1) return false;
    $key=(string)imc_world_value($row['competition_key']??'');
    return in_array($key,[$world.'|NATIONS|worldcup',$world.'|S'.str_pad((string)$season,2,'0',STR_PAD_LEFT).'|NATIONS|worldcup'],true);
}

function imc_ingress_confirm_worldcup_knockout(PDO $pdo,array $row): void {
    $world=$row['game_world_id'];
    $q=$pdo->prepare("SELECT * FROM `{$world}_Results` WHERE game_world_id=? AND sm_fixture_id=? LIMIT 2");
    $q->execute([$world,$row['sm_fixture_id']]);
    $matches=$q->fetchAll(PDO::FETCH_ASSOC);
    $result=$matches[0]??[];
    $phase='/^(?:(?:ottavi|quarti|sedicesimi|semifinal[ei]?|finalee?|final|semi.?finals?|quarter.?finals?)(?:\b|$)|round of (?:16|32)\b|knock[ -]?out\b|eliminazione diretta\b)/i';
    if (count($matches)!==1 || (int)($result['imc_season']??0)!==(int)$row['imc_season']
        || ($result['sm_action']??'')!=='worldcup' || ($result['competition_group']??'')!=='NATIONS'
        || !imc_ingress_worldcup_report_key($result,$world,(int)$row['imc_season'])
        || trim((string)($result['competition_group_name']??''))!==''
        || !(preg_match($phase,trim((string)($result['competition_stage']??''))) || preg_match($phase,trim((string)($result['competition_round']??'')))))
        throw new InvalidArgumentException('worldcup_knockout_result_required');
    foreach (['match_date','competition_stage','competition_round','home_sm_club_id','away_sm_club_id'] as $field) {
        if (isset($result[$field]) && (string)$result[$field] !== (string)($row[$field]??''))
            throw new RuntimeException('report_identity_conflict');
    }
}

function imc_ingress_repair_report(PDO $pdo,string $table,string $gw,array $row): array {
    // The explicit route uses a legacy world alias; persisted report identity is canonical.
    if(isset($row['game_world_id']))$row['game_world_id']=imc_world_id((string)$row['game_world_id']);
    if(isset($row['competition_key']))$row['competition_key']=imc_world_value($row['competition_key']);
    $world=(string)($row['game_world_id']??'');
    $season=(int)($row['imc_season']??0);
    $worldcup=($row['sm_action']??'')==='worldcup' && ($row['competition_group']??'')==='NATIONS'
        && preg_match('/^IMC00[1-8]$/D',$world) && imc_physical_table($table)===$world.'_Match_Reports'
        && imc_ingress_worldcup_report_key($row,$world,$season) && trim((string)($row['competition_group_name']??''))==='';
    if ((!$worldcup&&!imc_ingress_canonical_report_batch($table,[$row]))||!is_numeric($row['sm_fixture_id']??null)||(int)$row['sm_fixture_id']<1) throw new InvalidArgumentException('invalid_report_repair');
    $allowed=['game_world_id','sm_fixture_id','competition_key','imc_season','sm_action','sm_division','competition_group','competition_group_name','competition_stage','competition_round','match_date','home_sm_club_id','home_name','away_sm_club_id','away_name','home_score','away_score','penalty_home_score','penalty_away_score','aggregate_home_score','aggregate_away_score','home_sm_manager_id','home_manager_name','away_sm_manager_id','away_manager_name','stadium_name','attendance','team_stats_json','players_json','events_json','tactics_json','commentary_json','fingerprint','imported_at'];
    if (array_diff(array_keys($row),$allowed)) throw new InvalidArgumentException('invalid_report_field');
    $tableSql=imc_ingress_table_ident($table,$gw);
    $pdo->beginTransaction();
    try {
        if ($worldcup) imc_ingress_confirm_worldcup_knockout($pdo,$row);
        $q=$pdo->prepare("SELECT * FROM $tableSql WHERE game_world_id=? AND sm_fixture_id=? LIMIT 2 FOR UPDATE");
        $q->execute([$row['game_world_id'],$row['sm_fixture_id']]);$matches=$q->fetchAll(PDO::FETCH_ASSOC);
        if(count($matches)!==1)throw new RuntimeException('report_missing_or_duplicated');
        $old=$matches[0];
        if (!$worldcup && (($old['sm_action']??'')==='worldcup'||str_contains((string)($old['competition_key']??''),'|NATIONS|worldcup')))
            throw new InvalidArgumentException('dedicated_worldcup_importer_required');
        $sameKey=$old['competition_key']===$row['competition_key']||($worldcup&&imc_ingress_worldcup_report_key($old,$world,$season));
        if((trim((string)($old['competition_key']??''))!==''&&!$sameKey)||((int)($old['imc_season']??0)>0&&(int)$old['imc_season']!==$season))throw new RuntimeException('report_identity_conflict');
        $patch=[];
        foreach($row as $key=>$value){
            if(in_array($key,['game_world_id','sm_fixture_id'],true))continue;
            if(str_ends_with($key,'_json')){
                $current=json_decode((string)($old[$key]??'null'),false,512,JSON_THROW_ON_ERROR);
                $incoming=json_decode(imc_ingress_scalar($value)??'null',false,512,JSON_THROW_ON_ERROR);
                $merged=imc_ingress_merge_missing($current,$incoming);
                if(json_encode($current)!==json_encode($merged))$patch[$key]=json_encode($merged,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
            } elseif(($old[$key]===null||$old[$key]==='')&&$value!==null&&$value!=='')$patch[$key]=$value;
        }
        $written=0;
        if($patch){
            $set=implode(',',array_map(fn($key)=>imc_ingress_ident($key).'=?',array_keys($patch)));
            $q=$pdo->prepare("UPDATE $tableSql SET $set WHERE game_world_id=? AND sm_fixture_id=?");
            $q->execute([...array_values($patch),$row['game_world_id'],$row['sm_fixture_id']]);$written=$q->rowCount();
            if($written!==1)throw new RuntimeException('report_repair_not_confirmed');
        }
        $pdo->commit();return ['matched_rows'=>1,'updated_rows'=>$written,'written_rows'=>$written,'inserted_rows'=>0,'skipped_rows'=>$written?0:1];
    }catch(Throwable $e){if($pdo->inTransaction())$pdo->rollBack();throw $e;}
}

/** A signed profile from an existing match squad, never an arbitrary UPDATE. */
function imc_ingress_match_player(PDO $db, array $route, array $body): array {
    $require = static function(bool $ok, string $reason='invalid_match_player'): void {
        if (!$ok) throw new InvalidArgumentException($reason);
    };
    $world = str_replace('-', '', $body['IMC_WORLD_ID'] ?? '');
    $require(preg_match('/^IMC(?:00[1-9]|010)$/D', $world)===1 &&
        ($body['repository']??'')==='IMC Player Codex' &&
        imc_physical_table($route['table'])===$world.'_Player_Codex','target_not_allowed');
    $key = <<<'PEM'
-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAzTihVRHNhfUY0Z42A0HE
pCrCyp6ijXsvvHBlbAJtnc8WPnFlOlyzl0vBAJNTq4jOzACk66HhGDVMIRP16jPD
mq5bhAN89otLG+epFWh0H3/8HKdSKvBw/ZMm+S6P3oodPf0HYwzamt1hTwBbJY9P
NwrGrgdoiHcx86ronWAbCJwfArvoZCevdwz5P80TU3BWNU591hnt9kwRcs0ijZLY
Fe+Ly7tkTPse+gOq0InBH6ND1nqjpFSuxC6NPOLz9BAxLgOiEkwpYdKT3xmYAu8N
XMq0h/kbY5AChcVFdHRYHfbr8rKtvXpUAh29Ej0A9irIDzn+L73vyKFEG43qSNlG
xQIDAQAB
-----END PUBLIC KEY-----
PEM;
    $raw=$body['payload']??null;
    $signature=base64_decode((string)($body['signature']??''),true);
    $require(is_string($raw) && strlen($raw)<524288 && $signature!==false &&
        openssl_verify($raw,$signature,$key,OPENSSL_ALGO_SHA256)===1,'invalid_import_signature');
    $data=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
    $require(($data['operation']??'')==='import_match_player' && ($data['world']??'')===$world &&
        ($data['database']??'')===$route['database'] && abs(time()-(int)($data['ts']??0))<=300,'invalid_import_context');
    $pc=imc_ingress_ident($world.'_Player_Codex');
    $mr=imc_ingress_ident($world.'_Match_Reports');
    $tr=imc_ingress_ident($world.'_Transfers');
    $base=['protocol'=>1];
    if (($data['check']??false)===true) {
        $db->query("SELECT player_id,full_name,rating,market_value,current_club,imported_at,transfer_history,rating_history,last_update_source FROM $pc LIMIT 0");
        $db->query("SELECT sm_fixture_id,imc_season,match_date,players_json FROM $mr LIMIT 0");
        $db->query("SELECT imc_transfer_number,player_id,normalized_season,normalization_status FROM $tr LIMIT 0");
        return $base+['ready'=>true];
    }
    $run=static function(string $sql,array $args) use ($db): PDOStatement {
        $q=$db->prepare($sql);
        $q->execute($args);
        return $q;
    };
    $fixture=$data['fixture']??'';
    $require(is_string($fixture) && preg_match('/^[1-9][0-9]{0,18}$/D',$fixture)===1);
    $reports=$run("SELECT players_json FROM $mr WHERE sm_fixture_id=? AND imc_season=? AND match_date=? AND UPPER(competition_group) IN ('DOMESTIC','INTERNATIONAL','NATIONS') LIMIT 2",
        [$fixture,$data['season'],$data['day']])->fetchAll(PDO::FETCH_COLUMN);
    $require(count($reports)===1,'report_not_unique');
    $ids=[];
    foreach (json_decode($reports[0],true,64,JSON_THROW_ON_ERROR) as $p) {
        $id=(int)($p['sm_player_id']??0);
        if ($id>0) $ids[$id]=($ids[$id]??0)+1;
    }
    $require($ids && count($ids)<=100,'invalid_squad');
    if (($data['list']??false)===true) {
        $marks=implode(',',array_fill(0,count($ids),'?'));
        $known=$run("SELECT player_id FROM $pc WHERE player_id IN ($marks)",array_keys($ids))->fetchAll(PDO::FETCH_COLUMN);
        return $base+['known'=>array_map('intval',$known)];
    }
    $p=$data['profile']??[];
    $id=$p['player_id']??null;
    $require(is_int($id) && ($ids[$id]??0)===1,'not_in_match_report');
    $fields=['player_id','full_name','nationality','position','rating','market_value','age','date_of_birth',
        'height_cm','weight_kg','foot','current_club','current_sm_club_id','real_club','salary','contract_seasons',
        'image_url','rating_history','transfer_history','imported_at'];
    $require(is_array($p) && count($p)===count($fields) && !array_diff($fields,array_keys($p)));
    foreach ($p as $v) $require(is_scalar($v)||$v===null);
    $require(trim((string)$p['full_name'])!=='' && trim((string)$p['current_club'])!=='' &&
        is_int($p['rating']) && $p['rating']>0 && $p['rating']<=100 && imc_valid_date((string)$p['date_of_birth'],'Y-m-d') &&
        imc_valid_date((string)$p['imported_at'],'Y-m-d H:i:s') && trim((string)$p['market_value'])!=='');
    $decode=static function($s)use($require):array{
        $a=json_decode((string)($s??'[]'),true,32,JSON_THROW_ON_ERROR);
        $require(is_array($a) && array_is_list($a));
        return $a;
    };
    $moves=$decode($p['transfer_history']);
    $ratings=$decode($p['rating_history']);
    $ratingIndex=[];
    foreach ($ratings as $event) {
        $date=$event['change_date']??'';
        $require(imc_valid_date($date,'Y-m-d') && !isset($ratingIndex[$date]),'rating_history_conflict');
        $ratingIndex[$date]=[(int)$event['old_rating'],(int)$event['new_rating']];
    }
    if ($ratings && (int)$ratings[0]['new_rating']!==$p['rating']) $require(!empty($data['rating_unconfirmed']),'rating_mismatch');
    $assign=static fn(array $a)=>implode(',',array_map(static fn($k)=>imc_ingress_ident($k).'=?',array_keys($a)));
    $lock='imc.match.player.'.$world.'.'.$id;
    $require((int)$run('SELECT GET_LOCK(?,5)',[$lock])->fetchColumn()===1,'import_busy');
    $completed=[];$status='unchanged';
    try {
        $db->beginTransaction();
        $players=$run("SELECT * FROM $pc WHERE player_id=? LIMIT 2 FOR UPDATE",[$id])->fetchAll(PDO::FETCH_ASSOC);
        $require(count($players)<=1,'duplicate_player_id');
        $old=$players[0]??null;
        $require(!$old || empty($data['only_new']),'player_already_present');
        $require(($data['known']??null)===($old!==null) && ($data['previous']??null)===($old['imported_at']??null),'player_changed');
        $p['last_update_source']='match_report';
        if (!$old) {
            $require(!$run("SELECT 1 FROM $pc WHERE full_name=? AND date_of_birth=? LIMIT 1 FOR UPDATE",
                [$p['full_name'],$p['date_of_birth']])->fetchColumn(),'duplicate_identity');
            $cols=implode(',',array_map('imc_ingress_ident',array_keys($p)));
            $params=implode(',',array_fill(0,count($p),'?'));
            $run("INSERT INTO $pc ($cols) VALUES ($params)",array_values($p));
            $status='inserted';
        } else {
            $require(!$old['date_of_birth'] || $old['date_of_birth']===$p['date_of_birth'],'birth_conflict');
            foreach ($decode($old['rating_history']) as $e)
                $require(($ratingIndex[$e['change_date']]??null)===[(int)$e['old_rating'],(int)$e['new_rating']],'lost_rating');
            $require(count($moves)>=count($decode($old['transfer_history'])),'lost_transfers');
            $changes=[];
            foreach ($p as $k=>$v) {
                if (in_array($k,['player_id','last_update_source','imported_at'],true)) continue;
                $same=in_array($k,['rating_history','transfer_history'],true) ? $decode($old[$k])==$decode($v) :
                    ($v===null ? $old[$k]===null : $old[$k]!==null && (string)$old[$k]===(string)$v);
                if (!$same) $changes[$k]=$v;
            }
            if ($changes) {
                $changes['last_update_source']='match_report';
                $changes['imported_at']=$p['imported_at'];
                $run("UPDATE $pc SET ".$assign($changes)." WHERE player_id=?",[...array_values($changes),$id]);
                $status='updated';
            }
        }
        // Only complete a unique pre-existing transfer with the same ID and route.
        foreach (($data['links']??[]) as $link) {
            $event=$moves[$link['index']]??null;
            $require($event && (int)($event['season']??0)>0 && imc_valid_date($event['date'],'Y-m-d'));
            $from=$event['club_from'];$to=$event['club_to'];
            $rows=$run("SELECT * FROM $tr WHERE imc_season=? AND player_id=? AND club_from=? AND club_to=? LIMIT 2 FOR UPDATE",
                [$link['season'],$id,$from,$to])->fetchAll(PDO::FETCH_ASSOC);
            if (count($rows)!==1 || $from===$to) continue;
            $r=$rows[0];
            if ((int)$r['imc_transfer_number']!==$link['number'] || $r['normalization_status']==='CERTIFIED' ||
                ($r['transfer_date'] && $r['transfer_date']!==$event['date']) ||
                ($r['normalized_transfer_date'] && $r['normalized_transfer_date']!==$event['date']) ||
                ($r['amount_text'] && trim(explode('+',$r['amount_text'])[0])!==$event['amount_text']) ||
                $decode($r['exchange_players'])) continue;
            $exchange=$event['exchange_players']??[];
            $json=json_encode($exchange,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
            $patch=['transfer_date'=>$event['date'],'normalized_transfer_date'=>$event['date'],'season'=>$event['season'],
                'normalized_season'=>$event['season'],'exchange_players'=>$json,'normalized_exchange_players'=>$json,
                'amount_text'=>implode(' + ',[$event['amount_text'],...array_column($exchange,'player_name')]),
                'normalization_status'=>'CERTIFIED'];
            $require($run("UPDATE $tr SET ".$assign($patch)." WHERE player_id=? AND imc_season=? AND imc_transfer_number=? AND club_from=? AND club_to=?",
                [...array_values($patch),$id,$link['season'],$link['number'],$from,$to])->rowCount()===1,'transfer_changed');
            $completed[]=$link['number'];
        }
        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        throw $e;
    } finally {
        $run('SELECT RELEASE_LOCK(?)',[$lock]);
    }
    if ($completed) imc_publish_committed_rows(['ok'=>true,'written_rows'=>count($completed),'table'=>$world.'_Transfers']);
    return $base+['player_id'=>$id,'result'=>$status,'written_rows'=>(int)($status!=='unchanged'),'completed'=>$completed];
}

function imc_ingress_run(array $body): never {
    try {
        $channel = strtoupper(trim((string)($body['channel'] ?? ($_SERVER['HTTP_X_IMC_CHANNEL'] ?? ''))));
        $action = strtolower(trim((string)($body['action'] ?? '')));
        if ($channel !== 'IMPORT') throw new InvalidArgumentException('invalid_channel');
        if (!in_array($action, ['read', 'insert_many', 'repair_report', 'import_match_player'], true)) throw new InvalidArgumentException('action_not_allowed');
        if (strtolower(trim((string)($body['route_mode'] ?? ''))) !== 'explicit') throw new InvalidArgumentException('explicit_route_required');

        $cfg = imc_ingress_cfg();
        $requestedTable=(string)($body['target_table']??'');
        $body = imc_normalize_world_request($body, $cfg, $channel);
        $route = imc_ingress_route($body, $cfg);
        $pdo = imc_ingress_db($cfg, $route['database']);
        $base = ['ok' => true, 'IMC_WORLD_ID' => $body['IMC_WORLD_ID'] ?? null, 'service' => 'IMC Universal Gateway', 'mode' => 'INGRESS_ONLY', 'action' => $action, 'channel' => 'IMPORT', 'game_world_id' => $route['game_world_id'], 'database' => $route['database'], 'table' => (str_starts_with($requestedTable,'GW')?$requestedTable:imc_physical_table($route['table'])), 'physical_table'=>imc_physical_table($route['table']), 'trace_id' => $body['trace_id'] ?? null];

        if ($action === 'read') imc_ingress_out($base + imc_ingress_read($pdo, $route['table'], $route['game_world_id'], $body));
        if ($action==='import_match_player') imc_ingress_out($base+imc_ingress_match_player($pdo,$route,$body));
        if ($action==='repair_report') imc_ingress_out($base+imc_ingress_repair_report($pdo,$route['table'],$route['game_world_id'],is_array($body['row']??null)?$body['row']:[]));
        $rows = $body['rows'] ?? $body['items'] ?? null;
        if (!is_array($rows)) throw new InvalidArgumentException('rows_required');
        $written = imc_ingress_insert_many($pdo, $route['table'], $route['game_world_id'], $rows, ($body['atomic'] ?? true) !== false);
        $refresh = imc_after_results_import($pdo, $route['table'], $route['game_world_id'], $rows);
        imc_ingress_out($base + $written + $refresh);
    } catch (Throwable $e) {
        $status = $e instanceof InvalidArgumentException ? 422 : 500;
        imc_ingress_out(['ok' => false, 'mode' => 'INGRESS_ONLY', 'error' => $e->getMessage()], $status);
    }
}


