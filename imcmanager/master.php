<?php
declare(strict_types=1);

function imcm_db(bool $write = false): PDO {
    $dir=__DIR__.'/database';
    $path=$dir.'/IMCM_Master.sqlite';
    if (is_link($dir) || is_link($path) || !is_file($path) ||
        trim((string)@file_get_contents($dir.'/.htaccess'))!=='Require all denied') {
        throw new RuntimeException('Master unavailable');
    }
    $db = new PDO('sqlite:'.$path,null,null,[
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,
        PDO::ATTR_TIMEOUT=>6,
        PDO::SQLITE_ATTR_OPEN_FLAGS=>$write ? PDO::SQLITE_OPEN_READWRITE : PDO::SQLITE_OPEN_READONLY,
    ]);
    $db->exec('PRAGMA foreign_keys=ON');
    if (!$write) $db->exec('PRAGMA query_only=ON');
    header('X-IMC-Source: SQLite');
    return $db;
}

// Scan once per request, including the global directory with thousands of clubs.
// Keep the original URL in SQLite so later imports cannot overwrite local paths.
function imcm_crest(int $id, ?string $source): ?string {
    static $files = null;
    if ($files === null) {
        $dir = __DIR__.'/assets/logos/clubs';
        $files = is_dir($dir) ? array_fill_keys(scandir($dir, SCANDIR_SORT_NONE) ?: [], true) : [];
    }
    foreach (['png','jpg'] as $ext) {
        $name = $id.'.'.$ext;
        if (isset($files[$name])) return '/imcmanager/assets/logos/clubs/'.$name;
    }
    return $source;
}

// Internal club_id is used for navigation. A local club can have no external ID.
function imcm_season(PDO $db): array {
    $groups = $entries = $mapped = [];
    $sql = "SELECT d.division_id,d.label,d.country_code,d.tier,d.group_code,d.league_id,
                   d.source_url,d.team_count,e.club_id,e.display_name,c.soccerwiki_club_id
            FROM imcm_season_divisions d
            JOIN imcm_season_entries e ON e.division_id=d.division_id AND e.season=d.season
            JOIN imcm_club_directory c ON c.club_id=e.club_id
            WHERE d.season='2026/2027' ORDER BY d.country_code,d.tier,d.group_code,e.display_name";
    foreach ($db->query($sql) as $r) {
        $key=$r['division_id'];
        $id=(int)$r['club_id'];
        $league=(int)$r['league_id'];
        $mapped[$league]=true;
        $groups[$key]??=['code'=>$key,'name'=>$r['label'],'leagueId'=>$league,
            'level'=>(int)$r['tier'],'group'=>$r['group_code'],'country'=>$r['country_code'],
            'teams'=>(int)$r['team_count'],'source'=>$r['source_url']];
        $entries[$id]=['division'=>$key,'name'=>$r['display_name'],
            'soccerwikiId'=>$r['soccerwiki_club_id']===null?null:(int)$r['soccerwiki_club_id']];
    }
    // The former National 2 group D has no fourth-tier equivalent in 2026/27.
    if (isset($groups['FRA-2627-4C'])) $mapped[360]=true;
    return [$groups,$entries,$mapped];
}
