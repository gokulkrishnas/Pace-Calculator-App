<?php
// PDF_converter/receive_pace_payload.php
// Receives JSON payload and stores it as a .json file for the PDF team.

header('Content-Type: application/json; charset=utf-8');

// Only allow POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['success' => false, 'message' => 'Method not allowed']);
  exit;
}

// Read raw JSON
$raw = file_get_contents('php://input');
if (!$raw) {
  http_response_code(400);
  echo json_encode(['success' => false, 'message' => 'Empty body']);
  exit;
}

$data = json_decode($raw, true);
if (!is_array($data)) {
  http_response_code(400);
  echo json_encode(['success' => false, 'message' => 'Invalid JSON']);
  exit;
}

// Create storage folder inside PDF_converter (no DB changes, no schema changes)
$dir = __DIR__ . '/incoming_json';
if (!is_dir($dir)) {
  @mkdir($dir, 0775, true);
}

// Unique id + filename
$id = bin2hex(random_bytes(8));
$ts = date('Ymd_His');
$filename = "pace_payload_{$ts}_{$id}.json";
$path = $dir . '/' . $filename;

// Save pretty JSON (easy for other student to read)
$ok = file_put_contents($path, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

if ($ok === false) {
  http_response_code(500);
  echo json_encode(['success' => false, 'message' => 'Failed to write file']);
  exit;
}

echo json_encode([
  'success' => true,
  'id'      => $id,
  'file'    => 'incoming_json/' . $filename
]);
