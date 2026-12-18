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
