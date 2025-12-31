<?php
// db.php — PostgreSQL connection for RDS / Docker / Local use

$DB_HOST    = getenv('DB_HOST')    ?: 'eiss-database.cpu0yoyaol10.eu-north-1.rds.amazonaws.com';  // Replace with your actual RDS endpoint
$DB_PORT    = getenv('DB_PORT')    ?: '5432';
$DB_NAME    = getenv('DB_NAME')    ?: 'postgres';
$DB_USER    = getenv('DB_USER')    ?: 'eiss_postgres_db';
$DB_PASS    = getenv('DB_PASS')    ?: 'eisspassword';               // Replace with your RDS password

$dsn = "pgsql:host={$DB_HOST};port={$DB_PORT};dbname={$DB_NAME};";
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    $pdo = new PDO($dsn, $DB_USER, $DB_PASS, $options);
} catch (Throwable $e) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "❌ PostgreSQL connection failed.\n";
    echo "Host: {$DB_HOST}\n";
    echo "Database: {$DB_NAME}\n";
    echo "Error: " . $e->getMessage();
    exit;
}

