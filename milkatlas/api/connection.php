<?php
declare(strict_types=1);

function connection(): PDO {
    $root = rtrim($_SERVER['DOCUMENT_ROOT'], '/');
    $private = getenv('MILK_ATLAS_DB_CONFIG') ?: dirname($root) . '/milkatlas-db.php';
    if (is_file($private)) {
        $db = require $private;
        $database = $db['database'];
    } else {
        $config = require $root . '/__imc_private_sm_master/config.php';
        $db = $config['db'];
        $database = 'Sql1956795_5';
    }
    return new PDO('mysql:host=' . $db['host'] . ';dbname=' . $database . ';charset=utf8mb4',
        $db['user'], $db['password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
        ]);
}
