<?php
declare(strict_types=1);

/*
 * IMC Database Manager v1.0
 * HTTPS control plane for the existing IMC MySQL routing on Aruba.
 * This file contains no credentials and reuses ../core.php + private config.php.
 */

require dirname(__DIR__) . '/core.php';
require __DIR__ . '/schema-diff.php';
require __DIR__ . '/data-audit.php';
require_once dirname(__DIR__,3).'/site-data/core/world-identity.php';

const IMC_DBM_VERSION = '1.6.19';
const IMC_DBM_MAX_BODY = 524288;
const IMC_DBM_MAX_ROWS = 500;
const IMC_DBM_PLAN_TTL = 900;

function dbm_reply(array $data, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('Pragma: no-cache');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function dbm_https_auth(): void {
    $https = strtolower((string)($_SERVER['HTTPS'] ?? ''));
    $forwarded = strtolower(trim(explode(',', (string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]));
    if ($https !== 'on' && $https !== '1' && $forwarded !== 'https') {
        throw new RuntimeException('HTTPS required.', 400);
    }
    $token = trim((string)($_SERVER['HTTP_X_IMC_TOKEN'] ?? ''));
    $authorization = trim((string)($_SERVER['HTTP_AUTHORIZATION'] ?? ''));
    if (function_exists('getallheaders')) {
        $headers = getallheaders();
        if ($token === '') $token = trim((string)($headers['X-IMC-Token'] ?? $headers['x-imc-token'] ?? ''));
        if ($authorization === '') $authorization = trim((string)($headers['Authorization'] ?? $headers['authorization'] ?? ''));
    }
    if ($token === '' && preg_match('/^Bearer\s+(.+)$/i', $authorization, $match)) $token = trim($match[1]);
    $expected = (string)(smm_config()['admin_token'] ?? '');
    $connectorKeyFile = __DIR__ . '/connector-key.php';
    $connectorKey = is_file($connectorKeyFile) ? (string)(require $connectorKeyFile) : '';
    $validAdmin = $expected !== '' && $token !== '' && hash_equals($expected, $token);
    $validConnector = $connectorKey !== '' && $token !== '' && hash_equals($connectorKey, $token);
    if (!$validAdmin && !$validConnector) {
        throw new RuntimeException('Unauthorized.', 401);
    }
    $allowed = smm_config()['database_manager']['allowed_ips'] ?? [];
    if (is_array($allowed) && $allowed !== []) {
        $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '');
        if (!in_array($ip, $allowed, true)) throw new RuntimeException('Source IP not allowed.', 403);
    }
}

function dbm_payload(): array {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') throw new RuntimeException('POST required.', 405);
    $contentType = strtolower(trim(explode(';', (string)($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
    if ($contentType !== 'application/json') throw new RuntimeException('Content-Type application/json required.', 415);
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > IMC_DBM_MAX_BODY) throw new RuntimeException('Payload too large.', 413);
    $raw = file_get_contents('php://input', false, null, 0, IMC_DBM_MAX_BODY + 1);
    if (!is_string($raw) || $raw === '') throw new InvalidArgumentException('Empty JSON payload.');
    if (strlen($raw) > IMC_DBM_MAX_BODY) throw new RuntimeException('Payload too large.', 413);
    $payload = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
    if (!is_array($payload)) throw new InvalidArgumentException('JSON object required.');
    return $payload;
}

function dbm_storage(string $target): array {
    // Isolated destination for the new IMC world registry; legacy routing is unchanged.
    if ($target === 'imc') {
        static $imcDb = null;
        if (!$imcDb instanceof mysqli) {
            $c = smm_config()['db'];
            mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
            $imcDb = new mysqli($c['host'], $c['user'], $c['password'], 'Sql1956795_5');
            $imcDb->set_charset('utf8mb4');
        }
        return ['Sql1956795_5', $imcDb];
    }
    $registry = smm_storage_registry();
    if (!isset($registry[$target])) throw new InvalidArgumentException('Unknown database target.');
    return [$registry[$target]['database'], smm_storage_db($target)];
}

function dbm_log_dir(): string {
    $configured = smm_config()['database_manager']['log_dir'] ?? null;
    $dir = is_string($configured) && $configured !== '' ? $configured : dirname(__DIR__, 3) . '/__imc_private_sm_master/database-manager';
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) throw new RuntimeException('Cannot create protected audit directory.');
    $deny = $dir . '/.htaccess';
    if (!is_file($deny)) file_put_contents($deny, "Options -Indexes\nRequire all denied\n", LOCK_EX);
    return $dir;
}

function dbm_audit(array $record): void {
    if (($record['status'] ?? '') === 'success' &&
        ((int)($record['affected_rows'] ?? 0) > 0 || ($record['action'] ?? '') === 'execute_migration')) {
        require_once dirname(__DIR__, 3).'/site-data/core/change-signal.php';
        imc_changed_table((string)($record['table'] ?? ''));
    }
    $record = array_merge(['timestamp' => gmdate('c'), 'remote_ip' => (string)($_SERVER['REMOTE_ADDR'] ?? '')], $record);
    $line = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) . "\n";
    if (file_put_contents(dbm_log_dir() . '/audit.jsonl', $line, FILE_APPEND | LOCK_EX) === false) throw new RuntimeException('Cannot write audit log.');
}

function dbm_canonical(array $value): string {
    $sort = static function (&$item) use (&$sort): void {
        if (!is_array($item)) return;
        foreach ($item as &$child) $sort($child);
        unset($child);
        if (!array_is_list($item)) ksort($item, SORT_STRING);
    };
    $sort($value);
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
}

function dbm_secret(): string {
    $configured = smm_config()['database_manager']['signing_key'] ?? null;
    return is_string($configured) && strlen($configured) >= 32 ? $configured : (string)smm_config()['admin_token'];
}

function dbm_strip_sql(string $sql): string {
    $sql = trim($sql);
    $sql = preg_replace('/;\s*$/', '', $sql) ?? $sql;
    if ($sql === '' || strlen($sql) > 131072) throw new InvalidArgumentException('Invalid SQL statement.');
    if (str_contains($sql, "\0")) throw new InvalidArgumentException('NUL byte is not allowed.');
    return $sql;
}

function dbm_statement_kind(string $sql): string {
    if (!preg_match('/^\s*([A-Z]+)/i', $sql, $m)) throw new InvalidArgumentException('Cannot classify SQL statement.');
    return strtoupper($m[1]);
}

function dbm_assert_single_statement(string $sql): void {
    $withoutStrings = preg_replace("/'(?:''|[^'])*'|\"(?:\"\"|[^\"])*\"|`(?:``|[^`])*`/s", '', $sql) ?? $sql;
    if (str_contains($withoutStrings, ';')) throw new InvalidArgumentException('Each array item must contain exactly one SQL statement.');
}

function dbm_results_manager_trigger(string $world): string {
    if (preg_match('/^IMC(?!000)[0-9]{3}$/D', $world) !== 1) {
        throw new InvalidArgumentException('Invalid IMC world for a Results manager trigger.');
    }
    // The guest and ghost rules must be able to clear an attributed manager.
    $order = match ($world) {
        'IMC001' => ' PRECEDES `imc_champions_guests_bi`',
        'IMC005' => ' PRECEDES `imc005_unmanaged_ghost_1_0`',
        default => '',
    };
    $name = 'imc_results_manager_' . strtolower($world) . '_bi';
    $fields = [];
    foreach (['home', 'away'] as $side) {
        $team = "NEW.{$side}_sm_club_id";
        $fields[] = <<<SQL
NEW.{$side}_sm_manager_id = (
    SELECT CASE WHEN COUNT(DISTINCT a.manager_id) = 1 THEN MAX(CASE WHEN m.sm_manager_id > 0 THEN m.sm_manager_id END) END
    FROM `Sql1956795_1`.`IMC Manager Assignment Global` a
    JOIN `Sql1956795_1`.`IMC Manager Codex Global` m ON m.manager_id = a.manager_id
    WHERE a.game_world_id = NEW.game_world_id
      AND a.start_date <= NEW.match_date
      AND (a.end_date IS NULL OR a.end_date >= NEW.match_date)
      AND (
        (a.assignment_type = 'club' AND a.team_id = {$team} AND EXISTS (
            SELECT 1 FROM `Sql1956795_1`.`IMC Game World Club Mapping` c
            WHERE c.`Game World` = a.game_world_id AND c.`SM World Club ID` = a.team_id
        ))
        OR (a.assignment_type = 'national_team' AND a.national_team_id = {$team} AND EXISTS (
            SELECT 1 FROM `Sql1956795_1`.`IMC Game World National Team Mapping` n
            WHERE n.`Game World` = a.game_world_id AND n.`SM World National Club ID` = a.national_team_id
        ))
      )
)
SQL;
    }
    return "CREATE TRIGGER `{$name}` BEFORE INSERT ON `{$world}_Results` FOR EACH ROW{$order}\nSET "
        . implode(",\n", $fields);
}

function dbm_core_schedule_club_trigger(string $world, string $operation): string {
    $oldStems = [
        'IMC001' => 'imc_schedule_teamid_gw001',
        'IMC002' => 'imc_schedule_teamid_gw005',
        'IMC003' => 'imc_schedule_teamid_gw009',
        'IMC004' => 'imc_schedule_mapping_gw010',
        'IMC005' => 'imc_schedule_mapping_gw011',
        'IMC006' => 'imc_schedule_teamid_gw004',
        'IMC007' => 'imc_schedule_mapping_gw006',
        'IMC008' => 'imc_schedule_mapping_imc008',
    ];
    $legacyResults = [
        'IMC001' => 'GW001_IMC_Results',
        'IMC002' => 'GW005_IMC_Results',
        'IMC003' => 'GW009_IMC_Results',
        'IMC006' => 'GW004_IMC_Results',
    ];
    if (!isset($oldStems[$world]) || !in_array($operation, ['INSERT', 'UPDATE'], true)) {
        throw new InvalidArgumentException('Invalid world or operation for the schedule club trigger.');
    }
    $suffix = $operation === 'INSERT' ? 'bi' : 'bu';
    $name = 'imc_schedule_core_club_' . strtolower($world) . '_' . $suffix;
    $oldName = $oldStems[$world] . '_' . $suffix;
    $fields = [];
    foreach (['home', 'away'] as $side) {
        $field = "NEW.{$side}_sm_team_id";
        $clubName = "NEW.{$side}_name";
        $lookup = <<<SQL
(SELECT CASE WHEN COUNT(DISTINCT m.`SM World Club ID`)=1 THEN MIN(m.`SM World Club ID`) END
 FROM `Sql1956795_1`.`IMC Game World Club Mapping` m
 WHERE m.`Game World`='$world' AND m.`SM World Club ID`>0
 AND LOWER(TRIM(m.`Club Name`))=LOWER(TRIM(CONVERT($clubName USING utf8mb4) COLLATE utf8mb4_0900_ai_ci)))
SQL;
        $sources = [];
        if (isset($legacyResults[$world])) {
            $results = $legacyResults[$world];
            $sources[] = <<<SQL
(SELECT CASE WHEN COUNT(DISTINCT z.team_id)=1 THEN MIN(z.team_id) END
 FROM (SELECT home_name team_name,home_sm_club_id team_id FROM `$results`
       UNION ALL SELECT away_name,away_sm_club_id FROM `$results`) z
 WHERE z.team_id>0 AND LOWER(TRIM(z.team_name))=LOWER(TRIM($clubName)))
SQL;
        }
        $sources[] = $lookup;
        $sources[] = $field;
        $fields[] = "$field=IF(COALESCE($field,0)=0,COALESCE(" . implode(',', $sources) . "),$field)";
    }
    return "CREATE TRIGGER `$name` BEFORE $operation ON `{$world}_Schedule` FOR EACH ROW PRECEDES `$oldName`\nSET "
        . implode(",\n", $fields);
}

function dbm_core_connection_club_trigger(string $world, string $kind, string $operation): string {
    if (preg_match('/^IMC(?:00[1-9]|010)$/D', $world) !== 1
        || !in_array($kind, ['results', 'mr'], true)
        || !in_array($operation, ['INSERT', 'UPDATE'], true)) {
        throw new InvalidArgumentException('Invalid world, table or operation for the IMC club trigger.');
    }
    $suffix = $operation === 'INSERT' ? 'bi' : 'bu';
    $lower = strtolower($world);
    $name = "imc_conn_{$lower}_{$kind}_$suffix";
    $table = $world . ($kind === 'results' ? '_Results' : '_Match_Reports');
    $order = $kind === 'mr' ? " PRECEDES `imc_mr_manager_from_results_{$lower}_$suffix`"
        : ($operation === 'INSERT' ? " PRECEDES `imc_results_manager_{$lower}_bi`" : '');
    $scope = "(NEW.competition_group='IMC' OR NEW.competition_key LIKE '%|IMC|%' OR NEW.sm_action IN ('imc','imc_custom'))";
    $normalize = static fn(string $value): string =>
        "TRIM(REGEXP_REPLACE(CONVERT($value USING utf8mb4) COLLATE utf8mb4_0900_ai_ci, '[^[:alnum:]]+', ' '))";
    $fields = [];
    foreach (['home', 'away'] as $side) {
        $field = "NEW.{$side}_sm_club_id";
        $label = $normalize("NEW.{$side}_name");
        $aliases = array_map(static fn(string $ref): string => $normalize($ref) . '=' . $label,
            ['m.`Club Name`', 'c.name', 'c.nexus_view']);
        $match = implode(' OR ', $aliases);
        $active = match ($world) {
            'IMC001' => " AND NOT ((LOWER($label) IN ('porto','fc porto','newcastle','newcastle united') AND COALESCE(LOWER(NEW.competition_key),'') REGEXP 'champions[ _|]*league$') OR (LOWER($label)='juventus' AND COALESCE(LOWER(NEW.competition_key),'') REGEXP 'conference[ _|]*league$'))",
            'IMC005' => " AND LOWER($label) NOT IN ('forfar','forfar athletic','metropolitan police','metropolitan police fc')",
            default => '',
        };
        if ($kind === 'mr') $active .= " AND COALESCE(UPPER(TRIM(NEW.{$side}_manager_name)),'')<>'GUEST'";
        $lookup = <<<SQL
(SELECT CASE WHEN COUNT(DISTINCT m.`SM World Club ID`)=1 THEN MIN(m.`SM World Club ID`) END
 FROM `Sql1956795_1`.`IMC Game World Club Mapping` m
 LEFT JOIN `Sql1956795_1`.`IMC Club Codex Global` c ON c.id=m.`Club ID`
 WHERE m.`Game World`='$world' AND m.`SM World Club ID`>0 AND ($match))
SQL;
        $fields[] = "$field=IF(COALESCE($field,0)=0 AND $scope AND $label<>''$active,COALESCE($lookup,$field),$field)";
    }
    return "CREATE TRIGGER `$name` BEFORE $operation ON `$table` FOR EACH ROW$order\nSET "
        . implode(",\n", $fields);
}

function dbm_core_imc_guest_trigger(string $world, string $kind, string $operation): string {
    $suffixes = ['results' => '_Results', 'mr' => '_Match_Reports', 'schedule' => '_Schedule'];
    if (preg_match('/^IMC(?:00[1-9]|010)$/D', $world) !== 1 || !isset($suffixes[$kind])
        || !in_array($operation, ['INSERT', 'UPDATE'], true)) {
        throw new InvalidArgumentException('Invalid world, table or operation for the IMC guest trigger.');
    }
    $name = 'imc_no_guest_ids_' . strtolower($world) . '_' . $kind . ($operation === 'INSERT' ? '_bi' : '_bu');
    $table = $world . $suffixes[$kind];
    $scope = "(NEW.competition_group='IMC' OR NEW.competition_key LIKE '%|IMC|%' OR NEW.sm_action IN ('imc','imc_custom'))";
    $normalize = static fn(string $value): string =>
        "TRIM(REGEXP_REPLACE(CONVERT($value USING utf8mb4) COLLATE utf8mb4_0900_ai_ci, '[^[:alnum:]]+', ' '))";
    $knownNames = match ($world) {
        'IMC001' => "'porto','fc porto','porto fc','newcastle','newcastle united','newcastle utd','juventus','juventus fc','fc juventus'",
        'IMC005' => "'forfar','forfar athletic','metropolitan police','metropolitan police fc'",
        default => '',
    };
    $fields = [];
    foreach (['home', 'away'] as $side) {
        $clubId = "NEW.{$side}_sm_" . ($kind === 'schedule' ? 'team' : 'club') . '_id';
        $managerId = "NEW.{$side}_sm_manager_id";
        $label = $normalize("NEW.{$side}_name");
        $explicit = $knownNames === '' ? [] : ["LOWER($label) IN ($knownNames)"];
        if ($kind === 'mr') {
            $explicit[] = "COALESCE(UPPER(TRIM(NEW.{$side}_manager_name)),'')='GUEST'";
            $explicit[] = "IF(JSON_VALID(NEW.team_stats_json),COALESCE(JSON_UNQUOTE(JSON_EXTRACT(NEW.team_stats_json,'$.{$side}.guest')),'')='true',FALSE)";
        }
        $aliases = array_map(static fn(string $ref): string => $normalize($ref) . '=' . $label,
            ['m.`Club Name`', 'c.name', 'c.nexus_view']);
        $match = implode(' OR ', [$clubId . '=m.`SM World Club ID`', ...$aliases]);
        $active = <<<SQL
EXISTS (SELECT 1 FROM `Sql1956795_1`.`IMC Game World Club Mapping` m
 LEFT JOIN `Sql1956795_1`.`IMC Club Codex Global` c ON c.id=m.`Club ID`
 WHERE m.`Game World`='$world' AND m.`SM World Club ID`>0 AND ($match))
SQL;
        $explicit[] = "($label<>'' AND NOT $active)";
        $guest = $scope . ' AND (' . implode(' OR ', $explicit) . ')';
        $fields[] = "$managerId=IF($guest,NULL,$managerId)";
        $fields[] = "$clubId=IF($guest,NULL,$clubId)";
        if ($kind === 'mr') {
            $managerName = "NEW.{$side}_manager_name";
            $fields[] = "$managerName=IF($guest,'GUEST',$managerName)";
            $fields[] = "NEW.team_stats_json=IF($guest AND IF(JSON_VALID(NEW.team_stats_json),JSON_TYPE(JSON_EXTRACT(NEW.team_stats_json,'$.$side'))='OBJECT',FALSE),JSON_REMOVE(JSON_SET(NEW.team_stats_json,'$.$side.guest',CAST('true' AS JSON),'$.$side.sm_team_id',CAST('null' AS JSON)),'$.$side.sm_manager_id','$.$side.manager_id'),NEW.team_stats_json)";
        }
    }
    return "CREATE TRIGGER `$name` BEFORE $operation ON `$table` FOR EACH ROW\nSET "
        . implode(",\n", $fields);
}

function dbm_assert_no_cross_database(string $sql, string $database): void {
    // Owner-authorized CORE lookups for dated club and national-team manager assignments.
    $lookupTables = ['IMC Manager Assignment Global', 'IMC Manager Codex Global', 'IMC Game World National Team Mapping'];
    $isRead = preg_match('/^\s*SELECT\b/i', $sql) === 1;
    $isAssignmentTrigger = preg_match('/^\s*CREATE\s+TRIGGER\s+`?imc_results_(?:nations|clubs)_gw[0-9]{3}_bi`?\s+BEFORE\s+INSERT\s+ON\s+`?(?:GW[0-9]{3}_IMC_Results|IMC00[1-8]_Results)`?\s+FOR\s+EACH\s+ROW\s+SET\s+NEW\./i', $sql) === 1;
    // Permit the exact generated statement on a canonical Results table only.
    $isResultsManagerTrigger = strcasecmp($database, 'Sql1956795_3') === 0
        && preg_match('/^CREATE TRIGGER `imc_results_manager_(imc(?!000)[0-9]{3})_bi` /D', $sql, $managerTrigger) === 1
        && hash_equals(dbm_results_manager_trigger(strtoupper($managerTrigger[1])), $sql);
    // The new Schedule triggers may replace the retired mirror with this exact CORE lookup.
    $isCoreScheduleClubTrigger = strcasecmp($database, 'Sql1956795_3') === 0
        && preg_match('/^CREATE TRIGGER `imc_schedule_core_club_(imc00[1-8])_b[iu]` BEFORE (INSERT|UPDATE) /D', $sql, $scheduleTrigger) === 1
        && hash_equals(dbm_core_schedule_club_trigger(strtoupper($scheduleTrigger[1]), $scheduleTrigger[2]), $sql);
    $isCoreConnectionClubTrigger = strcasecmp($database, 'Sql1956795_3') === 0
        && preg_match('/^CREATE TRIGGER `imc_conn_(imc(?:00[1-9]|010))_(results|mr)_b[iu]` BEFORE (INSERT|UPDATE) /D', $sql, $connectionTrigger) === 1
        && hash_equals(dbm_core_connection_club_trigger(strtoupper($connectionTrigger[1]), $connectionTrigger[2], $connectionTrigger[3]), $sql);
    $isCoreImcGuestTrigger = strcasecmp($database, 'Sql1956795_3') === 0
        && preg_match('/^CREATE TRIGGER `imc_no_guest_ids_(imc(?:00[1-9]|010))_(results|mr|schedule)_b[iu]` BEFORE (INSERT|UPDATE) /D', $sql, $guestTrigger) === 1
        && hash_equals(dbm_core_imc_guest_trigger(strtoupper($guestTrigger[1]), $guestTrigger[2], $guestTrigger[3]), $sql);
    // Temporary, exact BEFORE INSERT statements for the eight Schedule manager lookups only.
    $isScheduleManagerTrigger = strcasecmp($database, 'Sql1956795_3') === 0
        && in_array(hash('sha256', $sql), [
            'c585084473e432ac4dee501647070d3408127ea42ea7f0c737f8aa7f50ffd5bb', // IMC001
            '97399359238b9d0827ab09dbb2228f4ca62986987a674a9d09d119f22c6adcb3', // IMC002
            '5f2ba7f49d424edc34fe2d8e4c419a5a3313537dcb2b19140d5cbcf7c2b2f3d7', // IMC003
            '069da990b5899d0a49f7cfb67216cf1d6e7203bf7b954df61b8d1b6615777e5a', // IMC004
            '52dd6a9b636f46f9bd8e858edaad52903cb1d07715cf73c541ab4e40a0aff5c1', // IMC005
            '9ba1d5b38db05fed67091c29ebac7ef61ef95233061993bfd1fdef257cb8d983', // IMC006
            '11671244b094b6b1f61a880ecb8dda1202efe2166c5e2c76446481f10089922c', // IMC007
            '1dccea4e43a8c8790f6ef4bd2272d1e5462b6f023302fc764889305efa8c39df', // IMC008
        ], true);
    if ($isResultsManagerTrigger || $isScheduleManagerTrigger || $isCoreScheduleClubTrigger || $isCoreConnectionClubTrigger || $isCoreImcGuestTrigger) $lookupTables[] = 'IMC Game World Club Mapping';
    if ($isCoreConnectionClubTrigger || $isCoreImcGuestTrigger) $lookupTables[] = 'IMC Club Codex Global';
    $canLookup = in_array(strtolower($database), ['sql1956795_2', 'sql1956795_3'], true)
        && ($isRead || $isAssignmentTrigger || $isResultsManagerTrigger || $isScheduleManagerTrigger || $isCoreScheduleClubTrigger || $isCoreConnectionClubTrigger || $isCoreImcGuestTrigger);
    if (preg_match_all('/`?(Sql\d+_\d+)`?\s*\./i', $sql, $matches, PREG_OFFSET_CAPTURE)) {
        foreach ($matches[1] as $i => $match) {
            $found = $match[0];
            if (strcasecmp($found, $database) === 0) continue;
            $offset = $matches[0][$i][1];
            $prefix = substr($sql, 0, $offset);
            $suffix = substr($sql, $offset + strlen($matches[0][$i][0]));
            $table = [];
            $lookup = $canLookup && strcasecmp($found, 'Sql1956795_1') === 0
                && preg_match('/\b(?:FROM|JOIN)\s*$/i', $prefix)
                && preg_match('/^\s*`([^`]+)`/', $suffix, $table)
                && in_array($table[1], $lookupTables, true);
            if (!$lookup) throw new InvalidArgumentException('Cross-database SQL is forbidden except approved CORE assignment lookups.');
        }
    }
}

function dbm_validate_write_sql(string $sql, string $database, bool $allowDestructive, bool $dataMigration): array {
    $sql = dbm_strip_sql($sql);
    dbm_assert_single_statement($sql);
    dbm_assert_no_cross_database($sql, $database);
    if (preg_match('/\b(INTO\s+OUTFILE|INTO\s+DUMPFILE|LOAD_FILE|LOAD\s+DATA|GRANT|REVOKE|CREATE\s+USER|ALTER\s+USER|DROP\s+USER|SET\s+PASSWORD|INSTALL\s+PLUGIN|UNINSTALL\s+PLUGIN|SHUTDOWN|KILL)\b/i', $sql)) {
        throw new InvalidArgumentException('Forbidden SQL capability.');
    }
    $kind = dbm_statement_kind($sql);
    $allowed = ['CREATE', 'ALTER', 'INSERT', 'UPDATE', 'DELETE', 'RENAME', 'DROP'];
    if (!in_array($kind, $allowed, true)) throw new InvalidArgumentException("SQL kind $kind is not allowed for migrations.");
    if (in_array($kind, ['INSERT', 'UPDATE', 'DELETE'], true) && !$dataMigration) {
        throw new InvalidArgumentException('INSERT, UPDATE and DELETE require data_migration=true for an explicit data migration or backfill.');
    }
    if ($kind === 'DROP') {
        $dropTrigger = (bool)preg_match('/^\s*DROP\s+TRIGGER\s+(?:IF\s+EXISTS\s+)?`?[A-Za-z_][A-Za-z0-9_]{0,63}`?\s*$/i', $sql);
        $dropTable = preg_match('/^\s*DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:`([^`]{1,64})`|([A-Za-z_][A-Za-z0-9_]{0,63}))\s*$/i', $sql, $dropTableMatch) === 1;
        if (!$dropTrigger && !$dropTable) throw new InvalidArgumentException('Only single DROP TRIGGER or DROP TABLE statements are allowed as DROP migration SQL.');
        $retiredClubMapping = $sql === 'DROP TABLE `IMC_Game_World_Club_Mapping`'
            && in_array(strtolower($database), ['sql1956795_2', 'sql1956795_3'], true);
        if ($dropTable && !$retiredClubMapping && str_starts_with(strtoupper((string)($dropTableMatch[1] !== '' ? $dropTableMatch[1] : $dropTableMatch[2])), 'IMC_')) {
            throw new InvalidArgumentException('DROP TABLE is forbidden for protected IMC_ identifiers.');
        }
    }
    $destructive = (bool)preg_match('/^\s*(DELETE\b|RENAME\b|DROP\s+TRIGGER\b)|\b(DROP\s+(?:COLUMN|INDEX|KEY|FOREIGN\s+KEY|TABLE)|RENAME\s+(?:COLUMN|INDEX|TABLE))\b/i', $sql);
    if ($destructive && !$allowDestructive) throw new InvalidArgumentException('Destructive SQL requires allow_destructive=true.');
    if (preg_match('/^\s*(DROP\s+DATABASE|TRUNCATE)\b/i', $sql)) throw new InvalidArgumentException('DROP DATABASE and TRUNCATE are forbidden.');
    return ['sql' => $sql, 'kind' => $kind, 'destructive' => $destructive, 'sha256' => hash('sha256', $sql)];
}

function dbm_validate_read_sql(string $sql, string $database): string {
    $sql = dbm_strip_sql($sql);
    dbm_assert_single_statement($sql);
    dbm_assert_no_cross_database($sql, $database);
    $kind = dbm_statement_kind($sql);
    if (!in_array($kind, ['SELECT', 'SHOW', 'DESCRIBE', 'DESC', 'EXPLAIN'], true)) throw new InvalidArgumentException('Read-only SQL required.');
    if (preg_match('/\b(INTO\s+OUTFILE|INTO\s+DUMPFILE|FOR\s+UPDATE|LOCK\s+IN\s+SHARE\s+MODE|SLEEP\s*\(|BENCHMARK\s*\(|LOAD_FILE\s*\()/i', $sql)) throw new InvalidArgumentException('Forbidden read expression.');
    return $sql;
}

function dbm_query(mysqli $db, string $sql, int $limit = IMC_DBM_MAX_ROWS): array {
    $started = microtime(true);
    $result = $db->query($sql);
    if ($result === true) return ['affected_rows' => $db->affected_rows, 'insert_id' => $db->insert_id, 'duration_ms' => (int)round((microtime(true) - $started) * 1000)];
    $rows = [];
    while (count($rows) < $limit && ($row = $result->fetch_assoc())) $rows[] = $row;
    $truncated = $result->num_rows > count($rows);
    $total = $result->num_rows;
    $result->free();
    return ['rows' => $rows, 'returned_rows' => count($rows), 'total_rows' => $total, 'truncated' => $truncated, 'duration_ms' => (int)round((microtime(true) - $started) * 1000)];
}

function dbm_schema(mysqli $db, string $database, bool $includeDdl): array {
    $tables = [];
    $tableOrder = [];

    $stmt = $db->prepare("SELECT table_name AS table_name, engine AS engine, table_rows AS table_rows, table_collation AS table_collation FROM information_schema.tables WHERE table_schema=? AND table_type='BASE TABLE' ORDER BY table_name");
    $stmt->bind_param('s', $database); $stmt->execute(); $result = $stmt->get_result();
    while ($row = $result->fetch_assoc()) {
        $table = (string)$row['table_name'];
        $tableOrder[] = $table;
        $tables[$table] = $row + [
            'columns' => [],
            'primary_key' => null,
            'unique_indexes' => [],
            'indexes' => [],
            'foreign_keys' => [],
            'triggers' => [],
        ];
    }
    $stmt->close();

    $column = $db->prepare("SELECT table_name AS table_name, column_name AS column_name, column_type AS column_type, is_nullable AS is_nullable, column_default AS column_default, column_key AS column_key, extra AS extra, character_set_name AS character_set_name, collation_name AS collation_name FROM information_schema.columns WHERE table_schema=? ORDER BY table_name, ordinal_position");
    $column->bind_param('s', $database); $column->execute(); $cr = $column->get_result();
    while ($c = $cr->fetch_assoc()) {
        $table = (string)$c['table_name'];
        unset($c['table_name']);
        if (isset($tables[$table])) $tables[$table]['columns'][] = $c;
    }
    $column->close();

    $index = $db->prepare("SELECT table_name AS table_name, index_name AS index_name, non_unique AS non_unique, seq_in_index AS seq_in_index, column_name AS column_name, sub_part AS sub_part, index_type AS index_type, collation AS collation FROM information_schema.statistics WHERE table_schema=? ORDER BY table_name, index_name, seq_in_index");
    $index->bind_param('s', $database); $index->execute(); $ir = $index->get_result();
    $indexMap = [];
    while ($i = $ir->fetch_assoc()) {
        $table = (string)$i['table_name'];
        $name = (string)$i['index_name'];
        if (!isset($tables[$table])) continue;
        if (!isset($indexMap[$table][$name])) {
            $indexMap[$table][$name] = [
                'index_name' => $name,
                'unique' => ((int)$i['non_unique']) === 0,
                'index_type' => $i['index_type'],
                'columns' => [],
            ];
        }
        $indexMap[$table][$name]['columns'][] = [
            'column_name' => $i['column_name'],
            'seq_in_index' => (int)$i['seq_in_index'],
            'sub_part' => $i['sub_part'] === null ? null : (int)$i['sub_part'],
            'collation' => $i['collation'],
        ];
    }
    $index->close();

    foreach ($indexMap as $table => $byName) {
        foreach ($byName as $name => $definition) {
            $tables[$table]['indexes'][] = $definition;
            if ($name === 'PRIMARY') $tables[$table]['primary_key'] = $definition;
            elseif ($definition['unique']) $tables[$table]['unique_indexes'][] = $definition;
        }
    }

    $fk = $db->prepare("SELECT k.table_name AS table_name, k.constraint_name AS constraint_name, k.column_name AS column_name, k.ordinal_position AS ordinal_position, k.referenced_table_name AS referenced_table_name, k.referenced_column_name AS referenced_column_name, r.update_rule AS update_rule, r.delete_rule AS delete_rule FROM information_schema.key_column_usage k LEFT JOIN information_schema.referential_constraints r ON r.constraint_schema=k.constraint_schema AND r.table_name=k.table_name AND r.constraint_name=k.constraint_name WHERE k.table_schema=? AND k.referenced_table_name IS NOT NULL ORDER BY k.table_name, k.constraint_name, k.ordinal_position");
    $fk->bind_param('s', $database); $fk->execute(); $fr = $fk->get_result();
    $fkMap = [];
    while ($f = $fr->fetch_assoc()) {
        $table = (string)$f['table_name'];
        $name = (string)$f['constraint_name'];
        if (!isset($tables[$table])) continue;
        if (!isset($fkMap[$table][$name])) {
            $fkMap[$table][$name] = [
                'constraint_name' => $name,
                'referenced_table_name' => $f['referenced_table_name'],
                'update_rule' => $f['update_rule'],
                'delete_rule' => $f['delete_rule'],
                'columns' => [],
            ];
        }
        $fkMap[$table][$name]['columns'][] = [
            'column_name' => $f['column_name'],
            'referenced_column_name' => $f['referenced_column_name'],
            'ordinal_position' => (int)$f['ordinal_position'],
        ];
    }
    $fk->close();
    foreach ($fkMap as $table => $byName) $tables[$table]['foreign_keys'] = array_values($byName);

    $trigger = $db->prepare("SELECT event_object_table AS table_name, trigger_name AS trigger_name, event_manipulation AS event_manipulation, action_timing AS action_timing, action_orientation AS action_orientation, action_condition AS action_condition, action_statement AS action_statement, created AS created, sql_mode AS sql_mode, definer AS definer FROM information_schema.triggers WHERE trigger_schema=? ORDER BY event_object_table, trigger_name");
    $trigger->bind_param('s', $database); $trigger->execute(); $tr = $trigger->get_result();
    $triggerCount = 0;
    while ($t = $tr->fetch_assoc()) {
        $table = (string)$t['table_name'];
        unset($t['table_name']);
        if (isset($tables[$table])) {
            $tables[$table]['triggers'][] = $t;
            $triggerCount++;
        }
    }
    $trigger->close();

    if ($includeDdl) {
        foreach ($tableOrder as $table) {
            $escaped = str_replace('`', '``', $table);
            $ddlRow = $db->query("SHOW CREATE TABLE `$escaped`")->fetch_assoc();
            $tables[$table]['ddl'] = $ddlRow['Create Table'] ?? null;
        }
    }

    $tableList = [];
    foreach ($tableOrder as $table) $tableList[] = $tables[$table];

    return [
        'database' => $database,
        'table_count' => count($tableList),
        'column_count' => array_sum(array_map(static fn(array $t): int => count($t['columns']), $tableList)),
        'index_count' => array_sum(array_map(static fn(array $t): int => count($t['indexes']), $tableList)),
        'foreign_key_count' => array_sum(array_map(static fn(array $t): int => count($t['foreign_keys']), $tableList)),
        'trigger_count' => $triggerCount,
        'tables' => $tableList,
    ];
}

function dbm_plan(array $payload): array {
    $target = trim((string)($payload['target'] ?? ''));
    [$database] = dbm_storage($target);
    $migrationId = trim((string)($payload['migration_id'] ?? ''));
    if (!preg_match('/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,79}$/', $migrationId)) throw new InvalidArgumentException('Invalid migration_id.');
    $statements = $payload['statements'] ?? null;
    if (array_key_exists('results_manager_worlds', $payload)) {
        $worlds = $payload['results_manager_worlds'];
        if ($target !== 'custom' || $statements !== null || !is_array($worlds) || $worlds === [] || count($worlds) > 50) {
            throw new InvalidArgumentException('Provide 1 to 50 CUSTOM worlds to generate Results manager triggers.');
        }
        $statements = [];
        foreach ($worlds as $world) {
            if (!is_string($world) || isset($statements[$world])) throw new InvalidArgumentException('Each world must be unique.');
            $statements[$world] = dbm_results_manager_trigger($world);
        }
        $statements = array_values($statements);
    }
    if (!is_array($statements) || $statements === [] || count($statements) > 50) throw new InvalidArgumentException('statements must contain 1 to 50 items.');
    $allowDestructive = ($payload['allow_destructive'] ?? false) === true;
    $dataMigration = ($payload['data_migration'] ?? false) === true;
    $validated = [];
    foreach ($statements as $sql) {
        if (!is_string($sql)) throw new InvalidArgumentException('Every statement must be a string.');
        $validated[] = dbm_validate_write_sql($sql, $database, $allowDestructive, $dataMigration);
    }
    $plan = ['target' => $target, 'database' => $database, 'migration_id' => $migrationId, 'allow_destructive' => $allowDestructive, 'data_migration' => $dataMigration, 'statements' => array_column($validated, 'sql')];
    $hash = hash('sha256', dbm_canonical($plan));
    $expires = time() + IMC_DBM_PLAN_TTL;
    $signature = hash_hmac('sha256', $hash . '|' . $expires, dbm_secret());
    return ['plan' => $plan, 'analysis' => $validated, 'plan_sha256' => $hash, 'expires_at' => gmdate('c', $expires), 'confirmation_token' => $expires . '.' . $signature];
}

function dbm_verify_plan(array $payload): array {
    $built = dbm_plan($payload);
    $provided = trim((string)($payload['confirmation_token'] ?? ''));
    if (!preg_match('/^(\d+)\.([a-f0-9]{64})$/', $provided, $m)) throw new InvalidArgumentException('Invalid confirmation_token.');
    $expires = (int)$m[1];
    if ($expires < time() || $expires > time() + IMC_DBM_PLAN_TTL + 60) throw new RuntimeException('Confirmation token expired or invalid.', 409);
    $expected = hash_hmac('sha256', $built['plan_sha256'] . '|' . $expires, dbm_secret());
    if (!hash_equals($expected, $m[2])) throw new RuntimeException('Plan changed after confirmation.', 409);
    return $built;
}

function dbm_history(int $limit): array {
    $path = dbm_log_dir() . '/audit.jsonl';
    if (!is_file($path)) return [];
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
    $lines = array_slice($lines, -max(1, min($limit, 200)));
    $out = [];
    foreach (array_reverse($lines) as $line) {
        $row = json_decode($line, true);
        if (is_array($row)) $out[] = $row;
    }
    return $out;
}

function dbm_migration_marker(string $target, string $migrationId): string {
    return dbm_log_dir() . '/completed_' . hash('sha256', $target . '|' . $migrationId) . '.json';
}

function dbm_mcp_result(mixed $id, array $data): never {
    dbm_reply([
        'jsonrpc' => '2.0',
        'id' => $id,
        'result' => [
            'content' => [['type' => 'text', 'text' => json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]],
            'structuredContent' => $data,
            'isError' => false,
        ],
    ]);
}


/* Direct, authenticated data operations for conversational clients. */
function dbm_data_actions(): array {
    return ['read','count','insert','update','delete','delete_one','clear_repository'];
}

function dbm_data_ident(string $name): string {
    if (!preg_match('/^[A-Za-z_][A-Za-z0-9_ ]{0,63}$/D', $name)) throw new InvalidArgumentException('Invalid identifier.');
    return chr(96) . $name . chr(96);
}

function dbm_data_route(array $p): array {
    $gw = imc_world_id(strtoupper(trim((string)($p['game_world_id'] ?? ''))));
    $table = trim((string)($p['table'] ?? ''));
    if (preg_match('/^((?:GW|IMC-?)\d{3})_(.+)$/', $table, $m)) {
        $tableWorld=imc_world_id($m[1]);
        if ($gw !== '' && $gw !== $tableWorld) throw new InvalidArgumentException('game_world_id/table mismatch.');
        $gw=$tableWorld;
        if(preg_match('/^IMC00[1-8]$/',$gw)){
            $suffix=preg_replace('/^IMC[ _]/','',$m[2]);$suffix=str_replace(' ','_',$suffix);
            $table=$gw.'_'.($suffix==='Match_Report'?'Match_Reports':$suffix);
        }
    }
    $target = trim((string)($p['target'] ?? ''));
    if ($gw !== '') {
        $routes = ['GW002'=>'gold','GW003'=>'gold','GW007'=>'gold','GW008'=>'gold'];
        foreach(range(1,8) as $n)$routes[sprintf('IMC%03d',$n)]='custom';
        if (!isset($routes[$gw])) throw new InvalidArgumentException('Unknown game_world_id.');
        if ($target !== '' && $target !== $routes[$gw]) throw new InvalidArgumentException('game_world_id/target mismatch.');
        $target = $routes[$gw];
    }
    if ($table === '') {
        $repo = trim((string)($p['repository'] ?? ''));
        if ($repo === '') throw new InvalidArgumentException('table or repository required.');
        $suffix=['IMC Results'=>'Results','IMC Schedule'=>'Schedule','IMC Match Report'=>'Match_Reports','IMC Transfer'=>'Transfers','IMC Transfers'=>'Transfers','IMC Player Codex'=>'Player_Codex','IMC Trophy Room'=>'Trophy_Room'];
        $table=$gw!==''&&preg_match('/^IMC00[1-8]$/',$gw)?$gw.'_'.($suffix[$repo]??str_replace(' ','_',$repo)):($gw!==''?$gw.'_'.$repo:$repo);
    }
    dbm_data_ident($table);
    if (!in_array($target, ['core','gold','custom','imc'], true)) throw new InvalidArgumentException('target or known game_world_id required.');
    return [$target, $table, $gw];
}

function dbm_data_statement(mysqli $db, string $sql, array $values = []): mysqli_stmt {
    $s = $db->prepare($sql);
    if ($values !== []) {
        $types = '';
        foreach ($values as $value) {
            if (!is_scalar($value) && $value !== null) throw new InvalidArgumentException('Values must be scalar or null; encode JSON columns as strings.');
            $types .= is_int($value) ? 'i' : (is_float($value) ? 'd' : 's');
        }
        $s->bind_param($types, ...$values);
    }
    $s->execute();
    return $s;
}

function dbm_data_predicate(array $where, array $columns, array &$values): string {
    $parts = [];
    foreach ($where as $column => $value) {
        if (!isset($columns[$column])) throw new InvalidArgumentException('Unknown column: ' . $column);
        $parts[] = dbm_data_ident((string)$column) . ' <=> ?';
        $values[] = $value;
    }
    return $parts === [] ? '1=1' : implode(' AND ', $parts);
}

function dbm_data_operation(array $p): array {
    $action = (string)($p['action'] ?? '');
    if (!in_array($action, dbm_data_actions(), true)) throw new InvalidArgumentException('Unknown data action.');
    [$target, $table, $gw] = dbm_data_route($p);
    [$database, $db] = dbm_storage($target);
    $qt = dbm_data_ident($table);
    $columns = [];
    $cr = $db->query('SHOW COLUMNS FROM ' . $qt);
    while ($c = $cr->fetch_assoc()) $columns[$c['Field']] = $c;
    $cr->free();
    $where = $p['where'] ?? [];
    if (!is_array($where)) throw new InvalidArgumentException('where must be an object.');
    if (in_array($action, ['update','delete','delete_one'], true) && $where === []) throw new InvalidArgumentException('where required; use clear_repository to remove all rows.');
    if ($action === 'clear_repository' && $where !== []) throw new InvalidArgumentException('clear_repository removes the whole table; use delete for filtered removal.');
    if ($action === 'insert' && $where !== []) throw new InvalidArgumentException('insert does not accept where.');
    $values = [];
    $predicate = dbm_data_predicate($where, $columns, $values);
    $base = ['ok'=>true,'action'=>$action,'target'=>$target,'database'=>$database,'table'=>$table,'game_world_id'=>$gw !== '' ? $gw : null];
    if ($action === 'read') {
        $limit = min(500, max(1, (int)($p['limit'] ?? 100)));
        $s = dbm_data_statement($db, 'SELECT * FROM ' . $qt . ' WHERE ' . $predicate . ' LIMIT ' . ($limit + 1), $values);
        $rows = $s->get_result()->fetch_all(MYSQLI_ASSOC); $s->close();
        $truncated = count($rows) > $limit;
        return $base + ['rows'=>array_slice($rows,0,$limit),'truncated'=>$truncated];
    }
    $count = static function () use ($db,$qt,$predicate,$values): int {
        $s = dbm_data_statement($db, 'SELECT COUNT(*) n FROM ' . $qt . ' WHERE ' . $predicate, $values);
        $n = (int)$s->get_result()->fetch_assoc()['n']; $s->close(); return $n;
    };
    if ($action === 'count') return $base + ['count'=>$count()];
    $record = ['action'=>$action,'target'=>$target,'database'=>$database,'table'=>$table,'request_sha256'=>hash('sha256',dbm_canonical($p))];
    // Serialize operations through this entrypoint on the same table.
    $lock = 'dbm-data-' . substr(hash('sha256',$database . '.' . $table),0,48);
    $ls = dbm_data_statement($db, 'SELECT GET_LOCK(?, 5) acquired', [$lock]);
    $acquired = (int)$ls->get_result()->fetch_assoc()['acquired']; $ls->close();
    if ($acquired !== 1) throw new RuntimeException('Repository busy; no operation executed.',409);
    $begun = false; $committed = false; $affected = 0;
    try {
        dbm_audit($record + ['status'=>'started']);
        $db->begin_transaction(); $begun = true;
        $before = $count();
        if ($action === 'delete_one' && $before > 1) throw new InvalidArgumentException('Multiple rows matched; specify a unique record.');
        $insertId = null;
        if ($action === 'insert' || $action === 'update') {
            $data = $p[$action === 'insert' ? 'row' : 'set'] ?? null;
            if (!is_array($data) || $data === []) throw new InvalidArgumentException('Nonempty row/set required.');
            $names = []; $writeValues = [];
            foreach ($data as $column => $value) {
                if (!isset($columns[$column])) throw new InvalidArgumentException('Unknown column: ' . $column);
                if ($column === 'game_world_id' && is_string($value)) $value=imc_world_id($value);
                if ($column === 'game_world_id' && $gw !== '' && $value !== $gw) throw new InvalidArgumentException('game_world_id mismatch.');
                $names[] = dbm_data_ident((string)$column); $writeValues[] = $value;
            }
            if ($action === 'insert') {
                $sql = 'INSERT INTO ' . $qt . ' (' . implode(',',$names) . ') VALUES (' . implode(',',array_fill(0,count($names),'?')) . ')';
            } else {
                $sql = 'UPDATE ' . $qt . ' SET ' . implode(',',array_map(static fn($n) => $n . '=?',$names)) . ' WHERE ' . $predicate;
                $writeValues = array_merge($writeValues,$values);
            }
            $s = dbm_data_statement($db,$sql,$writeValues);
            $affected = $s->affected_rows; $insertId = $s->insert_id; $s->close();
        } else {
            $s = dbm_data_statement($db,'DELETE FROM ' . $qt . ' WHERE ' . $predicate . ($action === 'delete_one' ? ' LIMIT 1' : ''),$values);
            $affected = $s->affected_rows; $s->close();
        }
        $after = $count();
        if (in_array($action,['delete','delete_one','clear_repository'],true) && $after !== 0) throw new RuntimeException('Delete verification failed.');
        $db->commit(); $committed = true; $begun = false;
        dbm_audit($record + ['status'=>'success','before_count'=>$before,'after_count'=>$after,'affected_rows'=>$affected]);
        $worldcup=[];
        if (in_array($action,['insert','update'],true) && preg_match('/^(?:IMC-?\d{3}|GW\d{3})_(?:IMC_)?Schedule$/D',$table)) {
            try {
                $root=dirname(__DIR__,3);
                require_once $root.'/imc-universal-gateway/core.php';
                require_once $root.'/imc-universal-gateway/worldcup-automation.php';
                $cfg=imc_cfg();$physical=imc_physical_table($table);
                foreach(imc_world_catalog($cfg) as $entry)if($table===$entry['legacy_id'].'_IMC_Schedule')$physical=str_replace('-','',(string)$entry['imc_id']).'_Schedule';
                if(imc_wc_target($physical)!==null)$worldcup=imc_wc_import(imc_db($cfg,$database),$physical,true,fn()=>0)['normalization'];
            } catch(Throwable $e) {
                error_log('World Cup reconciliation after schedule write: '.$e->getMessage());
                $worldcup=['worldcup'=>['status'=>'pending_retry']];
            }
        }
        return $base + ['before_count'=>$before,'after_count'=>$after,'affected_rows'=>$affected,'insert_id'=>$insertId,'committed'=>true,'normalization'=>$worldcup];
    } catch (Throwable $e) {
        if ($begun) $db->rollback();
        dbm_audit($record + ['status'=>$committed ? 'committed_with_error' : 'failed','affected_rows'=>$affected,'error'=>$e->getMessage()]);
        if ($committed) throw new RuntimeException('Operation committed, but post-commit reporting failed: ' . $e->getMessage(), 500);
        throw $e;
    } finally {
        $s = dbm_data_statement($db,'SELECT RELEASE_LOCK(?)',[$lock]); $s->close();
    }
}

function dbm_data_tools(): array {
    $tools = [];
    $descriptions = [
        'read'=>'Read rows from authoritative IMC MySQL. where is an equality filter.',
        'count'=>'Count matching rows in authoritative IMC MySQL.',
        'insert'=>'Insert one explicitly requested row into IMC MySQL.',
        'update'=>'Update rows matching the nonempty equality filter where.',
        'delete'=>'Delete all rows matching the nonempty equality filter where.',
        'delete_one'=>'Delete one uniquely identified row; fail if multiple rows match.',
        'clear_repository'=>'Delete ALL rows in the selected repository, preserving its table and triggers. Use only for an explicit request to empty that repository.'
    ];
    foreach ($descriptions as $name=>$description) {
        $properties = ['target'=>['type'=>'string','enum'=>['core','gold','custom','imc']],'game_world_id'=>['type'=>'string'],'table'=>['type'=>'string'],'repository'=>['type'=>'string']];
        $required = [];
        if (in_array($name,['read','count','update','delete','delete_one'],true)) $properties['where']=['type'=>'object','additionalProperties'=>true];
        if (in_array($name,['update','delete','delete_one'],true)) $required[]='where';
        if ($name==='read') $properties['limit']=['type'=>'integer','minimum'=>1,'maximum'=>500];
        if ($name==='insert') { $properties['row']=['type'=>'object','additionalProperties'=>true]; $required[]='row'; }
        if ($name==='update') { $properties['set']=['type'=>'object','additionalProperties'=>true]; $required[]='set'; }
        $readOnly = in_array($name,['read','count'],true);
        $tools[]=['name'=>$name,'description'=>$description . ' Supply target+table, or game_world_id+repository for automatic routing.','inputSchema'=>['type'=>'object','properties'=>$properties,'required'=>$required,'additionalProperties'=>false],'annotations'=>['readOnlyHint'=>$readOnly,'destructiveHint'=>!$readOnly && $name!=='insert','openWorldHint'=>false]];
    }
    return $tools;
}


function dbm_mcp_tools(): array {
    return array_merge(dbm_data_tools(), [
        ['name'=>'health','description'=>'Read-only connectivity check for the three authorized IMC MySQL databases.','inputSchema'=>['type'=>'object','properties'=>(object)[],'additionalProperties'=>false]],
        ['name'=>'schema','description'=>'Read the authoritative MySQL structure of one authorized database, including tables, columns, keys, indexes, foreign keys, triggers and optional table DDL.','inputSchema'=>['type'=>'object','properties'=>['target'=>['type'=>'string','enum'=>['core','gold','custom','imc']],'include_ddl'=>['type'=>'boolean','default'=>false]],'required'=>['target'],'additionalProperties'=>false]],
        ['name'=>'schema_diff','description'=>'Read-only structural comparison between MySQL schemas/tables or an explicitly supplied reference schema. Reports IDENTICAL, MISSING, EXTRA and DIFFERENT without applying corrections.','inputSchema'=>['type'=>'object','properties'=>['left_target'=>['type'=>'string','enum'=>['core','gold','custom','imc']],'left_table'=>['type'=>'string'],'right_target'=>['type'=>'string','enum'=>['core','gold','custom','imc']],'right_table'=>['type'=>'string'],'reference_schema'=>['type'=>'object']], 'required'=>['left_target'],'additionalProperties'=>false]],
        ['name'=>'data_audit','description'=>'Read-only data consistency and anomaly audit using structural, relational and objectively verifiable rules. Never corrects data.','inputSchema'=>['type'=>'object','properties'=>['target'=>['type'=>'string','enum'=>['core','gold','custom','imc']],'table'=>['type'=>'string'],'tables'=>['type'=>'array','items'=>['type'=>'string']],'gw'=>['type'=>'string','pattern'=>'^GW[0-9]{3}$'],'repository'=>['type'=>'string'],'sample_limit'=>['type'=>'integer','minimum'=>1,'maximum'=>100,'default'=>20]],'required'=>['target'],'additionalProperties'=>false]],
        ['name'=>'read_query','description'=>'Execute one read-only SELECT, SHOW, DESCRIBE or EXPLAIN query.','inputSchema'=>['type'=>'object','properties'=>['target'=>['type'=>'string','enum'=>['core','gold','custom','imc']],'sql'=>['type'=>'string'],'limit'=>['type'=>'integer','minimum'=>1,'maximum'=>500]],'required'=>['target','sql'],'additionalProperties'=>false]],
        ['name'=>'plan_migration','description'=>'Validate a controlled MySQL migration and return a short-lived confirmation token. Does not modify the database. INSERT, UPDATE and DELETE require data_migration=true.','inputSchema'=>['type'=>'object','properties'=>['target'=>['type'=>'string','enum'=>['core','gold','custom','imc']],'migration_id'=>['type'=>'string'],'statements'=>['type'=>'array','minItems'=>1,'maxItems'=>50,'items'=>['type'=>'string']],'allow_destructive'=>['type'=>'boolean','default'=>false],'data_migration'=>['type'=>'boolean','default'=>false]],'required'=>['target','migration_id','statements'],'additionalProperties'=>false]],
        ['name'=>'execute_migration','description'=>'Execute the exact previously planned migration. This modifies MySQL and requires its confirmation token. DML plans must preserve data_migration=true.','inputSchema'=>['type'=>'object','properties'=>['target'=>['type'=>'string','enum'=>['core','gold','custom','imc']],'migration_id'=>['type'=>'string'],'statements'=>['type'=>'array','minItems'=>1,'maxItems'=>50,'items'=>['type'=>'string']],'allow_destructive'=>['type'=>'boolean','default'=>false],'data_migration'=>['type'=>'boolean','default'=>false],'confirmation_token'=>['type'=>'string']],'required'=>['target','migration_id','statements','confirmation_token'],'additionalProperties'=>false]],
        ['name'=>'history','description'=>'Read the protected Database Manager audit history.','inputSchema'=>['type'=>'object','properties'=>['limit'=>['type'=>'integer','minimum'=>1,'maximum'=>200]],'additionalProperties'=>false]],
    ]);
}

function dbm_health_data(): array {
    $databases = [];
    foreach (smm_storage_registry() as $target => $definition) {
        try {
            $db = smm_storage_db($target);
            $selected = (string)$db->query('SELECT DATABASE() db')->fetch_assoc()['db'];
            $databases[$target] = ['ok'=>hash_equals($definition['database'],$selected),'database'=>$selected,'mysql_version'=>$db->server_info];
        } catch (Throwable $e) {
            $databases[$target] = ['ok'=>false,'database'=>$definition['database'],'error'=>$e->getMessage()];
        }
    }
    require_once dirname(__DIR__,3).'/site-data/core/change-signal.php';
    return ['ok'=>!in_array(false,array_column($databases,'ok'),true),'version'=>IMC_DBM_VERSION,'mode'=>'ready','databases'=>$databases,'site_changes'=>imc_change_delivery_health()];
}

function dbm_execute_plan(array $payload): array {
    $verified = dbm_verify_plan($payload);
    $plan = $verified['plan'];
    $marker = dbm_migration_marker($plan['target'], $plan['migration_id']);
    if (is_file($marker)) throw new RuntimeException('Migration already executed successfully.', 409);
    [$database, $db] = dbm_storage($plan['target']);
    $before = dbm_schema($db, $database, false);
    $results = []; $started = microtime(true);
    try {
        foreach ($plan['statements'] as $index => $sql) $results[] = ['statement'=>$index+1,'sha256'=>hash('sha256',$sql)] + dbm_query($db,$sql,1);
        $after = dbm_schema($db, $database, false);
        $record = ['action'=>'execute_migration','target'=>$plan['target'],'database'=>$database,'migration_id'=>$plan['migration_id'],'data_migration'=>$plan['data_migration'],'plan_sha256'=>$verified['plan_sha256'],'status'=>'success','statement_count'=>count($plan['statements']),'duration_ms'=>(int)round((microtime(true)-$started)*1000),'before'=>['tables'=>$before['table_count'],'columns'=>$before['column_count']],'after'=>['tables'=>$after['table_count'],'columns'=>$after['column_count']]];
        dbm_audit($record);
        if (file_put_contents($marker,json_encode($record,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),LOCK_EX)===false) throw new RuntimeException('Migration completed but idempotency marker could not be written.');
        return ['ok'=>true]+$record+['results'=>$results];
    } catch (Throwable $e) {
        dbm_audit(['action'=>'execute_migration','target'=>$plan['target'],'database'=>$database,'migration_id'=>$plan['migration_id'],'data_migration'=>$plan['data_migration'],'plan_sha256'=>$verified['plan_sha256'],'status'=>'failed','completed_statements'=>count($results),'error'=>$e->getMessage()]);
        throw $e;
    }
}

function dbm_cleanup_unused_gw_tables(array $payload): array {
    $target = trim((string)($payload['target'] ?? ''));
    if (!in_array($target, ['gold','custom'], true)) throw new InvalidArgumentException('Cleanup target must be gold or custom.');
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_EMPTY_GW_CLEANUP') throw new InvalidArgumentException('Explicit cleanup confirmation required.');
    $protected = $target === 'gold' ? ['GW002','GW003','GW007','GW008'] : ['GW001','GW004','GW005','GW006','GW009','GW010'];
    [$database, $db] = dbm_storage($target);
    $result = $db->query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'");
    $candidates = [];
    while ($row = $result->fetch_assoc()) {
        $table = (string)$row['TABLE_NAME'];
        if (!preg_match('/^(GW[0-9]{3})_IMC (Results|Schedule|Match Report|Transfers|Player Codex|SM Player Stats)$/', $table, $m)) continue;
        if (in_array($m[1], $protected, true)) continue;
        $candidates[] = $table;
    }
    $result->free(); sort($candidates, SORT_STRING);
    $dropped=[]; $skipped=[]; $errors=[];
    foreach ($candidates as $table) {
        $quoted = chr(96) . str_replace(chr(96), chr(96).chr(96), $table) . chr(96);
        try {
            $cr=$db->query("SELECT COUNT(*) AS c FROM ".$quoted); $count=(int)$cr->fetch_assoc()['c']; $cr->free();
            if ($count !== 0) { $skipped[]=['table'=>$table,'rows'=>$count]; continue; }
            $db->query("DROP TABLE ".$quoted); $dropped[]=$table;
        } catch (Throwable $e) { $errors[]=['table'=>$table,'error'=>$e->getMessage()]; }
    }
    $record=['action'=>'cleanup_unused_gw_tables','target'=>$target,'database'=>$database,'protected_gws'=>$protected,'candidate_count'=>count($candidates),'dropped_count'=>count($dropped),'skipped_nonempty_count'=>count($skipped),'error_count'=>count($errors),'status'=>$errors===[]?'success':'partial'];
    dbm_audit($record);
    return ['ok'=>$errors===[]]+$record+['dropped'=>$dropped,'skipped_nonempty'=>$skipped,'errors'=>$errors];
}

function dbm_cleanup_empty_non_imc_tables(array $payload): array {
    $target = trim((string)($payload['target'] ?? ''));
    if (!in_array($target, ['core','gold','custom','imc'], true)) throw new InvalidArgumentException('Cleanup target must be core, gold or custom.');
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_EMPTY_NON_IMC_CLEANUP') throw new InvalidArgumentException('Explicit cleanup confirmation required.');
    [$database, $db] = dbm_storage($target);
    $result = $db->query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'");
    $candidates=[];
    while ($row=$result->fetch_assoc()) {
        $table=(string)$row['TABLE_NAME'];
        if (stripos($table,'IMC') !== false) continue;
        $candidates[]=$table;
    }
    $result->free(); sort($candidates,SORT_STRING);
    $dropped=[]; $skipped=[]; $errors=[];
    foreach ($candidates as $table) {
        $quoted=chr(96).str_replace(chr(96),chr(96).chr(96),$table).chr(96);
        try {
            $cr=$db->query("SELECT COUNT(*) AS c FROM ".$quoted); $count=(int)$cr->fetch_assoc()['c']; $cr->free();
            if ($count !== 0) { $skipped[]=['table'=>$table,'rows'=>$count]; continue; }
            $db->query("DROP TABLE ".$quoted); $dropped[]=$table;
        } catch (Throwable $e) { $errors[]=['table'=>$table,'error'=>$e->getMessage()]; }
    }
    $record=['action'=>'cleanup_empty_non_imc_tables','target'=>$target,'database'=>$database,'candidate_count'=>count($candidates),'dropped_count'=>count($dropped),'skipped_nonempty_count'=>count($skipped),'error_count'=>count($errors),'status'=>$errors===[]?'success':'partial'];
    dbm_audit($record);
    return ['ok'=>$errors===[]]+$record+['dropped'=>$dropped,'skipped_nonempty'=>$skipped,'errors'=>$errors];
}

function dbm_cleanup_gold_legacy_gw_tables(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_GOLD_LEGACY_GW_CLEANUP') throw new InvalidArgumentException('Explicit cleanup confirmation required.');
    $tables = ['gw_competition_editions','gw_competitions','gw_countries','gw_fixture_results','gw_fixtures','gw_game_worlds','gw_import_runs','gw_match_commentary','gw_match_events','gw_match_lineup_players','gw_match_lineups','gw_match_reports','gw_match_tactics_snapshots','gw_match_team_stats','gw_national_teams','gw_player_db_update_batches','gw_player_profile_snapshots','gw_players','gw_seasons','gw_sm_user_assignments','gw_sm_users','gw_source_captures','gw_source_dom_nodes','gw_source_fragments','gw_source_page_types','gw_tactic_snapshots','gw_transfer_summary_snapshots','gw_transfers','gw_world_clubs'];
    [$database,$db]=dbm_storage('gold');
    $existing=[]; $rs=$db->query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'");
    while($row=$rs->fetch_assoc()) $existing[(string)$row['TABLE_NAME']]=true; $rs->free();
    $dropped=[]; $missing=[]; $errors=[];
    foreach($tables as $table) {
        if(!isset($existing[$table])) { $missing[]=$table; continue; }
        $quoted=chr(96).$table.chr(96);
        try { $db->query("DROP TABLE ".$quoted); $dropped[]=$table; }
        catch(Throwable $e) { $errors[]=['table'=>$table,'error'=>$e->getMessage()]; }
    }
    $record=['action'=>'cleanup_gold_legacy_gw_tables','target'=>'gold','database'=>$database,'requested_count'=>count($tables),'dropped_count'=>count($dropped),'missing_count'=>count($missing),'error_count'=>count($errors),'status'=>$errors===[]?'success':'partial'];
    dbm_audit($record);
    return ['ok'=>$errors===[]]+$record+['dropped'=>$dropped,'missing'=>$missing,'errors'=>$errors];
}

function dbm_finish_gold_legacy_cleanup(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_GOLD_LEGACY_FK_CLEANUP') throw new InvalidArgumentException('Explicit cleanup confirmation required.');
    [$database,$db]=dbm_storage('gold');
    $constraints=[
        ['gw_match_reports','fk_gw_match_reports_game_world_id_gw_game_worlds_game_b1d8597567'],
        ['gw_seasons','fk_gw_seasons_game_world_id_gw_game_worlds_game_world_id_3'],
        ['gw_source_captures','fk_gw_source_captures_game_world_id_gw_game_worlds_ga_22fcdb997e'],
        ['gw_match_reports','fk_gw_match_reports_capture_id_gw_source_captures_capture_id_54'],
        ['gw_seasons','fk_gw_seasons_valid_from_capture_id_gw_source_capture_ad0d3496c3'],
        ['gw_source_captures','fk_gw_source_captures_parent_capture_id_gw_source_cap_cc74f657e6']
    ];
    $tables=['gw_match_reports','gw_seasons','gw_source_captures','gw_game_worlds'];
    $droppedFk=[]; $droppedTables=[]; $errors=[];
    foreach($constraints as [$table,$fk]) {
        try { $db->query("ALTER TABLE ".chr(96).$table.chr(96)." DROP FOREIGN KEY ".chr(96).$fk.chr(96)); $droppedFk[]=$fk; }
        catch(Throwable $e) { $errors[]=['object'=>$fk,'error'=>$e->getMessage()]; }
    }
    foreach($tables as $table) {
        try { $db->query("DROP TABLE ".chr(96).$table.chr(96)); $droppedTables[]=$table; }
        catch(Throwable $e) { $errors[]=['object'=>$table,'error'=>$e->getMessage()]; }
    }
    $record=['action'=>'finish_gold_legacy_cleanup','target'=>'gold','database'=>$database,'dropped_fk_count'=>count($droppedFk),'dropped_table_count'=>count($droppedTables),'error_count'=>count($errors),'status'=>$errors===[]?'success':'partial'];
    dbm_audit($record);
    return ['ok'=>$errors===[]]+$record+['dropped_foreign_keys'=>$droppedFk,'dropped_tables'=>$droppedTables,'errors'=>$errors];
}

function dbm_cleanup_custom_legacy_gw_tables(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_CUSTOM_LEGACY_GW_CLEANUP') throw new InvalidArgumentException('Explicit cleanup confirmation required.');
    $tables=['gw_competition_editions','gw_competitions','gw_fixture_results','gw_fixtures','gw_game_worlds','gw_identity_matches','gw_import_runs','gw_match_commentary','gw_match_events','gw_match_lineup_players','gw_match_lineups','gw_match_reports','gw_match_tactics_snapshots','gw_match_team_stats','gw_national_teams','gw_player_db_update_batches','gw_player_profile_snapshots','gw_player_stat_snapshots','gw_player_state_snapshots','gw_players','gw_seasons','gw_sm_user_assignments','gw_sm_users','gw_source_captures','gw_source_dom_nodes','gw_source_fragments','gw_source_page_types','gw_source_payloads','gw_squad_members','gw_squads','gw_tactic_snapshots','gw_transfer_summary_snapshots','gw_transfers','gw_world_clubs'];
    [$database,$db]=dbm_storage('custom');
    $existing=[]; $rs=$db->query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'");
    while($row=$rs->fetch_assoc()) $existing[(string)$row['TABLE_NAME']]=true; $rs->free();
    $dropped=[]; $missing=[]; $errors=[];
    foreach($tables as $table) {
        if(!isset($existing[$table])) { $missing[]=$table; continue; }
        try { $db->query("DROP TABLE ".chr(96).$table.chr(96)); $dropped[]=$table; }
        catch(Throwable $e) { $errors[]=['table'=>$table,'error'=>$e->getMessage()]; }
    }
    $record=['action'=>'cleanup_custom_legacy_gw_tables','target'=>'custom','database'=>$database,'requested_count'=>count($tables),'dropped_count'=>count($dropped),'missing_count'=>count($missing),'error_count'=>count($errors),'status'=>$errors===[]?'success':'partial'];
    dbm_audit($record);
    return ['ok'=>$errors===[]]+$record+['dropped'=>$dropped,'missing'=>$missing,'errors'=>$errors];
}

function dbm_finish_custom_legacy_cleanup(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_CUSTOM_LEGACY_FK_CLEANUP') throw new InvalidArgumentException('Explicit cleanup confirmation required.');
    [$database,$db]=dbm_storage('custom');
    $tables=['gw_match_reports','gw_seasons','gw_source_captures','gw_game_worlds'];
    $tableSet=array_fill_keys($tables,true);
    $constraints=[];
    $rs=$db->query("SELECT TABLE_NAME,CONSTRAINT_NAME,REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL");
    while($row=$rs->fetch_assoc()) {
        if(isset($tableSet[(string)$row['REFERENCED_TABLE_NAME']])) $constraints[]=[(string)$row['TABLE_NAME'],(string)$row['CONSTRAINT_NAME']];
    }
    $rs->free();
    $droppedFk=[]; $droppedTables=[]; $errors=[];
    foreach($constraints as [$table,$fk]) {
        try { $db->query("ALTER TABLE ".chr(96).$table.chr(96)." DROP FOREIGN KEY ".chr(96).$fk.chr(96)); $droppedFk[]=$fk; }
        catch(Throwable $e) { $errors[]=['object'=>$fk,'error'=>$e->getMessage()]; }
    }
    foreach($tables as $table) {
        try { $db->query("DROP TABLE ".chr(96).$table.chr(96)); $droppedTables[]=$table; }
        catch(Throwable $e) { $errors[]=['object'=>$table,'error'=>$e->getMessage()]; }
    }
    $record=['action'=>'finish_custom_legacy_cleanup','target'=>'custom','database'=>$database,'dropped_fk_count'=>count($droppedFk),'dropped_table_count'=>count($droppedTables),'error_count'=>count($errors),'status'=>$errors===[]?'success':'partial'];
    dbm_audit($record);
    return ['ok'=>$errors===[]]+$record+['dropped_foreign_keys'=>$droppedFk,'dropped_tables'=>$droppedTables,'errors'=>$errors];
}

function dbm_owner_selected_table_cleanup(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_OWNER_SELECTED_TABLE_CLEANUP') throw new InvalidArgumentException('Explicit owner confirmation required.');
    $target=trim((string)($payload['target'] ?? ''));
    $sets=[
      'gold'=>['GW002_IMC SM Player Stats','GW002_results','GW002_schedule','GW002_transfers','GW003_IMC SM Player Stats','GW003_results','GW003_schedule','GW003_transfers','GW007_IMC SM Player Stats','GW007_results','GW007_transfers','GW008_IMC SM Player Stats','GW008_results','GW008_schedule','GW008_transfers'],
      'custom'=>['GW001_player_codex','GW001_results','GW001_schedule','GW001_transfers','GW005_IMC Match Report','GW004_IMC SM Player Stats','GW004_results','GW004_transfers','GW005_IMC SM Player Stats','GW005_results','GW005_transfers','GW006_IMC SM Player Stats','GW006_results','GW006_transfers','GW009_IMC SM Player Stats','GW009_player_codex','GW009_results','GW009_schedule','GW009_transfers','GW010_IMC SM Player Stats']
    ];
    if(!isset($sets[$target])) throw new InvalidArgumentException('Target must be gold or custom.');
    [$database,$db]=dbm_storage($target); $dropped=[]; $missing=[]; $errors=[];
    foreach($sets[$target] as $table) {
      $quoted=chr(96).str_replace(chr(96),chr(96).chr(96),$table).chr(96);
      $rs=$db->query("SELECT COUNT(*) c FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='".str_replace("'","''",$table)."'");
      $exists=(int)$rs->fetch_assoc()['c']>0; $rs->free();
      if(!$exists){$missing[]=$table;continue;}
      try{$db->query("DROP TABLE ".$quoted);$dropped[]=$table;}catch(Throwable $e){$errors[]=['table'=>$table,'error'=>$e->getMessage()];}
    }
    $record=['action'=>'owner_selected_table_cleanup','target'=>$target,'database'=>$database,'requested_count'=>count($sets[$target]),'dropped_count'=>count($dropped),'missing_count'=>count($missing),'error_count'=>count($errors),'status'=>$errors===[]?'success':'partial'];
    dbm_audit($record);
    return ['ok'=>$errors===[]]+$record+['dropped'=>$dropped,'missing'=>$missing,'errors'=>$errors];
}

function dbm_owner_selected_custom_cleanup_v2(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_OWNER_SELECTED_CUSTOM_V2') throw new InvalidArgumentException('Explicit owner confirmation required.');
    $tables=['GW001_IMC Results Report','GW001_IMC SM Player Stats','GW005_player_codex'];
    [$database,$db]=dbm_storage('custom'); $dropped=[]; $missing=[]; $errors=[];
    foreach($tables as $table) {
      $quoted=chr(96).str_replace(chr(96),chr(96).chr(96),$table).chr(96);
      $rs=$db->query("SELECT COUNT(*) c FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='".str_replace("'","''",$table)."'");
      $exists=(int)$rs->fetch_assoc()['c']>0; $rs->free();
      if(!$exists){$missing[]=$table;continue;}
      try{$db->query("DROP TABLE ".$quoted);$dropped[]=$table;}catch(Throwable $e){$errors[]=['table'=>$table,'error'=>$e->getMessage()];}
    }
    $record=['action'=>'owner_selected_custom_cleanup_v2','target'=>'custom','database'=>$database,'requested_count'=>count($tables),'dropped_count'=>count($dropped),'missing_count'=>count($missing),'error_count'=>count($errors),'status'=>$errors===[]?'success':'partial'];
    dbm_audit($record);
    return ['ok'=>$errors===[]]+$record+['dropped'=>$dropped,'missing'=>$missing,'errors'=>$errors];
}

function dbm_remove_gw001_obsolete_tables(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_GW001_OBSOLETE_CLEANUP') throw new InvalidArgumentException('Explicit owner confirmation required.');
    $tables=['GW001_IMC Results Report','GW001_IMC SM Player Stats'];
    [$database,$db]=dbm_storage('custom'); $dropped=[]; $errors=[];
    foreach($tables as $table) {
      try{$db->query("DROP TABLE ".chr(96).$table.chr(96));$dropped[]=$table;}catch(Throwable $e){$errors[]=['table'=>$table,'error'=>$e->getMessage()];}
    }
    $record=['action'=>'remove_gw001_obsolete_tables','target'=>'custom','database'=>$database,'dropped_count'=>count($dropped),'error_count'=>count($errors),'status'=>$errors===[]?'success':'partial'];
    dbm_audit($record); return ['ok'=>$errors===[]]+$record+['dropped'=>$dropped,'errors'=>$errors];
}

function dbm_remove_gw005_legacy_player_codex(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_GW005_LEGACY_CODEX_CLEANUP') throw new InvalidArgumentException('Explicit owner confirmation required.');
    [$database,$db]=dbm_storage('custom'); $table='GW005_player_codex';
    try { $db->query("DROP TABLE ".chr(96).$table.chr(96)); $record=['action'=>'remove_gw005_legacy_player_codex','target'=>'custom','database'=>$database,'status'=>'success']; dbm_audit($record); return ['ok'=>true]+$record+['dropped'=>$table]; }
    catch(Throwable $e) { $record=['action'=>'remove_gw005_legacy_player_codex','target'=>'custom','database'=>$database,'status'=>'error']; dbm_audit($record); return ['ok'=>false]+$record+['error'=>$e->getMessage()]; }
}

function dbm_sync_game_world_seasons(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_SEASON_SYNC') throw new InvalidArgumentException('Explicit season sync confirmation required.');
    [, $core] = dbm_storage('core');
    $rs=$core->query("SELECT game_world_id,imc_season,soccer_manager_season,imc_season_start_date,imc_season_end_date FROM ".chr(96)."IMC Game World Season".chr(96)." ORDER BY game_world_id,imc_season");
    $rows=[]; while($row=$rs->fetch_assoc()) $rows[]=$row; $rs->free();
    $routing=['gold'=>['GW002','GW003','GW007','GW008'],'custom'=>['GW001','GW004','GW005','GW006','GW009','GW010']];
    $summary=[];
    foreach($routing as $target=>$gws) {
        [$database,$db]=dbm_storage($target);
        $allowed=array_fill_keys($gws,true); $wanted=[];
        foreach($rows as $row) if(isset($allowed[$row['game_world_id']])) $wanted[]=$row;
        $db->begin_transaction();
        try {
            $db->query("DELETE FROM ".chr(96)."IMC_Game_World_Season".chr(96));
            $stmt=$db->prepare("INSERT INTO ".chr(96)."IMC_Game_World_Season".chr(96)." (game_world_id,imc_season,soccer_manager_season,imc_season_start_date,imc_season_end_date) VALUES (?,?,?,?,?)");
            foreach($wanted as $row) {
                $gw=(string)$row['game_world_id']; $season=(int)$row['imc_season'];
                $sm=$row['soccer_manager_season']===null?null:(int)$row['soccer_manager_season'];
                $start=$row['imc_season_start_date']; $end=$row['imc_season_end_date'];
                $stmt->bind_param('siiss',$gw,$season,$sm,$start,$end); $stmt->execute();
            }
            $stmt->close(); $db->commit();
            $summary[$target]=['database'=>$database,'rows'=>count($wanted),'game_worlds'=>$gws];
        } catch(Throwable $e) { $db->rollback(); throw $e; }
    }
    $record=['action'=>'sync_game_world_seasons','status'=>'success','core_rows'=>count($rows),'targets'=>$summary];
    dbm_audit($record); return ['ok'=>true]+$record;
}

function dbm_standardize_imc_table_names(array $payload): array {
    if (trim((string)($payload['confirm'] ?? '')) !== 'AUTHORIZED_IMC_UNDERSCORE_STANDARDIZATION') throw new InvalidArgumentException('Explicit owner confirmation required.');
    $routing=['gold'=>['GW002','GW003','GW007','GW008'],'custom'=>['GW001','GW004','GW005','GW006','GW009','GW010']];
    $repoMap=['IMC Match Report'=>'IMC_Match_Report','IMC Player Codex'=>'IMC_Player_Codex','IMC Results'=>'IMC_Results','IMC Schedule'=>'IMC_Schedule','IMC Transfers'=>'IMC_Transfers'];
    $globalMap=['IMC Repository Report'=>'IMC_Repository_Report','IMC Results Report'=>'IMC_Results_Report','IMC Schedule Report'=>'IMC_Schedule_Report','IMC Site Match Report'=>'IMC_Site_Match_Report','IMC Site Player Codex'=>'IMC_Site_Player_Codex','IMC Site Results'=>'IMC_Site_Results','IMC Site SM Player Stats'=>'IMC_Site_SM_Player_Stats','IMC Site Schedule'=>'IMC_Site_Schedule','IMC Site Transfers'=>'IMC_Site_Transfers'];
    $summary=[];
    foreach($routing as $target=>$gws) {
      [$database,$db]=dbm_storage($target); $renamed=[]; $droppedTriggers=[]; $errors=[];
      $triggerRs=$db->query("SELECT TRIGGER_NAME,EVENT_OBJECT_TABLE FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=DATABASE()");
      $triggers=[]; while($row=$triggerRs->fetch_assoc()) $triggers[]=$row; $triggerRs->free();
      foreach($triggers as $tr) {
        $table=(string)$tr['EVENT_OBJECT_TABLE'];
        if(preg_match('/^GW\\d{3}_IMC (Results|Schedule|Match Report)$/',$table)) {
          try{$db->query("DROP TRIGGER ".chr(96).str_replace(chr(96),chr(96).chr(96),(string)$tr['TRIGGER_NAME']).chr(96));$droppedTriggers[]=(string)$tr['TRIGGER_NAME'];}
          catch(Throwable $e){$errors[]=['object'=>$tr['TRIGGER_NAME'],'error'=>$e->getMessage()];}
        }
      }
      $map=$globalMap;
      foreach($gws as $gw) foreach($repoMap as $old=>$new) $map[$gw.'_'.$old]=$gw.'_'.$new;
      foreach($map as $old=>$new) {
        $safeOld=str_replace("'","''",$old); $rs=$db->query("SELECT COUNT(*) c FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='".$safeOld."'"); $exists=(int)$rs->fetch_assoc()['c']>0; $rs->free();
        if(!$exists) continue;
        try{$db->query("RENAME TABLE ".chr(96).str_replace(chr(96),chr(96).chr(96),$old).chr(96)." TO ".chr(96).$new.chr(96));$renamed[]=['from'=>$old,'to'=>$new];}
        catch(Throwable $e){$errors[]=['object'=>$old,'error'=>$e->getMessage()];}
      }
      $summary[$target]=['database'=>$database,'dropped_trigger_count'=>count($droppedTriggers),'renamed_count'=>count($renamed),'errors'=>$errors,'dropped_triggers'=>$droppedTriggers,'renamed'=>$renamed];
    }
    $record=['action'=>'standardize_imc_table_names','status'=>'success','targets'=>$summary]; dbm_audit($record); return ['ok'=>true]+$record;
}

function dbm_handle_mcp(array $request): never {
    $id = $request['id'] ?? null; $method = (string)($request['method'] ?? '');
    if ($method === 'initialize') dbm_reply(['jsonrpc'=>'2.0','id'=>$id,'result'=>['protocolVersion'=>'2025-06-18','capabilities'=>['tools'=>(object)[]],'serverInfo'=>['name'=>'imc-database-manager','version'=>IMC_DBM_VERSION]]]);
    if ($method === 'notifications/initialized') { http_response_code(202); exit; }
    if ($method === 'ping') dbm_reply(['jsonrpc'=>'2.0','id'=>$id,'result'=>(object)[]]);
    if ($method === 'tools/list') dbm_reply(['jsonrpc'=>'2.0','id'=>$id,'result'=>['tools'=>dbm_mcp_tools()]]);
    if ($method !== 'tools/call') dbm_reply(['jsonrpc'=>'2.0','id'=>$id,'error'=>['code'=>-32601,'message'=>'Method not found']],200);
    $params = is_array($request['params'] ?? null) ? $request['params'] : [];
    $name = (string)($params['name'] ?? ''); $args = is_array($params['arguments'] ?? null) ? $params['arguments'] : [];
    if (in_array($name, dbm_data_actions(), true)) dbm_mcp_result($id, dbm_data_operation(array_merge($args,['action'=>$name])));
    if ($name === 'health') dbm_mcp_result($id, dbm_health_data());
    if ($name === 'schema') { [$database,$db]=dbm_storage((string)($args['target']??'')); $data=dbm_schema($db,$database,($args['include_ddl']??false)===true); dbm_audit(['action'=>'schema','target'=>$args['target'],'database'=>$database,'status'=>'success']); dbm_mcp_result($id,['ok'=>true,'schema'=>$data]); }
    if ($name === 'schema_diff') { $data=dbm_schema_diff($args); dbm_audit(['action'=>'schema_diff','left_target'=>$args['left_target']??null,'left_table'=>$args['left_table']??null,'right_target'=>$args['right_target']??null,'right_table'=>$args['right_table']??null,'status'=>'success','difference_count'=>$data['difference_count']??null]); dbm_mcp_result($id,['ok'=>true,'diff'=>$data]); }
    if ($name === 'data_audit') { $data=dbm_data_audit($args); dbm_audit(['action'=>'data_audit','target'=>$data['target'],'database'=>$data['database'],'status'=>'success','tables_analyzed'=>$data['tables_analyzed'],'rows_analyzed'=>$data['rows_analyzed'],'error_count'=>$data['error_count'],'warning_count'=>$data['warning_count']]); dbm_mcp_result($id,['ok'=>true,'audit'=>$data]); }
    if ($name === 'read_query') { $target=(string)($args['target']??''); [$database,$db]=dbm_storage($target); $sql=dbm_validate_read_sql((string)($args['sql']??''),$database); $result=dbm_query($db,$sql,min(max((int)($args['limit']??500),1),500)); dbm_audit(['action'=>'query','target'=>$target,'database'=>$database,'status'=>'success','sql_sha256'=>hash('sha256',$sql)]); dbm_mcp_result($id,['ok'=>true,'target'=>$target,'database'=>$database,'result'=>$result]); }
    if ($name === 'plan_migration') { $plan=dbm_plan($args); dbm_audit(['action'=>'plan_migration','target'=>$plan['plan']['target'],'database'=>$plan['plan']['database'],'migration_id'=>$plan['plan']['migration_id'],'data_migration'=>$plan['plan']['data_migration'],'plan_sha256'=>$plan['plan_sha256'],'status'=>'planned']); dbm_mcp_result($id,['ok'=>true]+$plan); }
    if ($name === 'execute_migration') dbm_mcp_result($id,dbm_execute_plan($args));
    if ($name === 'history') dbm_mcp_result($id,['ok'=>true,'history'=>dbm_history((int)($args['limit']??50))]);
    dbm_reply(['jsonrpc'=>'2.0','id'=>$id,'error'=>['code'=>-32602,'message'=>'Unknown tool']],200);
}

try {
    dbm_https_auth();
    $payload = dbm_payload();
    if (($payload['jsonrpc'] ?? null) === '2.0') dbm_handle_mcp($payload);
    $action = trim((string)($payload['action'] ?? 'health'));
    if (in_array($action, dbm_data_actions(), true)) dbm_reply(dbm_data_operation($payload));

    if ($action === 'health') {
        dbm_reply(['action'=>$action]+dbm_health_data());
    }

    if ($action === 'schema') {
        $target = trim((string)($payload['target'] ?? ''));
        [$database, $db] = dbm_storage($target);
        $includeDdl = ($payload['include_ddl'] ?? false) === true;
        $schema = dbm_schema($db, $database, $includeDdl);
        dbm_audit(['action' => $action, 'target' => $target, 'database' => $database, 'status' => 'success', 'include_ddl' => $includeDdl]);
        dbm_reply(['ok' => true, 'action' => $action, 'schema' => $schema]);
    }

    if ($action === 'schema_diff') {
        $diff = dbm_schema_diff($payload);
        dbm_audit(['action'=>$action,'left_target'=>$payload['left_target']??null,'left_table'=>$payload['left_table']??null,'right_target'=>$payload['right_target']??null,'right_table'=>$payload['right_table']??null,'status'=>'success','difference_count'=>$diff['difference_count']??null]);
        dbm_reply(['ok'=>true,'action'=>$action,'diff'=>$diff]);
    }

    if ($action === 'data_audit') {
        $audit = dbm_data_audit($payload);
        dbm_audit(['action'=>$action,'target'=>$audit['target'],'database'=>$audit['database'],'status'=>'success','tables_analyzed'=>$audit['tables_analyzed'],'rows_analyzed'=>$audit['rows_analyzed'],'error_count'=>$audit['error_count'],'warning_count'=>$audit['warning_count']]);
        dbm_reply(['ok'=>true,'action'=>$action,'audit'=>$audit]);
    }

    if ($action === 'query') {
        $target = trim((string)($payload['target'] ?? ''));
        [$database, $db] = dbm_storage($target);
        $sql = dbm_validate_read_sql((string)($payload['sql'] ?? ''), $database);
        $result = dbm_query($db, $sql, min(max((int)($payload['limit'] ?? IMC_DBM_MAX_ROWS), 1), IMC_DBM_MAX_ROWS));
        dbm_audit(['action' => $action, 'target' => $target, 'database' => $database, 'status' => 'success', 'sql_sha256' => hash('sha256', $sql)]);
        dbm_reply(['ok' => true, 'action' => $action, 'target' => $target, 'database' => $database, 'result' => $result]);
    }

    if ($action === 'plan_migration') {
        $plan = dbm_plan($payload);
        dbm_audit(['action' => $action, 'target' => $plan['plan']['target'], 'database' => $plan['plan']['database'], 'migration_id' => $plan['plan']['migration_id'], 'data_migration' => $plan['plan']['data_migration'], 'plan_sha256' => $plan['plan_sha256'], 'status' => 'planned']);
        dbm_reply(['ok' => true, 'action' => $action] + $plan);
    }

    if ($action === 'execute_migration') {
        dbm_reply(dbm_execute_plan($payload));
    }

    if ($action === 'ext_manager_write') {
        $target = trim((string)($payload['target'] ?? 'core'));
        if ($target !== 'core') throw new InvalidArgumentException('EXT manager writes are CORE-only.');
        $table = trim((string)($payload['table'] ?? ''));
        $allowedTables = ['EXT Manager Codex Global', 'EXT Manager Assignment Global'];
        if (!in_array($table, $allowedTables, true)) throw new InvalidArgumentException('Table not allowed for EXT manager write.');
        $rows = $payload['rows'] ?? null;
        if (!is_array($rows) || $rows === [] || count($rows) > 500) throw new InvalidArgumentException('rows must contain 1 to 500 items.');
        [$database, $db] = dbm_storage('core');
        $affected = 0;
        if ($table === 'EXT Manager Codex Global') {
            $stmt = $db->prepare('INSERT INTO `EXT Manager Codex Global` (`sm_manager_id`,`manager_name`) VALUES (?,?) ON DUPLICATE KEY UPDATE `manager_name`=VALUES(`manager_name`)');
            foreach ($rows as $row) {
                if (!is_array($row)) throw new InvalidArgumentException('Invalid row.');
                $id = (int)($row['sm_manager_id'] ?? 0);
                $name = trim((string)($row['manager_name'] ?? ''));
                if ($id <= 0 || $name === '') throw new InvalidArgumentException('sm_manager_id and manager_name are required.');
                $stmt->bind_param('is', $id, $name); $stmt->execute(); $affected += max(0, $stmt->affected_rows);
            }
            $stmt->close();
        } else {
            $stmt = $db->prepare('INSERT INTO `EXT Manager Assignment Global` (`sm_manager_id`,`game_world_id`,`assignment_type`,`sm_world_team_id`,`team_name`) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE `sm_world_team_id`=VALUES(`sm_world_team_id`),`team_name`=VALUES(`team_name`)');
            foreach ($rows as $row) {
                if (!is_array($row)) throw new InvalidArgumentException('Invalid row.');
                $id = (int)($row['sm_manager_id'] ?? 0);
                $gw = trim((string)($row['game_world_id'] ?? ''));
                $type = trim((string)($row['assignment_type'] ?? ''));
                $teamId = (int)($row['sm_world_team_id'] ?? 0);
                $teamName = trim((string)($row['team_name'] ?? ''));
                if ($id <= 0 || !preg_match('/^GW[0-9]{3}$/', $gw) || !in_array($type, ['CLUB','NATIONAL_TEAM'], true) || $teamId <= 0 || $teamName === '') throw new InvalidArgumentException('Invalid EXT assignment row.');
                $stmt->bind_param('issis', $id, $gw, $type, $teamId, $teamName); $stmt->execute(); $affected += max(0, $stmt->affected_rows);
            }
            $stmt->close();
        }
        dbm_audit(['action'=>$action,'target'=>'core','database'=>$database,'table'=>$table,'row_count'=>count($rows),'affected_rows'=>$affected,'status'=>'success']);
        dbm_reply(['ok'=>true,'action'=>$action,'target'=>'core','database'=>$database,'table'=>$table,'row_count'=>count($rows),'affected_rows'=>$affected]);
    }

    if ($action === 'cleanup_unused_gw_tables') dbm_reply(dbm_cleanup_unused_gw_tables($payload));

    if ($action === 'cleanup_empty_non_imc_tables') dbm_reply(dbm_cleanup_empty_non_imc_tables($payload));

    if ($action === 'cleanup_gold_legacy_gw_tables') dbm_reply(dbm_cleanup_gold_legacy_gw_tables($payload));

    if ($action === 'finish_gold_legacy_cleanup') dbm_reply(dbm_finish_gold_legacy_cleanup($payload));

    if ($action === 'cleanup_custom_legacy_gw_tables') dbm_reply(dbm_cleanup_custom_legacy_gw_tables($payload));

    if ($action === 'finish_custom_legacy_cleanup') dbm_reply(dbm_finish_custom_legacy_cleanup($payload));

    if ($action === 'owner_selected_table_cleanup') dbm_reply(dbm_owner_selected_table_cleanup($payload));

    if ($action === 'owner_selected_custom_cleanup_v2') dbm_reply(dbm_owner_selected_custom_cleanup_v2($payload));

    if ($action === 'remove_gw001_obsolete_tables') dbm_reply(dbm_remove_gw001_obsolete_tables($payload));

    if ($action === 'remove_gw005_legacy_player_codex') dbm_reply(dbm_remove_gw005_legacy_player_codex($payload));

    if ($action === 'sync_game_world_seasons') dbm_reply(dbm_sync_game_world_seasons($payload));


    if ($action === 'standardize_imc_table_names') dbm_reply(dbm_standardize_imc_table_names($payload));

    if ($action === 'history') dbm_reply(['ok' => true, 'action' => $action, 'history' => dbm_history((int)($payload['limit'] ?? 50))]);
    throw new InvalidArgumentException('Unknown action.');
} catch (Throwable $e) {
    $status = $e->getCode();
    if (!is_int($status) || $status < 400 || $status > 599) $status = $e instanceof InvalidArgumentException ? 422 : 500;
    dbm_reply(['ok' => false, 'version' => IMC_DBM_VERSION, 'error' => $e->getMessage()], $status);
}

