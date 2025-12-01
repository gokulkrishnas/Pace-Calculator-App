<?php
require __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');

function fail($msg, $code=400){
  http_response_code($code);
  echo json_encode(['ok'=>false,'error'=>$msg], JSON_UNESCAPED_SLASHES);
  exit;
}

$event_id      = isset($_POST['event_id']) ? (int)$_POST['event_id'] : 0;
$race_category = isset($_POST['race_category']) ? strtolower(trim((string)$_POST['race_category'])) : '';
$split_km      = (float)($_POST['split_km'] ?? 1);
$distance_km   = (float)($_POST['distance_km'] ?? 0);
$elev_gain_m   = (int)($_POST['elev_gain_m'] ?? 0);
$elev_loss_m   = (int)($_POST['elev_loss_m'] ?? 0);
$splits_json   = $_POST['splits_json'] ?? '';
$track_name    = isset($_POST['track_name']) ? trim((string)$_POST['track_name']) : '';

if (!$event_id)                  fail('Missing event_id');
if ($race_category === '')       fail('Missing race_category');
if ($splits_json === '')         fail('Missing splits_json');
if (empty($_FILES['gpx_file']['tmp_name'])) fail('Missing gpx_file');

// JSON validate
$splits = json_decode($splits_json, true);
if (!is_array($splits) || !count($splits)) fail('Bad splits_json');

// Validate upload is a GPX-ish file
if (!is_uploaded_file($_FILES['gpx_file']['tmp_name'])) fail('Invalid upload');
$orig = (string)($_FILES['gpx_file']['name'] ?? '');
$ext  = strtolower(pathinfo($orig, PATHINFO_EXTENSION));
if (!in_array($ext, ['gpx','xml'], true)) fail('Only .gpx/.xml allowed');

try {
  // 1) Check event exists, not deleted, published, and category is allowed (TEXT[] with ANY)
  $st = $pdo->prepare("
    SELECT id
    FROM public.events
    WHERE id = :id
      AND is_deleted = false
      AND status = 'published'
      AND :cat = ANY (race_categories)
    LIMIT 1
  ");
  $st->execute([
    ':id'  => $event_id,
    ':cat' => $race_category
  ]);
  $row = $st->fetch();
  if (!$row) fail('Event not found or category not offered by this event.', 404);

  // 2) Prepare upload location
  $dir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'gpx';
  if (!is_dir($dir) && !mkdir($dir, 0775, true)) {
    fail('Failed to create upload directory on server.', 500);
  }

  $tmp  = $_FILES['gpx_file']['tmp_name'];
  $size = (int)$_FILES['gpx_file']['size'];
  $sha  = hash_file('sha256', $tmp);

  $orig_sanitized = preg_replace('/[^A-Za-z0-9._-]/', '_', $orig);
  // unique file name: eventid_category_timestamp_sha.gpx
  $destName = sprintf('%d_%s_%s_%s.gpx', $event_id, $race_category, date('YmdHis'), substr($sha, 0, 12));
  $destPath = $dir . DIRECTORY_SEPARATOR . $destName;

  if (!move_uploaded_file($tmp, $destPath)) fail('Failed to save file on server.', 500);

  // 3) Transaction
  $pdo->beginTransaction();

  // Next version per event+category
  $verStmt = $pdo->prepare("
    SELECT COALESCE(MAX(version), 0) + 1 AS v
    FROM public.event_courses
    WHERE event_id = :event_id AND race_category = :race_category
  ");
  $verStmt->execute([
    ':event_id'      => $event_id,
    ':race_category' => $race_category,
  ]);
  $ver = (int)$verStmt->fetchColumn();

  // 4) Insert into event_courses and return course_id
  $insCourse = $pdo->prepare("
    INSERT INTO public.event_courses
      (event_id, race_category,
       gpx_storage_path, original_filename, file_size_bytes, sha256_checksum,
       split_km, points_count, distance_km, elev_gain_m, elev_loss_m,
       sampling_method, parser_version, version, status,
       processed_at, uploaded_by, uploaded_at, notes, created_ip)
    VALUES
      (:event_id, :race_category,
       :path, :orig, :size, :sha,
       :split_km, NULL, :distance_km, :elev_gain_m, :elev_loss_m,
       'resampled', '1.0.0', :version, 'active',
       NOW(), NULL, NOW(), :notes, :created_ip)
    RETURNING id
  ");

  $notes     = $track_name ? ("Track: " . $track_name) : null;
  $createdIp = $_SERVER['REMOTE_ADDR'] ?? null;

  $insCourse->execute([
    ':event_id'      => $event_id,
    ':race_category' => $race_category,
    ':path'          => "uploads/gpx/" . $destName,  // relative URL/path you’ll serve
    ':orig'          => $orig_sanitized,
    ':size'          => $size,
    ':sha'           => $sha,
    ':split_km'      => $split_km,
    ':distance_km'   => $distance_km,
    ':elev_gain_m'   => $elev_gain_m,
    ':elev_loss_m'   => $elev_loss_m,
    ':version'       => $ver,
    ':notes'         => $notes,
    ':created_ip'    => $createdIp,
  ]);
  $course_id = (int)$insCourse->fetchColumn();

  // 5) Supersede older active versions for this event+category
  $sup = $pdo->prepare("
    UPDATE public.event_courses
    SET status = 'superseded'
    WHERE event_id = :event_id
      AND race_category = :race_category
      AND id <> :course_id
      AND status = 'active'
  ");
  $sup->execute([
    ':event_id'      => $event_id,
    ':race_category' => $race_category,
    ':course_id'     => $course_id,
  ]);

  // 6) Insert per-km splits
  $insSplit = $pdo->prepare("
    INSERT INTO public.event_course_splits
      (course_id, split_index, start_km, end_km, dist_km,
       elevation_m, elev_gain_m, elev_loss_m, created_at)
    VALUES
      (:course_id, :idx, :start_km, :end_km, :dist_km,
       :elevation_m, :gain, :loss, NOW())
  ");

  foreach ($splits as $s) {
    $idx        = (int)($s['idx'] ?? 0);
    $start_km   = (float)($s['start_km'] ?? 0);
    $end_km     = (float)($s['end_km'] ?? 0);
    $dist_km    = (float)($s['dist_km'] ?? max(0, $end_km - $start_km));
    $elev_m     = (int)($s['elevation_m'] ?? 0);
    $gain_m     = (int)($s['elev_gain_m'] ?? 0);
    $loss_m     = (int)($s['elev_loss_m'] ?? 0);

    $insSplit->execute([
      ':course_id'   => $course_id,
      ':idx'         => $idx,
      ':start_km'    => $start_km,
      ':end_km'      => $end_km,
      ':dist_km'     => $dist_km,
      ':elevation_m' => $elev_m,
      ':gain'        => $gain_m,
      ':loss'        => $loss_m,
    ]);
  }

  $pdo->commit();

  echo json_encode([
    'ok'        => true,
    'course_id' => $course_id,
    'file'      => "uploads/gpx/" . $destName
  ], JSON_UNESCAPED_SLASHES);

} catch (Throwable $e) {
  if ($pdo->inTransaction()) $pdo->rollBack();
  http_response_code(500);
  echo json_encode(['ok'=>false,'error'=>$e->getMessage()]);
}
