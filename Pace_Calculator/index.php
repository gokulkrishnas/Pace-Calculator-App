<?php
require __DIR__ . '/db.php';

/* ---------------- helpers ---------------- */
function h($s){ return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function fmtDate($d){ return $d ? date('d M Y', strtotime($d)) : ''; }

/**
 * Convert a PostgreSQL TEXT[] literal like {marathon,10k} or {"half marathon","10k"}
 * into a simple PHP array of lowercase strings.
 */
function pgArrayToPhp(?string $pgArray): array {
  if (!$pgArray) return [];
  $s = trim($pgArray);
  if ($s === '{}' || $s === '') return [];
  if ($s[0] === '{' && substr($s, -1) === '}') {
    $s = substr($s, 1, -1); // strip braces
  }
  // split on commas (our values are simple tokens like marathon/half/10k/5k)
  $parts = array_map('trim', explode(',', $s));
  $out = [];
  foreach ($parts as $p) {
    if (strlen($p) >= 2 && $p[0] === '"' && substr($p, -1) === '"') {
      $p = substr($p, 1, -1);
    }
    if ($p !== '') $out[] = strtolower($p);
  }
  return $out;
}

/**
 * Render category chips from a Postgres TEXT[] (string) like {marathon,10k}.
 */
function renderChips($pgArrayLiteral){
  $cats = pgArrayToPhp((string)$pgArrayLiteral);
  // normalize & stable order
  $order = ['marathon','half','10k','5k'];
  usort($cats, fn($a,$b)=>array_search($a,$order)<=>array_search($b,$order));
  $has = array_flip($cats);

  $out = [];
  if (isset($has['marathon'])) $out[] = '<span class="chip">42K</span>';
  if (isset($has['half']))     $out[] = '<span class="chip">21K</span>';
  if (isset($has['10k']))      $out[] = '<span class="chip">10K</span>';
  if (isset($has['5k']))       $out[] = '<span class="chip">5K</span>';
  return implode("\n", $out);
}

/* --------------- fetch events (Postgres) --------------- */
$sql = "
  SELECT
    id, slug, name, venue, city, country_code, event_date, race_categories, status
  FROM public.events
  WHERE is_deleted = false AND status = 'published'
  ORDER BY id ASC
";
$events = $pdo->query($sql)->fetchAll();
?>
<!doctype html>
<html lang="en" data-bs-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>EISC Pace Calculator - Home</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" rel="stylesheet">
  <link href="assets/styles.css" rel="stylesheet">
</head>

<body class="bg-body text-body">
  <div class="bg-glow"></div>

  <header>
    <nav class="navbar navbar-expand-lg navbar-dark border-bottom border-secondary bg-nav-opaque">
      <div class="container">
        <a class="navbar-brand fw-bold d-flex align-items-center" href="index.php">
          <i class="bi bi-runner me-2"></i><span><span class="text-brand">EISS</span> Pace Calculator</span>
        </a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navMain">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="navMain">
          <ul class="navbar-nav me-auto mb-2 mb-lg-0">
            <li class="nav-item"><a class="nav-link active" href="index.php">Home</a></li>
          </ul>
          <div class="d-flex gap-2">
            <a class="btn btn-outline-light" href="signup.php">Sign Up</a>
          </div>
        </div>
      </div>
    </nav>
  </header>

  <section class="container mb-5"></section>

  <section class="container" id="events-section">
    <div class="section-header">
      <h2 class="section-title-main"><i class="bi bi-globe-americas me-2"></i>Featured Marathon Events</h2>
      <p class="section-subtitle">Pick an event to generate your km-by-km pace plan (no login required).</p>
    </div>

    <div class="filter-section mb-3">
      <div class="search-wrapper">
        <i class="bi bi-search search-icon"></i>
        <input type="text" class="form-control search-input" placeholder="Search marathons by city or country...">
      </div>
    </div>

    <div class="row mb-4 align-items-center">
      <div class="col">
        <h1 class="display-6 fw-bold text-center text-md-start">
          <span class="text-brand">EISC</span> Pace Calculator
        </h1>
        <p class="text-secondary mb-0">Elevation-Intelligent Race Pacing.</p>
      </div>
    </div>

    <div class="row g-3" id="eventGrid">
      <?php if (!$events): ?>
        <div class="col-12">
          <div class="alert alert-secondary">No events found. Insert some rows in <code>public.events</code>.</div>
        </div>
      <?php else:
        $idx = 1;
        foreach ($events as $ev):
          $badge = str_pad((string)$idx, 2, '0', STR_PAD_LEFT); $idx++;
      ?>
        <div class="col-12 col-sm-6 col-lg-4">
          <div class="card h-100 bg-card border-secondary-subtle shadow-eisc">
            <div class="card-body d-flex flex-column">
              <div class="d-flex align-items-start justify-content-between gap-3">
                <div class="card-title-wrapper">
                  <h5 class="card-title text-light mb-1"><?= h($ev['name']) ?></h5>
                  <div class="text-secondary small">
                    <i class="bi bi-geo-alt-fill me-1"></i><?= h($ev['city']) ?><?= $ev['country_code'] ? ', '.h($ev['country_code']) : '' ?>
                  </div>
                </div>
                <span class="badge index-badge"><?= h($badge) ?></span>
              </div>

              <div class="mt-3 d-flex align-items-center text-secondary">
                <i class="bi bi-calendar2-week me-2" aria-hidden="true"></i>
                <span><?= h(fmtDate($ev['event_date'])) ?></span>
              </div>

              <div class="mt-3 d-flex gap-2 flex-wrap">
                <?= renderChips($ev['race_categories']) ?>
              </div>

              <div class="mt-auto pt-3">
                <a href="calculator.php?event_id=<?= (int)$ev['id'] ?>" class="btn btn-brand w-100">
                  <i class="bi bi-calculator me-2"></i>Calculate Pace
                </a>
              </div>
            </div>
          </div>
        </div>
      <?php endforeach; endif; ?>
    </div>
  </section>

  <footer class="border-top border-secondary py-4 bg-nav-opaque mt-5">
    <div class="container small text-secondary d-flex flex-wrap justify-content-between align-items-center">
      <div>&copy; 2025 EISC Pace Calculator – Elevation-Intelligent Race Pacing</div>
      <div class="d-flex gap-3">
        <a class="link-secondary" href="#">Privacy</a>
        <a class="link-secondary" href="#">Terms</a>
        <a class="link-secondary" href="#">Support</a>
      </div>
    </div>
  </footer>

  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
  <script>
    // Search on dynamic cards
    document.querySelector('.search-input')?.addEventListener('input', function (e) {
      const term = e.target.value.toLowerCase();
      document.querySelectorAll('#eventGrid .card').forEach(card => {
        const title = card.querySelector('.card-title')?.textContent.toLowerCase() || '';
        const location = card.querySelector('.text-secondary.small')?.textContent.toLowerCase() || '';
        card.closest('.col-12').style.display =
          (title.includes(term) || location.includes(term)) ? '' : 'none';
      });
    });
  </script>
</body>
</html>
