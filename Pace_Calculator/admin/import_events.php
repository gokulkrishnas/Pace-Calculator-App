<?php
require __DIR__ . '/../db.php';

/* ---------- helpers ---------- */
function h($s){ return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

function slugify($name, $date) {
  $year = $date ? date('Y', strtotime($date)) : '';
  $s = strtolower(trim(preg_replace('/[^a-z0-9]+/i', '-', $name), '-'));
  return trim($s . ($year ? "-$year" : ''), '-');
}

$countryIso = [
  'Japan'=>'JP','Spain'=>'ES','Italy'=>'IT','United States'=>'US','United Kingdom'=>'GB',
  'Germany'=>'DE','China'=>'CN','Sweden'=>'SE','Czech Republic'=>'CZ','Netherlands'=>'NL',
  'Australia'=>'AU','Greece'=>'GR','Ireland'=>'IE','Portugal'=>'PT','Mexico'=>'MX',
  'South Africa'=>'ZA','Iceland'=>'IS','Switzerland'=>'CH','Canada'=>'CA','France'=>'FR'
];

/**
 * From "Category" free text → array of canonical tokens.
 * Example input: "Marathon, 10K" → ['marathon','10k']
 */
function categoriesToArray($text){
  $t = strtolower((string)$text);
  $set = [];
  if (preg_match('/\bmarathon\b/', $t)) $set[]='marathon';
  if (preg_match('/\bhalf\b/', $t))     $set[]='half';
  if (preg_match('/\b10k\b/', $t))      $set[]='10k';
  if (preg_match('/\b5k\b/',  $t))      $set[]='5k';
  return array_values(array_unique($set));
}

/**
 * Convert PHP array → PostgreSQL TEXT[] literal.
 * ['marathon','10k'] → {'marathon','10k'}
 */
function toPgTextArray(array $a): string {
  if (!$a) return '{}';
  $escaped = array_map(function($s){
    $s = (string)$s;
    // escape double-quotes and backslashes per PG array rules
    $s = str_replace(['\\','"'], ['\\\\','\\"'], $s);
    return '"' . $s . '"';
  }, $a);
  return '{' . implode(',', $escaped) . '}';
}

function mapConditionEnum($weather, $conditions){
  $s = strtolower(trim($weather ?: $conditions));
  if ($s==='') return null;
  foreach (['hot','warm','mild','cool','cold'] as $opt) {
    if (str_contains($s, $opt)) return $opt;
  }
  return null;
}

function parseAvgTemp($val){
  $val = trim((string)$val);
  if ($val==='') return null;
  if (preg_match('/(-?\d+(?:\.\d)?)\s*[-–]\s*(-?\d+(?:\.\d)?)/', $val, $m)) {
    return ( (float)$m[1] + (float)$m[2] ) / 2.0;
  }
  $val = preg_replace('/[^\d\.\-]/','', $val);
  return is_numeric($val) ? (float)$val : null;
}

function parseDateSafe($s){
  $s = trim((string)$s);
  if ($s==='') return null;
  $ts = strtotime($s);
  return $ts ? date('Y-m-d', $ts) : null;
}

/* ---------- UPSERT for PostgreSQL ---------- */
/*
  Assumes public.events has:
    - UNIQUE(slug)
    - race_categories TEXT[]
*/
$sql = "
INSERT INTO public.events
  (slug, name, venue, city, country_code, event_date, race_categories,
   weather_summary, avg_temperature_c, conditions, status, is_deleted, created_at, updated_at)
VALUES
  (:slug, :name, :venue, :city, :country_code, :event_date, :race_categories,
   :weather_summary, :avg_temperature_c, :conditions, 'published', FALSE, NOW(), NOW())
ON CONFLICT (slug) DO UPDATE SET
  venue             = EXCLUDED.venue,
  city              = EXCLUDED.city,
  country_code      = EXCLUDED.country_code,
  event_date        = EXCLUDED.event_date,
  race_categories   = EXCLUDED.race_categories,
  weather_summary   = EXCLUDED.weather_summary,
  avg_temperature_c = EXCLUDED.avg_temperature_c,
  conditions        = EXCLUDED.conditions,
  updated_at        = NOW()
";
$stmt = $pdo->prepare($sql);

$inserted=0; $skipped=0; $errors=[];

if (!empty($_FILES['csv']['tmp_name'])) {
  $f = fopen($_FILES['csv']['tmp_name'], 'r');
  if (!$f) die('Unable to open uploaded file.');

  // Header (handle UTF-8 BOM)
  $header = fgetcsv($f);
  if (!$header) die('Empty CSV.');
  if (isset($header[0])) {
    $header[0] = preg_replace('/^\xEF\xBB\xBF/', '', $header[0]); // strip BOM
  }
  $map = array_flip(array_map('strtolower', $header));

  $required = ['name','category','venue','date','country','weather','average temperature','conditions'];
  $missing = array_values(array_diff($required, array_keys($map)));
  if ($missing) {
    http_response_code(400);
    echo "<pre>Missing required column(s): ".h(implode(', ', $missing))."</pre>";
    exit;
  }

  while (($row = fgetcsv($f)) !== false) {
    // Skip truly empty lines
    if (count(array_filter($row, fn($v)=>trim((string)$v) !== '')) === 0) continue;

    try {
      $name   = trim($row[$map['name']] ?? '');
      if ($name==='') { $skipped++; continue; }

      $category   = trim($row[$map['category']] ?? '');
      $venue      = trim($row[$map['venue']] ?? '');
      $dateStr    = trim($row[$map['date']] ?? '');
      $country    = trim($row[$map['country']] ?? '');
      $weatherTxt = trim($row[$map['weather']] ?? '');
      $avgTempTxt = trim($row[$map['average temperature']] ?? '');
      $condTxt    = trim($row[$map['conditions']] ?? '');

      $event_date = parseDateSafe($dateStr);
      $city = $venue;
      $cc   = $countryIso[$country] ?? null;

      // → PG array
      $catsArr = categoriesToArray($category);
      if (!$catsArr) { $skipped++; continue; }
      $race_categories_pg = toPgTextArray($catsArr);

      $avg_c = parseAvgTemp($avgTempTxt);
      $condEnum = mapConditionEnum($weatherTxt, $condTxt);
      $slug = slugify($name, $event_date);

      $stmt->execute([
        ':slug'              => $slug,
        ':name'              => $name,
        ':venue'             => $venue ?: null,
        ':city'              => $city ?: null,
        ':country_code'      => $cc,
        ':event_date'        => $event_date,
        ':race_categories'   => $race_categories_pg,          // TEXT[] literal
        ':weather_summary'   => ($condTxt ?: $weatherTxt) ?: null,
        ':avg_temperature_c' => $avg_c,
        ':conditions'        => $condEnum
      ]);
      $inserted++;
    } catch (Throwable $ex) {
      $errors[] = $ex->getMessage();
    }
  }
  fclose($f);
}
?>
<!doctype html>
<html lang="en" data-bs-theme="dark">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Import Events CSV</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" rel="stylesheet">
  <link href="/assets/styles.css" rel="stylesheet">
</head>
<body class="bg-dark text-light">

<header>
  <nav class="navbar navbar-expand-lg navbar-dark border-bottom border-secondary bg-nav-opaque">
    <div class="container">
      <a class="navbar-brand fw-bold d-flex align-items-center" href="/index.html">
        <i class="bi bi-runner me-2" aria-hidden="true"></i>
        <span><span class="text-brand">EISS</span> Pace Calculator</span>
      </a>

      <button class="navbar-toggler" type="button"
              data-bs-toggle="collapse"
              data-bs-target="#navMain"
              aria-controls="navMain"
              aria-expanded="false"
              aria-label="Toggle navigation">
        <span class="navbar-toggler-icon"></span>
      </button>

      <div class="collapse navbar-collapse" id="navMain">
        <ul class="navbar-nav me-auto mb-2 mb-lg-0">
          <li class="nav-item">
            <a class="nav-link" href="/index.html">Home</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/my-events.html">Events</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/profile.html">Profile</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/training.html">Training</a>
          </li>
        </ul>

        <!-- auth.js will rewrite this -->
        <div class="d-flex gap-2">
          <a class="btn btn-outline-light" href="/login.html">Login</a>
          <a class="btn btn-brand" href="/signup.html">Sign Up</a>
        </div>

      </div>
    </div>
  </nav>
</header>

  <div class="container py-4">
    <h1 class="h4 mb-3">Import Events from CSV</h1>
    <form method="post" enctype="multipart/form-data" class="mb-4">
      <input type="file" name="csv" accept=".csv,text/csv" class="form-control mb-2" required>
      <div class="form-text">
        Headers must be exactly: <code>Name, Category, Venue, Date, Country, Weather, Average Temperature, Conditions</code>
      </div>
      <button class="btn btn-primary mt-2">Upload & Import</button>
      <a href="/index.html" class="btn btn-outline-light mt-2">Back to Home</a>
    </form>

    <?php if (!empty($_FILES['csv']['tmp_name'])): ?>
      <div class="alert alert-success">
        Imported: <strong><?= (int)$inserted ?></strong>,
        Skipped: <strong><?= (int)$skipped ?></strong>
        <?php if ($errors): ?><br>Errors: <pre class="text-warning mb-0"><?= h(implode("\n", $errors)) ?></pre><?php endif; ?>
      </div>
    <?php endif; ?>
  </div>
<script src="/auth.js"></script>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
